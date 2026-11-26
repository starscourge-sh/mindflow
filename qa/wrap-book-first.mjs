// Wrapped, a first-timer's journey with the mouse: someone finds "Your month in notes, wrapped" in ⌘K, gets a closed
// book, clicks the wrong things first (the greyed ‹, the desk round the book), then clicks the cover open and turns
// every spread by clicking the right-hand page, clicks a left-hand page to look back once, and closes with Esc.
// Checked on the way, against the sandbox's own database: the cover names the month; the title page's "things caught"
// is the month's count; every line copied out is a gem the book holds, with who said it; the journal's days are the
// days its pages have words; the figures' "Things caught" and "Gems kept" are the book's counts; every spread has words
// on both pages and none spill out of their page; the counter says where you are; the back cover closes the book;
// Esc on an open spread closes the covers before the book leaves.
//   qa/run-one.sh out-x wrap-book-first [QA_SHOTS=/some/folder]
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'

const SHOTS = process.env.QA_SHOTS ?? ''
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const { check, done } = checks()
const c = await sandbox({ width: 1280, height: 800 })
const { h, v } = c
const wait = (ms) => h.waitForTimeout(ms)
const shot = async (name) => SHOTS && h.screenshot({ path: join(SHOTS, `first-${name}.png`) })
const state = () => h.evaluate(() => {
  const story = document.querySelector('[data-wrap-story]')
  return story ? { kind: story.getAttribute('data-wrap-card'), at: Number(story.getAttribute('data-wrap-at')), count: document.querySelector('[data-wrap-count]')?.textContent?.trim() ?? '' } : null
})
// The pages showing: a page faces the reader when its leaf is turned to show it (the browser's own hit test at its middle).
const showing = () => h.evaluate(() => {
  const book = document.querySelector('[data-wrap-book]').getBoundingClientRect()
  const at = (x) => document.elementFromPoint(book.left + book.width * x, book.top + book.height * 0.5)?.closest('[data-wrap-leaf] > div')
  return [0.25, 0.75].map((x) => {
    const face = at(x)
    if (!face) return null
    const box = face.getBoundingClientRect()
    const words = (face.innerText || '').replace(/\s+/g, ' ').trim()
    // A word spilling out of its page: any text box past the page's own edges.
    const spill = []
    const walker = document.createTreeWalker(face, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.textContent.trim()) continue
      const range = document.createRange()
      range.selectNodeContents(node)
      for (const r of range.getClientRects()) if (r.width > 1 && (r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1)) spill.push(node.textContent.trim().slice(0, 30))
    }
    return { words, spill: [...new Set(spill)] }
  })
})

