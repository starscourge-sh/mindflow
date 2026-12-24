// Run with: node --test test/picture-for.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { cutOf, framedAt } from '../src/renderer/src/lib/picture-for.ts'

// Shaped as Vision framed one of the owner's paintings: a tall portrait whose face sits high and left of centre.
const portrait = { id: 'p', url: 'p', mood: 'interior', width: 1000, height: 1600, pixel: false, color: '#3a2a20', light: 0.3, frame: { faces: [{ x: 0.22, y: 0.12, w: 0.22, h: 0.14 }], colours: ['#3a2a20'] } }

/** The share of the picture a box `aspect` wide shows, from where object-position puts it. */
const window = (one: typeof portrait, aspect: number, at: string): { top: number; bottom: number; left: number; right: number } => {
  const [x, y] = at.split(' ').map((part) => parseFloat(part) / 100)
  const own = one.width / one.height
  const seenW = Math.min(1, aspect / own)
  const seenH = Math.min(1, own / aspect)
  return { left: x * (1 - seenW), right: x * (1 - seenW) + seenW, top: y * (1 - seenH), bottom: y * (1 - seenH) + seenH }
}

test('a day banner over a tall portrait shows the whole face, not the chin or the wall above it', () => {
  const seen = window(portrait, 4, framedAt(portrait as never, 4))
  const face = portrait.frame.faces[0]
  assert.ok(seen.top <= face.y && seen.bottom >= face.y + face.h, `face ${face.y}..${face.y + face.h} in ${seen.top.toFixed(3)}..${seen.bottom.toFixed(3)}`)
  assert.ok(seen.left <= face.x && seen.right >= face.x + face.w)
})

test('the week\'s ticket, a band five times as wide as it is tall, keeps a painted face whole; faces too spread for it, the largest', () => {
  const holds = (one: typeof portrait, aspect: number, face: { x: number; y: number; w: number; h: number }): boolean => {
    const cut = cutOf(one as never, aspect)
    return cut.x <= face.x && cut.y <= face.y && cut.x + cut.w >= face.x + face.w && cut.y + cut.h >= face.y + face.h
  }
  // The owner's portrait on the ticket: nearly square, its small face high up.
  const small = { x: 0.44, y: 0.1, w: 0.03, h: 0.03 }
  assert.ok(holds({ ...portrait, width: 1200, height: 1300, frame: { faces: [small], colours: [] } }, 5, small))
  // Two people at the two ends of a wide painting, in a tall frame that has room for one.
  const near = { x: 0.05, y: 0.3, w: 0.12, h: 0.2 }
  assert.ok(holds({ ...portrait, width: 1600, height: 900, frame: { faces: [near, { x: 0.85, y: 0.3, w: 0.08, h: 0.14 }], colours: [] } }, 0.7, near))
})

test('every painting the app ships is framed, so no cut waits or falls on its middle', () => {
  const assets = new URL('../src/renderer/src/assets/', import.meta.url)
  const framed = Object.keys(JSON.parse(readFileSync(new URL('scenery-frames.json', assets), 'utf8')) as object)
  assert.deepEqual(readdirSync(new URL('scenery/', assets)).filter((one) => one.endsWith('.webp')).map((one) => one.replace('.webp', '')).filter((one) => !framed.includes(one)), [], 'run node scripts/frame-scenery.mjs')
})
