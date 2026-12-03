import type { Editor } from "@tiptap/core"

import { chime } from "@/lib/sound"
import { refuse, toast } from "@/components/haligtree/ui"
import { host } from "@/lib/host"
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
  editor.chain().focus(null, { scrollIntoView: false }).setNodeSelection(at).updateAttributes("image", { label: on }).run()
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
  editor.chain().focus(null, { scrollIntoView: false }).command(({ tr }) => {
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

/**
 * “Cut out the subject” (item 247): the picture's subject lifted from its background by the Mac's Vision, through the
 * app's native helper (main/labels.ts `cutOut`), kept as a see-through copy beside the original and shown as a sticker
 * with a die-cut white edge; set to one side, the words flow round its shape. Off again, the original is back, as
 * Painted keeps it. A Mac that cannot (before macOS 14, or no subject found) says its own reason.
 */
export async function cutoutAt(editor: Editor, at: number): Promise<void> {
  const node = editor.state.doc.nodeAt(at)
  if (node?.type.name !== "image") return
  const set = (next: Record<string, unknown>): void => void editor.chain().focus(null, { scrollIntoView: false }).setNodeSelection(at).updateAttributes("image", next).run()
  if (node.attrs.cutoutOn) return void (set({ cutoutOn: false, sticker: false }), chime("off"), toast("The whole picture is back", () => (editor.chain().focus().undo().run(), chime("undo"))))
  const src = String(node.attrs.src ?? "")
  if (node.attrs.cutout) return void (set({ cutoutOn: true, sticker: true }), chime("reveal"))
  const made = await window.api.haligtree<{ bytes: Uint8Array } | { error: string }>("picture:cutout", src).catch((error: unknown) => ({ error: error instanceof Error ? error.message : String(error) }))
  if ("error" in made) return refuse(`Could not cut out the subject: ${made.error}`, "error")
  const kept = await host().saveImage?.("image/png", made.bytes).catch(() => null)
  if (!kept) return refuse("Could not keep the cut-out", "error")
  // Only onto the same picture: it may have been moved or removed while it was cut.
  if (editor.isDestroyed || editor.state.doc.nodeAt(at)?.attrs.src !== src) return
  set({ cutout: kept, cutoutOn: true, sticker: true })
  chime("reveal")
}
