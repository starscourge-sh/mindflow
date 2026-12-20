// Run with: node --test test/told.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { heardOf, toldMore, toldNone } from '../src/preload/told.ts'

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
