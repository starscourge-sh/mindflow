// Run with: node --test test/page-address.test.ts
// Item 51 (the owner, 8 Dec): "it seems you save domains and not also the url so i cant go back to exactly where i
// captured". What a note keeps is the exact page, at the words or the second it was written over, never the site alone.
import { test } from 'node:test'
import assert from 'node:assert/strict'
const { exactAddress, readable, addressInWords, nameInWords } = await import('../src/main/page-address.ts')

test('a quote picked on a reddit thread keeps the thread, opened at the words, and still knows its site', () => {
  const thread = 'https://www.reddit.com/r/AskHistorians/comments/abc123/why_did_rome_fall/'
  const kept = exactAddress(thread, { picked: 'Rome did not fall in a day' })
  assert.ok(kept.startsWith(thread), `kept ${kept}, not the thread`)
  assert.match(kept, /#:~:text=Rome%20did%20not%20fall%20in%20a%20day$/)
  assert.equal(readable(kept), 'reddit.com/r/AskHistorians/comments/abc123/why_did_rome_fall')
  assert.equal(readable('https://www.x.com/visakanv/status/1'), 'twitter.com/visakanv/status/1')
})

test('a video kept while it plays opens a few seconds before the moment, and a time it already has is left alone', () => {
  assert.equal(exactAddress('https://www.youtube.com/watch?v=dQw4w9WgXcQ', { seconds: 83 }), 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=79')
  assert.equal(exactAddress('https://youtu.be/dQw4w9WgXcQ?t=10', { seconds: 83 }), 'https://youtu.be/dQw4w9WgXcQ?t=10')
})

test('a gem lifted in the reader before addresses were kept gives its page back from its own words', () => {
  const words = 'Words lifted.\n\n[Roman Empire, Wikipedia](haligtree://article?href=https%3A%2F%2Fen.wikipedia.org%2Fwiki%2FRoman_Empire)'
  assert.equal(addressInWords(words), 'https://en.wikipedia.org/wiki/Roman_Empire')
  assert.equal(nameInWords(words), 'Roman Empire, Wikipedia')
})
