import type { Node as PMNode } from "@tiptap/pm/model"
import { TextSelection, type EditorState, type Transaction } from "@tiptap/pm/state"

/** What a line keeps of the block it came from: only the first keeps the block's name and its margin note. */
const OWN = new Set(["blockId", "margin"])

/**
 * ⌫ at the very start of a code block with words in it turns it into plain lines, one per line of code, the caret
 * at the start of the first: as ⌫ at the start of a heading, a quote or a callout turns it into text, and as Notion's
 * does. The next ⌫ joins the first line to the one above, as on any plain line. Before, the code's first line was
 * joined straight into the words above it, a callout's "Callout words to readcode_words(one, two)" (editor-stress
 * break-type, 18 Dec). One change, so one ⌘Z gives the code block back. An empty code block is left to the code
 * block's own ⌫, which already makes it an empty line.
 */
export function codeToLines(state: EditorState, dispatch?: (tr: Transaction) => void): boolean {
  const { selection, schema } = state
  const { $from } = selection
  const code = $from.parent
  const paragraph = schema.nodes.paragraph
  if (!selection.empty || !code.type.spec.code || $from.parentOffset !== 0 || !code.content.size || !paragraph) return false
  if (dispatch) {
    const kept = Object.fromEntries(Object.keys(paragraph.spec.attrs ?? {}).filter((name) => name in code.attrs).map((name) => [name, code.attrs[name]]))
    const shared = Object.fromEntries(Object.entries(kept).filter(([name]) => !OWN.has(name)))
    const lines: PMNode[] = code.textContent.split("\n").map((words, at) => paragraph.create(at ? shared : kept, words ? schema.text(words) : null))
    const start = $from.before()
    const tr = state.tr.replaceWith(start, $from.after(), lines)
    dispatch(tr.setSelection(TextSelection.create(tr.doc, start + 1)).scrollIntoView())
  }
  return true
}
