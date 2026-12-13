// A busy person opens their year's digest: thousands of things caught, most of them at 1 am. Every bar's count fits
// its bar, and the axis names the busiest hour without printing it over "Midnight".
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { barCount, hourName, hourTicks, tickAlign } from '../src/renderer/src/lib/hour-chart.ts'

test('a year of thousands: each count is short enough for a twenty-fourth of the chart, and never says more than there is', () => {
  const said = [0, 1, 27, 999, 1000, 1234, 4999, 9999, 12_345, 250_000].map(barCount)
  assert.deepEqual(said, ['', '1', '27', '999', '1k', '1.2k', '4.9k', '9.9k', '12k', '250k'])
  for (const one of said) assert.ok(one.length <= 4, `${one} is wider than a bar`)
})

test('the busiest hour beside a named one takes its place, so two names never print over each other', () => {
  // Busiest at 1 am: "Midnight" gives way. At 5 am: "6 am" does. At 11 pm: all four stay, and 11 pm sits to the right.
  assert.deepEqual(hourTicks(1), [1, 6, 12, 18])
  assert.deepEqual(hourTicks(5), [0, 5, 12, 18])
  assert.deepEqual(hourTicks(23), [0, 6, 12, 18, 23])
  assert.deepEqual(hourTicks(12), [0, 6, 12, 18])
  for (let busiest = 0; busiest < 24; busiest++) {
    const ticks = hourTicks(busiest)
    assert.ok(ticks.includes(busiest), `busiest ${busiest} is named`)
    for (let i = 1; i < ticks.length; i++) assert.ok(ticks[i] - ticks[i - 1] >= 3, `busiest ${busiest}: ${ticks} crowd`)
  }
  assert.equal(hourName(0), 'Midnight')
  assert.equal(hourName(23), '11 pm')
  assert.deepEqual([tickAlign(0), tickAlign(12), tickAlign(23)], ['start', 'center', 'end'])
})
