// Run with: node --test test/goal-glance.test.ts
// What a goal's ring in the notch reads in each state, and how a long name is set beside it.
import { test } from 'node:test'
import assert from 'node:assert/strict'
const { glanceOf, moreSaid, nameLines } = await import('../src/main/goal-glance.ts')

const today = '2026-12-16'
const noon = new Date('2026-12-16T12:00:00')
const goal = (goalAt: string | null, more: Record<string, unknown> = {}): { goalAt: string | null; goalFrom: string; createdAt: string; lastLog: string | null } =>
  ({ goalAt, goalFrom: '2026-12-01', createdAt: '2026-12-01T09:00:00.000Z', lastLog: '2026-12-15T09:00:00.000Z', ...more })

test('twelve days off, the disc reads 12 and the pill says the same number in words', () => {
  const glance = glanceOf(goal('2026-12-28'), today, noon)
  assert.equal(glance.number, '12')
  assert.equal(glance.unit, '')
  assert.equal(glance.said, '12 days left')
  assert.ok(glance.gone > 0.5 && glance.gone < 0.6, `15.5 of 27 days gone, read ${glance.gone}`)
  assert.equal(glance.pressing, false)
})

test('three digits stay days: 215', () => {
  const glance = glanceOf(goal('2027-07-19'), today, noon)
  assert.equal(glance.number, '215')
  assert.equal(glance.said, '215 days left')
})

test('due today, past its day, two years off and no day each have their own reading', () => {
  assert.deepEqual([glanceOf(goal(today), today, noon)].map((one) => [one.number, one.unit, one.said, one.gone, one.pressing]), [['Today', '', 'Today', 1, true]])
  assert.deepEqual([glanceOf(goal('2026-12-13'), today, noon)].map((one) => [one.number, one.unit, one.said, one.gone, one.pressing]), [['3', 'past', '3 days past', 1, true]])
  // Two years off it is still days, as its card's large number is: one object, one number.
  const far = glanceOf(goal('2028-12-16'), today, noon)
  assert.deepEqual([far.number, far.unit, far.said], ['731', '', '731 days left'])
  const none = glanceOf(goal(null), today, noon)
  assert.deepEqual([none.number, none.said, none.gone, none.needsYou], ['', 'No day set', 0, false])
})

test('the last week is warm; the eighth day out is not', () => {
  assert.equal(glanceOf(goal('2026-12-23'), today, noon).pressing, true)
  assert.equal(glanceOf(goal('2026-12-24'), today, noon).pressing, false)
})

test('a week with no log wears the dot; logged yesterday, or past its day, it does not', () => {
  assert.equal(glanceOf(goal('2027-02-01', { lastLog: '2026-12-09T08:00:00.000Z' }), today, noon).needsYou, true)
  assert.equal(glanceOf(goal('2027-02-01', { lastLog: '2026-12-10T08:00:00.000Z' }), today, noon).needsYou, false)
  // Never logged: counted from the day it was set.
  assert.equal(glanceOf(goal('2027-02-01', { lastLog: null }), today, noon).needsYou, true)
  assert.equal(glanceOf(goal('2026-12-10', { lastLog: null }), today, noon).needsYou, false)
})

test('goals past the third fold into one disc that says how many', () => {
  assert.equal(moreSaid(2), '+2')
  assert.equal(moreSaid(0), '')
})

// A line of 30 letters, as a pill about 230 points wide holds at the app's size.
const fits = (text: string): boolean => text.length <= 30

test('a name that fits is one line, whole', () => {
  assert.deepEqual(nameLines('Finish Dune before film night', fits), ['Finish Dune before film night'])
})

test('a longer name wraps at a word, never inside one', () => {
  assert.deepEqual(nameLines('Read the whole Odyssey: 24 books', fits), ['Read the whole Odyssey: 24', 'books'])
})

test('past two lines it ends after a whole word, with an ellipsis', () => {
  const long = 'Write the first full draft of the long essay on memory and attention before the spring term'
  assert.equal(long.length, 91)
  const lines = nameLines(long, fits)
  assert.equal(lines.length, 2)
  assert.ok(lines[1].endsWith('…'))
  assert.ok(lines.every((line) => fits(line)), lines.join(' / '))
  // Every word kept is a whole word of the name, in order.
  const kept = `${lines[0]} ${lines[1].slice(0, -1)}`
  assert.ok(long.startsWith(kept), kept)
  assert.equal(long[kept.length], ' ')
})
