// Wrapped, a first-timer's journey with the mouse: someone finds "Your month in notes, wrapped" in ⌘K, gets the title
// page, clicks the wrong things first (the greyed ‹, then the dim round the page, which closes it), opens it again,
// turns every page by clicking it, clicks the left third once to look back, and closes with Esc.
// Checked on the way, against the sandbox's own database: the title page names the month and says the month's
// "things caught"; every line copied out is a gem the book holds; the journal page says its days; the figures say
// "Things caught" and "Gems kept" as the book counts them; every page has words, none past the page or under its
// controls; the counter says where you are; "Copy as picture" and "Save as picture…" are on every page.
//   qa/run-one.sh out-x wrap-first [QA_SHOTS=/some/folder]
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
/** The page showing: its words, and any word past the page's edge or under its top or foot controls. */
const showing = () => h.evaluate(() => {
  const card = document.querySelector('[data-wrap-page-card]')
  const sheets = [...card.querySelectorAll('[data-wrap-sheet]')]
  const sheet = sheets.at(-1)
  if (!sheet) return null
  const box = card.getBoundingClientRect()
  const lanes = [...card.querySelectorAll('[data-wrap-chrome], [data-wrap-foot]')].map((one) => one.getBoundingClientRect())
  const spill = []
  const walker = document.createTreeWalker(sheet, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent.trim()) continue
    const range = document.createRange()
    range.selectNodeContents(node)
    for (const r of range.getClientRects()) {
      if (r.width < 1) continue
      const out = r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1
      const under = lanes.some((lane) => r.bottom > lane.top + 2 && r.top < lane.bottom - 2 && r.right > lane.left && r.left < lane.right)
      if (out || under) spill.push(node.textContent.trim().slice(0, 30))
    }
  }
  return { words: (sheet.innerText || '').replace(/\s+/g, ' ').trim(), spill: [...new Set(spill)] }
})
const open = async () => {
  await h.keyboard.press('Meta+k')
  await wait(500)
  await h.keyboard.type('Your month in notes', { delay: 15 })
  await wait(600)
  await h.keyboard.press('Enter')
  await h.waitForSelector('[data-wrap-card="intro"]', { timeout: 15000 })
  await wait(900)
}

try {
  const month = await h.evaluate(() => { const d = new Date(); if (d.getDate() < 7) d.setMonth(d.getMonth() - 1); return { key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, name: d.toLocaleString('en', { month: 'long' }) } })
  const [y, m] = month.key.split('-').map(Number)
  const from = new Date(y, m - 1, 1).toISOString()
  const recap = await v('recap', 'month', from)
  const book = await v('wrap:book', `${month.key}-01`, `${month.key}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`)
  const gems = await v('items', 'nugget')

  // Found in ⌘K, as a newcomer looks for it.
  await open()
  await shot('01-title')
  let now = await state()
  check('it opens on the title page, the counter at 1', now?.kind === 'intro' && now.count.startsWith('1 /'), JSON.stringify(now))
  const title = await showing()
  check(`the title page names the month (${month.name})`, (title?.words ?? '').includes(month.name), title?.words.slice(0, 120))
  check(`the title page says the month's ${recap.captures} things caught`, recap.captures > 0 && (title?.words ?? '').includes(`${recap.captures.toLocaleString('en')} things caught`), title?.words.slice(0, 200))

  // The wrong things first: the greyed back arrow does nothing; a click on the dim round the page puts it away.
  await h.locator('button[aria-label="Previous page"]').click({ force: true })
  await wait(300)
  check('the greyed ‹ leaves the title page as it is', (await state())?.at === 0)
  await h.mouse.click(12, 400)
  await h.waitForSelector('[data-wrap-story]', { state: 'detached', timeout: 5000 }).then(() => check('a click on the dim round the page closes it', true), () => check('a click on the dim round the page closes it', false, 'still open'))
  await open()

  // Every page, by clicking its right side.
  const kinds = ['intro']
  for (let i = 0; i < 16; i++) {
    const card = await h.locator('[data-wrap-page-card]').boundingBox()
    await h.mouse.click(card.x + card.width * 0.8, card.y + card.height * 0.5)
    await wait(1800)
    now = await state()
    if (now.kind === kinds.at(-1)) break
    kinds.push(now.kind)
    await shot(`${String(i + 2).padStart(2, '0')}-${now.kind}`)
    const page = await showing()
    check(`${now.kind}: words on the page, none past it or under its controls`, (page?.words.length ?? 0) > 30 && !page.spill.length, JSON.stringify({ words: page?.words.slice(0, 80), spill: page?.spill }))
    check(`${now.kind}: the counter says ${i + 2}`, now.count.startsWith(`${i + 2} /`), now.count)
    if (now.kind === 'lines') {
      const said = await h.evaluate(() => [...[...document.querySelectorAll('[data-wrap-sheet]')].at(-1).querySelectorAll('[data-wrap-hand]')].map((one) => one.getAttribute('aria-label')))
      const kept = new Set(gems.map((one) => (one.title ?? '').replace(/\s+/g, ' ').trim()))
      const known = said.filter((line) => [...kept].some((title) => title && (line.startsWith(title.slice(0, 40)) || title.startsWith(line.slice(0, 40)))))
      check('every line copied out is a gem the book holds', said.length > 0 && known.length === said.length, JSON.stringify(said))
    }
    if (now.kind === 'figures') check(`the figures say ${recap.captures} things caught and ${book.kept} gems kept`, page.words.includes(`Things caught ${recap.captures.toLocaleString('en')}`) && page.words.includes(`Gems kept ${book.kept.toLocaleString('en')}`), page.words.slice(0, 300))
    if (now.kind === 'journal') check(`the journal says ${book.journal.days} days`, page.words.includes(`on ${book.journal.days} days`), page.words.slice(0, 200))
    check(`${now.kind}: "Copy as picture" and "Save as picture…" are there`, await h.locator('[data-wrap-copy]').isVisible() && await h.locator('[data-wrap-save]').isVisible())
  }
  check('the last page is the figures, the › greyed', kinds.at(-1) === 'figures' && await h.locator('button[aria-label="Next page"]').isDisabled(), kinds.join(' > '))
  check('lines, the journal and the figures are among the pages (the sandbox month holds all three)', ['lines', 'journal', 'figures'].every((one) => kinds.includes(one)), kinds.join(' > '))

  // Back once, by clicking the page's left third.
  const before = (await state()).at
  const card = await h.locator('[data-wrap-page-card]').boundingBox()
  await h.mouse.click(card.x + card.width * 0.15, card.y + card.height * 0.5)
  await wait(1200)
  check('a click on the left third turns back one page', (await state()).at === before - 1, `${before} then ${(await state()).at}`)

  await h.keyboard.press('Escape')
  await h.waitForSelector('[data-wrap-story]', { state: 'detached', timeout: 5000 }).then(() => check('Esc closes it', true), () => check('Esc closes it', false, 'still open after 5s'))
  check('no errors in the window', !c.errors.length, c.errors.slice(0, 3).join(' | '))
} finally {
  await c.close()
}
done()
