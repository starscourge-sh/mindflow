// An everyday reader opens a 535-page book from Files, the book left on "Two Pages" last time (the owner, 26 Nov:
// "opened from files page, wtf is happening here"; "looks like it happens when you left the book on '2 pages'").
// Within a second of the click: the spread sits centred in the room between the page rail and Details, nothing under
// either panel; thumbnails 1 to 6 drawn; the bar and Details say one count ("of 535", never the last printed page's
// "511"); the pages never change size after they first show; and Details says it was opened today.
// The book is made here (pdf-lib): 24 roman front pages, then 1 to 511, as a printed book numbers itself.
//   qa/run-one.sh out-x pdf-files-open            QA_SHOTS=/tmp/shots for the frames
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PDFDocument, PDFName, StandardFonts, rgb } from 'pdf-lib'
import { sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'

const { check, done } = checks()
const SHOTS = process.env.QA_SHOTS
const PAGES = 535, FRONT = 24

async function makeBook(path) {
  const pdf = await PDFDocument.create()
  pdf.setTitle('AI Engineering')
  const font = await pdf.embedFont(StandardFonts.TimesRoman)
  for (let n = 1; n <= PAGES; n++) {
    const page = pdf.addPage([504, 720])
    if (n === 1) {
      page.drawRectangle({ x: 0, y: 0, width: 504, height: 720, color: rgb(0.12, 0.2, 0.32) })
      page.drawText('AI Engineering', { x: 40, y: 560, size: 52, font, color: rgb(1, 1, 1) })
      continue
    }
    page.drawText(`Page ${n} of the file`, { x: 60, y: 660, size: 20, font })
    for (let line = 0; line < 30; line++) page.drawText('Words on a page of a long book, line after line, to read.', { x: 60, y: 600 - line * 18, size: 12, font })
  }
  // Page labels: i to xxiv, then 1 onward.
  pdf.catalog.set(PDFName.of('PageLabels'), pdf.context.obj({ Nums: [0, { S: PDFName.of('r') }, FRONT, { S: PDFName.of('D') }] }))
  writeFileSync(path, await pdf.save())
}

const here = mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), 'pdf-files-open-'))
const file = join(here, 'AI Engineering.pdf')
await makeBook(file)

