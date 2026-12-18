// Run with: node --test test/code-to-lines.test.ts
// A power user on keys puts the caret at the start of a code block under a callout and presses ⌫ twice. The code
// must never be mashed into the callout's words ("Callout words to readcode_words(one, two)", editor-stress
// break-type, 18 Dec): the first ⌫ turns the code into plain lines, the second moves the line up as any line, and
// ⌘Z gives back exactly what was there.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Schema, type Node } from '@tiptap/pm/model'
import { EditorState, TextSelection, type Transaction } from '@tiptap/pm/state'
import { joinBackward } from '@tiptap/pm/commands'
import { history, undo } from '@tiptap/pm/history'
import { codeToLines } from '../src/renderer/src/lib/code-to-lines.ts'

const schema = new Schema({
  nodes: {
    doc: { content: 'block+' },
    text: { group: 'inline' },
    paragraph: { group: 'block', content: 'inline*', attrs: { margin: { default: null }, backgroundColor: { default: null }, blockId: { default: null } } },
    callout: { group: 'block', content: 'block+', defining: true },
    codeBlock: { group: 'block', content: 'text*', marks: '', code: true, defining: true, attrs: { language: { default: null }, margin: { default: null }, backgroundColor: { default: null } } },
  },
})
const line = (words: string, attrs: Record<string, unknown> | null = null): Node => schema.node('paragraph', attrs, words ? [schema.text(words)] : [])
const note = schema.node('doc', null, [
  schema.node('callout', null, [line('Callout words to read.')]),
  schema.node('codeBlock', { language: 'js', margin: 'Why this call', backgroundColor: 'yellow' }, [schema.text('code_words(one, two)\n\nreturn one')]),
  line('Plain words'),
])
let codeAt = 0
note.forEach((one, at) => void (one.type.name === 'codeBlock' && (codeAt = at)))

/** ⌫ as the editor takes it here: the code block's own first, then the note's join. */
const backspace = (state: EditorState): EditorState => {
  let next = state
  const dispatch = (tr: Transaction): void => void (next = state.apply(tr))
  if (!codeToLines(state, dispatch)) joinBackward(state, dispatch)
  return next
}
const lines = (state: EditorState): string[] => {
  const out: string[] = []
  state.doc.descendants((one) => (one.isTextblock ? (out.push(`${one.type.name}:${one.textContent}`), false) : true))
  return out
}

test('⌫ at the start of code makes plain lines, the words above untouched; the next ⌫ moves the first line up whole', () => {
  const start = EditorState.create({ doc: note, plugins: [history()], selection: TextSelection.create(note, codeAt + 1) })
  const once = backspace(start)
  assert.deepEqual(lines(once), ['paragraph:Callout words to read.', 'paragraph:code_words(one, two)', 'paragraph:', 'paragraph:return one', 'paragraph:Plain words'])
  // What the block had goes with its words: its margin note on the first line only, its colour on every line.
  const made: Node[] = []
  once.doc.forEach((one) => void made.push(one))
  assert.equal(made[1].attrs.margin, 'Why this call')
  assert.equal(made[3].attrs.margin, null)
  assert.equal(made[3].attrs.backgroundColor, 'yellow')
  const twice = backspace(once)
  assert.ok(lines(twice).includes('paragraph:Callout words to read.'), JSON.stringify(lines(twice)))
  assert.ok(lines(twice).includes('paragraph:code_words(one, two)'), JSON.stringify(lines(twice)))
})

test('one ⌘Z after the first ⌫ gives the code block back exactly', () => {
  const start = EditorState.create({ doc: note, plugins: [history()], selection: TextSelection.create(note, codeAt + 1) })
  let back = backspace(start)
  undo(back, (tr) => void (back = back.apply(tr)))
  assert.ok(back.doc.eq(note), JSON.stringify(lines(back)))
})
