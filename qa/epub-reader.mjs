// A first-timer reads an EPUB in Haligtree (the owner, 5 Dec: "go on epub"): they add a book to Files, find it under
// Reading and open it. The book opens in the reader, set in type on pages, with "p. N of M" counted for the whole book.
// They press the arrow keys and the page moves on (the count goes up, then back), two quick swipes scroll on down the
// book, and a click near a page's edge changes nothing.
// They double-click a word and press H: it is kept as a highlight by its place in the book (a CFI) and drawn.
// They leave the book and open it again from Files: it opens on the same page, the highlight still drawn there, and
// Details lists it. The contents take them to the last fable on the page its row says, and a link to the highlight's
// place (as a note keeps one) opens the book on its page again. Real pointer and keys throughout; the book's own page
// lives in a frame, found by its blob: address.
// In Scroll (the layout a book opens in), the cover and the page after it are two sheets with the desk between them, as
// a PDF's pages are; the whole cover shows on its sheet, fitted and centred; and one throw of the wheel past the cover lands the bar on p. 2.
// The book is made here: a cover and three short chapters of Aesop's fables (public domain), zipped as an EPUB 3 with fflate.
//   qa/run-one.sh out-x epub-reader            QA_SHOTS=/tmp/shots for light and dark frames
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { strToU8, zipSync } from 'fflate'
import { sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'

const { check, done } = checks()
const SHOTS = process.env.QA_SHOTS

const FABLES = [
  ['The Fox and the Grapes', 'A hungry Fox saw some fine bunches of Grapes hanging from a vine that was trained along a high trellis, and did his best to reach them by jumping as high as he could into the air. But it was all in vain, for they were just out of reach: so he gave up trying, and walked away with an air of dignity and unconcern, remarking, "I thought those Grapes were ripe, but I see now they are quite sour."'],
  ['The Hare and the Tortoise', 'A Hare was one day making fun of a Tortoise for being so slow upon his feet. "Wait a bit," said the Tortoise; "I\'ll run a race with you, and I\'ll wager that I win." "Oh, well," replied the Hare, who was much amused at the idea, "let\'s try and see"; and it was soon agreed that the fox should set a course for them, and be the judge. Slow and steady wins the race.'],
  ['The Lion and the Mouse', 'A Lion asleep in his lair was waked up by a Mouse running over his face. Losing his temper he seized it with his paw and was about to kill it. The Mouse, terrified, piteously entreated him to spare its life. "Please let me go," it cried, "and one day I will repay you for your kindness." Little friends may prove great friends.'],
]
function makeBook(path) {
  const chapter = ([title, words], n) => `<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>${title}</title></head><body><section epub:type="chapter"><h2 id="c${n}">${title}</h2>${Array.from({ length: 24 }, () => `<p>${words}</p>`).join('')}</section></body></html>`
  const files = {
    mimetype: [strToU8('application/epub+zip'), { level: 0 }],
    'META-INF/container.xml': strToU8('<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'),
    'OEBPS/content.opf': strToU8(`<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">aesop-qa</dc:identifier><dc:title>Fables of Aesop</dc:title><dc:creator>Aesop</dc:creator><dc:language>en</dc:language><meta property="dcterms:modified">2026-12-05T00:00:00Z</meta></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="cover" href="cover.xhtml" media-type="application/xhtml+xml"/><item id="cover-css" href="cover.css" media-type="text/css"/><item id="cover-art" href="cover.svg" media-type="image/svg+xml" properties="cover-image"/>${FABLES.map((_, n) => `<item id="c${n}" href="c${n}.xhtml" media-type="application/xhtml+xml"/>`).join('')}</manifest><spine><itemref idref="cover"/>${FABLES.map((_, n) => `<itemref idref="c${n}"/>`).join('')}</spine></package>`),
    // A cover as a shop's book has one (Ten Caesars, Simon & Schuster): a box set 98vh tall in the book's own style, its
    // picture 100% of that, alone in its file. The picture's title is at its top, as a real cover's is.
    'OEBPS/cover.css': strToU8('.fp { margin: 0; height: 98vh; text-align: center; } .fp img { margin: 0; height: 100%; }'),
    'OEBPS/cover.svg': strToU8('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="900" viewBox="0 0 600 900"><rect width="600" height="900" fill="#7a4a1c"/><text x="300" y="130" font-size="72" text-anchor="middle" fill="#f4ecdb">AESOP</text><text x="300" y="820" font-size="40" text-anchor="middle" fill="#f4ecdb">Fables</text></svg>'),
    'OEBPS/cover.xhtml': strToU8('<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>Cover</title><link href="cover.css" rel="stylesheet" type="text/css"/></head><body><div class="fp"><img class="cover" alt="Cover" src="cover.svg"/></div></body></html>'),
    'OEBPS/nav.xhtml': strToU8(`<?xml version="1.0"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>Contents</title></head><body><nav epub:type="toc"><ol>${FABLES.map(([title], n) => `<li><a href="c${n}.xhtml">${title}</a></li>`).join('')}</ol></nav></body></html>`),
    ...Object.fromEntries(FABLES.map((one, n) => [`OEBPS/c${n}.xhtml`, strToU8(chapter(one, n))])),
  }
  writeFileSync(path, zipSync(files))
}

const here = mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), 'epub-reader-'))
const file = join(here, 'Fables of Aesop.epub')
makeBook(file)

