// Run with: node --test test/first-pictures.test.ts
// A person sticks a skull sticker over the top of a note that has a photo further down, and another over a note with
// no picture at all: the lists show the photo for the first and nothing for the second (the owner, 15 Dec: "i dont
// like that notes/pages etc are taking the sticker image as their thumbnail").
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { firstPicture } from '../src/main/first-pictures.ts'

const skull = `haligtree://assets/${'a'.repeat(64)}.png`
const photo = `haligtree://assets/${'b'.repeat(64)}.jpg`
const stuck = (src: string): object => ({ type: 'paragraph', attrs: { stickers: [{ id: 's1', src, x: 10, y: 4, w: 120, r: -6, z: 1 }] }, content: [{ type: 'text', text: 'Morning pages' }] })

test("a sticker is never a note's thumbnail; the note's own picture is", () => {
  const withPhoto = JSON.stringify({ type: 'doc', content: [stuck(skull), { type: 'image', attrs: { src: photo } }] })
  assert.equal(firstPicture(withPhoto), photo)
  const onlySticker = JSON.stringify({ type: 'doc', content: [stuck(skull)] })
  assert.equal(firstPicture(onlySticker), undefined)
})
