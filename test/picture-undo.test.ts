// Run with: node --test test/picture-undo.test.ts
// An everyday user brings a picture in from their iPhone, cuts it out and paints it straight away, then presses ⌘Z:
// each ⌘Z takes back one change, newest first, and the picture stays (the owner, 17 Dec: "it disappeared the whole image").
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Schema, type Node } from '@tiptap/pm/model'
import { EditorState, type Transaction } from '@tiptap/pm/state'
import { closeHistory, history, undo } from '@tiptap/pm/history'
import { lookStep } from '../src/renderer/src/lib/picture-step.ts'

const schema = new Schema({
  nodes: {
    doc: { content: 'block+' },
    paragraph: { group: 'block', content: 'inline*' },
    image: { group: 'block', atom: true, attrs: { src: { default: '' }, cutoutOn: { default: false }, paintedOn: { default: false } } },
    text: { group: 'inline' },
  },
})
const picture = (state: EditorState): Node | null => {
  let found: Node | null = null
  state.doc.descendants((one) => void (one.type.name === 'image' && (found = one)))
  return found
}
// Each change a moment after the last, as fast as a person goes through a menu: quick enough for history to join them.
let clock = 1_000_000
const at = (tr: Transaction): Transaction => tr.setTime((clock += 100))
const back = (state: EditorState): EditorState => {
  let next = state
  undo(state, (tr) => void (next = state.apply(tr)))
  return next
}

test('two changes to a picture just brought in: ⌘Z takes back the last, then the first, and the picture stays', () => {
  let state = EditorState.create({ doc: schema.node('doc', null, [schema.node('paragraph', null, [schema.text('A line')])]), plugins: [history()] })
  // "From your iPhone…": the picture in, as its own step (lib/iphone.ts closes the history first).
  state = state.apply(at(closeHistory(state.tr).insert(state.doc.content.size, schema.node('image', { src: 'haligtree://assets/phone.jpg' }))))
  const pos = state.doc.content.size - 1
  for (const change of [{ cutoutOn: true }, { paintedOn: true }]) {
    const tr = lookStep(state, pos, change)
    assert.ok(tr, `no step for ${JSON.stringify(change)}`)
    state = state.apply(at(tr))
  }
  assert.deepEqual({ ...picture(state)?.attrs }, { src: 'haligtree://assets/phone.jpg', cutoutOn: true, paintedOn: true })

  state = back(state)
  assert.ok(picture(state), 'one ⌘Z took the whole picture away')
  assert.deepEqual({ cut: picture(state)?.attrs.cutoutOn, painted: picture(state)?.attrs.paintedOn }, { cut: true, painted: false }, 'the first ⌘Z should take back only the paint')

  state = back(state)
  assert.ok(picture(state), 'the second ⌘Z took the whole picture away')
  assert.deepEqual({ cut: picture(state)?.attrs.cutoutOn, painted: picture(state)?.attrs.paintedOn }, { cut: false, painted: false }, 'the second ⌘Z should take back the cut-out')

  state = back(state)
  assert.equal(picture(state), null, 'the third ⌘Z takes the picture back out')
})
