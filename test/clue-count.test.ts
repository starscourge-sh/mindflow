// Run with: node --test test/clue-count.test.ts
// How many clues a question says it holds, counted as its page asks for them: each line written under it, and each note
// linked there. Someone holding a question writes a line, links a passage twice in one breath, tags it, and later gives
// it a name of its own.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { clueCount } from '../src/main/links-in.ts'

const line = (...words: (string | { note: string })[]): unknown => ({ type: 'paragraph', content: words.map((one) => typeof one === 'string' ? { type: 'text', text: one } : { type: 'noteLink', attrs: { id: one.note, label: 'A note' } }) })
const doc = (...content: unknown[]): string => JSON.stringify({ type: 'doc', content })
const asks = line('Why do cats push cups off tables?')

test('a question counts the lines and the notes under it, never its own first line', () => {
  assert.equal(clueCount(null), 0)
  assert.equal(clueCount(doc(asks)), 0)
  assert.equal(clueCount(doc(asks, { type: 'paragraph' }, line('#cats #why'))), 0, 'an empty line and a line of tags are no clues')
  assert.equal(clueCount(doc(asks, line('Only ever when someone is watching.'))), 1)
  const more = [asks, line('Only ever when someone is watching.'), line('See ', { note: 'capture:a' }, ' and again ', { note: 'a' }), line({ note: 'b' })]
  assert.equal(clueCount(doc(...more)), 3, 'a line that links a note is that note, each note once')
  const list = { type: 'bulletList', content: [line('One'), line('Two')].map((one) => ({ type: 'listItem', content: [one] })) }
  assert.equal(clueCount(doc(...more, list)), 5, 'each line of a list is one')
  assert.equal(clueCount(doc(line('Rain smells of soil')), true), 1, 'named apart from its words, its first line is a clue')
  assert.equal(clueCount('Why?\n\nA line kept as plain words\nSee [[@capture:a|Petrichor]]'), 2, 'an old question kept as plain words')
})
