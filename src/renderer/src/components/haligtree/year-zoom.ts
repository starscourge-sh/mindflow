import { detent, edge } from '@/lib/haptics'
/**
 * The Journal's year, felt by hand (milestones.tsx, `YearMarks`), and a book's
 * page strip the same way (book-links.tsx, `PageBar`): the strokes
 * near the pointer swell like the Dock, and a pinch spreads the year wider
 * inside its card, two fingers sideways moving along it, Esc or a double-click
 * putting the whole year back. Both run on their own frames: the swell writes
 * each stroke's height straight onto it, never through React, and the zoom
 * hands React one view a frame only while it moves.
 */
import { useEffect, useRef, useState, type RefObject } from 'react'
import { awakeFrames, still } from '@/lib/motion'
import { LOW, drawn } from './time-strokes'
import { fan } from '@/lib/stroke-places'
import { rubber, spring, step } from '@/lib/snap'

// The spring and the give are the app's one way of landing (lib/snap.ts).
export { rubber, step }

/** How far a day may spread at the deepest zoom: room for its own name, "Mon 24 Nov", with air. */
export const DEEP = 84
/** How much taller the stroke under the pointer stands, over the low ones; and how far it stands clear of the ones beside it, which is how it is told from them. */
export const SWELL = 14
const CLEAR = 4
/** How many days either side of the pointer the swell reaches, counted at the whole year's spacing. */
const REACH = 12

const soft = (value: number, low: number, high: number, room: number): number =>
  value < low ? low - rubber(low - value, room) : value > high ? high + rubber(value - high, room) : value

/** How much of a level of detail is in sight at a day's spacing: 0 below `from`, 1 past `full`. */
export const shown = (px: number, from: number, full: number): number => Math.max(0, Math.min(1, (px - from) / (full - from)))

/** A plain frame loop (`tick` returns false to stop until `again()`): the zoom moves only under the fingers or a key, so it never waits on the window being looked at. */
export const frameLoop = (tick: (now: number) => boolean): { again: () => void; stop: () => void } => {
  let frame = 0
  const run = (now: number): void => { frame = 0; if (tick(now)) frame = requestAnimationFrame(run) }
  return { again: () => void (frame || (frame = requestAnimationFrame(run))), stop: () => (cancelAnimationFrame(frame), (frame = 0), undefined) }
}

/** A band of strokes to zoom: its pitch at the whole (CSS px), how wide it stands at a zoom (lib/stroke-places.ts says), the card's room for it, and the screen's pixels to a CSS px, which a pan moves by whole. */
export type Band = { base: number; wide: (z: number) => number; clip: number; scale: number }
export type YearView = { z: number; pans: number[] }

/** How far a band can move along at a zoom: from its start to its end; pulled in past the whole, it closes toward its middle. */
const room = (band: Band, z: number): [number, number] => {
  const under = band.wide(z) - band.wide(1)
  return under < 0 ? [under / 2, under / 2] : [0, Math.max(0, band.wide(z) - band.clip)]
}

/**
 * Each band is a `[data-zoom-band]` (its index) holding a `[data-zoom-clip]`; `deep` is the widest a stroke's spacing
 * may grow to. Pinch to zoom the year's bands, at the pointer; two fingers sideways move along while zoomed; a plain scroll up or
 * down stays the page's. Past the closest or the widest it gives a little, then springs back once the fingers stop.
 */
