import { test } from 'node:test'
import assert from 'node:assert/strict'

import { heatBands, heatGrid, heatModel, heatMonths } from '../src/renderer/src/lib/heat-days.ts'
import { journey } from '../src/main/goal-days.ts'

// Every heatmap in the app (Writing, days opened, Review's year, Study's year, a goal's road) is laid out by these rules.
test('a year of writing, opened on a Wednesday: the newest week last, Monday on top, the busiest day the boldest', () => {
  const today = '2026-12-16' // a Wednesday
  const amount = { '2026-12-16': 400, '2026-12-14': 100, '2026-01-05': 20, '2025-01-01': 999 }
  const grid = heatGrid(amount, today, 52)
  assert.equal(grid.cols, 52)
  // The last column is today's week: Monday the 14th on top, down to today; no square for Thursday to Sunday.
  const last = grid.spots.filter((one) => one.col === 51)
  assert.deepEqual(last.map((one) => [one.day, one.row]), [['2026-12-14', 0], ['2026-12-15', 1], ['2026-12-16', 2]])
  // A day before the grid's first week is left out, never counted in the levels.
  assert.ok(!grid.spots.some((one) => one.day === '2025-01-01'))
  const at = (day: string): number => grid.levels[grid.spots.findIndex((one) => one.day === day)]
  assert.equal(at('2026-12-16'), 4)
  assert.equal(at('2026-12-14'), 1)
  assert.equal(at('2026-12-15'), 0)
  assert.equal(grid.perLevel.reduce((sum, n) => sum + n, 0), 51 * 7 + 3)
  // Month names only where they have three columns of room: none cut at the right edge.
  const firstDays = Array.from({ length: 52 }, (_, col) => grid.spots.find((one) => one.col === col)!.day)
  const months = heatMonths(firstDays)
  assert.ok(months.every((one, i) => (months[i + 1]?.col ?? 52) - one.col >= 3))
})

test('a goal set for a year, on a narrow card: two half-years of whole weeks, the days to come never counted', () => {
  // Set on Thursday 5 Nov 2026 for Thursday 4 Nov 2027, looked at on 20 Dec 2026 with logs on two days.
  const road = journey('2026-11-05', '2027-11-04', '2026-12-20')
  const spots = road.dots.map((dot) => ({ day: dot.day, last: dot.last, col: dot.col, row: dot.row, ahead: !dot.past && !dot.today }))
  const logs = { '2026-11-06': 2, '2026-12-20': 1, '2027-01-10': 5 }
  const model = heatModel(spots, logs)
  assert.equal(model.cols, 53)
  // Today is data, the day after is not: a log written ahead of its day lights nothing.
  const level = (day: string): number => model.levels[model.spots.findIndex((one) => one.day === day)]
  assert.equal(level('2026-11-06'), 2)
  assert.equal(level('2026-12-20'), 1)
  assert.equal(level('2027-01-10'), 0)
  // The key counts only the days gone: 5 Nov to 20 Dec is 46 days.
  assert.equal(model.perLevel.reduce((sum, n) => sum + n, 0), 46)
  // 53 weeks on a line with room for 27: two even bands, never 27 and a stub of 26 cut or one band past the edge.
  assert.deepEqual(heatBands(model.cols, 27), { bands: 2, per: 27 })
  assert.deepEqual(heatBands(model.cols, 60), { bands: 1, per: 53 })
  // More than a year off it is a square a week: a week's square holds every log in it.
  const far = journey('2026-11-05', '2027-12-31', '2026-11-05', true)
  const weekly = heatModel(far.dots.map((dot) => ({ day: dot.day, last: dot.last, col: dot.col, row: dot.row, ahead: false })), { '2026-11-09': 1, '2026-11-15': 3 })
  assert.equal(weekly.spots.find((one) => one.day === '2026-11-09')?.n, 4)
})
