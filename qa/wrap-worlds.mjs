// Wrapped, a power user's journey on keys, then the book under the worst a span can hold. Three parts (each one queue turn):
//   QA_PART=keys (the default): ⌘K "Your year, wrapped" opens the year's book (the 560-wide window reads it a page at a time); → turns every spread, each turn there at
//     once (the leaf already flat on its new side the moment the key is down: keys never animate); End to the back
//     cover, Home to the front, ← on the cover does nothing, → opens it; Esc closes. Then the month's book, light and
//     dark, at the widest and the smallest window: every spread with words on both pages and none spilling out of its
//     page. Then with Reduce motion on: a click on the cover opens it with no turn played.
//   QA_PART=worst: break-ui facts laid over the month's (long lines, huge counts, a dozen long themes): no word spills
//     on any spread; and an empty month: one honest spread saying there is not much yet, no "Copy as picture".
//   QA_PART=stats: Stats' "Sites it kept you off": its line, its big number and its labelled bars, by week and by
//     month, against the database, light and dark, wide and small.
//
//   qa/run-one.sh out-x wrap-worlds QA_PART=keys [QA_SHOTS=/some/folder]
import { mkdirSync } from 'node:fs'
import { sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'

const OUT = process.env.QA_SHOTS ?? ''
const PART = process.env.QA_PART ?? 'keys'
if (OUT) mkdirSync(OUT, { recursive: true })
const { check, done } = checks()
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const c = await sandbox({ width: 1280, height: 800 })
const { h } = c
const SIZES = [['wide', 1280, 800], ['small', 560, 400]]
const ids = await h.evaluate(() => { const d = new Date(); const m = new Date(d); if (d.getDate() < 7) m.setMonth(m.getMonth() - 1); return { month: `month:${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`, year: `year:${d.getFullYear()}` } })
const open = async (id, worst) => {
  await h.evaluate(([id, worst]) => window.dispatchEvent(new CustomEvent('haligtree:wrap', { detail: worst ? { id, worst } : id })), [id, worst])
  await h.waitForSelector('[data-wrap-book]', { timeout: 15000 })
}
const closeBook = async () => { await h.keyboard.press('Escape'); await h.waitForSelector('[data-wrap-story]', { state: 'detached', timeout: 5000 }) }
const state = () => h.evaluate(() => {
  const story = document.querySelector('[data-wrap-story]')
  return story ? { kind: story.getAttribute('data-wrap-card'), at: Number(story.getAttribute('data-wrap-at')), p: Number(story.getAttribute('data-wrap-p')), single: story.hasAttribute('data-wrap-single') } : null
})
/** How far each leaf is turned, read from its transform as the screen has it now: 1 flat on the right, -1 flat on the left. */
const leaves = () => h.evaluate(() => [...document.querySelectorAll('[data-wrap-leaf]')].map((one) => Math.round(new DOMMatrix(getComputedStyle(one).transform).m11 * 100) / 100))
/** The two pages facing the reader: their words, and any word past its page's edge. */
const showing = () => h.evaluate(() => {
  const book = document.querySelector('[data-wrap-book]').getBoundingClientRect()
  // One page at a time in a narrow window (under 900 points): that page; else the two of the spread.
  return (document.querySelector('[data-wrap-single]') ? [0.5] : [0.25, 0.75]).map((x) => {
    const face = document.elementFromPoint(book.left + book.width * x, book.top + book.height * 0.5)?.closest('[data-wrap-leaf] > div')
    if (!face) return null
    const box = face.getBoundingClientRect()
    const spill = []
    const walker = document.createTreeWalker(face, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.textContent.trim()) continue
      const range = document.createRange()
      range.selectNodeContents(node)
      for (const r of range.getClientRects()) if (r.width > 1 && (r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1)) spill.push(node.textContent.trim().slice(0, 30))
    }
    return { words: (face.innerText || '').replace(/\s+/g, ' ').trim(), spill: [...new Set(spill)] }
  })
})
/** Every spread by key, from the cover: each one's words read; the kinds in order. */
const walk = async (tag) => {
  const kinds = []
  const spilled = []
  const bare = []
  let was = -1
  for (let i = 0; i < 30; i++) {
    const now = await state()
    if (now.p === was) break
    was = now.p
    if (kinds.at(-1) !== now.kind) kinds.push(now.kind)
    await wait(150)
    if (OUT) await h.screenshot({ path: `${OUT}/${tag}-${String(i).padStart(2, '0')}-${now.kind}.png` })
    if (now.kind !== 'cover' && now.kind !== 'back') {
      for (const page of await showing()) {
        if (!page || page.words.length < 12) bare.push(now.kind)
        if (page?.spill.length) spilled.push(`${now.kind}: ${page.spill.join(', ')}`)
      }
    }
    if (now.kind === 'back') break
    await h.keyboard.press('ArrowRight')
  }
  return { kinds, spilled, bare: [...new Set(bare)] }
}

