import type { Editor } from "@tiptap/core"

import { chime } from "@/lib/sound"
import { toast } from "@/components/haligtree/ui"
import { startCaption } from "@/extensions/caption"
import "@/components/haligtree/page-looks.css"

/**
 * Two ways one picture in a note can sit, each from the picture's right-click menu (block-menu.tsx), from the owner's
 * commonplace-book pages (29 Nov):
 *  - “Caption as a label” (item 252): its caption read as a museum's label, small under it, its source and date, as the
 *    patent drawing's "Diagram for the first fountain pen we know of ..." does, apart from words written about it.
 *  - “Across the margin” (item 258): the one picture that runs the page's full width, over the margin column, as the
 *    bat runs across the margin rule. One per note: choosing it on another picture takes it off the last.
 * Both are only how it is drawn; ⌘Z and the notice's Undo take either back.
 */
export function labelAt(editor: Editor, at: number): void {
  const node = editor.state.doc.nodeAt(at)
  if (node?.type.name !== "image") return
  const on = !node.attrs.label
  editor.chain().focus().setNodeSelection(at).updateAttributes("image", { label: on }).run()
  chime(on ? "on" : "off")
  // A label needs words: with none yet, the caret goes where they are written.
  if (on && !node.attrs.caption) startCaption(editor, at)
  else toast(on ? "Its caption reads as a label" : "Its caption is plain again", () => (editor.chain().focus().undo().run(), chime("undo")))
}

export function bleedAt(editor: Editor, at: number): void {
  const node = editor.state.doc.nodeAt(at)
  if (node?.type.name !== "image") return
  const on = !node.attrs.bleed
  let others = 0
  editor.chain().focus().command(({ tr }) => {
    if (on) tr.doc.descendants((one, pos) => {
      if (one.type.name === "image" && one.attrs.bleed && pos !== at) (tr.setNodeAttribute(pos, "bleed", false), others++)
    })
    tr.setNodeAttribute(at, "bleed", on)
    return true
  }).setNodeSelection(at).run()
  chime(on ? "on" : "off")
  toast(on ? (others ? "This picture runs across the margin now, in place of the other" : "This picture runs across the margin") : "Back inside the page's column",
    () => (editor.chain().focus().undo().run(), chime("undo")))
}
