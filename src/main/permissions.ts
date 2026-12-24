import { execFile } from 'node:child_process'
import { existsSync, writeFileSync } from 'node:fs'
import { readdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { app, BrowserWindow, ipcMain, nativeImage, nativeTheme, screen, shell, systemPreferences } from 'electron'
import { screenAccess } from './shots'
import { motionOn } from './haligtree'
import { lookNow, type Colours } from './site-block'
import { askFailed, unsignedApp } from './mac-ask'
import { speechStand } from './transcribe'

/**
 * Settings' Permissions island and the welcome's Permissions step (permissions.tsx): every macOS permission Haligtree
 * uses, read in one go and asked for in place. The calendar and alerts are read by the page itself (they hang on a
 * setting too); the rest are here.
 * - Read again each time one of Haligtree's windows comes to the front ('browser-window-focus'), so coming back from
 *   System Settings turns "Grant…" into "Granted" with no refresh.
 * - Asked the way macOS allows: the camera and microphone with askForMediaAccess, Reminders and Contacts through their
 *   own frameworks (JavaScript for Automation, as reminders.ts and contacts.ts reach them), speech recognition through
 *   the helper that uses it (transcribe.ts). Screen Recording, and any
 *   one refused once, only System Settings can give: its exact page opens, and for Screen Recording a small helper
 *   floats beside it with Haligtree's own icon to drag into the list. The helper goes once the permission reads granted.
 * Under HALIGTREE_QA_AWAY nothing of the Mac's is read or opened: HALIGTREE_QA_PERMISSIONS (JSON, e.g.
 * {"screen":"unasked"}) sets the stand-in states, every other one unasked. Asked in a test run, one macOS asks for
 * itself is granted at once; one only System Settings gives is granted there "by the person", so it reads granted at
 * the window's next focus, as for real. What would have opened is kept in globalThis.__qaPermits for a probe.
 */

export type PermitId = 'screen' | 'camera' | 'mic' | 'speech' | 'reminders' | 'contacts' | 'documents'
/**
 * `restart`: allowed since Haligtree started; macOS lets it be used once Haligtree opens again. `failed`: macOS could not
 * be asked at all (the helper that asks failed or never answered); its words are in the answer's `why`, never said as a
 * refusal.
 */
export type Stand = 'granted' | 'unasked' | 'denied' | 'restart' | 'failed'
/** Every row's state; `why` for each one that failed, and `unsigned` when a refusal may be an earlier build's switch. */
export type Permits = Record<PermitId, Stand> & { why?: Partial<Record<PermitId, string>>; unsigned?: boolean }
type Framed = { reminders: Stand; contacts: Stand; why?: string }

const PANES: Record<PermitId, string> = {
  screen: 'Privacy_ScreenCapture',
  camera: 'Privacy_Camera',
  mic: 'Privacy_Microphone',
  speech: 'Privacy_SpeechRecognition',
  reminders: 'Privacy_Reminders',
  contacts: 'Privacy_Contacts',
  documents: 'Privacy_FilesAndFolders'
}

const QA = !!process.env.HALIGTREE_QA_AWAY
const fake: Record<PermitId, Stand> | null = QA
  ? { screen: 'unasked', camera: 'unasked', mic: 'unasked', speech: 'unasked', reminders: 'unasked', contacts: 'unasked', documents: 'unasked', ...(JSON.parse(process.env.HALIGTREE_QA_PERMISSIONS || '{}') as Partial<Record<PermitId, Stand>>) }
  : null
const qaSeen = ((globalThis as { __qaPermits?: { opened: string[]; helper: number } }).__qaPermits ??= { opened: [], helper: 0 })

const SCRIPT = `
ObjC.import('EventKit')
ObjC.import('Contacts')
ObjC.import('Foundation')
function run(argv) {
  const op = argv[0]
  const store = $.EKEventStore.alloc.init
  const people = $.CNContactStore.alloc.init
  const reminders = () => Number($.EKEventStore.authorizationStatusForEntityType(1))
  const contacts = () => Number($.CNContactStore.authorizationStatusForEntityType(0))
  let done = true
  const answered = () => { done = true }
  if (op === 'reminders' && reminders() === 0) {
    done = false
    if (store.respondsToSelector('requestFullAccessToRemindersWithCompletion:')) store.requestFullAccessToRemindersWithCompletion(answered)
    else store.requestAccessToEntityTypeCompletion(1, answered)
  }
  if (op === 'contacts' && contacts() === 0) {
    done = false
    people.requestAccessForEntityTypeCompletionHandler(0, answered)
  }
  const until = Date.now() + 120000
  while (!done && Date.now() < until) $.NSRunLoop.currentRunLoop.runUntilDate($.NSDate.dateWithTimeIntervalSinceNow(0.2))
  const said = (n) => (n === 3 || n === 4 ? 'granted' : n === 0 ? 'unasked' : 'denied')
  return JSON.stringify({ reminders: said(reminders()), contacts: said(contacts()) })
}
`

/** Reminders and Contacts as macOS has them, asking first for `ask` if it never has; a failed ask says why. */
function frameworks(ask?: 'reminders' | 'contacts'): Promise<Framed> {
  return new Promise((done) =>
    execFile('osascript', ['-l', 'JavaScript', '-e', SCRIPT, ask ?? 'status'], { timeout: ask ? 130_000 : 15_000 }, (error, out, err) => {
      if (error) return done({ reminders: 'failed', contacts: 'failed', why: askFailed(error, err) })
      try {
        done(JSON.parse(String(out).trim()) as Framed)
      } catch {
        done({ reminders: 'failed', contacts: 'failed', why: 'its answer could not be read' })
      }
    }))
}

const media = (kind: 'camera' | 'microphone'): Stand => {
  const now = systemPreferences.getMediaAccessStatus(kind)
  return now === 'granted' ? 'granted' : now === 'not-determined' ? 'unasked' : 'denied'
}

function screenStand(): Stand {
  const now = screenAccess()
  if (now === 'on') return 'granted'
  if (now === 'restart') return 'restart'
  return systemPreferences.getMediaAccessStatus('screen') === 'not-determined' ? 'unasked' : 'denied'
}

/**
 * The Documents folder, where "Book as a folder" writes and where vaults to import usually live. macOS has no way to
 * read this permission without asking, and any look inside the folder asks; so it is looked at only once Haligtree has
 * asked (a mark in its own folder), and until then it reads as not asked.
 */
const DOCS = (): string => join(app.getPath('home'), 'Documents')
const ASKED_DOCS = (): string => join(app.getPath('userData'), 'asked-documents')
async function documentsStand(ask = false): Promise<Stand> {
  if (!ask && !existsSync(ASKED_DOCS())) return 'unasked'
  try {
    await readdir(DOCS())
    return 'granted'
  } catch {
    return 'denied'
  } finally {
    if (ask) try { writeFileSync(ASKED_DOCS(), new Date().toISOString()) } catch { /* the mark only spares a question */ }
  }
}

/** Every one, as macOS has it now. */
export async function permits(): Promise<Permits> {
  if (fake) return { ...fake }
  if (process.platform !== 'darwin') return { screen: 'granted', camera: 'granted', mic: 'granted', speech: 'denied', reminders: 'denied', contacts: 'denied', documents: 'granted' }
  const [{ why, ...said }, speech] = await Promise.all([frameworks(), speechStand()])
  const now: Permits = { screen: screenStand(), camera: media('camera'), mic: media('microphone'), speech, ...said, documents: await documentsStand() }
  if (why) now.why = { reminders: why, contacts: why }
  if (speech === 'failed') now.why = { ...now.why, speech: 'the part of Haligtree that listens did not start' }
  if (Object.values(now).includes('denied')) now.unsigned = await unsignedApp()
  return now
}

/** Haligtree's own bundle, the thing System Settings' list takes: in development, the Electron.app running it. */
const bundle = (): string => dirname(dirname(dirname(app.getPath('exe'))))

let helper: BrowserWindow | null = null
let watching: ReturnType<typeof setInterval> | null = null

/** Every Haligtree window reads its permissions again. */
const recheck = (): void => BrowserWindow.getAllWindows().forEach((one) => !one.isDestroyed() && one.webContents.send('permissions:recheck'))

/** The other app in the drawn list: a camera's lens, as such apps' icons are. */
const LENS = `<svg class="appi lens" viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="lb" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#f7f5f0"/><stop offset="1" stop-color="#bdb8ad"/></linearGradient><linearGradient id="lr" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#5d6067"/><stop offset=".5" stop-color="#17181b"/><stop offset="1" stop-color="#4a4d54"/></linearGradient><radialGradient id="lg" cx=".42" cy=".34" r=".72"><stop stop-color="#7fa9d8"/><stop offset=".32" stop-color="#2c4a86"/><stop offset=".68" stop-color="#14193d"/><stop offset="1" stop-color="#05060d"/></radialGradient></defs><rect x="1" y="1" width="46" height="46" rx="11" fill="url(#lb)"/><rect x="1.5" y="1.5" width="45" height="45" rx="10.5" fill="none" stroke="#fff" stroke-opacity=".7"/><circle cx="24" cy="24" r="17" fill="url(#lr)"/><circle cx="24" cy="24" r="13.4" fill="#0b0c0f"/><circle cx="24" cy="24" r="11.6" fill="url(#lg)"/><circle cx="24" cy="24" r="5.4" fill="#04050a" fill-opacity=".72"/><path d="M15.4 20.4a9.6 9.6 0 0 1 8-6.1 12 12 0 0 0-8 6.1z" fill="#fff" fill-opacity=".9"/><circle cx="29.4" cy="29.8" r="1.7" fill="#c79be0" fill-opacity=".75"/><circle cx="40.6" cy="7.6" r="1.7" fill="#3fc46a"/></svg>`
/**
 * The drag, shown being done over and over: a copy of the icon flies into a small list drawn as System Settings' own is,
 * and its switch turns on. The icon itself stays where it is, to be picked up. In your theme's colours.
 */
const HELPER_PAGE = (icon: string, dev: boolean, { bg, fg, muted }: Pick<Colours, 'bg' | 'fg' | 'muted'>, calm: boolean): string => `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;height:100%;font:14px/1.4 -apple-system,system-ui,sans-serif;letter-spacing:-.005em;color:${fg};background:transparent;-webkit-user-select:none;cursor:default;overflow:hidden}
.pane{position:relative;box-sizing:border-box;height:100%;padding:14px 16px;background:${bg};border:1px solid color-mix(in oklab,${fg} 14%,transparent);border-radius:14px;overflow:hidden;-webkit-app-region:drag}
h1{margin:0;padding:3px 26px 0 60px;font-size:15px;line-height:1.32;font-weight:600;text-wrap:pretty}small{display:block;padding:1px 0 0 60px;font-size:12.8px;color:${muted}}
.big{position:absolute;left:18px;top:14px;width:46px;height:46px}#real{cursor:grab;-webkit-app-region:no-drag}#real:active{cursor:grabbing}
#fly{pointer-events:none;z-index:3;transition:transform .7s cubic-bezier(.42,0,.58,1),opacity .25s .55s}#fly.gone{transform:translate(-1px,111px) scale(.52);opacity:0}
ul{list-style:none;margin:12px 0 0;padding:0;border-radius:9px;background:color-mix(in oklab,${fg} 8%,transparent);overflow:hidden}li{display:flex;align-items:center;gap:10px;height:40px;padding:0 11px;font-size:13.2px;font-weight:500}li+li{border-top:1px solid color-mix(in oklab,${fg} 10%,transparent)}li span{flex:1}li img,li svg{width:24px;height:24px}
.sw{width:30px;height:18px;border-radius:9px;background:color-mix(in oklab,${fg} 24%,transparent);position:relative;transition:background-color .2s}.sw::after{content:'';position:absolute;top:2px;left:2px;width:14px;height:14px;border-radius:50%;background:#fff;transition:translate .2s cubic-bezier(.42,0,.58,1)}
#in{opacity:0;transition:opacity .3s}#in.in{opacity:1}#in.on .sw{background:#34a853}#in.on .sw::after{translate:12px 0}
${calm ? '*{transition:none!important}#fly{display:none}' : ''}
button{position:absolute;top:8px;right:8px;display:grid;place-items:center;width:26px;height:26px;border:0;padding:0;border-radius:7px;background:none;color:${muted};cursor:pointer;-webkit-app-region:no-drag}button:hover{color:${fg};background:color-mix(in oklab,${fg} 10%,transparent)}
</style></head><body><div class="pane">
<img id="real" class="big" src="${icon}" draggable="true" alt="Haligtree"><img id="fly" class="big" src="${icon}" alt="" draggable="false">
<h1>Drag this icon into the list in System Settings</h1>
<small>${dev ? 'In development this is Electron, the app running Haligtree.' : 'Then turn on its switch. This closes by itself.'}</small>
<ul aria-hidden="true"><li>${LENS}<span>Another app</span><i class="sw"></i></li><li id="in"><img src="${icon}" alt="" draggable="false"><span>${dev ? 'Electron' : 'Haligtree'}</span><i class="sw"></i></li></ul>
<button aria-label="Close" title="Close" onclick="console.log('haligtree-permit:close')"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div>
<script>
document.getElementById('real').addEventListener('dragstart',(e)=>{e.preventDefault();console.log('haligtree-permit:drag')})
const fly=document.getElementById('fly'),row=document.getElementById('in')
${calm ? "row.className='in on'" : `const steps=[[900,()=>fly.classList.add('gone')],[1500,()=>row.classList.add('in')],[2300,()=>row.classList.add('on')],[5200,()=>{row.className='';fly.style.transition='none';fly.classList.remove('gone');void fly.offsetWidth;fly.style.transition=''}]]
const play=()=>steps.forEach(([at,run])=>setTimeout(run,at))
play();setInterval(play,6000)`}
</script></body></html>`

/** The drag helper: a small panel beside System Settings, holding Haligtree's icon to drag into its list. */
async function showHelper(): Promise<void> {
  const path = bundle()
  const icon = await app.getFileIcon(path, { size: 'large' }).catch(() => nativeImage.createEmpty())
  if (helper && !helper.isDestroyed()) helper.close()
  const area = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea
  const [width, height] = [380, 186]
  const win = new BrowserWindow({
    width, height,
    // Beside System Settings, which opens near the middle: at the screen's right, a little below the middle.
    x: Math.round(area.x + area.width - width - 32), y: Math.round(area.y + area.height * 0.55),
    title: 'Drag Haligtree into the list', show: false, frame: false, resizable: false, minimizable: false, maximizable: false,
    fullscreenable: false, skipTaskbar: true, alwaysOnTop: true, hasShadow: true, roundedCorners: true,
    backgroundColor: '#00000000', transparent: true,
    webPreferences: { sandbox: true, contextIsolation: true }
  })
  helper = win
  win.setAlwaysOnTop(true, 'floating')
  win.webContents.on('console-message', (details) => {
    if (details.message === 'haligtree-permit:close') win.close()
    else if (details.message === 'haligtree-permit:drag') win.webContents.startDrag({ file: path, icon: icon.isEmpty() ? nativeImage.createFromPath(path) : icon.resize({ width: 64, height: 64 }) })
  })
  const look = await lookNow()
  const ink = look ? { bg: look.float, fg: look.fg, muted: look.muted } : nativeTheme.shouldUseDarkColors ? { bg: '#2a2724', fg: '#ece8e1', muted: '#b5afa5' } : { bg: '#f7f3ec', fg: '#2b2721', muted: '#6b645a' }
  if (win.isDestroyed()) return
  void win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(HELPER_PAGE(icon.isEmpty() ? '' : icon.toDataURL(), !app.isPackaged, ink, !motionOn() || systemPreferences.getAnimationSettings().prefersReducedMotion))}`)
  win.once('ready-to-show', () => win.showInactive())
  // Read every second while it is up, at most ten minutes: granted, it goes, and every window reads again.
  if (watching) clearInterval(watching)
  const until = Date.now() + 10 * 60_000
  watching = setInterval(() => {
    const now = screenStand()
    if (win.isDestroyed() || Date.now() > until || now === 'granted' || now === 'restart') {
      if (!win.isDestroyed()) win.close()
      if (watching) clearInterval(watching)
      watching = null
      recheck()
    }
  }, 1000)
  win.on('closed', () => {
    if (helper === win) helper = null
  })
}

/** System Settings at the permission's own page; for Screen Recording, with the drag helper beside it. */
async function toSettings(id: PermitId): Promise<void> {
  if (fake) {
    qaSeen.opened.push(PANES[id])
    if (id === 'screen') qaSeen.helper++
    fake[id] = 'granted'
    return
  }
  await shell.openExternal(`x-apple.systempreferences:com.apple.preference.security?${PANES[id]}`)
  if (id === 'screen') await showHelper()
}

/**
 * "Grant…": macOS asked the normal way where it lets an app ask, else System Settings. Answers what it reads after,
 * and `settings` when the answer waits on System Settings (the page reads again when its window comes back).
 */
async function grant(id: PermitId): Promise<Stand | 'settings'> {
  const now = (await permits())[id]
  if (now === 'granted') return now
  // Could not be asked: asked again, never sent to System Settings for a refusal that was not one.
  if (now === 'failed' && id === 'speech') return speechStand(true)
  if (now === 'failed' && (id === 'reminders' || id === 'contacts')) return (await frameworks(id))[id]
  if (id === 'screen' || now !== 'unasked') return toSettings(id).then(() => 'settings' as const)
  if (fake) return (fake[id] = 'granted')
  if (id === 'documents') return documentsStand(true)
  if (id === 'speech') return speechStand(true)
  if (id === 'camera' || id === 'mic') return (await systemPreferences.askForMediaAccess(id === 'mic' ? 'microphone' : 'camera').catch(() => false)) ? 'granted' : 'denied'
  return (await frameworks(id))[id]
}

export function registerPermissions(): void {
  ipcMain.handle('haligtree:permissions:read', () => permits())
  // The microphone alone, at once, for a recording that heard nothing: whether macOS lets the app (or, run from source,
  // the terminal it was started from, which macOS asks for instead) use it, so the notice names the real cause.
  ipcMain.handle('haligtree:permissions:mic', () => ({ mic: media('microphone'), source: !app.isPackaged }))
  ipcMain.handle('haligtree:permissions:grant', (_event, id: unknown) => (typeof id === 'string' && id in PANES ? grant(id as PermitId) : 'denied'))
  // Screen Recording takes hold only once Haligtree opens again.
  ipcMain.handle('haligtree:permissions:reopen', () => {
    if (QA) return false
    app.relaunch()
    app.quit()
    return true
  })
  // Back from System Settings (or anywhere): the window in front reads its permissions again.
  app.on('browser-window-focus', (_event, win) => {
    if (win !== helper && !win.isDestroyed()) win.webContents.send('permissions:recheck')
  })
}
