import { useLayoutEffect, type DependencyList } from 'react'
import { flushSync } from 'react-dom'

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
    const watch = new ResizeObserver(() => flushSync(read))
    for (const one of watched) watch.observe(one)
    return () => watch.disconnect()
  }, deps) // eslint-disable-line react-hooks/exhaustive-deps
}
