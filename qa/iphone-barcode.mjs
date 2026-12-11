// A book from its barcode, and pictures from your iPhone (work list items 62 and 68, Mac only), as far as a test can
// reach without a phone or a camera (a test never opens one, nor the Mac's own menu, on the person's screen). The phone is
// stood in for by handing the app a picture as Continuity Camera would; the barcode picture is drawn here by the page,
// as the bars of a real EAN-13.
//   1. An everyday user adds a book from a photo of its back (Sources › New): the book is kept, with its ISBN, and its page opens.
//   2. A first-timer picks the wrong picture (no barcode in it), then a tin's barcode that is not a book's: each says
//      what is wrong in its own words, and keeps nothing.
//   3. The same book, with the iPhone's camera as the way in: the work lands the same way.
//   4. A power user in a note: right-click, "From your iPhone…", a scan arrives: the page lands in the note as a picture
//      that its words are read from.
//   qa/run-one.sh out-x iphone-barcode QA_SHOTS=/some/folder
import { createServer } from 'node:http'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'

process.env.QA_ARGS ??= '--sandbox'
const server = createServer((req, res) => {
  const json = (body) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)) }
  if (req.url.startsWith('/openlibrary/api/books') && req.url.includes('9780141439518')) return json({ 'ISBN:9780141439518': { title: 'Pride and Prejudice', authors: [{ name: 'Jane Austen' }], publishers: [{ name: 'Penguin Classics' }], publish_date: '2003' } })
  json({})
})
await new Promise((done) => server.listen(0, '127.0.0.1', done))
process.env.HALIGTREE_QA_CITE = `http://127.0.0.1:${server.address().port}`
const dir = mkdtempSync(join(tmpdir(), 'haligtree-iphone-'))
const picture = (name) => join(dir, name)
process.env.HALIGTREE_QA_PICK = picture('back-of-the-book.png')

