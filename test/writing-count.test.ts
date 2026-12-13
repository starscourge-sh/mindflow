import { test } from 'node:test'
import assert from 'node:assert/strict'
import { writingHolds } from '../src/renderer/src/lib/writing-count.ts'

const folder = (id: string, parent: string | null, notes: number, gems = 0, archived = 0) => ({ id, parent, archived, notes, gems })

// A first-timer brings in Obsidian (1 page), Apple Notes (3 pages, in a folder inside it) and a Markdown file (2 notes,
// kept in a folder): the folders under Writing hold 6, so Writing says 6, never 4 (gate 13 Dec, walk-first frame 46).
// A folder put away counts nothing.
test('Writing counts its pages and the notes and gems its folders hold', () => {
  const folders = [folder('obsidian', null, 0), folder('apple', null, 0), folder('recipes', 'apple', 0, 1), folder('markdown', null, 2), folder('old', null, 5, 0, 1)]
  assert.equal(writingHolds(4, folders), 7)
})
