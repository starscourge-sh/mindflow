// Run with: node --test test/notch-place.test.ts
// The notch at the screen's edge: it stays whole on the screen, its rings never move as it swells, and it steps into
// the edge only for an app that really fills the screen there.
import { test } from 'node:test'
import assert from 'node:assert/strict'
const { fillsEdge, holdsOut, notchMiddle, notchSpan, notchTall } = await import('../src/main/notch-place.ts')

const area = { x: 0, y: 30, width: 1440, height: 870 }

test('never carried it stands at the screen’s middle; carried past an end, it stops whole on the screen', () => {
  assert.equal(notchMiddle(null, 2, area), 465)
  const half = notchTall(2) / 2 + 14
  assert.equal(notchMiddle(-500, 2, area), Math.round(30 + half))
  assert.equal(notchMiddle(5000, 2, area), Math.round(900 - half))
})

test('swollen for a card it grows evenly about its rings; at the screen’s top it grows downward, its rings still inside', () => {
  assert.deepEqual(notchSpan(400, 2, 396, [-35, 835]), { top: 202, bottom: 598 })
  // A notch carried right up to the menu bar: the room starts just above it.
  const top = 400 - notchTall(2) / 2 - 14
  const held = notchSpan(400, 2, 396, [top, top + 870])
  assert.equal(held.top, top + 14)
  assert.equal(held.bottom - held.top, 396)
  assert.ok(held.top <= 400 - notchTall(2) / 2 && held.bottom >= 400 + notchTall(2) / 2)
})

test('in the edge it comes out only for a pointer on what shows of it, and goes back once the pointer is off its glass', () => {
  // Twenty points in is another app's button: a video's own menu (22 Dec).
  assert.equal(holdsOut(false, 20, 0, 6), false)
  assert.equal(holdsOut(false, 5, notchTall(6) / 2 + 10, 6), false)
  assert.equal(holdsOut(false, 5, 0, 6), true)
  assert.equal(holdsOut(true, 60, 0, 6), true)
  assert.equal(holdsOut(true, 90, 0, 6), false)
})

test('a full window steps it into the edge, tiled or not; a small one, one on the other half, or one parked off the screen does not', () => {
  assert.equal(fillsEdge([{ x: 0, y: 30, width: 1440, height: 870 }], area, 'right'), true)
  assert.equal(fillsEdge([{ x: 725, y: 40, width: 705, height: 850 }], area, 'right'), false)
  assert.equal(fillsEdge([{ x: 700, y: 40, width: 730, height: 850 }], area, 'right'), true)
  assert.equal(fillsEdge([{ x: 10, y: 40, width: 800, height: 850 }], area, 'right'), false)
  assert.equal(fillsEdge([{ x: 10, y: 40, width: 800, height: 850 }], area, 'left'), true)
  assert.equal(fillsEdge([{ x: 300, y: 200, width: 1140, height: 500 }], area, 'right'), false)
  assert.equal(fillsEdge([{ x: 1439, y: 899, width: 1440, height: 870 }], area, 'right'), false)
})
