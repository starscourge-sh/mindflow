import { flushSync } from 'react-dom'
import { EASING, still } from './motion'

/**
 * Rows folding into the row above them and opening out of it again (a task's subtasks under its count), each row's
 * place closing or opening with a glide so the rows under them follow, never a jump. Quick, and done before a carried
 * row's room opens (sortable.tsx REST_MS), so a carry never reads the rows mid-fold.
 */
export const FOLD_MS = 100

/** The box that holds a row's place: a long list's own box round it (ui.tsx VirtualList), its sliver of room under it too. */
export const placeOf = (row: HTMLElement): HTMLElement => (row.parentElement?.hasAttribute('data-index') ? row.parentElement : row)

const open = (box: HTMLElement): Keyframe => ({ height: `${box.offsetHeight}px`, paddingBottom: getComputedStyle(box).paddingBottom, opacity: 1, overflow: 'hidden' })
const shut: Keyframe = { height: '0px', paddingBottom: '0px', opacity: 0, overflow: 'hidden' }

/** One place closed and held shut until the animation is cancelled; `glide` false: shut at once (a row drawn already shut). */
export const shutPlace = (box: HTMLElement, glide = true): Animation =>
  box.animate([open(box), shut], { duration: glide && !still() ? FOLD_MS : 0, easing: EASING, fill: 'forwards' })

/** Rows fold shut, then `then` takes them out of the list in the same frame they finish. With motion off, at once. */
export function shutRows(rows: HTMLElement[], then: () => void): void {
  if (still() || !rows.length) return then()
  const runs = rows.map((row) => shutPlace(placeOf(row)))
  void Promise.all(runs.map((one) => one.finished)).then(
    () => (flushSync(then), runs.forEach((one) => one.cancel())),
    // Cut short (the list drawn anew under it): folded all the same.
    () => flushSync(then)
  )
}

/** Rows just drawn (or let go of a shut place) open out from nothing to their own height. */
export function openRows(rows: HTMLElement[]): void {
  if (still()) return
  for (const box of rows.map(placeOf)) box.animate([shut, open(box)], { duration: FOLD_MS, easing: EASING })
}
