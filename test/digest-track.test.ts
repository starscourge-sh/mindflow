// Run with: node --test test/digest-track.test.ts
// A reader opens one digest after another, month after month (and week after week, year after year): each plays a
// piece of its own, never the one the digest before it played, and over time every piece the app ships comes round.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
const { trackOf } = await import('../src/renderer/src/lib/digest-track.ts')

const shipped = readdirSync(new URL('../src/renderer/src/assets/score/', import.meta.url)).filter((f) => f.endsWith('.ogg')).map((f) => f.replace('.ogg', ''))
const pad = (n: number): string => String(n).padStart(2, '0')
const monday = (d: Date): string => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`

test('digest after digest, the music changes each time and every piece comes round', () => {
  const spans: Record<string, string[]> = { month: [], week: [], year: [] }
  for (let y = 2024; y <= 2030; y++) for (let m = 1; m <= 12; m++) spans.month.push(`month:${y}-${pad(m)}`)
  for (let t = Date.UTC(2025, 11, 29); t < Date.UTC(2028, 0, 1); t += 7 * 86400000) spans.week.push(`week:${monday(new Date(t))}`)
  for (let y = 2020; y <= 2040; y++) spans.year.push(`year:${y}`)
  const heard = new Set<string>()
  for (const [period, list] of Object.entries(spans)) list.forEach((span, i) => {
    const track = trackOf(span)
    assert.ok(shipped.includes(track), `${span} plays ${track}, which the app ships`)
    assert.equal(trackOf(span), track, `${span} always plays the same piece`)
    if (i) assert.notEqual(track, trackOf(list[i - 1]), `${period}: ${list[i - 1]} and ${span} play the same piece`)
    heard.add(track)
  })
  assert.deepEqual([...heard].sort(), [...shipped].sort(), 'every piece the app ships is played by some digest')
})
