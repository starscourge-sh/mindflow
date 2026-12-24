import type { Editor } from '@tiptap/react'

/**
 * The Undo of a change made in one editor's words. The step it takes back lives in that editor and goes as the editor
 * does: once another note is open there is nothing left to undo it in. So the notice offering it goes with the note,
 * and ⌘Z no longer holds it: “Paragraph deleted · Undo” stood over the next, new note, where it did nothing and took
 * a ⌘Z meant for the words there (24 Dec). A change that is also kept in the book (a task made, a file binned) has an
 * Undo of its own that outlives the note: never this one.
 */
export function undoIn(editor: Editor, undo: () => void = () => void editor.chain().focus().undo().run()): () => void {
  editor.on('destroy', () => window.dispatchEvent(new CustomEvent('haligtree:undo-gone', { detail: undo })))
  return undo
}
