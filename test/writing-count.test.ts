import { test } from 'node:test'
import assert from 'node:assert/strict'
import { writingHolds } from '../src/renderer/src/lib/writing-count.ts'
import { deepSum } from '../src/renderer/src/lib/deep-sum.ts'

const folder = (id: string, parent: string | null, notes: number, archived = 0) => ({ id, parent, archived, notes })

// A first-timer brings in Obsidian (1 page), Apple Notes (3 pages, in a folder inside it) and a Markdown file (2 notes,
// kept in a folder): the folders under Writing hold 6, so Writing says 6, never 4 (gate 13 Dec, walk-first frame 46).
// A folder put away counts nothing.
test('Writing counts its loose notes and the notes its folders hold', () => {
  const folders = [folder('obsidian', null, 0), folder('apple', null, 0), folder('recipes', 'apple', 1), folder('markdown', null, 2), folder('old', null, 5, 1)]
  assert.equal(writingHolds(4, folders), 7)
})

// Someone with a thousand folders, thirty deep in places: each row in the sidebar says what it holds, and the whole
// list is gone through once for all of them (each row adding its own up took a card's turn in Review, 24 Dec).
test('A thousand nested folders each say what they hold, from one reading of the list', () => {
  let read = 0
  const holds = deepSum<ReturnType<typeof folder>>((one) => (read++, one.notes))
  const all = Array.from({ length: 1000 }, (_, n) => folder(`f${n}`, n % 30 ? `f${n - 1}` : null, 1))
  assert.deepEqual([holds(all, 'f0'), holds(all, 'f29'), holds(all, 'f985'), holds(all, 'none')], [30, 1, 5, 0])
  const once = read
  for (const one of all) holds(all, one.id)
  assert.equal(read, once)
})
