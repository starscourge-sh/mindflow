/** What plays full screen, where one frame dropped is seen: the welcome, and a digest. */
const SHOWS = '.mf-welcome, [data-wrap-story]'

/**
 * Work done ahead, out of sight, so that a first use is as quick as every one after it (an editor built once, the
 * paper's shaders compiled): run in an idle moment, and never while the welcome or a digest is on screen. One step of it
 * can hold the page for a tenth of a second, which in their arrivals is a frame dropped where everyone looks (13 Nov: the
 * paper's shaders, compiled half way through the welcome's; 23 Dec: 165 ms and 134 ms in the first second of a digest
 * opened soon after the app). Asked while one is up, it waits for it to have gone, then for an idle moment. Returns a
 * way to call it off.
 */
export function warmLater(work: () => void, options?: IdleRequestOptions): () => void {
  let idle = 0
  let watch: MutationObserver | undefined
  // Its time is counted from the first ask (and again from the show's going), never from each ask after a moment
  // too short: asked again on every sliver of a long scroll, it would never reach its time.
  let from = performance.now()
  const ask = (): void => {
    const timeout = options?.timeout === undefined ? undefined : Math.max(1, options.timeout - (performance.now() - from))
    idle = requestIdleCallback(go, timeout === undefined ? undefined : { timeout })
  }
  function go(deadline: IdleDeadline): void {
    idle = 0
    // Only in a stretch with nothing being drawn (40ms or more of it; the browser gives 50 at most), or once its time
    // is up: between the frames of a scroll there are slivers of 1 to 4ms, and the paper's shaders compiled in one of
    // them held the page 85ms, a hitch in the first fling of a session (15 Nov 2026, from Chromium traces of it).
    if (!deadline.didTimeout && deadline.timeRemaining() < 40) return ask()
    const show = document.querySelector(SHOWS)
    if (!show?.parentNode) return work()
    // Asked again once it has gone: taken off the page.
    watch = new MutationObserver(() => {
      if (show.isConnected) return
      watch?.disconnect()
      watch = undefined
      from = performance.now()
      ask()
    })
    watch.observe(show.parentNode, { childList: true })
  }
  ask()
  return () => {
    if (idle) cancelIdleCallback(idle)
    watch?.disconnect()
  }
}
