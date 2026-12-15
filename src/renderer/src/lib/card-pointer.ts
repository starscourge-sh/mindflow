/**
 * A sticky's window says when the pointer comes onto it and when it goes, from
 * its own pointer events and only as they happen (main's sticky:pointer): a
 * card opened from its tab folded back. Main never asks the Mac where the pointer is to know it.
 */

let on: boolean | null = null
const say = (now: boolean): void => {
  if (now === on) return
  on = now
  window.api.pointerOn(now)
}

/**
 * Which part of the window counts as on it, when not all of it does: a desk tab's window is as wide as its card slid
 * out (desk-pill.tsx), and only the screen's edge and the card itself bring the stack out, never the clear room a
 * pointer crosses on its way past.
 */
let counts: ((event: PointerEvent) => boolean) | null = null
export function countPointerOn(test: ((event: PointerEvent) => boolean) | null): void {
  counts = test
}

export function watchCardPointer(): void {
  // Anything in the window, the clear room round a card too, is on it; leaving the window is a move out to nothing.
  document.addEventListener('pointerover', (event) => say(counts ? counts(event) : true), true)
  document.addEventListener('pointermove', (event) => counts && say(counts(event)), true)
  document.addEventListener('pointerout', (event) => event.relatedTarget === null && say(false), true)
}
