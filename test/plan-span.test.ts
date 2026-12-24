// Run with: node --test test/plan-span.test.ts
// What a hand may do on Goals' Week and Year: where a session, a checkpoint and a whole goal can go.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sessionsOn, type Did, type GoalPlan, type PlanGoal } from '../src/main/plan-days.ts'
import { moveLine, moveMark, moveStops, namesFit } from '../src/main/plan-span.ts'

// Thursday 8 July 2027.
const today = '2027-07-08', edge = '2027-12-31'
const goal: PlanGoal = { id: 'run', goalAt: '2027-07-30', goalFrom: '2027-01-04', createdAt: '2027-01-03T10:00:00.000Z', closedAt: null, closedHow: null }
const point = (id: string, day: string | null, reached: string | null = null) => ({ id, name: id, day, reached })
const plan: GoalPlan = {
  checkpoints: [point('5km', '2027-03-01', '2027-03-04'), point('10km', '2027-07-15'), point('someday', null), point('half', '2027-07-30')], steps: [],
  practices: [{ id: 'easy', practice: 'p', name: 'Easy run', days: [2, 4], min: 40, at: null, odd: {}, was: [], goes: false, since: '2027-01-04', until: null, over: null }]
}
const did = new Map<string, Did>([['easy/2027-07-06', { id: 'easy', day: '2027-07-06', ticked: true, min: 0 }]])

test('a session goes to another day of its week, but not onto itself, not into days to come once done, nor past its goal', () => {
  const on = (day: string) => sessionsOn(goal, plan, day, did, today)[0]
  const stops = (from: string, to: string, g = goal, p = plan) => moveStops(g, p, on(from), to, did, today)
  assert.deepEqual([stops('2027-07-08', '2027-07-09'), stops('2027-07-08', '2027-07-06'), stops('2027-07-06', '2027-07-05'), stops('2027-07-06', '2027-07-09')], [null, 'there', null, 'ahead'])
  // Its goal ends on Friday 9 July: Saturday asks for nothing any more.
  assert.equal(stops('2027-07-08', '2027-07-10', { ...goal, goalAt: '2027-07-09' }, { ...plan, checkpoints: [] }), 'outside')
})

test('a checkpoint moves between its dated neighbours, and its goal ends with the last one', () => {
  const to = (id: string, day: string) => moveMark(goal, plan, id, day, today, edge)
  assert.deepEqual(to('10km', '2027-08-20'), { points: [{ id: '10km', day: '2027-07-29' }] })
  assert.deepEqual(to('10km', '2027-02-01'), { points: [{ id: '10km', day: today }] })
  assert.deepEqual(to('half', '2027-09-10'), { points: [{ id: 'half', day: '2027-09-10' }], to: '2027-09-10' })
  assert.deepEqual([to('5km', '2027-08-01'), to('someday', '2027-08-01')], [null, null])
  // A goal whose own day is later keeps it, and its last checkpoint stays before it.
  assert.deepEqual(moveMark({ ...goal, goalAt: '2027-09-01' }, plan, 'half', '2027-10-10', today, edge), { points: [{ id: 'half', day: '2027-09-01' }] })
})

test('a whole goal moves with what is not reached yet, never into days gone by nor off the year', () => {
  assert.deepEqual(moveLine(goal, plan, 14, today, edge), { points: [{ id: '10km', day: '2027-07-29' }, { id: 'half', day: '2027-08-13' }], to: '2027-08-13' })
  assert.equal(moveLine(goal, plan, -60, today, edge)!.points[0].day, today)
  assert.equal(moveLine(goal, plan, 400, today, edge)!.to, edge)
  assert.equal(moveLine({ ...goal, goalFrom: '2027-07-05' }, plan, 7, today, edge)!.from, '2027-07-12')
  assert.equal(moveLine({ ...goal, closedAt: '2027-07-01T10:00:00.000Z' }, plan, 7, today, edge), null)
})

test('names that would run into each other stand down, and the next one and the last are always said', () => {
  const said = namesFit([{ at: 0, wide: 60 }, { at: 40, wide: 60 }, { at: 80, wide: 60 }, { at: 300, wide: 60 }], 300, [1, 3])
  assert.deepEqual(said.map((one) => one.said), [false, true, false, true])
  assert.deepEqual([said[0].shift, said[3].shift], [-4, -56])
})
