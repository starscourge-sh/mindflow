import { execFile } from 'child_process'
import { createServer } from 'http'
import { BrowserWindow, app, ipcMain, net, shell, systemPreferences } from 'electron'
import { readFileSync, rmSync, writeFileSync } from 'fs'
import { mkdir, readFile, stat, writeFile } from 'fs/promises'
import { join } from 'path'

import { changed, database } from './captures'
import type { Nudge } from './nudge'
import { blockPrefs, pickedOn } from './haligtree'
import { dueAt } from './session-log'
import { blockedSite, hostOf, letThrough, siteSaid, throughOf, withThrough } from './site-hosts'
import { onHandOff, realRoot } from './sandbox'
import { seenTitle, type SeenWindow } from './front-window'
import { saidOnPage } from './page-said'
import cat from '../../resources/blocked-cat.gif?asset'
import meow from '../../resources/blocked-cat-meow.mp3?asset'

/**
 * Websites blocked while a focus round runs. About once a second, while a
 * session is running (not paused, not a break), the app in front is looked
 * at; if it is a browser Haligtree can read, so is the address of its tab, and a
 * blocked site is sent away with Haligtree's own notice under the pill:
 * "“x.com” is blocked until 21:49", with “Allow 5 min”.
 *
 * The tab is sent to a small page Haligtree serves itself, on this Mac only
 * (http://127.0.0.1:port/haligtree-blocked?site=x.com&to=<the address>). It says
 * what is blocked and until when, and asks Haligtree every two seconds whether the
 * site may open yet; the moment it may, it goes on to the page that was asked
 * for. A refresh does the same: once the block is over, Haligtree answers the
 * page's address with the one it carries. The address each tab was on is kept
 * too, and the tab is put back on it the moment the site may open again:
 * allowed, a break, a pause, the session ended (from anywhere), or the site
 * taken off the list. Haligtree going (a quit, a switch to another book or the
 * sandbox) puts them all back first, and they are written down beside the
 * books, so a run after a crash puts back any it finds still on the page.
 *
 * The address is read with AppleScript, which the Mac asks you to allow once
 * for each browser. Refused, that browser is simply not blocked, and Settings
 * says so with the way to the right Privacy pane. Firefox cannot be read this
 * way at all. Tests never touch a real browser: the layer below is swapped
 * for one that reads globalThis.siteBlockFake and keeps what it was asked to do.
 */

type Kind = 'safari' | 'chromium'
/**
 * The browsers whose address can be read, by their bundle id, with how to ask
 * each. Every test build of a browser speaks its browser's AppleScript. A
 * Chrome web app (com.google.Chrome.app.*) has no AppleScript of its own, so
 * it cannot be read and is left out.
 */
const BROWSERS: Record<string, { name: string; kind: Kind }> = {
  'com.apple.Safari': { name: 'Safari', kind: 'safari' },
  'com.apple.SafariTechnologyPreview': { name: 'Safari Technology Preview', kind: 'safari' },
  // Orion (Kagi) answers as Safari does.
  'com.kagi.kagimacOS': { name: 'Orion', kind: 'safari' },
  'com.google.Chrome': { name: 'Google Chrome', kind: 'chromium' },
  'com.google.Chrome.beta': { name: 'Google Chrome Beta', kind: 'chromium' },
  'com.google.Chrome.dev': { name: 'Google Chrome Dev', kind: 'chromium' },
  'com.google.Chrome.canary': { name: 'Google Chrome Canary', kind: 'chromium' },
  'company.thebrowser.Browser': { name: 'Arc', kind: 'chromium' },
  // Dia, Arc's makers' newer browser: asked the same way; if it does not answer, it is simply not blocked.
  'company.thebrowser.dia': { name: 'Dia', kind: 'chromium' },
  'com.brave.Browser': { name: 'Brave', kind: 'chromium' },
  'com.brave.Browser.beta': { name: 'Brave Beta', kind: 'chromium' },
  'com.brave.Browser.nightly': { name: 'Brave Nightly', kind: 'chromium' },
  'com.microsoft.edgemac': { name: 'Microsoft Edge', kind: 'chromium' },
  'com.microsoft.edgemac.Beta': { name: 'Microsoft Edge Beta', kind: 'chromium' },
  'com.microsoft.edgemac.Dev': { name: 'Microsoft Edge Dev', kind: 'chromium' },
  'com.microsoft.edgemac.Canary': { name: 'Microsoft Edge Canary', kind: 'chromium' },
  'com.vivaldi.Vivaldi': { name: 'Vivaldi', kind: 'chromium' },
  'com.vivaldi.Vivaldi.snapshot': { name: 'Vivaldi Snapshot', kind: 'chromium' },
  'com.operasoftware.Opera': { name: 'Opera', kind: 'chromium' },
  'com.operasoftware.OperaGX': { name: 'Opera GX', kind: 'chromium' },
  'org.chromium.Chromium': { name: 'Chromium', kind: 'chromium' }
}
/** The browsers named, each with how to ask it, for the script. */
const kindsOf = (ids: Iterable<string>): string => JSON.stringify(Object.fromEntries([...ids].filter((id) => BROWSERS[id]).map((id) => [id, BROWSERS[id].kind])))

const TEST = !!(process.env.HALIGTREE_USER_DATA || process.env.HALIGTREE_QA_AWAY)
/** “Allow 5 min”: how long a site is let through, this round only. The card is told it with each notice. */
const ALLOW_MINUTES = 5

