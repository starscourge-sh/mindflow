import { flushSync } from 'react-dom'
import { still } from './motion'
import { scrollerOf } from './note-place'

/**
 * Rows folding into the row above them and opening out of it again (a task's subtasks under its count), each row's
 * place closing or opening with a glide so the rows under them follow, never a jump. Quick; a carry waits for it before
 * its room first opens (sortable.tsx), so it never reads the rows mid-fold.
 */
export const FOLD_MS = 240
/**
 * Even at both ends, never the app's own fast-out curve (lib/motion.ts EASE): a run of rows hundreds of px tall moved
 * 89% of its way in the first 50 ms on that one, so seven subtasks folding read as a jump (subtask-carry, 3 Dec: 397 of
 * 448px in one step at 160 ms). On this one no 50 ms step covers more than half the way. main.css `.mf-held-glide`
 * and the list's kept room (sortable.tsx KeptHeight) glide on it too, so the list's height stays the same throughout.
 */
export const FOLD_EASING = 'cubic-bezier(0.4, 0, 0.2, 1)'

/** The box that holds a row's place: a long list's own box round it (ui.tsx VirtualList), its sliver of room under it too. */
export const placeOf = (row: HTMLElement): HTMLElement => (row.parentElement?.hasAttribute('data-index') ? row.parentElement : row)

const open = (box: HTMLElement): Keyframe => ({ height: `${box.offsetHeight}px`, paddingBottom: getComputedStyle(box).paddingBottom, opacity: 1, overflow: 'hidden' })
const shut: Keyframe = { height: '0px', paddingBottom: '0px', opacity: 0, overflow: 'hidden' }

/** One place closed and held shut until the animation is cancelled; `glide` false: shut at once (a row drawn already shut). */
export const shutPlace = (box: HTMLElement, glide = true): Animation =>
  box.animate([open(box), shut], { duration: glide && !still() ? FOLD_MS : 0, easing: FOLD_EASING, fill: 'forwards' })

/**
 * Rows fold shut, then `then` takes them out of the list in the same frame they finish, and `after` runs once they are
 * out (keepOnScreen's put-back). With motion off, at once.
 */
export function shutRows(rows: HTMLElement[], then: () => void, after?: () => void): void {
  if (still() || !rows.length) return after ? (flushSync(then), after()) : then()
  const runs = rows.map((row) => shutPlace(placeOf(row)))
  void Promise.all(runs.map((one) => one.finished)).then(
    () => (flushSync(then), runs.forEach((one) => one.cancel()), after?.()),
    // Cut short (the list drawn anew under it): folded all the same.
    () => (flushSync(then), after?.())
  )
}

/**
 * The row `find` gives held at the same place on screen while rows above it fold or open (⌥-click folds every task's
 * subtasks, those above the clicked one too): its scroller moved by however far it drifted, at every frame before it is
 * drawn, for as long as the fold takes. Left alone, the rows above closing carried the clicked row up under the
 * pointer, and the last of them taken out of the list moved it again in one step (subtask-carry, 3 Dec: 68 to 128px
 * in one 50 ms step). Rows below it fold with nothing moved. Returns a call that puts it back at once, for a change
 * made in the same frame (the rows taken out as the fold ends); a scroller at its end (the browser's own clamp, the
 * list grown too short) moves no further, and that is left to the browser.
 */
export function keepOnScreen(find: () => HTMLElement | null, ms = FOLD_MS + 160): () => void {
  const first = find()
  const scroller = first ? scrollerOf(first) : null
  if (!first || !scroller) return () => undefined
  const top = first.getBoundingClientRect().top
  const fix = (): void => {
    const row = find()
    if (!row?.isConnected || !scroller.isConnected) return
    const drift = row.getBoundingClientRect().top - top
    if (Math.abs(drift) >= 0.5) scroller.scrollTop += drift
  }
  const until = performance.now() + ms
  // At most ms of frames, then it stops however things stand.
  const step = (): void => {
    fix()
    if (performance.now() < until) requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
  return fix
}

/** Rows just drawn (or let go of a shut place) open out from nothing to their own height. */
export function openRows(rows: HTMLElement[]): void {
  if (still()) return
  for (const box of rows.map(placeOf)) box.animate([shut, open(box)], { duration: FOLD_MS, easing: FOLD_EASING })
}
