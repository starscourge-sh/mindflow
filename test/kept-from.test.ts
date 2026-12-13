// Run with: node --test test/kept-from.test.ts
// Item 55 (the owner, 8 Dec: "yes" to both): the digest and the statistics page say where a month's lines came from,
// "You kept 4 quotes from Sol Hyde this month", "YouTube gave you more lines than books did", only from what was really
// kept. Stats and the digest read the one function, so the two pages never word it differently.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { keptFrom, keptSaid } from '../src/main/counts.ts'

const quote = (attribution: string | null, url: string | null, extra: Partial<{ private: number; medium: string | null; kind: string; tier: string }> = {}) =>
  ({ private: 0, tier: 'nugget', kind: 'quote', attribution, url, medium: null, ...extra })

test('a month of quotes kept off YouTube says who and where, and nothing guessed or private', () => {
  const video = 'https://www.youtube.com/watch?v=abc123&t=42'
  const gems = [
    quote('Sol Hyde', video), quote('Sol Hyde', video), quote('Sol Hyde', video), quote('Sol Hyde', video),
    // One line from a book: fewer than YouTube gave.
    quote('Marcus Aurelius', null, { medium: 'Meditations, Book 4, tr. George Long (1862)' }),
    // Unattributed, private and a plain note name nobody.
    quote('Unattributed', null), quote('Sol Hyde', video, { private: 1 }), quote('Sol Hyde', video, { kind: 'note' })
  ]
  assert.deepEqual(keptSaid(keptFrom(gems), 'this month'), ['You kept 4 quotes from Sol Hyde this month.', 'YouTube gave you more lines than books did.'])
})

test('one quote from a person, or a site that gave no more than books, says nothing', () => {
  const gems = [
    quote('Seneca', 'https://example.org/a'), quote('Epictetus', 'https://example.org/b'), quote('Cato', 'https://example.org/c'),
    quote(null, null, { medium: 'Letters from a Stoic' }), quote(null, null, { medium: 'Discourses' }), quote(null, null, { medium: 'Enchiridion' })
  ]
  assert.deepEqual(keptSaid(keptFrom(gems), 'this month'), [])
  // A bad address is no site, never a crash on the page.
  assert.equal(keptFrom([quote('Seneca', 'http://')]).site, null)
})
