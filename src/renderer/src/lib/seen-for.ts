/**
 * Runs `run` once the window has been in sight for `ms` on end: a glance is no reading. From the start again each time
 * the window comes back in sight. Returns the way to call it off.
 */
export function seenFor(ms: number, run: () => void): () => void {
  let stays = 0
  const begin = (): void => {
    window.clearTimeout(stays)
    if (!document.hidden) stays = window.setTimeout(run, ms)
  }
  begin()
  document.addEventListener('visibilitychange', begin)
  return () => (window.clearTimeout(stays), document.removeEventListener('visibilitychange', begin))
}
