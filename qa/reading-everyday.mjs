// Books, as an everyday reader meets it, all through the screen: in by ⌘K, sees every book's cover (one made for a book
// with no picture), finds a book by typing part of its name, picks
// it, opens it where they left off, comes back, points along its strip of chapters and opens one, makes a collection, puts
// the book in it from its right-click menu and finds it there; presses the author's name for their page in Sources and goes back;
// reads the Finished year's spread; force-clicks a PDF's cover to open it over the page, reads its panel (a full-width
// cover, the page strip), then opens it and marks their place with ⌘D; then takes Hal AI's guess (“Suggest a genre for
// books”, on to start) for a book with no genre, turns on “Set the genre for me”, clears a book's genre and sees Hal AI
// fill it while a set one stays, narrows the shelf by a genre, and takes Hal AI's genre back. Nothing is set up by a
// direct write; the page's own state is only read to check.
//   QA_ARGS=--sandbox QA_DATA=<a copy of the seed> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/reading-everyday.mjs
//   (qa/run-one.sh out-x reading-everyday)
import { join } from 'node:path'
import { mkdirSync, readFileSync } from 'node:fs'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'

// Hal AI stood in (main/understand.ts `shaped`): its genre guess for a book with none is this, so no step waits on a model.
process.env.HALIGTREE_QA_CAPS ??= 'ai'
process.env.HALIGTREE_QA_GENRE = 'Political philosophy'
const { check, done } = checks()
const SHOTS = process.env.QA_SHOTS
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const c = await sandbox({ width: 1300, height: 860 })
const { h, close, electron } = c
const wait = (ms) => h.waitForTimeout(ms)
const shot = async (name) => SHOTS && h.screenshot({ path: join(SHOTS, `reading-everyday-${name}.png`) })
// Every wait is capped: a step that never comes fails, it never hangs the run.
const waitFor = async (test, ms = 10000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await test()) return true; await wait(150) } return false }
const count = (selector) => h.locator(selector).count()
const onPage = () => count('[data-reading-page]').then((n) => n > 0)
// A cover pressed to show its details: pressed again it puts them away (19 Dec), so a book whose panel is already up is left as it is.
const pickBook = async (src) => { if (!(await count(`[data-reading-panel="${src}"]`))) await h.locator(`[data-reading-book="${src}"]`).first().click() }

