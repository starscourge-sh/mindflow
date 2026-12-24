// Shared for the sandbox runs: open the app (QA_ARGS says whether it is the
// sandbox), find the main window, wait for the seed, and a few helpers.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { audit } from './page-audit.mjs'
import { open } from './harness.mjs'

/**
 * The owner setup (qa/run-one.sh <probe>+owner, the gate's second list qa/standing-owner.txt): the app opened as the
 * owner has it, not as a fresh sandbox. Their look and keys (Vim on, Relative numbers following it, their theme, the
 * sidebar as they left it: everything the app keeps in localStorage, read from a copy of their book by
 * qa/owner-look.cjs), their window's size, their real-sized book (the book-master copy) and focus kept as events
 * (HALIGTREE_QA_FOCUS, src/main/index.ts). Null outside it.
 */
const OWNER = process.env.OWNER_SETUP ? JSON.parse(readFileSync(process.env.OWNER_LOOK, 'utf8')) : null

// The clock moved by `offset` ms, in main or a window: kept in qa/clock.cjs, which also moves it as the app starts.
export { shiftClock } from './clock.cjs'

/**
 * A quiet hour for quick capture's probes: mid-afternoon, when no practice is offered at the hour. In the evening
 * the box offers one ("21:00 Read twenty pages before bed") and, while it is up, the box is not the one-line pill, so
 * a probe of the pill passed or failed by the real clock. Every pill probe runs at this hour: `sandbox({ at: CALM_HOUR })`.
 */
export const CALM_HOUR = '14:10'

/**
 * A new note in Writing, made as a person makes one: Writing in the sidebar, its “New note” (the page's own button and
 * the floating one at the window's foot both say so since 18 Dec; both make a kept note), the title typed, ↵. Says the
 * opened note's id, or null. Every probe that starts from a fresh page of its own makes it here, so a renamed button is
 * read in one place.
 */
export async function newWritingNote(h, title, { delay = 8 } = {}) {
  await h.locator('nav, aside').getByText('Writing', { exact: true }).first().click(); await h.waitForTimeout(600)
  await h.getByRole('button', { name: 'New note', exact: true }).last().click(); await h.waitForTimeout(900)
  if (title.length > 60) await h.keyboard.insertText(title); else await h.keyboard.type(title, { delay })
  await h.keyboard.press('Enter'); await h.waitForTimeout(300)
  return h.evaluate(() => [...document.querySelectorAll('[data-open]')].find((one) => one.checkVisibility() && one.querySelector('.tiptap'))?.getAttribute('data-open') ?? null)
}

/**
 * An open note's kind picked as a person picks it: its chip under the title (or in its details) pressed, then the kind
 * by its words in the list (`before` runs with the list open). Says what the chip read before, or null when no chip is
 * in sight.
 */
export async function pickKind(h, id, job, before = async () => {}) {
  const chip = h.locator(`[data-open="${id}"] [data-kind-property]`).filter({ visible: true }).first()
  const was = await chip.innerText({ timeout: 4000 }).catch(() => null)
  await chip.click({ timeout: 4000 }).catch(() => {}); await h.waitForTimeout(400)
  await before()
  await h.locator('[cmdk-item]', { hasText: job }).first().click({ timeout: 4000 }).catch(() => {})
  return was?.trim() ?? null
}

/**
 * Past the digest's arrival as a person gets past it: one click on the card while it plays (wrap-story.tsx ARRIVAL;
 * any turn or click skips it), then waits for the page to be up. Probes about the pages call it after opening; the
 * arrival itself is watched once, whole, by qa/zz-digest-all.mjs.
 */
export async function pastArrival(h) {
  const playing = () => h.evaluate(() => {
    const room = document.querySelector('[data-wrap-room]')
    return !!room && Number(getComputedStyle(room).opacity) < 0.99
  })
  if (!(await playing())) return
  const box = await h.locator('[data-wrap-slider]').boundingBox()
  if (box) await h.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  for (let i = 0; i < 40 && (await playing()); i++) await h.waitForTimeout(50)
  await h.waitForTimeout(300)
}

/**
 * `at: 'HH:MM'` runs the app as if it were that time today, in the main
 * process and every window, so a probe that depends on the hour (the evening,
 * the small hours) reads the same whatever the real clock says. `now()` is
 * the probe's own clock, moved the same way.
 */
/**
 * Waits until the sandbox is wholly laid down. It used to give up after 30 seconds and carry on: on a busy machine
 * the seeding (which makes Writing's folders near its end) outlasted that, and probes read a half-made book, its pages
 * there and its folders not (folders-isolate: "nnn", then no folder to open). Now it waits up to 3 minutes, says how
 * long seeding took, and stops the probe with a plain error rather than test a half-made book.
 */
