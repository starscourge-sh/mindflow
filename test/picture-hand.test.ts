// Run with: node --test test/picture-hand.test.ts
// Someone turns, mirrors and sizes a picture by hand. The sums under their hand (lib/picture-hand.ts): what holds near
// straight without a jump, the short way back from a full turn, the next five degrees by key, and a corner let go near
// “Medium” being Medium. The room the words make is worked out in the page's styles and checked in qa/editor-walk.mjs.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { eased, mirrored, near, nextFive, shortWay, turnSaid, widthKept } from '../src/renderer/src/lib/picture-hand.ts'

test('a picture turned by hand holds at straight, and leaves it without a jump', () => {
  assert.equal(eased(1.2), 0)
  assert.equal(eased(-1.2), 0)
  assert.equal(eased(4.5), 4.5)
  assert.equal(eased(361), 360)
  for (let at = -30; at < 30; at += 0.1) assert.ok(Math.abs(eased(at + 0.1) - eased(at)) < 0.2, `it jumps near ${at.toFixed(1)}°`)
})

test('turned past half way round it is kept and undone the short way', () => {
  assert.equal(near(350), -10)
  assert.equal(near(-180), 180)
  assert.equal(shortWay(-10, 160), 160)
  assert.equal(shortWay(175, -175), 185)
  assert.equal(turnSaid(near(349.6)), 'Turned to −10°')
  assert.equal(turnSaid(360), 'Set straight')
})

test('⌥[ and ⌥] go to the next five degrees, from wherever the hand left it', () => {
  assert.equal(nextFive(7.3, 1), 10)
  assert.equal(nextFive(7.3, -1), 5)
  assert.equal(nextFive(5, 1), 10)
  assert.equal(nextFive(0, -1), -5)
  assert.equal(nextFive(180, 1), -175)
})

test('mirrored twice the same way it is as it was; a corner let go near Medium is Medium', () => {
  assert.equal(mirrored(mirrored(null, 'x'), 'y'), 'xy')
  assert.equal(mirrored('xy', 'x'), 'y')
  assert.equal(mirrored('x', 'x'), null)
  assert.equal(widthKept(364, 600), '60%')
  assert.equal(widthKept(300, 600), '50%')
  assert.equal(widthKept(700, 600), '100%')
})
