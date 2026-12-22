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

/** Boxes that clip what they hold (main.css [data-round-clip]). */
const CLIPS = '.overflow-hidden, .overflow-clip, .overflow-auto, .overflow-y-auto'
const clipping = new WeakMap<Element, number>()
/**
 * Every box round a soft blur that clips it keeps the circle's corner (main.css [data-round-clip]): under a continuous
 * corner's clip Chromium dropped the blur's fading mask. Named by the blur as it comes, never found by a :has() on
 * every clipping box, which had each one look through all it holds whenever anything changed inside it (a note
 * opening restyled the pane's boxes at 6 ms each: 19 Dec trace).
 */
function useRoundClips(self: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const held: Element[] = []
    for (let at = self.current?.parentElement?.closest(CLIPS); at; at = at.parentElement?.closest(CLIPS)) {
      held.push(at)
      const count = (clipping.get(at) ?? 0) + 1
      clipping.set(at, count)
      if (count === 1) at.setAttribute('data-round-clip', '')
    }
    return () => {
      for (const at of held) {
        const count = (clipping.get(at) ?? 1) - 1
        clipping.set(at, count)
        if (!count) at.removeAttribute('data-round-clip')
      }
    }
  }, [self])
}

/** The soft blur's own layers alone, for a foot drawn inside something of its own (a picture square, a video). */
export function BlurLayers({ className }: { className?: string }): React.JSX.Element {
  const self = useRef<HTMLSpanElement>(null)
  useRoundClips(self)
  return <span ref={self} aria-hidden className={cn('mf-blur-edge', className)}><span /><span /><span /><span /></span>
}

/**
 * The soft blur along a foot (main.css .mf-blur-edge): four layers, each blurring more over less of the band. With
 * `bar` it sits under a bar at a view's foot, as tall as the bar and its fade above it, so what scrolls under the bar
 * blurs out and never runs sharp into it. Only where nothing round it fades, masks or filters for good: there a
 * backdrop blur sees nothing (qa/foot-blur.mjs looks at each one's parents). One at a pane's foot is told to the
 * pane while it shows (a page kept behind another measures nothing), so the pane's own foot never blurs it twice.
 */
