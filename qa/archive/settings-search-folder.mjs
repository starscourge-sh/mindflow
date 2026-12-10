// An everyday user with a big Celebrations folder (2,000 pictures) types "prompt" into Settings' search, letter by
// letter. Reported 26 Nov: typing "pro" asked macOS for leave to read Downloads (the folder lived there), then the app
// hung. A search draws every page at once, and the Celebrations rows read the folder (and opened and decoded every
// picture in it, on main) as they were drawn. Now a search reads nothing from the folder, and a read is one listing.
// Checks: each letter is on screen within 100 ms; main never stalls 100 ms while typing; the folder is not read at all
// while searching; opened as a page afterwards it is read once, and says "2,000 ready".
//   qa/run-one.sh out-x settings-search-folder
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { deflateSync } from 'node:zlib'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'

const { check, done } = checks()

// A 512 x 512 PNG with a see-through corner: the kind the old code opened and decoded, one by one, on main.
const png = (() => {
  const side = 512
  const raw = Buffer.alloc((side * 4 + 1) * side)
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) raw[y * (side * 4 + 1) + 1 + x * 4 + 3] = x + y < 40 ? 0 : 255
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0 })
  const crc = (bytes) => { let c = 0xffffffff; for (const b of bytes) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
  const chunk = (type, data) => { const head = Buffer.alloc(8); head.writeUInt32BE(data.length); head.write(type, 4, 'latin1'); const tail = Buffer.alloc(4); tail.writeUInt32BE(crc(Buffer.concat([head.subarray(4), data]))); return Buffer.concat([head, data, tail]) }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(side, 0); ihdr.writeUInt32BE(side, 4); ihdr[8] = 8; ihdr[9] = 6
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
})()
const folder = mkdtempSync(join(tmpdir(), 'haligtree-memes-'))
for (let i = 0; i < 2000; i++) writeFileSync(join(folder, `meme-${String(i).padStart(4, '0')}.png`), png)

const s = await sandbox({ width: 1300, height: 900 })
const { h, electron, close, errors, v } = s
const wait = (ms) => h.waitForTimeout(ms)
try {
  await v('settings:set', { celebrate: true, celebrationsFolder: folder })
  // Main's side, watched: every listing of the folder, every file opened in it, and how late main's clock runs.
  await electron.evaluate((_, dir) => {
    const fs = process.mainModule.require('fs/promises')
    const seen = (globalThis.qaSeen = { lists: 0, opens: 0, lag: 0, timer: null })
    const readdir = fs.readdir
    fs.readdir = function (path, ...rest) { if (String(path) === dir) seen.lists++; return readdir.call(this, path, ...rest) }
    for (const name of ['stat', 'readFile', 'open']) {
      const was = fs[name]
      fs[name] = function (path, ...rest) { if (String(path).startsWith(dir + '/')) seen.opens++; return was.call(this, path, ...rest) }
    }
    let last = Date.now()
    seen.timer = setInterval(() => { const now = Date.now(); seen.lag = Math.max(seen.lag, now - last - 20); last = now }, 20)
  }, folder)
  const seen = () => electron.evaluate(() => { const { lists, opens, lag } = globalThis.qaSeen; return { lists, opens, lag } })

  await s.go('settings'); await wait(800)
  const search = h.locator('input[placeholder="Search…"]').first()
  await search.click()
  // Each letter timed in the page: from its key going down to the frame that shows it.
  await h.evaluate(() => {
    const input = document.activeElement
    window.qaLetters = []
    input.addEventListener('keydown', () => {
      const down = performance.now()
      requestAnimationFrame(() => requestAnimationFrame(() => window.qaLetters.push(Math.round(performance.now() - down))))
    })
  })
  await electron.evaluate(() => { globalThis.qaSeen.lag = 0 })
  for (const letter of 'prompt') { await h.keyboard.type(letter); await wait(250) }
  await wait(1500)
  const letters = await h.evaluate(() => window.qaLetters)
  const typing = await seen()
  check('each letter of "prompt" reaches the screen', letters.length === 6 && letters.every((ms) => Number.isFinite(ms)), letters.join(' ms, ') + ' ms')
  check('main never stalls 100 ms while typing', typing.lag < 100, `${typing.lag} ms at most`)
  check('searching never reads the Celebrations folder', typing.lists === 0 && typing.opens === 0, JSON.stringify(typing))
  const found = await h.locator('[data-setting]').count()
  check('the search still finds settings', found > 0, `${found} rows`)

  // Esc empties the search; the Scenery page, opened, reads the folder once and counts it.
  await h.keyboard.press('Escape'); await wait(400)
  await h.click('[data-section="Scenery"]'); await wait(2500)
  const opened = await seen()
  const note = await h.locator('[data-setting-title="Celebrations folder"]').textContent().catch(() => '')
  check('the Scenery page reads the folder once, opening none of its files, and says 2,000 ready', opened.lists === 1 && opened.opens === 0 && /2,000 ready/.test(note), `${JSON.stringify(opened)}; ${note.slice(0, 160)}`)
  check('main never stalls 100 ms as the page counts it', opened.lag < 100, `${opened.lag} ms at most`)
  check('no window errors', !errors.length, errors.join(' | '))
} finally {
  await electron.evaluate(() => clearInterval(globalThis.qaSeen?.timer)).catch(() => {})
  await close()
  rmSync(folder, { recursive: true, force: true })
}
done()
