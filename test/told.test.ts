// Run with: node --test test/told.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hears, heardOf, toldMore, toldNone } from '../src/preload/told.ts'

// Two notes joined while an import writes beside it: main tells the join's whole and a plain "anything" in the same
// moment, and the open note must still hear the whole, or it is patched block by block (38 s for a long note, 16 Nov).
test('a note join told in the same moment as a plain write keeps its whole', () => {
  const join = { kind: 'capture' as const, id: 'kept', whole: true }
  for (const order of [[[join], null], [null, [join]]] as const) {
    const told = order.reduce((was, what) => toldMore(was, what as never), toldNone)
    const [what, named] = heardOf(told)
    assert.equal(what, null, 'a plain write still means anything may have changed')
    assert.deepEqual(named, [join])
  }
  // Named writes only: heard as those, the same list beside them, and nothing left over for the next burst.
  const two = toldMore(toldMore(toldNone, [{ kind: 'capture', id: 'a' }]), [{ kind: 'item', id: 'b' }])
  assert.deepEqual(heardOf(two)[0], [{ kind: 'capture', id: 'a' }, { kind: 'item', id: 'b' }])
  assert.deepEqual(heardOf(toldNone), [[], []])
})

// Ticking a task off read every gem and question again, three and four times a tick, 40 to 130 ms of main each, while
// the row was still leaving (23 Dec). What shows no task is left be by a write to tasks alone, and hears all the rest.
test('a task ticked is not told to what shows no tasks, unless something else was written beside it', () => {
  const gems = ['item', 'no-tasks'] as const
  const tick = toldMore(toldNone, null, true)
  assert.equal(hears(tick, [...gems]), false, 'Gems is left be by a tick')
  assert.equal(hears(tick, ['item']), true, 'goals count their tasks')
  assert.equal(hears(tick), true, 'Tasks hears every write')
  assert.equal(hears(toldMore(tick, [{ kind: 'item', id: 'gem' }], false), [...gems]), true, 'a gem saved in the same moment')
  assert.equal(hears(toldMore(tick, null), [...gems]), true, 'a plain write in the same moment')
})
