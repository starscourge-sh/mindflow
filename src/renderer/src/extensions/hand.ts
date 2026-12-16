import { Mark, mergeAttributes } from "@tiptap/core"
import type { Node as PMNode } from "@tiptap/pm/model"
import { Plugin, PluginKey } from "@tiptap/pm/state"
import { Decoration, DecorationSet } from "@tiptap/pm/view"

/**
 * The lines written wholly in a hand, marked so they can stand a little apart from print above and below them (the
 * owner, 16 Dec: "not sure how little space there is between lines of differeing fonts in these situations: any chance
 * we could have a little bit more differentiation as a default?"). A style sheet cannot tell a line that is all hand
 * from one with a few such words, so the editor says which: a class on the line, never a change to what is saved.
 */
const handLines = (doc: PMNode): DecorationSet => {
  const marks: Decoration[] = []
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return true
    // An @ link or a picture among the words, or a full stop left in print, does not make it a mixed line (the owner,
    // 16 Dec, of a handwritten line with a note linked in it: "ddnt i ask for more breathing room when cursive").
    let hand = false
    let print = false
    node.forEach((child) => {
      if (!child.isText) return
      if (child.marks.some((mark) => mark.type.name === "hand")) hand = true
      else if (/[\p{L}\p{N}]/u.test(child.text ?? "")) print = true
    })
    if (hand && !print) marks.push(Decoration.node(pos, pos + node.nodeSize, { class: "mf-hand-line" }))
    return false
  })
  return DecorationSet.create(doc, marks)
}
const handLinesKey = new PluginKey<DecorationSet>("handLines")

/**
 * Hands: picked words written in another hand within a note, so a line can be in script as a commonplace book's is
 * (owner 29 Nov, "so while writing certain things can be made cursive"). Kept as a mark with the words, so it is
 * saved, copied and undone with them. Each hand has its own size and line height (haligtree-editor.scss), since a
 * script at the body's size reads smaller than print. Print is no hand at all: taking the mark off.
 *
 * - hand: the person's own handwriting from Settings › Appearance › “Handwriting” (--mf-hand, Caveat to start)
 * - script: Dancing Script, joined up
 * - display: Instrument Serif, large, for a line set as a title
 * - one of the bundled hands by name (caveat, kalam, patrick, nanum, aurore), whatever the setting says
 *
 * OpenDyslexic and the reading aids win over any hand: with them on, every hand is drawn in the reading font.
 */
export const HANDS = ["hand", "script", "display", "caveat", "kalam", "patrick", "nanum", "aurore"] as const
export type Hand = (typeof HANDS)[number]

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    hand: {
      /** The picked words in this hand; `null` writes them in print again. */
      setHand: (hand: Hand | null) => ReturnType
    }
  }
}

export const HandMark = Mark.create({
  name: "hand",
  // Inside links and other marks, so a linked word in script keeps both.
  priority: 90,

  addAttributes() {
    return {
      hand: {
        default: "hand",
        parseHTML: (element) => {
          const value = element.getAttribute("data-hand")
          return (HANDS as readonly string[]).includes(value ?? "") ? value : "hand"
        },
        renderHTML: (attrs) => ({ "data-hand": attrs.hand }),
      },
    }
  },

  parseHTML() {
    return [{ tag: "span[data-hand]" }]
  },

  // In Markdown the words are written as they are: a hand is how they look here.
  renderMarkdown(node, { renderChildren }) {
    return renderChildren(node)
  },

  renderHTML({ HTMLAttributes }) {
    return ["span", mergeAttributes({ class: "mf-hand" }, HTMLAttributes), 0]
  },

  addProseMirrorPlugins() {
    return [
      new Plugin<DecorationSet>({
        key: handLinesKey,
        state: { init: (_, state) => handLines(state.doc), apply: (tr, old) => (tr.docChanged ? handLines(tr.doc) : old) },
        props: { decorations: (state) => handLinesKey.getState(state) },
      }),
    ]
  },

  addCommands() {
    return {
      setHand:
        (hand) =>
        ({ commands }) =>
          hand ? commands.setMark(this.name, { hand }) : commands.unsetMark(this.name),
    }
  },
})
