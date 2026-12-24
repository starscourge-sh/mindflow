import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Schema } from '@tiptap/pm/model'
import { blockWords, placeIn, wordsBetween } from '../src/renderer/src/lib/words-between.ts'

// A reader keeps a line of their notes that names a person, a note and a formula: as a quote, a task, a card.
const schema = new Schema({
  nodes: {
    doc: { content: 'paragraph+' }, paragraph: { content: 'inline*' }, text: { group: 'inline' },
    noteLink: { group: 'inline', inline: true, atom: true, attrs: { label: { default: '' }, text: { default: null } } },
    inlineMath: { group: 'inline', inline: true, atom: true, attrs: { latex: { default: '' } } }
  }
})
const p = (...parts: (string | [string, Record<string, unknown>])[]) =>
  schema.node('paragraph', null, parts.map((one) => (typeof one === 'string' ? schema.text(one) : schema.node(one[0], one[1]))))
const mary: [string, Record<string, unknown>] = ['noteLink', { label: 'Mary Shelley' }]
const line = p('In 1818 ', mary, ' gives him Milton, ', ['noteLink', { label: 'Paradise Lost', text: 'the poem' }], ' to read.')
const doc = schema.node('doc', null, [line, p('Energy is ', ['inlineMath', { latex: 'E = mc^2' }])])

test('words kept out of a note keep the names and the formula in them, as they read on the page', () => {
  assert.equal(blockWords(line), 'In 1818 Mary Shelley gives him Milton, the poem to read.')
  assert.match(wordsBetween(doc, 0, doc.content.size), /^In 1818 Mary Shelley .* read\.\nEnergy is E = mc/)
  // Picked from the name on: the name comes too.
  assert.equal(wordsBetween(doc, 9, 27), 'Mary Shelley gives him Milton')
})

test('the same words are found again in their line, the name before them one place there', () => {
  const at = placeIn(line, 'Milton')!
  assert.equal(line.textBetween(at.from, at.to), 'Milton')
  const named = placeIn(line, 'Mary Shelley gives')!
  assert.equal(line.nodeAt(named.from)?.type.name, 'noteLink')
  assert.equal(wordsBetween(line, named.from, named.to), 'Mary Shelley gives')
  assert.equal(placeIn(line, 'Byron'), null)
})
