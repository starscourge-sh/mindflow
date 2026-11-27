// Wrapped's book and its room, an everyday person's journey at the start of a month: the app offers last month's wrap
// as a postcard in the window's bottom right corner (the stamp the month's red cloth), they press “Open”, the window
// behind is frosted (still Haligtree, soft), the month is lit by Grainient on every page, and the last page shows their
// book from Settings bound in the month's cloth. They close it, open the week's and the year's (each its own cloth and
// its own background), and open the month again: the same cloth and the same background as the first time.
//   qa/run-one.sh out-x wrap-book [QA_SHOTS=/some/folder]
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'

const SHOTS = process.env.QA_SHOTS ?? ''
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const { check, done } = checks()
const c = await sandbox({ width: 1280, height: 800, at: '21:00' })
const { h, v } = c
const wait = (ms) => h.waitForTimeout(ms)
const shot = async (name) => SHOTS && h.screenshot({ path: join(SHOTS, `book-${name}.png`) })
const open = async (id) => {
  await h.evaluate((one) => window.dispatchEvent(new CustomEvent('haligtree:wrap', { detail: one })), id)
  await h.waitForSelector('[data-wrap-card="intro"]', { timeout: 15000 })
  await wait(1200)
}
const closeIt = async () => {
  await h.keyboard.press('Escape')
  await h.waitForSelector('[data-wrap-story]', { state: 'detached', timeout: 5000 }).catch(() => {})
  await wait(400)
}
/** The backdrop drawn now, and on the last page the book: its span, its cloth as the page paints it. */
const room = () => h.evaluate(() => {
  const book = [...document.querySelectorAll('[data-wrap-book]')].at(-1)
  const cover = book?.querySelector('[data-book-cover]')
  let cloth = ''
  if (cover) {
    const dab = document.createElement('i')
    dab.style.backgroundColor = getComputedStyle(cover).getPropertyValue('--mf-cloth')
    cover.append(dab)
    cloth = getComputedStyle(dab).backgroundColor
    dab.remove()
  }
  return { backdrop: document.querySelector('[data-wrap-backdrop]')?.getAttribute('data-wrap-backdrop') ?? '', book: book?.getAttribute('data-wrap-book') ?? '', card: !!book?.querySelector('[data-reader-card]'), cloth }
})
/** Every page by ›, the backdrop read on each; ends on the last page. */
const walk = async () => {
  const seen = new Set()
  for (let i = 0; i < 16; i++) {
    seen.add((await room()).backdrop)
    if (await h.locator('button[aria-label="Next page"]').isDisabled()) break
    await h.locator('button[aria-label="Next page"]').click({ force: true })
    await wait(1300)
  }
  await wait(1200)
  return [...seen]
}