/** A browser's front tab: its address and which tab it is, or that the Mac refused to let Haligtree read it. */
type Tab = { url: string | null; denied?: boolean; win?: unknown; tab?: unknown }
/** The app in front, and its front tab if it is one of the browsers asked about. */
type Look = { app: string | null; tab: Tab | null }
/**
 * A tab sent away: its browser, the window and tab it is (a Safari tab by its
 * place), the address it was on, when, and the mark on its block page's address.
 */
type Sent = { app: string; win: unknown; tab: unknown; url: string; at?: number; mark?: string }
/** Put back: on its own tab, in a new tab of the browser's front window, or not at all (the browser is closed). */
type Back = 'restored' | 'opened' | 'missed'
type Layer = {
  look: (browsers: string, patient: boolean) => Promise<Look>
  /** `page`: the block page the tab is sent to. */
  away: (app: string, page: string) => Promise<{ win: unknown; tab: unknown } | null>
  /** `open`: the tab gone or moved on, open the address in a new tab instead (only when asked to allow it). */
  back: (sent: Sent, open: boolean) => Promise<Back>
  /** The app in front, its front window's name, and (for the browsers named) its tab's address and name: quick capture's "From". */
  from: (browsers: string, patient: boolean, picked: boolean) => Promise<Record<string, unknown> | null>
}

// One small script, one run per look: the app in front (NSWorkspace, which
// needs no permission) and, if it is one of the browsers named (a JSON map of
// bundle id to kind), its front tab's address, or that tab sent away. The
// browser is only spoken to while it is the app in front, except to put a
// tab back, which never starts a browser that is not running.
const SCRIPT = `function run(argv) {
  ObjC.import('AppKit')
  if (argv[0] === 'from') return JSON.stringify(from(JSON.parse(argv[1]), argv[2] === 'picked'))
  if (argv[0] === 'back') return JSON.stringify({ back: back(JSON.parse(argv[2]), JSON.parse(argv[1])[JSON.parse(argv[2]).app], argv[3] === 'open') })
  var front = $.NSWorkspace.sharedWorkspace.frontmostApplication
  var id = front ? ObjC.unwrap(front.bundleIdentifier) || '' : ''
  var kind = JSON.parse(argv[1])[id]
  if (!kind) return JSON.stringify({ app: id })
  try {
    var win = Application(id).windows[0]
    var tab = kind === 'safari' ? win.currentTab : win.activeTab
    if (argv[0] === 'away') {
      var place = kind === 'safari' ? tab.index() : tab.id()
      tab.url = argv[2]
      return JSON.stringify({ app: id, sent: true, win: win.id(), tab: place })
    }
    return JSON.stringify({ app: id, url: tab.url(), win: win.id(), tab: kind === 'safari' ? tab.index() : tab.id() })
  } catch (e) {
    var n = e.errorNumber
    return JSON.stringify({ app: id, url: null, denied: n === -1743 || n === -1744 })
  }
}
// The words picked in the app in front, read through the Mac's Accessibility (asked for only by Settings' switch): the
// focused element's selected text. Nothing without the permission (the Mac answers an error, read as no words).
function pickedIn(pid) {
  try {
    ObjC.import('ApplicationServices')
    var app = $.AXUIElementCreateApplication(pid)
    var focus = Ref()
    if ($.AXUIElementCopyAttributeValue(app, $('AXFocusedUIElement'), focus) !== 0) return ''
    var text = Ref()
    if ($.AXUIElementCopyAttributeValue(focus[0], $('AXSelectedText'), text) !== 0) return ''
    return ObjC.unwrap(ObjC.castRefToObject(text[0])) || ''
  } catch (e) { return '' }
}
function from(kinds, picked) {
  ObjC.import('CoreGraphics')
  var front = $.NSWorkspace.sharedWorkspace.frontmostApplication
  if (!front) return {}
  var id = ObjC.unwrap(front.bundleIdentifier) || '', pid = front.processIdentifier
  // Its windows the Mac calls on screen, front to back, with where they are (no permission needed) and their names
  // (given only with Screen Recording allowed, never asked for here), and the displays in the same top-left
  // coordinates: front-window.ts decides whether any of them can really be seen.
  var list = ObjC.deepUnwrap(ObjC.castRefToObject($.CGWindowListCopyWindowInfo($.kCGWindowListOptionOnScreenOnly | $.kCGWindowListExcludeDesktopElements, $.kCGNullWindowID))) || []
  var wins = list.filter(function (one) { return one.kCGWindowOwnerPID === pid }).map(function (one) {
    var b = one.kCGWindowBounds || {}
    return { layer: one.kCGWindowLayer, alpha: one.kCGWindowAlpha, x: b.X, y: b.Y, w: b.Width, h: b.Height, name: one.kCGWindowName || '' }
  })
  var screens = $.NSScreen.screens.js, top = screens.length ? screens[0].frame.size.height : 0
  var displays = screens.map(function (one) { var f = one.frame; return { x: f.origin.x, y: top - f.origin.y - f.size.height, w: f.size.width, h: f.size.height } })
  var said = { app: id, name: ObjC.unwrap(front.localizedName) || '', pid: pid, wins: wins, displays: displays }
  if (picked) said.picked = String(pickedIn(pid)).slice(0, 4000)
  var kind = kinds[id]
  if (!kind) return said
  try {
    var tab = kind === 'safari' ? Application(id).windows[0].currentTab : Application(id).windows[0].activeTab
    said.url = tab.url()
    said.page = kind === 'safari' ? tab.name() : tab.title()
    // A private window is never recorded: Chromium says so, and Safari's private start page says so.
    try {
      said.private = kind === 'safari' ? /private browsing/i.test(said.page || '') : String(Application(id).windows[0].mode()) === 'incognito'
    } catch (e2) { said.private = false }
  } catch (e) {
    said.denied = e.errorNumber === -1743 || e.errorNumber === -1744
  }
  return said
}
function back(sent, kind, open) {
  try {
    var b = Application(sent.app)
    if (!kind || !b.running()) return 'missed'
    var wins = b.windows()
    for (var i = 0; i < wins.length; i++) {
      var tabs = kind === 'safari' ? (wins[i].id() === sent.win ? [wins[i].tabs[sent.tab - 1]] : []) : wins[i].tabs()
      for (var j = 0; j < tabs.length; j++) {
        var t = tabs[j]
        try {
          if (kind !== 'safari' && String(t.id()) !== String(sent.tab)) continue
          var now = t.url()
          // Gone on by itself (the block page does once the site may open): back already.
          if (now === sent.url) return 'restored'
          // Still on the block page (this run's or an earlier one's) or blank: put back. Anything else: moved on.
          if (now && now !== 'about:blank' && !/^http:\\/\\/127\\.0\\.0\\.1:\\d+\\/haligtree-blocked/.test(now)) break
          t.url = sent.url
          return 'restored'
        } catch (e) {}
      }
    }
    if (!open) return 'missed'
    if (!b.windows.length) {
      if (kind === 'safari') b.Document().make()
      else b.Window().make()
      var fresh = b.windows[0]
      ;(kind === 'safari' ? fresh.currentTab : fresh.activeTab).url = sent.url
      return 'opened'
    }
    var w = b.windows[0]
    var made = b.Tab({ url: sent.url })
    w.tabs.push(made)
    try { if (kind === 'safari') w.currentTab = made; else w.activeTabIndex = w.tabs.length } catch (e) {}
    return 'opened'
  } catch (e) {
    return 'missed'
  }
}`
const ask = (args: string[], timeout: number): Promise<Record<string, unknown> | null> =>
  new Promise((done) => execFile('/usr/bin/osascript', ['-l', 'JavaScript', '-e', SCRIPT, ...args], { timeout }, (error, out) => {
    if (error) return done(null)
    try {
      done(JSON.parse(out.trim()))
    } catch {
      done(null)
    }
  }))

