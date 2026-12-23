// Run with: node --test test/property-sorts.test.ts
// Display's "By <property>" sorts: offered only where they can change the order.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { propertySorts } from '../src/renderer/src/lib/property-sorts.ts'

const said = (list: Record<string, unknown>[]): string[] => propertySorts(list.map((one) => ({ fields: JSON.stringify(one) })), () => 0).choices.map((one) => one.label)

test('a property sort is offered only where two notes hold it with different values', () => {
  assert.deepEqual(said([{ author: 'Ada' }, { author: 'Bo' }]), ['By Author'])
  assert.deepEqual(said([{ author: 'Ada' }, {}]), [])
  assert.deepEqual(said([{ author: 'Ada' }, { author: 'Ada' }]), [])
})

test('the board switch is never a property to sort by', () => {
  assert.deepEqual(said([{ 'kanban-plugin': 'board' }, { 'kanban-plugin': 'basic' }]), [])
})

test('nothing the app keeps for itself, no address and no sentence is offered to sort by', () => {
  assert.deepEqual(said([
    { _card: { description: 'Earth from Voyager 1' }, _width: 'wide', url: 'https://a.org', title: 'Dune (novel)', ask: 'Does it still hold?', back: '2026-12-25', call: 'A paper book in bed', 'The call': 'Say nothing. The cake was still a surprise.', Source: 'https://a.org/1', Pages: 12 },
    { _card: { none: 'offline' }, _width: 'narrow', url: 'https://b.org', title: 'Pale Blue Dot', ask: 'Still true?', back: '2027-01-02', call: 'The cake', 'The call': 'Tell them on Friday.', Source: 'https://b.org/2', Pages: 300 }
  ]), ['By Pages'])
})

test('a reader whose notes hold fifteen properties can sort by every one of them, the last too (22 Dec: only twelve were offered)', () => {
  const note = (n: number): Record<string, unknown> => Object.fromEntries(Array.from({ length: 15 }, (_, at) => [`p${String(at + 1).padStart(2, '0')}`, at + n]))
  const offered = said([note(1), note(2)])
  assert.equal(offered.length, 15)
  assert.equal(offered.at(-1), 'By P15')
})
