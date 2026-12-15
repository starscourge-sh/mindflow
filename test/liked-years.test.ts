import { test } from 'node:test'
import assert from 'node:assert/strict'
import { yearMarks } from '../src/renderer/src/lib/liked-years.ts'

const weeksFrom = (first: string, n: number): string[] => Array.from({ length: n }, (_, at) => new Date(Date.parse(`${first}T12:00:00Z`) + at * 7 * 86400000).toISOString().slice(0, 10))

// An everyday user opens Feed's Liked in mid-December: the strip's year runs from mid-December last year, so January
// comes two weeks in. One year label there, "2026" under January, never "2025" printed over it.
test("Liked's strip never prints two years over each other", () => {
  const december = weeksFrom('2025-12-15', 53)
  assert.deepEqual(yearMarks(december), [2])
  // Opened in June, the strip starts in June: its year under the start, and the next under January, far apart.
  const june = weeksFrom('2025-06-16', 53)
  assert.deepEqual(yearMarks(june), [0, 28])
})
