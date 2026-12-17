import { NodeSelection, type EditorState, type Transaction } from "@tiptap/pm/state"
import { closeHistory } from "@tiptap/pm/history"

/**
 * One change to how the picture at `at` looks, as its own step of ⌘Z (components/image/picture-looks.ts `setLook`).
 *
 * Only its attributes are set: a change of markup on a picture takes it out and puts a new one in, and a step like that
 * joined to the step that brought it in (two changes in quick succession, next to each other) was undone with it, so
 * ⌘Z after a cut-out took the whole picture away (the owner, 17 Dec). The step is closed, so it is never joined to
 * another. Null when nothing would change, or there is no picture at `at`.
 */
export function lookStep(state: EditorState, at: number, attrs: Record<string, unknown>): Transaction | null {
  const node = state.doc.nodeAt(at)
  if (node?.type.name !== "image") return null
  const tr = closeHistory(state.tr)
  for (const [name, value] of Object.entries(attrs)) if (node.attrs[name] !== value) tr.setNodeAttribute(at, name, value)
  return tr.docChanged ? tr.setSelection(NodeSelection.create(tr.doc, at)) : null
}
