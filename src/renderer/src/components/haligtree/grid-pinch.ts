import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import { still } from '@/lib/motion'
import { detent } from '@/lib/haptics'
import { rubber, spring } from '@/lib/snap'
import { frameLoop } from './year-zoom'
import type { KeepRow } from './ui'

/**
 * A grid of pictures pinched as Photos does it: the grid follows the fingers the whole way, growing or shrinking
 * about the point under them, with no steps while they move. When they lift, the grid settles on the column count
 * nearest the size it was left at, and each picture glides there from exactly where it was on screen: the one that
 * was under the fingers keeps its height, the rest flow round it as Photos re-lays its grid. Only transform is changed while the fingers move, on a layer of its own
 * (`will-change`) so the pictures are moved and scaled as they were drawn, never drawn again each frame: drawn again,
 * 360 squares of the mosaic took 33 ms a frame. They are drawn sharp again once the fingers stop. With Reduce motion or Motion off the grid simply takes the
 * nearest count when the fingers lift.
 */

/** No pinch event for this long: the fingers lifted, or stopped. A pinch sends one a frame while they move. */
const REST = 90
/** The spring that lands the grid on its new count: firm, no bounce. */
const STIFF = 900
/** How far past the first and last counts the grid still follows, before it pulls back harder (in log units). */
const GIVE = 0.35

type Held = { lz: number; at: { x: number; y: number }; origin: { x: number; y: number } }
type Seen = { tiles: Map<string, DOMRect>; heads: Map<string, DOMRect> }
type Landing = { src: string; rect: DOMRect; seen: Seen }

/** How long each picture takes to glide to its place on the new count, and its curve: it starts from still, as the fingers have stopped, then settles softly. */
const GLIDE = 260
const CURVE = 'cubic-bezier(0.42, 0, 0.58, 1)'

/** The pictures (by `data-src`) and month headings (by their words) on screen in `el`, where each is drawn. */
const shownNow = (el: HTMLElement): Seen => {
  const inSight = (r: DOMRect): boolean => r.bottom > 0 && r.top < innerHeight
  const tiles = new Map<string, DOMRect>()
  const heads = new Map<string, DOMRect>()
  for (const one of el.querySelectorAll<HTMLElement>('[data-src]')) ((r) => inSight(r) && tiles.set(one.dataset.src!, r))(one.getBoundingClientRect())
  for (const one of el.querySelectorAll<HTMLElement>('[data-files-group]')) ((r) => inSight(r) && heads.set(one.textContent ?? '', r))(one.getBoundingClientRect())
  return { tiles, heads }
}

/**
 * `body` is the grid itself (what grows); `box` is where a pinch is heard. `steps` are the counts across it may
 * land on, any order; `across` the count drawn now; `land(n)` draws `n` across. Null `steps`: no pinch here.
 */