try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  const span = await h.evaluate(() => {
    const d = new Date()
    const last = new Date(d.getFullYear(), d.getMonth() - 1, 1)
    const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7))
    const key = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`
    return { month: key(last), week: `${key(monday)}-${String(monday.getDate()).padStart(2, '0')}`, year: String(d.getFullYear()), lastYear: String(d.getFullYear() - 1) }
  })

  // A new month: last month not yet offered, the year already. The postcard comes in at the bottom right.
  await v('settings:set', { wrapOffer: true, wrapOffered: '2000-01', wrapOfferedYear: span.lastYear })
  await h.reload()
  const offered = await h.waitForSelector('[data-wrap-offer]', { timeout: 12000 }).then(() => true, () => false)
  if (!offered) {
    // Only offered with enough to tell: the failure says whether last month was too thin to offer.
    await h.evaluate((one) => window.dispatchEvent(new CustomEvent('haligtree:wrap', { detail: one })), `month:${span.month}`)
    await h.waitForSelector('[data-wrap-page-card]:not([data-wrap-page-card="loading"])', { timeout: 15000 }).catch(() => {})
    const thin = (await h.locator('[data-wrap-card="quiet"]').count()) > 0
    check(`last month (${span.month}) is offered as a postcard`, false, thin ? 'no card came: last month is too thin to wrap in this sandbox' : 'no card came, though last month has pages')
    await closeIt()
  } else {
    await wait(600)
    await shot('01-offer')
    const card = await h.evaluate(() => {
      const one = document.querySelector('[data-wrap-offer]')
      const r = one.getBoundingClientRect()
      // Every control that shows (not see-through, not hidden) under the card.
      const hit = [...document.querySelectorAll('button, a[href], [role="button"], input, textarea, select, [data-toast], [data-hint-line]')]
        .filter((b) => !one.contains(b) && b.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
        .filter((b) => { const q = b.getBoundingClientRect(); return q.width && q.height && q.right > r.left && q.left < r.right && q.bottom > r.top && q.top < r.bottom })
        .map((b) => (b.textContent || b.getAttribute('aria-label') || '').trim().slice(0, 20))
      // Anything lying on its own buttons: the topmost thing at each button's middle is not the button.
      const buried = [...one.querySelectorAll('button')].filter((b) => { const q = b.getBoundingClientRect(); const top = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); return !top || !b.contains(top) }).map((b) => b.textContent.trim())
      // Inside the page's frame (the rightmost pane), 12px or more from its right and bottom edges.
      const pane = [...document.querySelectorAll('[data-pane]')].map((p) => p.getBoundingClientRect()).filter((p) => p.width).reduce((a, b) => (!a || b.right > a.right ? b : a), null) ?? { right: innerWidth, bottom: innerHeight }
      return { buried, inFrame: r.right <= pane.right - 12 && r.bottom <= pane.bottom - 12, wide: Math.round(r.width), id: one.getAttribute('data-wrap-offer'), right: innerWidth - r.right, bottom: innerHeight - r.bottom, left: r.left, docked: !!one.closest('[data-corner-dock]'), postcard: !!one.querySelector('[data-postcard]'), stamp: one.querySelector('[data-wrap-offer-stamp]')?.getAttribute('data-wrap-offer-stamp') ?? '', covers: hit, cards: document.querySelectorAll('[data-wrap-offer]').length }
    })
    check(`the offer is last month's (${span.month}), one card only`, card.id === `month:${span.month}` && card.cards === 1, JSON.stringify(card))
    check('it covers no control or notice that shows, and nothing lies on its own buttons', !card.covers.length && !card.buried.length, JSON.stringify(card))
    check('it sits at the right inside the page frame, 12px or more from its edges, the milestone card\'s size (under 400px), never the sidebar', !card.docked && card.inFrame && card.wide < 400 && card.left > 640, JSON.stringify(card))
    check('it is a postcard, its stamp the month\'s red cloth', card.postcard && card.stamp === 'red', JSON.stringify(card))
    await h.locator('[data-wrap-open]').click()
    await h.waitForSelector(`[data-wrap-story="month:${span.month}"]`, { timeout: 15000 }).then(() => check('“Open” opens that month\'s Wrapped', true), () => check('“Open” opens that month\'s Wrapped', false, 'no story'))
    await wait(1200)
    check('the offer is gone once opened', !(await h.locator('[data-wrap-offer]').count()))
    await closeIt()
  }

  // Opening, from ⌘K's middle: the room changes first (the window behind dims and softens, no card yet), then the slider
  // grows to its place in one motion. Read every frame from the ask to rest: the slider only ever grows, never past its
  // size at rest, and the moving light inside it is drawn at one size throughout (never resized, never drawn afresh).
  await h.evaluate(() => {
    const t0 = performance.now()
    const rows = (window.__wrapOpening = [])
    const opacityOf = (sel) => { const one = document.querySelector(sel); return one ? Number(getComputedStyle(one).opacity) : null }
    const tick = () => {
      const slider = document.querySelector('[data-wrap-slider]')
      const canvas = slider?.querySelector('[data-wrap-backdrop] canvas')
      const r = slider?.getBoundingClientRect()
      rows.push({ t: Math.round(performance.now() - t0), w: r ? r.width : null, op: slider ? Number(getComputedStyle(slider).opacity) : null, canvas: canvas ? `${canvas.width}x${canvas.height}/${canvas.clientWidth}x${canvas.clientHeight}` : null, page: opacityOf('[data-wrap-page-card]'), frost: opacityOf('[data-wrap-frost]') })
      if (performance.now() - t0 < 2500) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
  await h.evaluate((one) => window.dispatchEvent(new CustomEvent('haligtree:wrap', { detail: one })), `month:${span.month}`)
  await h.waitForSelector('[data-wrap-card="intro"]', { timeout: 15000 })
  await wait(2600)
  const film = await h.evaluate(() => window.__wrapOpening)
  const shown = film.filter((one) => one.w !== null && one.op > 0.02)
  const first = film.find((one) => one.frost !== null && one.frost > 0.1)
  const rest = shown.at(-1)?.w ?? 0
  const shrank = shown.filter((one, i) => i && one.w < shown[i - 1].w - 0.5).map((one) => one.t)
  const over = shown.filter((one) => one.w > rest + 0.5).map((one) => one.t)
  // Read only where the slider shows: React Bits' canvases are 300x150 for the one frame between being laid down and
  // their first sizing (their effect), which falls in the room's lead, while the slider is still unseen.
  const sizes = [...new Set(shown.map((one) => one.canvas).filter(Boolean))]
  check('opening: the room dims and softens first, with no card on it yet', !!first && first.op !== null && first.op < 0.02 && first.page < 0.02, JSON.stringify(first))
  check('then the slider grows to its place in one motion: never smaller than a frame before, never larger than at rest', shown.length > 5 && !shrank.length && !over.length, JSON.stringify({ frames: shown.length, rest, shrank, over }))
  check('the moving light inside it is drawn at one size from the first frame it shows (never resized or drawn afresh)', sizes.length === 1 && !!shown[0]?.canvas, sizes.join(' then '))
  check('the page comes up only once the slider shows', !film.some((one) => one.page > 0.05 && !(one.op > 0.5)), JSON.stringify(film.find((one) => one.page > 0.05)))
  const set = await h.evaluate(() => {
    const r = document.querySelector('[data-wrap-slider]').getBoundingClientRect()
    const p = document.querySelector('[data-wrap-page-card]').getBoundingClientRect()
    return { slider: [r.left, r.top, r.right, r.bottom].map(Math.round), inset: [p.left - r.left, p.top - r.top, r.right - p.right, r.bottom - p.bottom].map(Math.round), stage: document.querySelector('[data-wrap-slider]').getAttribute('data-stage'), w: innerWidth, h: innerHeight }
  })
  check('then the slider sits as a card in the window, the dimmed app round it, the page inset inside it', set.stage === 'set' && set.slider[0] > 20 && set.slider[1] > 20 && set.slider[2] < set.w - 20 && set.slider[3] < set.h - 20 && set.inset.slice(0, 3).every((n) => n >= 20) && set.inset[3] >= 60, JSON.stringify(set))
  await closeIt()

  // The window behind is frosted: the app's frost, on a layer not inside the fading dialog, so it blurs from the first frame.
  await open(`month:${span.month}`)
  const frost = await h.evaluate(() => {
    const one = document.querySelector('[data-wrap-frost]')
    if (!one) return null
    let inside = false
    for (let at = one.parentElement; at && at !== document.documentElement; at = at.parentElement) {
      const s = getComputedStyle(at)
      if (Number(s.opacity) < 1 || s.maskImage !== 'none' || s.filter !== 'none' || s.transform !== 'none') inside = true
    }
    return { filter: getComputedStyle(one).backdropFilter, off: one.hasAttribute('data-frost-off'), inside, under: Number(getComputedStyle(one).zIndex) < Number(getComputedStyle(document.querySelector('[data-wrap-story]')).zIndex) }
  })
  check('the window behind Wrapped is blurred, from a layer under the dialog that nothing round it fades', !!frost && /blur\(/.test(frost.filter) && !frost.off && !frost.inside && frost.under, JSON.stringify(frost))
  await shot('02-month-title')

  // The month: Grainient on every page, the book in red cloth on the last.
  const monthLooks = await walk()
  const month1 = await room()
  await shot('03-month-last')
  check('the month is lit by Grainient on every page', monthLooks.join() === 'grain', monthLooks.join())
  check('the last page shows the book from Settings, bound for the month', month1.book === 'month' && month1.card && !!month1.cloth, JSON.stringify(month1))
  // It tips toward the pointer, as in Settings.
  const hold = await h.locator('[data-wrap-book] [data-reader-hold]').boundingBox()
  const pose = () => h.evaluate(() => document.querySelector('[data-wrap-book] .mf-book-case')?.style.transform ?? '')
  const before = await pose()
  await h.mouse.move(hold.x + hold.width * 0.9, hold.y + hold.height * 0.2, { steps: 6 })
  await wait(500)
  check('the book turns under the pointer', (await pose()) !== before, before)
  await closeIt()

  // The week and the year: each its own cloth and its own background.
  await open(`week:${span.week}`)
  const weekLooks = await walk()
  const week = await room()
  await shot('04-week-last')
  await closeIt()
  await open(`year:${span.year}`)
  const yearLooks = await walk()
  const year = await room()
  await shot('05-year-last')
  await closeIt()
  check('the week is lit by Gradient Blinds on every page, the year by Silk', weekLooks.join() === 'blinds' && yearLooks.join() === 'silk', `${weekLooks} / ${yearLooks}`)
  check('the week, the month and the year are bound in three different cloths', week.cloth && year.cloth && new Set([week.cloth, month1.cloth, year.cloth]).size === 3, JSON.stringify({ week: week.cloth, month: month1.cloth, year: year.cloth }))

  // The month again: the same cloth, the same background, never dealt afresh.
  await open(`month:${span.month}`)
  const again = await walk()
  const month2 = await room()
  check('opened again, the month wears the same cloth and the same background', month2.cloth === month1.cloth && again.join() === 'grain', JSON.stringify({ first: month1.cloth, again: month2.cloth, looks: again }))
  await closeIt()
  check('no errors in the window', !c.errors.length, c.errors.slice(0, 3).join(' | '))
} finally {
  await c.close()
}
done()
