// Run with: node --test test/plan-days.test.ts
// A goal's plan worked out day by day: what a week asks for, what was done, and what the next session leads to.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { doneKey, isDone, isSomeday, lastDay, minutesIn, nextOf, nextSession, placed, sessionsOn, spent, stepFor, weekMinutes, type Did, type GoalPlan, type PlanGoal, type Practice } from '../src/main/plan-days.ts'

// 5 January 2027 is a Tuesday; its week begins on Monday the 4th.
const goal: PlanGoal = { id: 'run', goalAt: '2027-07-09', goalFrom: '2027-01-04', createdAt: '2027-01-03T10:00:00.000Z', closedAt: null, closedHow: null }
const practice = (more: Partial<Practice> = {}): Practice => ({ id: 'easy', practice: 'p1', name: 'Easy run', days: [2, 4], min: 40, at: '07:00', odd: {}, was: [], goes: false, since: '2027-01-04', until: null, over: null, ...more })
const step = (id: string, checkpoint: string | null, more = {}) => ({ id, checkpoint, title: id, private: false, day: null, done: null, session: null, repeats: false, ...more })
const plan = (more: Partial<GoalPlan> = {}): GoalPlan => ({
  checkpoints: [{ id: '5km', name: '5 km', day: '2027-02-13', reached: null }, { id: '10km', name: '10 km', day: null, reached: null }],
  steps: [step('shoes', '5km', { day: '2027-01-13' }), step('out twice', '5km'), step('one long', '10km')], practices: [practice()], ...more })
const none = new Map<string, Did>()
const did = (...list: Did[]): Map<string, Did> => new Map(list.map((one) => [doneKey(one.id, one.day), one]))
const names = (day: string, of = plan(), g = goal, d = none, today = '2027-01-05'): string[] => sessionsOn(g, of, day, d, today).map((one) => `${one.practice.name} ${one.min}${one.moved ? ' moved' : ''}${one.extra ? ' extra' : ''}`)

test('a normal week, one week that is different, and a rule changed later: each week is judged by its own', () => {
  assert.deepEqual(names('2027-01-05'), ['Easy run 40'])
  assert.deepEqual(names('2027-01-06'), [])
  assert.equal(weekMinutes(plan()), 80)
  // The week of the 18th: Friday only, and an hour.
  const odd = plan({ practices: [practice({ odd: { '2027-01-18': { days: [5], min: 60 } } })] })
  assert.deepEqual(['2027-01-19', '2027-01-22', '2027-01-26'].flatMap((day) => names(day, odd)), ['Easy run 60 moved', 'Easy run 40'])
  assert.equal(minutesIn(goal, odd, '2027-01-18', '2027-01-05'), 60)
  assert.equal(nextSession(odd.practices[0], '2027-01-17'), '2027-01-22')
  // Mondays from the 11th on: the first week was still Tuesday and Thursday.
  const changed = plan({ practices: [practice({ days: [1], min: 20, was: [{ to: '2027-01-10', days: [2, 4], min: 40 }] })] })
  assert.deepEqual([minutesIn(goal, changed, '2027-01-04', '2027-01-20'), minutesIn(goal, changed, '2027-01-11', '2027-01-20')], [80, 20])
})

test('what was done: a tick is the time planned, the timer says the time it ran, and a day nobody asked for still counts', () => {
  const [ticked, ran, short, extra] = [
    ...sessionsOn(goal, plan(), '2027-01-05', did({ id: 'easy', day: '2027-01-05', ticked: true, min: 0 }), '2027-01-08'),
    ...sessionsOn(goal, plan(), '2027-01-07', did({ id: 'easy', day: '2027-01-07', ticked: false, min: 45 }), '2027-01-08'),
    ...sessionsOn(goal, plan(), '2027-01-07', did({ id: 'easy', day: '2027-01-07', ticked: false, min: 12 }), '2027-01-08'),
    ...sessionsOn(goal, plan(), '2027-01-08', did({ id: 'easy', day: '2027-01-08', ticked: true, min: 30 }), '2027-01-08')
  ]
  assert.deepEqual([ticked, ran, short, extra].map((one) => [isDone(one), spent(one), one.extra]), [[true, 40, false], [true, 45, false], [false, 12, false], [true, 30, true]])
})

test('its work stops when the goal rests or ends, goes on while it is late, and one kept going goes on', () => {
  assert.equal(lastDay(goal, plan({ checkpoints: [{ id: 'late', name: 'Late', day: '2027-08-01', reached: null }] })), '2027-08-01')
  // Past its day and still open: asked for through today, and nothing planned past that.
  assert.deepEqual([names('2027-07-13', plan(), goal, none, '2027-07-13'), names('2027-07-15', plan(), goal, none, '2027-07-13')], [['Easy run 40'], []])
  const iced = { ...goal, closedAt: '2027-01-13T09:00:00.000Z', closedHow: 'on ice' }
  assert.deepEqual([names('2027-01-12', plan(), iced), names('2027-01-14', plan(), iced)], [['Easy run 40'], []])
  assert.deepEqual(names('2027-01-14', plan({ practices: [practice({ goes: true })] }), iced), ['Easy run 40'])
  // Stopped on the 12th: that week's Tuesday stays its own.
  const stopped = plan({ practices: [practice({ until: '2027-01-12', over: 'stopped' })] })
  assert.deepEqual([names('2027-01-12', stopped), names('2027-01-14', stopped), weekMinutes(stopped)], [['Easy run 40'], [], 0])
})

test('the step a session leads to: the next open one of the first checkpoint, the one ticked that day, none it was not given', () => {
  assert.equal(stepFor(plan(), 'easy', '2027-01-05', '2027-01-05')?.id, 'out twice')
  const later = plan({ steps: [step('out twice', '5km', { done: '2027-01-05' }), step('one long', '10km')] })
  assert.deepEqual(['2027-01-05', '2027-01-07', '2027-01-04'].map((day) => stepFor(later, 'easy', day, '2027-01-05')?.id), ['out twice', 'one long', undefined])
  // Two practices: a step nobody gave to either belongs to neither.
  const two = plan({ practices: [practice(), practice({ id: 'long', name: 'Long run', days: [6] })], steps: [step('out twice', '5km'), step('one long', '10km', { session: 'long' })] })
  assert.deepEqual(['easy', 'long'].map((id) => stepFor(two, id, '2027-01-09', '2027-01-05')?.id), [undefined, 'one long'])
})

test('a checkpoint typed with a day stands before a later one; one without a day waits at the end; the next is the first not reached', () => {
  const points = [{ id: 'a', name: 'a', day: '2027-01-10', reached: '2027-01-09' }, { id: 'b', name: 'b', day: '2027-03-01', reached: null }, { id: 'c', name: 'c', day: null, reached: null }]
  assert.deepEqual(placed([...points, { id: 'd', name: 'd', day: '2027-02-01', reached: null }], { id: 'd', name: 'd', day: '2027-02-01', reached: null }), ['a', 'd', 'b', 'c'])
  assert.deepEqual(placed([...points, { id: 'e', name: 'e', day: null, reached: null }], { id: 'e', name: 'e', day: null, reached: null }), ['a', 'b', 'c', 'e'])
  assert.equal(nextOf(plan({ checkpoints: points }))?.id, 'b')
  // With no day of its own a goal is for some day only while nothing is planned for it.
  assert.deepEqual([isSomeday({ goalAt: null }, plan()), isSomeday({ goalAt: null }, plan({ practices: [], checkpoints: [points[0], points[2]] }))], [false, true])
})
