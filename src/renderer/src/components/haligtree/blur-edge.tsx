import { useLayoutEffect, useRef, type RefObject } from 'react'
import { cn } from '@/lib/cn'

/** The feet of their own showing in each pane (a note's bar, the Map's): while any shows, the pane's own foot (PaneFoot) steps aside. */
const feet = new WeakMap<HTMLElement, Set<Element>>()
const ownFoot = (card: HTMLElement, one: Element, shown: boolean): void => {
  const set = feet.get(card) ?? new Set<Element>()
  feet.set(card, set)
  if (shown) set.add(one)
  else set.delete(one)
  card.toggleAttribute('data-own-foot', set.size > 0)
}

/**
 * The soft blur along a foot (main.css .mf-blur-edge): four layers, each blurring more over less of the band. With
 * `bar` it sits under a bar at a view's foot, as tall as the bar and its fade above it, so what scrolls under the bar
 * blurs out and never runs sharp into it. Only where nothing round it fades, masks or filters for good: there a
 * backdrop blur sees nothing (qa/foot-blur.mjs looks at each one's parents). One at a pane's foot is told to the
 * pane while it shows (a page kept behind another measures nothing), so the pane's own foot never blurs it twice.
 */
export function BlurEdge({ bar, hide, className, ...data }: { bar?: boolean; /** Faded out (a bar that comes and goes): its layers fade, never the edge itself. */ hide?: boolean; className?: string } & { [key: `data-${string}`]: string | boolean | undefined }): React.JSX.Element {
  const self = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const el = self.current
    const card = el?.closest<HTMLElement>('[data-pane-card]')
    if (!el || !card) return
    const watch = new ResizeObserver(([one]) => ownFoot(card, el, one.contentRect.height > 0 && !hide))
    watch.observe(el)
    return () => (watch.disconnect(), ownFoot(card, el, false))
  }, [hide])
  return (
    <span ref={self} aria-hidden data-hide={hide || undefined} {...data} className={cn('mf-blur-edge', bar && 'mf-blur-bar', className)}>
      <span />
      <span />
      <span />
      <span />
    </span>
  )
}

/** The panels docked at each pane's sides, and how much of the pane's foot each takes from the left and from the right. */
const sides = new WeakMap<HTMLElement, Map<Element, { left: number; right: number }>>()
const cutFoot = (card: HTMLElement): void => {
  let left = 0
  let right = 0
  for (const one of sides.get(card)?.values() ?? []) (left = Math.max(left, one.left)), (right = Math.max(right, one.right))
  // Set on the foot itself, never on the pane: a value set on the pane is handed down to everything in it.
  const foot = card.querySelector<HTMLElement>(':scope > [data-pane-foot]')
  if (!foot) return
  if (left) foot.style.setProperty('--mf-foot-left', `${left}px`)
  else foot.style.removeProperty('--mf-foot-left')
  if (right) foot.style.setProperty('--mf-foot-right', `${right}px`)
  else foot.style.removeProperty('--mf-foot-right')
}

/**
 * A panel docked at a pane's side, down to its foot (the reader's Details and its cards from a chapter, Reading's book
 * panel): the pane's own foot (PaneFoot) stops at its edge, so the panel's own foot (“Keep the 5 left”) is never drawn
 * under the blur. Before, the blur ran the pane's whole width and softened the panel's foot line and button (the owner,
 * 5 Dec: "ui bug, and its common"); a z-index on the panel could not lift it out, as the page round it is a layer of
 * its own. Its width is read by the size watch (its own and the pane's), never on a render; its slide in moves
 * nothing it measures.
 */
