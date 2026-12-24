declare global {
  /** In the browser the app ships with; TypeScript's own list of the page's parts has not got it yet. */
  interface IntersectionObserverInit { scrollMargin?: string }
}

/**
 * Tells whether `el` is in view, at first and at each change. A busy page is handed several changes at once, the oldest
 * first, and only the last is where things stand: read from the first, a run of cards that had come into view stayed
 * empty (24 Dec). `ahead` is told that much sooner. Both margins, because `rootMargin` widens the window alone: a list
 * that scrolls in a box of its own was told of its next part only once an empty stretch of it showed. `part` is how much
 * of it counts as in view, 0 to 1. On paper (windows/digest.tsx) there is no coming into view: everything is seen.
 */
export function watchInView(el: Element, tell: (seen: boolean) => void, { ahead, part = 0 }: { ahead?: string; part?: number } = {}): () => void {
  if (document.documentElement.hasAttribute('data-print')) return (tell(true), () => undefined)
  const watch = new IntersectionObserver((all) => tell(all[all.length - 1].isIntersecting), { threshold: part, ...(ahead ? { rootMargin: ahead, scrollMargin: ahead } : {}) })
  watch.observe(el)
  return () => watch.disconnect()
}
