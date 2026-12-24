import { useLayoutEffect, type DependencyList } from 'react'
import { flushSync } from 'react-dom'

/**
 * What each watched box is read by. One watch for the whole window: everything laid out in a frame is read first, then
 * drawn once. With a watch each, every box read the page the one before it had just changed, and a grid of cards laid
 * itself out again for each card (a third of the work of flinging through 30,000 of them, 24 Dec).
 */
const reads = new Map<Element, Set<() => void>>()
let watch: ResizeObserver | undefined
const seeAll = (entries: ResizeObserverEntry[]): void => {
  const due = new Set(entries.flatMap(({ target }) => [...(reads.get(target) ?? [])]))
  flushSync(() => { for (const read of due) read() })
}

/**
 * Measures the page and sets what that decides before the browser paints, so nothing is drawn in one place and then
 * moved to another (the second-biggest cause of fixes in the 12 Dec audit: a row, a pill or a margin seen to jump).
 *
 * `read` runs each time any of `boxes` is laid out at a new size, the first time included, after the browser's own
 * layout and before that frame is painted: a size watch reports then. What `read` sets in React is drawn in that same
 * frame (flushSync). Left to React's own time, state set from a size watch is drawn only after the frame is painted,
 * so the page showed the old size for a frame and then stepped. The watch is made in a layout effect, before the
 * first paint: made in an ordinary effect, which runs after the paint, its first report came a frame late.
 *
 * Nothing is read while React draws: no layout is forced in the middle of opening a long note. `read` should set
 * state only when what it read changed (`setX((was) => (same ? was : next))`), or each report draws again for nothing.
 * `boxes` is asked once per `deps`; a box that is not there yet is skipped.
 */
export function useBeforePaint(boxes: () => ReadonlyArray<Element | null | undefined>, read: () => void, deps: DependencyList): void {
  useLayoutEffect(() => {
    const watched = boxes().filter((one): one is Element => !!one)
    if (!watched.length) return
    watch ??= new ResizeObserver(seeAll)
    for (const one of watched) {
      // Asked for again, a box already watched is reported again: the newcomer has its first reading too.
      if (reads.has(one)) watch.unobserve(one)
      reads.set(one, (reads.get(one) ?? new Set()).add(read))
      watch.observe(one)
    }
    return () => {
      for (const one of watched) {
        const left = reads.get(one)
        left?.delete(read)
        if (!left?.size) (reads.delete(one), watch!.unobserve(one))
      }
    }
  }, deps) // eslint-disable-line react-hooks/exhaustive-deps
}
