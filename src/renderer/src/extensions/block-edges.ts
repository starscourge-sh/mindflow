import { Extension } from "@tiptap/core"
import { TextSelection, type EditorState, type Transaction } from "@tiptap/pm/state"

/**
 * ⌫ at the start of the first line inside a toggle joins that line to the toggle's own line, the line above it, as ⌫
 * joins any line to the one above. The toggle keeps an empty line inside when that was its only one. Nothing in the
 * editor took this ⌫ before, so the browser edited the toggle's drawing by itself: words went into the toggle's line
 * with a letter lost, and the note no longer matched what was drawn.
 */
export function joinIntoToggleLine(state: EditorState, dispatch?: (tr: Transaction) => void): boolean {
  const { selection, schema } = state
  const { $from } = selection
  const depth = $from.depth
  if (!selection.empty || $from.parentOffset !== 0 || !$from.parent.isTextblock || depth < 3) return false
  const inside = $from.node(depth - 1)
  const toggle = $from.node(depth - 2)
  const line = toggle.firstChild
  if (inside.type.name !== "detailsContent" || $from.index(depth - 1) !== 0 || !line || line.type.name !== "detailsSummary") return false
  if (!line.type.contentMatch.matchFragment(line.content.append($from.parent.content))?.validEnd) return false
  if (dispatch) {
    const lineEnd = $from.before(depth - 2) + line.nodeSize
    const tr = state.tr
    if (inside.childCount > 1) tr.delete($from.before(), $from.after())
    else tr.replaceWith($from.before(), $from.after(), schema.nodes.paragraph.create())
    tr.insert(lineEnd, $from.parent.content)
    dispatch(tr.setSelection(TextSelection.create(tr.doc, lineEnd)).scrollIntoView())
  }
  return true
}

/**
 * ⌫ at the start of a line, or Delete at its end, that nothing in the editor took is taken here, and does nothing:
 * the edge of a column, a table cell or a toggle's inside, where no line can join another. Left to the browser, it
 * edited the drawn page by itself (a column's or a cell's words pulled into the next), and the note and its drawing
 * no longer matched. Last of all the editor's keys, so every block's own ⌫ and Delete comes first.
 */
const atEdge = (state: EditorState, start: boolean): boolean => {
  const { selection } = state
  const { $from } = selection
  return selection.empty && $from.parent.isTextblock && $from.parentOffset === (start ? 0 : $from.parent.content.size)
}

export const BlockEdges = Extension.create({
  name: "blockEdges",
  priority: 1,

  addKeyboardShortcuts() {
    return {
      Backspace: ({ editor }) => joinIntoToggleLine(editor.state, editor.view.dispatch) || atEdge(editor.state, true),
      Delete: ({ editor }) => atEdge(editor.state, false),
    }
  },
})