const realLayer: Layer = {
  // The first ask of a browser may bring the Mac's "allow Haligtree to control" question: waited on, not cut off.
  look: async (browsers, patient) => {
    const said = await ask(['tab', browsers], patient ? 90_000 : 2500)
    const app = typeof said?.app === 'string' ? said.app : null
    return { app, tab: said && ('url' in said || said.denied) ? { url: typeof said.url === 'string' ? said.url : null, denied: said.denied === true, win: said.win, tab: said.tab } : null }
  },
  away: async (one, page) => {
    const said = await ask(['away', kindsOf([one]), page], 2500)
    return said?.sent === true ? { win: said.win, tab: said.tab } : null
  },
  back: async (sent, open) => {
    const said = await ask(['back', kindsOf([sent.app]), JSON.stringify(sent), open ? 'open' : 'only'], 5000)
    return said?.back === 'restored' || said?.back === 'opened' ? said.back : 'missed'
  },
  // The first ask of a browser may bring the Mac's question: waited on, as a look does.
  from: (browsers, patient, picked) => ask(['from', browsers, picked ? 'picked' : ''], patient ? 90_000 : 2500)
}
/** `win`, `tab`: which tab is in front; `back`: what putting a tab back finds, by default its tab still blank (restored). */
type Fake = { app: string; picked?: string; url?: string | null; denied?: boolean; win?: number; tab?: number; back?: Back; name?: string; title?: string; page?: string; private?: boolean; wins?: SeenWindow[] }
const fake = (): Fake | null => (globalThis as { siteBlockFake?: Fake | null }).siteBlockFake ?? null
const fakeLayer: Layer = {
  // Each look counted, so a test can see one run a tick.
  look: async (browsers) => {
    const now = fake()
    const store = globalThis as { siteBlockLooks?: number }
    store.siteBlockLooks = (store.siteBlockLooks ?? 0) + 1
    return { app: now?.app ?? null, tab: now && now.app in JSON.parse(browsers) ? { url: now.url ?? null, denied: now.denied === true, win: now.win ?? 1, tab: now.tab ?? 1 } : null }
  },
  away: async (one, page) => {
    const store = globalThis as { siteBlockAway?: { app: string; url: string | null | undefined; page: string; at: number }[] }
    ;(store.siteBlockAway ??= []).push({ app: one, url: fake()?.url, page, at: Date.now() })
    const now = fake()
    if (now?.app === one) now.url = page
    return { win: now?.win ?? 1, tab: now?.tab ?? 1 }
  },
  // Each ask kept, with the address it carried, so a test can see where each tab was put back to.
  back: async (sent, open) => {
    const now = fake()
    const said: Back = now?.back ?? 'restored'
    const result: Back = said === 'restored' ? 'restored' : open && said === 'opened' ? 'opened' : 'missed'
    const store = globalThis as { siteBlockBack?: (Sent & { open: boolean; result: Back; at: number })[] }
    ;(store.siteBlockBack ??= []).push({ ...sent, open, result, at: Date.now() })
    if (result !== 'missed' && now?.app === sent.app && (now.url === 'about:blank' || isBlockPage(now.url))) now.url = sent.url
    return result
  },
  // The browser read only when named, as the real one is; each ask kept, with whether it waited for the Mac's question.
  from: async (browsers, patient, picked) => {
    const now = fake()
    const store = globalThis as { boxFromAsks?: { patient: boolean; at: number }[] }
    ;(store.boxFromAsks ??= []).push({ patient, at: Date.now() })
    if (!now) return null
    // Its windows as the Mac would list them: by default one in plain view, named as the stand-in says.
    const said: Record<string, unknown> = {
      app: now.app, name: now.name ?? '', pid: 0, displays: [{ x: 0, y: 0, w: 1440, h: 900 }], ...(picked && now.picked ? { picked: now.picked } : {}),
      wins: now.wins ?? [{ layer: 0, alpha: 1, x: 100, y: 60, w: 900, h: 700, name: now.title ?? '' }]
    }
    return now.app in JSON.parse(browsers) ? { ...said, ...(now.denied ? { denied: true } : { url: now.private ? '' : (now.url ?? ''), page: now.private ? '' : (now.page ?? ''), private: !!now.private }) } : said
  }
}
const layer = TEST ? fakeLayer : realLayer

