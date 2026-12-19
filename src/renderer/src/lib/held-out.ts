/**
 * Holds a thing out of sight, and lets it show again by itself as the hold ends, is cut short (`currentTime`) or is
 * cancelled: a row carried to the Bin while its list lets go of it, a row under its paper, a row a list drew anew while
 * the rooms close. The hold is an animation of its own (so it can never be left on), but of nothing the page restyles:
 * an animation of `visibility` itself, never handed to the compositor, had the row and everything in it restyled every
 * frame it ran (2.5 s at a time; over a thousand restyles a let-go, 19 Dec trace). It runs on opacity, held at 1, which
 * the compositor ticks alone, and a mark on the row (main.css [data-held-out]) hides it, from start to end.
 */
const holds = new WeakMap<Element, number>()

export function holdOut(el: Element, options: KeyframeAnimationOptions): Animation {
  holds.set(el, (holds.get(el) ?? 0) + 1)
  el.setAttribute('data-held-out', '')
  const hold = el.animate({ opacity: [1, 1] }, options)
  const free = (): void => {
    const left = (holds.get(el) ?? 1) - 1
    holds.set(el, left)
    if (!left) el.removeAttribute('data-held-out')
  }
  void hold.finished.then(free, free)
  return hold
}
