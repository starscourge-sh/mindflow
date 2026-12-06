// "Open over the page" (components/haligtree/over-page.tsx), as Arc's and Dia's peek, walked by three people:
//   1. a power user on keys and modifiers: ⇧⌥-clicks a page in Writing's list, types a word in the panel, follows a
//      link inside it, comes Back, and presses Esc; the word is saved, and the list under it never moved or opened it;
//   2. a first-timer: finds it on the row's right click (“Open in…”, “Open over the page”), then follows a web link
//      in the page with ⇧⌥ and moves that to the side with the bar's “Open to the side”;
//   3. an everyday user: ⇧⌥-clicks a task mentioned in a note and moves it to a tab with “Open in a new tab”.
// Frames: QA_SHOTS=/abs/dir writes the panel open in light and dark, and 50 ms frames of it growing and going.
//   QA_ARGS=--sandbox QA_DATA=<copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/peek-panel.mjs
import { mkdirSync } from 'node:fs'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const c = await sandbox({ width: 1320, height: 820 })
const { h, v, errors } = c
const shots = process.env.QA_SHOTS
if (shots) mkdirSync(shots, { recursive: true })
const wait = (ms) => h.waitForTimeout(ms)
const PANEL = '[data-over-page]'
const open = () => h.locator(PANEL).count()
const inPanel = () => h.evaluate((p) => document.querySelector(`${p} [data-open]`)?.getAttribute('data-open') ?? null, PANEL)
// What the page under the panel has open: the panel is never inside a pane.
const inPage = () => h.evaluate(() => [...document.querySelectorAll('[data-pane] [data-open]')].map((one) => one.getAttribute('data-open')).filter((one) => one && one !== ''))
// 50 ms frames through a change, capped, for reading by eye.
const frames = async (name, n = 8) => { if (shots) for (let i = 0; i < n; i++) { await h.screenshot({ path: `${shots}/peek-${name}-${String(i).padStart(2, '0')}.png` }); await wait(50) } }
const para = (...content) => ({ type: 'paragraph', content })
const text = (words, marks) => ({ type: 'text', text: words, ...(marks ? { marks } : {}) })