/**
 * What you were in when quick capture came up, for its "From" chip: the app in front (never Haligtree), its front
 * window's name where the Mac gives it (only with Screen Recording already allowed; never asked for here), and, for a
 * browser that has let Haligtree read it once, its tab's address and name. A browser not asked yet is not spoken to
 * until `asking` (the chip's "Add the page"), which brings the Mac's own question; `ask` says which the chip offers.
 */
export type BoxFrom = { app: string; title: string; url: string; page: string; browser: string; ask: '' | 'ask' | 'denied'; /** The words picked there, with Settings' “Keep the words you had picked” on; '' else. */ picked: string }
/** The browsers that answered once, by bundle id, kept with the settings so the next capture reads them unasked. */
const pageFrom = {
  read: (): string[] => {
    try {
      const said = JSON.parse((database().prepare("select value from settings where key = 'pageFrom'").get() as { value: string } | undefined)?.value ?? '[]')
      return Array.isArray(said) ? said.filter((one): one is string => typeof one === 'string') : []
    } catch {
      return []
    }
  },
  write: (ids: string[]): void => void database().prepare("insert or replace into settings (key, value) values ('pageFrom', ?)").run(JSON.stringify(ids))
}
export async function boxFrom(asking: boolean): Promise<BoxFrom | null> {
  const allowed = pageFrom.read()
  // The words picked there: only with the switch on, and the Mac's Accessibility given (never asked for from here).
  const picking = pickedOn() && (TEST || systemPreferences.isTrustedAccessibilityClient(false))
  let said = await layer.from(kindsOf(allowed), false, picking)
  const id = typeof said?.app === 'string' ? said.app : ''
  if (!said || !id || said.pid === process.pid) return null
  // In front, but none of its windows to be seen (an empty AeroSpace workspace): not where you were.
  const title = seenTitle(Array.isArray(said.wins) ? said.wins : [], Array.isArray(said.displays) ? said.displays : [])
  if (title === null) return null
  const browser = BROWSERS[id]
  if (asking && browser && !allowed.includes(id)) said = (await layer.from(kindsOf([id]), true, picking)) ?? said
  const hidden = said.private === true
  const url = hidden ? '' : (typeof said.url === 'string' && /^https?:\/\//i.test(said.url) ? said.url : '')
  // Answered: read unasked from now on. Refused since: asked again only from the chip.
  if (browser && url && !allowed.includes(id)) pageFrom.write([...allowed, id])
  if (browser && said.denied && allowed.includes(id)) pageFrom.write(allowed.filter((one) => one !== id))
  const text = (value: unknown): string => (typeof value === 'string' ? value.trim().slice(0, 300) : '')
  return {
    app: text(said.name) || browser?.name || '',
    title: hidden ? '' : text(title),
    url,
    page: hidden ? '' : (url ? text(said.page) : ''),
    browser: browser?.name ?? '',
    ask: hidden || !browser || url ? '' : said.denied ? 'denied' : allowed.includes(id) ? '' : 'ask',
    // A private window's words are never kept, as its page is not.
    picked: hidden || !picking ? '' : (typeof said.picked === 'string' ? said.picked.trim().slice(0, 4000) : '')
  }
}

/** The block page's address, this run's or an earlier run's (another port). */
const isBlockPage = (url: string | null | undefined): boolean => /^http:\/\/127\.0\.0\.1:\d+\/haligtree-blocked/.test(url ?? '')
/** The cat peeking up from the bottom edge of the block page, read once, carried in the page itself. */
let catData: string | null = null
let meowData: string | null = null
/** How loud the meow is, of the browser's own full volume (the user's ask, 13 Nov: 60%). */
const MEOW_LEVEL = 0.6
/** Its meow, for whoever clicks it: an easter egg. */
const catMeow = (): string => {
  if (meowData === null) {
    try {
      meowData = `data:audio/mpeg;base64,${readFileSync(meow).toString('base64')}`
    } catch {
      meowData = ''
    }
  }
  return meowData
}
const catImage = (): string => {
  if (catData === null) {
    try {
      catData = `data:image/gif;base64,${readFileSync(cat).toString('base64')}`
    } catch {
      catData = ''
    }
  }
  return catData
}
/** The theme you wear, read off the main window as the page is asked for, so the block page is in your colours. */
type Colours = { bg: string; fg: string; muted: string; primary: string; purple: string }
const lookNow = async (): Promise<Colours | null> => {
  const home = BrowserWindow.getAllWindows().find((one) => !one.isDestroyed() && one.webContents.getURL().includes('view=home'))
  if (!home) return null
  const read = home.webContents.executeJavaScript(`(() => { const s = getComputedStyle(document.documentElement); const v = (n) => s.getPropertyValue(n).trim(); return { bg: v('--background'), fg: v('--foreground'), muted: v('--muted-foreground'), primary: v('--primary'), purple: v('--tt-color-text-purple') } })()`) as Promise<Colours>
  const look = await Promise.race([read, new Promise<null>((done) => setTimeout(() => done(null), 400))]).catch(() => null)
  // Only colours: nothing that could close the style it is put in.
  const clean = (one: string): string => (/^[\w\s#%().,\/-]{1,80}$/.test(one) ? one : '')
  return look && clean(look.bg) && clean(look.fg) ? { bg: clean(look.bg), fg: clean(look.fg), muted: clean(look.muted) || clean(look.fg), primary: clean(look.primary) || clean(look.fg), purple: clean(look.purple) || clean(look.primary) } : null
}
const escape = (text: string): string => text.replace(/[&<>"']/g, (one) => `&#${one.charCodeAt(0)};`)
/**
 * The block page: what is blocked and until when, and a quiet line saying the
 * tab goes on by itself. It never reloads itself: it asks with a quiet fetch
 * every two seconds (at once when the tab comes back into view); told the site
 * may open, or not answered at all (Haligtree quit, so nothing blocks it), it
 * goes on to the page asked for, once. Leaving, it says so, so Haligtree knows
 * the tab is no longer on it. Light or dark as the Mac is.
 */
/** `task`: the round is on a task, so the page offers to let the site through for it. */
const blockPage = (site: string, until: string | null, look: Colours | null, task = false): string => `<!doctype html><html><head><meta charset="utf-8"><title>${escape(siteSaid(site))} is blocked</title>
<meta name="color-scheme" content="light dark"><style>
body{margin:0;min-height:100vh;display:grid;place-items:center;user-select:none;-webkit-user-select:none;cursor:default;font:16px/1.5 -apple-system,BlinkMacSystemFont,sans-serif;background:#f6f5f2;color:#1d1c1a}
@media (prefers-color-scheme:dark){body{background:#1b1a19;color:#ecebe8}p{color:#a9a7a2}}
main{max-width:30rem;padding:2rem;text-align:center}.through{margin-top:1.6rem}#through{font:inherit;font-size:.9rem;padding:.45rem .9rem;border-radius:9px;border:1px solid color-mix(in oklab,currentColor 22%,transparent);background:color-mix(in oklab,currentColor 7%,transparent);color:inherit;cursor:pointer}#through:disabled{opacity:.5;cursor:default}#wait{opacity:.7}.through-said{font-size:.8rem;opacity:.75}img{position:fixed;left:50%;bottom:0;width:126px;height:141px;transform:translateX(-50%);-webkit-user-drag:none;cursor:pointer}h1{font-size:1.6rem;font-weight:600;margin:0 0 .6rem}p{margin:.3rem 0;color:#6a6862}
${look ? `body{background:${look.bg};color:${look.fg}}p{color:${look.muted}}
.shine{background-image:linear-gradient(100deg,${look.primary} 0%,${look.primary} 38%,color-mix(in oklab,${look.primary} 45%,white) 47%,color-mix(in oklab,${look.primary} 65%,${look.purple}) 53%,${look.primary} 62%,${look.primary} 100%);background-size:300% 100%;background-position:30% 0;-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;animation:sheen 7s cubic-bezier(.65,0,.35,1) .6s infinite}
@keyframes sheen{0%{background-position:100% 0}30%,100%{background-position:0% 0}}
@media (prefers-reduced-motion:reduce){.shine{animation:none}}` : ''}
</style></head><body><main><h1><span class="shine">“${escape(siteSaid(site))}”</span> is blocked${until ? ' until <span id="until" class="shine"></span>' : ' while you focus'}</h1>
<p>Haligtree is keeping it closed for this focus round.</p>
<p>This tab goes on to the page you asked for once the round ends, and a refresh then takes you there too.</p>${task ? `
<p class="through"><button id="through" type="button" disabled>Let it through for this task <span id="wait">in 5</span></button></p>
<p class="through-said">Kept on the task, for its later sessions too. Its details take it off again.</p>` : ''}</main>${catImage() ? `<img id="cat" src="${catImage()}" alt="" draggable="false">` : ''}${catMeow() ? `<audio id="meow" src="${catMeow()}" preload="auto"></audio>` : ''}
<script>
var cat = document.getElementById('cat'), meow = document.getElementById('meow')
if (cat && meow) cat.addEventListener('click', function () { meow.volume = ${MEOW_LEVEL}; meow.currentTime = 0; meow.play().catch(function () {}) })
var q = new URLSearchParams(location.search), until = ${JSON.stringify(until)}
var u = document.getElementById('until')
if (u && until) u.textContent = new Date(until).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
var timer, gone = false
function go() { var to = q.get('to'); if (!gone && /^https?:/i.test(to || '')) (gone = true), location.replace(to) }
function ask() {
  clearTimeout(timer)
  fetch('/haligtree-blocked/state' + location.search, { cache: 'no-store' }).then(function (r) { return r.json() })
    .then(function (s) { if (!s.blocked) go(); else timer = setTimeout(ask, 2000) }, go)
}
timer = setTimeout(ask, 2000)
var through = document.getElementById('through'), wait = document.getElementById('wait'), left = 5
// A short wait before it can be pressed: letting a site through stays a choice, never a reflex.
if (through) {
  var count = setInterval(function () {
    left -= 1
    if (left > 0) { wait.textContent = 'in ' + left; return }
    clearInterval(count); wait.textContent = ''; through.disabled = false
  }, 1000)
  through.addEventListener('click', function () {
    through.disabled = true
    fetch('/haligtree-blocked/through' + location.search, { method: 'POST' }).then(ask, ask)
  })
}
document.addEventListener('visibilitychange', function () { if (!document.hidden) ask() })
addEventListener('pagehide', function () { navigator.sendBeacon('/haligtree-blocked/gone' + location.search) })
</script></body></html>`

/** The focus round running now, if one is: its session, and when it ends (null with no length). */
type Round = { id: string; until: number | null; /** Its task's sites let through (site-hosts.ts throughOf). */ through: string[]; task: string | null }
function runningRound(): Round | null {
  const rows = database().prepare(`select id, task_id as taskId, started_at as startedAt, planned_ms as plannedMs, paused_ms as pausedMs, paused_at as pausedAt, rounds, kind
    from sessions where ended_at is null order by started_at desc`).all() as { id: string; taskId: string; startedAt: string; plannedMs: number | null; pausedMs: number; pausedAt: string | null; rounds: string | null; kind: string | null }[]
  for (const row of rows) {
    if (row.pausedAt || row.kind === 'break') continue
    // A plain timer ("5m tea") is not focus; Pomodoro rounds are, but only their work stretches.
    if (row.taskId === '' && row.kind !== 'focus') {
      let phase = ''
      try {
        phase = row.rounds ? String(JSON.parse(row.rounds).phase ?? '') : ''
      } catch {
        phase = ''
      }
      if (phase !== 'work') continue
    }
    const until = dueAt(row.startedAt, row.pausedMs, row.plannedMs)
    const through = row.taskId ? throughOf((database().prepare('select sites_through as s from tasks where id = ?').get(row.taskId) as { s: string | null } | undefined)?.s) : []
    return { id: row.id, until: until && until > Date.now() ? until : null, through, task: row.taskId || null }
  }
  return null
}

/** The notice, said near the pill: a site sent away, and until when. */
type BlockNotice = Extract<Nudge, { kind: 'blocked' }>

export function registerSiteBlock({ notify }: { notify: (notice: BlockNotice) => void }): void {
  const db = database()
  db.exec('create table if not exists session_blocks (session_id text not null, site text not null, count integer not null default 0, primary key (session_id, site))')
  db.exec('delete from session_blocks where session_id not in (select id from sessions)')

  // Let through for a while, this round only: the site, until when.
  let allowed = new Map<string, number>()
  // Sites already said in a notice this round: said once, so a closed notice stays closed
  // and a tab sent away again (a refresh, the back button) never brings it back.
  let told = new Set<string>()
  let roundOf: string | null = null
  // Tabs sent away, by site, each with the address it was on: put back once the site may open.
  // Kept in a file beside every book, not in one, so whichever run comes next can put them back.
  const file = join(realRoot(), 'site-block-tabs.json')
  const sent = new Map<string, Sent[]>()
  try {
    for (const [site, tabs] of JSON.parse(readFileSync(file, 'utf8')) as [string, Sent[]][]) if (Array.isArray(tabs)) sent.set(site, tabs)
  } catch {
    // None left blank.
  }
  const keep = (): void => {
    try {
      if (sent.size) writeFileSync(file, JSON.stringify([...sent]))
      else rmSync(file, { force: true })
    } catch {
      // Kept in this run only.
    }
  }
  const putBack = async (site: string, open: boolean): Promise<Back | null> => {
    const tabs = sent.get(site)
    if (!tabs?.length) return null
    sent.delete(site)
    keep()
    const results = await Promise.all(tabs.map((one) => layer.back(one, open).catch((): Back => 'missed')))
    return results.includes('restored') ? 'restored' : results.includes('opened') ? 'opened' : 'missed'
  }
  // A site may open when no round runs (a break, a pause, the session ended), it is off the list, or it is allowed.
  const release = async (round: Round | null, list: readonly string[]): Promise<void> => {
    for (const [site, tabs] of [...sent]) {
      const open = !round || (allowed.get(site) ?? 0) > Date.now() || tabs.every((one) => blockedSite(one.url, list) !== site)
      if (open) await putBack(site, false)
    }
  }
  const putAllBack = (): Promise<unknown> => Promise.all([...sent.keys()].map((site) => putBack(site, false)))
  // Going, every tab sent away is put back first: a quit waits for it (3 seconds at most);
  // a switch to another book stops looking and puts them back while the next run starts.
  let going = false
  onHandOff(() => void ((going = true), putAllBack()))
  app.on('before-quit', (event) => {
    if (going || !sent.size) return
    going = true
    event.preventDefault()
    void Promise.race([putAllBack(), new Promise((done) => setTimeout(done, 3000))]).finally(() => app.quit())
  })
  // Whether a site is still kept closed now, for the block page: a round running, the address on the list, not allowed.
  const stillBlocked = (site: string, to: string): { blocked: boolean; until: string | null; task: boolean } => {
    const { siteBlock, blockSites: list } = blockPrefs()
    const round = siteBlock && list.length ? runningRound() : null
    const blocked = !!round && blockedSite(to, letThrough(list, round.through)) === site && !((allowed.get(site) ?? 0) > Date.now())
    return { blocked, until: blocked && round?.until ? new Date(round.until).toISOString() : null, task: blocked && !!round?.task }
  }
  // When each block page (by the mark on its address) last asked; 0 once it said it was leaving.
  const seen = new Map<string, number>()
  // A tab already sent to this site's block page that is still on it: loaded or asked within
  // the last few seconds and not gone. Some browsers (Dia, Arc) keep reporting the old address
  // for a while after the tab was sent away; sent away again each second, it reloaded the
  // page over and over. A tab that really goes back to the site has left its block page, so
  // it is sent away again at the next look.
  const onBlockPage = (site: string, app: string, tab: Tab): boolean =>
    (sent.get(site) ?? []).some((one) => {
      if (one.app !== app || (tab.tab !== undefined && (String(one.tab) !== String(tab.tab) || String(one.win) !== String(tab.win)))) return false
      const last = one.mark && seen.has(one.mark) ? seen.get(one.mark)! : (one.at ?? 0)
      return Date.now() - last < 5000
    })
  // The block page, served on this Mac only. The address it carries is only ever a web page's.
  let pageBase: string | null = null
  const server = createServer((request, answer) => {
    const asked = new URL(request.url ?? '/', 'http://127.0.0.1')
    const site = asked.searchParams.get('site') ?? ''
    const to = asked.searchParams.get('to') ?? ''
    const mark = asked.searchParams.get('n')
    if (!asked.pathname.startsWith('/haligtree-blocked') || !/^https?:\/\//i.test(to)) return void answer.writeHead(404).end()
    if (asked.pathname === '/haligtree-blocked/gone') return void (mark && seen.set(mark, 0), answer.writeHead(204).end())
    if (mark) seen.set(mark, Date.now())
    const now = stillBlocked(site, to)
    // "Let it through for this task", from the block page: the site joins the task's own, kept for its later sessions too.
    if (asked.pathname === '/haligtree-blocked/through' && request.method === 'POST') {
      const round = runningRound()
      if (round?.task && now.blocked) {
        const kept = (db.prepare('select sites_through as s from tasks where id = ?').get(round.task) as { s: string | null } | undefined)?.s
        db.prepare('update tasks set sites_through = ? where id = ?').run(withThrough(kept, site), round.task)
        changed()
      }
      return void answer.writeHead(204).end()
    }
    if (asked.pathname === '/haligtree-blocked/state') return void answer.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(now))
    // A refresh once the block is over: straight on to the page asked for.
    if (!now.blocked) return void answer.writeHead(302, { location: to, 'cache-control': 'no-store' }).end()
    void lookNow().then((look) => answer.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }).end(blockPage(site, now.until, look, now.task)))
  })
  server.on('error', () => undefined)
  server.listen(0, '127.0.0.1', () => {
    const where = server.address()
    if (where && typeof where === 'object') pageBase = `http://127.0.0.1:${where.port}/haligtree-blocked`
  })
  app.on('will-quit', () => server.close())
  let marks = 0
  const pageFor = (site: string, url: string, mark?: string): string => (pageBase ? `${pageBase}?${new URLSearchParams({ site, to: url, ...(mark ? { n: mark } : {}) })}` : 'about:blank')
  // For the probes: the page a site's tab would be sent to.
  ;(globalThis as { siteBlockPage?: (site: string, url: string) => string }).siteBlockPage = pageFor

  // Browsers the Mac refused, by name, for Settings; and those asked at least once.
  const denied = new Set<string>()
  const asked = new Set<string>()

  const tick = async (): Promise<void> => {
    if (going) return
    const { siteBlock, blockSites: listed } = blockPrefs()
    const round = siteBlock && listed.length ? runningRound() : null
    if (round && round.id !== roundOf) (roundOf = round.id, (allowed = new Map()), (told = new Set()))
    // The task in hand lets its own sites through: those are not blocked in its sessions.
    const list = round ? letThrough(listed, round.through) : listed
    await release(round, list)
    if (!round) return
    // One look a tick, at the browsers already asked once. One not asked yet
    // is looked at again on its own, waiting for the Mac's question if it comes.
    const look = await layer.look(kindsOf(asked), false)
    const front = look.app
    const browser = front ? BROWSERS[front] : undefined
    if (!front || !browser) return
    let tab = look.tab
    if (!tab) {
      const first = await layer.look(kindsOf([front]), true)
      asked.add(front)
      if (first.app !== front || !first.tab) return
      tab = first.tab
    }
    if (tab.denied) return void (!denied.has(browser.name) && (denied.add(browser.name), changed()))
    if (denied.delete(browser.name)) changed()
    const site = blockedSite(tab.url, list)
    if (!site || (allowed.get(site) ?? 0) > Date.now() || onBlockPage(site, front, tab)) return
    const url = tab.url!
    const mark = `${Date.now().toString(36)}${(marks++).toString(36)}`
    const place = await layer.away(front, pageFor(site, url, mark))
    if (!place) return
    sent.set(site, [...(sent.get(site) ?? []), { app: front, ...place, url, at: Date.now(), mark }])
    keep()
    db.prepare('insert into session_blocks (session_id, site, count) values (?, ?, 1) on conflict (session_id, site) do update set count = count + 1').run(round.id, site)
    if (told.has(site)) return
    told.add(site)
    notify({ kind: 'blocked', id: site, site, until: round.until ? new Date(round.until).toISOString() : null, allowMinutes: ALLOW_MINUTES })
  }
  // One look at a time, each a second after the last ended: never a pile of waiting asks.
  const loop = (): void => void setTimeout(() => void tick().catch(() => undefined).finally(loop), 1000)
  loop()

  const handle = (channel: string, run: (...args: never[]) => unknown): void =>
    void ipcMain.handle(`haligtree:${channel}`, (_event, ...args) => run(...(args as never[])))
  // For Settings: the browsers the Mac would not let Haligtree read.
  handle('site-block:state', () => ({ denied: [...denied] }))
  // Let through for a while, its tab put straight back on the page it was on
  // (a new tab if that one was closed or moved on). Gives back until when, for
  // the card to say, and `missed` when the page could not be opened again.
  handle('site-block:allow', async (site: string) => {
    if (typeof site !== 'string' || !site) return null
    const until = Date.now() + ALLOW_MINUTES * 60_000
    allowed.set(site, until)
    // Blocked again once the allowance ends, it is said again then.
    told.delete(site)
    const back = await putBack(site, true)
    return { until: new Date(until).toISOString(), missed: back === 'missed' }
  })
  // The Mac's Privacy & Security, at Automation: where a browser is allowed again.
  handle('site-block:privacy', () => void shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_Automation'))
  // Quick capture's "From": what you were in as it came up; `asking`, the chip's "Add the page", may bring the Mac's question.
  handle('box:from', (asking: boolean) => boxFrom(asking === true))
  // A quote's "Who said it" offer: the author the page in front states, read from its head. Under test, the stand-in
  // page a probe sets (no outside services); else the page itself, at most 4 seconds and 1.5 MB.
  // Settings' “Keep the words you had picked”: whether the Mac lets Haligtree read them; `ask`, its own question once,
  // and `open`, Privacy & Security at Accessibility. Under test, always allowed and nothing shown.
  handle('box:picked-access', (how: string) => {
    if (TEST) return true
    if (how === 'open') void shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility')
    return systemPreferences.isTrustedAccessibilityClient(how === 'ask')
  })
  handle('box:said-from', (url: string) => saidOnPage(String(url ?? ''), async (href) => {
    if (TEST) return (globalThis as { pageSaidFake?: Record<string, string> }).pageSaidFake?.[href] ?? null
    const got = await net.fetch(href, { signal: AbortSignal.timeout(4000) })
    if (!got.ok || !/html/i.test(got.headers.get('content-type') ?? '')) return null
    return (await got.text()).slice(0, 1_500_000)
  }))
  // How often each site was sent away in a session, most first.
  handle('site-block:session', (sessionId: string) =>
    db.prepare('select site, count from session_blocks where session_id = ? order by count desc, site').all(String(sessionId)))
  // Each session's sites sent away from a time on, with when the session began: Stats adds them up by week and month, Wrapped over its span.
  handle('site-block:since', (since: string) =>
    db.prepare('select b.site, b.count, s.started_at as at from session_blocks b join sessions s on s.id = b.session_id where s.started_at >= ? order by s.started_at').all(String(since)))
  handle('site-block:icon', (site: string) => iconOf(site))
}

/**
 * A site's small picture, fetched once from the site itself (its
 * favicon.ico, or the icon its front page names) and kept in Haligtree's folder.
 * Never in a test run, and a site with none is asked again only after a week.
 * Null: the field draws the site's first letter instead.
 */
const fetching = new Map<string, Promise<string | null>>()
async function iconOf(site: string): Promise<string | null> {
  const host = hostOf(String(site ?? ''))
  if (!host || TEST) return null
  const dir = join(app.getPath('userData'), 'site-icons')
  const kept = join(dir, `${host}.icon`)
  const none = join(dir, `${host}.none`)
  try {
    const [bytes, type] = await Promise.all([readFile(kept), readFile(`${kept}.type`, 'utf8')])
    return `data:${type};base64,${bytes.toString('base64')}`
  } catch {
    // Not kept yet.
  }
  try {
    if (Date.now() - (await stat(none)).mtimeMs < 7 * 86_400_000) return null
  } catch {
    // Never missed.
  }
  if (!fetching.has(host))
    fetching.set(host, (async () => {
      const found = await fetchIcon(host)
      // Not reached at all (offline): nothing kept, so it is asked again next time.
      if (!found) return null
      await mkdir(dir, { recursive: true }).catch(() => undefined)
      if (found === 'none') return (await writeFile(none, '').catch(() => undefined), null)
      await writeFile(kept, found.bytes).catch(() => undefined)
      await writeFile(`${kept}.type`, found.type).catch(() => undefined)
      return `data:${found.type};base64,${found.bytes.toString('base64')}`
    })().finally(() => fetching.delete(host)))
  return fetching.get(host)!
}

/** The site's picture; 'none' when the site answered but has none; null when it could not be reached. */
async function fetchIcon(host: string): Promise<{ bytes: Buffer; type: string } | 'none' | null> {
  // Answered but not a picture: null. Not reached at all: it throws.
  const image = async (url: string): Promise<{ bytes: Buffer; type: string } | null> => {
    const answer = await net.fetch(url, { signal: AbortSignal.timeout(5000) })
    const type = (answer.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase()
    if (!answer.ok || !/^image\//.test(type)) return null
    const bytes = Buffer.from(await answer.arrayBuffer())
    return bytes.length > 0 && bytes.length < 256_000 ? { bytes, type } : null
  }
  try {
    const direct = await image(`https://${host}/favicon.ico`)
    if (direct) return direct
    const page = await net.fetch(`https://${host}/`, { signal: AbortSignal.timeout(5000) })
    const html = (await page.text()).slice(0, 200_000)
    const link = [...html.matchAll(/<link\b[^>]*>/gi)].map((one) => one[0]).find((tag) => /rel=["'][^"']*\bicon\b/i.test(tag))
    const href = link?.match(/href=["']([^"']+)["']/i)?.[1]
    return (href && (await image(new URL(href, page.url || `https://${host}/`).href))) || 'none'
  } catch {
    return null
  }
}
