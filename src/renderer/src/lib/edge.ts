import type React from 'react'
import { detent, slotTicker } from './proximity'
import { chime } from './sound'

/** A panel's edge, in the panel's own measure (pixels, rems, a share of the row): see `edgeProps`. */
export type Edge = {
  label: string
  /** How wide it is as the edge is taken, and the least and the most it can be. `grip`: the edge itself. */
  now: (grip: HTMLElement) => number
  range: (grip: HTMLElement) => readonly [number, number]
  /** Its usual width: the edge is drawn into it from a few pixels either side, with a tick, and a double-click gives it back. */
  home?: (grip: HTMLElement) => number
  /** The double-click, where it does more than go home. */
  onHome?: () => void
  /** One of its measure in pixels, and how far an arrow key moves it (16 pixels). */
  unit?: (grip: HTMLElement) => number
  step?: number
  /** On the right of what it sizes: drawn left, the panel widens. */
  fromRight?: boolean
  /** Taken in the hand; what it returns is run once it is let go. */
  onStart?: (grip: HTMLElement) => (() => void) | void
  onMove: (width: number, grip: HTMLElement) => void
  /** Let go, somewhere else than it was: the width to keep. */
  onKeep?: (width: number) => void
}

/**
 * What stands beside an edge keeps its width while the edge is dragged and is laid out once, as it is let go: the card
 * clips it, or shows its own paper past it. Laid out on every move, a long note rewrapped every line of itself, and the
 * window drew a frame in every two or three (the split's, as Trellis does; the sidebar's and a list's, 23 Dec). What it
 * gives back lets go of them.
 */
export function holdWidths(boxes: Iterable<HTMLElement>): () => void {
  const held = [...boxes].filter((one) => !/^(absolute|fixed)$/.test(getComputedStyle(one).position)).map((one) => ({ one, wide: one.offsetWidth, was: { width: one.style.width, flex: one.style.flex } }))
  for (const { one, wide } of held) Object.assign(one.style, { width: `${wide}px`, flex: 'none' })
  return () => held.forEach(({ one, was }) => Object.assign(one.style, was))
}

/** The page in each pane's card, held so. */
export const holdPages = (root: ParentNode = document): (() => void) => holdWidths(root.querySelectorAll<HTMLElement>('[data-pane-card] > *'))

/**
 * The one way a panel's edge is dragged: the sidebar's, a list's, the Calendar's panels', a split's and a PDF's rail.
 * It moves with the pointer from where on the grip it was taken, stops at its least and its most, and ← → move it.
 *
 * Heard on the window, so the hand let go anywhere, a move with no button held (a release the window never saw) or the
 * window losing the focus always ends it. Heard on the edge alone, a release it missed left the drag on, the edge stuck
 * to the pointer (the owner, 16 Dec, on the sidebar: "it stuck and stayed enabled"; four copies of it still did).
 */
export function edgeProps(edge: Edge): React.HTMLAttributes<HTMLElement> {
  const way = edge.fromRight ? -1 : 1
  const stepOf = (grip: HTMLElement): number => edge.step ?? 16 / (edge.unit?.(grip) ?? 1)
  const fit = (width: number, [least, most]: readonly [number, number]): number => Math.max(least, Math.min(Math.max(least, most), width))
  return {
    role: 'separator',
    tabIndex: 0,
    'aria-orientation': 'vertical',
    'aria-label': edge.label,
    // No room to move, not even one arrow key's step (a list already at its least beside an open page): it offers no
    // drag, neither its arrow nor its line.
    onPointerEnter: (event) => {
      const grip = event.currentTarget
      const [least, most] = edge.range(grip)
      grip.toggleAttribute('data-fixed', most - least < stepOf(grip))
    },
    // The caret stays in the note being written: an edge pressed is not a place to be.
    onMouseDown: (event) => event.preventDefault(),
    onDoubleClick: (event) => {
      chime('tap')
      if (edge.onHome) return edge.onHome()
      const home = edge.home!(event.currentTarget)
      edge.onMove(home, event.currentTarget)
      edge.onKeep?.(home)
    },
    onKeyDown: (event) => {
      if ((event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') || event.metaKey || event.ctrlKey || event.altKey) return
      event.preventDefault()
      const grip = event.currentTarget
      const was = edge.now(grip)
      const next = fit(was + (event.key === 'ArrowRight' ? way : -way) * stepOf(grip), edge.range(grip))
      if (next === was) return
      chime('tap')
      edge.onMove(next, grip)
      edge.onKeep?.(next)
    },
    onPointerDown: (event) => {
      if (event.button !== 0) return
      event.preventDefault()
      const grip = event.currentTarget
      // Held by the edge too, so a page of another site under the pointer (a web article) never takes the moves.
      grip.setPointerCapture(event.pointerId)
      const [from, was, range, unit, home] = [event.clientX, edge.now(grip), edge.range(grip), edge.unit?.(grip) ?? 1, edge.home?.(grip)]
      const [least, most] = range
      const tick = slotTicker()
      tick.start(was === home ? 'home' : null)
      const done = edge.onStart?.(grip)
      let last = was
      const move = (moved: PointerEvent): void => {
        if (moved.buttons === 0) return end()
        const free = fit(was + ((moved.clientX - from) / unit) * way, range)
        const next = home === undefined ? free : detent(free, home, 10 / unit)
        if (next === last) return
        // The least and the most are heard too, as the edge stops there.
        const at = next === home ? 'home' : next <= least ? 'least' : next >= most ? 'most' : null
        at ? tick(at) : tick.start(null)
        edge.onMove((last = next), grip)
      }
      const end = (): void => {
        window.removeEventListener('pointermove', move, true)
        window.removeEventListener('pointerup', end, true)
        window.removeEventListener('pointercancel', end, true)
        window.removeEventListener('blur', end)
        // Let go here too: a release never seen (another app came in front) left the next press anywhere to this edge.
        if (grip.hasPointerCapture(event.pointerId)) grip.releasePointerCapture(event.pointerId)
        delete document.documentElement.dataset.resizing
        done?.()
        if (last !== was) edge.onKeep?.(last)
      }
      document.documentElement.dataset.resizing = ''
      window.addEventListener('pointermove', move, true)
      window.addEventListener('pointerup', end, true)
      window.addEventListener('pointercancel', end, true)
      window.addEventListener('blur', end)
    }
  }
}