try {
  const month = await h.evaluate(() => { const d = new Date(); if (d.getDate() < 7) d.setMonth(d.getMonth() - 1); return { key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, name: d.toLocaleString('en', { month: 'long' }) } })
  const [y, m] = month.key.split('-').map(Number)
  const from = new Date(y, m - 1, 1).toISOString()
  const recap = await v('recap', 'month', from)
  const book = await v('wrap:book', `${month.key}-01`, `${month.key}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`)
  const gems = await v('items', 'nugget')

  // Found in ⌘K, as a newcomer looks for it.
  await h.keyboard.press('Meta+k')
  await wait(500)
  await h.keyboard.type('Your month in notes', { delay: 15 })
  await wait(600)
  await h.keyboard.press('Enter')
  await h.waitForSelector('[data-wrap-book]', { timeout: 15000 })
  await wait(900)
  await shot('01-cover')
  let now = await state()
  check('it opens on the closed cover, the counter at 1', now?.kind === 'cover' && now.count.startsWith('1 /'), JSON.stringify(now))
  const cover = await h.locator('[data-wrap-cover]').first().innerText()
  check(`the cover names the month (${month.name})`, cover.includes(month.name), cover.replace(/\s+/g, ' '))

  // The wrong things first: the greyed back arrow, and the desk beside the book. Neither turns or closes anything.
  await h.locator('button[aria-label="Previous page"]').click({ force: true })
  await h.mouse.click(30, 400)
  await wait(400)
  now = await state()
  check('the greyed ‹ and a click on the desk leave the book closed and open on screen', now?.kind === 'cover' && now.at === 0, JSON.stringify(now))

  // The cover clicked open.
  const box = await h.locator('[data-wrap-book]').boundingBox()
  await h.mouse.click(box.x + box.width * 0.62, box.y + box.height * 0.5)
  await wait(1700)
  await shot('02-title')
  now = await state()
  const [, title] = await showing()
  check('a click on the cover opens it at the title page', now?.kind === 'title' && now.at === 1, JSON.stringify(now))
  check(`the title page says the month's ${recap.captures} things caught`, recap.captures > 0 && (title?.words ?? '').includes(`${recap.captures.toLocaleString('en')} things caught`), title?.words?.slice(0, 200))

  // Every spread, by clicking the right-hand page.
  const kinds = ['cover', 'title']
  for (let i = 0; i < 12; i++) {
    const spot = await h.locator('[data-wrap-book]').boundingBox()
    await h.mouse.click(spot.x + spot.width * 0.85, spot.y + spot.height * 0.5)
    await wait(1900)
    now = await state()
    kinds.push(now.kind)
    await shot(`${String(i + 3).padStart(2, '0')}-${now.kind}`)
    if (now.kind === 'back') break
    const [left, right] = await showing()
    check(`${now.kind}: words on both pages, none spilling out`, (left?.words.length ?? 0) > 20 && (right?.words.length ?? 0) > 20 && !left.spill.length && !right.spill.length, JSON.stringify({ left: left?.words.slice(0, 60), right: right?.words.slice(0, 60), spill: [...(left?.spill ?? []), ...(right?.spill ?? [])] }))
    if (now.kind === 'lines') {
      // Only the two pages facing the reader: every leaf of the book is drawn, and other spreads copy out journal lines.
      const said = await h.evaluate(() => {
        const book = document.querySelector('[data-wrap-book]').getBoundingClientRect()
        const faces = [0.25, 0.75].map((x) => document.elementFromPoint(book.left + book.width * x, book.top + book.height * 0.5)?.closest('[data-wrap-leaf] > div'))
        return faces.flatMap((face) => [...(face?.querySelectorAll('[data-wrap-hand]') ?? [])].map((one) => one.getAttribute('aria-label')))
      })
      const kept = new Set(gems.map((one) => (one.title ?? '').replace(/\s+/g, ' ').trim()))
      const known = said.filter((line) => [...kept].some((title) => title && (line.startsWith(title.slice(0, 40)) || title.startsWith(line.slice(0, 40)))))
      check('every line copied out is a gem the book holds', said.length > 0 && known.length === said.length, JSON.stringify(said))
    }
    if (now.kind === 'figures') {
      const words = (left?.words ?? '').replace(/\s+/g, ' ')
      check(`the figures say ${recap.captures} things caught and ${book.kept} gems kept`, words.includes(`Things caught ${recap.captures.toLocaleString('en')}`) && words.includes(`Gems kept ${book.kept.toLocaleString('en')}`), words.slice(0, 300))
    }
    if (now.kind === 'journal') check(`the journal says ${book.journal.days} days`, (left?.words ?? '').includes(`on ${book.journal.days} days`), left?.words.slice(0, 200))
  }
  check('the book ends on its back cover, the › greyed', kinds.at(-1) === 'back' && await h.locator('button[aria-label="Next page"]').isDisabled(), kinds.join(' > '))
  check('lines, figures and the journal are among the spreads (the sandbox month holds all three)', ['lines', 'figures', 'journal'].every((one) => kinds.includes(one)), kinds.join(' > '))

  // Back once from the back cover, by clicking it, then a left-hand page.
  const spot = await h.locator('[data-wrap-book]').boundingBox()
  // Closed on its back, the book's box has slid right: the back cover is its left half (the right half is desk).
  await h.mouse.click(spot.x + spot.width * 0.3, spot.y + spot.height * 0.5)
  await wait(1900)
  const before = (await state()).at
  const open = await h.locator('[data-wrap-book]').boundingBox()
  await h.mouse.click(open.x + open.width * 0.2, open.y + open.height * 0.5)
  await wait(1900)
  check('a click on the back cover opens it again; a click on a left-hand page turns back one', before === kinds.length - 2 && (await state()).at === before - 1, `${before} then ${(await state()).at}`)
  check('"Copy as picture" and "Save as picture…" are there to keep a spread', await h.locator('[data-wrap-copy]').isVisible() && await h.locator('[data-wrap-save]').isVisible())

  // Esc on an open spread closes the covers first, the leaves falling back to the front cover, then the book leaves.
  await h.keyboard.press('Escape')
  await wait(250)
  const shutting = await state()
  await h.waitForSelector('[data-wrap-story]', { state: 'detached', timeout: 5000 }).then(() => check('Esc closes the covers, then the book leaves', shutting?.at === 0, JSON.stringify(shutting)), () => check('Esc closes the covers, then the book leaves', false, 'still open after 5s'))
  check('no errors in the window', !c.errors.length, c.errors.slice(0, 3).join(' | '))
} finally {
  await c.close()
}
done()
