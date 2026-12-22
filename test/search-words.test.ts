// Run with: node --test test/search-words.test.ts
// Someone types in ⌘K and has never been told that `rating:5` narrows it (the owner, 22 Dec, of `rating:` and `author:`:
// "allegedly in the app, but ive never seen before"). Beginning one offers it, whole, and never one their book has no use for.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { begun, plainOf, searchWords } from '../src/renderer/src/lib/search-words.ts'

const words = searchWords(['note', 'quote', 'question'], [{ name: 'rating' }, { name: 'Pages read' }, { name: 'status', options: ['Reading', 'Finished'] }])

test('a search word is offered as it is begun, then what can follow it', () => {
  assert.deepEqual(begun('dune rat', words).map((one) => one.write), ['dune rating:'])
  assert.deepEqual(begun('pag', words).map((one) => one.write), ['pages-read:'])
  assert.deepEqual(begun('kind:qu', words).map((one) => one.write), ['kind:quote ', 'kind:question '])
  assert.deepEqual(begun('dune status:', words).map((one) => one.write), ['dune status:reading ', 'dune status:finished '])
  // Not in this book, too short to mean it, or already whole: nothing is offered.
  // "the" is a word of the search itself: a name that begins with it is offered once what comes after is begun.
  const call = searchWords([], [{ name: 'The call' }])
  assert.deepEqual([begun('the', call), begun('the-c', call).map((one) => one.write)], [[], ['the-call:']])
  for (const typed of ['auth', 'ra', 'kind:quote', '']) assert.deepEqual(begun(typed, words), [], typed)
})

test('“Titles only” looks for the words, never for the filter beside them', () => {
  assert.deepEqual(plainOf('Dune rating:5', words), ['dune'])
  assert.deepEqual(plainOf('herbert kind:quote status:want to read', words), ['herbert'])
})

test('the list starts with the words most people want: “options-weighed:” stood above “author:” (22 Dec)', () => {
  const inUse = ['Options weighed', 'ask', 'definition', 'Rating', 'Author', 'pages'].map((name) => ({ name }))
  assert.deepEqual(searchWords(['quote'], inUse).map((one) => one.word), ['kind', 'author', 'rating', 'definition', 'options-weighed', 'ask', 'pages'])
})
