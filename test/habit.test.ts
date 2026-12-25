// Run with: node --test test/habit.test.ts
// "Have you actually validated every single claim?" (the owner, 25 Dec). What the app says about when a person does things,
// told to three of them: one with no habit at all, who must not be told of one; one with a real one; and one who sat down once.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { habitOf } from '../src/main/habit.ts'
import { selfLines } from '../src/renderer/src/lib/self-insights.ts'

const at = (day: number, hour: number): string => new Date(2026, 10, day, hour, 15).toISOString()
/** The same numbers every run. */
const dice = (seed: number) => (): number => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32 }

test('no habit: of a thousand made-up months with notes at any waking hour, hardly one is told of a time', () => {
  const roll = dice(25)
  const told = { hour: 0, part: 0 }
  for (let month = 0; month < 1000; month++) {
    const notes = Array.from({ length: 5 + Math.floor(roll() * 120) }, () => at(1 + Math.floor(roll() * 30), 7 + Math.floor(roll() * 16)))
    if (habitOf(notes, (hour) => hour, 24)) told.hour++
    // Four parts of four waking hours each, so none is longer than another.
    if (habitOf(notes, (hour) => Math.floor((hour - 7) / 4), 4)) told.part++
  }
  assert.ok(told.hour < 50 && told.part < 50, JSON.stringify(told))
})

test('a real one is told, with its days; a week, or one long evening, only says what happened', () => {
  const lines = (notes: string[], to = '2026-12-01') => Object.fromEntries(selfLines({ notes, tasks: [] }, [], '2026-11-01', to).map((one) => [one.id, `${one.line} ${one.numbers}`]))
  const nights = Array.from({ length: 20 }, (_, n) => at(n + 1, 22))
  assert.equal(lines([...nights, at(3, 10), at(9, 10)]).when, 'You usually add notes in the night. 20 of 22 new notes were added between 9 pm and 5 am, on 20 of 20 days.')
  // Thirty notes in one sitting are one evening.
  const once = lines([...Array.from({ length: 30 }, () => at(4, 22)), at(6, 9)])
  assert.match(once.when, /^More new notes came in the night than at any other time\. 30 of 31 new notes .* Not enough days yet to call it a habit\.$/)
  assert.match(once.day, /^More of your new notes came on a Wednesday than on any other day\. 30 of 31 new notes\. You added some on 2 days\.$/)
  // Two in the morning and two at night: neither leads.
  assert.equal(lines([at(1, 10), at(2, 10), at(3, 22), at(4, 22), at(5, 14)]).when, undefined)
  assert.deepEqual(lines([at(1, 10), at(2, 10), at(3, 10)]), {})
})
