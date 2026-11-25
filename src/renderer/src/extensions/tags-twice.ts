import { Extension } from "@tiptap/core"
import { Plugin, PluginKey, type EditorState } from "@tiptap/pm/state"
import { Decoration, DecorationSet } from "@tiptap/pm/view"
import { TAG } from "../../../main/tag-words"

/**
 * A note's last line that is only #tags, drawn once: in Properties, not again in the words. Notes kept before 24 Nov
 * have their tags written as a line at the end (and a tag typed into a name still moves there, tags-off-name.ts); the
 * Properties row above reads the same tags, so the page showed each tag twice (the user, 25 Nov: "#painters-leonardo"
 * under the gem's words with the same tag in Properties). Only how it is drawn: the line stays in the note as it was
 * kept, it is counted, saved, exported and searched as before, and it shows again while the caret is in it.
 */
const key = new PluginKey("tagsTwice")
const ONLY = new RegExp(String.raw`^(?:\s*#${TAG})+\s*$`, "u")

function hidden(state: EditorState): DecorationSet {
  const { doc, selection } = state
  // The last line with anything in it, never the first (the name).
  let index = doc.childCount - 1
  while (index > 0 && doc.child(index).type.name === "paragraph" && !doc.child(index).content.size) index--
  if (index < 1) return DecorationSet.empty
  const line = doc.child(index)
  if (line.type.name !== "paragraph" || !ONLY.test(line.textContent)) return DecorationSet.empty
  // Only plain words: a tag in code, or anything that is not words, is the person's own line.
  let plain = true
  line.forEach((child) => void (plain &&= child.isText && !child.marks.some((mark) => mark.type.name === "code")))
  if (!plain) return DecorationSet.empty
  // Counted from the end, so a long note is not walked on each key.
  let to = doc.content.size
  for (let i = doc.childCount - 1; i > index; i--) to -= doc.child(i).nodeSize
  const from = to - line.nodeSize
  // The caret in it (arrowed down to it, or found by search): shown, to be changed.
  if (selection.from <= to && selection.to >= from) return DecorationSet.empty
  return DecorationSet.create(doc, [Decoration.node(from, to, { class: "mf-tags-twice" })])
}

export const TagsTwice = Extension.create<{ on: () => boolean }>({
  name: "tagsTwice",
  addOptions: () => ({ on: () => false }),
  addProseMirrorPlugins() {
    const on = this.options.on
    return [
      new Plugin({
        key,
        props: { decorations: (state) => (on() ? hidden(state) : DecorationSet.empty) },
      }),
    ]
  },
})
