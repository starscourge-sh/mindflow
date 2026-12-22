import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sessionMs, sessionTo, spanWords, spentWords } from '../src/renderer/src/lib/session-words.ts'

// An everyday user starts a focus session and ends it straight away (focus-wave): Today by the hour says one time and
// "under a minute", never "11:18 to 11:18 · 1 min". A real session keeps its from, to and minutes.
test('a session ended in its first minute says one time and under a minute', () => {
  assert.equal(spanWords('11:18', '11:18', spentWords(40_000)), '11:18 · under a minute')
  assert.equal(spanWords('14:10', '14:35', spentWords(25 * 60_000)), '14:10 to 14:35 · 25 min')
  assert.equal(spentWords(80 * 60_000), '1 h 20 min')
})

// Someone works past the end of a one-minute session and presses “Count 23 min” (focus-overrun): every place that says
// this session says 24 min, up to when they stopped. The log said 1 min and the day "14:10 to 14:11" (22 Dec). Left out,
// or not answered yet, it stays what it was.
test('minutes past a session’s end count, and move its end, only once counted', () => {
  const one = { startedAt: '2026-12-22T12:10:00Z', endedAt: '2026-12-22T12:11:00Z', pausedMs: 0, overMs: 23 * 60_000, overTo: '2026-12-22T12:35:00Z' }
  assert.deepEqual([spentWords(sessionMs({ ...one, overState: 'counted' })), sessionTo({ ...one, overState: 'counted' })], ['24 min', one.overTo])
  for (const overState of ['draft', 'left', null] as const) assert.deepEqual([spentWords(sessionMs({ ...one, overState })), sessionTo({ ...one, overState })], ['1 min', one.endedAt])
})
