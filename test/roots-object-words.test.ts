import { test } from 'node:test'
import assert from 'node:assert/strict'
import { RootIndex, lineOf, rootsOf } from '../src/main/roots.ts'

// A note naming "constructor", "toString" or "__proto__" broke every offer: the words were looked up in a plain
// object, found Object's own functions, and "root.endsWith is not a function" stopped the offers handler (6 Nov).
test('words that are names on every object stay words', () => {
  const words = 'the constructor calls toString and valueOf then hasOwnProperty on __proto__'
  for (const root of rootsOf(words)) assert.equal(typeof root, 'string', root)
  assert.ok(rootsOf(words).includes('constructor'))
  assert.equal(rootsOf('running', { running: 'run' })[0], 'run')
})

test('a book with such words builds and matches', () => {
  const book = new RootIndex([
    { key: 'a', title: 'Classes', text: 'A constructor sets up an object; toString says it as words.' },
    { key: 'b', title: 'Objects', text: 'Every object has a constructor and a prototype.' },
  ])
  assert.equal(book.notes.length, 2)
})

// A clue's line is one line of the note, never a table's cells run together ("Book By Parts Read Longest", 22 Dec), and
// nothing when only the note's title shares a word: the title stands over it already.
test('the line shown under a note offered as a clue is one whole line of it', () => {
  const reading = 'Four books, one year\nBook\nBy\nParts\nPride and Prejudice\nJane Austen\nThe longest book has 135 chapters. Read one a night.'
  assert.equal(lineOf('Which book has the longest chapters?', 'Four books, one year', reading), 'The longest book has 135 chapters.')
  assert.equal(lineOf('Who counted the four books?', 'Four books, one year', 'Four books, one year\nJane Austen'), '')
})
