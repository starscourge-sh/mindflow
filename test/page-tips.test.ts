// Run with: node --test test/page-tips.test.ts
// A first-timer reads a page's tip once, at its foot. The owner, 13 Dec: less text, never the same tip twice. Each tip is
// one fact or one next step, and no sentence of one is said again by another (the Inbox's "Catch it in the Inbox…" was
// on three pages; two card tips said "comes back as you start to forget" on one Review page).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { HINTS, ONCE, pageSaid } from '../src/renderer/src/lib/page-tips.ts'

const words = (text: string): number => text.replace(/\*\*/g, '').split(/\s+/).filter(Boolean).length
const sentences = (text: string): string[] => text.replace(/\*\*/g, '').split(/(?<=[.!?])\s+/).map((one) => one.trim().toLowerCase()).filter(Boolean)

test('every page tip is short: at most 20 words, at most two sentences', () => {
  const long = Object.entries(HINTS).filter(([, text]) => words(text) > 20 || sentences(text).length > 2).map(([page, text]) => `${page} (${words(text)} words)`)
  assert.deepEqual(long, [], `cut to the one fact or next step: ${long.join(', ')}`)
})

test('no tip says what another says', () => {
  const tips = [...Object.entries(HINTS), ...Object.entries(ONCE).map(([name, one]) => [name, one.text] as const)]
  const seen = new Map<string, string>()
  const twice: string[] = []
  for (const [name, text] of tips) {
    for (const one of sentences(text)) {
      // The same sentence, or nearly: the same first five words, read without "a" and "the" or a plural's s ("Cards come
      // back as you start…" and "A card comes back as you start…").
      const key = one.split(/\s+/).filter((word) => !['a', 'an', 'the'].includes(word)).map((word) => word.replace(/s$/, '')).slice(0, 5).join(' ')
      if (seen.has(key)) twice.push(`${seen.get(key)} and ${name}: “${one}”`)
      else seen.set(key, name)
    }
  }
  assert.deepEqual(twice, [])
})

test('a tip says a fact or a next step after its lead, never the lead alone; ⌘K still says what each page is for', () => {
  // Stats' tip was its bold lead alone ("How you have been using Haligtree, in plain figures"): a line explaining the
  // page, kept only because ⌘K's "Go to" rows read it. Those words live apart now, and the page has no tip.
  const bare = Object.entries(HINTS).filter(([, text]) => !text.replace(/\*\*.+?\*\*/, '').trim()).map(([page]) => page)
  assert.deepEqual(bare, [])
  const unsaid = ['stats', ...Object.keys(HINTS)].filter((page) => !pageSaid(page))
  assert.deepEqual(unsaid, [])
})
