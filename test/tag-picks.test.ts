// Run with: node --test test/tag-picks.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readTyped, tagPicks } from '../src/renderer/src/lib/tag-picks.ts'

// The one tag picker (components/haligtree/tag-picker.tsx), read as a person types in it: what is offered, in what order,
// and what Enter would take (the first row).
const BOOK = [
  { tag: 'sport', count: 40, last: '2026-12-01' }, { tag: 'books', count: 90, last: '2026-11-02' }, { tag: 'book-notes', count: 12, last: '2026-12-20' },
  { tag: 'recipes', count: 7, last: '2026-12-19' }, { tag: 'rome', count: 3, last: null }
]
const said = (typed: string, on: string[] = []): string[] => tagPicks(BOOK, readTyped(typed).word, on).map((one) => (one.make ? `new ${one.tag}` : one.tag))

test('nothing typed: the last three written, then the rest by use, what it has already left out', () => {
  assert.deepEqual(tagPicks(BOOK, '', ['recipes']).map((one) => [one.island, one.tag]), [
    ['Used lately', 'book-notes'], ['Used lately', 'sport'], ['Used lately', 'books'], ['All tags', 'rome']
  ])
})

test('typed: Enter takes the tag meant, never one that only holds the letters', () => {
  assert.deepEqual(said('book'), ['books', 'book-notes', 'new book'])
  assert.deepEqual(said('#Rome'), ['rome'])
  assert.deepEqual(said('port'), ['new port', 'sport'])
  assert.deepEqual(said('recipies'), ['new recipies', 'recipes'])
  // On it already: neither offered nor made twice.
  assert.deepEqual(said('rome', ['rome']), [])
})

test('several at once, as a card form takes them: the last is still being typed, a number is no tag', () => {
  assert.deepEqual(readTyped('#rome, Food 12 tri'), { before: ['rome', 'food'], word: 'tri' })
  assert.deepEqual(readTyped('rome food '), { before: ['rome', 'food'], word: '' })
})
