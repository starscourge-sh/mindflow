// Settings › Books as an everyday user keeps their books (settings-view.tsx BookRows): one list, a compact row a book,
// "Open" on every book but the open one, and a "…" (and the row's right-click) holding Rename, Colour and Delete; Delete
// asks in the book's own row and goes only when held. Real pointer and keys, on a copy of a data folder with several
// books (the user's, QA_DATA): Caelid is renamed, recoloured (and put back with Undo) and deleted.
//   QA_DATA=<a copy of book-master> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/settings-books.mjs
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'

const { check, done } = checks()
// The sandbox hides every book's "…" by design (settings-view.tsx BookRows: none of its names or colours are yours):
// this runs on a copy of book-master, three books with Caelid (the gate's "settings-books+book").
if (/--sandbox/.test(process.env.QA_ARGS ?? '')) {
  console.log('SKIP  needs a copy of book-master, not the sandbox: qa/run-one.sh out-x settings-books+book')
  process.exit(0)
}
// The book-master copy holds no notes file for My book: one is made, with a marker row, so deleting My book has notes to keep.
{
  const { existsSync: there } = await import('node:fs')
  const { DatabaseSync } = await import('node:sqlite')
  const mine = `${process.env.QA_DATA}/haligtree.db`
  if (!there(mine)) { const db = new DatabaseSync(mine); db.exec("create table marker (words text); insert into marker values ('my book was here')"); db.close() }
}
const s = await sandbox({ width: 1300, height: 900, seeded: false })
const { h, close, errors, v } = s
const wait = (ms) => h.waitForTimeout(ms)
const notice = () => h.evaluate(() => [...document.querySelectorAll('[role="status"]')].map((one) => one.textContent).join(' | '))
try {
  const books = (await v('books:list')).books
  const open = books.find((one) => one.current)
  const other = books.find((one) => !one.current && one.id !== 'default')
  await s.go('settings'); await h.click('[data-section="Your book"]'); await wait(800)
  const rows = await h.evaluate(() => [...document.querySelectorAll('[data-group="Books"] [data-book-row]')].map((one) => ({ id: one.getAttribute('data-book-row'), h: one.getBoundingClientRect().height, open: !!one.querySelector('[data-book-open]'), more: !!one.querySelector('[data-book-more]'), fact: one.querySelector('[data-book-fact]')?.textContent, swatches: one.querySelectorAll('[data-swatch], [data-hue]').length })))
  // The open book above the list, out of its panel, as the 3D book; the panel the others, in the shelf's order.
  const lead = await h.evaluate(() => { const el = document.querySelector('[data-group="Books"] [data-book-lead]'); return el ? { id: el.getAttribute('data-book-row'), inPanel: !!el.closest('.mf-island'), book: !!el.querySelector('[data-book-thumb] [data-shelf-card]'), full: !!el.querySelector('.mf-book-case'), tall: Math.round(el.getBoundingClientRect().height), above: el.getBoundingClientRect().bottom <= (document.querySelector('[data-group="Books"] .mf-island')?.getBoundingClientRect().top ?? -1) } : null })
  check('the open book stands above the list, outside its panel, as a small cover of its card with its name (never a second full book)', lead?.id === open.id && !lead.inPanel && lead.above && lead.book && !lead.full, JSON.stringify(lead))
  check('...compact: the lead 80px tall or less', lead?.tall <= 80, JSON.stringify(lead))
  if (process.env.QA_SHOTS) for (const t of ['light', 'dark']) { await s.look(t); await wait(400); await h.screenshot({ path: `${process.env.QA_SHOTS}/settings-books-${t}.png` }) } if (process.env.QA_SHOTS) await s.look('light')
  check('one row a book, in the shelf’s order: the open one above, the panel the others', rows.map((one) => one.id).join() === [open.id, ...books.filter((one) => !one.current).map((one) => one.id)].join(), JSON.stringify(rows))
  check('each listed row compact: under 56px, no swatches or buttons beyond Open and …', rows.filter((one) => one.id !== open.id).every((one) => one.h < 56 && one.swatches === 0 && one.more), JSON.stringify(rows))
  check('Open on every book but the open one, whose fact says so', rows.every((one) => one.open === (one.id !== open.id)) && /^Open now/.test(rows.find((one) => one.id === open.id)?.fact), JSON.stringify(rows))
  check('New book once, at the foot', (await h.locator('[data-group="Books"] [data-book-new]').count()) === 1)
  const more = h.locator(`[data-book-more="${other.id}"]`)
  const menuLines = async () => (await h.locator('[data-slot="context-menu-content"] [data-slot="context-menu-item"], [data-slot="context-menu-content"] [data-slot="context-menu-sub-trigger"]').allTextContents()).map((one) => one.trim())
  // The open book's menu has no Delete; another book's has all three.
  await h.locator(`[data-book-more="${open.id}"]`).click(); await wait(400)
  check('the open book’s … : its colours inline, Rename, and Delete… (any book but your last can go)', ((l) => l.includes('Rename…') && l.includes('Delete…'))((await menuLines()).filter(Boolean)), (await menuLines()).join())
  await h.keyboard.press('Escape'); await wait(300)
  await h.locator(`[data-book-row="${other.id}"]`).click({ button: 'right' }); await wait(400)
  check('another book’s right-click: its colours inline, Rename, Delete', ((l) => l.includes('Rename…') && l.includes('Delete…'))((await menuLines()).filter(Boolean)), (await menuLines()).join())
  await h.keyboard.press('Escape'); await wait(300)
  // Colour, from the …: said with Undo, the row's mark wears it, Undo puts it back.
  const was = await h.locator(`[data-book-row="${other.id}"] [data-book-mark]`).getAttribute('data-book-mark')
  await more.click(); await wait(300)
  // The colours are in the menu itself now (no "Colour ▸" submenu).
  const pick = h.locator('[role="menu"] [role="menuitemradio"][aria-checked="false"]').nth(1)
  const picked = await pick.getAttribute('aria-label')
  await pick.click(); await wait(600)
  const now = await h.locator(`[data-book-row="${other.id}"] [data-book-mark]`).getAttribute('data-book-mark')
  check('a colour picked in the … is worn by the book’s mark at once, and said', now !== was && /is .* now|theme’s own colour now/.test(await notice()), `${was} → ${now} (${picked}); ${await notice()}`)
  // The menu stays open after a pick now: closed first, as a person would before reaching the notice.
  await h.keyboard.press('Escape'); await wait(300)
  await h.locator('[role="status"] button', { hasText: 'Undo' }).first().click(); await wait(600)
  check('Undo puts its colour back', (await h.locator(`[data-book-row="${other.id}"] [data-book-mark]`).getAttribute('data-book-mark')) === was)
  // Rename from the …: the name field takes the keys as the menu shuts.
  await more.click(); await wait(300)
  await h.locator('[data-slot="context-menu-item"]', { hasText: 'Rename…' }).click(); await wait(500)
  check('Rename… puts the name, ready to type, in the book’s row', (await h.evaluate(() => document.activeElement?.getAttribute('aria-label'))) === 'Book name')
  await h.keyboard.type('Caelid renamed'); await h.keyboard.press('Enter'); await wait(700)
  check('Enter keeps the new name', (await v('books:list')).books.find((one) => one.id === other.id)?.name === 'Caelid renamed')
  // Delete: asked in its row, Esc keeps it, a hold deletes it.
  await more.click(); await wait(300)
  await h.locator('[data-slot="context-menu-item"]', { hasText: 'Delete…' }).click(); await wait(500)
  const ask = await h.locator(`[data-book-row="${other.id}"] [data-book-ask]`).textContent().catch(() => '')
  check('Delete… asks in the book’s own row, its warning there, the hold button taking the keys', /everything in it/.test(ask) && (await h.evaluate(() => document.activeElement?.textContent)) === 'Hold to delete', ask)
  await h.keyboard.press('Escape'); await wait(300)
  check('Esc keeps it', (await h.locator('[data-book-ask]').count()) === 0 && (await v('books:list')).books.some((one) => one.id === other.id))
  await more.click(); await wait(300)
  await h.locator('[data-slot="context-menu-item"]', { hasText: 'Delete…' }).click(); await wait(500)
  const hold = await h.locator('[data-book-ask] button', { hasText: 'Hold to delete' }).boundingBox()
  await h.mouse.move(hold.x + hold.width / 2, hold.y + hold.height / 2); await h.mouse.down(); await wait(1500); await h.mouse.up()
  let gone = false
  for (let i = 0; i < 40 && !gone; i++) (await wait(150), (gone = !(await v('books:list')).books.some((one) => one.id === other.id)))
  check('held, it is deleted, its row gone, and said', gone && (await h.locator(`[data-book-row="${other.id}"]`).count()) === 0 && /deleted/.test(await notice()), await notice())
  // My book, not open: deleted like any other (the user, 22 Nov: "what if we just say you can't delete your last book").
  // Only its own files leave the app's folder; the list of books, the other books and the sandbox stay; its copy holds its notes.
  const { existsSync, readdirSync } = await import('node:fs')
  const { join } = await import('node:path')
  const root = process.env.QA_DATA
  if ((await v('books:list')).books.some((one) => one.id === 'default' && !one.current)) {
    await h.locator('[data-book-more="default"]').click(); await wait(300)
    await h.locator('[data-slot="context-menu-item"]', { hasText: 'Delete…' }).click(); await wait(500)
    const holdMine = await h.locator('[data-book-ask] button', { hasText: 'Hold to delete' }).boundingBox()
    await h.mouse.move(holdMine.x + holdMine.width / 2, holdMine.y + holdMine.height / 2); await h.mouse.down(); await wait(1500); await h.mouse.up()
    let mineGone = false
    for (let i = 0; i < 60 && !mineGone; i++) (await wait(200), (mineGone = !(await v('books:list')).books.some((one) => one.id === 'default')))
    const deleted = existsSync(join(root, 'backups', 'deleted books')) ? readdirSync(join(root, 'backups', 'deleted books')) : []
    const keptMine = deleted.find((one) => one.endsWith(' default'))
    const { DatabaseSync } = await import('node:sqlite')
    const keptFile = keptMine && join(root, 'backups', 'deleted books', keptMine, 'haligtree.db')
    const keptWords = keptFile && existsSync(keptFile) ? (() => { const db = new DatabaseSync(keptFile, { readOnly: true }); try { return db.prepare('select words from marker').get()?.words ?? null } catch { return 'no marker table' } finally { db.close() } })() : null
    const facts = { mineGone, keptMine, keptWords, keptDb: keptWords === 'my book was here', rootDb: existsSync(join(root, 'haligtree.db')), rootAssets: existsSync(join(root, 'assets')), shelf: existsSync(join(root, 'books.json')), others: existsSync(join(root, 'books')), notice: await notice() }
    check('My book, held, is deleted: off the list, its notes and pictures gone from the app’s folder, its whole copy kept', facts.mineGone && facts.keptDb && !facts.rootDb && !facts.rootAssets && /deleted/.test(facts.notice), JSON.stringify(facts))
    check('...and nothing it shares with the app or the other books went with it', facts.shelf && facts.others && (await v('books:list')).books.length >= 1, JSON.stringify(facts))
  } else console.log('NOTE  My book was open or missing in this copy: its delete not driven')
  // The open book: asked under it, saying which book opens first; held, this run leaves for that one (the restart is the
  // probe's to catch), and the next run deletes it.
  const left = (await v('books:list')).books
  if (left.length >= 2) {
    const here = left.find((one) => one.current)
    await h.locator(`[data-book-more="${here.id}"]`).click(); await wait(300)
    await h.locator('[data-slot="context-menu-item"]', { hasText: 'Delete…' }).click(); await wait(500)
    const askOpen = await h.locator('[data-book-ask]').textContent().catch(() => '')
    check('the open book’s Delete… asks under it and names the book that opens first', /You are in it now/.test(askOpen) && askOpen.includes(left.find((one) => !one.current).name), askOpen)
    await h.keyboard.press('Escape'); await wait(300)
  }
  check('no page error', errors.length === 0, errors.join(' | '))
} finally {
  await close()
}
done()
