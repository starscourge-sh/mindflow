import { test } from 'node:test'
import assert from 'node:assert/strict'
import { namesInTask, type Known } from '../src/main/task-people.ts'

// What a task's name points at as it is typed (item 294): known people linked, unknown ones offered only on a clear cue.
const book: Known[] = [{ field: 'attribution', name: 'Shaun' }, { field: 'medium', name: 'Dune' }]
const read = (text: string, off = new Set<string>()): [string, string, boolean][] =>
  namesInTask(text, book, [], off).map((one) => [text.slice(one.from, one.to), one.name, one.known])

test('the owner\'s sentence: Shaun known and linked, Rory offered, Friday never a name', () => {
  assert.deepEqual(read('catalog design meeting with shaun and rory on friday'), [['shaun', 'Shaun', true], ['rory', 'Rory', false]])
})

test('a name turned down is never offered again', () => {
  assert.deepEqual(read('catalog design meeting with shaun and rory on friday', new Set(['rory'])), [['shaun', 'Shaun', true]])
})

test('“Not a name” on a known one\'s pink tint: the word is plain again, in this task and the next', () => {
  assert.deepEqual(read('reread Dune chapter 3', new Set(['dune'])), [])
  assert.deepEqual(read('call shaun about Dune', new Set(['shaun'])), [['Dune', 'Dune', true]])
})

test('a capital alone with no cue is no name: an app, a book of scripture', () => {
  assert.deepEqual(read('update Figma file'), [])
  assert.deepEqual(read('read the Bible tonight'), [])
})

test('"Ask Mum": the cue is there, but mum is never a person to add', () => {
  assert.deepEqual(read('Ask Mum about Sunday'), [])
})

test('a full name mid-line is offered with no cue; a known source is matched only as written', () => {
  assert.deepEqual(read('lunch plans for Rory Smith'), [['Rory Smith', 'Rory Smith', false]])
  assert.deepEqual(read('reread Dune chapter 3'), [['Dune', 'Dune', true]])
  assert.deepEqual(read('buy dune tickets'), [])
})

test('only a cue beside a name offers it: never a word that opens a sentence, never an everyday word', () => {
  // "ask. No", "call. So": the cue ends one sentence, the next word opens another.
  assert.deepEqual(read('fix the hooks they call. So the fix is to ask. No reply yet'), [])
  // Cued, but an everyday word, not a name.
  assert.deepEqual(read('check with any team that uses the pipeline'), [])
  assert.deepEqual(read('sync with Rory. So far fine'), [['Rory', 'Rory', false]])
})