try {
  if (PART === 'keys') {
    // ⌘K, as a power user reaches anything.
    await h.keyboard.press('Meta+k')
    await wait(500)
    await h.keyboard.type('Your year, wrapped', { delay: 10 })
    await wait(600)
    await h.keyboard.press('Enter')
    await h.waitForSelector('[data-wrap-book]', { timeout: 15000 })
    await wait(700)
    check('⌘K "Your year, wrapped" opens the year\'s book on its cover', (await state())?.kind === 'cover' && (await h.locator('[data-wrap-story]').getAttribute('data-wrap-story')) === ids.year)
    await h.keyboard.press('ArrowLeft')
    check('← on the closed cover does nothing', (await state())?.at === 0)
    // Each → is there at once: the leaf it turned is already flat on the left in the same frame.
    const slow = []
    for (let i = 0; i < 12; i++) {
      const was = (await state()).at
      await h.keyboard.press('ArrowRight')
      const now = await state()
      if (now.at === was) break
      const turned = (await leaves())[was]
      if (turned !== -1) slow.push(`${now.kind}: ${turned}`)
      if (now.kind === 'back') break
    }
    check('every → turns at once, with no turn played (keys never animate)', !slow.length, slow.join('; '))
    check('→ reaches the back cover', (await state())?.kind === 'back')
    await h.keyboard.press('Home')
    check('Home closes it back to the front cover', (await state())?.at === 0 && (await leaves()).every((one) => one === 1))
    await h.keyboard.press('End')
    check('End goes to the back cover', (await state())?.kind === 'back' && (await leaves()).every((one) => one === -1))
    await closeBook()
    check('Esc closes the book', true)

    // The month, light and dark, wide and small: words on every page, none spilling.
    for (const look of ['light', 'dark'])
      for (const [size, w, hh] of SIZES) {
        await c.size(w, hh)
        await c.look(look)
        await open(ids.month)
        await wait(500)
        const { kinds, spilled, bare } = await walk(`month-${look}-${size}`)
        check(`month ${look} ${size}: cover first, back cover last, lines and figures between`, kinds[0] === 'cover' && kinds.at(-1) === 'back' && kinds.includes('lines') && kinds.includes('figures'), kinds.join(' '))
        check(`month ${look} ${size}: words on every page of every spread`, !bare.length, bare.join(' '))
        check(`month ${look} ${size}: no word spills out of its page`, !spilled.length, spilled.join('; '))
        await closeBook()
      }
    await c.size(1280, 800)
    await c.look('light')

    // Reduce motion: the cover opens with no turn played.
    await h.emulateMedia({ reducedMotion: 'reduce' })
    await open(ids.month)
    await wait(400)
    const box = await h.locator('[data-wrap-book]').boundingBox()
    await h.mouse.click(box.x + box.width * 0.62, box.y + box.height / 2)
    const cover = (await leaves())[0]
    check('with Reduce motion, a click on the cover opens it at once', cover === -1, String(cover))
    await closeBook()
    await h.emulateMedia({ reducedMotion: 'no-preference' })
  }

  if (PART === 'worst') {
    const long = 'Do not act as if thou wert going to live ten thousand years. Death hangs over thee. While thou livest, while it is in thy power, be good, and let the rest of the long sentence run on past where any line should end.'
    const many = Array.from({ length: 12 }, (_, i) => ({ name: `the-history-of-the-byzantine-succession-${i + 1}`, n: 12345 - i }))
    const WORST = {
      big: {
        words: 1234567, captures: 12345, kept: 9876, quotes: 4321, hands: 321, pages: 1234,
        lines: Array.from({ length: 6 }, (_, i) => ({ id: `w${i}`, text: long, who: 'Marcus Aurelius Antoninus Augustus, Emperor of Rome', from: 'Meditations, the twelve books, tr. George Long (1862)', thought: null })),
        thought: { text: long, passage: long, who: 'Lord Henry Wotton', from: 'The Picture of Dorian Gray', at: new Date().toISOString() },
        sources: Array.from({ length: 8 }, (_, i) => ({ title: `The History of the Decline and Fall of the Roman Empire, Volume ${i + 1}`, by: 'Edward Gibbon', n: 1234 - i })),
        finished: [{ title: 'The History of the Decline and Fall of the Roman Empire', by: 'Edward Gibbon' }],
        themes: many, used: [{ word: 'incomprehensibilities', n: 12345 }, { word: 'light', n: 999 }, { word: 'memory', n: 98 }, { word: 'perspective', n: 7 }, { word: 'sea', n: 2 }],
        longest: { title: long, words: 123456 },
        streak: { n: 31, from: ids.month.slice(6) + '-01', to: ids.month.slice(6) + '-28' },
        hour: { hour: 23, n: 12345 },
        journal: { days: 31, run: { n: 31, from: ids.month.slice(6) + '-01', to: ids.month.slice(6) + '-28' }, word: { word: 'incomprehensibilities', n: 1234 }, first: { day: ids.month.slice(6) + '-01', line: long }, last: { day: ids.month.slice(6) + '-28', line: long }, written: [] }
      },
      empty: { captures: 0, kept: 0, quotes: 0, hands: 0, words: 0, lines: [], thought: null, sources: [], finished: [], themes: [], used: [], longest: null, wroteOn: [], pages: 0, hour: null, journal: { days: 0, run: { n: 0, from: '', to: '' }, word: null, first: null, last: null, written: [] }, thin: true }
    }
    for (const [name, worst] of Object.entries(WORST))
      for (const [size, w, hh] of SIZES) {
        await c.size(w, hh)
        await open(ids.month, worst)
        await wait(400)
        const { kinds, spilled } = await walk(`worst-${name}-${size}`)
        check(`worst ${name} ${size}: no word spills out of its page`, !spilled.length, spilled.join('; '))
        if (name === 'empty') check(`worst empty ${size}: one spread says there is not much yet, with nothing offered to keep`, kinds.join(' ') === 'quiet' && !(await h.locator('[data-wrap-copy], [data-wrap-save], [data-wrap-cover]').count()), kinds.join(' '))
        await closeBook()
      }
  }

  if (PART === 'stats') {
    // Stats' "Your month" holds the focus sections; the sites one among them.
    const DAY = 86_400_000
    const rows = await h.evaluate(() => window.api.haligtree('site-block:since', new Date(Date.now() - 400 * 86_400_000).toISOString()))
    const span = (from, to) => { const sum = new Map(); for (const row of rows) if (row.at >= from && row.at < to) sum.set(row.site, (sum.get(row.site) ?? 0) + row.count); return [...sum].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])) }
    const [week, monthStart] = await h.evaluate(() => { const d = new Date(); d.setHours(0, 0, 0, 0); const m = new Date(d.getFullYear(), d.getMonth(), 1); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return [d.toISOString(), m.toISOString()] })
    const far = new Date(Date.now() + DAY).toISOString()
    const expect = { weeks: span(week, far), months: span(monthStart, far) }
    for (const [size, w, hh] of SIZES) {
      await c.size(w, hh)
      await c.go('stats')
      await h.locator('button[aria-label="Your month"]').first().click()
      await h.waitForSelector('[data-group="Sites it kept you off"]', { timeout: 10000 })
      const section = h.locator('[data-group="Sites it kept you off"]')
      for (const unit of ['weeks', 'months']) {
        if (unit === 'months') { await section.locator('button', { hasText: 'Months' }).click(); await wait(500) }
        const [site, count] = expect[unit][0] ?? []
        const total = expect[unit].reduce((n, one) => n + one[1], 0)
        await section.scrollIntoViewIfNeeded()
        await wait(700)
        const said = (await section.locator('[data-sites-said]').innerText()).replace(/\s+/g, ' ')
        const big = await section.locator('.mf-big-number').innerText()
        const labels = await section.locator('[data-bar-label]').allInnerTexts()
        const bars = await section.locator('[data-sites-chart] [data-mark]').count()
        const ranked = await section.locator('[data-site-row]').allInnerTexts()
        const name = unit === 'weeks' ? 'This week' : 'This month'
        check(`Stats ${size}, ${unit}: the line says "${name} it kept you off ${site} ${times(count)}"`, said.startsWith(`${name} it kept you off ${site} ${times(count)}`), said)
        check(`Stats ${size}, ${unit}: the big number is ${total}, the ${unit.slice(0, -1)}'s whole`, big.replace(/,/g, '') === String(total), big)
        check(`Stats ${size}, ${unit}: every bar with any wears its count`, bars > 0 && labels.length === bars, `${bars} bars, labels ${labels.join(' ')}`)
        check(`Stats ${size}, ${unit}: the sites ranked with their counts, most first`, ranked.length === Math.min(5, expect[unit].length) && ranked[0].replace(/\s+/g, ' ').includes(`${site} ${times(count)}`), ranked.join(' | '))
        for (const look of ['light', 'dark']) { await c.look(look); await section.screenshot({ path: `${OUT}/stats-sites-${unit}-${look}-${size}.png` }) }
        await c.look('light')
      }
      const sideways = await h.evaluate(() => document.querySelector('[data-group="Sites it kept you off"]').scrollWidth > document.querySelector('[data-group="Sites it kept you off"]').clientWidth + 1)
      check(`Stats ${size}: the sites section never scrolls sideways`, !sideways)
      await section.locator('button', { hasText: 'Weeks' }).click()
    }
  }
} finally {
  await c.close()
}
done()
