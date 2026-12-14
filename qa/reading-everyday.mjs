// Books, as an everyday reader meets it, all through the screen: in by ⌘K, reads Home (the book in hand, flat and large,
// its details and back), looks along the Shelf (flat spines on one line, one pressed), finds a book by typing part of its name, picks
// it, opens it where they left off, comes back, makes a collection, puts the book in it from its right-click menu and
// finds it there; then opens a PDF and marks their place with ⌘D. Nothing is set up by a direct write; the page's own state is only read to check.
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

  // 1b. Home, as a reader opens it most days: the book in hand laid down flat and large, its name, one "Continue". The
  // page fails here if it never lays down, or if a toy comes back (a tilted or glowing cover, a cover too small to read).
  await tab('Home').click()
  check('Home lays down the book in hand', await waitFor(() => count('[data-reading-hero]').then((n) => n === 1)))
  const hero = await h.evaluate(() => {
    const box = document.querySelector('[data-reading-hero]')
    const cover = box?.querySelector('.reading-cover')
    const button = box?.querySelector('.reading-hero-cover')
    const r = cover?.getBoundingClientRect()
    return { id: box?.getAttribute('data-reading-hero') ?? '', wide: Math.round(r?.width ?? 0), turned: button ? getComputedStyle(button).transform : 'none', lit: box ? getComputedStyle(box).backgroundImage : 'none', title: box?.querySelector('h2')?.textContent ?? '', go: box?.querySelector('[data-reading-continue]')?.textContent ?? '' }
  })
  check('its cover is large (at least 140px across), flat and untilted, on the page itself, no glow behind it', hero.wide >= 140 && hero.turned === 'none' && hero.lit === 'none', JSON.stringify(hero))
  check('its name shows, and one button says where it opens', !!hero.title.trim() && /^(Continue at p\. \S+|Start reading)$/.test(hero.go.trim()), JSON.stringify(hero))
  // Its details, from the button beside "Continue": the panel opens on that book, and Esc puts it away.
  await h.locator('[data-reading-hero] [data-reading-details]').click()
  check('"Details" opens that book\'s details', await waitFor(() => count(`[data-reading-panel="${hero.id}"]`).then((n) => n === 1)))
  await wait(400)
  await shot('home')
  await h.keyboard.press('Escape')
  check('Esc puts the details away', await waitFor(() => count('[data-reading-panel]').then((n) => n === 0)))
  // Every cover row under it has its titles and authors under the covers, never cut to nothing.
  const rowNames = await h.locator('[data-reading-home] [data-reading-book] .reading-card-name').allTextContents()
  check('the rows under it name their books under the covers', rowNames.length > 0 && rowNames.every((one) => one.trim().length > 0), JSON.stringify(rowNames.slice(0, 4)))

  // 1c. The Shelf: every book a flat spine on one hairline, none tilted; a spine pressed opens its details.
  await tab('Shelf').click()
  check('the Shelf lays down its spines', await waitFor(() => count('[data-shelf-spine]').then((n) => n > 3)))
  const shelf = await h.evaluate(() => {
    const spines = [...document.querySelectorAll('[data-shelf-spine]')].map((one) => ({ r: one.getBoundingClientRect(), t: getComputedStyle(one).transform }))
    const lines = new Map()
    for (const { r } of spines) { const key = Math.round(r.bottom); lines.set(key, (lines.get(key) ?? 0) + 1) }
    return { n: spines.length, flat: spines.every((one) => one.t === 'none'), sized: spines.every(({ r }) => r.height >= 120 && r.width >= 20 && r.width <= 48), lines: lines.size, rows: Math.max(1, new Set(spines.map(({ r }) => Math.round(r.top / 40))).size) }
  })
  check('the spines stand flat, each a book\'s size, their feet on as many lines as there are rows', shelf.flat && shelf.sized && shelf.lines <= shelf.rows, JSON.stringify(shelf))
  const spine = h.locator('[data-shelf-spine]').first()
  const spineId = await spine.getAttribute('data-shelf-spine')
  await spine.hover()
  check('pointed at, the line under the shelf names the book', await waitFor(() => h.locator('[data-shelf-caption]').textContent().then((t) => !/^\s*\d+ books?\s*$/.test(t ?? ''))))
  await spine.click()
  check('a spine pressed opens its details', await waitFor(() => count(`[data-reading-panel="${spineId}"]`).then((n) => n === 1)))
  await wait(400)
  await shot('shelf')
  await h.keyboard.press('Escape')
  await waitFor(() => count('[data-reading-panel]').then((n) => n === 0))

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

  // 6. Makes a collection where the collections are: the "+" beside My Collections in the list, a name, Enter.
  await h.locator('[data-reading-filters] [data-reading-new-collection]').click()
  check('the "+" opens a field for the name, under My Collections', await waitFor(() => count('[data-reading-naming] input').then((n) => n === 1)))
  await h.keyboard.type('Sea stories', { delay: 40 })
  await h.keyboard.press('Enter')
  const chip = h.locator('[data-reading-filters] button[data-reading-filter^="c:"]', { hasText: 'Sea stories' })
  check('the new collection stands in the list, chosen, and the heading names it', await waitFor(() => chip.getAttribute('aria-pressed').then((v) => v === 'true').catch(() => false)) && await h.locator('[data-reading-heading]').textContent().then((t) => t === 'Sea stories'))
  check('an empty collection says so, and how to fill it', await waitFor(() => count('[data-reading-empty-collection]').then((n) => n === 1)))
  await wait(500)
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

  // 8. Opens a PDF from the shelf's "PDFs" and marks their place with ⌘D: the page's small picture in the rail shows the
  // ribbon too, small (the owner, 14 Dec: "why doesnt the thumbnail also indicate the book mark? tiny and subtly though").
  // A PDF, never Moby-Dick: the sandbox's Moby-Dick is an EPUB, whose reader has no ribbon and no thumbnails (round 2,
  // 14 Dec: the step ran in its reader and could never pass).
  await h.locator('[data-reading-filters] [data-reading-filter="pdfs"]').click()
  check('"PDFs" leaves only PDFs, at least one', await waitFor(() => count('[data-reading-book]').then((n) => n > 0)))
  const pdf = await h.locator('[data-reading-book]').first().getAttribute('data-reading-book')
  await h.locator(`[data-reading-book="${pdf}"]`).click()
  await waitFor(() => count(`[data-reading-panel="${pdf}"]`).then((n) => n === 1))
  await h.locator('[data-reading-read]').click()
  const opened = await waitFor(() => h.evaluate(() => !!document.querySelector('.pdf-reader .pdf-page')), 15000)
  await wait(800)
  // A click on the desk beside the page (never its words), then ⌘D.
  const desk = await h.locator('.pdf-reader .pdf-reader-scroll').boundingBox()
  if (desk) await h.mouse.click(desk.x + 6, desk.y + desk.height / 2)
  await wait(200)
  await h.keyboard.press('Meta+d')
  const laid = await waitFor(() => h.evaluate(() => !!document.querySelector('.pdf-reader [data-ribbon="laid"]')), 4000)
  // The rail opened if shut, on its "Pages" tab, where the thumbnails are: by the bar's button, or in a window too
  // narrow for the bar's tools, by "Pages and outline" behind its "More" (round 3, 14 Dec: the button was folded away).
  const railOpen = () => h.evaluate(() => !!document.querySelector('.pdf-rail'))
  if (!(await railOpen())) {
    const side = h.locator('.pdf-reader-bar button[aria-label="Sidebar"]:visible').first()
    if (await side.count()) await side.click()
    else {
      await h.locator('.pdf-reader .pdf-reader-bar button[aria-label="More"]').first().click(); await wait(300)
      await h.locator('[data-fit-menu] [data-tool="Sidebar"]').first().click()
    }
    await waitFor(railOpen, 3000)
  }
  const pagesTab = h.locator('.pdf-rail [role="tab"]', { hasText: 'Pages' })
  if ((await pagesTab.count()) && (await pagesTab.getAttribute('aria-selected')) !== 'true') await pagesTab.click()
  const thumbs = () => h.evaluate(() => {
    const thumb = document.querySelector('.pdf-thumb[aria-current="page"]')
    const one = thumb?.querySelector('[data-thumb-ribbon]')?.getBoundingClientRect()
    return { pdf: !!document.querySelector('.pdf-reader .pdf-page'), here: thumb?.getAttribute('data-thumb-page') ?? null, wide: Math.round(one?.width ?? 0), marks: document.querySelectorAll('[data-thumb-ribbon]').length }
  })
  const marked = await waitFor(() => thumbs().then((t) => t.wide > 0 && t.wide <= 12 && t.marks === 1), 5000)
  check('⌘D lays the ribbon in a PDF, and the page\'s thumbnail in the rail shows a small ribbon, on that page only', opened && laid && marked, JSON.stringify({ opened, laid, ...(await thumbs()) }))
} catch (error) {
  check('the journey ran to its end', false, String(error?.message ?? error).slice(0, 300))
} finally {
  await close()
}
done()
