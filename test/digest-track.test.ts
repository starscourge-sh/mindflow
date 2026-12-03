// Run with: node --test test/digest-track.test.ts
// A reader opens one digest after another, week after week, month after month, year after year. The music is one
// playlist of every piece the app ships, each once; a week opens in its calm stretch, a month in the middle, a year in
// the grand stretch, and no digest opens on the piece the one before it opened on.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
const { ORDER, STRETCHES, startOf, nextOf } = await import('../src/renderer/src/lib/digest-track.ts')

const shipped = readdirSync(new URL('../src/renderer/src/assets/score/', import.meta.url)).filter((f) => f.endsWith('.ogg')).map((f) => f.replace('.ogg', ''))
const pad = (n: number): string => String(n).padStart(2, '0')
const monday = (d: Date): string => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`

test('digest after digest, each opens somewhere new in its own stretch of one playlist that holds every piece once', () => {
  assert.deepEqual([...ORDER].sort(), [...shipped].sort(), 'the playlist holds every piece the app ships, each once')
  assert.equal(new Set(ORDER).size, ORDER.length)
  // Played on from anywhere, the playlist goes through every piece before any comes back.
  const run = new Set<number>()
  for (let at = 5, i = 0; i < ORDER.length; i++, at = nextOf(at)) run.add(at)
  assert.equal(run.size, ORDER.length, 'a long digest hears all fourteen before a repeat')

  const spans: Record<'week' | 'month' | 'year', string[]> = { month: [], week: [], year: [] }
  for (let y = 2024; y <= 2030; y++) for (let m = 1; m <= 12; m++) spans.month.push(`month:${y}-${pad(m)}`)
  for (let t = Date.UTC(2025, 11, 29); t < Date.UTC(2028, 0, 1); t += 7 * 86400000) spans.week.push(`week:${monday(new Date(t))}`)
  for (let y = 2020; y <= 2040; y++) spans.year.push(`year:${y}`)
  for (const [period, list] of Object.entries(spans) as ['week' | 'month' | 'year', string[]][]) {
    const [first, end] = STRETCHES[period]
    const opened = new Set<number>()
    list.forEach((span, i) => {
      const at = startOf(span)
      assert.ok(at >= first && at < end, `${span} opens at ${at}, inside the ${period} stretch ${first} to ${end - 1}`)
      if (i) assert.notEqual(at, startOf(list[i - 1]), `${list[i - 1]} and ${span} open on the same piece`)
      opened.add(at)
    })
    assert.equal(opened.size, end - first, `over time ${period}s open on every piece of their stretch`)
  }
})
