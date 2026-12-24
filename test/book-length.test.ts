// Run with: node --test test/book-length.test.ts
// The book panel says what a book really has (the owner, 16 Dec, of the sandbox's Gatsby: "EPUB · 2 pages", "You are
// on chapter 1 of 1", a strip of one lone mark): an EPUB's screens are not pages, and one chapter makes no strip.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bookSaid, lengthOf, stripDrawn } from '../src/renderer/src/lib/book-length.ts'

test('an EPUB says its chapters, never the screens the reader counted; a PDF its pages', () => {
  assert.equal(lengthOf(true, 2, 9), '9 chapters')
  assert.equal(lengthOf(true, 2, 1), null)
  assert.equal(lengthOf(true, 2, undefined), null)
  assert.equal(lengthOf(false, 143, undefined), '143 pages')
})

test('a book of one chapter draws no strip; one still being read keeps its room', () => {
  assert.equal(stripDrawn([{ title: 'The whole book' }], 1, true), false)
  assert.equal(stripDrawn([], 0, false), true)
})

// The owner's picture, 16 Dec: a two-page PDF's panel drew two bare end ticks over "p. 1 ... p. 2" and told them taller
// strokes hold highlights. A short book shows its strip only once something in it is marked; a long one always does.
test('a short book with nothing marked draws no strip and no instructions; a mark brings it back', () => {
  assert.equal(stripDrawn(undefined, 2, false), false)
  assert.equal(stripDrawn(undefined, 2, true), true)
  assert.equal(stripDrawn([{ title: 'I' }, { title: 'II' }], 2, false), false)
  assert.equal(stripDrawn([{ title: 'I' }, { title: 'II' }], 2, true), true)
  assert.equal(stripDrawn(undefined, 280, false), true)
})

// Reads EPUBs: ⌘K, Recent and its own tab called every one of them “PDF” (24 Dec), by the app's word for the kind.
test('an EPUB is called an EPUB, by its address alone or with its name after it', () => {
  assert.equal(bookSaid('haligtree://assets/dracula.epub'), 'EPUB')
  assert.equal(bookSaid('haligtree://assets/1f0c.epub|Dracula'), 'EPUB')
  assert.equal(bookSaid('haligtree://assets/paper.pdf|Notes on the epub format'), 'PDF')
})
