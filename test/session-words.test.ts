import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spanWords, spentWords } from '../src/renderer/src/lib/session-words.ts'

// An everyday user starts a focus session and ends it straight away (focus-wave): Today by the hour says one time and
// "under a minute", never "11:18 to 11:18 · 1 min". A real session keeps its from, to and minutes.
test('a session ended in its first minute says one time and under a minute', () => {
  assert.equal(spanWords('11:18', '11:18', spentWords(40_000)), '11:18 · under a minute')
  assert.equal(spanWords('14:10', '14:35', spentWords(25 * 60_000)), '14:10 to 14:35 · 25 min')
  assert.equal(spentWords(80 * 60_000), '1 h 20 min')
})
