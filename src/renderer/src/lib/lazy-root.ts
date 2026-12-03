import { createElement, type ReactNode } from "react"
import { flushSync } from "react-dom"
import { createRoot, type Root } from "react-dom/client"
import { TooltipProvider } from "@/components/ui/tooltip"

/**
 * What a root of its own draws, under the tooltips' provider: a root apart from the app's has none of the app's
 * providers, and the first `Tip` in it threw ("Tooltip must be used within TooltipProvider") and took the whole
 * drawing down with it (a JSON tree's copy buttons left its code block blank, 3 Dec). The app's own delays.
 */
export const tipped = (draw: () => ReactNode): ReactNode => createElement(TooltipProvider, { delayDuration: 600, skipDelayDuration: 400, children: draw() })

/** Sent to a block's `from` element to draw its controls now: it was picked, or the caret came into it (extensions/block-controls.ts). */
export const WAKE = "mf-wake-controls"

/**
 * React drawn into `host` only once the pointer (or the keys, or the caret)
 * first come into `from`. For controls a block shows on hover: a long note's 150 code blocks
 * drew 150 menus nobody had pointed at, and that held the note from showing.
 * `redraw` draws it again with what `draw` returns now, once it is there.
 * `now` is for a host that already shows a plain stand-in of what React will
 * draw (a picture's empty row): React takes its place there and then, so the
 * press that follows the pointer lands on the real thing, and the keys stay
 * in it if they were there.
 */
export function lazyRoot(host: HTMLElement, from: HTMLElement, draw: () => ReactNode, now = false): { redraw: () => void; destroy: () => void } {
  let root: Root | null = null
  const mount = (): void => {
    stop()
    const made = createRoot(host)
    root = made
    if (!now) return made.render(tipped(draw))
    const held = host.contains(document.activeElement)
    flushSync(() => made.render(tipped(draw)))
    if (held && !host.contains(document.activeElement)) host.querySelector<HTMLElement>("button, [tabindex]")?.focus()
  }
  const stop = (): void => {
    from.removeEventListener("pointerenter", mount)
    from.removeEventListener("focusin", mount)
    from.removeEventListener(WAKE, mount)
  }
  from.addEventListener("pointerenter", mount)
  from.addEventListener("focusin", mount)
  from.addEventListener(WAKE, mount)
  return {
    redraw: () => root?.render(tipped(draw)),
    destroy: () => {
      stop()
      const gone = root
      root = null
      // Not inside ProseMirror's own update, which may be inside a React render.
      if (gone) setTimeout(() => gone.unmount())
    },
  }
}
