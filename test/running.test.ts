import assert from 'node:assert/strict'
import { test } from 'node:test'
import { onTop } from '../src/main/running.ts'

// Someone times their tea while they work, or starts working while the tea is on: whichever runs out is the one shown,
// so it rings. It ran out in silence under the other before (22 Dec).
const at = (minute: number): number => Date.parse('2026-12-22T14:00:00.000Z') + minute * 60_000
const run = (name: string, from: number, minutes: number | null, pausedAt: string | null = null) =>
  ({ name, startedAt: new Date(at(from)).toISOString(), plannedMs: minutes && minutes * 60_000, pausedMs: 0, pausedAt })

test('a timer over a session, and a session over a timer: the newest start shows until the other runs out', () => {
  const tea = [run('session', 0, 25), run('tea', 20, 10)]
  assert.equal(onTop(tea, at(21))?.name, 'tea')
  assert.equal(onTop(tea, at(21))?.nextEnd, at(25), 'and says when to look again')
  assert.equal(onTop(tea, at(26))?.name, 'session', 'its time is up: it is shown, and rings')
  assert.equal(onTop(tea, at(31))?.name, 'tea', 'then the tea, five minutes later')
  const work = [run('tea', 0, 10), run('session', 5, 25)]
  assert.equal(onTop(work, at(6))?.name, 'session')
  assert.equal(onTop(work, at(11))?.name, 'tea')
})

test('a session left running past its time does not hide a timer started after', () => {
  const late = [run('session', 0, 25), run('tea', 40, 5)]
  assert.equal(onTop(late, at(41))?.name, 'tea')
})

test('one with no length, or held, never runs out; nothing running shows nothing', () => {
  assert.equal(onTop([run('open', 0, null), run('tea', 5, 60)], at(10))?.nextEnd, null)
  assert.equal(onTop([run('held', 0, 25, new Date(at(3)).toISOString()), run('tea', 5, 60)], at(30))?.name, 'tea')
  assert.equal(onTop([], at(0)), null)
})
