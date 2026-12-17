// Run with: node --test test/place-blocks.test.ts
// A block carried by its grip lands whole (lib/place-blocks.ts): editor-stress found a quote let go over a bullet
// list's first item inside the list with an empty bullet above it, and a task let go there turned into a bullet.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Editor, Extension } from '@tiptap/core'
import { StarterKit } from '@tiptap/starter-kit'
import { TaskItem, TaskList } from '@tiptap/extension-list'
import { Fragment } from '@tiptap/pm/model'
import { EditorState } from '@tiptap/pm/state'
import { listAround, placeBlocks } from '../src/renderer/src/lib/place-blocks.ts'

const editor = new Editor({ element: null, extensions: [StarterKit, TaskList, TaskItem, Extension.create({ name: 'margin', addGlobalAttributes: () => [{ types: ['bulletList'], attributes: { margin: { default: null } } }] })], content: { type: 'doc', content: [{ type: 'paragraph' }] } })
const { schema } = editor
const p = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] })
const bullets = { type: 'bulletList', content: [{ type: 'listItem', content: [p('First bullet')] }, { type: 'listItem', content: [p('Second bullet')] }] }
const doc = schema.nodeFromJSON({ type: 'doc', content: [bullets, p('Plain words')] })
/** The note's blocks, each as its kind and its items' words. */
const outline = (node = doc) => { const out: string[] = []; node.forEach((one) => out.push(`${one.type.name}:${one.textBetween(0, one.content.size, '|')}`)); return out }
const place = (at: number, json: object, source = schema.topNodeType.create()) => {
  const tr = EditorState.create({ doc }).tr
  placeBlocks(tr, at, Fragment.from(schema.nodeFromJSON(json)), source)
  tr.doc.check()
  return outline(tr.doc)
}
const firstItem = 1
const betweenItems = 1 + doc.child(0).child(0).nodeSize

test('a quote let go over a bullet list\'s first item stands before the list, with no empty bullet', () => {
  assert.deepEqual(place(firstItem, { type: 'blockquote', content: [p('Quote words')] }), ['blockquote:Quote words', 'bulletList:First bullet|Second bullet', 'paragraph:Plain words'])
})

test('a quote let go between two bullets parts the list there and stands between its halves', () => {
  assert.deepEqual(place(betweenItems, { type: 'blockquote', content: [p('Quote words')] }), ['bulletList:First bullet', 'blockquote:Quote words', 'bulletList:Second bullet', 'paragraph:Plain words'])
})

test('a task let go on a bullet list stays a task, in a list of its own', () => {
  const tasks = schema.nodeFromJSON({ type: 'taskList', content: [{ type: 'taskItem', attrs: { checked: true }, content: [p('Task words')] }] })
  const tr = EditorState.create({ doc }).tr
  placeBlocks(tr, firstItem, Fragment.from(tasks.child(0)), tasks)
  assert.deepEqual(outline(tr.doc), ['taskList:Task words', 'bulletList:First bullet|Second bullet', 'paragraph:Plain words'])
  assert.equal(tr.doc.child(0).child(0).attrs.checked, true, 'its tick kept')
})

test('a plain line let go between two bullets stays a line, the list parted round it', () => {
  assert.deepEqual(place(betweenItems, p('Plain line')), ['bulletList:First bullet', 'paragraph:Plain line', 'bulletList:Second bullet', 'paragraph:Plain words'])
})

test('a bullet carried out of a list with a margin note comes in a list of its own without the note, drawn once', () => {
  // The owner, 17 Dec: a bullet carried into a side by side, and the list's note stood beside both lists.
  const noted = schema.nodeFromJSON({ ...bullets, attrs: { margin: 'dialogue, about 375 BC' } })
  const fresh = listAround(noted, Fragment.from(noted.child(0)))
  assert.equal(fresh.type.name, 'bulletList')
  assert.equal(fresh.attrs.margin, null)
  assert.equal(noted.attrs.margin, 'dialogue, about 375 BC', 'the list it left keeps its note')
})
