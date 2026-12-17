// Run with: node --test test/goal-tuck.test.ts
// When a goal's card on the desktop comes down, and when one stuck by hand stays.
import { test } from 'node:test'
import assert from 'node:assert/strict'
const { cardComesDown } = await import('../src/main/goal-tuck.ts')

test('a goal card comes down when its goal no longer asks for one, but not one stuck by hand while its goal is open', () => {
  // The goal asks for a card of its own: it stays, stuck by hand or not.
  assert.equal(cardComesDown(true, false, true), false)
  assert.equal(cardComesDown(true, true, true), false)
  // The goal does not ask for one: its card comes down...
  assert.equal(cardComesDown(false, false, true), true)
  // ...unless it was stuck by hand: that one is the person's own, and stays while the goal is open.
  assert.equal(cardComesDown(false, true, true), false)
  // A goal that is over keeps no card, stuck by hand or not.
  assert.equal(cardComesDown(false, true, false), true)
  assert.equal(cardComesDown(false, false, false), true)
})
