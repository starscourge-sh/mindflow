// A digest opened before its month is over compares like with like: as many days of the month before, never all of it.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spanBefore } from '../src/renderer/src/lib/span-before.ts'

test('a digest compares with as much of the span before as has passed of this one', () => {
  // Opened on 16 December: the first 16 days of November.
  assert.deepEqual(spanBefore('month', '2026-12-01', '2026-12-31', '2026-12-16'), { from: '2026-11-01', till: '2026-11-16', whole: false })
  // On a Wednesday: last week up to its Wednesday.
  assert.deepEqual(spanBefore('week', '2026-12-14', '2026-12-20', '2026-12-16'), { from: '2026-12-07', till: '2026-12-09', whole: false })
  // Over, or a shorter month before already passed whole: all of it, and never a day of this one.
  assert.deepEqual(spanBefore('month', '2026-11-01', '2026-11-30', '2026-12-16'), { from: '2026-10-01', till: '2026-10-31', whole: true })
  assert.deepEqual(spanBefore('month', '2026-03-01', '2026-03-31', '2026-03-30'), { from: '2026-02-01', till: '2026-02-28', whole: true })
})
