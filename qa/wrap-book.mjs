// The digest's book and its room, an everyday person's journey on a Sunday evening (the clock set to the coming Sunday
// at 21:00, so it runs the same any day): the week's digest is out. It is Home's one hero, Start here's card with its
// ticket, the week's figures, the day's own thing one line under it; Home in the sidebar has a dot. Off Home its
// ticket lands in the sidebar's corner, whose × sends it off the corner only. “The week's page” goes to the Week; the
// ticket opens the week's digest, and after, even after a reload, it is first among what you opened lately: no
// ticket, no dot. The evening offer says “Close the week”.
// Then last month's digest: the window behind is frosted (still Haligtree, soft), the month is lit by Grainient on
// its title and last pages and each page between by its own chapter's light, the figures page shows their book from
// Settings bound in the month's cloth, and the goal page ends it. They close it, open the week's and the year's (each
// its own cloth and its own background; the week's last page answered and kept is a task across next week, one bar on
// the Calendar, no new goal), and open the month again: the same cloth and the same lights as the first time.
// Each page is read once it has come to rest (about 4 s), so the whole walk takes about four minutes:
//   SOLO_MAX=600 qa/run-one.sh out-x wrap-book [QA_SHOTS=/some/folder]
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { pastArrival, sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'

const SHOTS = process.env.QA_SHOTS ?? ''
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const { check, done } = checks()
const c = await sandbox({ width: 1280, height: 800, at: '21:00', weekday: 0 })
const { h, v } = c
const wait = (ms) => h.waitForTimeout(ms)
const shot = async (name) => SHOTS && h.screenshot({ path: join(SHOTS, `book-${name}.png`) })
const open = async (id) => {
  await h.evaluate((one) => window.dispatchEvent(new CustomEvent('haligtree:wrap', { detail: one })), id)
  await h.waitForSelector('[data-wrap-card="intro"]', { timeout: 15000 })
  await pastArrival(h)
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
/**
 * Every page in turn, with › on the foot (the pointer held on the foot, so no page turns by itself under the walk): each
 * page's kind and the light lit behind it, in order ("intro:grain", "lines:glyphs", ...). The light changes once a
 * turned page has come to rest, so each is read after it has settled.
 */
/** What the month's "How the days felt" page said, read as the walk passes it. */
let moodPage = null
/**
 * The bound book, read on the figures page. Since 5 Dec the digest ends on its goal page, after the figures (work list:
 * "wraps/digests end with asking if ill have a goal for the next period? e.g how banks may give you a 2026 wrapped then
 * ask you of your number 1 money goal for 2027", 4bbfdd33a), so the Settings book is on the page before the last.
 */
let bound = null
const walk = async () => {
  const foot = await h.locator('[data-wrap-controls]').boundingBox()
  if (foot) await h.mouse.move(foot.x + 6, foot.y + foot.height / 2)
  const pages = []
  bound = null
  for (let i = 0; i < 16; i++) {
    // A page turned forward comes to rest only after its name is written on before it (INTER, 2.8 s, 4 Dec) and its one
    // accent: the light behind changes then, so a page left sooner never lights in its own kind.
    await wait(i === 0 ? 1300 : 3900)
    const kind = await h.evaluate(() => document.querySelector('[data-wrap-story]')?.getAttribute('data-wrap-card') ?? '')
    const now = await room()
    pages.push(`${kind}:${now.backdrop}`)
    if (kind === 'figures') bound = now
    if (kind === 'moods') {
      moodPage = await h.evaluate(() => ({ lines: document.querySelector('[data-wrap-mood-lines]')?.textContent ?? '', dots: document.querySelectorAll('[data-wrap-moods] span[title]').length }))
      if (SHOTS) await shot('03b-month-moods')
    }
    // A page at rest is plain paper: the crumpled paper is the lead-in's alone (the owner, 6 Dec).
    paper.pages += await h.locator('[data-wrap-crumple]').count()
    if (await h.locator('button[aria-label="Next page"]').isDisabled()) break
    await h.locator('button[aria-label="Next page"]').click({ force: true })
    // The page's name alone on the crumpled paper, just after the turn (once drawn: the first opening draws it).
    if (i === 0) {
      paper.lead = await h.locator('[data-wrap-lead-in] [data-wrap-crumple]').waitFor({ timeout: 1500 }).then(() => true, () => false)
      // With the grain every other page has (the owner, 6 Dec), its name written on by now.
      paper.grain = (await h.locator('[data-wrap-lead-in] [data-wrap-grain-layer]').count()) === 1
      if (SHOTS) { await h.waitForTimeout(1300); await shot('02-lead-in') }
    }
  }
  return pages
}
/** The crumpled paper: on the first lead-in of a walk, and how often it was found on a page at rest (never, it should be). */
const paper = { lead: false, grain: false, pages: 0 }
/**
 * The rule since work list 151: the title page and the last page wear the span's own light (the week Gradient Blinds,
 * the month Grainient, the year Silk, the week Grainient); every page between wears its own kind's (wrap-backdrop.tsx KIND_LOOK), so two
 * pages of different kinds may differ and one kind always looks the same (the owner, 27 Nov: "One per page kind or per
 * span so it stays interesting"; still so in wrap-backdrop.tsx's four chapter lights, 3 Dec). Reads the walk and says
 * what breaks it.
 */
const KIND_LOOK = { lines: 'glyphs', thought: 'glyphs', own: 'glyphs', themes: 'glyphs', tag: 'glyphs', words: 'glyphs', pictures: 'glyphs', reading: 'beams', met: 'beams', journal: 'silk', learned: 'silk', well: 'silk', habits: 'silk', days: 'silk', moods: 'silk', hours: 'galaxy', focus: 'galaxy', sites: 'galaxy', plan: 'galaxy', goals: 'galaxy' }
const litWrong = (pages, own) => pages.filter((one, i) => {
  const [kind, look] = one.split(':')
  const want = i === 0 || i === pages.length - 1 || !KIND_LOOK[kind] ? own : KIND_LOOK[kind]
  return look !== want
})

try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  const span = await h.evaluate(() => {
    const d = new Date()
    const last = new Date(d.getFullYear(), d.getMonth() - 1, 1)
    const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7))
    const key = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`
    return { month: key(last), thisMonth: key(d), week: `${key(monday)}-${String(monday.getDate()).padStart(2, '0')}`, year: String(d.getFullYear()), lastYear: String(d.getFullYear() - 1) }
  })

  // Sunday: only the week left to arrive. This month's (its last two days) or the year's (from 20 December) would come
  // first, so they are marked seen; the week's is not. Its corner stamp starts on the corner.
  await h.evaluate(() => localStorage.removeItem('wraps-away'))
  await v('settings:set', { wrapOffer: true, wrapsSeen: [`month:${span.thisMonth}`, `year:${span.year}`] })
  // A journaler's last month, every day with a mood they set (the owner, 5 Dec: "notice patterns over time ... connected
  // to the day of the week"): Sundays low, Saturdays bright, the rest even or good. The month's digest says so, counted.
  const [yy, mm] = span.month.split('-').map(Number)
  for (let day = 1; day <= new Date(yy, mm, 0).getDate(); day++) {
    const weekday = new Date(yy, mm - 1, day).getDay()
    await v('mood:set', `${span.month}-${String(day).padStart(2, '0')}`, weekday === 0 ? 2 : weekday === 6 ? 5 : 3 + (day % 2))
  }
  await c.go('home')
  await h.reload()
  // The week's digest is Home's one hero: Start here's card, its ticket where the sticker sits.
  const brief = h.locator('[data-home-brief]')
  const ticket = brief.locator(`[data-wrap-ticket="week:${span.week}"]`)
  const came = await ticket.waitFor({ timeout: 15000 }).then(() => true, () => false)
  if (!came) {
    // Only arrives with enough to tell: the failure says whether this week was too thin in this sandbox.
    const week = await v('digest:week', span.week).catch(() => null)
    check(`the week's digest (week:${span.week}) is Home's hero`, false, `no ticket came; the week holds ${JSON.stringify(week)}; tickets there: ${await h.locator('[data-wrap-ticket]').evaluateAll((all) => all.map((one) => one.getAttribute('data-wrap-ticket')).join() || 'none')}`)
  } else {
    await wait(800)
    await shot('01-arrival')
    const hero = await h.evaluate(() => {
      const one = document.querySelector('[data-home-brief]')
      // Anything lying on its own buttons: the topmost thing at each button's middle is not the button.
      const buried = [...one.querySelectorAll('button')].filter((b) => { const q = b.getBoundingClientRect(); const top = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); return !top || !b.contains(top) }).map((b) => b.textContent.trim().slice(0, 30))
      return {
        buried, tickets: document.querySelectorAll('[data-wrap-ticket]').length, sticker: !!one.querySelector('[data-sticker], .mf-sticker'),
        title: [...one.querySelectorAll('button')].map((b) => b.textContent.trim()).find((t) => /digest is out/.test(t)) ?? null,
        also: one.querySelector('[data-brief-also]')?.textContent ?? null,
        figures: !!one.querySelector('[data-week-figures]'), zeros: [...one.querySelectorAll('[data-digest]')].filter((n) => /^0\b/.test(n.textContent.trim())).length,
        weekPage: !!one.querySelector('[data-digest-week]'), banners: document.querySelectorAll('[data-wrap-arrival]').length
      }
    })
    check('the week\'s digest is Home\'s one hero: its ticket in Start here, "Your week’s digest is out", no second banner', hero.tickets === 1 && hero.title === 'Your week’s digest is out' && !hero.banners, JSON.stringify(hero))
    check('…one line under its title, its figure on the ticket alone (never said three times)', !hero.figures && !hero.weekPage, JSON.stringify(hero))
    check('…the day\'s own thing still there, one line under it ("Also today")', !!hero.also, JSON.stringify(hero))
    check('…and nothing lies on its buttons', !hero.buried.length, JSON.stringify(hero.buried))
    check('Home in the sidebar has a dot while it waits', (await h.locator('[data-side-dot="wrap"]').count()) === 1)
    check('on Home, the corner keeps quiet: Home has it', !(await h.locator('[data-wrap-corner]').count()))

    // Off Home: the same ticket lands in the sidebar's corner, where achievements land; its × sends it off the corner
    // only, and Home keeps its hero.
    await c.go('inbox')
    const corner = h.locator(`[data-wrap-corner="week:${span.week}"]`)
    const landed = await corner.waitFor({ timeout: 8000 }).then(() => true, () => false)
    check('off Home, its ticket lands in the sidebar\'s corner', landed && (await corner.locator('[data-wrap-ticket]').count()) === 1)
    await corner.hover().catch(() => {})
    await corner.locator('[data-wrap-away]').click()
    await wait(900)
    await c.go('home')
    await ticket.waitFor({ timeout: 8000 }).catch(() => {})
    check('the corner\'s × sends it off the corner only: Home\'s hero and the dot stay', !(await corner.count()) && (await ticket.count()) === 1 && (await h.locator('[data-side-dot="wrap"]').count()) === 1)

    // Away and back: the hero still waits on Home (only opening it puts it away).
    await c.go('weekpage'); await wait(1200)
    await c.go('home')
    await ticket.waitFor({ timeout: 8000 }).catch(() => {})
    check('back on Home the hero still waits (only opening it puts it away)', (await ticket.count()) === 1)

    // On a Sunday evening the evening offer carries the week's closing, the week card's old button.
    const evening = await h.locator('[data-close-day-offer]').first().textContent().catch(() => '')
    check('the evening offer says it is Sunday evening, with “Close the week”', /Sunday evening/.test(evening) && (await h.locator('[data-close-day-offer] button', { hasText: 'Close the week' }).count()) >= 1, evening.replace(/\s+/g, ' '))

    // The ticket opens the week's digest; closed, after a reload too, Start here is the day's own again and the digest
    // is first among what you opened lately.
    await ticket.click()
    await h.waitForSelector(`[data-wrap-story="week:${span.week}"]`, { timeout: 15000 }).then(() => check('the ticket opens that week\'s digest', true), () => check('the ticket opens that week\'s digest', false, 'no story'))
    await wait(1200)
    await closeIt()
    await h.reload()
    await h.waitForSelector('[data-home-brief]', { timeout: 15000 }).catch(() => {})
    await wait(3000)
    const tile = h.locator(`[data-wrap-tile="week:${span.week}"]`)
    check('once opened: no ticket on Home or in the corner, no dot, and after a reload it is among what you opened lately', !(await h.locator('[data-wrap-ticket], [data-wrap-corner]').count()) && !(await h.locator('[data-side-dot="wrap"]').count()) && (await tile.count()) === 1)
    await tile.click()
    await h.waitForSelector(`[data-wrap-story="week:${span.week}"]`, { timeout: 15000 }).then(() => check('its tile opens it again', true), () => check('its tile opens it again', false, 'no story'))
    await closeIt()
  }

  // Opening, from ⌘K's middle: the room changes first (the window behind dims and softens, no card yet). This is the
  // month's first opening, so it is the full arrival (the owner's 2 Dec ask, the onboarding's staging): the light covers
  // the whole window, then the scene draws in to the card in one motion, only ever smaller, ending at its rest size (a
  // later opening grows from the middle instead, and only ever grows). Read every frame from the ask to rest; the moving
  // light inside it is drawn at one size throughout (never resized, never drawn afresh).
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
  await pastArrival(h)
  await wait(2600)
  const film = await h.evaluate(() => window.__wrapOpening)
  const shown = film.filter((one) => one.w !== null && one.op > 0.02)
  const first = film.find((one) => one.frost !== null && one.frost > 0.1)
  const rest = shown.at(-1)?.w ?? 0
  const shrank = shown.filter((one, i) => i && one.w < shown[i - 1].w - 0.5).map((one) => one.t)
  const grew = shown.filter((one, i) => i && one.w > shown[i - 1].w + 0.5).map((one) => one.t)
  const over = shown.filter((one) => one.w > rest + 0.5).map((one) => one.t)
  const under = shown.filter((one) => one.w < rest - 0.5).map((one) => one.t)
  const full = await h.evaluate(() => document.querySelector('[data-wrap-slider]')?.getAttribute('data-wrap-arrival') === 'full')
  // Read only where the slider shows: React Bits' canvases are 300x150 for the one frame between being laid down and
  // their first sizing (their effect), which falls in the room's lead, while the slider is still unseen.
  const sizes = [...new Set(shown.map((one) => one.canvas).filter(Boolean))]
  check('opening: the room dims and softens first, with no card on it yet', !!first && first.op !== null && first.op < 0.02 && first.page < 0.02, JSON.stringify(first))
  if (full) check('then the light covers the window and the scene draws in to the card in one motion: never larger than a frame before, never smaller than at rest', shown.length > 5 && !grew.length && !under.length, JSON.stringify({ frames: shown.length, rest, grew, under }))
  else check('then the slider grows to its place in one motion: never smaller than a frame before, never larger than at rest', shown.length > 5 && !shrank.length && !over.length, JSON.stringify({ frames: shown.length, rest, shrank, over }))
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
  check('the window behind the digest is blurred, from a layer under the dialog that nothing round it fades', !!frost && /blur\(/.test(frost.filter) && !frost.off && !frost.inside && frost.under, JSON.stringify(frost))
  await shot('02-month-title')

  // The month: Grainient on its title and last pages, each page between in its own kind's light; the book in red cloth on the last.
  const monthLooks = await walk()
  const month1 = bound ?? {}
  await shot('03-month-last')
  // Back one page to the figures, where the book is, to tip it.
  await h.keyboard.press('ArrowLeft')
  await wait(1500)
  check('the month is lit by Grainient on its title and last pages, each page between by its own kind', monthLooks.length > 2 && !litWrong(monthLooks, 'grain').length, monthLooks.join(' '))
  check('a page turned on starts with its name on crumpled, grained paper; the pages themselves are plain paper', paper.lead && paper.grain && paper.pages === 0, JSON.stringify(paper))
  check('the month\'s digest has "How the days felt": Sundays read lower than Saturdays, with the figures, a dot a day', !!moodPage && /Sundays read lower than Saturdays: 2\.0 against 5\.0 out of 5/.test(moodPage.lines) && moodPage.dots >= 28, JSON.stringify(moodPage))
  check('the figures page shows the book from Settings, bound for the month, before the goal page ends it',month1.book === 'month' && month1.card && !!month1.cloth, JSON.stringify(month1))
  // It tips toward the pointer, as in Settings.
  const hold = await h.locator('[data-wrap-book] [data-reader-hold]').boundingBox()
  const pose = () => h.evaluate(() => document.querySelector('[data-wrap-book] .mf-book-case')?.style.transform ?? '')
  const before = await pose()
  await h.mouse.move(hold.x + hold.width * 0.9, hold.y + hold.height * 0.2, { steps: 6 })
  await wait(500)
  check('the book turns under the pointer', (await pose()) !== before, before)
  await closeIt()

  // Goals and their steps (the owner, 6 Dec: "what goals got attention this week and which did not"). An everyday
  // person makes a goal, makes two tasks steps on it (one from the task's “Goal” row), ticks one done, and finds both
  // on the goal's page: "2 steps, 1 done", the step done in its log. The week's digest then lists that goal among the
  // ones that got time, and a goal set with nothing done on it among the untouched, with “Keep it” and “Give it up”.
  // Due in three days, so the Calendar's month shows its day (a goal is a mark on that day, never a bar).
  const dueSoon = await h.evaluate(() => { const d = new Date(); d.setDate(d.getDate() + 3); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` })
  const worked = await v('goal:new', 'Write the conference talk', dueSoon)
  const idle = await v('goal:new', 'Learn to juggle three balls', dueSoon)
  const outline = await v('task:add', 'Outline the talk', undefined, true)
  const second = await v('task:add', 'Pick three examples for the talk', undefined, true)
  await c.go('tasks')
  await h.evaluate((id) => window.api.openInHome('task', id), outline.id)
  await h.locator('[data-task-goal-pick]').click({ timeout: 8000 }).catch(() => {})
  await h.locator(`[data-goal-pick="${worked}"]`).click({ timeout: 4000 }).catch(() => {})
  await wait(800)
  await v('task:save', second.id, { goal: worked })
  const tick = h.locator(`[data-row][data-id="${outline.id}"]`).locator('xpath=ancestor-or-self::*[.//button[@data-task-tick]][1]').locator('[data-task-tick]').first()
  if (await tick.count()) await tick.click()
  else await v('task:done', outline.id)
  await wait(1200)
  const linked = (await v('tasks')).filter((one) => one.goal === worked).length
  await h.evaluate((id) => window.api.openInHome('goal', id), worked)
  await h.waitForSelector('[data-goal-steps-count]', { timeout: 8000 }).catch(() => {})
  const page = await h.evaluate(() => ({ count: document.querySelector('[data-goal-steps-count]')?.textContent ?? '', done: [...document.querySelectorAll('[data-goal-trail="done"]')].map((one) => one.textContent ?? '') }))
  await shot('03b-goal-steps')
  check('a task picked from its “Goal” row and one set from elsewhere are both steps: the goal\'s page says "2 steps, 1 done" and logs the step done, named by its task',
    linked === 2 && page.count === '2 steps, 1 done' && page.done.some((one) => /Outline the talk/.test(one)), JSON.stringify({ linked, ...page }))
  await open(`week:${span.week}`)
  for (let i = 0; i < 20 && (await h.evaluate(() => document.querySelector('[data-wrap-story]')?.getAttribute('data-wrap-card'))) !== 'goals'; i++) {
    await h.keyboard.press('ArrowRight')
    await wait(700)
  }
  await wait(2500)
  const goalsPage = await h.evaluate(({ a, b }) => ({
    kind: document.querySelector('[data-wrap-story]')?.getAttribute('data-wrap-card'),
    worked: document.querySelector(`[data-wrap-goal="${a}"]`)?.textContent ?? null,
    idle: document.querySelector(`[data-wrap-goal-untouched="${b}"]`)?.textContent ?? null,
    idleTouched: !!document.querySelector(`[data-wrap-goal="${b}"]`)
  }), { a: worked, b: idle })
  await shot('03c-week-goals')
  check('the week\'s digest has "Your goals": the worked goal among those that got time (its step done), the idle one set apart as untouched with “Keep it” and “Give it up”',
    goalsPage.kind === 'goals' && /1 step done/.test(goalsPage.worked ?? '') && /Untouched/.test(goalsPage.idle ?? '') && /Keep it/.test(goalsPage.idle ?? '') && /Give it up/.test(goalsPage.idle ?? '') && !goalsPage.idleTouched,
    JSON.stringify(goalsPage))
  await closeIt()

  // The week and the year: each its own cloth and its own background.
  await open(`week:${span.week}`)
  const weekLooks = await walk()
  const week = bound ?? {}
  await shot('04-week-last')
  // The week's last page asks for one goal for next week. An everyday person types theirs and keeps it: it is a task
  // across next week, Monday to Sunday, one bar on the Calendar, and no new goal (the owner, 6 Dec: "goal vs multi-day task?").
  const goalsBefore = (await v('items', 'goal')).length
  const nextWeek = await h.evaluate(() => {
    const key = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
    const d = new Date()
    return { mon: key(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)), sun: key(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7)) }
  })
  const answer = h.locator('[data-wrap-next] input')
  const line = await h.locator('[data-wrap-next]').locator('xpath=..').textContent().catch(() => '')
  if (await answer.count()) {
    await answer.click()
    await h.keyboard.type('Finish chapter three', { delay: 20 })
    await h.keyboard.press('Enter')
    await wait(1200)
  }
  const kept = (await h.locator('[data-wrap-next-kept]').textContent().catch(() => '')) ?? ''
  const madeTask = (await v('tasks')).find((one) => one.title === 'Finish chapter three' && one.status === 'open')
  const dayOf = (iso) => { const x = new Date(iso); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` }
  check(`the week's last page says it goes to Tasks across next week, and kept, it is a task from ${nextWeek.mon} to ${nextWeek.sun}, no new goal`,
    /It goes to Tasks, across next week/.test(line ?? '') && /Kept in Tasks, across next week/.test(kept) && !!madeTask?.dueAt && dayOf(madeTask.dueAt) === nextWeek.mon && madeTask.spanEnd === nextWeek.sun && (await v('items', 'goal')).length === goalsBefore,
    JSON.stringify({ line: (line ?? '').replace(/\s+/g, ' ').slice(0, 160), kept, task: madeTask && { due: madeTask.dueAt, to: madeTask.spanEnd }, goals: [goalsBefore, (await v('items', 'goal')).length] }))
  await closeIt()
  // On the Calendar's Month: one bar from next Monday's left edge to next Sunday's right edge.
  if (madeTask) {
    await c.go('calendar')
    await wait(1200)
    await h.mouse.click(700, 30).catch(() => {})
    await h.keyboard.press('m')
    await wait(1200)
    const bar = await h.evaluate(({ id, mon, sun }) => {
      const pieces = [...document.querySelectorAll(`[data-cal-level] [data-cal-task-bar="${id}"]`)].map((el) => el.getBoundingClientRect())
      const [a, b] = [mon, sun].map((day) => document.querySelector(`[data-cal-level] [data-day="${day}"]`)?.getBoundingClientRect())
      if (!a || !b) return { pieces: pieces.length, cells: false }
      return { pieces: pieces.length, cells: true, starts: pieces.some((r) => Math.abs(r.left - a.left) < 10 && r.top >= a.top && r.bottom <= a.bottom), ends: pieces.some((r) => Math.abs(r.right - b.right) < 10 && r.top >= b.top && r.bottom <= b.bottom) }
    }, { id: madeTask.id, ...nextWeek })
    await shot('04b-week-task-on-calendar')
    check('the Calendar\'s Month draws it as one bar across next week, Monday to Sunday', bar.pieces >= 1 && bar.starts && bar.ends, JSON.stringify(bar))
    // The goal from the journey above: one mark on its due day, inside that day's box, and no bar anywhere.
    const mark = await h.evaluate(({ id, day }) => {
      const marks = [...document.querySelectorAll(`[data-cal-level] [data-cal-goal="${id}"]`)].map((el) => el.getBoundingClientRect())
      const cell = document.querySelector(`[data-cal-level] [data-day="${day}"]`)?.getBoundingClientRect()
      return { marks: marks.length, inDay: !!cell && marks.every((r) => r.left >= cell.left - 1 && r.right <= cell.right + 1 && r.top >= cell.top - 1 && r.bottom <= cell.bottom + 1), bars: document.querySelectorAll(`[data-cal-level] [data-cal-task-bar="${id}"]`).length, hand: marks.length ? getComputedStyle(document.querySelector(`[data-cal-goal="${id}"]`)).cursor : '' }
    }, { id: worked, day: dueSoon })
    await shot('04c-goal-mark-on-calendar')
    check('a goal shows on the Calendar\'s Month as one mark on its due day, inside that day, with the hand, and never as a bar', mark.marks === 1 && mark.inDay && !mark.bars && mark.hand === 'pointer', JSON.stringify(mark))
  }
  await closeIt()
  await open(`year:${span.year}`)
  const yearLooks = await walk()
  const year = bound ?? {}
  await shot('05-year-last')
  await closeIt()
  check('the week opens and closes in Grainient, the year in Silk, each page between in its own kind\'s light', weekLooks.length > 1 && yearLooks.length > 1 && !litWrong(weekLooks, 'grain').length && !litWrong(yearLooks, 'silk').length, `${weekLooks.join(' ')} / ${yearLooks.join(' ')}`)
  check('the week, the month and the year are bound in three different cloths', week.cloth && year.cloth && new Set([week.cloth, month1.cloth, year.cloth]).size === 3, JSON.stringify({ week: week.cloth, month: month1.cloth, year: year.cloth }))

  // The month again: the same cloth and the same lights in the same order, never dealt afresh.
  await open(`month:${span.month}`)
  const again = await walk()
  const month2 = bound ?? {}
  check('opened again, the month wears the same cloth and the same lights, page by page', month2.cloth === month1.cloth && again.join() === monthLooks.join(), JSON.stringify({ first: month1.cloth, again: month2.cloth, looks: again, before: monthLooks }))
  await closeIt()
  check('no errors in the window', !c.errors.length, c.errors.slice(0, 3).join(' | '))
} finally {
  await c.close()
}
done()