export function useClearOfFoot(ref: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const el = ref.current
    const card = el?.closest<HTMLElement>('[data-pane-card]')
    if (!el || !card) return
    const map = sides.get(card) ?? new Map<Element, { left: number; right: number }>()
    sides.set(card, map)
    const measure = (): void => {
      const c = card.getBoundingClientRect()
      const r = el.getBoundingClientRect()
      // Down to the pane's foot, and against one of its sides (its slide in shifts it a few px: an edge within 12).
      const docked = el.offsetWidth > 0 && r.bottom >= c.bottom - 4
      map.set(el, { left: docked && r.left <= c.left + 12 ? el.offsetWidth : 0, right: docked && r.right >= c.right - 12 ? el.offsetWidth : 0 })
      cutFoot(card)
    }
    const watch = new ResizeObserver(measure)
    watch.observe(el)
    watch.observe(card)
    return () => (watch.disconnect(), map.delete(el), cutFoot(card))
  }, [ref])
}

/**
 * The pane's own foot: lists, grids and pages that run on under the window's foot blur out there, as a note's words
 * do under its bar, instead of stopping at a hard edge. Two light layers over the last 2.5rem, never moving (it sits
 * outside the page that scrolls); with nothing under it, it draws nothing. Steps aside for a foot of the page's own.
 */
export function PaneFoot(): React.JSX.Element {
  return <span aria-hidden data-pane-foot className="mf-blur-edge mf-blur-foot"><span /><span /></span>
}

/**
 * How far the floating "New" (home.tsx [data-new-float]) stands lifted over a note's bar at the window's foot. Kept on
 * the floating button itself, never on the window's root: a value set there is handed down to every box in the
 * window, and the window worked out all their styles again each time (some 65 ms, as a long note opened).
 */
let newLift = ''
const liftNew = (lift: string): void => {
  newLift = lift
  // The button, not the window's root, which wears the same mark while the button is on show (main.css).
  for (const one of document.querySelectorAll<HTMLElement>('[data-new-float]:not(:root)')) liftOnto(one)
  // The Collecting pill (collect-pill.tsx) stands over the bar the same way, in a window with no New too.
  window.dispatchEvent(new CustomEvent('haligtree:new-lift'))
}
/** How far the bar at the window's foot lifts what floats there ('' for none). */
export const newLiftNow = (): string => newLift
/** The floating "New" told how far it stands lifted, as it comes and whenever that changes. */
export const liftOnto = (one: HTMLElement | null): void => {
  if (!one || one.style.getPropertyValue('--mf-new-lift') === newLift) return
  if (newLift) one.style.setProperty('--mf-new-lift', newLift)
  else one.style.removeProperty('--mf-new-lift')
}

/**
 * A bar floated over its scroller's foot: its height kept on its parent as --mf-dock-h (and the parent marked
 * data-docked), so the bar can lift itself over the words by that much and the scroller keep that much room after
 * its last line, whatever the bar holds (a thought written over several lines grows it). `on` false takes both away.
 */
export function useDockRoom(bar: RefObject<HTMLElement | null>, on = true): void {
  useLayoutEffect(() => {
    const el = bar.current
    const room = el?.parentElement
    if (!on || !el || !room) return
    // Its height as the browser lays it out, told by the observer (once as it starts watching, before the first
    // frame is drawn, and at each change). Read at once instead, as the page was still being made, it had the browser
    // lay the whole page out there and then: 176 ms as the largest note opened, its every block not yet put away.
    // A bar at the window's right edge also lifts the floating "New" over it (home.tsx [data-new-float]), never on it.
    let lifts = false
    const watch = new ResizeObserver(([one]) => {
      const tall = Math.round(one.borderBoxSize[0]?.blockSize ?? one.contentRect.height)
      if (room.style.getPropertyValue('--mf-dock-h') !== `${tall}px`) room.style.setProperty('--mf-dock-h', `${tall}px`)
      // A page kept behind another (Back) is put out of sight, and its bar measures nothing: it lifts nothing then.
      const now = tall > 0 && innerWidth - el.getBoundingClientRect().right < 48
      if (now) liftNew(`${tall}px`)
      else if (lifts) liftNew('')
      lifts = now
    })
    room.setAttribute('data-docked', '')
    watch.observe(el, { box: 'border-box' })
    return () => {
      watch.disconnect()
      room.style.removeProperty('--mf-dock-h')
      room.removeAttribute('data-docked')
      if (lifts) liftNew('')
    }
  }, [bar, on])
}
