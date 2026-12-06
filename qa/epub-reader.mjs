// A first-timer reads an EPUB in Haligtree (the owner, 5 Dec: "go on epub"): they add a book to Files, find it under
// Reading and open it. The book opens in the reader, set in type on pages, with "p. N of M" counted for the whole book.
// They press the arrow keys and the page turns (the count goes up, then back), then a swipe of two fingers turns it on,
// two quick swipes turn two spreads, and a click near a page's edge turns nothing.
// They double-click a word and press H: it is kept as a highlight by its place in the book (a CFI) and drawn.
// They leave the book and open it again from Files: it opens on the same page, the highlight still drawn there, and
// Details lists it. The contents take them to the last fable on the page its row says, and a link to the highlight's
// place (as a note keeps one) opens the book on its page again. Real pointer and keys throughout; the book's own page
// lives in a frame, found by its blob: address.
// The book is made here: three short chapters of Aesop's fables (public domain), zipped as an EPUB 3 with fflate.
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
    'OEBPS/content.opf': strToU8(`<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">aesop-qa</dc:identifier><dc:title>Fables of Aesop</dc:title><dc:creator>Aesop</dc:creator><dc:language>en</dc:language><meta property="dcterms:modified">2026-12-05T00:00:00Z</meta></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>${FABLES.map((_, n) => `<item id="c${n}" href="c${n}.xhtml" media-type="application/xhtml+xml"/>`).join('')}</manifest><spine>${FABLES.map((_, n) => `<itemref idref="c${n}"/>`).join('')}</spine></package>`),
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
const bookFrame = () => h.frames().find((one) => one.url().startsWith('blob:'))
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
  const first = await pageNow()
  const total = await h.evaluate(() => /of ([\d,]+)/.exec(document.querySelector('.epub-reader-page')?.textContent ?? '')?.[1] ?? '')
  check('the bar says "p. N of M", counted for the whole book', first >= 1 && Number(total.replace(/,/g, '')) > first, `p. ${first} of ${total}`)
  if (SHOTS) await c.both(`${SHOTS}/epub-open`)

  // Turned on by the arrow key, and back.
  await h.locator('[data-epub-pages]').click({ position: { x: 400, y: 300 } })
  await h.keyboard.press('ArrowRight')
  await h.waitForFunction((was) => Number(document.querySelector('[data-epub-page]')?.getAttribute('data-epub-page')) > was, first, { timeout: 5000 }).catch(() => {})
  const turned = await pageNow()
  check('→ turns the page on', turned > first, `p. ${first} to p. ${turned}`)
  await h.keyboard.press('ArrowLeft')
  await h.waitForFunction((was) => Number(document.querySelector('[data-epub-page]')?.getAttribute('data-epub-page')) < was, turned, { timeout: 5000 }).catch(() => {})
  check('← turns it back', (await pageNow()) < turned, `p. ${await pageNow()}`)
  // A swipe of two fingers on the page turns it on once.
  const box = await h.locator('[data-epub-pages]').boundingBox()
  await h.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  const before = await pageNow()
  for (let n = 0; n < 8; n++) await h.mouse.wheel(30, 0)
  await h.waitForFunction((was) => Number(document.querySelector('[data-epub-page]')?.getAttribute('data-epub-page')) > was, before, { timeout: 5000 }).catch(() => {})
  check('a swipe turns the page on', (await pageNow()) > before, `p. ${before} to p. ${await pageNow()}`)
  // The owner, 6 Dec: two swipes in a row, the second failed until the pointer was moved. A trackpad's swipe goes on
  // sending the wheel's stream for a moment after the fingers lift, dying away; here the second swipe starts inside the
  // first one's tail, and two spreads turn. Each page on the spread wears its number at its foot (data-feet).
  await h.waitForTimeout(700)
  const spread = (await h.locator('[data-epub-pages]').getAttribute('data-feet') ?? '').split(',').length
  const fromTwice = await pageNow()
  const swipe = async (deltas) => { for (const d of deltas) (await h.mouse.wheel(d, 0), await h.waitForTimeout(16)) }
  await swipe([6, 18, 34, 42, 30, 22, 15, 10, 7])
  await swipe([6, 18, 34, 42, 30, 22, 15, 10, 7, 5, 3, 2, 1, 1])
  await h.waitForFunction(([was, by]) => Number(document.querySelector('[data-epub-page]')?.getAttribute('data-epub-page')) >= was + 2 * by, [fromTwice, spread], { timeout: 5000 }).catch(() => {})
  check('two quick swipes turn two spreads', (await pageNow()) === fromTwice + 2 * spread, `p. ${fromTwice} to p. ${await pageNow()}, ${spread} pages a spread`)
  // A first-timer clicks near a page's edge, maybe to start picking words there: nothing turns.
  const sheetNow = await h.locator('[data-epub-pages]').boundingBox()
  const stay = await pageNow()
  await h.mouse.click(sheetNow.x + 40, sheetNow.y + sheetNow.height / 2)
  await h.mouse.click(sheetNow.x + sheetNow.width - 40, sheetNow.y + sheetNow.height / 2)
  await h.waitForTimeout(700)
  check('a click near either edge of the pages turns nothing', (await pageNow()) === stay, `p. ${stay} to p. ${await pageNow()}`)
  await h.keyboard.press('ArrowRight')
  await h.waitForTimeout(700)
  const reading = await pageNow()

  // A line picked with the pointer, and H.
  const frame = bookFrame()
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
  // Its page is one of the spread's two (a chapter can start on the right page, as in a printed book).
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
  check('no page errors', !c.errors.length, c.errors.slice(0, 3).join(' | '))
} finally {
  await c.close()
  rmSync(here, { recursive: true, force: true })
}
done()
