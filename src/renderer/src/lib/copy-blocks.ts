import type { EditorView } from '@tiptap/pm/view'

/**
 * Puts part of a note on the clipboard exactly as ⌘C on it would: ProseMirror's own HTML (a paste back rebuilds the
 * blocks, not their markup re-read) and its plain words. Written straight to the clipboard, not by picking the part
 * and asking the browser to copy: a menu row is pressed with the menu still holding the focus, so the browser copied
 * from the menu and nothing of the note went, though it said "Block copied" (editor-stress, 17 Dec).
 */
export async function copyRange(view: EditorView, from: number, to: number): Promise<boolean> {
  const { dom, text } = view.serializeForClipboard(view.state.doc.slice(from, to))
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([dom.innerHTML], { type: 'text/html' }), 'text/plain': new Blob([text], { type: 'text/plain' }) })])
    return true
  } catch {
    return false
  }
}
