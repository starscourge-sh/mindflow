// A student listens to a book while they tidy their desk (item 173, the owner, 28 Nov: "turns any article, PDF or ebook
// into audio"): “Read to me” in the PDF reader reads from the page they are on, on and on into the next page, the word
// said lit and followed, with a small player (back, pause, on, speed, where it is, ×). Stopped and opened again, it goes
// on from where it stopped and says so. Silent: under HALIGTREE_QA_AWAY nothing is heard, each word is lit in turn.
//   QA_ARGS=--sandbox QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 [QA_SHOTS=<dir>] node qa/read-on.mjs
import { PDFDocument, StandardFonts } from 'pdf-lib'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
const { check, done } = checks()
const shots = process.env.QA_SHOTS

/** Four short pages, two sentences each. */
const book = async () => {
  const pdf = await PDFDocument.create()
  const font = await pdf.embedFont(StandardFonts.Helvetica)
  for (let n = 1; n <= 4; n++) {
    const page = pdf.addPage([400, 560])
    page.drawText(`Page ${n} says cells turn food into energy.`, { x: 40, y: 470, size: 10, font })
    page.drawText(`It goes on: mitochondria do most of the work.`, { x: 40, y: 450, size: 10, font })
  }
  return Array.from(await pdf.save())
}

const c = await sandbox({ width: 1300, height: 900 })
const { h, v, send } = c
const wait = (ms) => h.waitForTimeout(ms)
/** “Read to me” as a person reaches it: on the bar, or behind “More” when the pane folds the tools away (as qa/pdf-reader.mjs does). */
const readToMe = async () => {
  const shown = h.locator('.pdf-reader .pdf-reader-bar [data-read-to-me]:visible').first()
  if (await shown.count()) return shown.click()
  await h.click('.pdf-reader .pdf-reader-bar button[aria-label="More"]'); await h.waitForTimeout(300)
  await h.click('[data-fit-menu] [data-tool="Read to me"]')
}
const waitFor = async (test, ms = 10000) => { for (const end = Date.now() + ms; Date.now() < end; await wait(100)) if (await test()) return true; return false }
try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  const article = await v('article:new')
  await v('item:save', article, { title: 'Listening', body: { type: 'doc', content: [{ type: 'paragraph' }] } })
  await send('article', article)
  await wait(1400)
  await h.evaluate((bytes) => {
    const ed = document.querySelector('[data-open] .tiptap:not(.is-line):not(.is-plain)').editor
    const data = new DataTransfer()
    data.items.add(new File([new Uint8Array(bytes)], 'cells.pdf', { type: 'application/pdf' }))
    const box = ed.view.dom.getBoundingClientRect()
    ed.view.dom.dispatchEvent(new DragEvent('drop', { dataTransfer: data, bubbles: true, cancelable: true, clientX: box.left + 20, clientY: box.top + 10 }))
  }, await book())
  await h.waitForSelector('.is-pdf button[aria-label="Open cells.pdf"]', { timeout: 15000 })
  await h.click('.is-pdf button[aria-label="Open cells.pdf"]')
  await h.waitForSelector('.pdf-reader .pdf-page[data-page="1"] .textLayer span', { timeout: 15000 })
  await wait(600)

  await readToMe()
  const player = h.locator('[data-read-player]')
  check('“Read to me” shows the player: back, pause, on, speed, where, stop', await waitFor(() => player.isVisible()) &&
    (await player.locator('[data-read-back], [data-read-pause], [data-read-on], [data-read-rate], [data-read-stop]').count()) === 5)
  const lit = await waitFor(() => h.evaluate(() => CSS.highlights.get('read-aloud')?.size === 1))
  check('the word being said is lit', lit)
  if (shots) await h.screenshot({ path: `${shots}/read-on-page1.png` })
  check('on and on: it reads into page 2 by itself', await waitFor(async () => /p\. 2 of 4/.test(await player.locator('[data-read-where]').innerText()), 15000), await player.locator('[data-read-where]').innerText().catch(() => ''))
  await h.click('[data-read-rate]')
  check('the speed steps up from 1× to 1.25×', (await h.locator('[data-read-rate]').innerText()) === '1.25×')
  await h.click('[data-read-pause]'); await wait(300)
  const paused = await h.locator('[data-read-where]').innerText()
  await wait(1200)
  check('paused, it stays where it is', paused === (await h.locator('[data-read-where]').innerText()) && (await h.locator('[data-read-pause]').getAttribute('aria-label')) === 'Go on')
  await h.keyboard.press('Escape'); await wait(300)
  check('Esc stops it: the player and the light go', !(await player.isVisible().catch(() => false)) && (await h.evaluate(() => !CSS.highlights.get('read-aloud'))))

  await readToMe()
  check('opened again, it goes on from where it stopped and says so', await waitFor(async () => /p\. 2 of 4, where you stopped/.test(await h.locator('[data-read-where]').innerText().catch(() => ''))))
  if (shots) await h.screenshot({ path: `${shots}/read-on-resumed.png` })
  await h.click('[data-read-stop]')
} catch (error) { check('ran', false, error.stack) } finally { await c.close() }
done()
