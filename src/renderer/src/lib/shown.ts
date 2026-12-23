import { useEffect, useRef, type RefObject } from 'react'

import { dayKey } from '../../../main/dates'
import { call } from '@/lib/haligtree'

/** How long it stands on screen before it was shown to you, and how much of it (or of the window, for a tall one). */
const STANDS = 1000
const HALF = 0.5

const told = new Set<string>()
/** Older notes the app has put on your screen, by id, each told once a day (main/shown-days.ts). `rests`: also left out of the hints and Home's tidy for a few days. */
export function tellShown(ids: string[], rests = false): void {
  const fresh = ids.filter((id) => !told.has(`${dayKey()} ${id}`))
  for (const id of fresh) told.add(`${dayKey()} ${id}`)
  if (fresh.length) void call('shown', fresh, rests)
}

/**
 * Watches a page for the older notes the app brings back on it, each marked `data-shows` with its id (two, with a “+”),
 * and `data-rests` when it should not come again at once: told when it has stood on the screen a second, half of it or
 * half the window's height. Scrolled past, or far down a page never scrolled, it was not shown.
 */
export function useShown(root: RefObject<HTMLElement | null>, on = true): void {
  const watch = useRef<IntersectionObserver | null>(null)
  useEffect(() => {
    if (!on) return
    const standing = new Map<Element, number>()
    const made = new IntersectionObserver((seen) => {
      for (const { target, intersectionRatio, intersectionRect, rootBounds } of seen) {
        const enough = intersectionRatio >= HALF || intersectionRect.height >= (rootBounds?.height ?? Infinity) * HALF
        if (enough === standing.has(target)) continue
        if (!enough) (window.clearTimeout(standing.get(target)), standing.delete(target))
        else standing.set(target, window.setTimeout(() => {
          made.unobserve(target)
          const { shows = '', rests } = (target as HTMLElement).dataset
          tellShown(shows.split('+').map((one) => one.slice(one.lastIndexOf(':') + 1)), rests !== undefined)
        }, STANDS))
      }
    }, { threshold: Array.from({ length: 21 }, (_, step) => step / 20) })
    watch.current = made
    return () => (made.disconnect(), standing.forEach((timer) => window.clearTimeout(timer)), void (watch.current = null))
  }, [on])
  // What the page shows now, each time it is drawn: one already watched is not watched twice.
  useEffect(() => root.current?.querySelectorAll('[data-shows]').forEach((one) => watch.current?.observe(one)))
}
