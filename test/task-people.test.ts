import { test } from 'node:test'
import assert from 'node:assert/strict'
import { namesInTask, type Known, type NamedIn } from '../src/main/task-people.ts'

// What a task's name points at (item 294). Who is a person is the Mac's own reader's answer, given here as it answers
// (sources.ts namedIn): the book's own are linked, a full name it does not have is offered.
const book: Known[] = [{ field: 'attribution', name: 'Shaun' }, { field: 'medium', name: 'Dune' }, { field: 'medium', name: 'Tiny Experiments' }]
const read = (text: string, said: Partial<NamedIn> | null, off = new Set<string>()): [string, string, boolean][] =>
  namesInTask(text, said && { people: [], fresh: [], ...said }, book, [], off).map((one) => [text.slice(one.from, one.to), one.name, one.known])

test('the owner\'s "+ Proven Method", "+ Digital Life": two capitals, or a word after "call", are never a name by themselves', () => {
  assert.deepEqual(read('Read Proven Method, then call Digital Life', {}), [])
})

test('a person the Mac finds: linked when the book has them, offered by a full name when not, plain once turned down', () => {
  const line = 'Design meeting with Shaun and Mrs Hudson'
  const said = { people: ['Shaun', 'Mrs Hudson'], fresh: ['Mrs Hudson'] }
  assert.deepEqual(read(line, said), [['Shaun', 'Shaun', true], ['Mrs Hudson', 'Mrs Hudson', false]])
  assert.deepEqual(read(line, said, new Set(['mrs hudson', 'shaun'])), [])
})

test('a source is one the book has, by its whole name: one word only as the book writes it', () => {
  assert.deepEqual(read('reread Dune, then read tiny experiments', {}), [['Dune', 'Dune', true], ['tiny experiments', 'Tiny Experiments', true]])
  assert.deepEqual(read('buy dune tickets', {}), [])
})

test('where the Mac cannot answer there are no names at all', () => {
  assert.deepEqual(read('call Shaun about Dune', null), [])
})
