// Run with: node --test test/word-count.test.ts
// “Words you wrote” are the ones a person typed or spoke: an everyday writer types a line, pastes a page into the middle
// of it, takes both back with ⌘Z and brings them again, and only the line they typed is counted, once.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { Editor } from '@tiptap/core'
import Document from '@tiptap/extension-document'
import Paragraph from '@tiptap/extension-paragraph'
import Text from '@tiptap/extension-text'
import { UndoRedo } from '@tiptap/extensions'
import { Slice } from '@tiptap/pm/model'
import { TypedWords, markSpoken, takeTyped } from '../src/renderer/src/extensions/typed-words.ts'
import { addWords, makeWordDays, wordsBetween, writtenBetween } from '../src/main/word-count.ts'
import { feltIn } from '../src/main/feeling-words.ts'

const box = (): Editor => {
  const editor = new Editor({ element: null, content: { type: 'doc', content: [{ type: 'paragraph' }] }, extensions: [Document, Paragraph, Text, UndoRedo.configure({ newGroupDelay: 0 }), TypedWords] })
  // With no window to draw in, the plugins are put in by hand, as drawing it would.
  editor.view.updateState(editor.state.reconfigure({ plugins: editor.extensionManager.plugins }))
  return editor
}
/** Letters typed one at a time at the caret, as ProseMirror hands them on: every plugin told of the key, then the letter put in. */
const type = (editor: Editor, words: string): void => {
  for (const letter of words) {
    const { state } = editor
    const { from, to } = state.selection
    for (const plugin of state.plugins) (plugin.props.handleTextInput as ((...args: unknown[]) => unknown) | undefined)?.call(plugin, { state }, from, to, letter, () => state.tr)
    editor.view.dispatch(state.tr.insertText(letter))
  }
}
/** Words that land some other way: a paste, a drop, a menu's insert. The key pressed before them is over by then. */
const put = async (editor: Editor, words: string): Promise<void> => {
  await Promise.resolve()
  editor.view.dispatch(editor.state.tr.replaceSelection(Slice.fromJSON(editor.schema, { content: [{ type: 'text', text: words }] })))
}

test('typed words count and pasted ones do not, once each, through an undo and a redo', async () => {
  const editor = box()
  type(editor, 'I think ')
  await put(editor, 'forty pasted words copied out of another app ')
  type(editor, 'so ')
  assert.equal(takeTyped(editor), 'I think so')
  await Promise.resolve()
  for (let n = 0; n < 12; n++) editor.commands.undo()
  for (let n = 0; n < 12; n++) editor.commands.redo()
  assert.match(editor.getText(), /pasted/)
  assert.equal(takeTyped(editor, true), '')
})

test('a word half typed at a pause waits, one typed and taken out was never written, and spoken words are yours', async () => {
  const editor = box()
  type(editor, 'The sea is qui')
  assert.equal(takeTyped(editor), 'The sea is')
  type(editor, 'et ')
  await Promise.resolve()
  editor.view.dispatch(editor.state.tr.delete(5, 9))
  assert.equal(takeTyped(editor), 'quiet')
  // “/table” picked from the menu: the app takes the word back out.
  type(editor, '/table')
  assert.equal(takeTyped(editor), '')
  await Promise.resolve()
  editor.view.dispatch(editor.state.tr.delete(editor.state.selection.from - 6, editor.state.selection.from))
  const from = editor.state.selection.from
  await put(editor, 'said out loud')
  markSpoken(editor, from, editor.state.selection.from)
  assert.equal(takeTyped(editor, true), 'said out loud')
})

test('Stats, the digest and Today add up one record, which knows which words and where', () => {
  const db = new DatabaseSync(':memory:')
  const noon = (day: number): Date => new Date(2026, 11, day, 12)
  db.exec(`create table captures (id text primary key, title text, body text, private integer not null default 0, status text not null default 'open', archived_at text);
    create table day_pages (day text primary key, body text);
    insert into captures (id, title, status) values ('sea', 'The sea', 'open'), ('gone', 'Gone', 'discarded')`)
  // A book from before the words themselves were kept.
  db.exec('create table word_days (day text not null, id text not null, kind text not null, words integer not null default 0, primary key (day, id))')
  makeWordDays(db)
  makeWordDays(db)
  addWords(db, { at: noon(22), id: 'sea', kind: 'capture', typed: 'The sea is quiet', seconds: 20 })
  addWords(db, { at: noon(22), id: 'sea', kind: 'capture', typed: 'and quiet again' })
  addWords(db, { at: noon(22), id: 'gone', kind: 'capture', typed: 'let go' })
  addWords(db, { at: noon(22), id: '2026-12-22', kind: 'day', typed: 'Ὁ βίος βραχύς' })
  addWords(db, { at: noon(21), id: 'sea', kind: 'capture', typed: 'yesterday' })
  assert.equal(wordsBetween(db, '2026-12-22', '2026-12-22'), 12)
  assert.equal(wordsBetween(db, '2026-12-21', '2026-12-22'), 13)
  assert.deepEqual(writtenBetween(db, '2026-12-22', '2026-12-22').map((one) => [one.id, one.words, one.typed]),
    [['sea', 7, 'The sea is quiet and quiet again'], ['2026-12-22', 3, 'Ὁ βίος βραχύς']])
})

test('a feeling word taken back by the words before it is not one you felt', () => {
  assert.deepEqual(feltIn('I was not happy. She wasn’t very calm, but proud! Never been so tired\nglad, glad').map((one) => one.word), ['proud', 'glad'])
})
