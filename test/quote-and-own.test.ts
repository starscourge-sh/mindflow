// Run with: node --test test/quote-and-own.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { quotedAndOwn } from '../src/main/card-words.ts'

const line = (text: string, hand = false): object => ({ type: 'paragraph', content: [{ type: 'text', text, ...(hand ? { marks: [{ type: 'hand', attrs: { hand: 'hand' } }] } : {}) }] })
const note = (...content: object[]): string => JSON.stringify({ type: 'doc', content })

// Someone keeps Homer's opening lines and writes what they make of them underneath. The Feed set their own sentence
// inside the quote, over Homer's name (24 Dec).
test('what you wrote under a quote is yours, never part of the quote', () => {
  assert.deepEqual(quotedAndOwn(note(line('Tell me, O muse.'), line('The whole plot, in the first sentence.', true))), { quoted: 'Tell me, O muse.', own: 'The whole plot, in the first sentence.' })
  // Set apart as a quote block, the rest of the note is yours, in any hand.
  assert.deepEqual(quotedAndOwn(note({ type: 'blockquote', content: [line('Memento mori.')] }, line('Read at the funeral.'))), { quoted: 'Memento mori.', own: 'Read at the funeral.' })
  // Two paragraphs of a quote stay the quote; a plain note of words does too; one with nothing but your own words is read whole.
  assert.deepEqual(quotedAndOwn(note(line('One.'), line('Two.'))), { quoted: 'One.\nTwo.', own: '' })
  assert.deepEqual(quotedAndOwn(JSON.stringify('Only Markdown.')), { quoted: 'Only Markdown.', own: '' })
  assert.deepEqual(quotedAndOwn(note(line('My words only.', true))), { quoted: 'My words only.', own: '' })
})
