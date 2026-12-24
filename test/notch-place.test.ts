// Run with: node --test test/notch-place.test.ts
// The notch at the screen's edge: it stays whole on the screen, its rings never move as it swells, and it steps into
// the edge only for an app that really fills the screen there.
import { test } from 'node:test'
import assert from 'node:assert/strict'
const { NOTCH, TIMER_ROOM, coversScreen, fillsEdge, holdsOut, notchMiddle, notchSpan, notchTall } = await import('../src/main/notch-place.ts')
const { timerDrop } = await import('../src/main/timer-place.ts')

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

test('the day’s gem waits for a film or a talk, never for a window made as large as it goes', () => {
  const screen = { x: 0, y: 0, width: 1440, height: 900 }
  assert.equal(coversScreen([{ x: 0, y: 0, width: 1440, height: 900 }], screen, area), true)
  assert.equal(coversScreen([{ x: 0, y: 30, width: 1440, height: 870 }], screen, area), false)
  // Tiled with the menu bar hidden, and a gap all round.
  assert.equal(coversScreen([{ x: 15, y: 15, width: 1410, height: 870 }], screen, screen), false)
  // Beside a camera notch a film starts under it, and a large window under the menu bar, which stands lower.
  const camera = { x: 0, y: 38, width: 1512, height: 944 }, whole = { x: 0, y: 0, width: 1512, height: 982 }
  assert.equal(coversScreen([{ x: 0, y: 37, width: 1512, height: 945 }], whole, camera, 37), true)
  assert.equal(coversScreen([{ ...camera }], whole, camera, 37), false)
})

test('the timer put on it adds its room at the top: no goal’s ring moves, all of it stays on the screen, and its ring is held out like the rest', () => {
  const goals = notchSpan(400, 2, 0, null)
  assert.deepEqual(notchSpan(400, 2, 0, null, TIMER_ROOM), { top: goals.top - TIMER_ROOM, bottom: goals.bottom })
  // Its card open is taller than the rings: it hangs down from the timer’s ring.
  assert.deepEqual(notchSpan(400, 2, 0, null, TIMER_ROOM, 420), { top: goals.top - TIMER_ROOM, bottom: goals.top - TIMER_ROOM + 420 })
  assert.equal(notchMiddle(-500, 2, area, TIMER_ROOM), notchMiddle(-500, 2, area) + TIMER_ROOM)
  const above = -(notchTall(2) / 2 + 30)
  assert.equal(holdsOut(true, 20, above, 2, TIMER_ROOM), true)
  assert.equal(holdsOut(true, 20, above, 2), false)
})

test('let go at the Mac’s notch it goes in; on the strip once its own edge reaches it; anywhere else it floats where it is', () => {
  const strip = { side: 'right' as const, area, top: 300, bottom: 600 }
  const notch = { middle: 720, top: 0 }
  const at = (x: number, y: number): string => timerDrop({ x, y }, { x: x - 158, y: y - 20, width: 316, height: 46 }, notch, strip)
  assert.equal(at(740, 12), 'notch')
  assert.equal(at(740, 60), 'free')
  assert.equal(at(1000, 12), 'free')
  assert.equal(at(1440 - NOTCH.wide - 150, 450), 'strip')
  assert.equal(at(1440 - NOTCH.wide - 170, 450), 'free')
  assert.equal(at(1430, 800), 'free')
  // A Mac with no notch, and a hand on another screen.
  assert.equal(timerDrop({ x: 740, y: 12 }, { x: 600, y: 0, width: 316, height: 46 }, null, strip), 'free')
  assert.equal(timerDrop({ x: 1600, y: 450 }, { x: 1500, y: 430, width: 316, height: 46 }, notch, strip), 'free')
})
