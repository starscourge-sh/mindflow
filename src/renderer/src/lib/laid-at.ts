/**
 * Where the page lays an element out, its slides and turns left out: its offsets summed up the page. What sits beside
 * a note's lines (their numbers, their margin notes) is placed from this, never from the screen: a block carried by its
 * grip and let go is still sliding home as they are placed, and read from the screen they were set where the slide
 * showed it, numbers stacked on each other and a note over its own words (editor-stress, 17 Dec).
 */
export function laidAt(el: HTMLElement): { left: number; top: number } {
  let left = 0
  let top = 0
  for (let at: HTMLElement | null = el; at; at = at.offsetParent as HTMLElement | null) (left += at.offsetLeft), (top += at.offsetTop)
  return { left, top }
}

/**
 * Where a carry has sent each piece of a page it slides out of the way (components/haligtree/carry.tsx `makeWay`), and
 * who wants to hear each time it sends them. What is placed beside a note's lines from where they are laid (its margin
 * notes) adds the slide to the place, so mid-carry a note in a block sliding up is never drawn onto a note standing
 * still above it (editor-stress crowd, 18 Dec: Seneca's and Leonardo's credits on each other mid-drag).
 */
export const slideTo = new WeakMap<HTMLElement, number>()
export const slidesHeard = new Set<() => void>()

/** How far a carry has sent this element, through every piece round it. */
export function slideOf(el: HTMLElement, upTo: HTMLElement): number {
  let by = 0
  for (let at: HTMLElement | null = el; at && at !== upTo; at = at.parentElement) by += slideTo.get(at) ?? 0
  return by
}