async function untilSeeded(read, h, errors) {
  const started = Date.now()
  while (Date.now() - started < 180_000) {
    const state = await read()
    if (state?.seeded || (state && !state.on)) {
      if (Date.now() - started > 10_000) console.log(`(sandbox took ${Math.round((Date.now() - started) / 1000)}s to seed)`)
      return
    }
    // The seed threw: said at once and by its own words, not three minutes later as if it had been slow.
    const threw = errors.find((one) => one.startsWith('sandbox seed'))
    if (threw) throw new Error(`The example book could not be laid down: ${threw}`)
    await h.waitForTimeout(200)
  }
  throw new Error('The sandbox was not seeded after 3 minutes: not testing a half-made book')
}

/** `weekday` (0 is Sunday) with `at`: that time on the nearest such day, today if it is one (the Sunday week card). */
export async function sandbox({ width = 1000, height = 700, seeded = true, at, weekday } = {}) {
  // The owner's own window, whatever size the probe asked for: the layout they see is the one tested.
  if (OWNER?.size) ({ width, height } = OWNER.size)
  let offset = 0
  if (at) {
    const [hour, minute] = at.split(':').map(Number)
    const target = new Date()
    target.setHours(hour, minute, 0, 0)
    // The nearest such day, back or ahead: always the coming one put a Monday's run six days on, past everything the
    // sandbox had just laid down for today (and, in December's last week, into the year's digest), 14 Dec.
    if (weekday !== undefined) { const ahead = (weekday - target.getDay() + 7) % 7; target.setDate(target.getDate() + (ahead > 3 ? ahead - 7 : ahead)) }
    offset = target.getTime() - Date.now()
  }
  // Moved as the app starts, in main and in every window before its page runs (qa/clock.cjs, loaded by qa/harness.mjs).
  if (offset) process.env.HALIGTREE_QA_SHIFT = String(offset)
  else delete process.env.HALIGTREE_QA_SHIFT
  // Another day's example book is laid down on that day: the day's seed (qa/run-one.sh) is put aside and the app sets
  // the sandbox out afresh by the moved clock, as make-seed.mjs does, with the same story. On the real day's seed a
  // Wednesday's run set to Sunday read notes from three days on, and Close the week found nothing of its week (16 Dec).
  const dataDir = process.env.QA_DATA
  if (weekday !== undefined && seeded && dataDir && (process.env.QA_ARGS ?? '').includes('--sandbox')) {
    rmSync(join(dataDir, 'sandbox'), { recursive: true, force: true })
    process.env.HALIGTREE_QA_STORY ??= 'frankenstein'
  }
  const qa = await open()
  const { electron, page } = qa
  const errors = []
  const homeWindow = async () => {
    for (let i = 0; i < 100; i++) {
      const h = electron.windows().find((w) => w.url().includes('view=home'))
      if (h) return h
      await page.waitForTimeout(200)
    }
    throw new Error('no main window')
  }
  const h = await homeWindow()
  if (at) {
    await h.waitForLoadState('domcontentloaded')
    // Reloaded only once the window has settled: a reload in its first
    // moments, while the sandbox is still being laid down, sometimes takes the
    // renderer down inside Electron itself (about one run in eight), which no
    // person does and no app code causes.
    await untilSeeded(() => h.evaluate(() => window.api.haligtree('sandbox:state')).catch(() => null), h)
    await h.waitForTimeout(1000)
    await h.reload()
    await page.reload().catch(() => {})
  }
  // With the first two lines of where it was thrown, so a failure names the code, not only the message.
  // Said where it happens too, so the log shows which step threw it.
  // React's "update depth" error (#185) is thrown far from its cause: the whole stack is kept for it, so the log names
  // what kept updating, not only React's own frames (one-note, 18 Dec: the first eight were all React and TipTap).
  await h.evaluate(() => void (Error.stackTraceLimit = 60)).catch(() => {})
  h.on('pageerror', (e) => { const deep = /#185|Maximum update depth/.test(e.message); const said = 'PAGEERROR ' + e.message + ' @ ' + (e.stack ?? '').split('\n').slice(1, deep ? 61 : 9).map((line) => line.trim()).join(' < '); errors.push(said); console.log(`  (${said.slice(0, deep ? 12000 : 1200)})`) })
  // A resource that failed says which one (its address), so a red names what was missing. A copy of a real book holds
  // its databases only, never its pictures (qa/README.md, the book shelf): a picture of that book not found is the
  // copy's, not the app's, and is left out.
  const copied = !(process.env.QA_ARGS ?? '').includes('--sandbox')
  h.on('console', (m) => {
    if (m.type() !== 'error') return
    const failed = /^Failed to load resource/.test(m.text()) ? m.location()?.url ?? '' : null
    if (copied && failed?.startsWith('haligtree://assets/')) return
    errors.push(`${m.text()}${failed !== null ? ` ${failed}` : ''}`.slice(0, 300))
  })
  page.on('pageerror', (e) => errors.push('BOX PAGEERROR ' + e.message))
  await h.waitForLoadState('domcontentloaded')
  if (OWNER) {
    // Planted in the windows' own storage (every window shares it), then each window loaded again to start with it.
    await h.evaluate((look) => { for (const [key, value] of Object.entries(look)) localStorage.setItem(key, value) }, OWNER.look)
    await h.reload()
    await page.reload().catch(() => {})
    await h.waitForLoadState('domcontentloaded')
    await page.waitForSelector('.tiptap.ProseMirror', { timeout: 30000 }).catch(() => {})
    console.log(`(owner setup: ${Object.keys(OWNER.look).length} keys of book ${OWNER.book}'s look, vim=${OWNER.look.vim ?? 'unset'}, theme=${OWNER.look.theme ?? 'unset'}, window ${width}x${height})`)
  }
  const v = (channel, ...args) => h.evaluate(([c, a]) => window.api.haligtree(c, ...a), [channel, args])
  /** Writing's notes: every note kept (filed), its name as `title`, as a page of Writing was once listed. */
  const writing = () => h.evaluate(() => window.api.captures.list().then((all) => all.filter((one) => one.status === 'filed' && !one.archivedAt).map((one) => ({ ...one, title: one.label }))))
  if (seeded) await untilSeeded(() => v('sandbox:state').catch(() => null), h, errors)
  // The sandbox's reminder ("Call Mr Wolf", set by the seed for tomorrow at 9:00) comes back once it is due, on the
  // app's one-minute look at reminders (src/main/haligtree.ts): to the top of the Inbox, since it is an Inbox note (it
  // pinned itself to Favorites before 19 Dec). A seeded copy kept for days has it overdue, so a minute into every run a
  // row moved under whichever probe was comparing boxes at that second, and it failed a line. Put back to tomorrow at 9:00, as the seed
  // meant it, through the app's own door, before anything is read. The sandbox only: a real book's reminders are its own.
  // QA_OLD_REMINDER=1 leaves it overdue, to see the fault.
  if (seeded && !process.env.QA_OLD_REMINDER && (await v('sandbox:state').catch(() => null))?.on) {
    const put = await h.evaluate(async () => {
      const tomorrow = new Date()
      tomorrow.setDate(tomorrow.getDate() + 1)
      tomorrow.setHours(9, 0, 0, 0)
      const now = new Date().toISOString()
      const due = (await window.api.captures.list()).filter((one) => one.remindAt && one.remindAt <= now)
      for (const one of due) await window.api.haligtree('remind', 'captures', one.id, tomorrow.toISOString())
      return due.map((one) => `${one.remindAt}`)
    }).catch(() => [])
    if (put.length) console.log(`(the sandbox's reminder was overdue since ${put.join(', ')}: put back to tomorrow at 9:00)`)
  }
  // The window the walk drives (`h`), asked of Playwright by its page: found by its address, the first window saying
  // view=home was taken, and a walk that had opened another one sized that one instead (r21: the main window stayed
  // 1180 wide through every resize). Said when the window does not take the size, so a step's failure names it.
  const size = async (w, hh, { x = 40, y = 40 } = {}) => {
    const win = await electron.browserWindow(h)
    await win.evaluate((one, at) => { one.setBounds(at); one.show() }, { x, y, width: w, height: hh })
    await h.waitForTimeout(500)
    const now = await win.evaluate((one) => one.getBounds())
    if (Math.abs(now.width - w) > 2 || Math.abs(now.height - hh) > 2) console.log(`(the window did not take ${w}×${hh}: it is ${now.width}×${now.height})`)
  }
  // The person of the walk is at the Mac: run at night, the real one had been left alone for hours, and a focus session
  // past its time ended itself in the middle of a walk (22 Dec, focus-overrun).
  await electron.evaluate(({ ipcMain }) => { ipcMain.removeHandler('idle:seconds'); ipcMain.handle('idle:seconds', () => 0) })
  await size(width, height)
  const send = (type, id, heading) => electron.evaluate(({ BrowserWindow }, [type, id, heading]) => BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('view=home'))?.webContents.send('home:open', type, id, heading), [type, id, heading])
  // A view, and where in it: go('review', ':today') studies at once (Review itself opens on the decks).
  // The page has to come: on the owner's book (a Tasks tab pinned) go('today') once stayed on an open goal, and every
  // step after read the wrong page (14 Dec). A page that never comes is one plain FAIL that names what is on show
  // instead. The passes (tidy, decide) lay themselves over the page and are not pages of their own. Any copy on show
  // counts: a page kept behind another tab is a second copy, hidden, and waiting on the first match alone failed
  // anki-apkg nine times with the page on show (15 Dec gate).
  // Twenty seconds, not five: at a load of 9 Home came after five and files-walk went red on a page that was fine (22 Dec).
  // What is slower than five says so, with its time, so a page that has really become slow is still seen.
  const go = async (id, heading) => {
    const asked = Date.now()
    await send('view', id, heading)
    const want = ({ all: 'inbox', tomorrow: 'upcoming', week: 'upcoming', matrix: 'alltasks' })[id] ?? id
    const came = id === 'tidy' || id === 'decide' || await h.waitForFunction((want) => [...document.querySelectorAll(`[data-page="${want}"]`)].some((one) => one.checkVisibility({ visibilityProperty: true })), want, { timeout: 20000 }).then(() => true, () => false)
    if (came && Date.now() - asked > 5000) console.log(`(go('${id}'): the ${want} page took ${((Date.now() - asked) / 1000).toFixed(1)} s to come)`)
    if (!came) {
      const shown = await h.evaluate(() => [...document.querySelectorAll('[data-page]')].filter((one) => one.getBoundingClientRect().height > 0).map((one) => one.getAttribute('data-page')).join(', ') || 'no page').catch(() => 'no window')
      console.log(`FAIL  go('${id}'): the ${want} page never came; on show instead: ${shown}`)
    }
    await h.waitForTimeout(900)
    return came
  }
  // A look switched as a person switches it, in place: no reload, which no person does, and whose blank window was the
  // "whole window goes black for a frame" every run's frames caught (13 Dec sheets). A journey that wants each look
  // on a fresh page goes away and back to it, as a person would (books, anki-apkg).
  const theme = async (name) => { await h.evaluate((n) => (localStorage.setItem('theme', n), window.dispatchEvent(new StorageEvent('storage', { key: 'theme' }))), name); await h.waitForTimeout(700) }
  // Light or dark in place, without a reload, so whatever a probe opened stays
  // open: the theme lives in localStorage 'theme' and main.tsx repaints on its
  // storage event. (Toggling the 'dark' class does nothing: every theme wears it.)
  const look = async (name) => { await h.evaluate((n) => { localStorage.setItem('theme', n === 'light' ? 'paper' : n); window.dispatchEvent(new StorageEvent('storage', { key: 'theme' })) }, name); await h.waitForTimeout(400) }
  // One line for a pair of pictures: `await both('/tmp/x')` writes x-light.png and x-dark.png.
  const both = async (file, target = h) => { for (const name of ['light', 'dark']) { await look(name); await target.screenshot({ path: `${file}-${name}.png` }) } await look('light') }
  // Before closing: a window showing "This window stopped" (main.tsx Broken) fails the run, whatever its checks said;
  // under the owner setup or the dev check (+owner, +dev) so does any error the page threw. React in development
  // (StrictMode) is where 2fc83a452 and 5c71e663f broke a window a week apart.
  let close = async () => {
    for (const win of electron.windows()) {
      // The error and where it was thrown, whole (the screen's own [data-broken-words]): the first 200 letters of the page cut the
      // name of what was missing ("reading") and the lines that say where, and the run's data folder, with its log, is deleted after.
      const broken = await win.evaluate(() => { const box = document.querySelector('[data-broken]'); return box ? (box.querySelector('[data-broken-words]')?.textContent || box.textContent || 'stopped').replace(/\s*\n\s*/g, ' | ') : '' }).catch(() => '')
      if (broken) console.log(`FAIL  a window stopped: ${win.url().split('?')[1] ?? win.url()}  (${broken})`)
    }
    if (OWNER || process.env.QA_DEV) for (const error of new Set(errors.filter((one) => one.includes('PAGEERROR') && !/ResizeObserver loop/.test(one)))) console.log(`FAIL  page error: ${error.slice(0, 300)}`)
    try { await qa.close() } catch {} ; try { qa.electron.process().kill('SIGKILL') } catch {}
  }
  const now = () => new Date(Date.now() + offset)
  // Quick capture, brought up and put away as a person does. Its key (showPrompt) puts it away when it is already up
  // with the keys, so it is pressed only while it is not; and with Vim on the Escape that leaves Insert stays in the
  // note, a second one puts the box away (App.tsx useEscapeToHide). With focus switched off no window ever has the keys
  // and Vim is off, so a plain run never met either; the owner setup (+owner) meets both, as the owner does.
  const boxShown = () => electron.evaluate(({ BrowserWindow }, url) => {
    const box = BrowserWindow.getAllWindows().find((one) => one.webContents.getURL() === url)
    return { shown: !!box && box.isVisible(), keys: !!box && box.isFocused() }
  }, page.url())
  const boxUp = async () => {
    const at = await boxShown()
    if (!(at.shown && at.keys)) await h.evaluate(() => window.api.showPrompt())
  }
  const boxAway = async () => {
    for (let i = 0; i < 3 && (await boxShown()).shown; i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(300) }
  }
  // Back to the main window as a person clicks into it: it has the keys again (under the owner setup a notice's clock
  // waits while its window is in the background, as on a Mac). Never the Mac's own focus: a test run's focus() is the
  // app's record only (src/main/index.ts).
  const mainUp = () => electron.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((one) => one.webContents.getURL().includes('view=home'))?.focus())
  // A frame of the main window every QA_FRAMES_EVERY ms (default 2000) into QA_FRAMES, while the run lasts, so what no
  // check asks about can still be seen afterwards (the owner, 13 Dec: "do you take screenshots at an intereval so that
  // by the time the tests are over you may look at the screenshots for problem checks would not catch"). One at a time,
  // at most 900, stopped by close: nothing outlives the run.
  let held = false
  let holding = () => Promise.resolve()
  const holdFrames = (on) => holding(on)
  if (process.env.QA_FRAMES && process.env.QA_FRAMES !== 'none') {
    const dir = process.env.QA_FRAMES
    mkdirSync(dir, { recursive: true })
    let n = 0, busy = false
    // Held while a probe times frames (holdFrames): each picture and its page read take the window's thread for up to
    // a tenth of a second, which a frame timing would count as the app's own.
    holding = (on) => (held = on, on && busy ? new Promise((done) => { let k = 0; const t = setInterval(() => (!busy || ++k > 250) && (clearInterval(t), done()), 20) }) : Promise.resolve())
    const every = Math.max(500, Number(process.env.QA_FRAMES_EVERY) || 2000)
    const shoot = () => {
      if (busy || held || n >= 900) return Promise.resolve()
      busy = true
      const frame = String(++n).padStart(4, '0')
      // The window's own picture, as it is on the screen. Playwright's screenshot resizes the page to take one and then puts
      // back the size it began with, even one it gave up on: a window made larger meanwhile kept its page at the old size
      // for the rest of the walk (22 Dec: folders, pdf-reader), and one in some was a white sheet.
      return Promise.race([electron.browserWindow(h).then((win) => win.evaluate(async (one) => (await one.webContents.capturePage()).resize({ width: one.getContentSize()[0] }).toJPEG(70).toString('base64'))), h.waitForTimeout(3000)])
        .then((jpg) => jpg && writeFileSync(`${dir}/${frame}.jpg`, jpg, 'base64'))
        // And what the page plainly shows wrong in that frame (qa/page-audit.mjs), each told once with its first frame.
        .then(() => h.evaluate(audit)).then((found) => {
          // Told only when it stays: seen in two frames in a row (2 s apart), so a page caught mid-move, a window still
          // sizing or a light that follows the pointer is not a lead (1,394 leads on one walk before, 13 Dec).
          const now = new Set(found.map(([kind, what]) => `${kind}: ${what}`))
          for (const key of now) if (last.has(key) && !leads.has(key)) leads.set(key, frame)
          last = now
        })
        .catch(() => {}).finally(() => (busy = false))
    }
    const leads = new Map()
    let last = new Set()
    const tell = () => writeFileSync(`${dir}.seen.txt`, [...leads].map(([key, frame]) => `${frame}  ${key}`).sort().join('\n') + (leads.size ? '\n' : ''))
    // One as it opens, one every beat, and the last as it closes: a short run still leaves its first and last.
    void shoot()
    const timer = setInterval(shoot, every)
    timer.unref()
    const shut = close
    close = async () => (clearInterval(timer), await shoot(), tell(), shut())
  }
  return { qa, electron, page, h, errors, v, writing, go, send, size, theme, look, both, close, now, boxShown, boxUp, boxAway, mainUp, holdFrames }
}
