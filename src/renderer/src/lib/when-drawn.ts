import { afterPaint } from './haligtree'

/**
 * Runs `run` on what `find` gives once it is on the page: after the frame being drawn now is painted (so a panel
 * closing in the same change has given its focus back first), or on the change that draws it, if later. Never a guess
 * at how long drawing takes: a fixed wait was too short on a busy Mac and too long on a quick one. Called off if the
 * thing is not drawn within `most` ms (the view moved on), so nothing waits for ever.
 */
export function whenDrawn<T extends Element>(find: () => T | null, run: (one: T) => void, most = 3000): void {
  afterPaint(() => {
    const now = find()
    if (now) return run(now)
    const watch = new MutationObserver(() => {
      const one = find()
      if (one) (stop(), run(one))
    })
    const cap = window.setTimeout(() => stop(), most)
    const stop = (): void => (watch.disconnect(), window.clearTimeout(cap))
    watch.observe(document.body, { childList: true, subtree: true })
  })
}
