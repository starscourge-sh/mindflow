import { Selection } from '@tiptap/pm/state'
import type { EditorView } from '@tiptap/pm/view'

/**
 * A press under the last line, on the note's own box or on the bare room under it in its scroller, puts the caret at
 * the note's end, as Notes and Obsidian do. The browser has no line there: it took the nearest place on the last line
 * (a short note), the first drawn block (a long note, whose blocks far from the screen are not drawn: 72 blocks up
 * from the end of a 7,017-block note, off the screen), or nothing at all (the room below: the keys left the note). The
 * last block is found by its place in the note, never as the box's last child (the offers' slot, with no height).
 * Every editor asks it (haligtree-editor.tsx), and a sticky for the room of its own card (sticky-note.tsx).
 */
export function pressUnderLastLine(view: EditorView, event: MouseEvent): boolean {
  if (event.button !== 0 || event.shiftKey || event.metaKey || event.ctrlKey || event.altKey || !view.editable) return false
  const { doc } = view.state
  const last = doc.lastChild ? view.nodeDOM(doc.content.size - doc.lastChild.nodeSize) : null
  if (!(last instanceof HTMLElement) || !last.getClientRects().length || event.clientY < last.getBoundingClientRect().bottom) return false
  event.preventDefault()
  // A line to write on: the last block is the title, or holds words, so a new empty line is made under it and the caret
  // put there (the owner, 27 Nov: a press on what looks like page under a short note found no note there).
  const tail = doc.lastChild
  const blank = !!tail && tail.type.name === 'paragraph' && tail.content.size === 0
  // Just under the last line, the caret goes to its end as before (Notes, Obsidian); well below it, or under the title
  // alone, a new line is begun there.
  const gap = event.clientY - last.getBoundingClientRect().bottom
  const lineHeight = parseFloat(getComputedStyle(last).lineHeight) || 24
  if (!blank && tail?.isTextblock && (tail.type.name === 'heading' || gap > lineHeight * 1.5)) {
    const tr = view.state.tr.insert(doc.content.size, view.state.schema.nodes.paragraph.create())
    view.dispatch(tr.setSelection(Selection.atEnd(tr.doc)))
  } else view.dispatch(view.state.tr.setSelection(Selection.atEnd(doc)))
  view.focus()
  return true
}
