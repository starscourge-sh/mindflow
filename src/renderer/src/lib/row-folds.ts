import { flushSync } from 'react-dom'
import { still } from './motion'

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
export const FOLD_EASING = 'cubic-bezier(0.42, 0, 0.58, 1)'

/**
 * Said on a row whose place starts to fold or open, bubbling to the lists round it, with the motion's end: the tree
 * lines beside a task's subtasks (branches.tsx) follow the rows frame by frame until then. The list keeps its height
 * through a fold, so no size watch hears the rows move: the lines stood at full height while the rows shut, and were
 * left behind under the folded task (the owner, 8 Dec: "the skeleton ribs are left behind").
 */
export const ROWS_MOVING = 'mf-rows-moving'
const say = (box: HTMLElement, runs: Animation[]): void => {
  const done = Promise.all(runs.map((one) => one.finished.catch(() => undefined))).then(() => undefined)
  box.dispatchEvent(new CustomEvent<Promise<void>>(ROWS_MOVING, { bubbles: true, detail: done }))
}

/** The box that holds a row's place: a long list's own box round it (ui.tsx VirtualList), its sliver of room under it too. */
export const placeOf = (row: HTMLElement): HTMLElement => (row.parentElement?.hasAttribute('data-index') ? row.parentElement : row)

const open = (box: HTMLElement): Keyframe => ({ height: `${box.offsetHeight}px`, paddingBottom: getComputedStyle(box).paddingBottom, opacity: 1 })
const shut: Keyframe = { height: '0px', paddingBottom: '0px', opacity: 0 }

/**
 * The rows' words fade on their own beat, after their place has opened and before it shuts: the place is one box with
 * what holds it (Today's three's paper, the tree line), and the words in it show only once it has room for them. Opening
 * together, the rows stood whole while the paper round them was still short, the last ones hanging outside it (the
 * owner, 12 Dec: "the list expands first and then the container, maybe it should be the other way around"). The place's
 * own glide keeps FOLD_MS and its curve, so what glides beside it (sortable.tsx KeptHeight) stays in step.
 */
export const WORDS_MS = 120
const placeFirst = (box: HTMLElement): Keyframe[] => {
  const room = open(box)
  return [{ ...shut, offset: 0, easing: FOLD_EASING }, { ...room, opacity: 0, offset: FOLD_MS / (FOLD_MS + WORDS_MS), easing: 'ease-out' }, { ...room, offset: 1 }]
}
const wordsFirst = (box: HTMLElement): Keyframe[] => {
  const room = open(box)
  return [{ ...room, offset: 0, easing: 'ease-in' }, { ...room, opacity: 0, offset: WORDS_MS / (FOLD_MS + WORDS_MS), easing: FOLD_EASING }, { ...shut, offset: 1 }]
}

/**
 * The place clips what is in it while it moves, and lets go once the motion is over or taken back. Overflow is not set
 * by an animation's frames, so a row's words ran out of their closing place: shutting, the subtasks squashed into
 * overlapping lines; opening, they were drawn whole over the part below while their place grew (the owner, 8 Dec).
 */
const clipWhile = (box: HTMLElement, run: Animation, until: 'finish' | 'cancel'): Animation => {
  box.style.overflow = 'clip'
  const free = (): void => void box.style.removeProperty('overflow')
  run.addEventListener('cancel', free, { once: true })
  if (until === 'finish') run.addEventListener('finish', free, { once: true })
  return run
}

/** One place closed and held shut until the animation is cancelled; `glide` false: shut at once (a row drawn already shut). */
export const shutPlace = (box: HTMLElement, glide = true): Animation => {
  const run = clipWhile(box, box.animate([open(box), shut], { duration: glide && !still() ? FOLD_MS : 0, easing: FOLD_EASING, fill: 'forwards' }), 'cancel')
  say(box, [run])
  return run
}

/** Rows fade, their places fold shut, then `then` takes them out of the list in the same frame they finish. With motion off, at once. */
export function shutRows(rows: HTMLElement[], then: () => void): void {
  if (still() || !rows.length) return then()
  const boxes = rows.map(placeOf)
  const runs = boxes.map((box) => clipWhile(box, box.animate(wordsFirst(box), { duration: FOLD_MS + WORDS_MS, easing: 'linear', fill: 'forwards' }), 'cancel'))
  say(boxes[0], runs)
  void Promise.all(runs.map((one) => one.finished)).then(
    () => (flushSync(then), runs.forEach((one) => one.cancel())),
    // Cut short (the list drawn anew under it): folded all the same.
    () => flushSync(then)
  )
}

/** Rows just drawn (or let go of a shut place) open out from nothing to their own height, then their words fade in. */
export function openRows(rows: HTMLElement[]): void {
  if (still() || !rows.length) return
  const boxes = rows.map(placeOf)
  const runs = boxes.map((box) => clipWhile(box, box.animate(placeFirst(box), { duration: FOLD_MS + WORDS_MS, easing: 'linear' }), 'finish'))
  say(boxes[0], runs)
}
