// Run with: node --test test/book-length.test.ts
// The book panel says what a book really has (the owner, 16 Dec, of the sandbox's Gatsby: "EPUB · 2 pages", "You are
// on chapter 1 of 1", a strip of one lone mark): an EPUB's screens are not pages, and one chapter makes no strip.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lengthOf, stripDrawn } from '../src/renderer/src/lib/book-length.ts'

test('an EPUB says its chapters, never the screens the reader counted; a PDF its pages', () => {
  assert.equal(lengthOf(true, 2, 9), '9 chapters')
  assert.equal(lengthOf(true, 2, 1), null)
  assert.equal(lengthOf(true, 2, undefined), null)
  assert.equal(lengthOf(false, 143, undefined), '143 pages')
})

test('a book of one chapter draws no strip; one still being read keeps its room', () => {
  assert.equal(stripDrawn([{ title: 'The whole book' }]), false)
  assert.equal(stripDrawn([{ title: 'I' }, { title: 'II' }]), true)
  assert.equal(stripDrawn([]), true)
  assert.equal(stripDrawn(undefined), true)
})
