// Each digest issue wears its own moving background, the next issue the next, as the music does (the owner, 16 Dec).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lookOf } from '../src/renderer/src/lib/digest-track.ts'

test('two issues in a row never wear the same background, for weeks, months and years, and five in a row wear all five', () => {
  for (const [a, b] of [['week:2026-12-07', 'week:2026-12-14'], ['month:2026-11', 'month:2026-12'], ['month:2026-12', 'month:2027-01'], ['year:2025', 'year:2026']]) {
    assert.notEqual(lookOf(a), lookOf(b), `${a} and ${b}`)
  }
  assert.equal(new Set(['month:2026-08', 'month:2026-09', 'month:2026-10', 'month:2026-11', 'month:2026-12'].map(lookOf)).size, 5)
})
