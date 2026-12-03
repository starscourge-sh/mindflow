// The digest, a power user's journey on keys, then the pages under the worst a span can hold. Three parts (each one queue turn):
//   QA_PART=keys (the default): ⌘K "Your year’s digest" opens the year on its title page; ← there does nothing; → turns
//     the page as ‹ › do, animated (the new page slides in over the one leaving), the counter moving at once; → pressed
//     fast through every page never waits and never stacks more than the two pages of one turn; End to the figures, Home back to the title; Esc closes. Then the month, light and
//     dark, at 1440, 900 and the smallest window (560): every page with words; at 1440 and 900 none past the page or
//     under the counter and picture buttons at its foot; every number said with what it
//     counts (a figure alone on its line is a fail). Then with Reduce motion on: › turns the page with nothing played.
//   QA_PART=worst: break-ui facts laid over the month's (long lines, huge counts, a dozen long themes): nothing past its
//     page at 1440 and 900; and an empty month: one honest page saying there is not much yet, nothing offered to keep.
//   QA_PART=stats: Stats' "Sites it kept you off": its line, its big number and its labelled bars, by week and by
//     month, against the database, light and dark, wide and small.
//
//   qa/run-one.sh out-x wrap-worlds QA_PART=keys [QA_SHOTS=/some/folder]
import { mkdirSync } from 'node:fs'
import { pastArrival, sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'

const OUT = process.env.QA_SHOTS ?? ''
const PART = process.env.QA_PART ?? 'keys'
if (OUT) mkdirSync(OUT, { recursive: true })
const { check, done } = checks()
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const c = await sandbox({ width: 1440, height: 900 })
const { h } = c
const SIZES = [['1440', 1440, 900], ['900', 900, 640], ['small', 560, 400]]
const times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n.toLocaleString('en')} times`)
// The spans ⌘K opens today, as dates.ts wrapNow says: the month before until the 7th, the year before until 14 January.
const ids = await h.evaluate(() => { const d = new Date(); const m = new Date(d); if (d.getDate() <= 7) m.setMonth(m.getMonth() - 1); return { month: `month:${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`, year: `year:${d.getFullYear() - (d.getMonth() === 0 && d.getDate() <= 14 ? 1 : 0)}` } })
const open = async (id, worst) => {
  await h.evaluate(([id, worst]) => window.dispatchEvent(new CustomEvent('haligtree:wrap', { detail: worst ? { id, worst } : id })), [id, worst])
  await h.waitForSelector('[data-wrap-page-card]:not([data-wrap-page-card="loading"])', { timeout: 15000 })
  await pastArrival(h)
}
const closeIt = async () => { await h.keyboard.press('Escape'); await h.waitForSelector('[data-wrap-story]', { state: 'detached', timeout: 5000 }) }
const state = () => h.evaluate(() => {
  const story = document.querySelector('[data-wrap-story]')
  return story ? { kind: story.getAttribute('data-wrap-card'), at: Number(story.getAttribute('data-wrap-at')), count: document.querySelector('[data-wrap-count]')?.textContent?.trim() ?? '', sheets: document.querySelectorAll('[data-wrap-sheet]').length } : null
})
/** The page showing: its words, any word past the page or under its head and foot controls, and any number standing alone. */
const showing = () => h.evaluate(() => {
  const card = document.querySelector('[data-wrap-page-card]')
  const sheet = [...card.querySelectorAll('[data-wrap-sheet]')].at(-1)
  if (!sheet) return null
  const box = card.getBoundingClientRect()
  const lanes = [...card.querySelectorAll('[data-wrap-foot]')].map((one) => one.getBoundingClientRect())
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
  // A number with nothing beside it says nothing: every figure has its words on its line or just under it. Calendar days are dates, not counts.
  const bare = [...sheet.querySelectorAll('p, li, tr')].filter((one) => !one.closest('[data-wrap-almanac]')).map((one) => (one.innerText || '').trim()).filter((text) => /^[\d,.:]+$/.test(text))
  return { words: (sheet.innerText || '').replace(/\s+/g, ' ').trim(), spill: [...new Set(spill)], bare }
})
/** Every page by key, from the title: each one's words read; the kinds in order. */
const walk = async (tag) => {
  const kinds = []
  const spilled = []
  const empty = []
  const alone = []
  for (let i = 0; i < 16; i++) {
    const now = await state()
    if (kinds.at(-1) === now.kind) break
    kinds.push(now.kind)
    await wait(2200)
    if (OUT) await h.screenshot({ path: `${OUT}/${tag}-${String(i).padStart(2, '0')}-${now.kind}.png` })
    const page = await showing()
    if (!page || page.words.length < 30) empty.push(now.kind)
    if (page?.spill.length) spilled.push(`${now.kind}: ${page.spill.join(', ')}`)
    if (page?.bare.length) alone.push(`${now.kind}: ${page.bare.join(', ')}`)
    await h.keyboard.press('ArrowRight')
  }
  return { kinds, spilled, empty, alone }
}

try {
  if (PART === 'keys') {
    // ⌘K, as a power user reaches anything.
    await h.keyboard.press('Meta+k')
    await wait(500)
    await h.keyboard.type("Your year's digest", { delay: 10 })
    await wait(600)
    await h.keyboard.press('Enter')
    await h.waitForSelector('[data-wrap-card="intro"]', { timeout: 15000 })
    await pastArrival(h)
    await wait(700)
    check('⌘K "Your year’s digest" opens the year on its title page', (await h.locator('[data-wrap-story]').getAttribute('data-wrap-story')) === ids.year)
    await h.keyboard.press('ArrowLeft')
    check('← on the title page does nothing', (await state())?.at === 0)
    // One → at rest: the turn plays (the new page moving in, the old still leaving a moment after), the counter at once.
    await wait(800)
    await h.keyboard.press('ArrowRight')
    const turning = await h.evaluate(() => { const one = document.querySelector('[data-wrap-turning]'); return { sheets: document.querySelectorAll('[data-wrap-sheet]').length, moving: one ? getComputedStyle(one).transform !== 'none' : false } })
    const moved = await state()
    check('→ turns the page as › does, animated, the counter moving at once', moved.at === 1 && moved.count.startsWith('2 /') && (turning.sheets === 2 || turning.moving), JSON.stringify(turning))
    await wait(800)
    await h.keyboard.press('ArrowLeft')
    await wait(800)
    // Pressed fast: never kept waiting, never more than the two pages of one turn on screen.
    const slow = []
    let total = 0
    for (let i = 0; i < 16; i++) {
      const was = await state()
      await h.keyboard.press('ArrowRight')
      const now = await state()
      if (now.at === was.at) break
      total = Number(now.count.split('/')[1])
      if (now.sheets > 2 || !now.count.startsWith(`${now.at + 1} /`)) slow.push(`${now.kind}: ${now.sheets} pages drawn, counter ${now.count}`)
    }
    await wait(800)
    check('→ pressed fast moves at once every time, never more than one turn on screen', !slow.length && (await state()).sheets === 1, slow.join('; '))
    const end = await state()
    check('→ reaches the figures, last', end?.kind === 'figures' && end.count === `${total} / ${total}`, JSON.stringify(end))
    await h.keyboard.press('Home')
    check('Home goes back to the title page', (await state())?.at === 0)
    await h.keyboard.press('End')
    check('End goes to the figures', (await state())?.kind === 'figures')
    await closeIt()
    check('Esc closes it', true)

    // The month, light and dark, at each size.
    for (const look of ['light', 'dark'])
      for (const [size, w, hh] of SIZES) {
        await c.size(w, hh)
        await c.look(look)
        await open(ids.month)
        await wait(500)
        const { kinds, spilled, empty, alone } = await walk(`month-${look}-${size}`)
        const tag = `month ${look} ${size}`
        check(`${tag}: title first, figures last, lines and the journal between`, kinds[0] === 'intro' && kinds.at(-1) === 'figures' && kinds.includes('lines') && kinds.includes('journal'), kinds.join(' '))
        check(`${tag}: words on every page`, !empty.length, empty.join(' '))
        if (size !== 'small') check(`${tag}: no word past its page or under its controls`, !spilled.length, spilled.join('; '))
        check(`${tag}: every number says what it counts`, !alone.length, alone.join('; '))
        await closeIt()
      }
    await c.size(1440, 900)
    await c.look('light')

    // Reduce motion: a click turns the page with nothing played.
    await h.emulateMedia({ reducedMotion: 'reduce' })
    await open(ids.month)
    await wait(400)
    await h.locator('button[aria-label="Next page"]').click()
    await wait(60)
    const turned = await state()
    check('with Reduce motion, › turns the page at once', turned?.at === 1 && turned.sheets === 1, JSON.stringify(turned))
    await closeIt()
    await h.emulateMedia({ reducedMotion: 'no-preference' })
  }

  if (PART === 'worst') {
    const long = 'Do not act as if thou wert going to live ten thousand years. Death hangs over thee. While thou livest, while it is in thy power, be good, and let the rest of the long sentence run on past where any line should end.'
    const many = Array.from({ length: 12 }, (_, i) => ({ name: `the-history-of-the-byzantine-succession-${i + 1}`, n: 12345 - i }))
    const day = (n) => `${ids.month.slice(6)}-${String(n).padStart(2, '0')}`
    const real = await h.evaluate(([from, to]) => window.api.haligtree('wrap:book', from, to), [day(1), day(28)])
    const WORST = {
      big: {
        captures: 12345, minutes: 123456, sessions: 4321, gems: 9876,
        focusTasks: Array.from({ length: 4 }, (_, i) => ({ name: `${long.slice(0, 90)} ${i}`, minutes: 12345 - i })),
        sites: Array.from({ length: 6 }, (_, i) => ({ site: `subdomain-${i}.a-very-long-news-aggregator-name.example.com`, count: 12345 - i })),
        well: Array.from({ length: 6 }, (_, i) => `${long} ${i}`),
        book: {
          ...real,
          words: 1234567, kept: 9876, quotes: 4321, hands: 321, pages: 1234,
          lines: Array.from({ length: 6 }, (_, i) => ({ id: `w${i}`, text: long, who: 'Marcus Aurelius Antoninus Augustus, Emperor of Rome', from: 'Meditations, the twelve books, tr. George Long (1862)', thought: null })),
          thought: { text: long, passage: long, who: 'Lord Henry Wotton', from: 'The Picture of Dorian Gray', at: new Date().toISOString() },
          sources: Array.from({ length: 8 }, (_, i) => ({ title: `The History of the Decline and Fall of the Roman Empire, Volume ${i + 1}`, by: 'Edward Gibbon', n: 1234 - i })),
          finished: [{ title: 'The History of the Decline and Fall of the Roman Empire', by: 'Edward Gibbon' }],
          themes: many, used: [{ word: 'incomprehensibilities', n: 12345 }, { word: 'light', n: 999 }, { word: 'memory', n: 98 }, { word: 'perspective', n: 7 }, { word: 'sea', n: 2 }],
          longest: { title: long, words: 123456 },
          streak: { n: 28, from: day(1), to: day(28) },
          hour: { hour: 23, n: 12345 },
          journal: { days: 28, run: { n: 28, from: day(1), to: day(28) }, word: { word: 'incomprehensibilities', n: 1234 }, first: { day: day(1), line: long }, last: { day: day(28), line: long }, written: [] }
        }
      },
      empty: { captures: 0, minutes: 0, sessions: 0, gems: 0, thin: true, book: { ...real, kept: 0, quotes: 0, pages: 0, journal: { ...real.journal, days: 0 } } }
    }
    for (const [name, worst] of Object.entries(WORST))
      for (const [size, w, hh] of SIZES.slice(0, 2)) {
        await c.size(w, hh)
        await open(ids.month, worst)
        await wait(400)
        const { kinds, spilled } = await walk(`worst-${name}-${size}`)
        check(`worst ${name} ${size}: nothing past its page or under its controls`, !spilled.length, spilled.join('; '))
        if (name === 'empty') check(`worst empty ${size}: one page says there is not much yet, with nothing offered to keep`, kinds.join(' ') === 'quiet' && !(await h.locator('[data-wrap-copy], [data-wrap-save]').count()), kinds.join(' '))
        await closeIt()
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
      // On "Your month" the section opens on months (it said "this week" on the month's page); then Weeks.
      for (const unit of ['months', 'weeks']) {
        if (unit === 'weeks') { await section.locator('button', { hasText: 'Weeks' }).click(); await wait(500) }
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
      await section.locator('button', { hasText: 'Months' }).click()
    }
  }
} finally {
  await c.close()
}
done()
