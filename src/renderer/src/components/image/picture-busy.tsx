import type { Editor } from "@tiptap/core"
import { createRoot } from "react-dom/client"

import { Orb } from "@/components/haligtree/orb"

/**
 * The app's one loader (the orb with shimmering words) over a picture, or over the line a sticker is about to land on,
 * from the click until the work is done. "Cut out the subject" took seconds with nothing to see, then the cut-out
 * appeared at once (the owner, 17 Dec: "there was no feedback for multiple seconds and then boom").
 *
 * Drawn beside the note's words, never inside them (the editor would read a strange element there as a change), in the
 * nearest placed box round the note, so it scrolls with the picture and is cut where the page is cut. The picture
 * itself is dimmed by its own mark (`data-busy`), which ProseMirror leaves alone on a view with no words inside.
 */
export async function busyOver<T>(editor: Editor, target: Element | null | undefined, label: string, work: () => Promise<T>): Promise<T> {
  let host = editor.view.dom.parentElement
  while (host && host !== document.body && getComputedStyle(host).position === "static") host = host.parentElement
  if (!(target instanceof HTMLElement) || !host) return work()
  const box = document.createElement("div")
  box.className = "mf-picture-busy"
  box.setAttribute("data-picture-busy", "")
  const place = (): void => {
    if (!target.isConnected) return void (box.style.display = "none")
    const at = target.getBoundingClientRect()
    const from = host.getBoundingClientRect()
    box.style.display = ""
    box.style.left = `${at.left - from.left + host.scrollLeft}px`
    box.style.top = `${at.top - from.top + host.scrollTop}px`
    box.style.width = `${at.width}px`
    box.style.height = `${at.height}px`
  }
  place()
  host.appendChild(box)
  target.setAttribute("data-busy", "")
  const root = createRoot(box)
  root.render(<Orb label={label} />)
  // The note can change while it waits (a line typed above, the window resized): it stays on its picture.
  const watch = new ResizeObserver(place)
  watch.observe(target)
  editor.on("transaction", place)
  try {
    return await work()
  } finally {
    watch.disconnect()
    editor.off("transaction", place)
    target.removeAttribute("data-busy")
    queueMicrotask(() => (root.unmount(), box.remove()))
  }
}

/** The picture drawn for the image block at `at`. */
export const pictureAt = (editor: Editor, at: number): HTMLElement | null => {
  const dom = editor.view.nodeDOM(at)
  return dom instanceof HTMLImageElement ? dom : dom instanceof HTMLElement ? dom.querySelector("img") : null
}
