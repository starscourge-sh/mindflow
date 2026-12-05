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

  // Upcoming: the fuller timeline, four weeks across, the same rule.
  await go('upcoming'); await h.waitForTimeout(900)
  const weeks = h.locator('[data-span-strip="weeks"]')
  const wide = await weeks.locator('[data-span-day]').count()
  const there = await weeks.locator('[data-span-task]', { hasText: NAME }).count()
  check('Upcoming shows four weeks with the task\'s rule', wide === 28 && there === 1, JSON.stringify({ wide, there }))
  if (shots) await c.both(`${shots}/span-upcoming`)
  check('no page errors', c.errors.length === 0, c.errors.slice(0, 3).join(' | '))
} finally {
  await c.close()
}
done()
