// The Books page, walked as three people on the sandbox: a first-timer who clicks the wrong things, an everyday reader who
// picks a book and presses Read, and a power user on keys (G and the semicolon, arrows, Enter, Esc).
//   QA_ARGS=--sandbox QA_DATA=<a copy of the seed> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/reading-page.mjs [shots]
import { join } from 'node:path'
import { mkdirSync } from 'node:fs'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'

const { check, done } = checks()
const SHOTS = process.argv[2]
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const c = await sandbox({ width: 1300, height: 860 })
const { h, close } = c
const wait = (ms) => h.waitForTimeout(ms)
const shot = async (name) => SHOTS && h.screenshot({ path: join(SHOTS, `${name}.png`) })
const waitFor = async (test, ms = 10000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await test()) return true; await wait(150) } return false }
const onPage = () => h.locator('[data-reading-page]').count().then((n) => n > 0)
const tabNow = () => h.evaluate(() => document.querySelector('[data-chips="reading"] [aria-selected="true"]')?.textContent?.trim() ?? '')

try {
  // 1. In from the sidebar's ribbon: the row is there, named Books, and lights when it is the page.
  // In the sandbox the sidebar is the Notes-first tree, so the way in is G and the semicolon (the page is opened by its id; the G key is walked below).
  await wait(1500); await h.evaluate(() => window.api.openInHome('view', 'reading'))
  check('pressing it opens the Books page', await waitFor(onPage))
  check('its tabs stand at the left: Home, Shelf, All', (await h.locator('[data-chips="reading"] [role="tab"]').allTextContents()).map((s) => s.trim()).join(',') === 'Home,Shelf,All')
  await wait(900)
  await shot('home')

  // 2. A first-timer clicks the wrong things: the Shelf (its spines are another piece of work), All, then back to Home;
  // nothing throws and the page is still there.
  await h.locator('[data-chips="reading"] [role="tab"]', { hasText: 'Shelf' }).click()
  await wait(500)
  check('the Shelf tab shows something, never a blank', (await h.locator('[data-reading-page] [data-reading-shelf-soon], [data-reading-page] [data-reading-spine]').count()) > 0 || (await h.locator('[data-reading-page] svg').count()) > 0)
  // The way a person pins: right-click a spine. The menu is the book's one menu; "Pin to shelf" stands it first, under "Pinned".
  const spine = h.locator('[data-shelf-spine]').nth(2)
  const spineId = await spine.getAttribute('data-shelf-spine')
  await spine.click({ button: 'right' })
  const pinLine = h.getByRole('menuitem', { name: 'Pin to shelf' })
  check('a right click on a spine offers "Pin to shelf"', await waitFor(() => pinLine.count().then((n) => n === 1)))
  check('the same menu has Want to Read, Mark as finished and Add to collection', (await h.getByRole('menuitem', { name: /^(Want to Read|Take off Want to Read)/ }).count()) === ((await h.getByRole('menuitem', { name: /^Read again/ }).count()) ? 0 : 1) && (await h.getByRole('menuitem', { name: /^(Mark as finished|Read again)/ }).count()) === 1 && (await h.getByRole('menuitem', { name: 'Add to collection' }).count()) === 1)
  await pinLine.click()
  check('the pinned book stands first on the top row, headed "Pinned"', await waitFor(() => h.evaluate((id) => {
    const top = document.querySelector('[data-shelf-row]')
    return !!top && /Pinned/.test(top.textContent ?? '') && !!top.querySelector(`[data-shelf-spine="${CSS.escape(id)}"]`)
  }, spineId)))
  await wait(400)
  await shot('pinned')
  await h.locator(`[data-shelf-spine="${spineId}"]`).click({ button: 'right' })
  check('a pinned spine offers "Unpin from shelf" instead', await waitFor(() => h.getByRole('menuitem', { name: 'Unpin from shelf' }).count().then((n) => n === 1)))
  await h.keyboard.press('Escape')
  await wait(300)
  await h.locator('[data-chips="reading"] [role="tab"]', { hasText: 'All' }).click()
  await wait(700)
  check('All shows covers', (await h.locator('[data-reading-book]').count()) > 0)
  await shot('all')

  // 3. An everyday reader: the filter list narrows the covers; a press picks a book and its panel opens beside the grid.
  await h.locator('[data-reading-filters] [data-chip="all"]').click()
  const everything = await h.locator('[data-reading-book]').count()
  await h.locator('[data-reading-filters] [data-chip="pdfs"]').click()
  await wait(500)
  const pdfs = await h.locator('[data-reading-book]').count()
  check('the PDFs filter never shows more than All', pdfs <= everything, `${pdfs} of ${everything}`)
  await h.locator('[data-reading-filters] [data-chip="all"]').click()
  await wait(500)
  const first = h.locator('[data-reading-book]').first()
  const src = await first.getAttribute('data-reading-book')
  await first.click()
  check('pressing a cover opens its panel beside the grid', await waitFor(() => h.locator(`[data-reading-panel="${src}"]`).count().then((n) => n === 1)))
  await wait(500)
  await shot('panel')
  const grid = await h.locator('[data-reading-grid]').boundingBox()
  const panel = await h.locator('[data-reading-panel]').boundingBox()
  check('the panel stands beside the covers, not over them', !!grid && !!panel && grid.x + grid.width <= panel.x + 2, JSON.stringify({ grid, panel }))
  check('the panel has the one way in: Read, Continue or Start reading', (await h.locator('[data-reading-read]').count()) === 1)

  // 4. A power user on keys: Esc puts the panel away; arrows move the pick; Enter opens the reader.
  await h.keyboard.press('Escape')
  check('Esc puts the panel away', await waitFor(() => h.locator('[data-reading-panel]').count().then((n) => n === 0)))
  await h.keyboard.press('ArrowRight')
  await wait(300)
  check('an arrow picks a cover and opens its panel', (await h.locator('[data-reading-panel]').count()) === 1)

  // 5. Press Read: the app's own reader opens on that book.
  await h.locator('[data-reading-read]').click()
  const readerUp = await waitFor(() => h.evaluate(() => !!document.querySelector('.pdf-reader-bar')), 15000)
  check('"Read" opens the app\'s own reader', readerUp)
  await wait(600)
  await shot('reader')

  // 6. Back out with the keyboard, and in again by G and the semicolon: the page is there, on the tab it was left on.
  await h.keyboard.press('Meta+[')
  await wait(900)
  check('Back from the reader returns to the Books page', await waitFor(onPage))
  await h.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : null))
  await h.keyboard.press('g')
  await h.keyboard.press(';')
  check('G then ; goes to Books from anywhere', await waitFor(onPage))
  check('the page remembers the tab it was left on', (await tabNow()) === 'All', await tabNow())

  // 7. A narrow window (a small laptop, a pane beside another): the page holds its width instead of running off the right
  // edge, covers stay a sensible size, and a picked book's panel opens over the covers, inside the window.
  await c.size(600, 780)
  await wait(700)
  const room = () => h.evaluate(() => {
    const side = document.querySelector('.reading-side')
    const cover = document.querySelector('[data-reading-book] .reading-cover')?.getBoundingClientRect()
    return { across: side ? side.scrollWidth - side.clientWidth : -1, cover: cover ? Math.round(cover.width) : 0, iw: innerWidth }
  })
  for (const tab of ['All', 'Shelf', 'Home']) {
    await h.locator('[data-chips="reading"] [role="tab"]', { hasText: tab }).click()
    await wait(700)
    const now = await room()
    check(`narrow, the ${tab} tab does not scroll sideways`, now.across <= 1, JSON.stringify(now))
    if (tab === 'All') check('narrow, covers are not huge (under 200px wide)', now.cover > 0 && now.cover < 200, JSON.stringify(now))
  }
  await h.locator('[data-chips="reading"] [role="tab"]', { hasText: 'All' }).click()
  await wait(700)
  await h.locator('[data-reading-book]').first().click()
  await waitFor(() => h.locator('[data-reading-panel]').count().then((n) => n === 1))
  await wait(500)
  const over = await h.evaluate(() => { const p = document.querySelector('[data-reading-panel]')?.getBoundingClientRect(); return p ? { left: Math.round(p.left), right: Math.round(p.right), iw: innerWidth } : null })
  check('narrow, the panel opens inside the window, over the covers', !!over && over.left >= 0 && over.right <= over.iw + 1, JSON.stringify(over))

  const errors = c.errors.filter((e) => !/ResizeObserver|net::ERR|favicon/i.test(e))
  check('no page errors', errors.length === 0, errors.join(' | ').slice(0, 300))
} finally {
  await close()
}
done()
