import type { EditorView } from "@tiptap/pm/view"

/** A note's blocks in order, drawn or not: read from the editor's own list, since a long note takes far blocks off the page. */
export const blocksOf = (view: EditorView): Element[] => {
  const docView = (view as unknown as { docView?: { children: { dom: Node }[] } }).docView
  return docView ? docView.children.map((one) => one.dom).filter((dom): dom is Element => dom instanceof Element) : [...view.dom.children]
}