export function BlurEdge({ bar, foot, hide, className, ...data }: { bar?: boolean; /** The pane's own foot (PaneFoot), drawn in a page's own layer so what stands on it stays sharp (the Map's key and buttons). */ foot?: boolean; /** Faded out (a bar that comes and goes): its layers fade, never the edge itself. */ hide?: boolean; className?: string } & { [key: `data-${string}`]: string | boolean | undefined }): React.JSX.Element {
  const self = useRef<HTMLSpanElement>(null)
  useRoundClips(self)
  useLayoutEffect(() => {
    const el = self.current
    const card = el?.closest<HTMLElement>('[data-pane-card]')
    if (!el || !card) return
    const watch = new ResizeObserver(([one]) => ownFoot(card, el, one.contentRect.height > 0 && !hide))
    watch.observe(el)
    return () => (watch.disconnect(), ownFoot(card, el, false))
  }, [hide])
  return (
    <span ref={self} aria-hidden data-hide={hide || undefined} {...data} className={cn('mf-blur-edge', bar && 'mf-blur-bar', foot && 'mf-blur-foot mf-blur-own', className)}>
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

/** What floats at each pane's foot and is to stay sharp over it, each by where it stands now. */
const clear = new WeakMap<HTMLElement, Map<Element, { left: number; top: number; right: number; bottom: number }>>()
/** The pane each of them was told in. */
const stood = new WeakMap<Element, HTMLElement>()
const cutHole = (card: HTMLElement): void => {
  const foot = card.querySelector<HTMLElement>(':scope > [data-pane-foot]')
  if (!foot) return
  const told = [...(clear.get(card)?.values() ?? [])]
  const f = told.length ? foot.getBoundingClientRect() : null
  // Only what stands on the foot: "Top", lifted over "New", is above it.
  const holes = !f ? [] : told.filter((one) => one.right > one.left && one.bottom > f.top && one.top < f.bottom).sort((a, b) => a.left - b.left)
  // The ↓ and "Top" at once are two holes: one from the first to the last left every word between them sharp (22 Dec).
  // Two that touch, or more than two, are one from there on.
  const [one, ...rest] = holes
  const apart = rest.length > 0 && rest[0].left > one.right
  for (const [name, group] of [['--mf-hole', apart ? [one] : holes], ['--mf-hole-two', apart ? rest : []]] as const) {
    if (!f || !group.length) {
      foot.style.removeProperty(`${name}-at`)
      foot.style.removeProperty(`${name}-size`)
      continue
    }
    const left = Math.min(...group.map((at) => at.left))
    const top = Math.min(...group.map((at) => at.top))
    foot.style.setProperty(`${name}-at`, `${Math.round(left - f.left)}px ${Math.round(top - f.top)}px`)
    foot.style.setProperty(`${name}-size`, `${Math.round(Math.max(...group.map((at) => at.right)) - left)}px ${Math.round(Math.max(...group.map((at) => at.bottom)) - top)}px`)
  }
}

/**
 * Something floating at a pane's foot that stays sharp over the pane's soft foot (PaneFoot): a note's word count and
 * Vim's mode word, the find bar, "Top", the reader's read-aloud player and its "You read on" line. The page is a layer of its own
 * (its settle's transform), so no z-index inside it reaches over the foot; instead the foot leaves out the place where
 * the thing stands, its blur and its wash both (the owner, 8 Dec: "why doesnt it avoid blur like [the Tasks bar]").
 * Told again whenever it may have moved (`at` false: it is gone, or there is words under it and it is put away).
 */
export function clearOfFoot(el: Element | null, at: boolean, /** Room left round it, where only bare page is (a pill shown only there). */ room = 0): void {
  if (!el) return
  // One going is let go in the pane it was told in: taken away with its page it is in no pane by then, and the foot kept
  // its hole for every page after ("s bef", sharp in the Journal's soft foot, where Home's ↓ had stood: 22 Dec frames).
  const card = at ? el.closest<HTMLElement>('[data-pane-card]') : stood.get(el)
  if (!card) return
  stood.set(el, card)
  const map = clear.get(card) ?? new Map<Element, { left: number; top: number; right: number; bottom: number }>()
  clear.set(card, map)
  // Measured only when it is told where it stands: one going away is let go unread (a read here, as a note closed, made
  // the window lay itself out in the middle of the next one opening: 19 Dec trace, 103 ms).
  const r = at ? el.getBoundingClientRect() : null
  if (r && r.width && r.height) {
    // Where it comes to rest, not where its rise in (4px) and its page's settle (6px, the other way) have it now: read on
    // the way, a slice of the words beside it stood sharp in the soft foot until it had come (Gems, 22 Dec frames).
    let x = 0
    let y = 0
    for (let one: Element | null = el; one && one !== card; one = one.parentElement) {
      const { e, f } = new DOMMatrixReadOnly(getComputedStyle(one).transform)
      ;(x += e), (y += f)
    }
    map.set(el, { left: r.left - x - room, top: r.top - y - room, right: r.right - x + room, bottom: r.bottom - y + room })
  }
  else if (at) map.delete(el)
  else if (!map.delete(el)) return
  cutHole(card)
}

/**
 * `clearOfFoot` for a thing that stands still in its pane while `on`: told as it comes, as it or its pane changes size,
 * and as it goes.
 */
export function useClearOfFootHole(ref: RefObject<HTMLElement | null>, on = true): void {
  useLayoutEffect(() => {
    const el = ref.current
    const card = el?.closest<HTMLElement>('[data-pane-card]')
    if (!on || !el || !card) return
    const tell = (): void => clearOfFoot(el, true)
    const watch = new ResizeObserver(tell)
    watch.observe(el)
    watch.observe(card)
    // Its entrance (a rise of a few px, its own or its holder's) ended: told where it came to rest.
    const holder = el.parentElement ?? el
    holder.addEventListener('animationend', tell)
    holder.addEventListener('transitionend', tell)
    return () => (watch.disconnect(), holder.removeEventListener('animationend', tell), holder.removeEventListener('transitionend', tell), clearOfFoot(el, false))
  }, [ref, on])
}

/**
 * The pane's own foot, the one foot of every page: lists, grids and pages that run on under the window's foot blur out
 * there, as a note's words do under its bar, instead of stopping at a hard edge. Two light layers over the last 2rem
 * (main.css --mf-foot-tall, which a bar's fade shares), never moving (it sits outside the page that scrolls); with
 * nothing under it, it draws nothing. A page's scroller draws no foot of its own over it (main.css). Fades aside, over
 * 200 ms, for a foot of the page's own (a note's bar, the Map's).
 */
export function PaneFoot(): React.JSX.Element {
  const self = useRef<HTMLSpanElement>(null)
  useRoundClips(self)
  return <span ref={self} aria-hidden data-pane-foot className="mf-blur-edge mf-blur-foot"><span /><span /></span>
}

/**
 * How far the floating "New" (home.tsx [data-new-float]) stands lifted over a note's bar at the window's foot. Kept on
 * the floating button itself, never on the window's root: a value set there is handed down to every box in the
 * window, and the window worked out all their styles again each time (some 65 ms, as a long note opened).
 */
let newLift = ''
/**
 * Each bar's own lift, by the bar: the one in force is the tallest of those still on show. One shared value let a bar
 * leaving clear the lift of another still there, or a bar's lift outlive its page: Home, which has no bar, kept "New"
 * 72px up over the feed card's last words after a note or a question opened from ⌘K (search-kinds, 13 Dec).
 */
const lifts = new Map<HTMLElement, number>()
/** The lift in force, from the bars on show now. */
const liftNow = (): string => {
  for (const [bar] of lifts) if (!bar.isConnected) lifts.delete(bar)
  // Shown, not necessarily seen yet: a bar still fading in as its note opens (opacity 0 for a moment) counts, or it was
  // read once as hidden and never again, and "New" stood on its “Keep thought” (14 Dec, read in two walks' frames).
  // Laid out counts, hidden from sight or not: a page that waits for its reads is drawn hidden (lib/reads-in.tsx) and
  // shown without its bar changing, so a bar read as hidden then was never asked again, and "New" stood on “Keep
  // thought” (15 Dec, week walk: the bar docked at 72px, the lift ''). A page kept behind another is out of the layout.
  const shown = [...lifts].filter(([bar]) => bar.checkVisibility() && bar.getBoundingClientRect().width > 0).map(([, tall]) => tall)
  return shown.length ? `${Math.max(...shown)}px` : ''
}
const setOn = (one: HTMLElement): void => {
  if (one.style.getPropertyValue('--mf-new-lift') === newLift) return
  if (newLift) one.style.setProperty('--mf-new-lift', newLift)
  else one.style.removeProperty('--mf-new-lift')
}
const liftNew = (): void => {
  newLift = liftNow()
  // The button, not the window's root, which wears the same mark while the button is on show (main.css).
  for (const one of document.querySelectorAll<HTMLElement>('[data-new-float]:not(:root)')) setOn(one)
  // The Collecting pill (collect-pill.tsx) stands over the bar the same way, in a window with no New too.
  window.dispatchEvent(new CustomEvent('haligtree:new-lift'))
}
/** How far the bar at the window's foot lifts what floats there ('' for none). */
export const newLiftNow = (): string => newLift
/** The floating "New" told how far it stands lifted, as it comes and whenever that changes. */
export const liftOnto = (one: HTMLElement | null): void => {
  if (!one) return
  // Coming onto a page, the button asks again which bars are on show: one left on a page out of sight lifts nothing.
  if (lifts.size && liftNow() !== newLift) return liftNew()
  setOn(one)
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
    // A bar on show lifts the floating "New" over it (home.tsx [data-new-float]), never on it. Whether the bar reached
    // under the button was asked of both boxes, and read while the page was still being laid out or slid in, it said
    // no, and "New" stood on “Keep thought” (14 and 15 Dec, the week and sandbox walks, three fixes running). Any bar
    // on show lifts it now: beside a pane with no bar, "New" only stands a bar's height higher.
    let tall = 0
    const reach = (): void => {
      if (tall > 0) lifts.set(el, tall)
      else lifts.delete(el)
      if (liftNow() !== newLift) liftNew()
    }
    // And as it comes into sight, which changes neither its size (the browser tells it so at most every 100 ms,
    // trackVisibility): a page kept behind another (Back) is out of sight, and lifts nothing then.
    const seen = new IntersectionObserver(reach, { trackVisibility: true, delay: 100 } as IntersectionObserverInit)
    seen.observe(el)
    const watch = new ResizeObserver(([one]) => {
      // Its height as the browser lays it out, told by the observer (once as it starts watching, before the first frame
      // is drawn, and at each change). Read at once instead, as the page was still being made, it had the browser lay
      // the whole page out there and then: 176 ms as the largest note opened.
      tall = Math.round(one.borderBoxSize[0]?.blockSize ?? one.contentRect.height)
      if (room.style.getPropertyValue('--mf-dock-h') !== `${tall}px`) room.style.setProperty('--mf-dock-h', `${tall}px`)
      reach()
    })
    room.setAttribute('data-docked', '')
    watch.observe(el, { box: 'border-box' })
    return () => {
      watch.disconnect()
      seen.disconnect()
      room.style.removeProperty('--mf-dock-h')
      room.removeAttribute('data-docked')
      if (lifts.delete(el)) liftNew()
    }
  }, [bar, on])
}
