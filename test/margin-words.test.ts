// Run with: node --test test/margin-words.test.ts
// A reader writes a note beside a word of a long line, then keeps editing the page: deletes the word, splits and turns
// the line into other kinds, pastes a copy, makes it code, deletes the line. The note stays with its words, moves to
// the next word when its own goes, and is never lost or doubled; a line deleted whole takes its note with it. Notes
// kept on blocks before 18 Dec come in on their block's first word. (The owner, 18 Dec: "what if i then start editing
// the lines and maybe even converting to other markups, what happens to the link".)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Schema, Slice, Fragment, type Node as PMNode } from '@tiptap/pm/model'
import { EditorState, type Transaction } from '@tiptap/pm/state'
import { WORD_MARK, notesIn, tiedKept, tiedOnOpen } from '../src/renderer/src/lib/margin-words.ts'

const schema = new Schema({
  nodes: {
    doc: { content: 'block+' },
    text: { group: 'inline' },
    paragraph: { group: 'block', content: 'inline*', attrs: { margin: { default: null } } },
    heading: { group: 'block', content: 'inline*', attrs: { margin: { default: null } } },
    blockquote: { group: 'block', content: 'block+', attrs: { margin: { default: null } } },
    codeBlock: { group: 'block', content: 'text*', marks: '', code: true, attrs: { margin: { default: null } } },
  },
  marks: {
    [WORD_MARK]: { attrs: { id: { default: null }, margin: { default: '' } }, inclusive: false, excludes: '' },
  },
})
const note = (id: string, margin: string) => schema.marks[WORD_MARK].create({ id, margin })
const p = (...kids: PMNode[]) => schema.nodes.paragraph.create(null, kids)
const t = (text: string, id?: string) => schema.text(text, id ? [note(id, 'from Seneca')] : [])

/** One edit as the editor makes it: the change, then the notes kept after it, as the plugin appends. */
const edit = (state: EditorState, change: (tr: Transaction) => void): EditorState => {
  const tr = state.tr
  change(tr)
  const after = state.apply(tr)
  const kept = tiedKept([tr], state, after)
  return kept ? after.apply(kept) : after
}
const where = (state: EditorState) => [...notesIn(state.doc).values()].map((runs) => runs.map((one) => state.doc.textBetween(one.from, one.to)).join('|'))
const at = (state: EditorState, words: string): number => {
  let found = -1
  state.doc.descendants((node, pos) => void (found < 0 && node.isText && node.text!.includes(words) && (found = pos + node.text!.indexOf(words))))
  return found
}

test('a note tied to a word goes where its words go, and to the next word when its own is deleted', () => {
  let state = EditorState.create({ doc: schema.nodes.doc.create(null, [p(t('We should follow the bees, ')), p(t('gather', 'n1'), t(' from every flower'))]) })
  assert.deepEqual(where(state), ['gather'])
  // Typed in front of it and joined to the line above: still on "gather".
  state = edit(state, (tr) => tr.insertText('and ', at(state, 'gather')))
  state = edit(state, (tr) => tr.join(at(state, 'and ') - 1))
  assert.deepEqual(where(state), ['gather'])
  // Its word deleted: on to the next word of that line.
  state = edit(state, (tr) => tr.delete(at(state, 'gather'), at(state, 'gather') + 'gather'.length))
  assert.deepEqual(where(state), ['from'])
  // ↵ before it: the half holding its word keeps it, the other half has none.
  state = edit(state, (tr) => tr.split(at(state, 'and ')))
  assert.deepEqual(where(state), ['from'])
  assert.equal(state.doc.childCount, 2)
  // Turned into a heading, then put in a quote: still on its word.
  state = edit(state, (tr) => tr.setBlockType(at(state, 'from'), at(state, 'from'), schema.nodes.heading))
  const $line = state.doc.resolve(at(state, 'from'))
  state = edit(state, (tr) => tr.wrap(state.doc.resolve($line.before()).blockRange(state.doc.resolve($line.after()))!, [{ type: schema.nodes.blockquote }]))
  assert.deepEqual(where(state), ['from'])
  // Copied and pasted: the copy has a note of its own, the first keeps its id.
  const id = [...notesIn(state.doc).keys()][0]
  const copy = state.doc.slice(at(state, 'from'), at(state, 'from') + 4)
  state = edit(state, (tr) => tr.replace(state.doc.content.size, state.doc.content.size, new Slice(Fragment.from(p(...copy.content.content)), 0, 0)))
  assert.equal(notesIn(state.doc).size, 2)
  assert.ok(notesIn(state.doc).has(id))
  // The quote's line deleted whole: its note goes with it, never handed to another line.
  const quote = state.doc.resolve(at(state, 'every')).before(1)
  const before = notesIn(state.doc).size
  state = edit(state, (tr) => tr.delete(quote, quote + state.doc.nodeAt(quote)!.nodeSize))
  assert.equal(notesIn(state.doc).size, before - 1)
})

test('a note on a word that is made code goes to the code block itself', () => {
  let state = EditorState.create({ doc: schema.nodes.doc.create(null, [p(t('npm', 'n2'), t(' run dev'))]) })
  state = edit(state, (tr) => tr.setBlockType(1, 1, schema.nodes.codeBlock))
  assert.equal(notesIn(state.doc).size, 0)
  assert.equal(state.doc.firstChild!.attrs.margin, 'from Seneca')
})

test('a note kept on a block before comes in on the first word of its first line, its words the same', () => {
  const read = { type: 'doc', content: [
    { type: 'paragraph', attrs: { margin: 'letter, about 65 AD' }, content: [{ type: 'text', text: '  We should follow' }] },
    { type: 'bulletList', content: [{ type: 'listItem', attrs: { margin: 'notebook, 1508' }, content: [{ type: 'paragraph', content: [{ type: 'text', text: 'And this', marks: [{ type: 'bold' }] }] }] }] },
    { type: 'paragraph', attrs: { margin: 'a line with no words' }, content: [] },
  ] }
  const open = tiedOnOpen(read)
  const first = open.content![0]
  assert.equal(first.attrs!.margin, null)
  assert.deepEqual(first.content!.map((one) => [one.text, one.marks?.find((m) => m.type === WORD_MARK)?.attrs?.margin ?? null]), [['  ', null], ['We', 'letter, about 65 AD'], [' should follow', null]])
  const item = open.content![1].content![0]
  assert.equal(item.attrs!.margin, null)
  assert.deepEqual(item.content![0].content!.map((one) => [one.text, one.marks!.map((m) => m.type)]), [['And', ['bold', WORD_MARK]], [' this', ['bold']]])
  // No word to tie to: kept on its block.
  assert.equal(open.content![2].attrs!.margin, 'a line with no words')
})