const { check, done } = checks()
const shots = process.env.QA_SHOTS
if (shots) mkdirSync(shots, { recursive: true })
let c
try {
  c = await sandbox({ width: 1320, height: 800 })
  const { h, electron } = c
  const wait = (ms) => h.waitForTimeout(ms)
  const toastText = () => h.evaluate(() => [...document.querySelectorAll('[role="status"][aria-live]')].map((one) => one.textContent).join(' | '))
  const works = () => h.evaluate(() => window.api.haligtree('works'))

  /** The bars of an EAN-13 (its 13 digits), drawn on a canvas by the page and written as a PNG: the back of a book, as a camera sees it. */
  const draw = async (digits, name, { upsideDown = false } = {}) => {
    const png = await h.evaluate(([digits, upsideDown]) => {
      const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011']
      const G = L.map((code) => [...code].reverse().map((bit) => (bit === '0' ? '1' : '0')).join(''))
      const R = L.map((code) => [...code].map((bit) => (bit === '0' ? '1' : '0')).join(''))
      const FIRST = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL']
      const d = [...digits].map(Number)
      let bits = '101'
      for (let i = 0; i < 6; i++) bits += (FIRST[d[0]][i] === 'L' ? L : G)[d[i + 1]]
      bits += '01010'
      for (let i = 0; i < 6; i++) bits += R[d[i + 7]]
      bits += '101'
      const m = 4, quiet = 11 * m
      const canvas = document.createElement('canvas')
      canvas.width = bits.length * m + quiet * 2
      canvas.height = 230
      const g = canvas.getContext('2d')
      g.fillStyle = '#fff'; g.fillRect(0, 0, canvas.width, canvas.height)
      g.fillStyle = '#000'
      for (let i = 0; i < bits.length; i++) if (bits[i] === '1') g.fillRect(quiet + i * m, 20, m, 170)
      g.font = '26px monospace'; g.fillText(`${digits[0]} ${digits.slice(1, 7)} ${digits.slice(7)}`, quiet, 218)
      if (upsideDown) { const turned = document.createElement('canvas'); turned.width = canvas.width; turned.height = canvas.height; const t = turned.getContext('2d'); t.translate(canvas.width, canvas.height); t.rotate(Math.PI); t.drawImage(canvas, 0, 0); return turned.toDataURL('image/png') }
      return canvas.toDataURL('image/png')
    }, [digits, upsideDown])
    writeFileSync(picture(name), Buffer.from(png.split(',')[1], 'base64'))
    return picture(name)
  }
  const blank = async (name) => {
    const png = await h.evaluate(() => { const canvas = document.createElement('canvas'); canvas.width = 400; canvas.height = 300; const g = canvas.getContext('2d'); g.fillStyle = '#ddd'; g.fillRect(0, 0, 400, 300); g.fillStyle = '#333'; g.font = '30px serif'; g.fillText('Just some words', 40, 150); return canvas.toDataURL('image/png') })
    writeFileSync(picture(name), Buffer.from(png.split(',')[1], 'base64'))
    return picture(name)
  }

  await draw('9780141439518', 'back-of-the-book.png')
  const before = (await works()).length

  // 1. An everyday user: Sources › New › from a photo of its barcode.
  await c.go('sources')
  await h.click('[data-add-work]'); await wait(300)
  check('the New menu offers the two barcode ways on a Mac', (await h.locator('[data-add-work-barcode]').count()) === 1 && (await h.locator('[data-add-work-barcode-iphone]').count()) === 1)
  if (shots) await h.screenshot({ path: join(shots, 'barcode-menu.png') })
  await h.click('[data-add-work-barcode]')
  await h.waitForFunction(() => /Pride and Prejudice/.test(document.querySelector('[data-source-name]')?.textContent ?? ''), null, { timeout: 15000 }).catch(() => {})
  const kept = (await works()).find((one) => /Pride and Prejudice/.test(one.title))
  check('a photo of the barcode keeps the book, with its ISBN', kept?.isbn === '9780141439518' && /Austen/.test(kept.authors) && /Penguin/.test(kept.publisher), JSON.stringify(kept))
  check('...and opens its page', /Pride and Prejudice/.test(await h.evaluate(() => document.querySelector('[data-source-name]')?.textContent ?? '')))
  if (shots) { for (const name of ['light', 'dark']) { await c.look(name); await h.screenshot({ path: join(shots, `barcode-page-${name}.png`) }) } await c.look('light') }

  // 1b. A photo taken upside down is read all the same.
  const turned = await draw('9780141439518', 'upside-down.png', { upsideDown: true })
  const seen = await h.evaluate((path) => window.api.haligtree('cite:barcode', path), turned)
  check('a photo held upside down is read the same', 'work' in seen && seen.work.isbn === '9780141439518', JSON.stringify(seen))

  // 2. A first-timer picks the wrong picture, then a tin's barcode.
  const noBars = await h.evaluate((path) => window.api.haligtree('cite:barcode', path), await blank('no-code.png'))
  check('a picture with no barcode says so', noBars.error === 'no-code', JSON.stringify(noBars))
  const tin = await h.evaluate((path) => window.api.haligtree('cite:barcode', path), await draw('5901234123457', 'a-tin.png'))
  check('a barcode that is not a book\'s says what it is not, with its digits', tin.error === 'not-a-book' && tin.code === '5901234123457', JSON.stringify(tin))
  const unknown = await h.evaluate((path) => window.api.haligtree('cite:barcode', path), await draw('9780306406157', 'unknown-book.png'))
  check('a book the lookup does not know says so, with its ISBN', unknown.error === 'missing' && unknown.isbn === '9780306406157', JSON.stringify(unknown))
  const unreadable = await h.evaluate(() => window.api.haligtree('cite:barcode', '/nowhere/at-all.png'))
  check('a picture that is not there says it could not be read', unreadable.error === 'unreadable', JSON.stringify(unreadable))
  check('none of the wrong ones kept a book', (await works()).length === before + 1, `${before} -> ${(await works()).length}`)

  // 3. The iPhone's camera as the way in: the phone's photo arrives as a file in the temporary folder.
  const total = (await works()).length
  await c.go('sources')
  await h.click('[data-add-work]'); await wait(300)
  await h.click('[data-add-work-barcode-iphone]'); await wait(500)
  const phoneFile = picture('from-the-phone.png')
  copyFileSync(picture('back-of-the-book.png'), phoneFile)
  await electron.evaluate((_, path) => globalThis.iphoneArrives([path]), phoneFile)
  await h.waitForFunction(() => /Pride and Prejudice/.test(document.querySelector('[data-source-name]')?.textContent ?? ''), null, { timeout: 15000 }).catch(() => {})
  check('the phone\'s photo of the barcode opens the same book', /Pride and Prejudice/.test(await h.evaluate(() => document.querySelector('[data-source-name]')?.textContent ?? '')) && (await works()).length === total, `${total} -> ${(await works()).length}`)
  check('...and the phone\'s file is deleted once read', !existsSync(phoneFile))

  // 4. A power user in a note: the block menu's "From your iPhone…", then a scanned page arrives.
  const note = await h.evaluate(() => window.api.captures.create({ kind: 'note', body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Notes from the reading room' }] }, { type: 'paragraph' }] } }))
  await wait(300)
  await h.evaluate((id) => window.dispatchEvent(new CustomEvent('haligtree:open', { detail: { type: 'capture', id } })), note); await wait(1500)
  const line = await h.locator('[data-pane] .ProseMirror', { hasText: 'Notes from the reading room' }).first().locator('p', { hasText: 'Notes from the reading room' }).first().boundingBox()
  await h.mouse.click(line.x + 30, line.y + 8, { button: 'right' }); await wait(500)
  const row = h.locator('[data-from-iphone]')
  check('a right-click in a note offers "From your iPhone…"', (await row.count()) === 1)
  if (shots) await h.screenshot({ path: join(shots, 'note-menu.png') })
  if ((await row.count()) === 1) {
    await row.click(); await wait(400)
    const scan = picture('scan.png')
    copyFileSync(picture('no-code.png'), scan)
    await electron.evaluate((_, path) => globalThis.iphoneArrives([path]), scan)
    await h.waitForFunction(() => document.querySelectorAll('[data-pane] .ProseMirror img').length > 0, null, { timeout: 8000 }).catch(() => {})
    const kept = await h.evaluate(() => [...document.querySelectorAll('[data-pane] .ProseMirror img')].map((img) => img.getAttribute('src')))
    check('the scanned page lands in the note as a picture the app keeps', kept.length === 1 && /^haligtree:\/\/assets\//.test(kept[0] ?? ''), JSON.stringify(kept))
    check('...and the phone\'s file is deleted', !existsSync(scan))
    if (shots) await h.screenshot({ path: join(shots, 'note-scanned.png') })
  }
} catch (error) {
  check('the walk ran to its end', false, String(error?.stack ?? error).slice(0, 400))
} finally {
  await c?.close().catch(() => {})
  server.close()
  rmSync(dir, { recursive: true, force: true })
}
done()