const c = await sandbox({ width: 1440, height: 900 })
const { h, v, go } = c
try {
  await v('settings:set', { sounds: false, hintRate: 0, countIn: false }).catch(() => {})
  const told = await h.evaluate((path) => window.api.haligtree('media:add', [{ path }]), file)
  const book = told.added?.[0]
  check('the book went into Files', !!book, JSON.stringify(told).slice(0, 200))
  // Left on two pages last time, with both side panels out.
  await h.evaluate((src) => (localStorage.setItem(`pdf-layout:${src}`, 'spread'), localStorage.setItem('pdf-rail', 'pages')), book.src)
  await go('media')
  await h.locator('[data-page=media] [data-media-kinds] button', { hasText: 'Books' }).first().click()
  await h.waitForTimeout(1200)
  const tile = h.locator(`[data-library] [data-book="${book.src}"]`)
  // Picked on the shelf, then "Start reading" in its panel: the way a first-time reader opens a book from Files.
  await tile.click()
  await h.locator('.pdf-inspector-open').click()
  // Every frame for the first second: where the pages, the scroller and the panels are, and which thumbnails are drawn.
  const frames = await h.evaluate(() => new Promise((resolve) => {
    const out = []
    const t0 = performance.now()
    const look = () => {
      const t = Math.round(performance.now() - t0)
      const box = document.querySelector('.pdf-reader-scroll')
      const cover = document.querySelector('.pdf-reader .pdf-page[data-page="1"]')
      const gap = document.querySelector('.pdf-reader .pdf-page-gap')
      const r = (el) => el && el.getBoundingClientRect()
      const s = r(box), p = r(cover), g = r(gap), rail = r(document.querySelector('.pdf-rail')), details = r(document.querySelector('.read-details'))
      const pad = box ? parseFloat(getComputedStyle(box).paddingLeft) : 0
      const drawn = [1, 2, 3, 4, 5, 6].filter((n) => document.querySelector(`.pdf-rail [data-thumb-page="${n}"] canvas[data-drawn]`)).length
      out.push({ t, box: s && { l: s.left, r: s.left + box.clientWidth, pad }, cover: p && { l: p.left, r: p.right, w: p.width }, gap: g && { l: g.left }, rail: rail?.right ?? null, details: details?.left ?? null, drawn, canvas: !!cover?.querySelector('canvas') })
      if (t < 1000) requestAnimationFrame(look)
      else resolve(out)
    }
    requestAnimationFrame(look)
  }))
  if (SHOTS) await c.both(`${SHOTS}/files-open-1440`)
  const shown = frames.filter((one) => one.cover && one.canvas)
  const first = shown[0]
  check('the cover shows within the first second', !!first, `${frames.length} frames`)
  const end = frames.at(-1)
  if (end.cover && end.box) {
    const left = end.gap ? end.gap.l : end.cover.l
    const middle = (left + end.cover.r) / 2
    const room = (end.box.l + end.box.r) / 2
    check('the spread is centred in the room between the panels', Math.abs(middle - room) <= 4, `spread middle ${Math.round(middle)}, room middle ${Math.round(room)}`)
    check('the cover sits inside the pages\' room, not under Details or the rail', end.cover.r <= end.box.r + 0.5 && left >= end.box.l - 0.5 && (end.details === null || end.cover.r <= end.details) && (end.rail === null || left >= end.rail),
      `cover ${Math.round(left)} to ${Math.round(end.cover.r)}, room ${Math.round(end.box.l)} to ${Math.round(end.box.r)}, rail ends ${end.rail}, Details starts ${end.details}`)
  } else check('the reader laid out within a second', false, JSON.stringify(end))
  const widths = [...new Set(shown.map((one) => Math.round(one.cover.w)))]
  check('the pages never change size after they first show', widths.length === 1, `cover widths seen: ${widths.join(', ')}`)
  check('thumbnails 1 to 6 are drawn within a second', end.drawn === 6, `${end.drawn} of 6`)
  const counts = await h.evaluate(() => ({ bar: document.querySelector('.pdf-reader-bar .pdf-reader-page')?.textContent ?? '', panel: document.querySelector('[data-page-bar] .book-bar-you')?.textContent ?? '', info: document.querySelector('.read-details')?.innerText ?? '' }))
  check('the bar and Details give one count of pages', /535/.test(counts.bar) && /of 535/.test(counts.panel) && !/511/.test(counts.panel), `bar "${counts.bar}", Details "${counts.panel}"`)
  check('Details says it was opened, not "Not yet"', !/Last opened\s*Not yet/.test(counts.info), counts.info.match(/Last opened.*/)?.[0] ?? '(no row)')
  console.log(`frames: ${frames.length}, cover first at ${first?.t ?? '-'} ms, thumbnails drawn by 1 s: ${end.drawn}`)
  if (SHOTS) {
    // The same open in a small window, and with both panels shut, for the eye.
    await c.size(900, 700); await h.waitForTimeout(700)
    await c.both(`${SHOTS}/files-open-900`)
    await c.size(1440, 900); await h.waitForTimeout(700)
    await h.locator('.pdf-reader-bar [aria-label="Sidebar"]').click().catch(() => {})
    await h.locator('.pdf-reader-bar [aria-label="Details"]').click().catch(() => {})
    await h.waitForTimeout(700)
    await c.both(`${SHOTS}/files-open-1440-panels-shut`)
  }
  check('no page errors', !c.errors.length, c.errors.slice(0, 3).join(' | '))
} finally {
  await c.close()
  rmSync(here, { recursive: true, force: true })
}
done()
