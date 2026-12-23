import { test } from 'node:test'
import assert from 'node:assert/strict'
import { faint } from '../src/main/engrave.ts'

/** A picture 240 across, grey: `at` says how light each place is, 0 to 1. */
const picture = (at: (x: number, y: number) => number) => {
  const [width, height] = [240, 180]
  const data = new Uint8Array(width * height * 4)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.set([0, 0, 0].map(() => Math.round(255 * at(x, y))).concat(255), (y * width + x) * 4)
  return { data, width, height, box: { x: 0, y: 0, w: 1, h: 1 } }
}

test("a physics deck whose picture is the Pale Blue Dot wears its crest, and one with a pencil title page keeps it (24 Dec: the photo's engraving was mud)", () => {
  // A dark sky, a soft band of light across it, its grain, and a dot of one pixel.
  assert.equal(faint(picture((x, y) => (x === 120 && y === 90 ? 0.8 : 0.2 + 0.12 * Math.exp(-(((x - 130) / 40) ** 2)) + ((x * 7919 + y * 104729) % 13) / 600))), true)
  // Lines of grey words on blue paper: little light and shade in all, but every letter an edge.
  assert.equal(faint(picture((x, y) => (y % 24 < 4 && x > 60 && x < 180 && x % 9 < 6 ? 0.36 : 0.55))), false)
})
