// One look for one kind of thing (work list part 2 item 6, the user 23 Nov: "does it feel natural and continuous").
// An everyday person goes Journal → Calendar → Tasks and back, and a power user steps the Calendar on keys:
// the Journal's and the Calendar's Day/Week/Month are the same tab bar, which stands still from tab to tab; a task is
// the same row in Tasks, the Journal's "Today's tasks" and the Calendar's Unscheduled list; and the Journal's month is
// the Calendar's lined grid with "Mon" and week numbers.
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
const { check, done } = checks()
const s = await sandbox({ width: 1300, height: 900, at: '10:30' })
const { h, close } = s
h.setDefaultTimeout(8000)
try {
  const bar = (name) => h.evaluate((n) => {
    const tabs = document.querySelector(`[data-chips="${n}"]`)
    return tabs ? { left: Math.round(tabs.getBoundingClientRect().left), look: tabs.getAttribute('data-tab-look'), picked: tabs.querySelector('[aria-selected="true"]')?.textContent, now: Math.round(document.querySelector('[data-period-now]')?.getBoundingClientRect().left ?? -1) } : null
  }, name)

  // The Journal, tab by tab: one bar, nothing on it moving.
  await s.go('day')
  const journal = []
  for (const tab of ['Day', 'Week', 'Month', 'Year']) {
    await h.locator('[data-chips="journal-scale"]').getByRole('tab', { name: tab, exact: true }).click(); await h.waitForTimeout(900)
    journal.push(await bar('journal-scale'))
  }
  check('the Journal\'s Day, Week, Month, Year: one bar whose tabs and "Today" stand still', journal.every((one) => one && one.left === journal[0].left) && new Set(journal.map((one) => one.now)).size <= 2, JSON.stringify(journal))

  // Its month is the Calendar's grid: lines, week numbers, "Mon".
  await h.locator('[data-chips="journal-scale"]').getByRole('tab', { name: 'Month', exact: true }).click(); await h.waitForTimeout(900)
  const grid = await h.evaluate(() => ({ weeks: document.querySelectorAll('[role="grid"] [data-week-number]').length, mon: [...document.querySelectorAll('[data-month-weekday]')].map((el) => el.textContent)[0], today: !!document.querySelector('[role="grid"] [data-day-number][aria-current="date"]') }))
  check('the Journal\'s month draws the Calendar\'s grid: week numbers, "Mon" first, today\'s date marked', grid.weeks >= 4 && grid.mon === 'Mon' && grid.today, JSON.stringify(grid))

  // The Calendar: the same tab bar, the same steps.
  await s.go('calendar')
  const cal = []
  for (const tab of ['day', 'week', 'month']) {
    await h.locator(`[data-chips="calendar-view"] [data-chip="${tab}"]`).click(); await h.waitForTimeout(900)
    cal.push(await bar('calendar-view'))
  }
  check('the Calendar\'s Day, Week, Month is the same tab bar as the Journal\'s, standing still', cal.every((one) => one && one.left === cal[0].left && one.look === journal[0].look), JSON.stringify(cal))
  const calMonth = await h.evaluate(() => ({ weeks: document.querySelectorAll('[data-cal-level] [data-week-number]').length, mon: document.querySelector('[data-cal-level] [data-month-weekday]')?.textContent }))
  check('…and its month has the same frame as the Journal\'s', calMonth.weeks >= 4 && calMonth.mon === grid.mon, JSON.stringify(calMonth))

  // On keys: W, then → and T step the week and come back, the bar not moving.
  await h.mouse.click(5, 450); await h.keyboard.press('w'); await h.waitForTimeout(600)
  const before = await bar('calendar-view')
  await h.keyboard.press('ArrowRight'); await h.waitForTimeout(600)
  const stepped = await h.evaluate(() => !document.querySelector('[data-period-now]')?.hasAttribute('disabled'))
  await h.keyboard.press('t'); await h.waitForTimeout(600)
  const back = await bar('calendar-view')
  check('on keys: W picks Week, → steps on ("Today" wakes), T comes back, nothing on the bar moved', before?.picked === 'Week' && stepped && back?.now === before?.now && back?.left === before?.left, JSON.stringify({ before, stepped, back }))

  // A task, three places: the same row parts.
  const parts = (scope) => h.evaluate((sel) => {
    const row = document.querySelector(sel)
    if (!row) return null
    const title = row.querySelector('[data-title]')
    return { tick: !!row.querySelector('[data-task-tick]'), meta: !!row.querySelector('[data-task-meta]'), weight: title && getComputedStyle(title).fontWeight, words: row.textContent }
  }, scope)
  await s.go('day')
  const inJournal = await parts('[data-task-row]')
  const journalRanks = await h.evaluate(() => [...document.querySelectorAll('[data-task-row]')].map((row) => row.querySelector('[data-three-mark], [data-rank]')?.textContent ?? row.textContent.match(/^\s*(\d)/)?.[1] ?? '').filter(Boolean).length)
  await s.go('today')
  const inTasks = await parts('[data-task-row]')
  check('a task in the Journal is Tasks\' row: same tick and small line, not bold, never "Today, any time"', !!inJournal && !!inTasks && inJournal.tick && inJournal.meta && inJournal.weight === inTasks.weight && !/any time/.test(inJournal.words), JSON.stringify({ inJournal, inTasks, journalRanks }))
  await s.go('calendar')
  if (!(await h.locator('[data-cal-loose]').count())) await h.locator('[data-cal-left-toggle]').click().catch(() => {})
  await h.waitForTimeout(600)
  const inCalendar = await parts('[data-cal-loose]')
  check('…and in the Calendar\'s Unscheduled list', !!inCalendar && inCalendar.tick && inCalendar.weight === inTasks?.weight, JSON.stringify(inCalendar))
  if (s.errors.length) console.log(s.errors.slice(0, 5).join('\n'))
} finally {
  await close()
}
done()
