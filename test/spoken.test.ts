// Run with: node --test test/spoken.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spoken, spokenGap } from '../src/renderer/src/lib/spoken.ts'

test('spoken punctuation becomes marks, with capitals after each sentence', () => {
  assert.equal(spoken('hello there full stop how are you question mark'), 'Hello there. How are you?')
  assert.equal(spoken('apples comma pears new line plums'), 'Apples, pears\nPlums')
  assert.equal(spoken('one new paragraph two'), 'One\n\nTwo')
})

test('a mark Apple wrote as well as the spoken one is written once', () => {
  assert.equal(spoken('It works full stop.'), 'It works.')
  assert.equal(spoken('Yes, comma, really'), 'Yes, really')
})

test('words joined to what was there: a space after a word, a capital only at a new sentence', () => {
  assert.equal(spoken('And then some', 'I wrote'), ' and then some')
  assert.equal(spoken('then', 'Done. '), 'Then')
  assert.equal(spoken('then', 'Done.'), ' Then')
  assert.equal(spoken('I think so', 'and'), ' I think so')
  assert.equal(spoken('', 'x'), '')
})

test('words spoken in front of a word stand apart from it, and before a mark or a space they do not', () => {
  assert.equal(spokenGap('nobody missed a beat', 'One page a week'), ' ')
  assert.equal(spokenGap('nobody missed a beat', '“Quoted”'), ' ')
  assert.equal(spokenGap('nobody missed a beat', ', and then'), '')
  assert.equal(spokenGap('nobody missed a beat', ' and then'), '')
  assert.equal(spokenGap('nobody missed a beat', ''), '')
  assert.equal(spokenGap('', 'One page'), '')
})

test('a sentence said in French or Russian starts with its capital, and one going on does not (22 Dec)', () => {
  assert.equal(spoken('école fermée. à demain'), 'École fermée. À demain')
  assert.equal(spoken('привет', 'Дом. '), 'Привет')
  assert.equal(spoken('Élan', 'un'), ' élan')
})