export function useGridPinch(box: RefObject<HTMLElement | null>, body: RefObject<HTMLElement | null>, steps: number[] | null, across: number, land: (n: number) => void): void {
  const ask = useRef({ steps, across, land })
  ask.current = { steps, across, land }
  const landing = useRef<Landing | null>(null)
  const settle = useRef<(() => void) | null>(null)
  // The spring back to rest, shared by the pinch and the landing after a count changed.
  const shown = useRef({ k: 1, tx: 0, ty: 0 })
  useEffect(() => {
    let held: Held | null = null
    let last = 0
    let then = 0
    let q = 0
    let qs = 0
    let from = { k: 1, tx: 0, ty: 0 }
    const paint = (k: number, tx: number, ty: number): void => {
      const el = body.current
      shown.current = { k, tx, ty }
      if (!el) return
      const rest = Math.abs(k - 1) < 0.0005 && Math.abs(tx) < 0.3 && Math.abs(ty) < 0.3
      el.style.transformOrigin = rest ? '' : '0 0'
      el.style.transform = rest ? '' : `translate(${tx}px, ${ty}px) scale(${k})`
      el.style.willChange = held && !rest ? 'transform' : ''
    }
    // From `from` back to rest, along one spring (q goes from 1 to 0).
    const frames = frameLoop((now) => {
      if (held) {
        if (now - last < REST) return true
        // Landing on a new count: the grid keeps what is on screen until the new count is laid out, and the landing
        // (below) starts the spring from there. Staying on the same count: the spring starts here, from what is shown.
        if (!lift()) return false
        from = { ...shown.current }
        q = 1
        qs = 0
        then = 0
      }
      const dt = then ? (now - then) / 1000 : 1 / 60
      then = now
      ;[q, qs] = spring(q, qs, 0, dt, STIFF)
      const done = Math.abs(q) < 0.001 && Math.abs(qs) < 0.01
      if (done) (q = 0), (qs = 0), (then = 0)
      paint(1 + (from.k - 1) * q, from.tx * q, from.ty * q)
      return !done
    })
    settle.current = () => {
      from = { ...shown.current }
      q = 1
      qs = 0
      then = 0
      frames.again()
    }
    // The fingers lifted: the nearest count to the size the grid was left at.
    // True: it stays on the count it has, and springs back to rest from here.
    const lift = (): boolean => {
      const was = held
      held = null
      if (!was) return true
      const { steps, across, land } = ask.current
      const el = body.current
      if (!steps?.length || !el) return true
      const wanted = across / Math.exp(was.lz)
      const to = steps.reduce((best, one) => (Math.abs(Math.log(one / wanted)) < Math.abs(Math.log(best / wanted)) ? one : best), steps[0])
      if (to === across) return true
      // The picture under the fingers, or the nearest one (they may be over a gap or a month's heading).
      // Every picture and heading in sight, where it is drawn now, so each can glide from there to its new place.
      const seen = shownNow(el)
      const near = (r: DOMRect): number => Math.hypot(Math.max(r.left - was.at.x, 0, was.at.x - r.right), Math.max(r.top - was.at.y, 0, was.at.y - r.bottom))
      const under = [...seen.tiles].reduce<[string, DOMRect] | null>((best, one) => (!best || near(one[1]) < near(best[1]) ? one : best), null)
      landing.current = under ? { src: under[0], rect: under[1], seen } : null
      if (!under) paint(1, 0, 0)
      detent()
      land(to)
      return false
    }
    const wheel = (event: WheelEvent): void => {
      if (!event.ctrlKey || !ask.current.steps || !(event.target instanceof Node) || !box.current?.contains(event.target) || !body.current) return
      event.preventDefault()
      last = event.timeStamp
      if (still()) {
        // No growing: the count changes once a pinch has gone far enough, as a step.
        held ??= { lz: 0, at: { x: event.clientX, y: event.clientY }, origin: { x: 0, y: 0 } }
        held.lz += -Math.max(-40, Math.min(40, event.deltaY)) * 0.01
        then = 0
        return void frames.again()
      }
      if (!held) {
        // Caught mid-spring: carry on from what is on screen.
        const now = shown.current
        const el = body.current
        // Its own corner on screen as it would be with no transform: grown from that corner, then moved by (tx, ty).
        const frame = el.getBoundingClientRect()
        held = { lz: Math.log(now.k), at: { x: event.clientX, y: event.clientY }, origin: { x: frame.left - now.tx, y: frame.top - now.ty } }
        q = 0
        qs = 0
      }
      held.at = { x: event.clientX, y: event.clientY }
      const { steps, across } = ask.current
      held.lz += -Math.max(-40, Math.min(40, event.deltaY)) * 0.01
      // Past the smallest and largest counts it gives, and holds harder the further it goes.
      const most = Math.log(across / Math.min(...steps!))
      const least = Math.log(across / Math.max(...steps!))
      const lz = held.lz > most ? most + rubber(held.lz - most, GIVE) : held.lz < least ? least - rubber(least - held.lz, GIVE) : held.lz
      // About the point under the fingers, wherever they are now: it stays where it is as everything round it grows.
      const was = shown.current
      const m = Math.exp(lz) / was.k
      const fx = held.at.x - held.origin.x
      const fy = held.at.y - held.origin.y
      paint(was.k * m, fx - m * (fx - was.tx), fy - m * (fy - was.ty))
      then = 0
      frames.again()
    }
    window.addEventListener('wheel', wheel, { passive: false })
    return () => (window.removeEventListener('wheel', wheel), frames.stop(), paint(1, 0, 0))
  }, [box, body])
  // The new count is laid out: the grid is back to its own size, the page scrolled so the picture that was under the
  // fingers keeps its height on screen, and every picture glides from where it was seen to its new place.
  useLayoutEffect(() => {
    const was = landing.current
    landing.current = null
    const el = body.current
    if (!was || !el) return
    el.style.transform = ''
    el.style.transformOrigin = ''
    el.style.willChange = ''
    shown.current = { k: 1, tx: 0, ty: 0 }
    // On the new count, every picture that was in sight glides from where it was seen to its new place, as Photos
    // re-lays its grid: the one under the fingers stays under them, the rest flow round it. Moving the whole grid as
    // one, only that picture was where it had been: every other one on screen was swapped for another in one frame.
    // Each glides on its own transform (the compositor's), so a busy frame cannot stall it. One new to the screen fades in.
    const flip = (): void => {
      if (still()) return
      // Read all at once, then moved: every picture drawn, in sight or not, so one that was in sight and is now
      // below the screen glides out of it rather than vanishing, and the place it left is never a hole for a frame.
      const tiles = [...el.querySelectorAll<HTMLElement>('[data-src]')].map((one) => [one, one.getBoundingClientRect(), was.seen.tiles.get(one.dataset.src!)] as const)
      const heads = [...el.querySelectorAll<HTMLElement>('[data-files-group]')].map((one) => [one, one.getBoundingClientRect(), was.seen.heads.get(one.textContent ?? '')] as const)
      const inSight = (r: DOMRect): boolean => r.bottom > 0 && r.top < innerHeight
      const glide = (one: Element, to: DOMRect, from: DOMRect | undefined, size = true): void => void (from
        ? one.animate([{ transformOrigin: '0 0', transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${size ? from.width / to.width : 1})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: GLIDE, easing: CURVE })
        : inSight(to) && one.animate([{ opacity: 0 }, { opacity: 1 }], { duration: GLIDE / 2, easing: 'ease-in-out' }))
      for (const [one, to, from] of tiles) glide(one, to, from)
      for (const [one, to, from] of heads) glide(one, to, from, false)
    }
    // A list that draws only the rows in sight (ui.tsx VirtualList) puts the picture's row where it was seen and draws
    // the rows round it, in this same frame; the grid is then flipped from there.
    const ask: KeepRow = { id: was.src, top: was.rect.top, within: el, then: flip, taken: false }
    window.dispatchEvent(new CustomEvent('haligtree:keep-row', { detail: ask }))
    if (ask.taken) return
    const now = el.querySelector<HTMLElement>(`[data-src="${CSS.escape(was.src)}"]`)
    if (!now) return
    let scroller: HTMLElement | null = el.parentElement
    while (scroller && !/(auto|scroll)/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement
    if (scroller) scroller.scrollTop += now.getBoundingClientRect().top - was.rect.top
    flip()
  }, [across, body])
}
