import { Extension } from "@tiptap/core"
import { Plugin, PluginKey, TextSelection } from "@tiptap/pm/state"
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view"
import type { Node as ProseMirrorNode } from "@tiptap/pm/model"

/**
 * Where your own words go on a page that opens with a line that is not yours to write under (a gem's quote): one
 * quiet line under it, "What you make of it, in your own words", shown whether or not the caret is there, until
 * anything is written. A page with only its quote shows it as a line drawn after it (no empty line saved into the
 * note); a click on it, or anywhere in the empty room under the page, starts a fresh line there with the caret in it.
 * There was a line in the editor ("Write, or type / for commands…"), a second one under the page and two more places
 * that looked like places to write (25 Nov, the owner: "people expecting a canvas"): now there is this one.
 */
type BodyHintOptions = {
  /** The line's words, or null on a page that has none (every page but a gem's). */
  hint: () => string | null
}

const KEY = new PluginKey<DecorationSet>("bodyHint")

/** Nothing written under the first line yet: only empty paragraphs after it, if any. */
const bare = (doc: ProseMirrorNode): boolean => {
  if (!doc.firstChild?.isTextblock || !doc.firstChild.textContent.trim()) return false
  for (let at = 1; at < doc.childCount; at++) {
    const one = doc.child(at)
    if (one.type.name !== "paragraph" || one.content.size) return false
  }
  return true
}

/** The second line's place when it is the empty one under the first line: the hint's own line. */
export const hintLineAt = (doc: ProseMirrorNode, pos: number): boolean => doc.childCount > 1 && pos === doc.firstChild?.nodeSize && bare(doc)

function drawn(doc: ProseMirrorNode, anchor: number, hint: string | null): DecorationSet {
  if (!hint || !bare(doc)) return DecorationSet.empty
  if (doc.childCount === 1) {
    const line = (): HTMLElement => {
      const p = document.createElement("p")
      p.className = "mf-body-hint is-empty"
      p.dataset.bodyHint = ""
      p.dataset.placeholder = hint
      p.contentEditable = "false"
      p.append(document.createElement("br"))
      p.firstElementChild!.className = "ProseMirror-trailingBreak"
      return p
    }
    return DecorationSet.create(doc, [Decoration.widget(doc.content.size, line, { side: 1, key: `body-hint:${hint}`, ignoreSelection: true })])
  }
  const from = doc.firstChild!.nodeSize
  const second = doc.child(1)
  // With the caret in it, the editor's own placeholder says the same words (haligtree-editor.tsx): never both.
  if (anchor >= from && anchor <= from + second.nodeSize) return DecorationSet.empty
  return DecorationSet.create(doc, [Decoration.node(from, from + second.nodeSize, { class: "is-empty", "data-placeholder": hint, "data-body-hint": "" })])
}

/**
 * A press under the words of a page whose body is not started (its quote alone): a fresh line under the quote with the
 * caret in it, never the end of the quote. False when there is nothing to start (the caller then puts the caret at the
 * note's end as on any page).
 */
export function startBody(view: EditorView, event: MouseEvent): boolean {
  if (event.button !== 0 || event.shiftKey || event.metaKey || event.ctrlKey || event.altKey || !view.editable) return false
  const { doc } = view.state
  const hint = KEY.getState(view.state)
  if (!hint || hint === DecorationSet.empty || doc.childCount !== 1) return false
  event.preventDefault()
  const tr = view.state.tr.insert(doc.content.size, view.state.schema.nodes.paragraph.create())
  view.dispatch(tr.setSelection(TextSelection.create(tr.doc, tr.doc.content.size - 1)).scrollIntoView())
  view.focus()
  return true
}

export const BodyHint = Extension.create<BodyHintOptions>({
  name: "bodyHint",

  addOptions() {
    return { hint: () => null }
  },

  addProseMirrorPlugins() {
    const { hint } = this.options
    return [
      new Plugin<DecorationSet>({
        key: KEY,
        state: {
          init: (_, state) => drawn(state.doc, state.selection.anchor, hint()),
          // Read again only when the words or the caret's line change: typing on a long page costs one look at its
          // first line and stops at the first written line after it.
          apply: (tr, was, before, state) => (tr.docChanged || !before.selection.eq(state.selection) ? drawn(state.doc, state.selection.anchor, hint()) : was),
        },
        props: {
          decorations: (state) => KEY.getState(state),
          // The page under the quote is room to write in, tall enough to read as a canvas: what is not your words (why
          // you kept it, your thoughts, what links here) waits below it, and a press anywhere in it starts your words.
          attributes: (): Record<string, string> => (hint() ? { class: "mf-canvas" } : {}),
          handleDOMEvents: {
            mousedown: (view, event) => !!(event.target as HTMLElement | null)?.closest?.("[data-body-hint]") && view.state.doc.childCount === 1 && startBody(view, event),
          },
        },
      }),
    ]
  },
})
