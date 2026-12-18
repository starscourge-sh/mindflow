import { mergeAttributes } from "@tiptap/core"
import { DetailsContent } from "@tiptap/extension-details"
import type { ViewMutationRecord } from "@tiptap/pm/view"

/**
 * A toggle's inside: shown while the toggle is open, and only then, by one rule (haligtree-editor.scss: `.is-open`
 * on the toggle shows `[data-type="detailsContent"]`), which follows the note's own `open` on every change.
 *
 * The extension's own inside also hid itself with a `hidden` attribute, set as it was drawn and flipped by an event
 * from the toggle each time the toggle opened or shut. A change that drew the inside again but left the toggle as it
 * was (⌘Z after Delete at the end of a toggle's line put its inside back) drew it hidden, and an open toggle showed
 * nothing under it: the words were in the note and could not be seen or clicked. A click meant for them landed outside
 * the note, so the next ⌫ was the sidebar's and put the note in the Bin (editor-stress break-type, 18 Dec).
 *
 * The folded heading's rank lives here too, and nowhere else it could: the toggle's button rewrites the toggle's
 * attributes as `{ open }` alone, and `clearNodes` (which every `setNode` runs) resets the attributes of any textblock
 * round the caret, which the summary is. `detailsContent` is `block+`, so neither touches it.
 */
export const ToggleInside = DetailsContent.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      level: {
        default: null,
        parseHTML: (element) => Number(element.getAttribute("data-level")) || null,
        renderHTML: ({ level }) => (level ? { "data-level": level } : {}),
      },
    }
  },

  addNodeView() {
    return ({ HTMLAttributes }) => {
      const dom = document.createElement("div")
      for (const [key, value] of Object.entries(mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, { "data-type": this.name }))) dom.setAttribute(key, value)
      return {
        dom,
        contentDOM: dom,
        ignoreMutation: (mutation: ViewMutationRecord) => mutation.type !== "selection" && (!dom.contains(mutation.target) || dom === mutation.target),
        update: (node) => node.type === this.type,
      }
    }
  },
})
