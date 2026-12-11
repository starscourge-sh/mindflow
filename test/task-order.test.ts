import { test } from 'node:test'
import assert from 'node:assert/strict'
import { orderNumbers } from '../src/main/task-order.ts'

// A person drags one task far down Today's list, whose rows share their numbers with other lists' (item 40): one
// number is written, between its new neighbours', and no other row is touched, so nothing placed elsewhere with the
// same number can land among them.
test('a drop writes one number between its neighbours and leaves the rest alone', () => {
  const now = new Map<string, number | null>([['a', 0], ['b', 1], ['c', 2], ['d', 3], ['e', 4]])
  const written = orderNumbers(['b', 'c', 'd', 'a', 'e'], now)
  assert.deepEqual([...written.keys()], ['a'])
  assert.ok(written.get('a')! > 3 && written.get('a')! < 4)
})

test('rows never numbered take a number in the order they stand, past the numbered ones', () => {
  const written = orderNumbers(['x', 'a', 'y', 'z'], new Map<string, number | null>([['a', 5]]))
  assert.ok(written.get('x')! < 5 && written.get('y')! > 5 && written.get('z')! > written.get('y')!)
  assert.equal(written.has('a'), false)
})

test('with no room left between two numbers every row is numbered again', () => {
  const now = new Map<string, number | null>([['a', 1], ['b', 1 + 1e-9], ['c', 2]])
  assert.deepEqual([...orderNumbers(['a', 'x', 'b', 'c'], new Map([...now, ['x', null]]))], [['a', 0], ['x', 1], ['b', 2], ['c', 3]])
})