const c = await sandbox({ width: 1440, height: 900 })
const { h, v, go } = c
const pageNow = () => h.evaluate(() => Number(document.querySelector('[data-epub-page]')?.getAttribute('data-epub-page') ?? 0))
/** The chapter's page on screen: a frame of the book's (blob:) with words in it, under the middle of the sheet. */
const bookFrame = async () => {
  const sheet = await h.locator('[data-epub-pages]').boundingBox()
  for (const one of h.frames()) {
    if (!one.url().startsWith('blob:') || !(await one.locator('p').count().catch(() => 0))) continue
    const at = await (await one.frameElement()).boundingBox()
    if (at && at.y < sheet.y + sheet.height / 2 && at.y + at.height > sheet.y + sheet.height / 2) return one
  }
  return null
}
const openFromFiles = async (src) => {
  await go('media')
  await h.locator('[data-page=media] [data-media-kinds]').getByText('Reading', { exact: true }).first().click()
  await h.waitForTimeout(800)
  await h.locator(`[data-library] [data-book="${src}"]`).click()
  await h.locator('[data-epub-reader][data-ready]').waitFor({ timeout: 15000 })
  await h.waitForFunction(() => Number(document.querySelector('[data-epub-page]')?.getAttribute('data-epub-page')) > 0, null, { timeout: 10000 })
}
try {
  await v('settings:set', { sounds: false, hintRate: 0, countIn: false }).catch(() => {})
  const told = await h.evaluate((path) => window.api.haligtree('media:add', [{ path }]), file)
  const book = told.added?.[0]
  check('the book went into Files', !!book, JSON.stringify(told).slice(0, 200))
  await openFromFiles(book.src)
  const bar = await h.locator('.pdf-reader-bar').innerText()
  check('it opens in the reader, its title on the bar', /Fables of Aesop/.test(bar), bar.slice(0, 120))
  check('no "Open in its app" in the way', !(await h.locator('[data-file-look-open]').count()))
  const opened = await pageNow()
  const total = await h.evaluate(() => /of ([\d,]+)/.exec(document.querySelector('.epub-reader-page .pdf-reader-of')?.textContent ?? '')?.[1] ?? '')
  check('the bar says "p. N of M", counted for the whole book', opened >= 1 && Number(total.replace(/,/g, '')) > opened, `p. ${opened} of ${total}`)
  if (SHOTS) await c.both(`${SHOTS}/epub-open`)

  // The owner, 6 Dec: "stuck in scrollable first page... shouldnt these be 2 seperate pages...?" In Scroll the cover is
  // a sheet of its own and the next page another, the desk's gap between them; one throw of the wheel past the cover
  // brings p. 2 to the top and the bar says so.
  const sheetsNow = () => h.evaluate(() => document.querySelector('[data-epub-pages] foliate-view:not(.epub-reader-quiet)')?.renderer?.sheetsShown ?? [])
  await h.waitForFunction(() => (document.querySelector('[data-epub-pages] foliate-view:not(.epub-reader-quiet)')?.renderer?.sheetsShown ?? []).filter((one) => one.page).length >= 2, null, { timeout: 10000 }).catch(() => {})
  const two = await sheetsNow()
  check('in Scroll, the cover and the next page are two sheets, the desk between them', opened === 1 && two.length >= 2 && two[0].page === 1 && two[1].page === 2 && two[1].top - (two[0].top + two[0].height) >= 8, JSON.stringify(two))
  // An everyday reader opens a new book and sees its whole cover (the owner, 6 Dec, Ten Caesars: only the cover's lower
  // half showed, its title gone above the sheet, and an empty page under it). The picture lies inside the cover's
  // sheet, top to bottom, fitted to it (most of its height) and centred across it, as Apple Books shows a cover.
  let art = null
  for (const one of h.frames()) {
    if (!one.url().startsWith('blob:') || !(await one.locator('img.cover').count().catch(() => 0))) continue
    const at = await (await one.frameElement()).boundingBox()
    const img = await one.locator('img.cover').evaluate((el) => { const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: b.height } })
    art = { top: at.y + img.y, bottom: at.y + img.y + img.height, middle: at.x + img.x + img.width / 2 }
  }
  const coverSheet = two.find((one) => one.page === 1)
  check('the whole cover shows on its sheet, fitted and centred, nothing cut off and no empty page under it',
    !!art && !!coverSheet && art.top >= coverSheet.top - 1 && art.bottom <= coverSheet.top + coverSheet.height + 1
      && art.bottom - art.top >= coverSheet.height * 0.8 && Math.abs(art.middle - (coverSheet.left + coverSheet.width / 2)) < 4,
    JSON.stringify({ art, coverSheet }))
  if (SHOTS) await c.both(`${SHOTS}/epub-cover`)
  const desk = await h.locator('[data-epub-pages]').boundingBox()
  await h.mouse.move(desk.x + desk.width / 2, desk.y + desk.height / 2)
  for (const d of [10, 30, 60, 90, 110, 120, 110, 90, 70, 50, 35, 25, 15, 10, 6, 3]) (await h.mouse.wheel(0, d), await h.waitForTimeout(16))
  await h.waitForFunction(() => Number(document.querySelector('[data-epub-page]')?.getAttribute('data-epub-page')) === 2, null, { timeout: 3000 }).catch(() => {})
  check('one throw of the wheel past the cover lands the bar on p. 2', (await pageNow()) === 2, `p. ${await pageNow()}`)
  const first = await pageNow()

  // Turned on by the arrow key, and back.
  await h.locator('[data-epub-pages]').click({ position: { x: 400, y: 300 } })
  await h.keyboard.press('ArrowRight')
  await h.waitForFunction((was) => Number(document.querySelector('[data-epub-page]')?.getAttribute('data-epub-page')) > was, first, { timeout: 5000 }).catch(() => {})
  const turned = await pageNow()
  check('→ turns the page on', turned > first, `p. ${first} to p. ${turned}`)
  await h.keyboard.press('ArrowLeft')
  await h.waitForFunction((was) => Number(document.querySelector('[data-epub-page]')?.getAttribute('data-epub-page')) < was, turned, { timeout: 5000 }).catch(() => {})
  check('← turns it back', (await pageNow()) < turned, `p. ${await pageNow()}`)
  // A power user on keys (the owner, 6 Dec: "doesnt normal pdf reader support gg and G navigation?"): G to the book's
  // last page, g g back to its first, as in the PDF reader. The last page is the bar's count as it is now.
  const last = await h.evaluate(() => Number((/of ([\d,]+)/.exec(document.querySelector('.epub-reader-page .pdf-reader-of')?.textContent ?? '')?.[1] ?? '0').replace(/,/g, '')))
  await h.keyboard.press('Shift+G')
  await h.waitForFunction((to) => Number(document.querySelector('[data-epub-page]')?.getAttribute('data-epub-page')) >= to, last, { timeout: 5000 }).catch(() => {})
  check('G goes to the book\'s last page', last > 1 && (await pageNow()) === last, `p. ${await pageNow()} of ${last}`)
  await h.keyboard.press('g'); await h.keyboard.press('g')
  await h.waitForFunction(() => Number(document.querySelector('[data-epub-page]')?.getAttribute('data-epub-page')) === 1, null, { timeout: 5000 }).catch(() => {})
  check('g g goes back to its first', (await pageNow()) === 1, `p. ${await pageNow()}`)
  // The owner, 6 Dec: "keep consistency with pdf reader". The book is one long page, scrolled as a PDF is: two quick
  // swipes of two fingers (the second starting inside the first one's momentum, as a trackpad sends it) move the words
  // up the screen by as much as the fingers moved, where a swipe used to turn a page or do nothing. The first fable's
  // page is the frame that holds its title (the chapters before and after are frames too).
  const box = await h.locator('[data-epub-pages]').boundingBox()
  await h.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  const fableTop = async () => {
    for (const one of h.frames()) {
      if (!one.url().startsWith('blob:') || !(await one.locator('#c0').count().catch(() => 0))) continue
      return (await (await one.frameElement()).boundingBox())?.y ?? NaN
    }
    return NaN
  }
  // Read once the page rests: ← glides back for a moment after the bar has already changed, and a read taken mid-glide
  // counted that glide against the swipes (149px where they moved 630).
  const resting = async () => {
    let was = await fableTop()
    for (let n = 0; n < 30; n++) {
      await h.waitForTimeout(100)
      const now = await fableTop()
      if (Math.abs(now - was) < 1) return now
      was = now
    }
    return was
  }
  const before = await resting()
  const swipe = async (deltas) => { for (const d of deltas) (await h.mouse.wheel(0, d), await h.waitForTimeout(16)) }
  await swipe([6, 18, 34, 42, 48, 44, 38, 30, 22, 15, 10, 7])
  await swipe([6, 18, 34, 42, 48, 44, 38, 30, 22, 15, 10, 7, 5, 3, 2, 1, 1])
  const after = await resting()
  check('two quick swipes scroll on down the book', before - after > 400, `the words moved up ${Math.round(before - after)}px`)
  // A first-timer clicks near a page's edge, maybe to start picking words there: nothing moves.
  const sheetNow = await h.locator('[data-epub-pages]').boundingBox()
  const stay = await pageNow()
  await h.mouse.click(sheetNow.x + 40, sheetNow.y + sheetNow.height / 2)
  await h.mouse.click(sheetNow.x + sheetNow.width - 40, sheetNow.y + sheetNow.height / 2)
  await h.waitForTimeout(700)
  check('a click near either edge of the page changes nothing', (await pageNow()) === stay, `p. ${stay} to p. ${await pageNow()}`)
  await h.keyboard.press('ArrowRight')
  await h.waitForTimeout(700)
  const reading = await pageNow()

  // A line picked with the pointer, and H.
  const frame = await bookFrame()
  check('the book is drawn in its own page', !!frame)
  const lines = await frame.evaluate(() => {
    // Words of the book's own text (never a link: a footnote's number goes to the footnote), each where the frame draws it.
    const words = []
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let node = walk.nextNode(); node && words.length < 4000; node = walk.nextNode()) {
      if (node.parentElement?.closest('a, h1, h2, h3')) continue
      for (const found of node.textContent.matchAll(/[A-Za-z]{5,}/g)) {
        const range = document.createRange()
        range.setStart(node, found.index)
        range.setEnd(node, found.index + found[0].length)
        const box = range.getBoundingClientRect()
        if (box.width) words.push({ word: box.left + box.width / 2, y: box.top + box.height / 2 })
      }
    }
    return words
  })
  const at = await (await frame.frameElement()).boundingBox()
  const sheet = await h.locator('[data-epub-pages]').boundingBox()
  // The frame is as wide as the whole chapter laid out in columns: the first word well inside the sheet.
  const spot = lines.find((one) => at.x + one.word > sheet.x + sheet.width * 0.25 && at.x + one.word < sheet.x + sheet.width * 0.75 && at.y + one.y > sheet.y + 80 && at.y + one.y < sheet.y + sheet.height - 80)
  check('a line of the book is on the sheet to pick', !!spot)
  // A double-click picks the word under the pointer, as anywhere on the Mac. (A drag across a line picks words too, in
  // this window as on screen, when it starts on a word; the double-click lands on one word for sure, by the same path:
  // the book's own selection, read by the reader.)
  await h.mouse.dblclick(at.x + spot.word, at.y + spot.y)
  await h.waitForFunction(() => document.querySelector('[data-epub-pages]')?.hasAttribute('data-picked'), null, { timeout: 3000 }).catch(() => {})
  check('the double-clicked word is picked', await h.locator('[data-epub-pages][data-picked]').count() === 1)
  await h.keyboard.press('h')
  await h.waitForTimeout(600)
  const marks = await v('pdf:highlights', book.src)
  check('H keeps the picked word as a highlight, by its place in the book', marks.length === 1 && /^epubcfi\(/.test(marks[0].cfi ?? '') && marks[0].quote.length > 1, JSON.stringify(marks).slice(0, 240))
  check('the highlight is drawn on the page', Number(await h.locator('[data-epub-pages]').getAttribute('data-drawn')) >= 1)
  if (SHOTS) await c.both(`${SHOTS}/epub-highlight`)

  // Left, and opened again from Files: the same page, the highlight drawn again, and listed in Details.
  await go('today')
  await h.waitForTimeout(500)
  await openFromFiles(book.src)
  await h.waitForTimeout(800)
  check('it opens again on the page it was left on', (await pageNow()) === reading, `left on p. ${reading}, opened on p. ${await pageNow()}`)
  check('the highlight is still drawn there', Number(await h.locator('[data-epub-pages]').getAttribute('data-drawn')) >= 1)
  if (!(await h.locator('.read-details').count())) await h.locator('.pdf-reader-bar [aria-label="Details"]').click()
  await h.locator('.read-details-mark').first().waitFor({ timeout: 5000 }).catch(() => {})
  check('Details lists the highlight with its page', /^p\. \d+/.test((await h.locator('.read-details-mark-page').first().textContent().catch(() => '')) ?? ''))
  // The contents: the last fable's row says its page, and a click there opens that page, the bar's own count.
  if (!(await h.locator('.pdf-reader-bar [aria-label="Contents"][data-active-state="on"]').count())) await h.locator('.pdf-reader-bar [aria-label="Contents"]').click()
  const row = h.locator('[data-outline-row][data-outline-title="The Lion and the Mouse"]')
  await row.waitFor({ timeout: 5000 })
  // A row shows its page once it is counted where it is drawn (blank till then): wait for the number.
  await h.waitForFunction(() => /\d\s*$/.test(document.querySelector('[data-outline-row][data-outline-title="The Lion and the Mouse"]')?.innerText ?? ''), null, { timeout: 15000 }).catch(() => {})
  const said = Number((await row.innerText()).match(/(\d+)\s*$/)?.[1] ?? 0)
  await row.click()
  // Its page is the one drawn there (with two pages side by side, one of the two).
  const feetNow = () => h.evaluate(() => (document.querySelector('[data-epub-pages]')?.getAttribute('data-feet') ?? '').split(',').map(Number))
  await h.waitForFunction((was) => (document.querySelector('[data-epub-pages]')?.getAttribute('data-feet') ?? '').split(',').map(Number).includes(was), said, { timeout: 5000 }).catch(() => {})
  check('a chapter in the contents opens on the page its row says', said > reading && (await feetNow()).includes(said), `row says p. ${said}, opened on pages ${await feetNow()}`)
  // A link to the place kept in a note (its CFI), followed from anywhere: the book opens on the highlight's page again.
  await go('today')
  await h.waitForTimeout(400)
  await h.evaluate(([src, cfi]) => window.dispatchEvent(new CustomEvent('haligtree:pdf', { detail: { src, name: 'Fables of Aesop.epub', cfi } })), [book.src, marks[0].cfi])
  await h.locator('[data-epub-reader][data-ready]').waitFor({ timeout: 15000 })
  await h.waitForFunction((was) => Number(document.querySelector('[data-epub-page]')?.getAttribute('data-epub-page')) > 0, null, { timeout: 10000 })
  await h.waitForTimeout(600)
  check('a link to the highlight\'s place opens the book on its page', Math.abs((await pageNow()) - marks[0].page) <= 1, `highlight on p. ${marks[0].page}, opened on p. ${await pageNow()}`)
  if (SHOTS) {
    await c.both(`${SHOTS}/epub-reopen-details`)
    await h.locator('[data-reading-settings]').click()
    await h.waitForTimeout(400)
    await c.both(`${SHOTS}/epub-settings`)
    await h.keyboard.press('Escape')
  }
  // The owner, 6 Dec: a book in a narrow pane showed "p. 66 of 296" one word a line, its "p." under the tab. Read in a
  // narrow window, the count stays on one line inside the bar; the book's name gives way instead.
  await c.size(760, 800); await h.waitForTimeout(900)
  const count = await h.evaluate(() => {
    const of = document.querySelector('[data-epub-reader] .pdf-reader-page .pdf-reader-of')?.getBoundingClientRect()
    const bar = document.querySelector('[data-epub-reader] .pdf-reader-bar')?.getBoundingClientRect()
    return of && bar ? { h: Math.round(of.height), top: Math.round(of.top - bar.top), bottom: Math.round(bar.bottom - of.bottom) } : null
  })
  check('in a narrow window the page count stays on one line, inside the bar', !!count && count.h < 24 && count.top >= 0 && count.bottom >= 0, JSON.stringify(count))
  if (SHOTS) await c.both(`${SHOTS}/epub-narrow`)
  check('no page errors', !c.errors.length, c.errors.slice(0, 3).join(' | '))
} finally {
  await c.close()
  rmSync(here, { recursive: true, force: true })
}
done()
