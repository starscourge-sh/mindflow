// Books, end to end: a new book made and switched to (empty), a capture there,
// back to My book (all still there), a capture with a picture copied across,
// a restart opening the book last open, the sandbox and back, rename and
// delete (with its copy kept), every book backed up, the box's draft kept
// over a switch, and My book's database never changed by any of it.
//
//   npx electron-vite build --outDir out-books
//   QA_DATA=$(mktemp -d) QA_ENTRY=out-books/main/index.js HALIGTREE_QA_AWAY=1 node qa/books.mjs
import { createHash } from 'crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { DatabaseSync } from 'node:sqlite'
import { sandbox } from './sandbox-lib.mjs'

process.setMaxListeners(40)
const root = process.env.QA_DATA ?? mkdtempSync(join(tmpdir(), 'haligtree-books-'))
if (root.includes('Application Support')) throw new Error('never the real data folder')
process.env.QA_DATA = root
// No Obsidian here: the import asks the folder dialog (stubbed), not the picker of the Mac's own vaults.
process.env.HALIGTREE_OBSIDIAN_CONFIG = join(root, 'no-obsidian.json')
const results = []
const check = (name, ok, detail = '') => { results.push({ name, ok: !!ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`) }
const wait = (ms) => new Promise((done) => setTimeout(done, ms))
const day = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

const launch = async (args = '', seeded = false) => {
  process.env.QA_ARGS = args
  return sandbox({ seeded })
}
// The restart is caught, not made: the next run is launched here with the arguments it was given.
const stub = (c) => c.electron.evaluate(({ app }) => {
  globalThis.__relaunched = null
  const children = process.mainModule.require('child_process')
  // Only the app starting itself again is caught: a helper the app starts meanwhile (the Mac's language helper, read
  // for offers in the background) runs as ever. Caught too, it was taken for the restart, with no book in it.
  const real = children.spawn
  children.spawn = (command, args, options) => command === process.execPath
    ? (globalThis.__relaunched = args ?? [], globalThis.__detached = !!options?.detached, { unref() {}, on() {}, kill() {} })
    : real(command, args, options)
  app.relaunch = (options) => void (globalThis.__relaunched = options?.args ?? [])
  app.quit = () => void (globalThis.__quit = true)
  app.exit = () => void (globalThis.__quit = true)
})
const relaunched = async (c) => {
  for (let i = 0; i < 80 && !(await c.electron.evaluate(() => globalThis.__relaunched)); i++) await c.h.waitForTimeout(100)
  return c.electron.evaluate(() => globalThis.__relaunched)
}
const argsOf = (args) => (args ?? []).filter((one) => one.startsWith('--book=') || one.startsWith('--sandbox')).join(' ')
const shelf = (c) => c.v('books:list')
// The sidebar foot's menu, opened by a click on the book's name as a person opens it: its shelf of books and any
// “New book…” row. The owner, 19 Dec, of a shelf holding one book and a “New book…” row: "remove, only show if user has
// more than one book, leave the 'new book' to the settings".
const footMenu = async (c) => {
  await c.h.locator('[data-foot-book]').first().click({ timeout: 8000 }).catch(() => {})
  await c.h.waitForSelector('[role=menu]', { timeout: 4000 }).catch(() => {}); await c.h.waitForTimeout(300)
  const seen = await c.h.evaluate(() => ({
    menu: !!document.querySelector('[role=menu]'),
    books: [...document.querySelectorAll('[role=menu] [data-book-shelf] [data-book]')].map((one) => one.dataset.book),
    newRow: [...document.querySelectorAll('[role=menu] [role^=menuitem]')].some((one) => /^New book/.test(one.textContent.trim()))
  }))
  await c.h.keyboard.press('Escape'); await c.h.waitForSelector('[role=menu]', { state: 'detached', timeout: 3000 }).catch(() => {})
  return seen
}
const labels = async (c) => (await c.h.evaluate(() => window.api.captures.list())).map((one) => one.label)
const fileHash = (path) => existsSync(path) ? createHash('sha256').update(readFileSync(path)).digest('hex') : 'none'
const mine = join(root, 'haligtree.db')
const print = () => ({ hash: fileHash(mine), journal: fileHash(`${mine}-journal`), wal: fileHash(`${mine}-wal`), mtime: existsSync(mine) ? statSync(mine).mtimeMs : 0 })

// A 1x1 PNG, to be the picture.
const PNG = [...Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')]

// --- 1. My book, with a little in it; a new book made and switched to ---------------------
let book, pictureCapture, linkCapture, draftWords = 'Unsent draft words kept over the switch'
{
  const c = await launch()
  const first = await shelf(c)
  check('My book is the one open, by that name', first.current === 'default' && first.name === 'My book' && first.books.length === 1, JSON.stringify(first))
  check('the sidebar says My book', (await c.h.$eval('[data-foot-book]', (one) => one.textContent).catch(() => '')).includes('My book'))
  // An everyday user with one book clicks its name: the menu has no shelf of one book and no “New book…”. A first run
  // opens on the welcome, over the sidebar: left first as a person leaves it (as the pickers part below does).
  {
    const skipIntro = c.h.locator('[data-skip-intro]')
    if (await skipIntro.isVisible().catch(() => false)) { await skipIntro.click(); await c.h.waitForTimeout(1200) }
    await c.h.getByRole('button', { name: /^Skip the welcome/ }).click({ timeout: 8000 }).catch(() => {}); await c.h.waitForTimeout(1200)
    await c.h.getByRole('button', { name: /^Open my book/ }).click({ timeout: 8000 }).catch(() => {})
    await c.h.waitForSelector('.mf-welcome', { state: 'detached', timeout: 15000 }).catch(() => {})
    const tourSkip = c.h.getByRole('button', { name: /^Skip/ }).first()
    if (await tourSkip.isVisible().catch(() => false)) { await tourSkip.click(); await c.h.waitForTimeout(800) }
  }
  const alone = await footMenu(c)
  check('one book: the foot\'s menu opens with no shelf and no “New book…” row', alone.menu && !alone.books.length && !alone.newRow, JSON.stringify(alone))
  // A power user on keys asks ⌘K for a new book: it is named in Settings › Your book, its name field ready.
  await c.h.keyboard.press('Meta+k'); await c.h.waitForTimeout(700)
  await c.h.keyboard.type('New book'); await c.h.waitForTimeout(500)
  await c.h.keyboard.press('Enter'); await c.h.waitForTimeout(1200)
  const naming = await c.h.evaluate(() => {
    const row = document.querySelector('[data-book-row="new"]')
    return { row: !!row, typing: !!row && row.contains(document.activeElement) && /input|textarea/i.test(document.activeElement?.tagName ?? ''), shown: !!row && row.getBoundingClientRect().height > 0 }
  })
  check('⌘K “New book…” lands in Settings › Your book with the new book\'s name ready to type', naming.row && naming.typing && naming.shown, JSON.stringify(naming))
  // Esc leaves it unmade: still one book.
  await c.h.keyboard.press('Escape'); await c.h.waitForTimeout(500)
  check('…and Esc there leaves no book made', (await shelf(c)).books.length === 1)
  const made = await c.h.evaluate(async (png) => {
    const src = await window.api.saveImage('image/png', new Uint8Array(png))
    const plain = await window.api.captures.create({ body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'My real thought: renew the passport' }] }] } })
    const picture = await window.api.captures.create({ body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Wall map of Rome' }] }, { type: 'image', attrs: { src } }] } })
    const linked = await window.api.captures.create({ body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'See ' }, { type: 'noteLink', attrs: { id: plain, label: 'the passport note', key: '' } }, { type: 'text', text: ' and ' }, { type: 'noteLink', attrs: { id: picture, label: 'the map', key: '' } }] }] } })
    return { src, plain, picture, linked }
  }, PNG)
  pictureCapture = made.picture
  linkCapture = made.linked
  const id = await c.v('books:create', 'Scratch')
  book = id
  check('New book makes a book in its own folder', /^b-/.test(id) && existsSync(join(root, 'books', id)), id)
  check('My book stays where it always was', existsSync(mine) && !existsSync(join(root, 'books', 'default')))
  // Copy the picture capture and the linked one: the link to the map comes along, the one to the passport becomes words.
  const copied = await c.v('books:copy', [{ table: 'captures', id: made.picture }, { table: 'captures', id: made.linked }], id)
  check('Copy to book copies both', copied === 2, `${copied}`)
  const asset = made.src.replace('haligtree://assets/', '')
  check('the picture is copied into the book\'s own store', existsSync(join(root, 'books', id, 'assets', asset)))
  // Something being typed in the box, then the switch at once, as the Haligtree menu does it.
  await c.page.click('.tiptap.ProseMirror.haligtree-editor').catch(() => undefined)
  await c.page.keyboard.type(draftWords)
  await stub(c)
  await c.h.evaluate((one) => window.dispatchEvent(new CustomEvent('haligtree:book-switch', { detail: one })), id)
  const args = await relaunched(c)
  check('switching restarts into the book', argsOf(args) === `--book=${id}`, JSON.stringify(args))
  // Under test the new copy stays in the run's own process group, so the run's end stops it: detached, a reset's new
  // copy of the app outlived its run by 17 hours (15 Dec).
  check('under test, the new copy stays in the run\'s process group, never detached', (await c.electron.evaluate(() => globalThis.__detached)) === false)
  check('the book is remembered as the last open', JSON.parse(readFileSync(join(root, 'books.json'), 'utf8')).last === id)
  await c.close()
}
await wait(1200)
const before = print()

// --- 2. The book: empty but for the copies, with its picture ------------------------------
{
  const c = await launch(`--book=${book}`)
  const now = await shelf(c)
  check('the book is open', now.current === book && now.name === 'Scratch', JSON.stringify(now.current))
  await c.h.waitForTimeout(800)
  const list = await labels(c)
  check('it is empty but for the two copies', list.length === 2 && list.includes('Wall map of Rome') && !list.includes('My real thought: renew the passport'), JSON.stringify(list))
  check('its own database', existsSync(join(root, 'books', book, 'haligtree.db')))
  const all = await c.h.evaluate(() => window.api.captures.list())
  const map = await c.h.evaluate((id) => window.api.captures.get(id), all.find((one) => one.label === 'Wall map of Rome').id)
  const src = JSON.stringify(map.body).match(/haligtree:\/\/assets\/[a-f0-9]{64}\.png/)?.[0]
  const loads = src && await c.h.evaluate((s) => new Promise((done) => { const img = new Image(); img.onload = () => done(img.naturalWidth === 1); img.onerror = () => done(false); img.src = s }), src)
  check('the copy has its picture, and it loads', !!loads, src)
  const linked = await c.h.evaluate((id) => window.api.captures.get(id), all.find((one) => one.label !== 'Wall map of Rome').id)
  const nodes = linked.body.content[0].content
  const mapLink = nodes.find((one) => one.type === 'noteLink')
  check('a link to what came along points at the copy; the other is plain words', mapLink?.attrs.id === map.id && nodes.some((one) => one.type === 'text' && one.text === 'the passport note') && nodes.filter((one) => one.type === 'noteLink').length === 1, JSON.stringify(nodes))
  check('the copy is new here, numbered here', map.id !== pictureCapture && linked.id !== linkCapture)
  const state = await c.v('onboarding:state')
  check('a new book gets Getting started, not the whole welcome', !state.firstRun && !!state.welcomed)
  check('the sidebar says Scratch', (await c.h.$eval('[data-foot-book]', (one) => one.textContent).catch(() => '')).includes('Scratch'))
  // Two books now: the foot's menu shelves both, and still has no “New book…” (made in Settings only).
  const two = await footMenu(c)
  check('two books: the foot\'s menu shelves both, with no “New book…” row', two.menu && two.books.length === 2 && two.books.includes(book) && two.books.includes('default') && !two.newRow, JSON.stringify(two))
  // The same shelf for someone who has the interface at 150%: the book's name and the line under it each keep a line
  // tall enough for their letters, whose tops were cut off (its lines were set in pixels and did not grow).
  await c.v('settings:set', { interfaceSize: 150 }); await c.h.waitForTimeout(600)
  await c.h.locator('[data-foot-book]').first().click({ timeout: 8000 }).catch(() => {})
  await c.h.waitForSelector('[role=menu] [data-book-caption]', { timeout: 4000 }).catch(() => {}); await c.h.waitForTimeout(300)
  const caption = await c.h.evaluate(() => [...document.querySelectorAll('[role=menu] [data-book-caption] > span')].map((one) => {
    const look = getComputedStyle(one)
    return { words: one.textContent, letters: parseFloat(look.fontSize), line: parseFloat(look.lineHeight), box: one.clientHeight }
  }))
  await c.h.screenshot({ path: `${process.env.QA_SHOTS ?? '/tmp'}/books-caption-150.png` })
  check('at 150% the turned book\'s name and its line are whole', caption.length === 2 && caption.every((one) => one.line >= one.letters * 1.3 && one.box >= Math.floor(one.line)), JSON.stringify(caption))
  await c.h.keyboard.press('Escape'); await c.v('settings:set', { interfaceSize: 100 }); await c.h.waitForTimeout(400)
  await c.h.evaluate(() => window.api.captures.create({ body: 'Scratch thought' }))
  await c.h.waitForTimeout(1500)
  check('a backup of the book, in its own place', existsSync(join(root, 'backups', 'books', book, 'database', `haligtree-${day()}.db`)))
  await c.close()
}
await wait(1200)

// --- 3. Restarted mid-way, with no word of which book: the last one ----------------------
{
  const c = await launch('')
  check('a plain restart reopens the book last open', (await shelf(c)).current === book)
  check('with what was caught there', (await labels(c)).includes('Scratch thought'))
  await stub(c)
  // Back to My book from the menu under the book's name, the way a person does it: one press, no box.
  await c.v('onboarding:set', { welcomed: new Date().toISOString(), newsSeen: true, welcoming: false, pageHints: false })
  await c.h.reload(); await c.h.waitForTimeout(1500)
  await stub(c)
  // A focus session still running as the other book is opened: nothing is asked, it ends here with its minutes kept.
  await c.v('focus:start', 25 * 60_000, 'Read the Odyssey, book 9')
  await c.h.click('[data-foot-book]')
  await c.h.waitForSelector('[data-slot="dropdown-menu-content"] [data-book="default"]', { timeout: 4000 })
  check('the menu under the book’s name lists every book, and no Sandbox among them', (await c.h.$$('[data-slot="dropdown-menu-content"] [data-book]')).length === 2 && !(await c.h.$('[data-slot="dropdown-menu-content"] [data-book="sandbox"]')))
  await c.h.click('[data-slot="dropdown-menu-content"] [data-book="default"]')
  const args = await relaunched(c)
  check('back to My book', argsOf(args) === '--book=default', JSON.stringify(args))
  await c.close()
}
await wait(1200)
const after = print()
check('My book\'s database was not changed by any switch or book run', before.hash === after.hash && before.mtime === after.mtime && before.journal === after.journal, JSON.stringify({ before, after }))

// --- 4. My book, intact; then rename, a second book, the sandbox and back ---------------
let second
{
  // Today's copy of the book taken away: My book's run makes it again, though the book is not open.
  rmSync(join(root, 'backups', 'books', book, 'database', `haligtree-${day()}.db`), { force: true })
  const c = await launch('')
  const now = await shelf(c)
  check('My book again', now.current === 'default')
  let said = ''
  for (let i = 0; i < 60 && !said; i++, await c.h.waitForTimeout(100)) {
    const corner = c.electron.windows().find((one) => /view=nudge$/.test(one.url()))
    said = (await corner?.locator('[data-nudge="left"]').innerText({ timeout: 500 }).catch(() => '')) ?? ''
  }
  const left = new DatabaseSync(join(root, 'books', book, 'haligtree.db'), { readOnly: true })
  const kept = left.prepare("select goal, ended_at as ended from sessions where goal = 'Read the Odyssey, book 9'").all()
  left.close()
  check('the session running in the book just left ended there, and this book says so once', /Your session ended/.test(said) && /Less than a minute is kept in “Scratch”/.test(said) && kept.length === 1 && !!kept[0].ended && !(await c.v('focus:now')) && !(await c.v('books:ended-note')), JSON.stringify({ said, kept }))
  const list = await labels(c)
  check('everything in My book is still there, nothing from the book', list.includes('My real thought: renew the passport') && list.includes('Wall map of Rome') && list.length === 3 && !list.includes('Scratch thought'), JSON.stringify(list))
  const draft = await c.page.evaluate(() => localStorage.getItem('capture-draft') ?? '')
  check('the box\'s draft was kept over the switch', draft.includes('Unsent draft words'), draft.slice(0, 80))
  await c.h.waitForTimeout(1500)
  check('every book is backed up, even one not open', existsSync(join(root, 'backups', 'books', book, 'database', `haligtree-${day()}.db`)) && existsSync(join(root, 'backups', 'database', `haligtree-${day()}.db`)))
  check('Rename works', await c.v('books:rename', book, 'Notion test') && (await shelf(c)).books.some((one) => one.id === book && one.name === 'Notion test'))
  check('My book can be renamed too', await c.v('books:rename', 'default', 'Main notes') && (await shelf(c)).name === 'Main notes')
  await c.v('books:rename', 'default', 'My book')
  second = await c.v('books:create', 'Apple Notes test')
  // This person's own theme, worn in their book before they look round the sandbox (work list 103).
  await c.h.evaluate(() => localStorage.setItem('theme', 'gruvbox'))
  await stub(c)
  await c.h.evaluate(() => window.dispatchEvent(new CustomEvent('haligtree:book-switch', { detail: 'sandbox' })))
  const args = await relaunched(c)
  check('into the sandbox, by the word the menu bar sends', argsOf(args) === '--sandbox', JSON.stringify(args))
  await c.close()
}
await wait(1200)
{
  const c = await launch('--sandbox')
  check('in the sandbox', (await shelf(c)).current === 'sandbox')
  // A theme picked while looking round the sandbox: the sandbox's own, never brought home (the owner, 9 Dec: "when i go
  // back to my notes from sandbox, sandbox's theme is maintained").
  await c.h.evaluate(() => localStorage.setItem('theme', 'dracula'))
  await stub(c)
  // From the sandbox straight to the second book: its own way out, to that book.
  await c.h.evaluate((one) => window.dispatchEvent(new CustomEvent('haligtree:book-switch', { detail: one })), second)
  const args = await relaunched(c)
  check('leaving the sandbox goes back with no book named', argsOf(args) === '', JSON.stringify(args))
  await c.close()
}
await wait(1200)
{
  const c = await launch('')
  check('and opens the book chosen in the sandbox', (await shelf(c)).current === second)
  let worn = null
  for (let i = 0; i < 20 && worn !== 'gruvbox'; i++) (await c.h.waitForTimeout(150), (worn = await c.h.evaluate(() => localStorage.getItem('theme'))))
  check('wearing the theme brought in, not the one picked in the sandbox', worn === 'gruvbox', String(worn))
  check('which is empty', (await labels(c)).length === 0)
  const kept = await c.v('books:delete', book)
  check('Delete keeps a whole copy first', !!kept && existsSync(join(kept, 'haligtree.db')) && existsSync(join(kept, 'assets')), kept)
  check('then the book is gone', !existsSync(join(root, 'books', book)) && !(await shelf(c)).books.some((one) => one.id === book))
  await stub(c)
  await c.h.evaluate(() => window.dispatchEvent(new CustomEvent('haligtree:book-switch', { detail: 'default' })))
  check('and back to My book', argsOf(await relaunched(c)) === '--book=default')
  await c.close()
}
await wait(1200)
const end = print()
check('My book\'s database still only changed by its own runs', end.hash !== 'none')
check('no book left inside My book\'s folder but the books folder', readdirSync(root).every((name) => !name.startsWith('b-')))

// --- 5. Copy to book… and Import into… through their own pickers ---------------------------
const shots = process.env.QA_SHOTS
if (shots) mkdirSync(shots, { recursive: true })
const row = (c, title) => c.h.locator('button[data-row]', { hasText: title }).first()
const picker = (c) => c.h.locator('[role="dialog"][aria-label$="which book…"]')
const toasted = (c, words) => c.h.waitForFunction((w) => document.body.innerText.includes(w), words, { timeout: 6000 }).then(() => true).catch(() => false)
let throwaway
{
  const c = await launch('')
  check('My book, for the pickers', (await shelf(c)).current === 'default')
  // The welcome left as a person leaves it (“Skip the welcome”, then “Open my book”), so it is not over the list: marked
  // welcomed behind the app's back it stayed up until a reload, which only the old look switch gave (13 Dec: no reload).
  const skipIntro = c.h.locator('[data-skip-intro]')
  if (await skipIntro.isVisible().catch(() => false)) { await skipIntro.click(); await c.h.waitForTimeout(1200) }
  // Left already in the first part, on this same book, so it may not come again: left only if it is up.
  const welcome = c.h.getByRole('button', { name: /^Skip the welcome/ })
  if (await welcome.waitFor({ state: 'visible', timeout: 5000 }).then(() => true, () => false)) {
    await welcome.click(); await c.h.waitForTimeout(1200)
    await c.h.getByRole('button', { name: /^Open my book/ }).click()
  }
  await c.h.waitForSelector('.mf-welcome', { state: 'detached', timeout: 15000 })
  const tourSkip = c.h.getByRole('button', { name: /^Skip/ }).first()
  if (await tourSkip.isVisible().catch(() => false)) { await tourSkip.click(); await c.h.waitForTimeout(800) }
  // A row's own menu moves a note (“Move to book ▸”, no box); copying asks the box, from the selection bar's “More…”.
  // The bar keeps its most used buttons in the line and puts “Copy to book…” under its own “More…”;
  // in a narrow window the whole bar may fold into ⋯ first (the count stays out).
  const copyFromBar = async (titles, seen) => {
    // Nothing picked from before: a ⌘-click on a picked row would put it back.
    await c.h.keyboard.press('Escape')
    await c.h.waitForTimeout(300)
    for (const title of titles) await row(c, title).click({ modifiers: ['Meta'] })
    if (seen) await seen()
    const more = c.h.locator('button', { hasText: /^More…$/ })
    if (!(await more.first().isVisible().catch(() => false))) await c.h.locator('header button[aria-label="More"]').first().click()
    await more.first().click()
    await c.h.locator('[role="menuitem"]', { hasText: 'Copy to book…' }).click()
  }
  // The picker in both looks, opened from the bar each time, with one note picked.
  for (const look of ['light', 'dark']) {
    await c.theme(look)
    // Each look on a fresh Inbox, nothing picked: away to Home and back, as a person would.
    await c.h.keyboard.press('Escape')
    await c.go('home')
    await c.go('inbox')
    await copyFromBar(['Wall map of Rome'])
    await picker(c).waitFor({ timeout: 4000 })
    // Once the bar's menu has finished going.
    await c.h.waitForTimeout(400)
    const menuGone = !(await c.h.locator('[role="menu"]').count())
    check(`the bar's menu is gone under the picker (${look})`, menuGone)
    if (shots) await c.h.screenshot({ path: join(shots, `copy-picker-${look}.png`) })
    if (look === 'light') await c.h.keyboard.press('Escape')
  }
  const offered = await picker(c).locator('[data-book]').evaluateAll((all) => all.map((one) => one.getAttribute('data-book')))
  check('Copy to book offers the other books, not this one', offered.includes(second) && !offered.includes('default'), JSON.stringify(offered))
  await picker(c).locator(`[data-book="${second}"]`).click()
  check('one copied from the bar', await toasted(c, 'Copied one into Apple Notes test'))
  await c.h.waitForTimeout(600)
  await c.go('inbox')
  // Three picked with ⌘-click, then the bar's Copy to book….
  await copyFromBar(['Wall map of Rome', 'My real thought', 'See the passport'], async () => {
    check('three selected', await c.h.waitForFunction(() => /3\s*selected/.test(document.body.innerText), null, { timeout: 4000 }).then(() => true).catch(() => false))
  })
  await picker(c).locator(`[data-book="${second}"]`).click()
  check('three copied from the multi-selection', await toasted(c, 'Copied 3 into Apple Notes test'))
  // Then to Settings › Your book, as a person checks it went: the book's row says what waits to come in, never
  // "Nothing in it yet" under the notice that copied into it (R1, 13 Dec).
  await c.go('settings')
  const rowSays = await c.h.waitForFunction((id) => {
    const text = document.querySelector(`[data-book-row="${id}"]`)?.textContent ?? ''
    return /waiting to come in/.test(text) && text
  }, second, { timeout: 5000 }).then((got) => got.jsonValue()).catch(async () => c.h.evaluate((id) => document.querySelector(`[data-book-row="${id}"]`)?.textContent ?? 'no row', second))
  check('the book copied into says what waits to come in, not "Nothing in it yet"', /waiting to come in/.test(rowSays) && !/Nothing in it yet/.test(rowSays), rowSays)
  // The open book leads with its mark, never a drawn little cover (the owner, 16 Dec: "wtf is this garbage").
  check('the open book in Settings leads with its mark, no little drawn cover', await c.h.evaluate(() => !!document.querySelector('[data-book-lead] svg') && !document.querySelector('[data-book-thumb]')))
  // Import into a throwaway book, named in the picker: made, switched to, and the import asked for there.
  await c.go('settings')
  await c.h.locator('button', { hasText: 'Import and backups' }).first().click()
  await stub(c)
  await c.h.locator('button', { hasText: 'Into another book…' }).click()
  await picker(c).waitFor({ timeout: 4000 })
  await c.h.waitForTimeout(300)
  if (shots) await c.h.screenshot({ path: join(shots, 'import-picker-dark.png') })
  await picker(c).locator('input').fill('Throwaway')
  await picker(c).locator('[role="option"]', { hasText: 'Into a new book' }).click()
  const args = await relaunched(c)
  throwaway = (await shelf(c)).books.find((one) => one.name === 'Throwaway')?.id
  check('Import into a new book makes it and switches there', !!throwaway && argsOf(args) === `--book=${throwaway}`, JSON.stringify(args))
  check('with the import waiting for it', existsSync(join(root, 'books', throwaway, 'next.json')))
  await c.close()
}
await wait(1200)
{
  const folder = mkdtempSync(join(tmpdir(), 'haligtree-books-md-'))
  writeFileSync(join(folder, 'Lecture one.md'), '# Lecture one\n\nNotes from the first lecture.\n')
  writeFileSync(join(folder, 'Reading list.md'), 'Books to read this term.\n')
  process.env.HALIGTREE_QA_PICK = folder
  const c = await launch(`--book=${throwaway}`)
  delete process.env.HALIGTREE_QA_PICK
  let list = []
  for (let i = 0; i < 40 && list.length < 2; i++) (await c.h.waitForTimeout(250), (list = await labels(c)))
  check('the import ran in the throwaway book', list.length === 2 && list.some((one) => one.includes('Lecture one')), JSON.stringify(list))
  check('and only once', !existsSync(join(root, 'books', throwaway, 'next.json')))
  await c.close()
  rmSync(folder, { recursive: true, force: true })
}
await wait(1200)
{
  const c = await launch(`--book=${second}`)
  await c.h.waitForTimeout(800)
  const list = await labels(c)
  check('the four copies arrived in their book', list.length === 4 && list.filter((one) => one === 'Wall map of Rome').length === 2, JSON.stringify(list))
  check('and nothing from the import there', !list.some((one) => one.includes('Lecture one')))
  await c.close()
}
await wait(1200)
{
  const c = await launch('--book=default')
  check('My book unchanged by the copies out of it', (await labels(c)).length === 3)
  await c.close()
}

const failed = results.filter((one) => !one.ok)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
