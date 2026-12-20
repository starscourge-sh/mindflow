import { test } from 'node:test'
import assert from 'node:assert/strict'

import { heatGrid } from '../src/renderer/src/lib/heat-days.ts'

// Every heatmap in the app (Writing, days opened, Review's year, Study's year) is laid out by this one rule.
test('a year of writing, opened on a Wednesday: the newest week last, Monday on top, the busiest day the boldest', () => {
  const today = '2026-12-16' // a Wednesday
  const amount = { '2026-12-16': 400, '2026-12-14': 100, '2026-01-05': 20, '2025-01-01': 999 }
  const grid = heatGrid(amount, today, 52)
  assert.equal(grid.days.length, 52 * 7)
  // The last column is today's week: Monday the 14th on top, Thursday to Sunday after today drawn empty, not as data.
  const last = grid.days.slice(-7)
  assert.equal(last[0].day, '2026-12-14')
  assert.deepEqual(last.map((one) => one.later), [false, false, false, true, true, true, true])
  // A day before the grid's first week is left out, never counted in the levels.
  assert.ok(!grid.days.some((one) => one.day === '2025-01-01'))
  const at = (day: string): number => grid.levels[grid.days.findIndex((one) => one.day === day)]
  assert.equal(at('2026-12-16'), 4)
  assert.equal(at('2026-12-14'), 1)
  assert.equal(at('2026-12-15'), 0)
  // The key's count of days per level counts only days up to today.
  assert.equal(grid.perLevel.reduce((sum, n) => sum + n, 0), 52 * 7 - 4)
  // Month names only where they have three columns of room: none cut at the right edge.
  assert.ok(grid.months.every((one, i) => (grid.months[i + 1]?.week ?? grid.weeks) - one.week >= 3))
})
