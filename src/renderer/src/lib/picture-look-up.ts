import type { Editor } from "@tiptap/core"
import { NodeSelection } from "@tiptap/pm/state"

import { call } from "./haligtree"
import { scrollerOf } from "./note-place"
import { refuse } from "@/components/haligtree/ui"

/**
 * Apple's Look Up on a picture (main/look-up.ts, Mac only): while a picture is picked, Apple's own badge sits on it when
 * Apple finds something to look up, and "Look Up" in its right-click menu opens Apple's panel at once. The badge is a
 * native view over the page, so the page says where the picture is, and keeps saying it as the note scrolls, the window
 * or the picture changes size; it goes when the picture is no longer picked, a click lands elsewhere in the page, a menu
 * opens over it or the note closes. One picture at a time. It stays while the window is behind another, as Photos' does:
 * Apple's own panel takes the focus from the window when its badge is clicked, so going on a blur would shut the panel
 * the moment it opened.
 */
const MAC = typeof navigator !== "undefined" && navigator.platform.startsWith("Mac")
const STORED = /^(haligtree|mindflow):\/\/assets\//

let following: { img: HTMLElement; leave: () => void } | null = null

/** Where the picture is, in the page's own pixels, with the pane it scrolls in (the window, where it scrolls in none). */
function measured(img: HTMLElement): { picture: DOMRectInit; pane: DOMRectInit; page: { width: number; height: number } } {
  const box = (one: DOMRect): DOMRectInit => ({ x: one.x, y: one.y, width: one.width, height: one.height })
  const pane = scrollerOf(img)
  const page = { width: window.innerWidth, height: window.innerHeight }
  return { picture: box(img.getBoundingClientRect()), pane: pane ? box(pane.getBoundingClientRect()) : { x: 0, y: 0, ...page }, page }
}

/** No picture's Look Up any more. */
export function leaveLookUp(): void {
  following?.leave()
}

/**
 * Apple's Look Up on the picture at `pos`: its badge while it stays picked, and with `open`, Apple's panel at once (the
 * right-click menu's "Look Up", which says so when Apple finds nothing). Asked again for the picture already followed,
 * without `open`, it changes nothing.
 */
export async function lookUpPicture(editor: Editor, pos: number, open = false): Promise<void> {
  const node = editor.state.doc.nodeAt(pos)
  const src = String(node?.attrs.src ?? "")
  const dom = editor.view.nodeDOM(pos)
  const img = dom instanceof HTMLImageElement ? dom : dom instanceof HTMLElement ? dom.querySelector("img") : null
  if (!MAC || node?.type.name !== "image" || !STORED.test(src) || !img) return
  if (following?.img === img && !open) return
  following?.leave()

  const pane = scrollerOf(img)
  let frame = 0
  // One move a frame at most, whatever asked for it.
  const soon = (): void => {
    if (frame) return
    frame = requestAnimationFrame(() => {
      frame = 0
      if (!img.isConnected) return leave()
      void call("picture:lookup:move", measured(img))
    })
  }
  const watch = new ResizeObserver(soon)
  // Picked elsewhere, or nothing picked: the badge goes with the picture's pick.
  const picked = (): void => {
    const { selection } = editor.state
    if (!(selection instanceof NodeSelection) || editor.view.nodeDOM(selection.from) !== dom) leave()
  }
  // Clicked anywhere in the page but the picture (Apple's badge is not in the page: its click never comes here).
  const pressed = (event: PointerEvent): void => void (event.target !== img && leave())
  const leave = (): void => {
    if (following?.img !== img) return
    following = null
    cancelAnimationFrame(frame)
    watch.disconnect()
    pane?.removeEventListener("scroll", soon)
    window.removeEventListener("resize", soon)
    window.removeEventListener("contextmenu", leave, true)
    window.removeEventListener("pointerdown", pressed, true)
    editor.off("selectionUpdate", picked)
    editor.off("destroy", leave)
    void call("picture:lookup:hide")
  }
  following = { img, leave }
  watch.observe(img)
  if (pane) watch.observe(pane)
  pane?.addEventListener("scroll", soon, { passive: true })
  window.addEventListener("resize", soon)
  // A menu opened over the picture is never under Apple's view: the native view stands over everything in the page.
  window.addEventListener("contextmenu", leave, true)
  window.addEventListener("pointerdown", pressed, true)
  editor.on("selectionUpdate", picked)
  editor.on("destroy", leave)

  const answer = await call<"found" | "nothing" | "hidden" | "unavailable">("picture:lookup", src, measured(img), open).catch((cause: unknown) => cause instanceof Error ? cause : new Error(String(cause)))
  if (!open) return
  if (answer instanceof Error) refuse(`Look Up could not be asked: ${answer.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, "")}`, "error")
  else if (answer === "nothing") refuse("Apple found nothing in this picture to look up")
  else if (answer === "unavailable") refuse("Look Up on pictures needs macOS 14 or later")
}
