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
