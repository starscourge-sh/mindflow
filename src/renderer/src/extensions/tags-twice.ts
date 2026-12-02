import { Extension } from "@tiptap/core"
import { Plugin, PluginKey, type EditorState, type Transaction } from "@tiptap/pm/state"
import { ReplaceStep } from "@tiptap/pm/transform"
import type { Node as ProseMirrorNode } from "@tiptap/pm/model"
import { Decoration, DecorationSet } from "@tiptap/pm/view"
import { TAG } from "../../../main/tag-words"

/**
 * A note's last line that is only #tags, drawn once: in Properties, not again in the words. Notes kept before 24 Nov
 * have their tags written as a line at the end (and a tag typed into a name still moves there, tags-off-name.ts); the
 * Properties row above reads the same tags, so the page showed each tag twice (the user, 25 Nov: "#painters-leonardo"
 * under the gem's words with the same tag in Properties). Only how it is drawn: the line stays in the note as it was
 * kept, it is counted, saved, exported and searched as before.
 *
 * Only a line the note already had when it opened, and only until it is touched. A "#bit" typed at the end in this
 * sitting is the person's words as they write them, and hiding it each time the caret left read as lost words, with
 * the page jumping a line (the owner, 28 Nov: "why does the tag disappear depending on what line im on"). Once the
 * caret has been in the line it stays shown for the rest of the sitting, so nothing ever vanishes in front of you.
 */
const key = new PluginKey<Seen>("tagsTwice")
const ONLY = new RegExp(String.raw`^(?:\s*#${TAG})+\s*$`, "u")

interface Seen {
  /** The tag line's words as the note opened, or null when it opened with none. */
  opened: string | null
  /** The caret has been in it, or it was changed: shown from now on. */
  touched: boolean
}

/** The last line with anything in it, when it is only plain #tags: where it sits and its words. */
function tagLine(doc: ProseMirrorNode): { from: number; to: number; text: string } | null {
  // The last line with anything in it, never the first (the name).
  let index = doc.childCount - 1
  while (index > 0 && doc.child(index).type.name === "paragraph" && !doc.child(index).content.size) index--
  if (index < 1) return null
  const line = doc.child(index)
  if (line.type.name !== "paragraph" || !ONLY.test(line.textContent)) return null
  // Only plain words: a tag in code, or anything that is not words, is the person's own line.
  let plain = true
  line.forEach((child) => void (plain &&= child.isText && !child.marks.some((mark) => mark.type.name === "code")))
  if (!plain) return null
  // Counted from the end, so a long note is not walked on each key.
  let to = doc.content.size
  for (let i = doc.childCount - 1; i > index; i--) to -= doc.child(i).nodeSize
  return { from: to - line.nodeSize, to, text: line.textContent }
}

const opening = (doc: ProseMirrorNode): Seen => ({ opened: tagLine(doc)?.text ?? null, touched: false })

/** The note's words laid in whole (a note given as Markdown is laid in by one replace after the editor is made). */
function laidIn(tr: Transaction, before: ProseMirrorNode): boolean {
  const step = tr.steps[0]
  return tr.steps.length === 1 && step instanceof ReplaceStep && step.from === 0 && step.to === before.content.size
}

function hidden(state: EditorState): DecorationSet {
  const seen = key.getState(state)
  if (!seen || seen.touched || seen.opened === null) return DecorationSet.empty
  const line = tagLine(state.doc)
  if (!line || line.text !== seen.opened) return DecorationSet.empty
  return DecorationSet.create(state.doc, [Decoration.node(line.from, line.to, { class: "mf-tags-twice" })])
}

export const TagsTwice = Extension.create<{ on: () => boolean }>({
  name: "tagsTwice",
  addOptions: () => ({ on: () => false }),
  addProseMirrorPlugins() {
    const on = this.options.on
    return [
      new Plugin<Seen>({
        key,
        state: {
          init: (_, state) => opening(state.doc),
          apply(tr, seen, before, after) {
            if (tr.docChanged && laidIn(tr, before.doc)) return opening(after.doc)
            if (seen.touched || seen.opened === null) return seen
            const line = tagLine(after.doc)
            // Changed, or gone: never hidden again this sitting.
            if (!line || line.text !== seen.opened) return { ...seen, touched: true }
            // The caret in it (arrowed down to it, or found by search): shown, and kept shown.
            const { from, to } = after.selection
            if (from <= line.to && to >= line.from) return { ...seen, touched: true }
            return seen
          },
        },
        props: { decorations: (state) => (on() ? hidden(state) : DecorationSet.empty) },
      }),
    ]
  },
})