try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  const page = async (title, ...content) => {
    const id = await v('article:new')
    await v('item:save', id, { title, body: { type: 'doc', content } })
    return id
  }
  const task = (await v('task:add', 'Write to Margaret about the ice')).id
  const second = await page('Arctic letters', para(text('The ship is held fast in the ice. '), text('Read more', [{ type: 'link', attrs: { href: 'https://en.wikipedia.org/wiki/Frankenstein' } }]), text('. ')))
  const first = await page('Night thoughts',
    para(text('Walton writes home. See '), { type: 'noteLink', attrs: { id: `article:${second}`, label: 'Arctic letters' } }, text(' ')),
    para(text('Still to do: '), { type: 'noteLink', attrs: { id: `task:${task}`, label: 'Write to Margaret about the ice' } }, text(' ')))

  // 1. The power user: ⇧⌥-click the row, write, follow, Back, Esc.
  await c.go('articles'); await wait(900)
  const row = h.locator(`[data-pane] [data-row][data-id="${first}"]`).first()
  await row.scrollIntoViewIfNeeded()
  const before = await row.boundingBox()
  await row.click({ modifiers: ['Shift', 'Alt'] })
  await frames('grow')
  await wait(900)
  check('⇧⌥-click on a row opens it over the page, the page under it not opening it', (await open()) === 1 && (await inPanel()) === first && !(await inPage()).includes(first), JSON.stringify({ panel: await inPanel(), page: await inPage() }))
  const look = await h.evaluate((p) => {
    const box = document.querySelector(p).getBoundingClientRect()
    const main = document.querySelector('[role="main"]').getBoundingClientRect()
    const style = getComputedStyle(document.querySelector(p))
    return { inset: [box.left - main.left, main.right - box.right, box.top - main.top, main.bottom - box.bottom].map(Math.round), share: Math.round((box.width * box.height) / (main.width * main.height) * 100), blur: style.backdropFilter, radius: style.borderTopLeftRadius }
  }, PANEL)
  check('it is large and inset, the page showing round it, never blurred behind', look.share >= 60 && look.inset.every((one) => one >= 6) && (!look.blur || look.blur === 'none'), JSON.stringify(look))
  if (shots) await c.both(`${shots}/peek-open`)
  // The page's words, not its title (a one-line editor of its own) nor the thought box under it.
  const editor = `${PANEL} .ProseMirror[contenteditable="true"]:not(.is-line):not(.is-plain)`
  // A click in its first line and End, as a person puts the caret there.
  await h.locator(editor).getByText('Walton writes home', { exact: false }).first().click({ position: { x: 6, y: 8 } }); await h.keyboard.press('End'); await wait(200)
  await h.keyboard.type(' lanternfish', { delay: 20 }); await wait(1400)
  await h.locator(`${editor} .tiptap-note-link`, { hasText: 'Arctic letters' }).first().click(); await wait(1300)
  check('a link followed inside stays inside, the page under it as it was', (await inPanel()) === second && !(await inPage()).includes(second), JSON.stringify({ panel: await inPanel(), page: await inPage() }))
  await h.click(`${PANEL} [data-over-back]`); await wait(1100)
  check('Back in its bar returns to the page it came from', (await inPanel()) === first, await inPanel())
  await h.keyboard.press('Escape')
  await frames('close', 6)
  await wait(500)
  check('Esc puts it away', (await open()) === 0)
  const kept = JSON.stringify((await v('item', first))?.body ?? '')
  check('the word typed in it is saved', kept.includes('lanternfish'), kept.slice(0, 200))
  const after = await row.boundingBox()
  check('the list under it is where it was, nothing opened in it', Math.abs((after?.y ?? 0) - (before?.y ?? -99)) <= 2 && !(await inPage()).includes(first), JSON.stringify({ before: before?.y, after: after?.y, page: await inPage() }))

  // 2. The first-timer: the row's right click, a click outside, then a web link moved to the side.
  await row.click({ button: 'right' }); await wait(400)
  await h.locator('[role="menuitem"]', { hasText: 'Open in…' }).first().hover(); await wait(500)
  await h.locator('[role="menuitem"]', { hasText: 'Open over the page' }).first().click(); await wait(1100)
  check('“Open in…” on a row holds “Open over the page”, and it opens there', (await inPanel()) === first)
  await h.mouse.click(20, 400); await wait(700)
  check('a click on the page outside it puts it away', (await open()) === 0)
  await c.send('article', second); await wait(1300)
  await h.locator('[data-pane] .ProseMirror a[href*="wikipedia"]').first().click({ modifiers: ['Shift', 'Alt'] }); await wait(1200)
  check('⇧⌥-click on a web link in a note opens the reader over the page', (await open()) === 1 && (await h.locator(`${PANEL} [data-over-title]`).innerText()).includes('en.wikipedia.org'), await h.locator(`${PANEL} [data-over-title]`).innerText().catch(() => ''))
  const panes = await h.locator('[data-pane]').count()
  await h.click(`${PANEL} [data-over-aside]`); await wait(1400)
  check('“Open to the side” moves it to a pane of its own beside the page, and the panel goes', (await open()) === 0 && (await h.locator('[data-pane]').count()) === panes + 1 && (await h.locator('[data-pane-front] [data-page="web"]').count()) === 1, JSON.stringify({ panes: await h.locator('[data-pane]').count() }))

  // 3. The everyday user: a task from its mention, into a tab.
  await c.send('article', first); await wait(1300)
  const tabs = await h.locator('[data-tab]').count()
  await h.locator(`[data-pane] .ProseMirror a[data-note="task:${task}"]`).first().click({ modifiers: ['Shift', 'Alt'] }); await wait(1200)
  check('⇧⌥-click on a task mentioned in a note opens the task over the page', (await inPanel()) === task, await inPanel())
  await h.click(`${PANEL} [data-over-tab]`); await wait(1400)
  check('“Open in a new tab” moves it to a new tab, open on the task, and the panel goes', (await open()) === 0 && (await h.locator('[data-tab]').count()) === tabs + 1 && (await inPage()).includes(task), JSON.stringify({ tabs: await h.locator('[data-tab]').count(), page: await inPage() }))

  // The owner, 6 Dec ("'shift+opt+click'...?", a screenshot of Home with "4 selected"): ⇧⌥-click on a card in Home's
  // "What you opened lately" picked it, as ⇧-click picks, instead of opening it over the page.
  await h.keyboard.press('Escape'); await wait(400)
  await c.go('home'); await wait(1200)
  const tile = h.locator('[data-page="home"] button[data-drag-open^="article:"]').first()
  const tileId = (await tile.getAttribute('data-drag-open'))?.split(':')[1]
  await tile.click({ modifiers: ['Shift', 'Alt'] }); await wait(1200)
  const pickedNow = await h.locator('[data-picked]').count()
  check('⇧⌥-click on a card on Home opens it over the page, and picks nothing', (await inPanel()) === tileId && pickedNow === 0, JSON.stringify({ inPanel: await inPanel(), tileId, pickedNow }))
  // ⌘W (File › Close, as the menu sends it) puts the panel away, and only the panel: the tab under it stays (the owner, 6 Dec).
  const tabsBefore = await h.locator('[data-tab]').count()
  // The × and ⌘W ask once first, as Arc's does: a red “Confirm”, then the second press closes.
  await h.click(`${PANEL} [data-over-close]`); await wait(300)
  const asked = (await open()) === 1 && (await h.locator(`${PANEL} [data-over-close][data-asking]`).count()) === 1
  if (shots) {
    await h.locator(PANEL).screenshot({ path: `${shots}/peek-confirm.png` })
    // The same corner on the plain dark theme: the classes and the light mark put back after.
    const was = await h.evaluate(() => { const root = document.documentElement; const keep = [root.className, root.hasAttribute('data-light')]; root.className = 'dark'; root.removeAttribute('data-light'); return keep })
    await wait(300)
    await h.locator(PANEL).screenshot({ path: `${shots}/peek-confirm-other.png` })
    await h.evaluate(([name, light]) => { document.documentElement.className = name; if (light) document.documentElement.setAttribute('data-light', '') }, was)
  }
  await h.click(`${PANEL} [data-over-close]`); await wait(500)
  check('The × turns red and asks “Confirm” first; the second press closes the panel', asked && (await open()) === 0, JSON.stringify({ asked, open: await open() }))
  const tabsAfterX = await h.locator('[data-tab]').count()
  await tile.click({ modifiers: ['Shift', 'Alt'] }); await wait(1200)
  const reopened = await open()
  const menuClose = () => c.electron.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((one) => !one.isDestroyed() && /home\.html/.test(one.webContents.getURL()))?.webContents.send('menu:close'))
  await menuClose(); await wait(300)
  const askedW = (await open()) === 1 && (await h.locator(`${PANEL} [data-over-close][data-asking]`).count()) === 1
  await menuClose(); await wait(500)
  check('⌘W asks first, then closes the panel and leaves the tab under it open', askedW && (await open()) === 0 && (await h.locator('[data-tab]').count()) === tabsBefore, JSON.stringify({ askedW, reopened, tabsAfterX, open: await open(), tabsBefore, tabs: await h.locator('[data-tab]').count() }))

  // The owner, 6 Dec ("why do i have to keep complaininng about the inability to open little hali on the home page"):
  // a force click on a Home card opened nothing. The press goes down, main says it was a force click (as the Mac's
  // pressure events make it say), the button comes up: the card opens over the page, and Home stays under it.
  const box = await tile.boundingBox()
  await h.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await h.mouse.down()
  await c.electron.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((one) => !one.isDestroyed() && /home\.html/.test(one.webContents.getURL()))?.webContents.send('force:click'))
  // Held past 700 ms, as a person's hard press is: no menu comes up (a press the page read as a finger on a touch
  // screen opened the card's menu after 700 ms, which then made the next click close the panel).
  await wait(1000)
  const menus = await h.locator('[role="menu"]').count()
  await h.mouse.up(); await wait(1200)
  const homeStill = await h.locator('[data-page="home"]').count()
  check('A force click on a Home card opens it over the page, and Home stays under it', (await inPanel()) === tileId && homeStill > 0, JSON.stringify({ inPanel: await inPanel(), tileId, homeStill }))
  check('A held force click opens no menu over the panel', menus === 0, JSON.stringify({ menus }))
  // And a click inside the panel then leaves it open.
  await h.locator(`${PANEL} .ProseMirror`).first().click().catch(() => {}); await wait(500)
  check('A click inside the panel after a force click leaves it open', (await open()) === 1, JSON.stringify({ open: await open() }))
  // The owner, 6 Dec ("should keep being able to open a book a specific seeked pages"): a force click on a book's cover
  // in Continue reading opens it at the very page ⇧⌥-click does (the cover's own page, as it shows under the pointer).
  // A book of 5 pages, read to page 3, so Continue reading shows it.
  const pages = 5
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', `<< /Type /Pages /Kids [${Array.from({ length: pages }, (_, i) => `${3 + i * 2} 0 R`).join(' ')}] /Count ${pages} >>`]
  for (let i = 0; i < pages; i++) {
    const stream = `BT /F1 40 Tf 60 300 Td (Page ${i + 1}) Tj ET`
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 420] /Contents ${4 + i * 2} 0 R /Resources << /Font << /F1 ${3 + pages * 2} 0 R >> >> >>`, `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`)
  }
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>')
  let pdf = '%PDF-1.4\n'
  const offsets = []
  objects.forEach((body, i) => (offsets.push(pdf.length), (pdf += `${i + 1} 0 obj\n${body}\nendobj\n`)))
  const xref = pdf.length
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  const bookSrc = await h.evaluate((bytes) => window.api.saveFile('Five Pages.pdf', new Uint8Array(bytes)), [...Buffer.from(pdf)])
  await h.evaluate((src) => window.api.captures.create({ kind: 'note', body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Reading Five Pages' }] }, { type: 'attachment', attrs: { src, name: 'Five Pages.pdf', size: 900 } }] } }), bookSrc)
  await v('pdf:read', bookSrc, 3, pages)
  if (await open()) { await h.keyboard.press('Escape'); await wait(400) }
  await c.go('media'); await c.go('home'); await wait(2000)
  const cover = h.locator('[data-reading-row] [data-drag-open^="pdf:"]').first()
  check('The book read to page 3 shows in Continue reading', (await cover.count()) > 0)
  if (await cover.count()) {
    // The page the panel's reader is on: its page box (the book's own page number), once the book is drawn.
    const herePage = async () => {
      await h.waitForSelector(`${PANEL} .pdf-reader-page input`, { timeout: 15000 }).catch(() => {})
      await wait(800)
      return h.evaluate((p) => document.querySelector(`${p} .pdf-reader-page input`)?.value ?? null, PANEL)
    }
    await cover.scrollIntoViewIfNeeded()
    const cb = await cover.boundingBox()
    const mid = { x: cb.x + cb.width / 2, y: cb.y + cb.height / 3 }
    await h.mouse.move(mid.x, mid.y); await wait(400)
    await h.keyboard.down('Shift'); await h.keyboard.down('Alt'); await h.mouse.click(mid.x, mid.y); await h.keyboard.up('Alt'); await h.keyboard.up('Shift')
    const byKeys = await herePage()
    await h.keyboard.press('Escape'); await wait(600)
    await h.mouse.move(mid.x, mid.y); await wait(400)
    await h.mouse.down()
    await c.electron.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((one) => !one.isDestroyed() && /home\.html/.test(one.webContents.getURL()))?.webContents.send('force:click'))
    await wait(1000)
    const coverMenus = await h.locator('[role="menu"]').count()
    await h.mouse.up()
    const byForce = await herePage()
    check('A force click on a book cover opens it over the page at the page ⇧⌥-click does, with no menu', (await open()) === 1 && byKeys !== null && byKeys === byForce && coverMenus === 0, JSON.stringify({ byKeys, byForce, coverMenus, open: await open() }))
  }
  await h.keyboard.press('Escape'); await wait(400)

  check('no page errors', !errors.filter((one) => !/ResizeObserver|net::|ERR_/.test(one)).length, errors.slice(0, 3).join(' | '))
} catch (error) {
  check('the probe ran to its end', false, error.stack)
} finally {
  await c.close()
}
done()
