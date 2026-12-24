import type { Editor } from "@tiptap/core"
import type { Transaction } from "@tiptap/pm/state"
import { lookStep } from "@/lib/picture-step"
import { closeHistory } from "@tiptap/pm/history"

import { chime } from "@/lib/sound"
import { undoIn } from "@/lib/undo-in"
import { refuse, toast, whyFailed } from "@/components/haligtree/ui"
import { host } from "@/lib/host"
import { startCaption } from "@/extensions/caption"
import { keepPicture } from "@/extensions/image-drop"
import { busyOver, pictureAt } from "@/components/image/picture-busy"
import "@/components/haligtree/page-looks.css"

/**
 * One change to how the picture at `at` looks, as its own step of ⌘Z: only its attributes are set (never the picture
 * taken out and put back, as a change of markup does to a picture), and the step is closed, so it is never joined to
 * the step that brought the picture in. ⌘Z after a cut-out took the whole picture away (the owner, 17 Dec: "it didnt
 * undo the change, it disappeared the whole image").
 */
export function setLook(editor: Editor, at: number, attrs: Record<string, unknown>): void {
  const tr = lookStep(editor.state, at, attrs)
  if (!tr) return
  editor.view.dispatch(tr)
  if (!editor.view.hasFocus()) editor.commands.focus(null, { scrollIntoView: false })
}

/** Where the picture at `at` is now, kept true while the note changes under a wait; `stop` when done. */
export function followPicture(editor: Editor, at: number): { now: () => number; stop: () => void } {
  let place = at
  const follow = ({ transaction }: { transaction: Transaction }): void => void (place = transaction.mapping.map(place, 1))
  editor.on("transaction", follow)
  return { now: () => place, stop: () => void editor.off("transaction", follow) }
}

/**
 * Two ways one picture in a note can sit, each from the picture's right-click menu (block-menu.tsx), from the owner's
 * commonplace-book pages (29 Nov):
 *  - “Caption” › “As a museum label” (item 252): its caption read as a museum's label, small under it, its source and date, as the
 *    patent drawing's "Diagram for the first fountain pen we know of ..." does, apart from words written about it.
 *  - “Across the margin” (item 258): the one picture that runs the page's full width, over the margin column, as the
 *    bat runs across the margin rule. One per note: choosing it on another picture takes it off the last.
 * Both are only how it is drawn; ⌘Z and the notice's Undo take either back.
 */
export function labelAt(editor: Editor, at: number): void {
  const node = editor.state.doc.nodeAt(at)
  if (node?.type.name !== "image") return
  const on = !node.attrs.label
  setLook(editor, at, { label: on })
  chime(on ? "on" : "off")
  // A label needs words: with none yet, the caret goes where they are written.
  if (on && !node.attrs.caption) startCaption(editor, at)
  else toast(on ? "Its caption reads as a label" : "Its caption is plain again", undoIn(editor, () => (editor.chain().focus().undo().run(), chime("undo"))))
}

export function bleedAt(editor: Editor, at: number): void {
  const node = editor.state.doc.nodeAt(at)
  if (node?.type.name !== "image") return
  const on = !node.attrs.bleed
  let others = 0
  editor.chain().focus(null, { scrollIntoView: false }).command(({ tr }) => {
    closeHistory(tr)
    if (on) tr.doc.descendants((one, pos) => {
      if (one.type.name === "image" && one.attrs.bleed && pos !== at) (tr.setNodeAttribute(pos, "bleed", false), others++)
    })
    tr.setNodeAttribute(at, "bleed", on)
    return true
  }).setNodeSelection(at).run()
  chime(on ? "on" : "off")
  toast(on ? (others ? "This picture runs across the margin now, in place of the other" : "This picture runs across the margin") : "Back inside the page's column",
    undoIn(editor, () => (editor.chain().focus().undo().run(), chime("undo"))))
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
  const set = (next: Record<string, unknown>, where = at): void => setLook(editor, where, next)
  if (node.attrs.cutoutOn) return void (set({ cutoutOn: false, sticker: false }), chime("off"), toast("The whole picture is back", undoIn(editor, () => (editor.chain().focus().undo().run(), chime("undo")))))
  let src = String(node.attrs.src ?? "")
  if (node.attrs.cutout) return void (set({ cutoutOn: true, sticker: true, paintedOn: false }), chime("reveal"))
  // Seconds on this Mac: the picture says it is being cut from the click on. Lines typed above it meanwhile move it.
  const place = followPicture(editor, at)
  const kept = await busyOver(editor, pictureAt(editor, at), "Cutting out…", async () => {
    const made = await keepPicture(editor, src).then((kept) => window.api.haligtree<{ bytes: Uint8Array } | { error: string }>("picture:cutout", (src = kept))).catch((error: unknown) => ({ error: error instanceof Error ? error.message : String(error) }))
    if ("error" in made) return void refuse(`Could not cut out the subject: ${made.error}`, "error")
    return host().saveImage?.("image/png", made.bytes).catch((error: unknown) => void refuse(`Could not keep the cut-out: ${whyFailed(error)}`, "error"))
  }).finally(place.stop)
  if (!kept) return
  // Only onto the same picture: it may have been removed while it was cut.
  if (editor.isDestroyed || editor.state.doc.nodeAt(place.now())?.attrs.src !== src) return
  set({ cutout: kept, cutoutOn: true, sticker: true, paintedOn: false }, place.now())
  chime("reveal")
}
