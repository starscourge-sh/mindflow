/**
 * A thing done for sure, a moment later: the row's leaving, or a card's “Made it”, is seen first. Should the window go
 * before that moment, it is done then, so nothing already answered is ever lost to a wait. `now` does it at once (its page
 * is going), `off` calls it off (Undo).
 */
export function soon(run: () => void, ms: number): { now: () => void; off: () => void } {
  let over = false
  const off = (): void => ((over = true), clearTimeout(timer), window.removeEventListener('pagehide', now))
  const now = (): void => void (over || (off(), run()))
  const timer = setTimeout(now, ms)
  window.addEventListener('pagehide', now)
  return { now, off }
}
