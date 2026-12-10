// A task that runs over days (item 307), as an everyday person meets it on a Wednesday afternoon: types
// "redo the outline monday to friday" into Today's add bar; Today's week strip shows one rule Monday to Friday with
// today marked; the task is in Today's list once, as "Day 3 of 5"; its tick touches it today (it stays on the list, a
// dot on its day); its end dragged from Friday to Saturday, with Undo; then Upcoming shows the four-week timeline.
// QA_SHOTS=dir keeps the strip light and dark, on Today and on Upcoming.
//   QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox node qa/task-span.mjs
import { checks } from './harness.mjs'
import { sandbox, CALM_HOUR } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
// Wednesday, so "monday to friday" is this week's and already running.
const c = await sandbox({ width: 1300, height: 860, at: CALM_HOUR, weekday: 3 })
const { h, v, go } = c
const shots = process.env.QA_SHOTS
// The days as the app keys them ("2026-12-02"), from the app's own moved clock: Monday, today (Wednesday), Friday, Saturday.
const [monday, today, friday, saturday] = [-2, 0, 2, 3].map((days) => {
  const day = c.now()
  day.setDate(day.getDate() + days)
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
})
const NAME = 'redo the outline'
try {
  await v('settings:set', { sounds: false, hintRate: 0, motion: false })
  await go('today'); await h.waitForTimeout(900)
  const strip = h.locator('[data-span-strip="week"]')
  check('zero rule: no strip on Today while nothing runs over days', !(await strip.count()))

  const field = h.locator('[data-task-input]').first()
  await field.click()
  await h.keyboard.type(`${NAME} monday to friday`)
  await h.waitForTimeout(350)
  const chip = await h.locator('[data-task-chip="date"]').first().textContent().catch(() => null)
  check('the add bar reads both ends before Enter', !!chip && / to /.test(chip), chip)
  await h.keyboard.press('Enter')
  for (let i = 0; i < 40 && !(await strip.count()); i++) await h.waitForTimeout(100)
  await h.waitForTimeout(400)

  const bar = h.locator('[data-span-strip="week"] [data-span-task]')
  const seen = await bar.evaluateAll((all) => all.map((one) => [one.dataset.spanFirst, one.dataset.spanLast, one.textContent]))
  check('Today shows the week strip with one rule, Monday to Friday', seen.length === 1 && seen[0][0] === monday && seen[0][1] === friday && seen[0][2].includes(NAME), JSON.stringify(seen))
  const days = await h.locator('[data-span-strip="week"] [data-span-day]').evaluateAll((all) => all.map((one) => one.dataset.spanDay))
  check('the strip is this week, Monday to Sunday', days.length === 7 && days[0] === monday, JSON.stringify(days))
  const mark = await h.evaluate((day) => {
    const line = document.querySelector('[data-span-today]')?.getBoundingClientRect()
    const column = document.querySelector(`[data-span-day="${day}"]`)?.getBoundingClientRect()
    return line && column ? Math.abs(line.left + line.width / 2 - (column.left + column.width / 2)) : null
  }, today)
  check('today is marked: a line down the middle of today\'s column', mark !== null && mark <= 2, String(mark))

  const rows = h.locator('[data-task-row]', { hasText: NAME })
  // Under a long Overdue the row is below the fold and the list draws only what shows: scrolled to, as a person would.
  for (let i = 0; i < 20 && !(await rows.count()); i++) { await h.mouse.move(700, 600); await h.mouse.wheel(0, 400); await h.waitForTimeout(150) }
  check('the task is in Today\'s list once', (await rows.count()) === 1, String(await rows.count()))
  const said = await rows.first().locator('[data-task-span]').getAttribute('data-task-span').catch(() => null)
  check('its row says how far through: "Day 3 of 5", never late', said === 'Day 3 of 5' && !(await rows.first().textContent()).includes('Late'), said)
  const overdue = await h.locator('h2', { hasText: 'Overdue' }).locator('xpath=following-sibling::*').filter({ hasText: NAME }).count()
  check('not under "Overdue"', overdue === 0, String(overdue))
  if (shots) await c.both(`${shots}/span-today`)

  // Touched today: the row's tick, a light mark; it stays on the list.
  await rows.first().locator('[data-task-tick]').click()
  await h.waitForTimeout(700)
  const touched = await rows.first().locator('[data-task-tick]').getAttribute('data-touched').catch(() => null)
  const dot = await h.locator(`[data-span-touch][aria-pressed="true"]`).count()
  const task = (await v('tasks')).find((one) => one.title === NAME)
  check('ticked before its last day, it is touched today, not done', !!touched && dot === 1 && task?.status === 'open' && JSON.parse(task?.touched ?? '[]').includes(today), JSON.stringify({ touched, dot, status: task?.status, days: task?.touched }))
  check('it stays in Today\'s list', (await rows.count()) === 1)
  // The touch dot sits on today's column, on the rule (it once sat alone left of Monday, outside the columns).
  const onToday = await h.evaluate((day) => {
    const dot = document.querySelector('[data-span-touch]')?.getBoundingClientRect()
    const column = document.querySelector(`[data-span-day="${day}"]`)?.getBoundingClientRect()
    return dot && column ? Math.abs(dot.left + dot.width / 2 - (column.left + column.width / 2)) : null
  }, today)
  check('the touch dot sits on today\'s column', onToday !== null && onToday <= 2, String(onToday))

  // The rule's end dragged from Friday to Saturday, then taken back with Undo. The strip is scrolled back into sight
  // first, as a person would: the list was scrolled down to find the row, and the strip stood 680px above the window.
  await h.locator('[data-span-strip="week"]').first().scrollIntoViewIfNeeded(); await h.waitForTimeout(400)
  const end =await h.locator('[data-span-end]').first().boundingBox()
  const to = await h.locator(`[data-span-strip="week"] [data-span-day="${saturday}"]`).boundingBox()
  if (end && to) {
    await h.mouse.move(end.x + end.width / 2, end.y + end.height / 2)
    await h.mouse.down()
    for (let step = 1; step <= 6; step++) await h.mouse.move(end.x + end.width / 2 + ((to.x + to.width / 2 - end.x - end.width / 2) * step) / 6, end.y + end.height / 2)
    await h.mouse.up()
  }
  await h.waitForTimeout(700)
  const after = await bar.first().getAttribute('data-span-last')
  const stored = (await v('tasks')).find((one) => one.title === NAME)?.spanEnd
  check('dragging its end to Saturday makes Saturday its last day', after === saturday && stored === saturday, JSON.stringify({ after, stored }))
  const undo = h.locator('[role=status] button', { hasText: 'Undo' })
  check('the move offers Undo', (await undo.count()) > 0)
  if (await undo.count()) await undo.first().click()
  await h.waitForTimeout(700)
  check('Undo puts its last day back on Friday', (await v('tasks')).find((one) => one.title === NAME)?.spanEnd === friday)

  // An everyday user wants another day from the row's menu: "More…" (the owner, 6 Dec: "it opens the task and the tasks
  // calendar glitches open and close"). The whole picker opens beside the row, once, and the task stays closed; its days
  // are one band, its ends square on the inside, rounded only at its first and last day (two days were two chips side by side).
  await go('today'); await h.waitForTimeout(900)
  for (let i = 0; i < 20 && !(await rows.first().isVisible().catch(() => false)); i++) { await h.mouse.move(700, 600); await h.mouse.wheel(0, 400); await h.waitForTimeout(150) }
  await rows.first().scrollIntoViewIfNeeded()
  await rows.first().click({ button: 'right', position: { x: 160, y: 12 } })
  await h.waitForTimeout(400)
  await h.getByRole('menuitemradio', { name: 'Pick a date…' }).click()
  const frames = []
  for (let n = 0; n < 12; n++) {
    frames.push(await h.evaluate(() => `${document.querySelectorAll('[data-slot="calendar"]').length}/${document.querySelectorAll('div[data-open]').length}`))
    await h.waitForTimeout(50)
  }
  check('"More…" opens the picker once, beside the row, and the task stays closed (calendars/open task each 50 ms)', frames.slice(2).every((one) => one === '1/0') && !frames.some((one) => one.startsWith('2')), frames.join(' '))
  const band = await h.evaluate(() => [...document.querySelectorAll('[data-slot="calendar"] [data-range-start="true"], [data-slot="calendar"] [data-range-end="true"]')].map((one) => { const b = one.getBoundingClientRect(); const cs = getComputedStyle(one); return { left: b.left, right: b.right, l: cs.borderTopLeftRadius, r: cs.borderTopRightRadius } }))
  check('its days are one joined band, rounded only at its ends', band.length === 2 && band[0].r === '0px' && band[1].l === '0px' && band[0].l !== '0px' && band[1].r !== '0px', JSON.stringify(band))
  await h.keyboard.press('Escape'); await h.waitForTimeout(400)
  check('Esc puts the picker away', (await h.locator('[data-slot="calendar"]').count()) === 0)

  // Opened, its "When" says the span is chosen: the "Do it" row is lit and says its days in the same words as
  // everywhere ("2 to 6 Dec"); "Due" is its twin row under it (the owner, 6 Dec, on "Scheduled" and "Due by").
  await rows.first().click({ position: { x: 160, y: 12 } })
  await h.waitForTimeout(1200)
  const scheduled = await h.evaluate(() => {
    // The two rows of the "When" island, found by their own words ("Do it", "Due"), not by walking up from its title.
    const pickers = [...document.querySelectorAll('div[data-open] [data-date-picker]')]
    const doIt = pickers.find((one) => /^Do it/.test(one.textContent.trim()))
    const due = pickers.find((one) => /^Due/.test(one.textContent.trim()))
    return { days: doIt?.className.includes('bg-secondary'), said: doIt?.textContent.trim(), due: due?.textContent.trim() }
  })
  check('"When" has two twin rows: "Do it" lit with its days ("Do it 2 to 6 Dec"), and "Due" under it', scheduled.days && /^Do it\s*(\d+ to \d+ \w{3}|\d+ \w{3} to \d+ \w{3})$/.test(scheduled.said ?? '') && /^Due\s*No due day$/.test(scheduled.due ?? ''), JSON.stringify(scheduled))
  // An everyday user parks it for later from the "Do it" picker, then gives it a due day before the day it is planned:
  // the later lists sit in the picker, and the panel says the due day comes first, on its own line.
  const before = (await v('tasks')).find((one) => one.title === NAME)
  await h.locator('div[data-open] [data-date-picker]').first().click(); await h.waitForTimeout(500)
  const whole = await h.evaluate(() => {
    const box = document.querySelector('[data-quick-moves]')?.closest('[data-slot="popover-content"]')
    const r = box?.getBoundingClientRect()
    return box && r ? { scrolls: box.scrollHeight > box.clientHeight + 1, inside: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth, h: Math.round(r.height), win: innerHeight } : null
  })
  check('the "Do it" picker opens whole beside the panel: inside the window, nothing to scroll', !!whole && !whole.scrolls && whole.inside, JSON.stringify(whole))
  await h.locator('[data-quick-moves] button[aria-label="Maybe"]').click(); await h.waitForTimeout(900)
  const parked = await h.evaluate(() => document.querySelector('div[data-open] [data-date-picker]')?.textContent.trim())
  check('"Maybe" from the picker parks it: the row says "Do it Maybe"', /^Do it\s*Maybe$/.test(parked ?? ''), parked)
  const id = (await v('tasks:held')).find((one) => one.title === NAME)?.id
  const at = (days) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(12, 0, 0, 0); return d.toISOString() }
  await v('task:save', id, { due: at(5), deadline: at(2), plan: null }); await h.waitForTimeout(1200)
  const warned = await h.evaluate(() => ({ warn: document.querySelector('div[data-open] [data-due-before]')?.textContent, due: [...document.querySelectorAll('div[data-open] [data-date-picker]')][1]?.textContent.trim() }))
  if (shots) {
    await h.evaluate(() => [...document.querySelectorAll('div[data-open] *')].find((one) => one.textContent === 'When')?.closest('[data-island], section, div')?.parentElement?.setAttribute('data-shot-when', ''))
    const props = h.locator('[data-shot-when]')
    await props.screenshot({ path: `${shots}/when-dark.png` })
    await h.evaluate(() => (document.documentElement.className = '')); await h.waitForTimeout(400)
    await props.screenshot({ path: `${shots}/when-light.png` })
    await h.evaluate(() => (document.documentElement.className = 'dark')); await h.waitForTimeout(400)
    await h.locator('div[data-open] [data-date-picker]').first().click(); await h.waitForTimeout(600)
    await h.locator('[data-quick-moves] button[aria-label="Next week"]').hover(); await h.waitForTimeout(400)
    await c.both(`${shots}/when-picker`)
    await h.locator('[data-time-field="Time"]').click(); await h.waitForTimeout(500)
    const widths = await h.evaluate(() => { const f = document.querySelector('[data-time-field="Time"]')?.closest('label')?.getBoundingClientRect(); const l = document.querySelector('[role="listbox"][aria-label="Time"]')?.closest('[data-slot="popover-content"]')?.getBoundingClientRect(); return f && l ? { field: [Math.round(f.left), Math.round(f.width)], list: [Math.round(l.left), Math.round(l.width)] } : null })
    check('the time list hangs under the whole field, its left edge and width', !!widths && widths.field.join() === widths.list.join(), JSON.stringify(widths))
    await c.both(`${shots}/time-list`)
    await h.keyboard.press('Escape'); await h.waitForTimeout(300)
    await h.keyboard.press('Escape'); await h.waitForTimeout(400)
    await h.locator('div[data-open] [data-date-picker]').nth(1).click(); await h.waitForTimeout(600)
    await c.both(`${shots}/due-picker`)
    await h.keyboard.press('Escape'); await h.waitForTimeout(400)
    await h.locator('[data-task-row] [data-date-chip]').first().click(); await h.waitForTimeout(600)
    await c.both(`${shots}/row-picker`)
    await h.keyboard.press('Escape'); await h.waitForTimeout(400)
  }
  check('due before the day to do it: one plain warning line, and the row reads the due day', /Due before you plan to do it/.test(warned.warn ?? '') && /^Due\s*\S/.test(warned.due ?? '') && !/No due day/.test(warned.due ?? ''), JSON.stringify(warned))
  // Its days back as they were, for the steps after.
  await v('task:save', id, { due: before.dueAt, spanEnd: before.spanEnd, deadline: null }); await h.waitForTimeout(600)
  await h.keyboard.press('Escape'); await h.waitForTimeout(600)

  // A first-timer throws Today's list to the bottom and back, as a trackpad fling does: no row ever moves against the
  // scroll, and none moves on the page while the list is still (the owner, 6 Dec: "its glitching when i scroll to the very
  // bottom"). Sampled every frame in the page, at most 400 frames.
  await h.evaluate(() => {
    let sc = document.querySelector('[data-task-row]')?.parentElement
    while (sc && !(sc.scrollHeight > sc.clientHeight && /auto|scroll/.test(getComputedStyle(sc).overflowY))) sc = sc.parentElement
    const id = [...document.querySelectorAll('[data-task-row]')].at(0)?.dataset.id
    window.__fling = []
    const tick = () => {
      const row = [...document.querySelectorAll('[data-task-row]')].find((one) => one.dataset.id === id) ?? document.querySelector('[data-task-row]')
      window.__fling.push({ top: sc.scrollTop, room: sc.scrollHeight - sc.clientHeight, sheet: sc.getBoundingClientRect().top, row: row?.dataset.id, y: row ? row.getBoundingClientRect().top : null })
      if (window.__fling.length < 400) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
  await h.mouse.move(700, 500)
  for (let n = 0; n < 40; n++) await h.mouse.wheel(0, Math.max(4, 160 * 0.9 ** n))
  await h.waitForTimeout(500)
  for (let n = 0; n < 40; n++) await h.mouse.wheel(0, -Math.max(4, 160 * 0.9 ** n))
  await h.waitForTimeout(700)
  const fling = await h.evaluate(() => window.__fling)
  // Three ways the list can jump under the reader, each its own rule. The list's sheet (its scroller's box) stands
  // still while it scrolls, and stretches only as the bounce at an end: where it rests is its first frame's place.
  const rest = fling[0]?.sheet ?? 0
  const against = [], early = [], leaps = []
  for (let i = 1; i < fling.length; i++) {
    const [a, b] = [fling[i - 1], fling[i]]
    const band = b.sheet - rest
    // 1. A row moves within the sheet by exactly what the list scrolled, the other way.
    if (a.row === b.row && a.y !== null && b.y !== null) {
      const scrolled = b.top - a.top
      const moved = (b.y - b.sheet) - (a.y - a.sheet)
      if (Math.abs(moved + scrolled) > 1.5) against.push(`${i}: scrolled ${scrolled.toFixed(1)}, row moved ${moved.toFixed(1)} in the sheet`)
    }
    // 2. The sheet stretches only while the list stands at an end, never while it still glides towards one.
    if (Math.abs(band) > 1 && b.top > 2 && b.top < b.room - 2) early.push(`${i}: stretched ${band.toFixed(1)} at ${b.top.toFixed(1)} of ${b.room}`)
    // 3. The stretch glides: a few px a frame, never a leap.
    if (Math.abs(b.sheet - a.sheet) > 12) leaps.push(`${i}: the sheet leapt ${(b.sheet - a.sheet).toFixed(1)}`)
  }
  check('flung to the bottom and back, every row moves only with the scroll', fling.length > 60 && against.length === 0, `${fling.length} frames; ${against.slice(0, 6).join(' | ')}`)
  check('…the list stretches only once it stands at its end, never mid-way while it still glides', early.length === 0, early.slice(0, 6).join(' | '))
  check('…and at the end it bounces: the stretch glides a few px a frame and springs back to rest', leaps.length === 0 && Math.abs((fling.at(-1)?.sheet ?? rest) - rest) <= 1, `${leaps.slice(0, 6).join(' | ')}; rests ${((fling.at(-1)?.sheet ?? rest) - rest).toFixed(1)} px off`)

  // Upcoming: the fuller timeline, four weeks across, the same rule.
  await go('upcoming'); await h.waitForTimeout(900)
  const weeks = h.locator('[data-span-strip="weeks"]')
  const wide = await weeks.locator('[data-span-day]').count()
  const there = await weeks.locator('[data-span-task]', { hasText: NAME }).count()
  check('Upcoming shows four weeks with the task\'s rule', wide === 28 && there === 1, JSON.stringify({ wide, there }))
  if (shots) await c.both(`${shots}/span-upcoming`)
  // The Calendar's Month: the task a band across its days, named in each week it crosses, rounded only at its ends.
  await go('calendar'); await h.waitForTimeout(1200)
  await h.keyboard.press('m'); await h.waitForTimeout(1200)
  // Stretched into next week, so its band is cut by the week's end.
  const spanId = (await v('tasks')).find((one) => one.title === NAME)?.id
  const nextTue = (() => { const d = new Date(friday); d.setDate(d.getDate() + 4); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` })()
  await v('task:save', spanId, { spanEnd: nextTue }); await h.waitForTimeout(1200)
  const pieces = await h.evaluate((id) => [...document.querySelectorAll(`[data-cal-task-bar="${id}"]`)].map((one) => ({ named: !!one.querySelector('[data-cal-task-bar-name]'), tick: !!one.querySelector('[data-cal-tick]') })), spanId)
  check('on the Month, a task over two weeks is two pieces, each named, its tick on the first only', pieces.length === 2 && pieces.every((one) => one.named) && pieces[0].tick && !pieces[1].tick, JSON.stringify(pieces))
  if (shots) await c.both(`${shots}/span-month`)
  check('no page errors', c.errors.length === 0, c.errors.slice(0, 3).join(' | '))
} finally {
  await c.close()
}
done()