try {
  await wait(1500)
  // 1. In by ⌘K, as a person who does not know where the page lives: "Books", Enter, in a new tab (⌘T), the Journal
  // kept behind it as a tab of its own.
  await h.keyboard.press('Meta+t')
  await wait(600)
  await h.keyboard.press('Meta+k')
  await wait(600)
  await h.keyboard.type('Books', { delay: 40 })
  await wait(400)
  await h.keyboard.press('Enter')
  check('⌘K, "Books", Enter opens the Books page', await waitFor(onPage))
  // Covers only: its Home and Shelf tabs are gone (the owner, 14 Dec: "garbage, remove"), and no switch is left for one page.
  // The Journal's Day, Week, Month, Year switch, in the tab behind, keeps no room at Books' foot: marked on the whole
  // window, it faded Books' last row of covers out and left an empty band under it (the owner, 14 Dec: "why the cutoff
  // at the bottom books?").
  const foot = await h.evaluate(() => { const scroll = document.querySelector('[data-reading-page] [data-page-scroll]'); return scroll ? { mask: getComputedStyle(scroll).maskImage, room: !!scroll.closest('[data-float-room]') } : null })
  check('Books, with the Journal in a tab behind, keeps its whole foot: no fade or room for a switch it does not have', !!foot && foot.mask === 'none' && !foot.room, JSON.stringify(foot))
  check('Books opens on its covers, with no Home or Shelf tab', await waitFor(() => count('[data-reading-book]').then((n) => n > 0)) && (await count('[data-chips="reading"]')) === 0 && (await count('[data-reading-hero], [data-shelf-spine]')) === 0)
  // The covers scroll to the window's foot, under its blur: nothing stops them on a straight line over an empty band
  // holding only "New" (the owner, 15 Dec: "why the cuttoof at the bottom"; 16 Dec: "the pages being abruply cut like
  // this is getting annoying"). Their room for "New" is their own, after the last row.
  const band = await h.evaluate(() => { const side = document.querySelector('.reading-side'); const card = side?.closest('[data-pane-card]'); return side && card ? Math.round(card.getBoundingClientRect().bottom - side.getBoundingClientRect().bottom) : null })
  check('the covers run down to the window’s foot, with no empty band under them', band !== null && band <= 2, String(band))
  // A cover shows its whole picture, the author and the publisher's town at its foot too (the owner, 15 Dec: "most of
  // these seem cutoff at the bottom ... maybe they should be taller?"): a book's cover loses at most a sliver to its box.
  for (let i = 0; i < 20 && (await h.evaluate(() => [...document.querySelectorAll('[data-reading-cover] img')].filter((img) => img.complete && img.naturalWidth).length)) < 3; i++) await wait(250)
  const covers = await h.evaluate(() => [...document.querySelectorAll('[data-reading-cover] img')].filter((img) => img.naturalWidth && !/\.pdf/i.test(img.closest('[data-reading-cover]')?.getAttribute('data-reading-cover') ?? '')).map((img) => {
    const box = img.getBoundingClientRect()
    const lost = 1 - Math.min(1, (box.height / box.width) / (img.naturalHeight / img.naturalWidth))
    return { book: img.closest('[data-reading-book]')?.textContent?.slice(0, 24) ?? '', lost: Math.round(lost * 100) }
  }))
  const cropped = covers.filter((one) => one.lost > 8)
  check('every book’s cover shows whole, its foot not cut off by its box', covers.length >= 3 && cropped.length === 0, JSON.stringify({ measured: covers.length, cropped }))
  // Each cover is a bound book's face: the crease of its hinge down the left and a shadow it stands in (the owner, 16 Dec:
  // "make the books look like this").
  const face = await h.evaluate(() => { const one = document.querySelector('[data-reading-cover] .pdf-book-face'); return one ? { hinge: getComputedStyle(one, '::after').backgroundImage.includes('linear-gradient'), shadow: getComputedStyle(one).boxShadow !== 'none' } : null })
  check('every cover is drawn as a bound book: a hinge down its left and a shadow under it', !!face?.hinge && !!face?.shadow, JSON.stringify(face))
  // Covers of different shapes stand on one floor: the titles along a row of the grid start on one line. Read on the
  // first row whose covers differ in shape, as a person sees it: since Books keeps the panel's room (4105b9635) a row in
  // this 1300px window holds two covers, and a row of covers of one shape would prove nothing.
  const rowTitles = await h.evaluate(() => {
    // A row is the covers whose cells start at one height (the grid's cells stretch to their row).
    const books = [...document.querySelectorAll('[data-reading-grid] [data-reading-book]')].map((one) => ({ row: Math.round(one.getBoundingClientRect().top), cover: one.querySelector('[data-reading-cover] img')?.getBoundingClientRect().height ?? 0, title: one.querySelector('.pdf-book-title')?.getBoundingClientRect().top ?? null })).filter((one) => one.title !== null && one.row > 0 && one.title < innerHeight)
    const rows = Object.values(Object.groupBy(books, (one) => one.row)).filter((row) => row.length >= 2 && Math.max(...row.map((one) => one.cover)) - Math.min(...row.map((one) => one.cover)) > 4)
    const row = rows[0] ?? []
    return { covers: row.map((one) => Math.round(one.cover)), gaps: row.map((one) => Math.round(one.title - row[0].title)) }
  })
  check('the titles along a row of covers line up, whatever each cover’s shape', rowTitles.gaps.length >= 2 && rowTitles.gaps.every((gap) => gap === 0), JSON.stringify(rowTitles))
  // No reading progress on a cover or under it (the owner, 14 Dec: "dont need reading progress"): no bar, no percent.
  const progress = await h.evaluate(() => ({ bars: document.querySelectorAll('[data-reading-cover] [role="progressbar"], .reading-cover-progress').length, percents: [...document.querySelectorAll('[data-reading-book]')].filter((one) => /\d+%/.test(one.textContent ?? '')).length }))
  check('no cover shows how far it is read, by a bar or a percent', progress.bars === 0 && progress.percents === 0, JSON.stringify(progress))
  // Every book has a cover once they are in: its picture, or one made for a book with none (the sandbox's Meditations, an
  // EPUB with no cover picture), its title and author set on a coloured cloth. It was a white card with a small book
  // drawn on it (16 Dec, this probe's frames).
  // The shelf draws only the lines in view, so it is read down its whole length, as a person scrolls it, and back up.
  const seenFaces = new Map()
  for (let i = 0; i < 12; i++) {
    await waitFor(() => h.evaluate(() => !document.querySelector('[data-reading-cover][data-cover="waiting"]')), 4000)
    const here = await h.evaluate(() => [...document.querySelectorAll('[data-reading-book]')].map((book) => {
      const cover = book.querySelector('[data-reading-cover]')
      const made = cover?.querySelector('.pdf-book-made')
      const paint = made ? getComputedStyle(made).backgroundColor : ''
      return { title: book.querySelector('.pdf-book-title')?.textContent ?? '', cover: cover?.getAttribute('data-cover') ?? 'none', words: made?.textContent ?? '', by: book.querySelector('.pdf-book-meta')?.firstChild?.textContent ?? '', white: /^rgba?\(255, 255, 255/.test(paint) || /^rgba?\(0, 0, 0, 0\)/.test(paint), tall: Math.round(made?.getBoundingClientRect().height ?? 0) }
    }))
    for (const one of here) seenFaces.set(one.title, one)
    const more = await h.evaluate(() => {
      let box = document.querySelector('[data-reading-book]')?.parentElement
      while (box && !(box.scrollHeight > box.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement
      if (!box || box.scrollTop + box.clientHeight >= box.scrollHeight - 2) return false
      box.scrollTop += box.clientHeight * 0.8
      return true
    })
    if (!more) break
    await wait(400)
  }
  await h.evaluate(() => { let box = document.querySelector('[data-reading-book]')?.parentElement; while (box && !(box.scrollTop > 0)) box = box.parentElement; if (box) box.scrollTop = 0 })
  await wait(400)
  const faces = [...seenFaces.values()]
  const meditations = faces.find((one) => one.title === 'Meditations')
  const blank = faces.filter((one) => one.cover !== 'image' && (one.cover !== 'made' || one.white || !one.words.includes(one.title) || one.tall < 40))
  // The three books added for their pictures (16 Dec) each show their edition's real cover, a picture, not a made one.
  const added = ['Peter and Wendy', 'Snowdrop and Other Tales', 'Stories from the Arabian Nights'].map((title) => faces.find((one) => one.title === title))
  // Little Nemo, a scanned comic the site shows open in the reader, stands there too, its first Sunday page as its cover.
  added.push(faces.find((one) => one.title === 'Little Nemo in Slumberland, 1905'))
  check('Peter and Wendy, Snowdrop and Other Tales, the Arabian Nights and Little Nemo stand on the shelf with their real cover pictures', added.every((one) => one?.cover === 'image'), JSON.stringify(added.map((one) => one && { title: one.title, cover: one.cover })))
  check('every cover on the shelf is drawn: its picture, or for a book with none (Meditations) its title and author on a coloured cloth, never a white card', faces.length > 3 && meditations?.cover === 'made' && meditations.words.includes(meditations.by) && /Aurelius/.test(meditations.by) && blank.length === 0, JSON.stringify({ meditations, blank }))
  await wait(800)

  // 1b. Opens a book's details, picks another, presses that one again, then opens one more and puts it away with Esc. The
  // panel floats beside the page's column as Files' book panel did (the owner, 19 Dec: "it was not taking actual space
  // used by the books"): the heading, its count and the first cover stay where they were through all of it, to 1px; the
  // panel stands inside the window, and it glides in one way, never jumping back (it slid a slot open beside the covers,
  // narrowing their column, recounting them each frame and cutting the panel mid-slide: "glitchy").
  {
    const where = () => h.evaluate(() => {
      const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round) }
      return { heading: box(document.querySelector('[data-reading-page] .reading-heading')), count: box(document.querySelector('[data-reading-page] [data-reading-count]')), card: box(document.querySelector('[data-reading-grid] [data-reading-book]')) }
    })
    // The count stands there only while fewer than all the books are shown.
    const same = (a, b) => ['heading', 'count', 'card'].every((k) => (k === 'count' && !a[k] && !b[k]) || (a[k] && b[k] && a[k].every((v, i) => Math.abs(v - b[k][i]) <= 1)))
    const srcs = await h.evaluate(() => [...document.querySelectorAll('[data-reading-grid] [data-reading-book]')].slice(0, 2).map((one) => one.getAttribute('data-reading-book')))
    const before = await where()
    // The panel's left edge, read every 50 ms from the press for 12 frames: it only ever moves one way as it glides in.
    await h.evaluate(() => {
      window.__panelFrames = []
      let left = 12
      const step = () => { const one = document.querySelector('.reading-panel-slot'); window.__panelFrames.push(one ? one.getBoundingClientRect().left : null); if (--left > 0) setTimeout(step, 50) }
      setTimeout(step, 0)
    })
    await h.locator(`[data-reading-grid] [data-reading-book="${srcs[0]}"]`).click()
    const opened = await waitFor(() => count(`[data-reading-panel="${srcs[0]}"]`).then((n) => n === 1), 4000)
    await wait(700)
    const open = await where()
    const glide = (await h.evaluate(() => window.__panelFrames)).filter((one) => one !== null)
    const oneWay = glide.length >= 2 && glide.every((one, i) => i === 0 || one <= glide[i - 1] + 0.5)
    // And no cover is under it: the column keeps the panel's room beside it from the start, open or not (laid over the
    // covers in this 1300px window it hid Gatsby, and a press on Gatsby went nowhere).
    const panel = await h.evaluate(() => { const r = document.querySelector('.reading-panel-slot')?.getBoundingClientRect(); return r ? { left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom), width: innerWidth, height: innerHeight, under: [...document.querySelectorAll('[data-reading-grid] [data-reading-book]')].filter((one) => { const c = one.getBoundingClientRect(); return c.width > 0 && c.right > r.left + 1 && c.left < r.right && c.bottom > r.top && c.top < r.bottom }).map((one) => one.textContent.slice(0, 30)) } : null })
    const inside = !!panel && panel.under.length === 0 && panel.left >= 0 && panel.top >= 0 && panel.right <= panel.width + 1 && panel.bottom <= panel.height + 1
    await h.locator(`[data-reading-grid] [data-reading-book="${srcs[1]}"]`).click()
    const swappedTo = await waitFor(() => h.evaluate((src) => document.querySelectorAll('[data-reading-panel]').length === 1 && !!document.querySelector(`[data-reading-panel="${CSS.escape(src)}"]`), srcs[1]), 4000)
    await wait(700)
    const swapped = await where()
    await h.locator(`[data-reading-grid] [data-reading-book="${srcs[1]}"]`).click()
    const shut = await waitFor(() => count('[data-reading-panel]').then((n) => n === 0), 4000)
    await wait(300)
    const closed = await where()
    await h.locator(`[data-reading-grid] [data-reading-book="${srcs[0]}"]`).click()
    await waitFor(() => count(`[data-reading-panel="${srcs[0]}"]`).then((n) => n === 1), 4000)
    await wait(500)
    await h.keyboard.press('Escape')
    const escaped = await waitFor(() => count('[data-reading-panel]').then((n) => n === 0), 4000)
    const after = await where()
    await shot('panel-beside')
    check('a book’s details open, swap to another book and close (its cover pressed again, then Esc) without moving the heading, its count or the first cover by more than 1px',
      opened && swappedTo && shut && escaped && same(before, open) && same(before, swapped) && same(before, closed) && same(before, after),
      JSON.stringify({ opened, swappedTo, shut, escaped, before, open, swapped, closed, after }))
    check('the details panel stands inside the window, over no cover, and glides in one way, with no jump back', inside && oneWay, JSON.stringify({ panel, glide: glide.map(Math.round) }))
  }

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
  // The book's panel runs to the window's foot too: its last lines ("Pages", "Added") were sliced on a line above an
  // empty band that held only "New" (the owner's picture, 16 Dec). Scrolled to its end, its last line stands above "New".
  await h.waitForTimeout(500)
  const panelFoot = await h.evaluate(async () => {
    const panel = document.querySelector('[data-reading-panel]'); const card = panel?.closest('[data-pane-card]'); const scroll = panel?.querySelector('.reading-panel-scroll')
    if (!panel || !card || !scroll) return null
    scroll.scrollTop = scroll.scrollHeight
    await new Promise((done) => setTimeout(done, 200))
    const fab = document.querySelector('div[data-new-float]:not(:root)'); const at = fab?.firstElementChild?.getBoundingClientRect() ?? fab?.getBoundingClientRect()
    let last = 0
    const walk = document.createTreeWalker(scroll, NodeFilter.SHOW_TEXT)
    for (let node = walk.nextNode(); node; node = walk.nextNode()) { if (!node.textContent.trim()) continue; const range = document.createRange(); range.selectNodeContents(node); for (const box of range.getClientRects()) last = Math.max(last, box.bottom) }
    const out = { gap: Math.round(card.getBoundingClientRect().bottom - panel.getBoundingClientRect().bottom), last: Math.round(last), newTop: at ? Math.round(at.top) : null }
    scroll.scrollTop = 0
    return out
  })
  check('the book’s panel runs to the window’s foot, and scrolled to its end its last line stands above “New”', !!panelFoot && panelFoot.gap <= 2 && (panelFoot.newTop === null || panelFoot.last <= panelFoot.newTop + 1), JSON.stringify(panelFoot))
  const read = h.locator('[data-reading-read]')
  check('the details offer to continue, or to start a book with no place yet', /Continue at p\.|Start reading|Keep reading/.test((await read.textContent()) ?? ''), (await read.textContent()) ?? '')
  // One story of a book: its cover said “New” while its page said “Reading”, its Source marked so (22 Dec).
  const story = await h.evaluate((src) => ({ page: document.querySelector('[data-reading-panel]')?.innerText.split('\n')[0].trim() ?? '', fresh: !!document.querySelector(`[data-reading-book="${src}"] [data-reading-new]`) }), moby)
  check('a cover says “New” only when the book’s page does too', story.fresh === (story.page === 'New'), JSON.stringify(story))
  await wait(400)
  await shot('details')
  // In a window about 820 tall the panel's “Start reading” (or “Finished” a row down) stood at the window's foot, under
  // the floating “New” (the owner, 16 Dec). The panel runs to the window's foot with its own main button, so no button in
  // it is ever under “New”, at rest.
  const { width: wide, height: tall } = await (await electron.browserWindow(h)).evaluate((one) => one.getBounds())
  await c.size(wide, 820)
  await waitFor(() => h.evaluate(() => innerHeight < 840), 3000)
  await wait(600)
  const under = await h.evaluate(() => {
    const fab = document.querySelector('div[data-new-float] button[data-new]')?.getBoundingClientRect()
    const hit = (one) => fab && one.width > 0 && one.left < fab.right && one.right > fab.left && one.top < fab.bottom && one.bottom > fab.top
    return { height: innerHeight, newShown: !!fab, under: [...document.querySelectorAll('[data-reading-panel] button')].filter((one) => hit(one.getBoundingClientRect())).map((one) => one.textContent.trim() || one.getAttribute('aria-label')) }
  })
  await shot('details-820')
  check('in a window 820 tall, no button on a book’s panel stands under the floating “New”', under.height <= 840 && under.under.length === 0, JSON.stringify(under))
  await c.size(wide, tall)
  await wait(400)
  // The pages its details give before it is opened: what its file has, or "Not counted yet" for a book the reader counts
  // as it lays it out (an EPUB never opened). Never a count the reader then contradicts (13 Dec: "Pages 635", then
  // "Pages 2" once opened, the sandbox's file holding the book's opening pages).
  const pagesSaid = () => h.evaluate(() => /Pages\s*([\d,]+|Not counted yet)/.exec(document.querySelector('[data-reading-panel]')?.textContent ?? '')?.[1] ?? '')
  const pagesBefore = await pagesSaid()
  // An EPUB's length is its chapters, read from its contents, never "Not counted yet" (the owner, 15 Dec: "why is this
  // not showing for all books?"): the same count before it is opened and after.
  const chaptersSaid = () => h.evaluate(() => /Chapters\s*([\d,]+)/.exec(document.querySelector('[data-reading-panel]')?.textContent ?? '')?.[1] ?? '')
  const chaptersBefore = (await waitFor(() => chaptersSaid().then(Boolean), 8000)) ? await chaptersSaid() : ''

  // 4. Opens it for a moment and comes straight back, before its pages are counted (8 seconds for these 135 chapters):
  // it is a book being read all the same. It stayed “New”, “Last read: Not yet” (22 Dec).
  const sayToday = await h.evaluate(() => new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }))
  await read.click()
  const looked = await waitFor(() => h.evaluate(() => !!document.querySelector('.epub-reader[data-ready]')), 15000)
  const uncounted = await h.evaluate(() => !/p\. \d+ of/.test(document.querySelector('.pdf-reader-bar')?.textContent ?? ''))
  await h.keyboard.press('Meta+[')
  const glanced = () => h.evaluate(() => { const said = document.querySelector('[data-reading-panel]')?.textContent ?? ''; return { button: document.querySelector('[data-reading-read]')?.textContent.trim() ?? '', last: /Last read(\d+ \w+ \d+|Not yet)/.exec(said)?.[1] ?? '' } })
  await waitFor(() => glanced().then((one) => one.last === sayToday), 5000)
  const glance = await glanced()
  check('opened and left again before its pages are counted, it is a book being read: “Continue at p. 1”, last read today', looked && uncounted && glance.button === 'Continue at p. 1' && glance.last === sayToday, JSON.stringify({ looked, uncounted, ...glance }))

  // Opens it to read: the app's own reader comes up on that book.
  const wanted = Number(/p\. (\d+)/.exec((await read.textContent()) ?? '')?.[1] ?? 0)
  await read.click()
  check('the button opens the reader', await waitFor(() => h.evaluate(() => !!document.querySelector('.pdf-reader-bar')), 15000))
  // At the page the button said, or the book's last page when its file holds fewer (the sandbox keeps the opening
  // pages): never p. 1 under "Continue at p. 388" (gate 13 Dec, reading-everyday frames 4 to 7).
  const landed = await waitFor(() => h.evaluate((want) => {
    const [, on, of] = /p\. (\d+) of (\d+)/.exec(document.querySelector('.pdf-reader-bar .pdf-reader-of')?.textContent ?? '') ?? []
    return !!on && Number(on) === Math.min(want, Number(of))
  }, wanted), 25000) // Its 135 chapters are counted first: 8 seconds on a calm Mac.
  const readerOf = await h.evaluate(() => /p\. \d+ of (\d+)/.exec(document.querySelector('.pdf-reader-bar .pdf-reader-of')?.textContent ?? '')?.[1] ?? '')
  check('"Continue at p." opens at that page, or the last the file has; "Start reading" at the first', wanted ? landed : await h.evaluate(() => /p\. 1 of/.test(document.querySelector('.pdf-reader-bar .pdf-reader-of')?.textContent ?? '')), await h.evaluate(() => /p\. \d+ of \d+/.exec(document.querySelector('.pdf-reader-bar .pdf-reader-of')?.textContent ?? '')?.[0] ?? 'no page'))
  await wait(800)
  // 5. Comes back with ⌘[: the Books page, its covers as they were left.
  await h.keyboard.press('Meta+[')
  check('Back returns to the Books page', await waitFor(onPage))
  check('its covers as they were left, the book among them', await waitFor(() => count(`[data-reading-book="${moby}"]`).then((n) => n === 1)))
  // One count of its pages everywhere: the details before (unless not counted yet), the reader, the details after.
  const pagesAfter = await pagesSaid()
  // Read once, it has a place: its button says where, p. 1 too, never "Start reading" under "Reading · 50%" (13 Dec).
  const againSaid = ((await h.locator('[data-reading-read]').textContent().catch(() => '')) ?? '').trim()
  check('read once, its button continues at its page, p. 1 too', /^Continue at p\. \d+/.test(againSaid), againSaid)
  // A PDF's pages are one count everywhere; an EPUB's details count its chapters instead, the same before and after.
  const chaptersAfter = await chaptersSaid()
  check('its length is one count: a PDF\'s pages in the details and the reader, an EPUB\'s chapters before and after opening it, never "Not counted yet"',
    chaptersBefore ? chaptersAfter === chaptersBefore && !pagesBefore && !pagesAfter : !!readerOf && pagesAfter === readerOf && (pagesBefore === 'Not counted yet' || pagesBefore === readerOf),
    `pages before ${pagesBefore}, reader ${readerOf}, after ${pagesAfter}; chapters before ${chaptersBefore}, after ${chaptersAfter}`)
  // Just read: its details say today, not the day before it was opened.
  check('"Last read" says today after reading it', await waitFor(() => h.evaluate((day) => (document.querySelector('[data-reading-panel]')?.textContent ?? '').includes(`Last read${day}`), sayToday), 4000), await h.evaluate(() => /Last read[^A-Z]*/.exec(document.querySelector('[data-reading-panel]')?.textContent ?? '')?.[0] ?? 'no panel'))
  // The panel's "…" opens the book's own menu, the one its cover's right-click gives, hanging under the button with its
  // right edge on the button's (the panel is at the window's right, so the menu opens toward the covers).
  await h.locator('[data-reading-panel] [data-reading-more]').click()
  const menuBox = await waitFor(() => h.getByRole('menuitem', { name: 'Add to collection' }).count().then((n) => n === 1), 4000)
    ? await h.locator('[role="menu"]').first().boundingBox() : null
  // The button read with its menu open: read before the click, the panel was still gliding in and the button not yet where it stops.
  const more = await h.locator('[data-reading-panel] [data-reading-more]').boundingBox()
  // Its right edge ends under the button (the window's margin may stop it a few points short of the button's edge);
  // before, it ended left of the button, hung from its left edge and flipped back.
  check('the panel\'s "…" opens the book\'s menu under it', !!more && !!menuBox && menuBox.y >= more.y + more.height - 2 && menuBox.x + menuBox.width >= more.x && menuBox.x + menuBox.width <= more.x + more.width + 1, JSON.stringify({ more, menuBox }))
  await h.keyboard.press('Escape')
  await waitFor(() => h.locator('[role="menu"]').count().then((n) => n === 0), 3000)

  // 5b. An EPUB has the page strip too, a stroke a chapter (the owner, 15 Dec: "why is this not showing for all books?"):
  // pointing at its middle shows a small printed page with the chapter's words on it and "ch." under the strip; a click
  // opens the reader at that chapter, which its bar names.
  const epubStrip = h.locator(`[data-reading-panel="${moby}"] [data-page-bar] .book-bar-strip`)
  const epubHas = await waitFor(() => epubStrip.count().then((n) => n === 1), 8000)
  if (epubHas) await epubStrip.scrollIntoViewIfNeeded()
  await wait(400)
  const epubBox = epubHas ? await epubStrip.boundingBox() : null
  if (epubBox) await h.mouse.move(epubBox.x + epubBox.width / 2, epubBox.y + epubBox.height / 2, { steps: 4 })
  const pointedAt = () => h.evaluate(() => {
    const bar = document.querySelector('[data-reading-panel] [data-page-bar]')
    return {
      words: (bar?.querySelector('[data-page-picture] [data-chapter-page]')?.textContent ?? '').trim().length,
      title: bar?.querySelector('[data-page-picture] .book-thumb-words-title')?.textContent?.trim() ?? '',
      number: bar?.querySelector('[data-page-picture-number]')?.textContent?.trim() ?? '',
      under: /ch\. \d+/.test(bar?.querySelector('.book-bar-strip')?.textContent ?? ''),
    }
  })
  const shown = epubBox ? await waitFor(() => pointedAt().then((p) => p.words > 40 && p.under && /^\d+$/.test(p.number)), 3000) : false
  const epubPoint = await pointedAt()
  check('an EPUB\'s details have the page strip; pointing at its middle shows a chapter\'s page with words on it, its number under it, and "ch." under the strip', !!epubBox && shown, JSON.stringify({ epubBox, ...epubPoint }))
  await shot('epub-strip')
  if (epubBox && shown) {
    await h.mouse.click(epubBox.x + epubBox.width / 2, epubBox.y + epubBox.height / 2)
    // The reader names the chapter it is in, in its bar, as the book's contents call it.
    const plain = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '')
    const want = plain(epubPoint.title)
    const there = await waitFor(() => h.evaluate(() => document.querySelector('[data-epub-reader] [data-pdf-chapter]')?.textContent ?? '').then((text) => !!want && !!plain(text) && (want.includes(plain(text)) || plain(text).includes(want))), 15000)
    check('a click on the strip opens the reader at that chapter', there, JSON.stringify({ want: epubPoint.title, bar: await h.evaluate(() => document.querySelector('[data-epub-reader] [data-pdf-chapter]')?.textContent ?? 'no chapter in the bar') }))
    await h.keyboard.press('Meta+[')
    await waitFor(() => count(`[data-reading-panel="${moby}"]`).then((n) => n === 1))
  } else check('a click on the strip opens the reader at that chapter', false, 'no chapter page was shown to click')

  // The search is let go of, as a person would: Esc in the field, else the field emptied.
  const field = h.getByLabel('Find by title or author')
  if (((await field.inputValue().catch(() => '')) ?? '') !== '') { await field.click(); await h.keyboard.press('Escape') }
  check('with the search gone every book is back', await waitFor(() => count('[data-reading-book]').then((n) => n > 1)))

  // 5c. The sandbox's books are whole books (the owner, 16 Dec, of Gatsby at "p. 1 of 2", "chapter 1 of 1": "are these
  // books really just one page???"). Gatsby, picked among the covers: its panel's strip has a mark for each of its nine
  // chapters and its head says so, never the reader's screens as pages; the reader lays out more than 100 pages. Then two
  // fingers back, as the trackpad sends them: from a later page to the first, and at the first back to Books with the
  // app's own glide; and the same again after coming back in (the owner: "it work once then stopped").
  {
    const gatsby = h.locator('[data-reading-book]', { hasText: 'The Great Gatsby' }).first()
    const gatsbySrc = await gatsby.getAttribute('data-reading-book')
    await gatsby.click()
    const stripSays = () => h.evaluate((src) => document.querySelector(`[data-reading-panel="${src}"] [data-page-bar] [role=img]`)?.getAttribute('aria-label') ?? '', gatsbySrc)
    check('Gatsby\'s panel strip has a mark for each of its nine chapters', await waitFor(() => stripSays().then((said) => /^(Chapter \d+ of 9|9 chapters)$/.test(said)), 15000), await stripSays())
    await shot('gatsby-panel')
    const natural = await h.evaluate(() => window.api.naturalScrolling())
    // Fingers to the right, back: with natural scrolling (the Mac's default) the wheel's deltas run against them.
    const BACK = natural ? -12 : 12
    const ofPages = () => h.evaluate(() => /p\. ([\d,]+)(?:\D[\d,]+)? of ([\d,]+)/.exec(document.querySelector('.pdf-reader-bar .pdf-reader-of')?.textContent ?? '')?.slice(1).map((one) => Number(one.replace(/,/g, ''))) ?? [0, 0])
    const swipe = async (dx) => {
      const box = await h.locator('[data-epub-pages]').boundingBox()
      await h.evaluate(() => window.dispatchEvent(new CustomEvent('haligtree:swipe-phase', { detail: 'began' })))
      for (let n = 0; n < 16; n++) {
        await h.evaluate(([x, y, dx]) => document.elementFromPoint(x, y)?.closest('[data-epub-pages]')?.dispatchEvent(new WheelEvent('wheel', { deltaX: dx, bubbles: true })), [box.x + box.width / 2, box.y + box.height / 2, dx])
        await wait(16)
      }
      await h.evaluate(() => window.dispatchEvent(new CustomEvent('haligtree:swipe-phase', { detail: 'ended' })))
      await wait(700)
    }
    // Back at Books after a swipe back; if the swipe did nothing, the person leaves by ⌘[ (Back), so the walk goes on.
    const swipedBack = async (what) => {
      const back = await waitFor(() => onPage().then(async (on) => on && (await count('[data-epub-reader]')) === 0), 5000)
      check(what, back)
      if (!back) (await h.keyboard.press('Meta+['), await waitFor(onPage, 5000))
    }
    const layout = async (button) => {
      await h.locator('[data-reading-settings]').click()
      await h.locator(button).click()
      // Closed by its own button again, as a person does: Esc in the reader is the reader's.
      await h.locator('[data-reading-settings]').click()
      await wait(800)
    }
    // The reader starts scrolled (the owner reads it so): a sideways swipe has no page to turn there, so it is the
    // app's, back to Books. It was dropped, and a swipe back did nothing at all (16 Dec). Twice, as the owner found it
    // worked once and then stopped.
    for (const round of [1, 2]) {
      await h.locator('[data-reading-read]').click()
      const laid = await waitFor(() => ofPages().then(([, of]) => of > 0), 20000)
      const [first, of] = await ofPages()
      if (round === 1) check('Gatsby opens in the reader as a whole book: more than 100 pages', laid && of > 100, `p. ${first} of ${of}`)
      if (round === 2) {
        // Turned a page at a time instead, two swipes on turn two pages and two back return to the first, and one more
        // back, with no page before it, goes back to Books.
        await layout('[data-reading-pages="1"]')
        await swipe(-BACK)
        await swipe(-BACK)
        const later = await waitFor(() => ofPages().then(([p]) => p > first), 4000)
        await shot('gatsby-reader-pages')
        await swipe(BACK)
        await swipe(BACK)
        const backAt = (await ofPages())[0]
        check('a page at a time: two swipes on, then two back, land on the first page', later && backAt === first, `p. ${backAt}, first ${first}`)
        await swipe(BACK)
        await swipedBack('a page at a time: a swipe back on the first page goes back to Books')
        // Scrolled again, as the reader starts, for the rest of the walk.
        await h.locator('[data-reading-read]').click()
        await waitFor(() => ofPages().then(([, of]) => of > 0), 20000)
        await layout('[data-reading-scroll]')
      }
      await swipe(BACK)
      await swipedBack(`round ${round}: scrolled, a swipe back goes back to Books`)
      await shot(`gatsby-back-${round}`)
    }

    // 5d. Books with pictures (the owner, 16 Dec: "i want books with good looking covers and preferably images in the
    // notes. thats why i like that alice book too"). Alice opens on its first chapter with Tenniel's pictures in it, each
    // drawn (loaded, not a broken box), and a swipe back on its first page returns to Books.
    // Found as a person finds one book among many: typed into the page's search (the shelf draws only the covers in view).
    await h.locator('[data-reading-page]').locator('xpath=ancestor::section[1]').locator('[data-list-search]').first().click()
    await h.keyboard.type('alice', { delay: 50 })
    const alice = h.locator('[data-reading-book]', { hasText: 'Alice' }).first()
    await waitFor(() => alice.count().then((n) => n === 1))
    await alice.click()
    await h.locator('[data-reading-read]').click()
    await waitFor(() => ofPages().then(([, of]) => of > 0), 20000)
    const pictures = async () => {
      for (const frame of h.frames()) {
        const seen = await frame.evaluate(() => ({ head: document.querySelector('h1')?.textContent ?? '', drawn: [...document.querySelectorAll('figure img')].filter((img) => img.complete && img.naturalWidth > 0).length, all: document.querySelectorAll('figure img').length })).catch(() => null)
        if (seen && /^Chapter I\. /.test(seen.head)) return seen
      }
      return null
    }
    check('Alice opens on chapter 1 with at least one of its pictures drawn in it', await waitFor(() => pictures().then((seen) => !!seen && seen.drawn > 0), 15000), JSON.stringify(await pictures()))
    await shot('alice-pictures')
    await swipe(BACK)
    await swipedBack('a swipe back on Alice\'s first page goes back to Books')
    const search = h.getByLabel('Find by title or author')
    if (((await search.inputValue().catch(() => '')) ?? '') !== '') { await search.click(); await h.keyboard.press('Escape') }
  }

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

  // 7a. Brings books in from Finder (the owner, 18 Dec: "very weird that i cant drop files intothe books page"), with a
  // drag made in the page, never the real Finder: a DataTransfer holding the files, carried over a place and let go.
  // First the wrong thing, as a first-timer does it: a picture dragged onto the covers. The page shows one frame saying
  // where it goes; let go, the notice names the picture and says Books takes PDFs and EPUBs, and nothing comes in.
  // Then a new PDF, an EPUB already on the shelf and the picture, together, onto "Sea stories" in the list: that row
  // lights alone (no frame), the PDF comes in, both books join the collection, one notice says all of it, and its
  // “Undo” takes all of it back.
  const PNG = readFileSync(new URL('./fixtures/notebook-page.png', import.meta.url)).toString('base64')
  const PDF = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 400]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n').toString('base64')
  // Files are { name, b64 } or { name, src }: a book's bytes read back from the book's own store.
  const carry = (sel, files, drop) => h.evaluate(async ({ sel, files, drop }) => {
    const target = document.querySelector(sel)
    if (!target) return false
    const data = new DataTransfer()
    for (const one of files) data.items.add(new File([one.src ? new Uint8Array(await (await fetch(one.src)).arrayBuffer()) : Uint8Array.from(atob(one.b64), (c) => c.charCodeAt(0))], one.name))
    const box = target.getBoundingClientRect()
    const at = { clientX: box.left + box.width / 2, clientY: box.top + Math.min(box.height / 2, 40), bubbles: true, cancelable: true, dataTransfer: data }
    target.dispatchEvent(new DragEvent('dragenter', at))
    target.dispatchEvent(new DragEvent('dragover', at))
    if (drop) target.dispatchEvent(new DragEvent('drop', at))
    return true
  }, { sel, files, drop })
  const notice = () => h.evaluate(() => [...document.querySelectorAll('[data-toast]')].map((one) => one.textContent ?? '').join(' | '))
  const allCount = () => h.evaluate(() => Number((document.querySelector('[data-reading-filter="all"]')?.textContent ?? '').replace(/\D/g, '')))
  const seaId = await chip.getAttribute('data-reading-filter')
  // A row's words are its name, then its count: the name here has no figures in it.
  const seaCount = () => h.evaluate((id) => Number((document.querySelector(`[data-reading-filter="${id}"]`)?.textContent ?? '').replace(/\D/g, '')), seaId)
  const shelfBefore = await allCount()
  await carry('[data-reading-grid]', [{ name: 'notebook-page.png', b64: PNG }], false)
  const frame = await h.evaluate(() => ({ marks: document.querySelectorAll('[data-finder-mark]').length, words: document.querySelector('[data-finder-mark]')?.textContent ?? '', lit: document.querySelectorAll('[data-reading-filters] [data-drop-hot]').length }))
  check('a picture carried over the covers shows one frame, “Drop to add to Books”, and no row lit', frame.marks === 1 && frame.words === 'Drop to add to Books' && frame.lit === 0, JSON.stringify(frame))
  await shot('drop-frame')
  await carry('[data-reading-grid]', [{ name: 'notebook-page.png', b64: PNG }], true)
  check('let go, the notice names the picture and says Books takes PDFs and EPUBs; nothing comes in, and the frame is gone', await waitFor(() => notice().then((said) => /notebook-page\.png: not a book\. Books takes PDFs and EPUBs/.test(said))) && (await allCount()) === shelfBefore && (await count('[data-finder-mark]')) === 0, JSON.stringify({ said: await notice(), before: shelfBefore, after: await allCount() }))
  // It stands over the shelf, never across the book's own page open beside it: it lay on “Want to Read” (22 Dec).
  // Read once it is seen: it waits unseen for two frames, until its place is known.
  await waitFor(() => h.evaluate(() => { let one = document.querySelector('[data-toast]'), shown = one ? 1 : 0; for (; one && one !== document.body; one = one.parentElement) { const look = getComputedStyle(one); shown *= look.visibility === 'hidden' ? 0 : Number(look.opacity) } return shown > 0.9 }), 3000)
  const stands = await h.evaluate(() => { const [one, page] = ['[data-toast]', 'aside[data-reading-panel]'].map((each) => document.querySelector(each)?.getBoundingClientRect()); return { notice: one && Math.round(one.right), page: page && Math.round(page.left) } })
  check('the notice stands over the shelf, clear of the book’s page open beside it', !!stands.notice && !!stands.page && stands.notice <= stands.page, JSON.stringify(stands))
  // An EPUB on the shelf that is not in the collection: its bytes, read from the book's own store.
  await h.locator('[data-reading-filters] [data-reading-filter="all"]').click()
  await waitFor(() => count('[data-reading-book]').then((n) => n > 1))
  const shelved = await h.evaluate((moby) => [...document.querySelectorAll('[data-reading-book]')].map((one) => one.getAttribute('data-reading-book')).find((src) => src && src !== moby && /\.epub$/i.test(src.split('|')[0])) ?? null, moby)
  const seaRow = `[data-reading-filters] [data-reading-filter="${seaId}"]`
  const files = [{ name: 'A Pamphlet on Drops.pdf', b64: PDF }, { name: 'Already shelved.epub', src: shelved?.split('|')[0] }, { name: 'notebook-page.png', b64: PNG }]
  await carry(seaRow, files, false)
  const onRow = await h.evaluate((sel) => ({ lit: document.querySelector(sel)?.hasAttribute('data-drop-hot') ?? false, marks: document.querySelectorAll('[data-finder-mark]').length }), seaRow)
  check('carried over “Sea stories” in the list, that row lights and the page shows no frame: one mark', onRow.lit && onRow.marks === 0, JSON.stringify(onRow))
  await shot('drop-collection')
  await carry(seaRow, files, true)
  const joined = await waitFor(async () => (await seaCount()) === 3 && (await allCount()) === shelfBefore + 1)
  // The one notice of this drop: the toast that names the new PDF, read whole.
  const sayDrop = () => h.evaluate(() => [...document.querySelectorAll('[data-toast]')].map((one) => one.textContent ?? '').find((text) => text.includes('A Pamphlet on Drops')) ?? '')
  await waitFor(() => sayDrop().then(Boolean), 4000)
  const said = await sayDrop()
  check('let go on it, the new PDF comes into Books, it and the shelved EPUB join “Sea stories”, and one notice says so, the picture named as not a book',
    !!shelved && joined && (await count('[data-reading-filters] [data-drop-hot]')) === 0 && /Added “A Pamphlet on Drops” to “Sea stories”\./.test(said) && /now in “Sea stories” too/.test(said) && /notebook-page\.png: not a book/.test(said),
    JSON.stringify({ shelved, sea: await seaCount(), all: await allCount(), before: shelfBefore, said }))
  await shot('dropped-collection')
  await h.locator('[data-toast]', { hasText: 'A Pamphlet on Drops' }).locator('button', { hasText: /^Undo/ }).first().click().catch(() => undefined)
  check('the notice’s “Undo” takes all of it back: the PDF off the shelf, the collection holding Moby-Dick alone', await waitFor(async () => (await seaCount()) === 1 && (await allCount()) === shelfBefore), JSON.stringify({ sea: await seaCount(), all: await allCount() }))
  await chip.click()
  await waitFor(() => h.locator('[data-reading-heading]').textContent().then((t) => t === 'Sea stories').catch(() => false))

  // 7b. Wonders what else they keep by Melville: presses his name under the title in Moby-Dick's details, and lands on his
  // page in Sources (Books' own author page folded into it, cut list #83), his books on the shelf among what they wrote
  // about him, Moby-Dick there; ⌘[ goes back to Books where they were. Then "Finished": the year's spread counts the books
  // finished this year, a month for each, and holds that many covers, none in a month still to come (step 5 of
  // docs/product/reader-plan.md).
  await pickBook(moby)
  await waitFor(() => count(`[data-reading-panel="${moby}"]`).then((n) => n === 1))
  const by = h.locator(`[data-reading-panel="${moby}"] [data-reading-author]`).first()
  const author = (await by.getAttribute('data-reading-author').catch(() => null)) ?? ''
  await by.click().catch(() => undefined)
  const theirPage = await waitFor(() => h.evaluate(() => !!document.querySelector('[data-source-page="attribution"] [data-source-islands]') && [...document.querySelectorAll('[data-source-islands]')].some((one) => /Moby/i.test(one.textContent ?? ''))))
  check('pressing the author\'s name opens their page in Sources, Moby-Dick among their books on the shelf', !!author && theirPage, JSON.stringify({ author, theirPage }))
  await shot('author')
  await h.keyboard.press('Meta+BracketLeft')
  check('⌘[ goes back to Books where they were', await waitFor(() => h.locator('[data-reading-heading]').textContent().then((t) => t === 'Sea stories').catch(() => false)))
  await h.locator('[data-reading-filters] [data-reading-filter="finished"]').click()
  const spread = await waitFor(() => count('[data-reading-year]').then((n) => n === 1))
  const year = await h.evaluate(() => {
    const box = document.querySelector('[data-reading-year]')
    const months = [...document.querySelectorAll('[data-reading-month]')]
    const now = new Date()
    return {
      year: Number(box?.getAttribute('data-reading-year')), total: Number(box?.getAttribute('data-reading-year-count')), months: months.length,
      // It opens on a book: the first month shown holds one, and a cover stands in sight without scrolling (15 Dec: eight
      // blank months led the view, the year's books below them out of sight).
      firstHolds: Number(months[0]?.getAttribute('data-books') ?? 0) > 0,
      coverSeen: [...document.querySelectorAll('[data-reading-year] [data-reading-year-book]')].some((one) => { const r = one.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0 && r.height > 0 }),
      covers: document.querySelectorAll('[data-reading-year] [data-reading-year-book]').length,
      // Three covers stand in a month at most; the month's own count says how many more.
      standing: months.reduce((sum, one) => sum + Math.min(3, Number(one.getAttribute('data-books'))), 0),
      held: months.reduce((sum, one) => sum + Number(one.getAttribute('data-books')), 0),
      ahead: months.filter((one) => Number(one.getAttribute('data-reading-month')) > now.getMonth() + 1 && Number(one.getAttribute('data-books')) > 0).length,
      thisYear: now.getFullYear()
    }
  })
  check('"Finished" opens on this year\'s spread: it opens on a month with a book, a cover in sight, the count of books finished this year, that many covers, none ahead of today', spread && year.year === year.thisYear && year.firstHolds && year.coverSeen && year.total > 0 && year.held === year.total && year.covers === year.standing && year.ahead === 0, JSON.stringify(year))
  await shot('year')

  // 8. Opens a PDF from the shelf's "PDFs" and marks their place with ⌘D: the page's small picture in the rail shows the
  // ribbon too, small (the owner, 14 Dec: "why doesnt the thumbnail also indicate the book mark? tiny and subtly though").
  // A PDF, never Moby-Dick: the sandbox's Moby-Dick is an EPUB, whose reader has no ribbon and no thumbnails (round 2,
  // 14 Dec: the step ran in its reader and could never pass).
  await h.locator('[data-reading-filters] [data-reading-filter="pdfs"]').click()
  check('"PDFs" leaves only PDFs, at least one', await waitFor(() => count('[data-reading-book]').then((n) => n > 0)))
  const pdf = await h.locator('[data-reading-book]').first().getAttribute('data-reading-book')
  // A force click on the cover (the trackpad's hard press) opens it over the page, as it does on any card (the owner,
  // 14 Dec: "why dsnt force click open little hali"): it only picked the book, its click being the cover's plain one.
  // The page never hears a force click; main tells it (native/glass.mm), so the probe says it as main does, mid-press.
  const cover = await h.locator(`[data-reading-book="${pdf}"] [data-reading-cover]`).boundingBox()
  if (cover) {
    await h.mouse.move(cover.x + cover.width / 2, cover.y + cover.height / 2)
    await h.mouse.down()
    await electron.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((one) => one.webContents.getURL().includes('view=home'))?.webContents.send('force:click'))
    await wait(120)
    await h.mouse.up()
  }
  const over = await waitFor(() => h.evaluate(() => !!document.querySelector('[data-over-page] .pdf-reader')), 8000)
  check('a force click on a cover opens the book over the page, not only its details', !!cover && over, JSON.stringify({ cover: !!cover, over, picked: await count(`[data-reading-panel="${pdf}"]`) }))
  await h.keyboard.press('Escape')
  await waitFor(() => count('[data-over-page]').then((n) => n === 0), 4000)
  await wait(400)
  // Rested on, then slid across, a book's cover turns its pages in place, as on Home (the owner, 16 Dec: "why do the books
  // on the books page not have the same hover to seek like the others?"); left, the cover is back.
  {
    const face = await h.locator(`[data-reading-book="${pdf}"] .pdf-book-face`).boundingBox()
    // Come to it from outside: the pointer was still on it from the force click above, so the move here was itself a slide.
    await h.mouse.move(5, 5); await wait(400)
    await h.mouse.move(face.x + face.width * 0.2, face.y + face.height / 2); await wait(2200)
    const said = () => h.evaluate((src) => document.querySelector(`[data-reading-book="${CSS.escape(src)}"] [data-pdf-scrub-page]`)?.textContent?.trim() ?? null, pdf)
    const before = await said()
    await h.mouse.move(face.x + face.width * 0.5, face.y + face.height / 2, { steps: 6 })
    const middle = (await waitFor(said, 6000)) && (await said())
    await h.mouse.move(face.x + face.width * 0.95, face.y + face.height / 2, { steps: 6 }); await wait(900)
    const far = await said()
    if (SHOTS) await h.screenshot({ path: join(SHOTS, 'books-cover-turned.png') })
    await h.mouse.move(5, 5); await wait(400)
    check('a cover on the Books page rested on and slid across turns its pages in place, and is a cover again once left', before === null && !!middle && !!far && far !== middle && (await said()) === null, JSON.stringify({ before, middle, far, after: await said() }))
  }
  await pickBook(pdf)
  await waitFor(() => count(`[data-reading-panel="${pdf}"]`).then((n) => n === 1))
  await wait(500)
  // Its panel: the cover fills the panel's width (the owner, 14 Dec: "whly doesnt it fill the width"), and the page strip
  // is back under the buttons, thin strokes for its pages, as Files' book panel had it (the owner, 14 Dec: "why did you
  // lose the seek"); pointed at, it names a page.
  const room = await h.evaluate(() => {
    const scroll = document.querySelector('[data-reading-panel] .reading-panel-scroll')
    const box = document.querySelector('[data-reading-panel] [data-reading-cover]')
    const cover = box?.getBoundingClientRect()
    const img = box?.querySelector('img')
    if (!scroll || !cover || !img?.naturalWidth) return null
    const style = getComputedStyle(scroll)
    // Its own shape: the picture as drawn is the panel's width and the picture's height for it, with no room kept above.
    return { inner: Math.round(scroll.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)), cover: Math.round(cover.width), tall: Math.round(cover.height), own: Math.round((cover.width * img.naturalHeight) / img.naturalWidth), drawn: Math.round(img.getBoundingClientRect().height) }
  })
  check('the panel\'s cover fills its width, in its own shape, with no empty room above it', !!room && room.cover >= room.inner - 1 && Math.abs(room.tall - room.own) <= 2 && Math.abs(room.drawn - room.own) <= 2, JSON.stringify(room))
  const strip = h.locator('[data-reading-panel] [data-page-bar] .book-bar-strip')
  // Under the cover and its buttons: scrolled to in the panel, as a person does (the cover fills the width now).
  if (await strip.count()) await strip.scrollIntoViewIfNeeded()
  await h.waitForTimeout(500)
  const stripBox = (await strip.count()) ? await strip.boundingBox() : null
  if (stripBox) await h.mouse.move(stripBox.x + stripBox.width / 3, stripBox.y + stripBox.height / 2)
  const named = stripBox ? await waitFor(() => h.evaluate(() => /p\. \d+/.test(document.querySelector('[data-reading-panel] [data-page-bar] .book-bar-strip')?.textContent ?? '')), 3000) : false
  check('the panel has the page strip, and pointing along it names a page', !!stripBox && stripBox.width > 100 && named, JSON.stringify({ stripBox, named }))
  await shot('panel')
  await h.mouse.move(10, 10)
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
  // The View menu's PDF rows act only with a PDF open (the owner, 17 Dec: "“Continuous Scroll”, “Single Page”, “Two
  // Pages” and “Read the Page Again” do nothing unless a PDF or web page is open"): live here, greyed once Settings has
  // taken the PDF's place below. Read as macOS draws them, from the menu itself.
  const viewRows = () => electron.evaluate(({ Menu }) => {
    const find = (items, label) => { for (const item of items) { if (item.label === label) return item; const deeper = item.submenu && find(item.submenu.items, label); if (deeper) return deeper } }
    const items = Menu.getApplicationMenu()?.items ?? []
    return { twoPages: find(items, 'Two Pages')?.enabled ?? null, readAgain: find(items, 'Read the Page Again')?.enabled ?? null }
  })
  const withPdf = await viewRows()

  // 9. Finds “Suggest a genre for books” in Settings on to start (the owner, 16 Dec: "turn it on by default"), goes back to Books and picks The Communist
  // Manifesto, the one book on the shelf they never gave a genre: its details show Hal AI's guess (the stand-in's,
  // HALIGTREE_QA_GENRE) set apart as app-made, labelled “Suggested”, never as its genre; one press on “Use it” makes it
  // the book's own genre, and the guess is gone.
  await h.keyboard.press('Escape')
  await electron.evaluate(({ Menu }) => {
    const find = (items) => { for (const item of items) { if (item.label === 'Settings…') return item; const deeper = item.submenu && find(item.submenu.items); if (deeper) return deeper } }
    find(Menu.getApplicationMenu()?.items ?? [])?.click()
  })
  // Settings opens on “Your book”; the switch is in Writing's part, under “Books”, never in Review's, where it sat among
  // cards and grades with nothing to do with them (the owner, 16 Dec: "not sure what this is doing under 'review'").
  const writingPart = h.locator('[data-section="Writing"]').first()
  if (await waitFor(() => writingPart.count().then((n) => n === 1), 8000)) await writingPart.click()
  const genreSwitch = h.locator('[data-setting-title="Suggest a genre for books"] [role="switch"]').first()
  const offered = await waitFor(() => genreSwitch.count().then((n) => n === 1), 8000)
  const home = await h.evaluate(() => document.querySelector('[data-setting-title="Suggest a genre for books"]')?.closest('[data-group]')?.getAttribute('data-group') ?? null)
  const noPdf = { ...(await viewRows()), pdfs: await count('.pdf-reader .pdf-page') }
  check('View › “Two Pages” acts while a PDF is open and is greyed once none is; “Read the Page Again” is greyed with no web page', withPdf.twoPages === true && noPdf.pdfs === 0 && noPdf.twoPages === false && noPdf.readAgain === false, JSON.stringify({ withPdf, noPdf }))
  check('“Suggest a genre for books” sits under Writing › Books, not among Review’s cards', home === 'Books', JSON.stringify({ home }))
  check('Settings has “Suggest a genre for books”, on to start', offered && (await genreSwitch.getAttribute('aria-checked')) === 'true', JSON.stringify({ offered, checked: offered ? await genreSwitch.getAttribute('aria-checked') : null }))
  await h.keyboard.press('Meta+k')
  await wait(600)
  await h.keyboard.type('Books', { delay: 40 })
  await wait(400)
  await h.keyboard.press('Enter')
  await waitFor(onPage)
  await h.locator('[data-reading-filters] [data-reading-filter="all"]').click()
  const manifesto = h.locator('[data-reading-book]', { hasText: 'Communist Manifesto' }).first()
  await waitFor(() => manifesto.count().then((n) => n === 1))
  const manifestoSrc = await manifesto.getAttribute('data-reading-book')
  await manifesto.click()
  await waitFor(() => count(`[data-reading-panel="${manifestoSrc}"]`).then((n) => n === 1))
  const guessed = () => h.evaluate(() => {
    const panel = document.querySelector('[data-reading-panel]')
    const guess = panel?.querySelector('[data-reading-suggested]')
    const words = guess?.querySelector('.italic')
    return {
      guess: guess?.getAttribute('data-reading-suggested') ?? null,
      said: guess?.textContent ?? '',
      // Set apart: its own quiet panel behind it, the genre in italic, never the panel's own ink.
      apart: !!guess && getComputedStyle(guess).backgroundColor !== 'rgba(0, 0, 0, 0)' && !!words && getComputedStyle(words).fontStyle === 'italic',
      own: panel?.querySelector('[data-reading-genre]')?.getAttribute('data-reading-genre') ?? null
    }
  })
  const before = await waitFor(() => guessed().then((one) => one.guess === 'Political philosophy'), 15000)
  const seen = await guessed()
  check('a book with no genre shows Hal AI\'s guess, labelled “Suggested”, set apart, and not as its genre', before && /Suggested/.test(seen.said) && seen.apart && seen.own === null, JSON.stringify(seen))
  await shot('genre-guess')
  if (before) await h.locator('[data-reading-panel] [data-reading-take-genre]').click()
  const taken = await waitFor(() => guessed().then((one) => one.own === 'Political philosophy' && one.guess === null), 5000)
  check('one press on “Use it” makes it the book\'s own genre, and the guess is gone', taken, JSON.stringify(await guessed()))

  // 9b. Turns on “Set the genre for me” in Settings (off to start), back in Books clears Dracula's genre (“Gothic”, a
  // wrong shelf to them): Hal AI writes its genre as Dracula's own, marked “Set by Hal AI”, while Frankenstein keeps the
  // “Gothic” they gave it and the Manifesto keeps the genre they took (the owner, 16 Dec: "does it itself if book / doc
  // has no genre"). Without the fix the cleared genre stays empty, or only a guess is offered.
  await h.keyboard.press('Escape')
  await electron.evaluate(({ Menu }) => {
    const find = (items) => { for (const item of items) { if (item.label === 'Settings…') return item; const deeper = item.submenu && find(item.submenu.items); if (deeper) return deeper } }
    find(Menu.getApplicationMenu()?.items ?? [])?.click()
  })
  const writingAgain = h.locator('[data-section="Writing"]').first()
  if (await waitFor(() => writingAgain.count().then((n) => n === 1), 8000)) await writingAgain.click()
  const forMe = h.locator('[data-setting-title="Set the genre for me"] [role="switch"]').first()
  const forMeThere = await waitFor(() => forMe.count().then((n) => n === 1), 8000)
  check('Settings has “Set the genre for me”, off to start, under the suggestion', forMeThere && (await forMe.getAttribute('aria-checked')) === 'false', JSON.stringify({ forMeThere }))
  if (forMeThere) await forMe.click()
  await waitFor(() => forMe.getAttribute('aria-checked').then((v) => v === 'true').catch(() => false), 3000)
  await h.keyboard.press('Meta+k')
  await wait(600)
  await h.keyboard.type('Books', { delay: 40 })
  await wait(400)
  await h.keyboard.press('Enter')
  await waitFor(onPage)
  await h.locator('[data-reading-filters] [data-reading-filter="all"]').click()
  const genreOf = async (title) => {
    const cover = h.locator('[data-reading-book]', { hasText: title }).first()
    const src = await cover.getAttribute('data-reading-book')
    await cover.click()
    await waitFor(() => count(`[data-reading-panel="${src}"]`).then((n) => n === 1))
    return h.evaluate(() => {
      const panel = document.querySelector('[data-reading-panel]')
      return { own: panel?.querySelector('[data-reading-genre]')?.getAttribute('data-reading-genre') ?? null, byApp: panel?.querySelector('[data-reading-genre-by-app]')?.getAttribute('data-reading-genre-by-app') ?? null, add: !!panel?.querySelector('[data-reading-genre-add]') }
    })
  }
  const draculaWas = await genreOf('Dracula')
  await h.locator('[data-reading-panel] [data-reading-genre]').first().click()
  await h.keyboard.press('Backspace')
  await h.keyboard.press('Enter')
  const filled = await waitFor(() => genreOf('Dracula').then((one) => one.byApp === 'Political philosophy' && one.own === 'Political philosophy'), 15000)
  const dracula = await genreOf('Dracula')
  await shot('genre-set-by-app')
  const frankenstein = await genreOf('Frankenstein')
  const manifestoNow = await genreOf('Communist Manifesto')
  check('“Set the genre for me” fills a cleared genre with Hal AI\'s, marked as set by it, and never changes one already set', draculaWas.own === 'Gothic' && filled && frankenstein.own === 'Gothic' && !frankenstein.byApp && manifestoNow.own === 'Political philosophy' && !manifestoNow.byApp, JSON.stringify({ draculaWas, dracula, frankenstein, manifestoNow }))

  // 9c. Narrows the shelf by a genre: the list shows only genres some book has, each with its count, under “All”; the
  // Manifesto's and Dracula's genre shows those two books and no other.
  const genreRows = await h.evaluate(() => [...document.querySelectorAll('[data-reading-filters] [data-reading-filter]')].map((one) => ({ id: one.getAttribute('data-reading-filter'), n: Number(one.textContent?.match(/[\d,]+$/)?.[0]?.replace(/,/g, '') ?? -1) })))
  const shelfGenres = genreRows.filter((one) => one.id?.startsWith('g:'))
  const political = shelfGenres.find((one) => one.id === 'g:Political philosophy')
  await h.locator('[data-reading-filters] [data-reading-filter="g:Political philosophy"]').click()
  const narrowed = await waitFor(() => h.evaluate(() => document.querySelector('[data-reading-heading]')?.textContent === 'Political philosophy'), 3000)
  const inGenre = await h.evaluate(() => [...document.querySelectorAll('[data-reading-grid] [data-reading-book]')].map((one) => one.textContent ?? ''))
  await shot('genre-filter')
  check('a genre in the filter list narrows the shelf to its books, its count beside it, “All” first and no empty genre listed', genreRows[0]?.id === 'all' && !shelfGenres.some((one) => one.id === 'g:Gothic' && one.n !== 1) && political?.n === 2 && narrowed && inGenre.length === 2 && inGenre.some((t) => t.includes('Dracula')) && inGenre.some((t) => t.includes('Communist Manifesto')), JSON.stringify({ shelfGenres, narrowed, shown: inGenre.map((t) => t.slice(0, 30)) }))
  await h.locator('[data-reading-filters] [data-reading-filter="all"]').click()

  // 9d. Takes Hal AI's genre back from Dracula's details with “Not this”: it has none, and Hal AI does not fill it again.
  await genreOf('Dracula')
  await h.locator('[data-reading-panel] [data-reading-unset-genre]').click()
  await waitFor(() => genreOf('Dracula').then((one) => one.add), 5000)
  await wait(1500)
  const back = await genreOf('Dracula')
  check('“Not this” takes Hal AI\'s genre away and it is not set again', back.add && !back.own && !back.byApp, JSON.stringify(back))

  // 10. Splits the page with ⌥⌘\ (Books again beside itself, each in half the window, its covers stacked under the
  // filter row), and in the new half goes to the Journal and back to Books: every frame from the press on is already the
  // shelf, no cover ever drawn across the whole side. The covers' side was as wide as its heading at first, so one cover
  // stood across and filled the pane at its picture's own size, then shrank to the grid (the owner, 15 Dec, Books in one
  // half of a split: "why are the books briefly blown out of size").
  await h.keyboard.press('Escape')
  await h.evaluate(() => document.activeElement?.blur?.())
  // The half Books was in, from the press on: once at its new width its covers are drawn at their size in that frame and
  // every one after, never laid out three across, then two, then grown back as its room glided (the owner, 16 Dec:
  // "books still get blown out of proportion briefly, when splitting").
  await h.evaluate(() => {
    window.__stayFrames = []
    let left = 120
    // Read just after each frame is painted (a task queued from the frame's own callback), so a state laid out inside a
    // frame and put right before its paint, never seen, is not counted.
    const step = () => setTimeout(() => {
      const pane = document.querySelector('[data-split-area] [data-pane]')
      const side = pane?.querySelector('[data-reading-page] .reading-side')
      const cover = pane?.querySelector('[data-reading-cover]')
      if (side && cover) window.__stayFrames.push({ side: side.clientWidth, cover: Math.round(cover.getBoundingClientRect().width) })
      if (--left > 0) requestAnimationFrame(step)
    }, 0)
    requestAnimationFrame(step)
  })
  await wait(150)
  await h.keyboard.press('Alt+Meta+Backslash')
  await wait(2200)
  const stay = await h.evaluate(() => window.__stayFrames)
  const last = stay.at(-1)
  const halved = stay.filter((one) => last && one.side === last.side)
  const swings = halved.filter((one) => Math.abs(one.cover - last.cover) > 2)
  check('Splitting beside Books: its half lays its covers out at their new size at once, the same in every frame', !!last && stay[0]?.side > last.side && halved.length > 5 && swings.length === 0, JSON.stringify({ frames: stay.length, at: halved.length, last, swings: swings.slice(0, 6) }))
  const panes = () => h.evaluate(() => document.querySelectorAll('[data-split-area] [data-pane]').length)
  const split = await waitFor(() => panes().then((n) => n === 2), 5000)
  // The new half, in front, is the last: only it is read, as the other half's Books stays as it was.
  const inNew = () => h.evaluate(() => { const all = document.querySelectorAll('[data-split-area] [data-pane]'); return !!all[all.length - 1]?.querySelector('[data-reading-page]') })
  await waitFor(inNew, 5000)
  const goTo = async (name) => { await h.keyboard.press('Meta+k'); await wait(600); await h.keyboard.type(name, { delay: 40 }); await wait(400); await h.keyboard.press('Enter') }
  await goTo('Journal')
  await waitFor(() => inNew().then((on) => !on))
  await wait(600)
  // Every frame, at most 240, from before the press: the widest cover in the new half against its covers' side.
  await h.evaluate(() => {
    window.__coverFrames = []
    let left = 240
    const step = () => {
      const all = document.querySelectorAll('[data-split-area] [data-pane]')
      const pane = all[all.length - 1]
      const side = pane?.querySelector('[data-reading-page] .reading-side')
      const widest = Math.max(0, ...[...(pane?.querySelectorAll('[data-reading-cover]') ?? [])].map((one) => one.getBoundingClientRect().width))
      if (side && widest) window.__coverFrames.push({ side: Math.round(side.clientWidth), widest: Math.round(widest) })
      if (--left > 0) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  })
  await goTo('Books')
  await waitFor(inNew)
  await wait(2500)
  const frames = await h.evaluate(() => window.__coverFrames)
  const blown = frames.filter((one) => one.widest > one.side * 0.5)
  // Stacked, the filter list over the covers, as in the owner's half: else this proves nothing.
  const stacked = await h.evaluate(() => { const all = document.querySelectorAll('[data-split-area] [data-pane]'); const books = all[all.length - 1]?.querySelector('[data-reading-all]'); return !!books && getComputedStyle(books).flexDirection === 'column' })
  check('Books in one half of a split, left and come back to: no frame draws a cover across the whole side, the first frame is the shelf', split && stacked && frames.length > 5 && blown.length === 0, JSON.stringify({ split, stacked, frames: frames.length, blown: blown.slice(0, 3), last: frames.at(-1) }))

  // Last, since it empties the shelf: bins every book from its right-click, and the last one from its own details' “…”.
  // The page turns into its example shelf in one change (the owner, 19 Dec: "the page is also glitchy when you delete the
  // last book and it goes back to place holders"): read every 50 ms, no frame is without covers (the last real one fading
  // as the examples fade in), the heading never moves while it is there, the panel goes, and the examples end up shown.
  {
    const page = () => h.locator('[data-reading-page]').last()
    await goTo('Books')
    await waitFor(() => page().locator('[data-reading-grid] [data-reading-book]').count().then((n) => n > 0), 6000)
    if (await page().locator('[data-reading-filter="all"]').count()) await page().locator('[data-reading-filter="all"]').first().click()
    // A panel left open from before is put away first, so it lies over no cover while they are binned.
    if (await count('[data-reading-panel]')) (await h.keyboard.press('Escape'), await waitFor(() => count('[data-reading-panel]').then((n) => n === 0), 3000))
    await wait(500)
    // The shelf draws only the lines in view, so the first cover drawn is binned each time, until one book is left.
    const total = () => page().locator('[data-reading-filter="all"]').first().textContent().then((t) => Number(/([\d,]+)\s*$/.exec(t ?? '')?.[1]?.replace(/,/g, '') ?? NaN)).catch(() => NaN)
    const held = []
    const binRow = () => h.locator('[role="menu"] [role="menuitem"]').filter({ hasText: /^Move to the Bin/ }).first()
    for (let turn = 0; turn < 40 && (await total()) > 1; turn++) {
      const src = (await page().locator('[data-reading-grid] [data-reading-book]').evaluateAll((list) => list.map((one) => one.getAttribute('data-reading-book')))).find((one) => !held.includes(one))
      if (!src) break
      const was = await total()
      await page().locator(`[data-reading-grid] [data-reading-book="${src}"]`).first().click({ button: 'right' })
      await wait(300)
      if (await binRow().isEnabled().catch(() => false)) (await binRow().click(), await waitFor(() => total().then((n) => n < was), 4000))
      else (held.push(src), await h.keyboard.press('Escape'))
      await wait(300)
    }
    const left = await total()
    const lastSrc = await page().locator('[data-reading-grid] [data-reading-book]').first().getAttribute('data-reading-book').catch(() => null)
    if (!(await count(`[data-reading-panel="${lastSrc}"]`))) await page().locator(`[data-reading-book="${lastSrc}"]`).first().click()
    await waitFor(() => count(`[data-reading-panel="${lastSrc}"]`).then((n) => n === 1), 4000)
    await wait(600)
    const headingAt = await h.evaluate(() => { const all = document.querySelectorAll('[data-reading-page]'); const r = all[all.length - 1]?.querySelector('.reading-heading')?.getBoundingClientRect(); return r ? [Math.round(r.left), Math.round(r.top)] : null })
    await h.evaluate(() => {
      window.__emptyFrames = []
      let left = 40
      const step = () => {
        const all = document.querySelectorAll('[data-reading-page]'); const root = all[all.length - 1]
        const heading = root?.querySelector('.reading-heading')?.getBoundingClientRect()
        window.__emptyFrames.push({ covers: root ? [...root.querySelectorAll('[data-reading-book]')].filter((one) => one.getBoundingClientRect().width > 0).length : 0, heading: heading ? [Math.round(heading.left), Math.round(heading.top)] : null, panel: !!root?.querySelector('[data-reading-panel]'), example: !!root?.querySelector('[data-example] [data-reading-book]') })
        if (--left > 0) setTimeout(step, 50)
      }
      setTimeout(step, 0)
    })
    await page().locator('[data-reading-panel] [data-reading-more]').first().click()
    await wait(300)
    const lastBinnable = await binRow().isEnabled().catch(() => false)
    if (lastBinnable) await binRow().click()
    else await h.keyboard.press('Escape')
    await wait(2300)
    const frames = await h.evaluate(() => window.__emptyFrames)
    const blank = frames.filter((one) => one.covers === 0)
    const moved = frames.filter((one) => one.heading && headingAt && (Math.abs(one.heading[0] - headingAt[0]) > 1 || Math.abs(one.heading[1] - headingAt[1]) > 1))
    const end = frames.at(-1)
    await shot('emptied')
    check('the last book binned from its details turns Books into its example shelf in one change: no blank frame, the heading never moves, the panel goes, the examples are shown',
      held.length === 0 && left === 1 && lastBinnable && frames.length > 10 && blank.length === 0 && moved.length === 0 && !!end && !end.panel && end.example,
      JSON.stringify({ held, left, lastBinnable, frames: frames.length, blank: blank.length, moved: moved.slice(0, 3), headingAt, end }))
  }
} catch (error) {
  check('the journey ran to its end', false, String(error?.message ?? error).slice(0, 300))
} finally {
  await close()
}
done()
