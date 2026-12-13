// Books, as an everyday reader meets it, all through the screen: in by ⌘K, finds a book by typing part of its name, picks
// it, opens it where they left off, comes back, makes a collection, puts the book in it from its right-click menu and
// finds it there. Nothing is set up by a direct write; the page's own state is only read to check.
//   QA_ARGS=--sandbox QA_DATA=<a copy of the seed> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/reading-everyday.mjs
//   (qa/run-one.sh out-x reading-everyday)
import { join } from 'node:path'
import { mkdirSync } from 'node:fs'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'

const { check, done } = checks()
const SHOTS = process.env.QA_SHOTS
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const c = await sandbox({ width: 1300, height: 860 })
const { h, close } = c
const wait = (ms) => h.waitForTimeout(ms)
const shot = async (name) => SHOTS && h.screenshot({ path: join(SHOTS, `reading-everyday-${name}.png`) })
// Every wait is capped: a step that never comes fails, it never hangs the run.
const waitFor = async (test, ms = 10000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await test()) return true; await wait(150) } return false }
const count = (selector) => h.locator(selector).count()
const onPage = () => count('[data-reading-page]').then((n) => n > 0)
const tab = (name) => h.locator('[data-chips="reading"] [role="tab"]', { hasText: name })

try {
  await wait(1500)
  // 1. In by ⌘K, as a person who does not know where the page lives: "Books", Enter.
  await h.keyboard.press('Meta+k')
  await wait(600)
  await h.keyboard.type('Books', { delay: 40 })
  await wait(400)
  await h.keyboard.press('Enter')
  check('⌘K, "Books", Enter opens the Books page', await waitFor(onPage))
  await wait(800)

  // 2. Finds a book by typing part of its name in the page's search: the page goes to All, and only it is left.
  // The field is folded to its magnifier in the line above the page: a person clicks the magnifier, and types.
  await h.locator('[data-reading-page]').locator('xpath=ancestor::section[1]').locator('[data-list-search]').first().click()
  await h.keyboard.type('moby', { delay: 50 })
  check('typing "moby" leaves only Moby-Dick among the covers', await waitFor(async () => {
    const names = await h.locator('[data-reading-book]').allTextContents()
    return names.length === 1 && names[0].includes('Moby-Dick')
  }), JSON.stringify(await h.locator('[data-reading-book]').allTextContents()))
  const moby = await h.locator('[data-reading-book]').first().getAttribute('data-reading-book')
  await shot('found')

  // 3. Picks it: its details open beside the covers, the one button says where it will open.
  await h.locator(`[data-reading-book="${moby}"]`).click()
  check('pressing the cover opens its details', await waitFor(() => count(`[data-reading-panel="${moby}"]`).then((n) => n === 1)))
  const read = h.locator('[data-reading-read]')
  check('the details offer to continue, or to start a book with no place yet', /Continue at p\.|Start reading/.test((await read.textContent()) ?? ''), (await read.textContent()) ?? '')
  await wait(400)
  await shot('details')
  // The pages its details give before it is opened: what its file has, or "Not counted yet" for a book the reader counts
  // as it lays it out (an EPUB never opened). Never a count the reader then contradicts (13 Dec: "Pages 635", then
  // "Pages 2" once opened, the sandbox's file holding the book's opening pages).
  const pagesSaid = () => h.evaluate(() => /Pages\s*([\d,]+|Not counted yet)/.exec(document.querySelector('[data-reading-panel]')?.textContent ?? '')?.[1] ?? '')
  const pagesBefore = await pagesSaid()

  // 4. Opens it: the app's own reader comes up on that book.
  const wanted = Number(/p\. (\d+)/.exec((await read.textContent()) ?? '')?.[1] ?? 0)
  await read.click()
  check('the button opens the reader', await waitFor(() => h.evaluate(() => !!document.querySelector('.pdf-reader-bar')), 15000))
  // At the page the button said, or the book's last page when its file holds fewer (the sandbox keeps the opening
  // pages): never p. 1 under "Continue at p. 388" (gate 13 Dec, reading-everyday frames 4 to 7).
  const landed = await waitFor(() => h.evaluate((want) => {
    const [, on, of] = /p\. (\d+) of (\d+)/.exec(document.querySelector('.pdf-reader-bar .pdf-reader-of')?.textContent ?? '') ?? []
    return !!on && Number(on) === Math.min(want, Number(of))
  }, wanted), 8000)
  const readerOf = await h.evaluate(() => /p\. \d+ of (\d+)/.exec(document.querySelector('.pdf-reader-bar .pdf-reader-of')?.textContent ?? '')?.[1] ?? '')
  check('"Continue at p." opens at that page, or the last the file has; "Start reading" at the first', wanted ? landed : await h.evaluate(() => /p\. 1 of/.test(document.querySelector('.pdf-reader-bar .pdf-reader-of')?.textContent ?? '')), await h.evaluate(() => /p\. \d+ of \d+/.exec(document.querySelector('.pdf-reader-bar .pdf-reader-of')?.textContent ?? '')?.[0] ?? 'no page'))
  await wait(800)

  // 5. Comes back with ⌘[: the Books page, on All, as it was left.
  await h.keyboard.press('Meta+[')
  check('Back returns to the Books page', await waitFor(onPage))
  check('on the tab it was left on', await waitFor(() => tab('All').getAttribute('aria-selected').then((v) => v === 'true')))
  // One count of its pages everywhere: the details before (unless not counted yet), the reader, the details after.
  const pagesAfter = await pagesSaid()
  // Read once, it has a place: its button says where, p. 1 too, never "Start reading" under "Reading · 50%" (13 Dec).
  const againSaid = ((await h.locator('[data-reading-read]').textContent().catch(() => '')) ?? '').trim()
  check('read once, its button continues at its page, p. 1 too', /^Continue at p\. \d+/.test(againSaid), againSaid)
  check('its pages are one count: the details before opening it, the reader, and the details after', !!readerOf && pagesAfter === readerOf && (pagesBefore === 'Not counted yet' || pagesBefore === readerOf), `before ${pagesBefore}, reader ${readerOf}, after ${pagesAfter}`)
  // Just read: its details say today, not the day before it was opened.
  const today = await h.evaluate(() => new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }))
  check('"Last read" says today after reading it', await waitFor(() => h.evaluate((day) => (document.querySelector('[data-reading-panel]')?.textContent ?? '').includes(`Last read${day}`), today), 4000), await h.evaluate(() => /Last read[^A-Z]*/.exec(document.querySelector('[data-reading-panel]')?.textContent ?? '')?.[0] ?? 'no panel'))
  // The search is let go of, as a person would: Esc in the field, else the field emptied.
  const field = h.getByLabel('Find by title or author')
  if (((await field.inputValue().catch(() => '')) ?? '') !== '') { await field.click(); await h.keyboard.press('Escape') }
  check('with the search gone every book is back', await waitFor(() => count('[data-reading-book]').then((n) => n > 1)))

  // 6. Makes a collection where the collections are: the "+" at the end of the chips, a name, Enter.
  await h.locator('[data-reading-filters] [data-reading-new-collection]').click()
  check('the "+" opens a field for the name, in the row', await waitFor(() => count('[data-reading-naming] input').then((n) => n === 1)))
  await h.keyboard.type('Sea stories', { delay: 40 })
  await h.keyboard.press('Enter')
  const chip = h.locator('[data-reading-filters] button[data-chip^="c:"]', { hasText: 'Sea stories' })
  check('the new collection stands in the row, chosen', await waitFor(() => chip.getAttribute('aria-pressed').then((v) => v === 'true').catch(() => false)))
  check('an empty collection says so, and how to fill it', await waitFor(() => count('[data-reading-empty-collection]').then((n) => n === 1)))
  await wait(500)
  // The new chip brought into sight scrolls the row: the fade at its left edge lies only over a chip partly scrolled out,
  // never over the words of the first whole one (13 Dec: "Books 7" read "ooks 7" under a fade of a set 24px).
  const edge = await chip.evaluate((el) => {
    let row = el.parentElement
    while (row && getComputedStyle(row).overflowX !== 'auto') row = row.parentElement
    if (!row) return { row: false }
    const box = row.getBoundingClientRect()
    const mask = getComputedStyle(row).webkitMaskImage || getComputedStyle(row).maskImage || ''
    // Where the left fade turns solid: the first stop after "transparent", or none.
    const fade = /^linear-gradient\(to right, (?:transparent|rgba\(0, 0, 0, 0\))[^,]*, (?:black|rgb\(0, 0, 0\)) ([\d.]+)(px|rem)/.exec(mask)
    const whole = [...row.querySelectorAll('button')].filter((one) => one.offsetWidth && !one.parentElement.closest('button')).map((one) => one.getBoundingClientRect()).find((one) => one.left >= box.left - 0.5)
    const words = whole && [...row.querySelectorAll('button')].find((one) => Math.abs(one.getBoundingClientRect().left - whole.left) < 0.5)?.textContent.trim()
    return { mask: mask.slice(0, 60), scrolled: Math.round(row.scrollLeft), fade: fade ? Math.round(Number(fade[1]) * (fade[2] === 'rem' ? parseFloat(getComputedStyle(document.documentElement).fontSize) : 1)) : 0, first: words, at: whole ? Math.round(whole.left - box.left) : null }
  })
  check('the chips row\'s left fade covers no word of its first whole chip, and shows only with a chip scrolled out', edge.row !== false && (edge.scrolled > 2 ? edge.fade > 0 && edge.at !== null && edge.at >= edge.fade - 0.5 : edge.fade === 0), JSON.stringify(edge))
  await shot('empty-collection')

  // 7. Fills it the way the empty page says: back to all books, right-click Moby-Dick, "Add to collection", its name.
  await h.getByRole('button', { name: 'Choose from all books' }).click()
  await waitFor(() => count(`[data-reading-book="${moby}"]`).then((n) => n === 1))
  await h.locator(`[data-reading-book="${moby}"]`).click({ button: 'right' })
  await h.getByRole('menuitem', { name: 'Add to collection' }).hover()
  const line = h.getByRole('menuitem', { name: 'Sea stories' })
  check('its right-click menu offers the new collection', await waitFor(() => line.count().then((n) => n === 1)))
  await line.click()
  await wait(500)
  await chip.click()
  check('the collection now holds Moby-Dick and nothing else', await waitFor(async () => {
    const names = await h.locator('[data-reading-book]').allTextContents()
    return names.length === 1 && names[0].includes('Moby-Dick')
  }))
  await wait(500)
  await shot('collection')
} catch (error) {
  check('the journey ran to its end', false, String(error?.message ?? error).slice(0, 300))
} finally {
  await close()
}
done()
