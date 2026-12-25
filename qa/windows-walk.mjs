// A first-timer exploring the windows beyond the main one, one after another on one book:
//   Quick capture's side panel: ⌃2 Tasks lists what Today's sticky lists; a task renamed there, and another on Today's
//   sticky, by a double-click on its name, as on Tasks; ⌃3 Review says what is due.
//   A picture pasted into quick capture and saved, and ⌃5 Recent has it at its top; written out of the Inbox, its row's "Stick on the desktop" in Writing puts it on a sticky
//   with its picture; a click on the picture opens Quick Look, Esc puts it away and the sticky shows it again; the
//   sticky's X takes it down.
//   Today's sticky (the sandbox sets it out): a tick there marks the task done in the book, another undoes it. A
//   right-click on a task opens the stickies' menu window; its "Mark it done" does so. A right-click on the card itself:
//   "Fold every card into its pill" leaves the desk pill, saying Today's count. The note's tab, "Bronze leaves for the
//   cover", rests as a small capsule standing off the screen's edge; the pointer at the edge slides it out as a rounded
//   card with its name level and whole. The pill's menu opens the cards again; the note's X takes it off the desk.
//   A page's history: a line added to the Sistine page, “Version history”, “Back to now” and “Restore”; the window works.
//   "/drawing" in quick capture, "Open in full screen": the drawing window, its canvas drawn on; closed, the block in
//   the note holds what was drawn.
//   ⌘K "define serendipity": the WordNet sheet's senses; Esc.
//   ⌘\ splits the main window; the right side's only tab dragged onto the left side's tabs: the split closes at once and
//   the side left glides out to the whole page, no room left standing empty (the owner, 13 Dec).
//   A sticker carried from the note on one side to the note on the other lands there and leaves the first; ⌘Z takes
//   the whole move back; with ⌥ held it is copied, the first staying (the owner, 16 Dec). The copy, picked, turned twice
//   and mirrored by its keys, one after another, and put back by ⌘Z (23 Dec).
//   A goal opened "in a new window" and in a small one from its card's right-click, and a task in a new window from its
//   row's: each window shows its own page (the owner, 17 Dec), its "…" the goal's own; open there, "Open over the
//   page" says it is open in its own window. ⌘K previews a goal with its day and days left.
//   A word, a quote and a meeting note from the Inbox, each sent to a window of its own with ⌘O: “Keep asking”, who
//   said it, and the event it is for, there as on the page; a goal linked in the meeting note shows its day on its card.
// Everything set up through the screen (tests-set-up-like-a-person); each seam is named where it is used. Each window
// that is not the main one is pictured into QA_SHOTS (the 2-second frames show only the main window).
//   qa/run-one.sh out-x windows-walk
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { checks } from './harness.mjs'
import { reachGrip } from './grip-lib.mjs'
import { paste } from './pasteboard.mjs'
import { CALM_HOUR, sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const c = await sandbox({ width: 1300, height: 860, at: CALM_HOUR })
const { h, page: box, electron, v, close, boxUp, boxAway, mainUp } = c
h.setDefaultTimeout(8000)
box.setDefaultTimeout(8000)
const shots = process.env.QA_SHOTS
if (shots) mkdirSync(shots, { recursive: true })
const wait = (ms) => h.waitForTimeout(ms)
const until = async (test, ms = 6000) => { for (const end = Date.now() + ms; Date.now() < end; await wait(100)) if (await test().catch(() => false)) return true; return false }
const shot = async (win, name) => { if (shots) await win.screenshot({ path: `${shots}/${name}.png` }).catch(() => {}) }
const shown = (win, selector) => win.evaluate((s) => [...document.querySelectorAll(s)].some((one) => one.getBoundingClientRect().height > 0), selector)
/** A window by what its address says, once it is up. */
const windowOf = async (test, ms = 8000) => {
  for (const end = Date.now() + ms; Date.now() < end; await wait(150)) {
    const found = electron.windows().find((one) => { try { return test(new URL(one.url())) } catch { return false } })
    if (found) return found
  }
  return null
}
/** How many windows are on show whose address has every one of these settings (view: 'sticky', id: …). */
const visible = (asked) => electron.evaluate(({ BrowserWindow }, asked) => BrowserWindow.getAllWindows().filter((one) => {
  if (one.isDestroyed() || !one.isVisible()) return false
  const url = new URL(one.webContents.getURL())
  return Object.entries(asked).every(([key, value]) => url.searchParams.get(key) === value)
}).length, asked)
const command = async (words) => {
  await mainUp()
  await h.keyboard.press('Escape')
  await h.keyboard.press('Meta+k')
  await h.waitForSelector('[role="dialog"] input', { timeout: 5000 })
  await h.keyboard.type(words, { delay: 25 })
  await wait(800)
}
const today = () => v('tasks').then((all) => all)

try {
  // ── Quick capture's side panel ──
  const sticky = await windowOf((url) => url.searchParams.get('view') === 'sticky' && url.searchParams.get('type') === 'today', 15000)
  check("the sandbox's Today sticky is out on the desk", !!sticky)
  await sticky?.waitForSelector('[data-sticky-row]', { timeout: 8000 }).catch(() => {})
  const stickyRows = sticky ? await sticky.evaluate(() => [...document.querySelectorAll('[data-sticky-row]')].map((one) => one.getAttribute('data-sticky-row'))) : []
  await shot(sticky ?? h, 'today-sticky')

  await boxUp(); await box.waitForTimeout(900)
  // Out of every window manager's reach (the owner, 7 Dec: "hate that we have had to run multiple patch jobs just to get
  // haligtree to work well with aerospace"): quick capture, the sticky, the notch and the focus pill are told to the Mac
  // as system floating windows, the mark AeroSpace, yabai and Amethyst leave alone even once written in, so ⌥ h j k l
  // never lands on the notch's “+” (the owner, 18 Dec: "i hate that opt+<hjkl> is still ... focuses on" it; AeroSpace
  // counted the old mark, AXFloatingWindow, as a window once it had been focused). The main window stays an ordinary
  // one, and Haligtree stays in the Dock while the box is up (it used to step out of it, AeroSpace's own rule). Mac only.
  if (process.platform === 'darwin') {
    const reach = await electron.evaluate(({ BrowserWindow }, url) => {
      const marks = globalThis.haligtreeFloating ?? new Map()
      const of = (win) => (win ? marks.get(win.id) ?? null : null)
      const all = BrowserWindow.getAllWindows()
      const view = (one) => new URL(one.webContents.getURL()).searchParams.get('view')
      const pill = all.find((one) => view(one) === 'focus')
      return {
        box: of(all.find((one) => one.webContents.getURL() === url)),
        sticky: of(all.find((one) => view(one) === 'sticky')),
        // Made only once a focus session has been started: left out where it never was.
        pill: pill ? of(pill) : 'AXSystemFloatingWindow',
        main: of(all.find((one) => view(one) === 'home')),
        dock: globalThis.qaPolicy ?? null
      }
    }, box.url())
    const mark = 'AXSystemFloatingWindow'
    check('quick capture, the sticky and the focus pill are system floating windows to the Mac, which window managers never tile, move, resize or reach by their keys; the main window is an ordinary one; Haligtree stays in the Dock while the box is up',
      reach.box === mark && reach.sticky === mark && reach.pill === mark && reach.main === '' && reach.dock === 'regular', JSON.stringify(reach))
  }
  const tab = async (keys, id) => { await box.evaluate(() => document.activeElement?.blur?.()); await box.keyboard.press(keys); await box.waitForTimeout(900); return box.evaluate((id) => document.querySelector(`[data-box-tab="${id}"]`)?.textContent?.replace(/\s+/g, ' ').trim() ?? null, id) }
  const tasksTab = await tab('Control+2', 'today')
  const boxTasks = await box.evaluate(() => [...document.querySelectorAll('[data-box-tab="today"] [data-task-row][data-id], [data-box-tab="today"] [data-id]')].map((one) => one.getAttribute('data-id')))
  // The sticky strikes through what was done today and counts the late ones on a line of their own; the panel's Tasks
  // lists what is still to do, late ones too. So: every open task on the sticky is in the panel, and the panel's others
  // are the late ones.
  const allTasks = await today()
  const of = (id) => allTasks.find((one) => one.id === id)
  const day = await h.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` })
  // Late by its day, or by its deadline where it has no day, as the sticky counts it (today-sticky.tsx dueDay): a task
  // made "this week" has a deadline and no day. A subtask goes with its task: under a late task in the panel, open since
  // b243ea570, it is that late task's, not an extra.
  const local = (iso) => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
  const late = (task) => { const on = task?.dueAt ?? task?.deadline; return !!on && local(on) < day }
  const lateOrUnder = (task, depth = 0) => !!task && (late(task) || (!!task.stepOf && depth < 8 && boxTasks.includes(task.stepOf) && lateOrUnder(of(task.stepOf), depth + 1)))
  const openOnSticky = stickyRows.filter((id) => of(id)?.status === 'open')
  const notInBox = openOnSticky.filter((id) => !boxTasks.includes(id))
  const extra = boxTasks.filter((id) => !stickyRows.includes(id) && !lateOrUnder(of(id)))
  const lateLine = await sticky?.evaluate(() => document.querySelector('[data-sticky-late]')?.textContent?.replace(/\s+/g, ' ').trim() ?? '')
  check("quick capture ⌃2 Tasks: every open task on Today's sticky, and besides them only the late ones the sticky counts apart", tasksTab !== null && openOnSticky.length > 0 && !notInBox.length && !extra.length,
    JSON.stringify({ sticky: stickyRows.length, open: openOnSticky.length, box: boxTasks.length, lateLine, notInBox: notInBox.map((id) => of(id)?.title), extra: extra.map((id) => `${of(id)?.title} day ${of(id)?.dueAt} deadline ${of(id)?.deadline} under ${of(id)?.stepOf ?? 'none'}`) }))
  await shot(box, 'box-tasks')
  // A task renamed where it stands, in quick capture's Tasks and on Today's sticky, as on Tasks in the main window (the
  // owner, 12 Dec: "if i double click on the titles i should be able to rename in place"; the work list: "Not yet in
  // quick capture's Tasks or the desktop Today"): a double-click on its name, the words picked, typed over, ↵ keeps them.
  const renameIn = async (win, title, id, words) => {
    await win.locator(title).first().dblclick(); await win.waitForTimeout(400)
    const picked = await win.locator(`[data-task-rename="${id}"]`).first().evaluate((el) => document.activeElement === el && el.selectionStart === 0 && el.selectionEnd === el.value.length, null, { timeout: 2000 }).catch(() => false)
    await win.keyboard.type(words, { delay: 20 }); await win.keyboard.press('Enter'); await win.waitForTimeout(1200)
    const saved = (await today()).find((one) => one.id === id)?.title ?? ''
    const shows = ((await win.locator(title).first().textContent({ timeout: 2000 }).catch(() => '')) ?? '').trim()
    return { picked, saved, shows, ok: picked && saved.startsWith(words) && shows.startsWith(words) }
  }
  const boxOne = openOnSticky.find((id) => boxTasks.includes(id))
  const inBox = boxOne ? await renameIn(box, `[data-box-tab="today"] [data-row][data-id="${boxOne}"] [data-task-title]`, boxOne, 'Renamed in the box') : null
  check("quick capture's Tasks: a double-click on a task's name renames it in place, words picked, ↵ keeps them", !!inBox?.ok, JSON.stringify({ boxOne, ...inBox }))
  const stickyOne = openOnSticky.find((id) => id !== boxOne)
  const onSticky = sticky && stickyOne ? await renameIn(sticky, `[data-sticky-row="${stickyOne}"] [data-task-title]`, stickyOne, 'Renamed on the sticky') : null
  check("Today's sticky: a double-click on a task's name renames it in place, words picked, ↵ keeps them", !!onSticky?.ok, JSON.stringify({ stickyOne, ...onSticky }))
  await boxUp(); await box.waitForTimeout(600)
  const reviewTab = await tab('Control+3', 'review')
  check('…⌃3 Review: says what is due, or that nothing is', !!reviewTab && reviewTab.length > 8, reviewTab?.slice(0, 120))
  await shot(box, 'box-review')
  await tab('Control+1', 'inbox')
  // The renames' first click opened a task here, as one click does: back to the note being written, by its own button.
  const back = box.getByRole('button', { name: /Back to your note/ }).first()
  if (await back.isVisible().catch(() => false)) { await back.click(); await box.waitForTimeout(500) }

  // ── Quick capture's window stays put while its card grows and is carried ──
  // Out of every window manager's reach (the owner, 7 Dec: "hate that we have had to run multiple patch jobs just to get
  // haligtree to work well with aerospace"; the work list's A): eight lines written grow the card, and its grabber
  // carries it aside and back, all inside one window the app never moves or resizes, so a window manager has nothing
  // to follow. `asked`: every move or resize the app asked of the window itself (the parking keeps each one).
  const editor = box.locator('.tiptap.ProseMirror.haligtree-editor').first()
  const boxFrame = () => electron.evaluate(({ BrowserWindow }, url) => {
    const win = BrowserWindow.getAllWindows().find((one) => one.webContents.getURL() === url)
    return win ? { asked: (win.qaBoundsSeen ?? []).length, size: BrowserWindow.prototype.getSize.call(win), card: win.getBounds() } : null
  }, box.url())
  await editor.click(); await box.waitForTimeout(300)
  const still = await boxFrame()
  for (let i = 1; i <= 8; i++) { await box.keyboard.type(`Line ${i} of a thought that keeps going`, { delay: 8 }); if (i < 8) await box.keyboard.press('Enter') }
  await box.waitForTimeout(900)
  const grown = await boxFrame()
  const grip = await box.evaluate(() => { const r = document.querySelector('[data-grabber]')?.getBoundingClientRect(); return r?.width ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null })
  if (grip) {
    await box.mouse.move(grip.x, grip.y); await box.mouse.down()
    await box.mouse.move(grip.x + 120, grip.y + 60, { steps: 12 }); await box.mouse.up(); await box.waitForTimeout(400)
  }
  const carried = await boxFrame()
  check("quick capture: eight lines written and its grabber carries the card aside, and the window itself is never moved or resized (nothing for a window manager to follow)",
    !!still && !!grown && !!carried && !!grip && grown.card.height >= still.card.height && carried.card.x - grown.card.x >= 100 && carried.card.y - grown.card.y >= 40 &&
      carried.asked === still.asked && carried.size.join() === still.size.join(),
    JSON.stringify({ grip, still, grown, carried }))
  // Carried back, and the lines cleared for the next step.
  if (grip) {
    await box.mouse.move(grip.x + 120, grip.y + 60); await box.mouse.down()
    await box.mouse.move(grip.x, grip.y, { steps: 12 }); await box.mouse.up(); await box.waitForTimeout(400)
  }
  // Cleared before the next step, and checked: left in, the eight lines were kept as the next capture's title.
  for (let i = 0; i < 3 && ((await editor.textContent()) ?? '').trim(); i++) { await editor.click(); await box.keyboard.press('Meta+a'); await box.keyboard.press('Meta+a'); await box.keyboard.press('Backspace'); await box.waitForTimeout(400) }
  check('…and the eight lines are cleared away again', !((await editor.textContent()) ?? '').trim(), ((await editor.textContent()) ?? '').slice(0, 60))

  // ── A picture caught, stuck on the desk, looked at in Quick Look ──
  await editor.click(); await box.waitForTimeout(300)
  await box.keyboard.type('Bronze leaves for the cover', { delay: 20 })
  await box.keyboard.press('Enter')
  // A picture copied in another app, pasted as ⌘V pastes it (qa/pasteboard.mjs: never the Mac's clipboard).
  await paste(box, { paths: [fileURLToPath(new URL('../resources/icon-bronze.png', import.meta.url))] })
  await box.waitForTimeout(1500)
  // How often main itself goes through every note's words for links to a name, while it is sent (checked below).
  await electron.evaluate(() => {
    const { DatabaseSync } = process.getBuiltinModule('node:sqlite')
    const looked = (globalThis.__looked = { through: 0, prepare: DatabaseSync.prototype.prepare })
    DatabaseSync.prototype.prepare = function (sql) {
      if (/^select '(captures|nuggets)' as tab, .* where \(?body like/.test(String(sql))) looked.through++
      return looked.prepare.call(this, sql)
    }
  })
  await box.keyboard.press('Meta+Enter'); await box.waitForTimeout(1500)
  const through = await electron.evaluate(() => { const { prepare, through } = globalThis.__looked; process.getBuiltinModule('node:sqlite').DatabaseSync.prototype.prepare = prepare; return through })
  const caught = await until(async () => (await h.evaluate(() => window.api.captures.list())).some((one) => (one.label ?? '').startsWith('Bronze leaves')), 6000)
  // Caught once: one note, in the Inbox. A second one hidden somewhere (a draft kept beside it, a copy marked or
  // filed) is what a person finds later as a stray; each is named here by its state if there is more than one.
  const bronze = (await h.evaluate(() => window.api.captures.list())).filter((one) => (one.label ?? '').startsWith('Bronze leaves'))
  const made = bronze.find((one) => one.status === 'open') ?? bronze[0]
  check('a picture pasted into quick capture under a line, ⌘↵: caught once, in the Inbox', caught && bronze.length === 1 && made?.status === 'open',
    JSON.stringify(bronze.map((one) => ({ id: one.id, status: one.status, kind: one.kind, remembered: !!one.rememberedAt, archived: !!one.archivedAt, at: one.capturedAt }))))
  // A note made answers the links waiting for its name. Main went through every note's words for them at each thought
  // sent, every window waiting: 20 to 390 ms on two real books, and nearly always nothing waited (23 Dec).
  check('…sent, with main going through no note for links waiting for its name (the reading thread does)', caught && through === 0, `${through} times`)
  // Recent in quick capture's panel is what was made lately, newest first: the capture just made at its top.
  await boxUp(); await box.waitForTimeout(900)
  const recentTab = await tab('Control+5', 'recent')
  // Named for what it lists: what was made lately is "Newest"; "Recent" is what was opened lately, as the main window's
  // Recent page lists (13 Dec: one word for two lists).
  const lit = await box.evaluate(() => document.querySelector('[role="tab"][aria-selected="true"], [role="tab"][data-state="active"]')?.textContent?.replace(/\s+/g, ' ').trim() ?? '')
  check('…⌃5 Newest: the capture just made, at the top, its tab called "Newest", never "Recent"', !!recentTab && recentTab.slice(0, 160).includes('Bronze leaves') && /^Newest/.test(lit), JSON.stringify({ lit, list: recentTab?.slice(0, 120) }))
  await shot(box, 'box-recent')
  await tab('Control+1', 'inbox')
  await boxAway()
  await mainUp()
  await h.evaluate(() => document.activeElement?.blur?.())
  for (const key of ['g', 'i']) (await h.keyboard.press(key), await wait(80))
  await wait(1200)
  // A sticky is for a kept note: in the Inbox it has to go somewhere first (the owner, 19 Dec). Moved to Writing from its row's
  // menu, then stuck from its row in Writing.
  await h.locator(`[data-row][data-id="${made?.id}"]`).first().click({ button: 'right' }); await wait(600)
  check('its Inbox row\'s menu has no "Stick on the desktop"', !(await h.getByRole('menuitem', { name: /Stick on the desktop/ }).count()))
  await h.getByRole('menuitem', { name: /^Move to Writing/ }).first().click(); await wait(900)
  for (const key of ['g', 'a']) (await h.keyboard.press(key), await wait(80))
  await wait(1200)
  await h.locator(`[data-row][data-id="${made?.id}"]`).first().click({ button: 'right' }); await wait(600)
  // Among its other ways in, under “Open in…” (the owner's menus, 19 Dec).
  await h.locator('[role="menu"] [data-menu-line="Open in…"]').first().hover(); await wait(500)
  await h.getByRole('menuitem', { name: /Stick on the desktop/ }).first().click(); await wait(500)
  const noteSticky = await windowOf((url) => url.searchParams.get('view') === 'sticky' && url.searchParams.get('id') === made?.id)
  await noteSticky?.waitForSelector('img', { timeout: 8000 }).catch(() => {})
  const pictured = noteSticky ? await noteSticky.evaluate(() => [...document.querySelectorAll('img')].some((one) => one.naturalWidth > 0 && one.getBoundingClientRect().width > 20)) : false
  check('its row\'s "Stick on the desktop": a sticky holding the note and its picture', !!noteSticky && pictured && /Bronze leaves/.test(await noteSticky.evaluate(() => document.body.innerText)))
  await shot(noteSticky ?? h, 'note-sticky')
  // Its tape (with "Sandbox" on it, in the sandbox) holds the card at its head, never over the title's words: it lay
  // across "Bronze leaves for the cover" (13 Dec).
  const taped = noteSticky ? await noteSticky.evaluate(() => {
    const tape = document.querySelector('.mf-tape')?.getBoundingClientRect()
    const title = document.querySelector('.group\\/head p')
    if (!tape || !title) return { tape: !!tape, title: !!title }
    const words = document.createRange()
    words.selectNodeContents(title)
    const r = words.getBoundingClientRect()
    return { over: r.right > tape.left && r.left < tape.right && r.bottom > tape.top && r.top < tape.bottom, tape: [Math.round(tape.top), Math.round(tape.bottom)], words: [Math.round(r.top), Math.round(r.bottom)] }
  }) : null
  check('…its tape lies clear of the title\'s words', !!taped && taped.over === false, JSON.stringify(taped))
  if (noteSticky) {
    await noteSticky.locator('img').first().click(); await wait(1200)
    const look = await windowOf((url) => url.searchParams.get('view') === 'look')
    await look?.waitForSelector('img', { timeout: 6000 }).catch(() => {})
    const lookShown = (await visible({ view: 'look' })) > 0
    const big = look ? await look.evaluate(() => { const img = document.querySelector('img'); return img ? Math.round(img.getBoundingClientRect().width) : 0 }) : 0
    check('…a click on the picture opens Quick Look, the picture larger than on the sticky', lookShown && big > 100, `width ${big}`)
    await shot(look ?? h, 'quick-look')
    await look?.keyboard.press('Escape'); await wait(1200)
    const away = (await visible({ view: 'look' })) === 0
    const back = await noteSticky.evaluate(() => getComputedStyle(document.querySelector('img')).visibility !== 'hidden')
    check('…Esc puts Quick Look away, and the sticky shows its picture again', away && back, JSON.stringify({ away, back }))
  }

  // ── Today's sticky: a tick, the menu window, the desk pill ──
  if (sticky && stickyRows.length) {
    const id = stickyRows[0]
    const status = async () => (await today()).find((one) => one.id === id)?.status
    await sticky.locator(`[data-sticky-row="${id}"] [data-task-tick]`).first().click(); await wait(1500)
    const ticked = await until(async () => (await status()) === 'done', 4000)
    check("Today's sticky: a tick marks the task done in the book", ticked, await status())
    await sticky.locator(`[data-sticky-row="${id}"] [data-task-tick]`).first().click({ force: true }).catch(() => {})
    const reopened = await until(async () => (await status()) === 'open', 4000)
    // Undone on the sticky too, as the person sees it: its name back as the open task's (struck, it is a plain line with
    // no menu of its own, and a right-click there gets the sticky's own menu).
    const unstruck = await until(async () => (await sticky.locator(`[data-sticky-row="${id}"] [data-sticky-task]`).count()) > 0, 4000)
    check('…another tick on it undoes it', reopened && unstruck, JSON.stringify({ book: await status(), sticky: unstruck ? 'open' : 'still struck' }))
    // Put back for what follows if the tick did not (never before the check above: that would hide the fault).
    if (!reopened) await h.evaluate((one) => window.api.haligtree('task:undone', one), id).catch(() => {})

    // The open task's name (a done one's struck name is a plain line, the sticky's own).
    await sticky.waitForSelector(`[data-sticky-row="${id}"] [data-sticky-task]`, { timeout: 6000 }).catch(() => {})
    await sticky.locator(`[data-sticky-row="${id}"] [data-sticky-task]`).first().click({ button: 'right' }); await wait(1200)
    const menu = await windowOf((url) => url.searchParams.get('view') === 'menu')
    const items = menu ? await menu.evaluate(() => [...document.querySelectorAll('[role="menuitem"]')].map((one) => one.textContent.replace(/\s+/g, ' ').trim())) : []
    const heads = menu ? await menu.evaluate(() => [...document.querySelectorAll('[data-slot="context-menu-label"]')].map((one) => one.textContent.trim())) : []
    // Its groups named as in the main window's task menu (When, Do, Elsewhere), and no blank line among them.
    check("…a right-click on a task opens the stickies' menu window, with the task's lines in named groups", (await visible({ view: 'menu' })) > 0 && items.some((one) => /Mark it done/.test(one)) && !items.some((one) => !one) && heads.includes('When') && heads.includes('Do'), `${heads.join(', ')} :: ${items.slice(0, 6).join(' | ')}`)
    await shot(menu ?? h, 'sticky-menu')
    // Only with the line there: the wrong menu is the red above, never a 30-second wait that ends the walk.
    if (menu && items.some((one) => /Mark it done/.test(one))) await menu.getByRole('menuitem', { name: /Mark it done/ }).first().click()
    else await menu?.keyboard.press('Escape').catch(() => {})
    const viaMenu = await until(async () => (await status()) === 'done', 4000)
    // The menu's window fades in and fades out, never there or gone in one frame (the owner, 16 Dec: "right click is pop
    // in and out"): main counts the frames each fade took.
    await wait(400)
    const faded = await electron.evaluate(() => { const one = globalThis.qaPopupMenu ?? {}; return { in: one.fadedIn ?? 0, out: one.fadedOut ?? 0 } })
    check('…the menu faded in and faded out over several frames, never in one', faded.in >= 3 && faded.out >= 3 && (await visible({ view: 'menu' })) === 0, JSON.stringify(faded))
    check('…its "Mark it done" does so', viaMenu, await status())
    // Put back as it was, after the check (a put-back, never setup): its tick again, else the book's own door.
    if (viaMenu) await sticky.locator(`[data-sticky-row="${id}"] [data-task-tick]`).first().click({ force: true, timeout: 3000 }).catch(() => {})
    if (!(await until(async () => (await status()) === 'open', 2500))) await h.evaluate((one) => window.api.haligtree('task:undone', one), id).catch(() => {})
    await until(async () => (await status()) === 'open', 3000)

    // The card's own menu: a right-click on its head (the window's context menu, drawn in the menu window).
    await sticky.bringToFront().catch(() => {})
    // Off the tick first, as a hand leaves it: its tip ("Not done after all") sits over the card's head.
    await sticky.mouse.move(200, 560); await wait(700)
    // The card's own count as it says it, before it folds: subtasks drawn under their task from another day show as rows
    // but are not today's, so the rows are not the count (subtasks open by default since 13 Dec).
    const cardSays = await sticky.evaluate(() => document.querySelector('[class*="group/head"] [role="img"]')?.getAttribute('aria-label') ?? '')
    const head = sticky.locator('[class*="group/head"] p').first()
    await head.click({ button: 'right' }).catch(() => {}); await wait(1200)
    const cardItems = menu ? await menu.evaluate(() => [...document.querySelectorAll('[role="menuitem"]')].map((one) => one.textContent.replace(/\s+/g, ' ').trim())) : []
    check('…a right-click on the card offers "Fold every card into its pill"', cardItems.some((one) => /Fold every card/.test(one)), cardItems.slice(0, 8).join(' | '))
    // Its key is on its line (the owner, 16 Dec: "why isnt there a shortcut button to fold"), and the main process has taken it.
    const foldKey = await electron.evaluate(({ globalShortcut }) => globalShortcut.isRegistered('Control+Alt+Command+F'))
    check('…that line shows its key, ⌃⌥⌘F, and the key is taken from anywhere', cardItems.some((one) => /Fold every card.*⌃⌥⌘F/.test(one)) && foldKey, JSON.stringify({ line: cardItems.find((one) => /Fold every card/.test(one)), foldKey }))
    // Its paper: yellow to begin with, and a colour picked is on the note at once, the menu still open with its tick on
    // it (the owner, 16 Dec: "why do i have to click away for the note to change color. also please make the yellow the default").
    const paperNow = () => sticky.evaluate(() => { const root = getComputedStyle(document.documentElement); return { hue: root.getPropertyValue('--mf-tint-hue').trim(), tint: root.getPropertyValue('--mf-paper-tint').trim() } })
    const tickOn = () => menu?.evaluate(() => document.querySelector('[role="menuitemradio"][aria-checked="true"]')?.getAttribute('aria-label') ?? null)
    const first = { ...(await paperNow()), tick: await tickOn() }
    await shot(sticky, 'sticky-yellow')
    await menu?.getByRole('menuitemradio', { name: 'Rose' }).click(); await wait(700)
    const rose = { ...(await paperNow()), tick: await tickOn() }
    const stillOpen = (await visible({ view: 'menu' })) > 0
    await shot(sticky, 'sticky-rose'); if (menu) await shot(menu, 'sticky-menu-rose')
    await menu?.getByRole('menuitemradio', { name: 'Yellow' }).click(); await wait(700)
    const again = { ...(await paperNow()), tick: await tickOn() }
    check("…its paper starts yellow; a colour picked is on the note at once, the menu still open and its tick moved, and yellow again the same",
      first.tick === 'Yellow' && !!first.hue && rose.tick === 'Rose' && rose.tint !== first.tint && stillOpen && again.tick === 'Yellow' && again.tint === first.tint, JSON.stringify({ first, rose, stillOpen, again }))
    if (menu && cardItems.some((one) => /Fold every card/.test(one))) await menu.getByRole('menuitem', { name: /Fold every card/ }).first().click()
    await wait(1800)
    // Folded, Today is a ring in the notch at the screen's edge: its open tasks counted in it, and said whole in its
    // name (notch.tsx), as a screen reader says it. The notch itself is walked by desk-pills.
    const notch = await windowOf((url) => url.searchParams.get('view') === 'notch')
    const ring = (key) => notch.locator(`[data-notch-ring="${key}"]`)
    const pill = (await ring('today:today').getAttribute('aria-label', { timeout: 4000 }).catch(() => '')) ?? ''
    const open = cardSays.match(/\d+/)?.[0] ?? ''
    check("…folded: its ring in the notch, saying the card's own count", !!pill && !!open && pill.includes(open), JSON.stringify({ pill, cardSays }))
    // The note folded with it: pointed at, its ring says its name beside it, level, whole and readable.
    if (noteSticky) {
      await ring(`capture:${made?.id}`).hover({ timeout: 4000 }).catch(() => {}); await wait(600)
      const name = await ring(`capture:${made?.id}`).locator('[data-notch-pill]').evaluate((one) => ({ words: one.textContent, shown: Number(getComputedStyle(one).opacity), size: parseFloat(getComputedStyle(one.firstElementChild).fontSize) })).catch(() => null)
      check('…the note’s ring, pointed at, says "Bronze leaves for the cover", whole and readable', !!name && /^Bronze leaves for the cover/.test(name.words) && name.shown === 1 && name.size >= 12.5, JSON.stringify(name))
      await shot(notch, 'notch-name')
      await notch.mouse.move(4, 4)
    }
    // The “+” still focused from its click, the notch is left (another workspace) and comes back: it says nothing by itself
    // (the owner, 18 Dec: "is there a reason it seems to open itself like this, when i switch workspaces").
    {
      const back = await notch.evaluate(async () => {
        const plus = document.querySelector('[data-notch-ring="plus"]')
        plus?.focus({ focusVisible: true })
        window.dispatchEvent(new Event('blur'))
        await new Promise((done) => setTimeout(done, 500))
        const pill = plus?.querySelector('[data-notch-pill]')
        return { focused: document.activeElement === plus, shown: pill ? Number(getComputedStyle(pill).opacity) : null }
      })
      check('…the notch left with its “+” focused and come back to: “New note” stays hidden', back.shown === 0 && !back.focused, JSON.stringify(back))
      // ⌥ h j k l in AeroSpace moving between windows: the notch never takes the keys while nothing in it is open.
      // And it is a system floating window to the Mac (Mac only), which AeroSpace never counts as a window, so its keys
      // pass over the notch even after a goal's card open in it took the keys (the owner, 18 Dec, again).
      const keys = await electron.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().filter((one) => !one.isDestroyed() && one.webContents.getURL().includes('view=notch'))
        .map((one) => ({ focusable: one.isFocusable(), mark: (globalThis.haligtreeFloating ?? new Map()).get(one.id) ?? null })))
      check('…the notch, with no card open in it, cannot take the keys from the window you move to, and no window manager counts it as a window',
        keys.length > 0 && keys.every((one) => one.focusable === false && (process.platform !== 'darwin' || one.mark === 'AXSystemFloatingWindow')), JSON.stringify(keys))
    }
    await ring('today:today').click({ button: 'right' }).catch(() => {}); await wait(1200)
    const pillItems = menu ? await menu.evaluate(() => [...document.querySelectorAll('[role="menuitem"]')].map((one) => one.textContent.replace(/\s+/g, ' ').trim())) : []
    if (menu && pillItems.some((one) => /Open the cards it folded/.test(one))) {
      // A menu row a person can press: on show, inside its window, nothing over it. Said in full when it is not.
      const pressed = await menu.getByRole('menuitem', { name: /Open the cards it folded/ }).first().click({ timeout: 5000 }).then(() => true, () => false)
      const row = pressed ? null : await menu.evaluate(() => {
        const one = [...document.querySelectorAll('[role="menuitem"]')].find((each) => /Open the cards it folded/.test(each.textContent))
        const box = one.getBoundingClientRect(); const over = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
        return { box: [box.left, box.top, box.width, box.height].map(Math.round), window: [innerWidth, innerHeight], over: over ? `${over.tagName}.${String(over.className).slice(0, 60)}` : null, onRow: !!over && one.contains(over), disabled: one.getAttribute('aria-disabled'), shown: getComputedStyle(one).visibility, events: getComputedStyle(one).pointerEvents, moving: document.getAnimations().filter((a) => a.playState === 'running').length }
      })
      check('…the pill\'s menu row “Open the cards it folded” can be pressed', pressed, JSON.stringify(row))
    }
    await wait(1800)
    check('…the pill\'s menu "Open the cards it folded": the card again, its rows in it', pillItems.some((one) => /Open the cards it folded/.test(one)) && (await shown(sticky, '[data-sticky-row]')), pillItems.slice(0, 8).join(' | '))
  }
  // Its − puts it back into its circle, still on the desk (the owner, 16 Dec: "most people will think, after opening it,
  // that this icon will push it back into its circle"); off the desk is its right-click menu's “Take it down”.
  const foldsThenGoes = async (win, where, said) => {
    const notch = await windowOf((url) => url.searchParams.get('view') === 'notch')
    const its = new URL(win.url()).searchParams
    const ring = notch.locator(`[data-notch-ring="${its.get('type')}:${its.get('id')}"]`)
    const disc = async () => (await ring.count()) === 1
    const wasCard = !(await disc())
    await win.locator('[data-sticky-close]').first().click({ force: true }); await wait(1800)
    check(`…${said}'s − puts it back into its circle, still on the desk`, wasCard && (await disc()) && (await visible(where)) === 0, JSON.stringify({ wasCard, disc: await disc(), out: await visible(where) }))
    await ring.click({ button: 'right' }).catch(() => {}); await wait(1200)
    const menu = await windowOf((url) => url.searchParams.get('view') === 'menu')
    await menu?.getByRole('menuitem', { name: /Take it down/ }).first().click({ timeout: 5000 }).catch(() => {}); await wait(1800)
    check(`…“Take it down” in its menu takes ${said} off the desk`, !(await disc()) && (await visible(where)) === 0)
  }
  if (noteSticky) {
    await foldsThenGoes(noteSticky, { view: 'sticky', id: made?.id }, 'the note sticky')
  }

  // The goals together on one sticky came only from ⌘K's “Stick all goals”, which the owner cut (18 Dec); a goal is still
  // stuck up on its own from its right-click.

  // ── A drawing, in a window of its own ──
  await boxUp(); await box.waitForTimeout(900)
  await editor.click(); await box.waitForTimeout(300)
  await box.keyboard.type('Leaf study', { delay: 20 }); await box.keyboard.press('Enter')
  await box.keyboard.type('/drawing', { delay: 40 }); await box.waitForTimeout(500)
  await box.keyboard.press('Enter'); await box.waitForTimeout(1500)
  const frame = box.locator('.tiptap-excalidraw-frame').first()
  check('"/drawing" in quick capture: a drawing block', (await frame.count()) > 0)
  await frame.hover().catch(() => {}); await box.waitForTimeout(300)
  await box.locator('[aria-label="Open in full screen"], [aria-label="Open in its own window"]').first().click({ force: true }).catch(() => {})
  const drawing = await windowOf((url) => url.searchParams.has('drawing'))
  await drawing?.waitForSelector('.excalidraw canvas', { timeout: 15000 }).catch(() => {})
  check('…"Open in full screen": the drawing window, its canvas ready', !!drawing && (await drawing.locator('.excalidraw canvas').count()) > 0)
  if (drawing) {
    // The toolbar's "Box", as a first-timer picks it (R does the same for someone who knows).
    await drawing.locator('[role="toolbar"][aria-label="Tools"] [aria-label="Box"]').first().click(); await wait(300)
    const area = await drawing.evaluate(() => ({ w: innerWidth, h: innerHeight }))
    await drawing.mouse.move(area.w * 0.35, area.h * 0.4); await drawing.mouse.down()
    await drawing.mouse.move(area.w * 0.55, area.h * 0.6, { steps: 8 }); await drawing.mouse.up()
    await wait(1500)
    await shot(drawing, 'drawing-window')
    // Each opaque window's own colour, seen before its page is drawn and at the edge a resize uncovers, is the page's:
    // the main window's and the drawing's were near black under a light page, a dark flash (22 Dec).
    const page = await h.evaluate(() => {
      const ink = document.createElement('canvas').getContext('2d')
      ink.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--background').trim(); ink.fillRect(0, 0, 1, 1)
      return `#${[...ink.getImageData(0, 0, 1, 1).data].slice(0, 3).map((n) => n.toString(16).padStart(2, '0')).join('')}`
    })
    const behind = await electron.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().filter((one) => /drawing=|view=home/.test(one.webContents.getURL())).map((one) => one.getBackgroundColor().toLowerCase().replace(/^#ff(?=.{6}$)/, '#')))
    check("the main window and a drawing's window wear the page's own colour behind it, never near black", behind.length >= 2 && behind.every((one) => one === page), JSON.stringify({ page, behind }))
    // Every window's page names its language (electron.vite.config.ts): without it a long word in a note never breaks
    // with a hyphen, as only the quick-capture page's did. (Not the lines a carried card snaps to: a drawing, no words.)
    const spoken = (await Promise.all(electron.windows().filter((one) => /view=|drawing=/.test(one.url()) && !one.url().startsWith('data:')).map(async (one) => {
      // One just opened has no page yet: its own is waited for, and a window that never gets one is told by its address.
      await one.waitForFunction(() => location.search, null, { timeout: 5000 }).catch(() => null)
      return one.evaluate(() => [location.search, document.documentElement.lang]).then(([search, lang]) => [search || `nothing in ${one.url()}`, lang], () => null)
    }))).filter(Boolean)
    check('every window out now names its language, so its long words break with a hyphen', spoken.length >= 2 && spoken.every(([, lang]) => lang === 'en'), JSON.stringify(spoken))
    // Made small, as the owner keeps one beside their notes: its name never runs under the tools (14 Dec, "Drawing"
    // under the tools' pill at about 400 wide): beside them when it fits, or not shown.
    await electron.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((one) => one.webContents.getURL().includes('drawing'))?.setSize(420, 260))
    await wait(800)
    const head = await drawing.evaluate(() => {
      const name = [...document.querySelectorAll('.drawing-surface header h1')].find((one) => one.checkVisibility())
      const tools = document.querySelector('.drawing-surface header [role="toolbar"][aria-label="Tools"]')
      if (!tools) return { tools: false }
      const t = tools.getBoundingClientRect(); const n = name?.getBoundingClientRect()
      return { width: innerWidth, name: !!n, under: !!n && n.right > t.left && n.left < t.right }
    })
    check('a small drawing window: its name never runs under the tools', head.tools !== false && !head.under, JSON.stringify(head))
    // The window's red button, as a person closes it (the window's frame is the Mac's, not the page's).
    await electron.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((one) => one.webContents.getURL().includes('drawing='))?.close())
    await wait(1500)
    const kept = await box.evaluate(() => {
      const ed = document.querySelector('.tiptap.ProseMirror.haligtree-editor')?.editor
      let elements = 0
      ed?.state.doc.descendants((node) => { if (node.type.name === 'excalidraw') elements += (node.attrs.scene?.elements ?? []).filter((one) => !one.isDeleted).length })
      return elements
    })
    check('…a rectangle drawn there, the window closed: the note\'s block holds it', kept > 0, `${kept} shapes`)
  }
  // Kept, as a person keeps a capture: ⌘↵.
  await box.keyboard.press('Meta+Enter').catch(() => {}); await box.waitForTimeout(900)
  await boxAway()

  // ── A word looked up ──
  await command('define serendipity')
  await h.keyboard.press('Enter')
  await until(() => shown(h, '[data-wordnet] [data-sense]'), 6000)
  const senses = await h.evaluate(() => ({ senses: document.querySelectorAll('[data-wordnet] [data-sense]').length, said: document.querySelector('[data-wordnet]')?.textContent?.replace(/\s+/g, ' ').trim().slice(0, 140) ?? '' }))
  check('⌘K "define serendipity": the WordNet sheet with its senses', senses.senses > 0 && /serendipity/i.test(senses.said), JSON.stringify(senses))
  await h.click('[data-wordnet] [data-save-word]')
  check('…“Keep in Lookups” keeps it, and says so on the key', await until(() => h.evaluate(async () => document.querySelector('[data-save-word]')?.textContent === 'In Lookups' && (await window.api.captures.list()).some((one) => one.kind === 'word' && one.label === 'serendipity')), 5000))
  await h.keyboard.press('Escape'); await wait(700)
  check('…Esc puts it away', !(await shown(h, '[data-wordnet]')))

  // ── A split, and its right side's only tab carried back to the left ──
  // The owner (13 Dec): "i moved the last tab that was on the split on the right, now there just an open space there".
  // ⌘\ splits; the right pane's one tab dragged by the mouse onto the left pane's row of tabs. The split closes and the
  // pane left glides out to the whole page: nothing empty beside it.
  // A note on each side, as the owner had it (17 Dec): the page about Michelangelo on the left, and on the right the
  // one about Euler, a few words typed into it just before it is carried over.
  await mainUp()
  await h.keyboard.press('Escape'); await h.keyboard.press('Meta+k'); await wait(500); await h.keyboard.type('Michelangelo', { delay: 20 }); await wait(1200)
  await h.locator('div[aria-label="Search"] button[data-row]', { hasText: 'Michelangelo' }).first().click(); await wait(2000)
  await h.keyboard.press('Escape')
  await h.evaluate(() => document.activeElement?.blur?.())
  await h.keyboard.press('Meta+Backslash')
  const panes = () => h.evaluate(() => [...document.querySelectorAll('[data-split-area] [data-pane]')].map((one) => ({ key: one.getAttribute('data-pane'), tabs: [...one.querySelectorAll('[data-tab]')].map((tab) => tab.getAttribute('data-tab')), left: Math.round(one.getBoundingClientRect().left), width: Math.round(one.getBoundingClientRect().width) })))
  await until(async () => (await panes()).length === 2)
  const two = await panes()
  check('⌘\\ splits the page in two, the new side with one tab', two.length === 2 && two[1].tabs.length === 1, JSON.stringify(two))
  if (two.length === 2) {
    // Euler's page, which nothing later in the walk opens, so the words typed stay out of every later step's way.
    await h.keyboard.press('Meta+k'); await wait(500); await h.keyboard.type('Euler', { delay: 20 }); await wait(1200)
    await h.locator('div[aria-label="Search"] button[data-row]', { hasText: 'Euler' }).first().click(); await wait(2000)
    await h.locator(`[data-pane="${two[1].key}"] [data-open] .ProseMirror p`).first().click().catch(() => {})
    await h.keyboard.press('Meta+ArrowDown'); await h.keyboard.press('Enter'); await h.keyboard.type('Typed on the right.', { delay: 15 }); await wait(1500)
    const grab = await h.locator(`[data-tab="${two[1].tabs[0]}"]`).boundingBox()
    const carried = (await h.locator(`[data-tab="${two[1].tabs[0]}"]`).getAttribute('data-tab-open'))?.split(':')[1] ?? ''
    const onto = await h.locator(`[data-tab-row="${two[0].key}"]`).boundingBox()
    const from = { x: grab.x + grab.width / 2, y: grab.y + grab.height / 2 }
    const to = { x: onto.x + onto.width - 20, y: onto.y + onto.height / 2 }
    await h.mouse.move(from.x, from.y)
    await h.mouse.down()
    for (let i = 1; i <= 12; i++) (await h.mouse.move(from.x + ((to.x - from.x) * i) / 12, from.y + ((to.y - from.y) * i) / 12), await wait(40))
    // Watched on every frame from just before the let-go: a frame where the tab already stands in the left side's row
    // while the side it left still stands is the room left empty. Before, the side was held until its page's own parts
    // had played their way out (Motion waits on each one), up to 430ms, and the owner saw that room standing empty.
    // And once the sides are one, the note carried over is whole in every frame: its bar (the book, "1 / 2", Details)
    // and its words. It showed its name alone for a third of a second, then all of it popped in (the owner, 17 Dec).
    await h.evaluate(({ left, carried }) => {
      window.__splitFrames = []
      window.__joinFrames = []
      const look = (n) => {
        const moved = document.querySelectorAll(`[data-tab-row="${left}"] [data-tab]`).length > 1
        const sides = document.querySelectorAll('[data-split-area] [data-pane]')
        window.__splitFrames.push(`${moved ? 'm' : '-'}${sides.length}`)
        if (sides.length === 1) {
          // The carried note in the page on show, never the one before held up while the next reads (page-swap.tsx).
          const here = `[data-page-place]:not([data-page-held]) [data-open="${carried}"]`
          const note = sides[0].querySelector(`${here}:not([data-coming])`)
          const bar = note?.querySelector('[data-note-head]')?.getBoundingClientRect()
          const words = note?.querySelector('.ProseMirror')?.textContent?.trim().length ?? 0
          window.__joinFrames.push(`${bar && bar.height > 0 ? 'bar' : 'no bar'}/${words > 0 ? 'words' : 'no words'}${sides[0].querySelector(`${here}[data-coming]`) ? '/name alone' : ''}`)
        }
        if (n > 0) requestAnimationFrame(() => look(n - 1))
      }
      look(40)
    }, { left: two[0].key, carried })
    // Over the bar, no part of it is the window's handle: there macOS takes the let-go as a window drag, the app never
    // hears it, and the tab snaps back (the owner, 17 Dec: "all of them failed except the last").
    const handles = await h.evaluate(() => [...document.querySelectorAll('[data-drag-strip]')].filter((one) => one.offsetParent && getComputedStyle(one).getPropertyValue('-webkit-app-region') === 'drag').length)
    check('…carried over the other side\'s tabs, no bar is the window\'s handle, so letting go there reaches the app', handles === 0, `${handles} handles`)
    await h.mouse.up()
    await wait(900)
    const after = await h.evaluate(() => [...document.querySelectorAll('[data-tabs]')].map((one) => getComputedStyle(one).getPropertyValue('-webkit-app-region')))
    check('…and once let go, the bars move the window again', after.length > 0 && after.every((one) => one === 'drag'), after.join(' '))
    const frames = await h.evaluate(() => window.__splitFrames)
    check('…the moment it is let go, the side it left is gone, never standing empty beside the tab it gave up', frames.some((one) => one === 'm1') && !frames.includes('m2'), frames.join(' '))
    const joined = await h.evaluate(() => window.__joinFrames)
    check('…and from the first frame the sides are one, the note carried over is whole: its bar and its words, never its name alone',
      joined.length > 0 && joined.every((one) => one === 'bar/words'), joined.join(' '))
    const area = await h.evaluate(() => { const one = document.querySelector('[data-split-area]').getBoundingClientRect(); return { left: Math.round(one.left), width: Math.round(one.width) } })
    const one = await panes()
    check('…its only tab dragged onto the left side\'s tabs: one pane, as wide as the page, nothing empty beside it',
      one.length === 1 && one[0].tabs.length === 2 && Math.abs(one[0].left - area.left) <= 1 && Math.abs(one[0].width - area.width) <= 1, JSON.stringify({ area, one }))
    // A tab carried down off its row onto the page meets the edges' cards every carry has, "Open on the left" and "Open
    // on the right", and let go on the right one it opens there. It had a look of its own, half the pane outlined, and
    // the owner asked why there were two ways (14 Dec: "cards").
    if (one.length === 1 && one[0].tabs.length === 2) {
      const tab = await h.locator(`[data-tab="${one[0].tabs[1]}"]`).boundingBox()
      const start = { x: tab.x + tab.width / 2, y: tab.y + tab.height / 2 }
      const mid = { x: area.left + area.width / 2, y: start.y + 300 }
      await h.mouse.move(start.x, start.y); await h.mouse.down()
      // A quick flick: three moves of about 100px, the first already off the row, as a hand on a trackpad does.
      for (let i = 1; i <= 3; i++) (await h.mouse.move(start.x + ((mid.x - start.x) * i) / 3, start.y + ((mid.y - start.y) * i) / 3), await wait(40))
      await wait(300)
      const seen = await h.evaluate(() => ({ cards: [...document.querySelectorAll('[data-split-zone]')].map((one) => one.getAttribute('aria-label')), outlined: document.querySelectorAll('[data-split-drop] [aria-label^="Open on the"]:not([data-split-zone])').length }))
      const right = await h.locator('[data-split-zone="right"]').boundingBox().catch(() => null)
      if (right) for (let i = 1; i <= 8; i++) (await h.mouse.move(mid.x + ((right.x + right.width / 2 - mid.x) * i) / 8, mid.y + ((right.y + right.height / 2 - mid.y) * i) / 8), await wait(40))
      await wait(250); await h.mouse.up(); await wait(1200)
      const after = await panes()
      check('a tab flicked down onto the page shows the edges\' cards, no outlined half, and let go on "Open on the right" opens there',
        seen.cards.includes('Open on the left') && seen.cards.includes('Open on the right') && seen.outlined === 0 && after.length === 2 && after[1].tabs.length === 1, JSON.stringify({ seen, after }))
    }
  }

  // ── One place at a time over a split ──
  // A page carried from the sidebar over the left side's middle: that side's “Open here” is the one place offered, the
  // edges' cards stepping aside until the hand leaves it. Both stood over the side at once, “Open on the left” over its
  // rows inside “Open here”'s edge (the owner, 17 Dec: "very weird sequence of events"). Put back with Esc.
  {
    await mainUp()
    if ((await panes()).length < 2) (await h.keyboard.press('Meta+Backslash'), await until(async () => (await panes()).length === 2))
    const row = h.locator('aside [data-drag-open^="capture:"]').first()
    await row.scrollIntoViewIfNeeded().catch(() => {})
    const from = await row.boundingBox().catch(() => null)
    const side = await h.locator('[data-split-area] [data-pane]').first().boundingBox().catch(() => null)
    let over = null
    if (from && side) {
      const go = { x: from.x + 40, y: from.y + from.height / 2 }
      await h.mouse.move(go.x, go.y); await wait(120); await h.mouse.down()
      const to = { x: side.x + side.width * 0.6, y: side.y + side.height * 0.45 }
      for (let i = 1; i <= 16; i++) (await h.mouse.move(go.x + ((to.x - go.x) * i) / 16, go.y + ((to.y - go.y) * i) / 16), await wait(40))
      await wait(600)
      over = await h.evaluate(() => ({ take: !!document.querySelector('[data-pane-take-box]'), cards: [...document.querySelectorAll('[data-split-zone]')].filter((one) => Number(getComputedStyle(one).opacity) > 0.05).map((one) => one.getAttribute('aria-label')) }))
      await h.keyboard.press('Escape'); await wait(150); await h.mouse.up(); await wait(600)
    }
    check('a page carried over one side of a split offers that side\'s “Open here” alone, no “Open on the left” or “Open on the right” card over it',
      !!over?.take && over.cards.length === 0, JSON.stringify({ from: !!from, side: !!side, over }))
  }

  // ── A sticker carried from one side of the split to the other ──
  // The owner (16 Dec), with "Mnemosyne's problem" on the left and "What The Matrix gets right about choosing" on the
  // right: "would be supper cool if i could drag an drop stickers like i can normal images, moving or even opt+move,
  // from one split to another". Each note opened as a person does, its side's tab clicked and the note found by ⌘K.
  // The marble head carried over to the right note's words and let go: it is stuck there where it was let go, and gone
  // from the left. ⌘Z puts it back on the left and takes it off the right, the whole move at once. Carried again with
  // ⌥ held: a copy lands on the right and the one on the left stays.
  {
    await mainUp()
    await h.keyboard.press('Escape')
    if ((await panes()).length < 2) (await h.keyboard.press('Meta+Backslash'), await until(async () => (await panes()).length === 2))
    const openIn = async (side, words, title, text) => {
      await h.locator('[data-split-area] [data-pane]').nth(side).locator('[data-tab]').first().click().catch(() => {})
      await wait(400)
      await h.keyboard.press('Meta+k'); await wait(500); await h.keyboard.type(words, { delay: 20 }); await wait(900)
      const row = h.locator('div[aria-label="Search"] button[data-row]', { hasText: title }).first()
      if (await row.count()) await row.click(); else await h.keyboard.press('Escape')
      return until(() => h.evaluate(({ side, text }) => [...(document.querySelectorAll('[data-split-area] [data-pane]')[side]?.querySelectorAll('.tiptap.ProseMirror.haligtree-editor') ?? [])].some((one) => one.checkVisibility() && one.textContent.includes(text)), { side, text }), 12000)
    }
    const leftOpen = await openIn(0, 'Mnemosyne', /Mnemosyne.s problem/, 'Pieria')
    const rightOpen = await openIn(1, 'Matrix gets right', /What The Matrix gets right/, 'Morpheus')
    await wait(1200)
    // Each side's own note, and the stickers stuck on it.
    const sides = () => h.evaluate(() => {
      const all = [...document.querySelectorAll('[data-split-area] [data-pane]')]
      const note = (pane, text) => [...(pane?.querySelectorAll('.tiptap.ProseMirror.haligtree-editor') ?? [])].find((one) => one.checkVisibility() && one.textContent.includes(text))
      const of = (one) => [...(one?.querySelectorAll('.hg-sticker[data-sticker]') ?? [])].map((s) => { const b = s.getBoundingClientRect(); return { src: s.querySelector('img')?.getAttribute('src') ?? '', x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) } })
      return { left: of(note(all[0], 'Pieria')), right: of(note(all[1], 'Morpheus')) }
    })
    const before = await sides()
    check('the split holds “Mnemosyne’s problem” on the left, with its stickers, and “What The Matrix gets right about choosing” on the right',
      leftOpen && rightOpen && before.left.length >= 1, JSON.stringify({ leftOpen, rightOpen, before }))
    /** The left note's first sticker carried by the mouse to the right note's words and let go there; ⌥ held, `copy`. */
    const carry = async (copy) => {
      const sticker = h.locator('[data-split-area] [data-pane]').nth(0).locator('.tiptap.ProseMirror.haligtree-editor .hg-sticker[data-sticker]').first()
      await sticker.scrollIntoViewIfNeeded().catch(() => {})
      const from = await sticker.boundingBox()
      const onto = await h.locator('[data-split-area] [data-pane]').nth(1).locator('.tiptap.ProseMirror.haligtree-editor p', { hasText: 'Morpheus holds out' }).first().boundingBox()
      if (!from || !onto) return { from, onto }
      const start = { x: from.x + from.width / 2, y: from.y + from.height / 2 }
      const to = { x: onto.x + onto.width / 2, y: onto.y + onto.height / 2 }
      if (copy) await h.keyboard.down('Alt')
      await h.mouse.move(start.x, start.y); await h.mouse.down()
      for (let i = 1; i <= 16; i++) (await h.mouse.move(start.x + ((to.x - start.x) * i) / 16, start.y + ((to.y - start.y) * i) / 16), await wait(30))
      await wait(200)
      // Over the other side, mid-carry: the cut-out flies over the window under the pointer, not clipped inside its own side.
      const midway = await h.evaluate(() => { const one = document.querySelector('[data-sticker-flight]')?.getBoundingClientRect(); return one ? { x: Math.round(one.left + one.width / 2), y: Math.round(one.top + one.height / 2) } : null })
      if (shots && !copy) await h.screenshot({ path: `${shots}/sticker-between-sides.png` })
      await h.mouse.up()
      if (copy) await h.keyboard.up('Alt')
      await wait(900)
      return { to, midway, src: before.left[0]?.src ?? '' }
    }
    const near = (list, at, src) => list.some((one) => one.src === src && Math.abs(one.x - at.x) <= 40 && Math.abs(one.y - at.y) <= 40)
    const moved = await carry(false)
    const afterMove = await sides()
    check('a sticker carried from the left note to the right one and let go: stuck on the right where it was let go, gone from the left',
      !!moved.to && afterMove.left.length === before.left.length - 1 && afterMove.right.length === before.right.length + 1 && near(afterMove.right, moved.to, moved.src) && !!moved.midway,
      JSON.stringify({ before, afterMove, moved }))
    await h.keyboard.press('Meta+z'); await wait(900)
    const undone = await sides()
    check('…⌘Z takes the whole move back: on the left again, off the right', undone.left.length === before.left.length && undone.right.length === before.right.length && undone.left.some((one) => one.src === moved.src), JSON.stringify(undone))
    const copied = await carry(true)
    const afterCopy = await sides()
    check('…carried with ⌥ held: a copy lands on the right, and the one on the left stays',
      !!copied.to && afterCopy.left.length === before.left.length && afterCopy.right.length === before.right.length + 1 && near(afterCopy.right, copied.to, copied.src),
      JSON.stringify({ afterCopy, copied }))
    // The copy is still picked, so its keys are its own, one after another: a change let them go to the page before (23 Dec).
    const look = () => h.evaluate(() => { const one = document.querySelector('.hg-sticker[data-picked]'); return one && { r: Math.round(parseFloat(one.querySelector('.hg-sticker-body').style.getPropertyValue('--r'))), mirror: one.querySelector('.hg-sticker-face').dataset.mirror ?? '' } })
    const looks = [await look()]
    for (const key of ['Alt+]', 'Alt+]', 'Alt+h', 'Meta+z', 'Meta+z', 'Meta+z']) (await h.keyboard.press(key), await wait(700), looks.push(await look()))
    const [first, one, two, flipped, , , last] = looks
    check('…and picked, ⌥] twice turns it twice, ⌥H mirrors it, and ⌘Z three times puts it back as it was',
      !!first && one?.r > first.r && two?.r === one.r + 5 && flipped?.mirror !== two.mirror && last?.r === first.r && last.mirror === first.mirror, JSON.stringify(looks))
  }

  // ── A person in a note carried to the right, as a page link is ──
  // The owner (18 Dec), in "The creature's three books": "why can i drag a page link but i can't drag a source". The page
  // link came up as a card with "Open on the left" and "Open on the right"; "Mary Shelley" beside it did not move. Her
  // chip carried by the mouse onto "Open on the right": a new side opens on her page in People.
  {
    await mainUp()
    await h.keyboard.press('Escape')
    await h.locator('[data-split-area] [data-pane]').first().locator('[data-tab]').first().click().catch(() => {})
    await wait(400)
    await h.keyboard.press('Meta+k'); await wait(500); await h.keyboard.type('three books', { delay: 20 }); await wait(1200)
    const found = h.locator('div[aria-label="Search"] button[data-row]', { hasText: /creature.s three books/ }).first()
    if (await found.count()) await found.click(); else await h.keyboard.press('Escape')
    const chip = h.locator('[data-split-area] [data-pane] .ProseMirror a.tiptap-note-link[data-note="person:Mary Shelley"]').first()
    await until(async () => (await chip.count()) > 0, 12000)
    await chip.scrollIntoViewIfNeeded().catch(() => {})
    // Its first words carried up over the picture above them (the owner, 25 Dec: "wtf"): the picture goes down out of the
    // way and the line stands over it, as wide as the page's words. It stood still, the line drawn across its middle.
    {
      const at = () => h.evaluate(() => {
        const page = [...document.querySelectorAll('[data-split-area] .ProseMirror')].find((one) => one.checkVisibility() && one.textContent.includes('satchel'))
        const box = (one) => { const r = one?.getBoundingClientRect(); return r && r.width ? { top: r.top, bottom: r.bottom, left: r.left, width: r.width } : null }
        const words = [...page.children].find((one) => one.textContent.startsWith('Hiding beside'))
        return { words: box(words), art: box([...page.children].find((one) => one.matches('img') || one.querySelector?.('img:not(.tiptap-note-link img)'))), line: box(document.querySelector('[data-drop-line]')) }
      })
      await until(async () => (await at()).art?.top > 0, 6000); await wait(500)
      const rest = await at()
      await h.mouse.move(rest.words.left + 40, rest.words.top + 12, { steps: 4 })
      const grip = await reachGrip(h, { top: rest.words.top - 20, bottom: rest.words.top + 50 })
      await h.mouse.down()
      const over = { x: rest.art.left + 40, y: rest.art.top + (rest.art.bottom - rest.art.top) * 0.25 }
      for (let i = 1; i <= 16; i++) { await h.mouse.move(grip.x + ((over.x - grip.x) * i) / 16, grip.y + ((over.y - grip.y) * i) / 16); await wait(30) }
      // A hand is never quite still: a few small moves over the picture, then a rest.
      for (const by of [3, -2, 4, 0]) { await h.mouse.move(over.x + by, over.y + by); await wait(60) }
      // Then off its left side, level with it: leaving it wiped its slide (image-look.tsx), and it sprang back under the line.
      await wait(400)
      for (let i = 1; i <= 8; i++) { await h.mouse.move(over.x + ((rest.art.left - 6 - over.x) * i) / 8, over.y); await wait(30) }
      await wait(500)
      const held = await at()
      if (process.env.QA_SHOTS) await h.screenshot({ path: `${process.env.QA_SHOTS}/over-picture.png` })
      await h.keyboard.press('Escape'); await h.mouse.up(); await wait(500)
      check('Words carried up over a picture: it makes way for them, and the line stands over it, as wide as the words', !!held.line && held.art.top > rest.art.top + 40 && held.line.top < held.art.top && held.line.width > rest.words.width * 0.9, JSON.stringify({ rest, held }))
    }
    const from = await chip.boundingBox().catch(() => null)
    const before = (await panes()).length
    let seen = null
    if (from) {
      const start = { x: from.x + from.width / 2, y: from.y + from.height / 2 }
      await h.mouse.move(start.x, start.y); await h.mouse.down()
      for (let i = 1; i <= 4; i++) (await h.mouse.move(start.x + i * 10, start.y + i * 30), await wait(40))
      await wait(300)
      seen = await h.evaluate(() => ({ card: document.querySelector('[data-split-card]')?.textContent?.trim() ?? null, cards: [...document.querySelectorAll('[data-split-zone]')].map((one) => one.getAttribute('aria-label')) }))
      const right = await h.locator('[data-split-zone="right"]').boundingBox().catch(() => null)
      const mid = { x: start.x + 40, y: start.y + 120 }
      if (right) for (let i = 1; i <= 10; i++) (await h.mouse.move(mid.x + ((right.x + right.width / 2 - mid.x) * i) / 10, mid.y + ((right.y + right.height / 2 - mid.y) * i) / 10), await wait(40))
      await wait(250)
      // The words it crossed are not lit behind it: the press that carries a link never picks words too (24 Dec).
      check('…and no words are picked in the page it is carried over', await h.evaluate(() => getSelection().toString() === ''), await h.evaluate(() => getSelection().toString().slice(0, 120)))
      await h.mouse.up()
    }
    const opened = await until(() => h.evaluate(() => {
      const last = [...document.querySelectorAll('[data-split-area] [data-pane]')].at(-1)
      return last?.querySelector('[data-source-page="attribution"] [data-source-name]')?.textContent?.trim() === 'Mary Shelley'
    }), 6000)
    const after = (await panes()).length
    check('"Mary Shelley" in a note carried like its page link: a card with her name, "Open on the right", and let go there her page opens in a new side',
      !!from && /Mary Shelley/.test(seen?.card ?? '') && !!seen?.cards.includes('Open on the right') && after === before + 1 && opened,
      JSON.stringify({ chip: !!from, seen, before, after, opened }))
    // Three sides are wider than the window: the one just opened comes whole into sight, and so does the first again as it
    // is pressed by the part still showing. Nothing brought them: the new one stood cut by 20px, the speaker over it too (24 Dec).
    const inSight = (which) => h.evaluate((which) => {
      const row = document.querySelector('[data-split-area]')
      const pane = [...row.querySelectorAll(':scope > [data-pane]')].at(which).getBoundingClientRect()
      const box = row.getBoundingClientRect()
      return { scrolls: row.hasAttribute('data-split-scrolls'), cut: Math.round(Math.max(box.left - pane.left, pane.right - box.right)) }
    }, which)
    await until(async () => (await inSight(-1)).cut <= 1, 3000)
    const newest = await inSight(-1)
    const first = await h.locator('[data-split-area] > [data-pane]').first().boundingBox()
    const area = await h.locator('[data-split-area]').boundingBox()
    await h.mouse.click((area.x + first.x + first.width) / 2, area.y + area.height - 90); await until(async () => (await inSight(0)).cut <= 1, 3000)
    const pressed = await inSight(0)
    check('three sides wider than the window: the one just opened stands whole in sight, and so does the first once it is pressed',
      newest.scrolls && newest.cut <= 1 && pressed.cut <= 1, JSON.stringify({ newest, pressed }))
    // Three sides now, each a narrow page that scrolls whole: a long note's contents rail stays half way down its side as
    // the words go by. It scrolled with them and ended over the “Add a thought…” bar (22 Dec).
    const rails = await h.evaluate(async () => {
      const out = []
      for (const rail of [...document.querySelectorAll('[data-split-area] .note-pane .tiptap-toc.mf-rail')].filter((one) => one.checkVisibility())) {
        const page = rail.closest('.note-pane')
        if (page.clientWidth >= 640 || page.scrollHeight < page.clientHeight * 1.8) continue
        const at = () => { const r = rail.getBoundingClientRect(); const p = page.getBoundingClientRect(); return Math.round(((r.top + r.height / 2 - p.top) / p.height) * 100) }
        const was = page.scrollTop
        const tops = [at()]
        page.scrollTop = (page.scrollHeight - page.clientHeight) * 0.4
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
        tops.push(at()); page.scrollTop = was
        out.push(tops)
      }
      return out
    })
    check('in a narrow side a long note\'s contents rail stands half way down the side, and stays there as the note scrolls',
      rails.length > 0 && rails.flat().every((one) => Math.abs(one - 50) <= 6), JSON.stringify(rails))

    // A link to a heading carried the same way opens its note at the heading, as a click on it does: "Start here"'s
    // link to “The Turn” in "Every great trick has three acts", let go on the last side's row of tabs. It opened at the top.
    await h.locator('[data-split-area] [data-pane]').first().locator('[data-tab]').first().click().catch(() => {})
    await wait(400)
    // Opened from its row in the sidebar, as a person opens a note to drag a link out of it.
    await h.locator('aside [data-side-thing]', { hasText: 'Start here' }).first().click().catch(() => {})
    const turn = h.locator('[data-split-area] [data-pane] .ProseMirror a.tiptap-note-link[data-heading="The Turn"]').first()
    await until(async () => (await turn.count()) > 0, 12000)
    // Brought to the middle of its side from the page (this measures where the link is; the journey is the press and
    // the carry). Every link to “The Turn” in the panes is tried in turn, since one may stand in a page kept behind the
    // one on show, which no scroll brings into view; the one whose first line's middle is then the link itself under the
    // point is pressed. The note opens at the place it was last left (lower down, from earlier in this walk), and is put
    // there once laid out, a moment after its link is on the page: brought to the middle in that moment, the link was
    // then carried off by the note's own placing, and the press fell on the words of another line, which only picked
    // them (19 Dec). So it is pressed only once it holds still: looked at again 300 ms after it is brought (`bring`
    // false: measured, not moved) and pressed where both looks agree, at most 10 rounds, as a person reaches for a
    // link they see standing still.
    const seek = (bring = true) => h.evaluate((bring) => {
      const links = [...document.querySelectorAll('[data-split-area] [data-pane] .ProseMirror a.tiptap-note-link[data-heading="The Turn"]')]
      const tried = []
      for (const one of links) {
        if (bring) one.scrollIntoView({ block: 'center', behavior: 'instant' })
        // The middle of its first line: a link that wraps over two lines has its box's middle between them, on the
        // paragraph's words, not on the link.
        const r = one.getClientRects()[0] ?? one.getBoundingClientRect()
        const x = r.left + r.width / 2, y = r.top + r.height / 2
        const under = document.elementFromPoint(x, y)
        const link = !!under && one.contains(under)
        tried.push({ y: Math.round(y), is: under ? `${under.tagName.toLowerCase()}.${[...under.classList].slice(0, 3).join('.')} ${(under.textContent ?? '').trim().slice(0, 30)}` : null })
        if (link) return { links: links.length, link, x, y, tried }
      }
      return { links: links.length, link: false, tried }
    }, bring)
    const still = async () => {
      const first = await seek()
      await wait(300)
      const then = await seek(false)
      return { ...then, link: !!first.link && !!then.link && Math.abs(first.x - then.x) <= 1 && Math.abs(first.y - then.y) <= 1, first: first.tried }
    }
    // First the note's own placing, over: the scroller its place is kept in (`data-note-place`) reads the same at two
    // looks two frames apart, three times running, at most 40 looks. Only then is the link brought, each round again.
    const settled = () => h.evaluate(async () => {
      const box = document.querySelector('[data-split-area] [data-pane] .ProseMirror a.tiptap-note-link[data-heading="The Turn"]')?.closest('[data-note-place]')
      const frames = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
      if (!box) return null
      const was = box.scrollTop
      await frames()
      return box.isConnected && Math.abs(box.scrollTop - was) < 1 ? Math.round(box.scrollTop) : null
    })
    for (let looks = 0, run = 0; looks < 40 && run < 3; looks++) run = (await settled()) === null ? 0 : run + 1
    let hit = await still()
    for (let tries = 1; tries < 10 && !hit.link; tries++) hit = await still()
    const onLink = !!hit.link
    const start = onLink ? { x: hit.x, y: hit.y } : null
    const at = start
    const row = await h.locator('[data-split-area] [data-pane]').last().locator('[data-tab-row]').boundingBox().catch(() => null)
    if (onLink && row) {
      const to = { x: row.x + row.width - 30, y: row.y + row.height / 2 }
      await h.mouse.move(start.x, start.y); await h.mouse.down()
      // Over the page on its way: with three sides open, every place it could go is a card of one size, none over another.
      // Four lay over each other, "Open betwe" under "Open on the right" (22 Dec).
      const down = await h.evaluate(() => { const area = document.querySelector('[data-split-area]').getBoundingClientRect(); const top = Math.max(...[...document.querySelectorAll('[data-pane-divider]')].map((one) => one.getBoundingClientRect().left)); return { x: top + 4, y: area.top + area.height / 2 } })
      for (let i = 1; i <= 8; i++) (await h.mouse.move(start.x + ((down.x - start.x) * i) / 8, start.y + ((down.y - start.y) * i) / 8), await wait(40))
      await wait(400)
      const cards = await h.evaluate(() => [...document.querySelectorAll('[data-split-zone]')].map((one) => ({ left: one.offsetLeft, right: one.offsetLeft + one.offsetWidth, wide: one.offsetWidth, cut: one.scrollWidth > one.clientWidth })).sort((a, b) => a.left - b.left))
      check('three sides open, a link carried over them: four places of one size, none over another, their words whole',
        cards.length === 4 && new Set(cards.map((one) => one.wide)).size === 1 && cards.slice(1).every((one, i) => one.left > cards[i].right) && !cards.some((one) => one.cut), JSON.stringify(cards))
      for (let i = 1; i <= 14; i++) (await h.mouse.move(down.x + ((to.x - down.x) * i) / 14, down.y + ((to.y - down.y) * i) / 14), await wait(40))
      await wait(300)
      // No side's words are lit by the press that carried it, the note in the middle's included (25 Dec).
      const picked = await h.evaluate(() => getSelection().toString())
      check('…and the words of the side it crossed are not picked', picked === '', picked.slice(0, 80))
      await h.mouse.up()
    }
    // Landed: “The Turn” stands in the upper half of the last side, well down from the note's top. Its words follow the
    // fold chevron's level ("H2The Turn"), so they are read by their end.
    const landed = await until(() => h.evaluate(() => {
      const pane = [...document.querySelectorAll('[data-split-area] [data-pane]')].at(-1)
      const box = pane?.getBoundingClientRect()
      const editor = [...(pane?.querySelectorAll('.ProseMirror') ?? [])].find((one) => one.checkVisibility() && one.textContent.includes('The Pledge'))
      const head = [...(editor?.querySelectorAll('h1, h2, h3') ?? [])].find((one) => one.textContent.trim().endsWith('The Turn'))?.getBoundingClientRect()
      return !!box && !!head && head.top >= box.top && head.top < box.top + box.height / 2 && head.top - editor.getBoundingClientRect().top > 200
    }), 6000)
    check('a link to a heading carried onto a row of tabs opens its note at that heading, as a click does, not at the top',
      onLink && !!row && landed, JSON.stringify({ link: !!at, onLink, hit, row: !!row, landed }))
  }

  // An everyday user opens a linked study card to the side, then ⌘W: the side it opened closes, never leaving the
  // card's list behind, a page never asked for; and the tab names the card, not its list (the owner, 17 Dec: a card
  // dropped to the right said "Space" and ⌘W showed the Space folder: "why do we keep having these silly navigation
  // issues?").
  {
    const tabs = () => h.evaluate(() => [...document.querySelectorAll('[data-pane] [role="tab"]')].map((one) => one.textContent.trim()))
    const fileClose = () => c.electron.evaluate(({ Menu, BrowserWindow }) => {
      const find = (items) => { for (const item of items) { if (item.label === 'Close' && item.accelerator) return item; const inner = item.submenu && find(item.submenu.items); if (inner) return inner } return null }
      const win = BrowserWindow.getAllWindows().find((one) => one.webContents.getURL().includes('view=home'))
      find(Menu.getApplicationMenu().items)?.click(undefined, win, win.webContents)
    })
    await h.keyboard.press('Escape')
    await h.keyboard.press('Meta+k'); await h.waitForTimeout(500); await h.keyboard.type('Mnemosyne', { delay: 25 }); await h.waitForTimeout(1200)
    await h.locator('div[aria-label="Search"] button[data-row]', { hasText: 'Mnemosyne' }).first().click(); await h.waitForTimeout(2500)
    const before = await tabs()
    const link = h.locator('[data-pane-front] .ProseMirror span', { hasText: 'Schwarzschild' }).last()
    await link.scrollIntoViewIfNeeded(); await link.click({ button: 'right' }); await h.waitForTimeout(600)
    await h.locator('[role="menuitem"]', { hasText: 'Open in' }).first().hover(); await h.waitForTimeout(700)
    await h.locator('[role="menuitem"]', { hasText: 'Open to the side' }).first().click(); await h.waitForTimeout(2500)
    const opened = await tabs()
    await fileClose(); await h.waitForTimeout(1500)
    const after = await tabs()
    check('a study card opened to the side is named in its tab, and ⌘W closes that tab, leaving no list behind',
      opened.length === before.length + 1 && opened.some((one) => /Schwarzschild/.test(one)) && after.length === before.length && after.join() === before.join(),
      JSON.stringify({ before, opened, after }))
    // Opened from its list, ⌘W still puts away only the note, and the tab is the list again.
    await c.go('nuggets'); await h.waitForTimeout(1500)
    // The page you are on is lit in the sidebar and read whole: its row stopped under the fade at the sidebar's foot,
    // half gone (22 Dec).
    const lit = await h.evaluate(() => {
      const row = document.querySelector('[data-side-scroll] [data-side-row][aria-current="page"]:not([inert] *)')
      const list = row?.closest('[data-side-scroll]')
      if (!row || !list) return null
      const gone = parseFloat(getComputedStyle(list).getPropertyValue('--mf-fade-end'))
      return { row: row.innerText.trim(), under: Math.round(row.getBoundingClientRect().bottom - (list.getBoundingClientRect().bottom - gone)) }
    })
    check('the page you are on stands whole in the sidebar, clear of the fade at its foot', !!lit && lit.under <= 0, JSON.stringify(lit))
    await h.locator('[data-pane-front] [data-page] button[data-row][data-id]').first().click(); await h.waitForTimeout(1500)
    const listed = await tabs()
    const open = () => h.evaluate(() => !!document.querySelector('[data-pane-front] [data-open]'))
    const hadNote = await open()
    await fileClose(); await h.waitForTimeout(1200)
    // The tab that held the note reads "Gems" again, wherever it stands in the row (a side opened earlier may follow it).
    const now = await tabs()
    const was = listed.findIndex((one, at) => one !== now[at])
    check('…and opened from its list, ⌘W puts away the note and the tab is the list again', hadNote && !(await open()) && now.length === listed.length && was >= 0 && now[was] === 'Gems' && now.filter((one, at) => at !== was).join() === listed.filter((one, at) => at !== was).join(), JSON.stringify({ hadNote, listed, now }))
  }

  // An everyday user opens a goal and a task in windows of their own, from their own row's right-click: each window
  // shows its own page, the goal its days and road and the task its name, never a blank note with the goal's log as
  // "My thoughts", never "This note was deleted" (the owner, 17 Dec: "not sure why i can open a goal in a small window
  // and have it just be notes...?").
  {
    const openIn = async (row, small) => {
      await mainUp(); await h.keyboard.press('Escape')
      await row.scrollIntoViewIfNeeded(); await row.click({ button: 'right' }); await wait(600)
      await h.locator('[role="menuitem"]', { hasText: 'Open in' }).first().hover(); await wait(700)
      const item = h.locator('[role="menuitem"]', { hasText: 'Open in a new window' }).first()
      await (small ? item.locator('[data-open-small]') : item).click(); await wait(1500)
    }
    const pageOf = (win) => win.evaluate(() => ({
      goal: !!document.querySelector('[data-goal-body]') && !!document.querySelector('[data-goal-name]'),
      gone: !!document.querySelector('[data-note-gone]'),
      // Its name may sit in a field, whose words innerText leaves out.
      text: [document.body.innerText, ...[...document.querySelectorAll('input, textarea')].map((one) => one.value)].join(' ').replace(/\s+/g, ' ')
    }))
    await c.go('goals'); await wait(1200)
    const card = h.locator('[data-pane-front] [data-goals-table] [data-goal-row]').first()
    const goalId = await card.getAttribute('data-goal-row').catch(() => null)
    const goalName = (await v('item', goalId).catch(() => null))?.title ?? ''
    for (const small of [false, true]) {
      await openIn(card, small)
      const win = await windowOf((url) => url.searchParams.get(small ? 'small' : 'note') === `goal:${goalId}`)
      await win?.waitForSelector('[data-goal-body]', { timeout: 8000 }).catch(() => {})
      const got = win ? await pageOf(win) : null
      check(`a goal opened in ${small ? 'a small window (the “Small” chip)' : 'a new window'} from its card's right-click shows its own page: its name, its day, its road`,
        !!got && got.goal && !got.gone && !!goalName && got.text.includes(goalName.slice(0, 20)) && /day|For |Started/.test(got.text), JSON.stringify({ goalId, goalName, got: got && { ...got, text: got.text.slice(0, 300) } }))
      await shot(win ?? h, small ? 'goal-small-window' : 'goal-window')
      // Its "…" there is the goal's own, as on Goals: never a note's rows a goal has no use for (the review, 17 Dec,
      // rows 14 to 16: "Stick on the desktop" made a sticky called "Gem"; Archive, Read, Up next and Save as showed).
      if (win) {
        await win.locator('[data-open] [data-note-head] [data-row-menu-button]').first().click({ timeout: 4000 }).catch(() => {}); await win.waitForTimeout(600)
        const rows = await win.evaluate(() => [...document.querySelectorAll('[role="menu"] [role="menuitem"]')].map((one) => one.textContent.replace(/\s+/g, ' ').trim()))
        await win.keyboard.press('Escape')
        check(`…its "…" in ${small ? 'the small window' : 'the new window'} is the goal's own: a link to copy and the Bin, none of a note's rows (Stick on the desktop, Archive, Read, Up next, Save as, Publish)`,
          rows.some((one) => /Copy link/.test(one)) && !rows.some((one) => /Stick on the desktop|^Archive|^Read$|Up next|Save as|Publish/.test(one)), JSON.stringify(rows))
      }
      // An everyday user keeps what goes with a goal on its page (the owner, 20 Dec: "is there a reason goals have no note
      // section?", a recruiter's email for a salary goal): typed under "Why it matters", it is kept with the goal.
      if (win && !small) {
        const field = win.locator('[data-goal-words] [contenteditable="true"]').first()
        await field.click().catch(() => {}); await win.keyboard.type('Recruiter offered R70k a month, onsite', { delay: 15 }); await win.waitForTimeout(1800)
        const body = JSON.stringify((await v('item', goalId).catch(() => null))?.body ?? null)
        check('…its page has its own words to write in, under why it matters, and what is typed there is kept with the goal', body.includes('Recruiter offered R70k'), body.slice(0, 200))
      }
      // A power user on keys: ⌘K in the small window holding the goal offers nothing that acts on a note hidden behind it
      // (it offered "Copy as Markdown", "Lock this note" and "Make it private", which acted on the box's own draft).
      if (win && small) {
        await win.keyboard.press('Meta+k'); await win.waitForTimeout(800)
        const listed = []
        for (const words of ['', 'this note', 'private']) {
          if (words) { await win.keyboard.press('Meta+a'); await win.keyboard.type(words, { delay: 25 }); await win.waitForTimeout(700) }
          listed.push(await win.evaluate(() => document.querySelector('[role="dialog"]')?.innerText?.replace(/\s+/g, ' ') ?? ''))
        }
        await win.keyboard.press('Escape'); await win.waitForTimeout(400)
        const wrong = listed.join(' ').match(/Copy as Markdown|Lock this note|Unlock this note|Make it private|Make it not private/g) ?? []
        check('…⌘K in the small window holding the goal offers no row that acts on a hidden note (Copy as Markdown, Lock, Private)', listed[0].length > 0 && !wrong.length, JSON.stringify({ wrong, first: listed[0].slice(0, 300) }))
      }
      // Open in a window of its own, the goal steps aside where else the main window draws it, as a note does: over the
      // page it says it is open in its own window, never a second page to write in (the review, 17 Dec, row 17).
      if (!small) {
        await mainUp(); await h.keyboard.press('Escape')
        await card.scrollIntoViewIfNeeded(); await card.click({ button: 'right' }); await wait(600)
        await h.locator('[role="menuitem"]', { hasText: 'Open in' }).first().hover(); await wait(700)
        await h.locator('[role="menuitem"]', { hasText: 'Open over the page' }).first().click(); await wait(1500)
        const over = await h.evaluate(() => {
          const panel = document.querySelector('[data-over-page]')
          return { panel: !!panel, trace: !!panel?.querySelector('[data-apart-trace]'), page: !!panel?.querySelector('[data-goal-body]') }
        })
        check('…and with it open in that window, the goal "Open over the page" says it is open in its own window, not a second page to write in',
          over.panel && over.trace && !over.page, JSON.stringify(over))
        await shot(h, 'goal-over-while-apart')
        await h.keyboard.press('Escape'); await wait(800)
      }
      await win?.close().catch(() => {}); await wait(800)
    }
    await c.go('today'); await wait(1200)
    const taskRow = h.locator('[data-pane-front] [data-task-row][data-id]').first()
    const taskId = await taskRow.getAttribute('data-id').catch(() => null)
    const taskName = ((await today()).find((one) => one.id === taskId)?.title ?? '').replace(/\s#\S+/g, '').trim()
    await openIn(taskRow, false)
    const taskWin = await windowOf((url) => url.searchParams.get('note') === `task:${taskId}`)
    await taskWin?.waitForSelector('[data-note-head] [data-row-menu-button]', { timeout: 8000 }).catch(() => {})
    const task = taskWin ? await pageOf(taskWin) : null
    check('a task opened in a new window from its row\'s right-click shows the task, never "This note was deleted"',
      !!task && !task.gone && !task.text.includes('This note was deleted') && !!taskName && task.text.includes(taskName.slice(0, 20)), JSON.stringify({ taskId, taskName, task: task && { ...task, text: task.text.slice(0, 300) } }))
    await shot(taskWin ?? h, 'task-window')
    await taskWin?.close().catch(() => {}); await wait(800)

    // A goal looked for with ⌘K, and pointed at as a link in a note, says where it stands: its day, the days left, the
    // time gone, as a task's preview says its dates, never its words alone (the review, 17 Dec, rows 18 and 19).
    await command(goalName.slice(0, 24))
    await h.locator('div[aria-label="Search"] button[data-row]', { hasText: goalName.slice(0, 20) }).first().hover().catch(() => {}); await wait(800)
    const peek = await h.evaluate(() => document.querySelector('[data-cmdk-panel] [data-goal-facts]')?.textContent?.replace(/\s+/g, ' ').trim() ?? null)
    check('⌘K: a goal lit in the results is previewed with its day and the days left or how it ended, not only its words',
      !!peek && /For |day|Someday|Made it|Missed|On ice|Gave it up|Ended/.test(peek), JSON.stringify({ goalName, peek }))
    await shot(h, 'goal-cmdk-preview')
    await h.keyboard.press('Escape'); await wait(400)
  }

  // An everyday user opens three Inbox notes in windows of their own (⌘O on the page) and finds each as the Inbox shows
  // it: a word looked up never asks “Not what you were after?” (the owner, 19 Dec, removed it), a quote its line saying who said it, a meeting note its line naming the
  // event it is for (the review, 17 Dec, rows 21 to 23: each was missing in a window and over the page). The meeting
  // note gets a link to a goal on the way, pointed at to read its card (row 19).
  {
    // A goal still counting down, to link (read, not set up: the sandbox has several).
    const goalId = (await v('items', 'goal')).find((one) => !one.closedAt && !one.private && one.goalAt)?.id ?? null
    const goalName = goalId ? (await v('item', goalId))?.title ?? '' : ''
    for (const [words, mark, what] of [['Apophenia', '[data-keep-asking-line]', 'a word looked up: no “Keep asking” line'], ['Never interrupt your enemy', '[data-signed]', 'a quote: who said it'], ['Frankenstein book club', '[data-note-event]', 'a meeting note: the event it is for']]) {
      await command(words)
      await h.locator('div[aria-label="Search"] button[data-row]', { hasText: words }).first().click(); await wait(2500)
      const id = await h.locator('[data-pane-front] [data-open]').first().getAttribute('data-open').catch(() => null)
      const here = await shown(h, `[data-pane-front] ${mark}`)
      if (mark === '[data-note-event]' && goalName) {
        // At the note's end, "@" and the goal's name, picked from the menu; then the pointer on the link it made.
        await h.locator('[data-pane-front] [data-open] .ProseMirror').first().click(); await h.keyboard.press('Meta+ArrowDown'); await h.keyboard.press('Enter')
        await h.keyboard.type(`@${goalName.slice(0, 14)}`, { delay: 25 }); await wait(1500)
        await h.locator('.tiptap-slash-menu button', { hasText: goalName.slice(0, 14) }).first().click().catch(() => {}); await wait(1200)
        const link = h.locator(`[data-pane-front] a.tiptap-note-link[data-note*="${goalId}"]`).first()
        await h.mouse.move(5, 5); await link.hover().catch(() => {}); await wait(1500)
        const card = await h.evaluate(() => document.querySelector('[data-note-preview] [data-goal-facts]')?.textContent?.replace(/\s+/g, ' ').trim() ?? null)
        check('a goal linked in a note: pointing at the link, its card says the goal\'s day and the days left, not only its words', !!card && /For |day/.test(card), JSON.stringify({ goalName, card }))
        await shot(h, 'goal-link-card')
        await h.mouse.move(5, 5); await wait(400)
      }
      await h.keyboard.press('Meta+o'); await wait(2000)
      const win = id ? await windowOf((url) => url.searchParams.get('note') === `capture:${id}`) : null
      await win?.waitForSelector('.ProseMirror', { timeout: 8000 }).catch(() => {})
      await win?.waitForTimeout(1500)
      const there = win ? await shown(win, mark) : false
      const gone = mark === '[data-keep-asking-line]'
      check(`${what}, on its page and again in a window of its own`, gone ? !here && !there && !!win : here && there, JSON.stringify({ words, id, here, there }))
      await shot(win ?? h, `capture-window-${mark.replace(/\W+/g, '')}`)
      await win?.close().catch(() => {}); await wait(1200)
      // No small window for the word: an Inbox note's "…" offers no “Open in…” (not settled yet, the owner, 19 Dec; gestures checks it).
    }
  }

  // An everyday user goes back through a page's history: a line added to the page with pictures, then "…" ›
  // “Version history”, “Back to now”, and again with “Restore”. Each brings in a new editor for the page, and its parts
  // read it before it was on the page: the window stopped (the owner, 17 Dec: "i clicked on versions in order to go
  // through version history and instantly got this", "The editor view is not available").
  {
    await mainUp(); await c.size(1500, 900); await wait(400)
    await h.keyboard.press('Escape'); await h.keyboard.press('Meta+k'); await wait(500); await h.keyboard.type('Michelangelo', { delay: 20 }); await wait(1200)
    await h.locator('div[aria-label="Search"] button[data-row]', { hasText: 'Michelangelo' }).first().click(); await wait(2500)
    await h.locator('[data-open] .ProseMirror p', { hasText: 'One figure from the ceiling' }).first().click(); await h.keyboard.press('End')
    await h.keyboard.type(' A line added today.', { delay: 15 }); await wait(2500)
    const history = async () => {
      await h.locator('[data-open] [data-note-head] [aria-label="More"]').last().click(); await wait(500)
      await h.locator('[role="menu"][data-state="open"] [data-menu-line="Version history"]').last().click(); await wait(1500)
    }
    const working = () => h.evaluate(() => !/This window stopped/.test(document.body.innerText))
    // Where a line of the page stands, read on the page and again on an older version of it: it was drawn at another
    // width and without its properties, so every line jumped as the history opened (24 Dec).
    const line = () => h.evaluate(() => {
      const one = [...document.querySelectorAll('[data-open] .ProseMirror p')].find((each) => each.checkVisibility() && /One figure from the ceiling/.test(each.textContent))
      const at = one?.getBoundingClientRect()
      return at ? { left: Math.round(at.left), width: Math.round(at.width), newest: /A line added today/.test(one.textContent), properties: !!one.closest('[data-open]').querySelector('[data-kind-property]') } : null
    })
    const before = await line()
    await history()
    const older = await line()
    check('an older version stands where the page does: the same left edge and width, its properties still over it, the line just added not in it',
      !!before && !!older && Math.abs(before.left - older.left) <= 1 && Math.abs(before.width - older.width) <= 1 && before.properties === older.properties && before.newest && !older.newest, JSON.stringify({ before, older }))
    // The slider's right end is the page as it reads now, the line just added in it.
    await h.locator('[role="slider"][aria-label="Version"]').first().focus(); await h.keyboard.press('End'); await wait(1200)
    const newest = await line()
    check('the slider at its right end shows the page as it reads now, with the line just added', !!newest?.newest && /now/i.test(await h.locator('[data-version-said]').first().innerText().catch(() => '')), JSON.stringify(newest))
    await h.keyboard.press('ArrowLeft'); await wait(900)
    const opened = (await working()) && (await h.locator('[data-version-said]').count()) > 0
    await shot(h, 'versions-open')
    // In one of three panes: which version it is is said, and all of the row stands in the pane. It was wider than the
    // pane, which slid sideways and cut the page's first letters off, with no word of what was being read (22 Dec).
    const bar = await h.evaluate(() => {
      const row = document.querySelector('[data-head-looking]')
      const pane = row?.closest('[data-pane]')
      if (!row || !pane) return null
      const box = pane.getBoundingClientRect()
      const said = row.querySelector('[data-version-said]')
      const slid = [...pane.querySelectorAll('*')].filter((one) => one.scrollLeft > 0 && one.contains(row)).length
      return { pane: Math.round(box.width), words: said.innerText, whole: said.scrollWidth <= said.clientWidth, slid,
        inside: [...row.children].every((one) => { const at = one.getBoundingClientRect(); return at.left >= box.left && at.right <= box.right }) }
    })
    check('in a narrow pane the row over an old version says which it is and fits: its slider, “Restore” and the way back all in sight, the page not slid sideways',
      !!bar && bar.inside && bar.slid === 0 && bar.whole && /^Older, .*\d:\d\d/.test(bar.words), JSON.stringify(bar))
    if (opened) { await h.locator('[aria-label="Back to now"]').first().click(); await wait(1500) }
    const backed = opened && (await working())
    if (backed) { await history(); await h.getByRole('button', { name: 'Restore', exact: true }).first().click(); await wait(1500) }
    const restored = backed && (await working()) && (await h.locator('[data-open] .ProseMirror').first().isVisible())
    await shot(h, 'versions-restored')
    check('a page with pictures: “Version history” opens on the version kept before the new line, “Back to now” and “Restore” leave the window working',
      opened && backed && restored, JSON.stringify({ opened, backed, restored }))
  }

  check('no page errors along the way', c.errors.filter((one) => one.includes('PAGEERROR')).length === 0, c.errors.join(' | ').slice(0, 300))
} catch (error) {
  check('the walk ran to the end', false, String(error?.stack ?? error).slice(0, 500))
} finally {
  await close()
}
done()