export function useYearZoom(box: RefObject<HTMLElement | null>, bands: Band[], deep = DEEP): { view: YearView; whole: () => void } {
  const geometry = useRef(bands)
  geometry.current = bands
  const deepAt = useRef(deep)
  deepAt.current = deep
  const [view, setView] = useState<YearView>({ z: 1, pans: [] })
  const whole = useRef<() => void>(() => {})
  useEffect(() => {
    const el = box.current
    if (!el) return
    // What the fingers asked for, which may be past the limits; `seen` is what is drawn.
    const raw = { lz: 0, pans: [] as number[] }
    const speed = { lz: 0, pans: [] as number[] }
    let last = 0
    let home = false
    let settling = false
    const deepest = (): number => Math.log(Math.max(1, deepAt.current / Math.min(...geometry.current.map((one) => one.base), deepAt.current)))
    const seen = (): YearView => {
      const z = Math.exp(soft(raw.lz, 0, deepest(), 0.35))
      return { z, pans: geometry.current.map((band, b) => { const [lo, hi] = room(band, z); return soft(raw.pans[b] ?? 0, lo, hi, band.clip) }) }
    }
    const publish = (): void => {
      const next = seen()
      // Whole screen pixels along, so a stroke never lands between two and blurs.
      setView({ z: next.z, pans: next.pans.map((pan, b) => { const scale = geometry.current[b]?.scale ?? 1; return Math.round(pan * scale) / scale }) })
    }
    // Where it rests: inside the limits, or the whole year when asked for.
    const rest = (): { lz: number; pans: number[] } => {
      if (home) return { lz: 0, pans: geometry.current.map(() => 0) }
      const lz = Math.max(0, Math.min(deepest(), raw.lz))
      return { lz, pans: geometry.current.map((band, b) => { const [lo, hi] = room(band, Math.exp(lz)); return Math.max(lo, Math.min(hi, raw.pans[b] ?? 0)) }) }
    }
    let then = 0
    const frames = frameLoop((now) => {
      const dt = then ? (now - then) / 1000 : 1 / 60
      then = now
      // The fingers are still on it: what they ask is already drawn.
      if (!home && now - last < 120) return true
      if (!settling) {
        // From what is drawn, never from the far-off ask: the spring back starts where the year is.
        const at = seen()
        raw.lz = Math.log(at.z)
        raw.pans = [...at.pans]
        settling = true
      }
      const to = rest()
      if (still()) {
        raw.lz = to.lz
        raw.pans = to.pans
      } else {
        const stiff = home ? 320 : 170
        ;[raw.lz, speed.lz] = spring(raw.lz, speed.lz, to.lz, dt, stiff)
        to.pans.forEach((pan, b) => { [raw.pans[b], speed.pans[b]] = spring(raw.pans[b] ?? 0, speed.pans[b] ?? 0, pan, dt, stiff) })
      }
      const done = Math.abs(raw.lz - to.lz) < 0.002 && Math.abs(speed.lz) < 0.01 && to.pans.every((pan, b) => Math.abs((raw.pans[b] ?? 0) - pan) < 0.5 && Math.abs(speed.pans[b] ?? 0) < 5)
      if (done) {
        raw.lz = to.lz
        raw.pans = to.pans
        speed.lz = 0
        speed.pans = []
        home = false
        then = 0
      }
      publish()
      return !done
    })
    const go = (): void => { then = 0; frames.again() }
    const wheel = (event: WheelEvent): void => {
      const band = (event.target as Element | null)?.closest<HTMLElement>('[data-zoom-band]')
      const b = Number(band?.dataset.zoomBand ?? 0)
      const one = geometry.current[b]
      if (!one) return
      const at = seen()
      if (event.ctrlKey) {
        event.preventDefault()
        const clip = band?.querySelector('[data-zoom-clip]')?.getBoundingClientRect()
        const px = clip ? event.clientX - clip.left : one.clip / 2
        raw.lz = Math.log(at.z) - Math.max(-40, Math.min(40, event.deltaY)) * 0.01
        const z = Math.exp(soft(raw.lz, 0, deepest(), 0.35))
        // What is under the pointer stays under it (in the other bands, what is at the middle): by how much the band grew.
        geometry.current.forEach((other, i) => {
          const grew = other.wide(z) / other.wide(at.z)
          raw.pans[i] = i === b ? (px + at.pans[b]) * grew - px : (at.pans[i] + other.clip / 2) * grew - other.clip / 2
        })
      } else if (at.z > 1.01 && Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
        // Sideways only while zoomed; up and down is always the page's own scroll.
        event.preventDefault()
        raw.lz = Math.log(at.z)
        raw.pans = [...at.pans]
        raw.pans[b] += event.deltaX
      } else return
      last = performance.now()
      home = false
      settling = false
      speed.lz = 0
      speed.pans = []
      publish()
      go()
    }
    whole.current = () => {
      const at = seen()
      if (at.z <= 1.001 && at.pans.every((pan) => Math.abs(pan) < 0.5)) return
      home = true
      settling = false
      last = 0
      go()
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => (el.removeEventListener('wheel', wheel), frames.stop())
  }, [box])
  // Zoomed, Esc puts the whole back (not while typing, nor when something nearer took the key).
  const zoomed = view.z > 1.001
  useEffect(() => {
    if (!zoomed) return
    const key = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || event.defaultPrevented || (event.target as Element | null)?.closest?.('input, textarea, [contenteditable="true"]')) return
      event.preventDefault()
      event.stopPropagation()
      whole.current()
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [zoomed])
  return { view, whole: () => whole.current() }
}

const bell = (u: number): number => Math.exp(-(u * u) / 2)

/**
 * The Dock, on the year: near the pointer the strokes stand taller and brighten, and the row spreads from the stroke
 * pointed at (lib/stroke-places.ts `fan`: whole screen pixels, counted outward, the strokes a little further off closing
 * up to make the room, so strokes far off never move). No stroke is ever wider than the next: the one under the pointer,
 * the one a click opens, stays where it is and is told by standing clear of its neighbours in full ink. Falls off over
 * about ten strokes either side, like Line Sidebar. Marked strokes (`data-stroke-mark`, their key) keep their colour and
 * height and move with the spread, their names (`[data-mark-label][data-mark-day]` of that key) with them. Written
 * straight onto each stroke's style a frame at a time (React draws the year once). Nothing moves with Motion off or
 * Reduce motion; the pointed-at stroke still stands up as before.
 */
export function useSwell(box: RefObject<HTMLElement | null>, reach: () => number): void {
  const far = useRef(reach)
  far.current = reach
  useEffect(() => {
    const el = box.current
    if (!el) return
    type One = { a: number; speed: number; /** The stroke pointed at. */ on: number; /** Where the pointer is along the row. */ px: number; to: number; touched: Set<SVGRectElement | HTMLElement> }
    // The stroke under the pointer, asked of the row as it is drawn now; false when the pointer is past its ends.
    const aim = (svg: SVGSVGElement, one: One): boolean => {
      const at = drawn.get(svg)
      const on = at ? at.row.at(one.px + at.shift) : null
      if (on !== null) one.on = on
      return on !== null
    }
    const states = new Map<SVGSVGElement, One>()
    const plain = (node: SVGRectElement | HTMLElement): void => {
      if (node instanceof HTMLElement) return void node.style.removeProperty('translate')
      for (const one of ['height', 'y', 'x', 'fill']) node.style.removeProperty(one)
    }
    const draw = (svg: SVGSVGElement, one: One): void => {
      const at = drawn.get(svg)
      if (!at) return
      const { row, shift, first } = at
      const rects = svg.querySelectorAll<SVGRectElement>('rect[data-stroke]')
      const tall = svg.height.baseVal.value
      const a = one.a
      const spread = fan(row, one.on, a)
      const c = row.x(one.on)
      const hill = Math.max(1, far.current() * REACH) / 2.5
      const moved = new Map<string, number>()
      for (let j = 0; j < rects.length; j++) {
        const rect = rects[j]
        const x = row.x(first + j)
        const by = (spread.by[first + j - spread.first] ?? 0) / row.scale
        const lift = a < 0.01 || Math.abs(x - c) > hill * 3 ? 0 : a * bell((x - c) / hill)
        const marked = rect.hasAttribute('data-stroke-mark')
        if (marked && by) moved.set(rect.getAttribute('data-stroke-mark') ?? '', by)
        if (!by && (marked || lift < 0.02)) {
          if (one.touched.delete(rect)) plain(rect)
          continue
        }
        if (by) rect.style.x = `${x - shift + by}px`
        else rect.style.removeProperty('x')
        if (!marked) {
          // The pointed-at stroke to the top of the swell, the ones beside it a step under it.
          const here = first + j === one.on
          const h = Math.max(rect.height.baseVal.value, Math.floor(LOW + (here ? SWELL * a : (SWELL - CLEAR) * lift) + 0.001))
          rect.style.height = `${h}px`
          rect.style.y = `${tall - h}px`
          const ink = rect.getAttribute('fill') ?? ''
          // Only the plain inks brighten toward the text colour, the pointed-at one all the way; today keeps its accent.
          if (ink.startsWith('color-mix') && lift >= 0.02) rect.style.fill = `color-mix(in oklab, ${ink} ${100 - Math.round((here ? 100 : 60) * lift)}%, var(--foreground))`
          else rect.style.removeProperty('fill')
        }
        one.touched.add(rect)
      }
      // A marked stroke's name goes where its stroke went.
      for (const name of svg.closest('[data-zoom-band]')?.querySelectorAll<HTMLElement>('[data-mark-label][data-mark-day]') ?? []) {
        const by = moved.get(name.dataset.markDay ?? '')
        if (by) (name.style.translate = `${by}px 0`, one.touched.add(name))
        else if (one.touched.delete(name)) plain(name)
      }
    }
    let then = 0
    const frames = awakeFrames((now) => {
      const dt = then ? (now - then) / 1000 : 1 / 60
      then = now
      let moving = false
      for (const [svg, one] of states) {
        ;[one.a, one.speed] = spring(one.a, one.speed, one.to, dt, one.to > one.a ? 420 : 200)
        if (Math.abs(one.a - one.to) < 0.004 && Math.abs(one.speed) < 0.05) ((one.a = one.to), (one.speed = 0))
        else moving = true
        draw(svg, one)
        if (one.a === 0 && one.to === 0) (one.touched.forEach(plain), states.delete(svg))
      }
      if (!moving) then = 0
      return moving
    })
    const move = (event: PointerEvent): void => {
      const svg = (event.target as Element | null)?.closest<SVGSVGElement>('svg[data-strokes]') ?? null
      for (const [other, one] of states) if (other !== svg) one.to = 0
      if (svg && !still()) {
        const one = states.get(svg) ?? { a: 0, speed: 0, on: -1, px: 0, to: 1, touched: new Set() }
        const was = one.on
        one.px = event.clientX - svg.getBoundingClientRect().left
        // Centred on the stroke pointed at (the day the tip names), so that one stays put under the pointer and is the
        // one a click opens. Past the row's ends there is none: the swell goes down.
        if (aim(svg, one)) {
          // Felt as the lens passes each day, as a dial's notches are: a light tick a day, a firmer one on a marked day.
          if (was !== one.on && states.has(svg)) (svg.querySelectorAll('rect[data-stroke]')[one.on - (drawn.get(svg)?.first ?? 0)]?.hasAttribute('data-stroke-mark') ? edge() : detent())
          one.to = 1
          states.set(svg, one)
          // Where the pointer is now, drawn now: the swell never trails it.
          draw(svg, one)
        } else one.to = 0
      }
      frames.again()
    }
    const leave = (): void => {
      for (const one of states.values()) one.to = 0
      frames.again()
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerleave', leave)
    // The strokes moved under a swell (a pinch, a pan, the strokes in view drawn afresh): the swell is laid again at
    // once from their new places, centred on the stroke now under the pointer (the pointer has not moved, the strokes
    // have). Its styles win over their own positions, so left as they were, the strokes bunched where they had been
    // and left gaps where they now are.
    const redraw = new MutationObserver(() => {
      for (const [svg, one] of states) {
        if (!svg.isConnected) (one.touched.forEach(plain), states.delete(svg))
        else (aim(svg, one) || (one.to = 0), draw(svg, one))
      }
    })
    redraw.observe(el, { subtree: true, childList: true, attributeFilter: ['x'] })
    return () => {
      redraw.disconnect()
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerleave', leave)
      frames.stop()
      for (const one of states.values()) one.touched.forEach(plain)
    }
  }, [box])
}
