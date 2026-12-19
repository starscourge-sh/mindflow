/**
 * Time as thin vertical strokes: the Journal's year (a hairline a day across
 * the year) and a book's page strip (book-links.tsx, a thin track with a
 * stroke where you are). Solid ink for what is gone, faint for what is ahead,
 * the one you are on a taller stroke in the accent, a marked one a taller
 * stroke in its own colour with its name above, the months named under, and
 * one plain line saying what a stroke is. Where each stroke stands is
 * lib/stroke-places.ts, for everything that asks. Heat maps and day grids draw
 * small squares instead, and the Goals road dots (time-dots.tsx).
 */
import { useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from 'react'
import { TIP } from '@/lib/float'
import type { Places } from '@/lib/stroke-places'

/** A stroke's height, and the taller one for where you are or a marked one. */
export const LOW = 14
export const TALL = 22

/** The inks: done or gone, ahead or empty, and the one you are on. */
export const STROKE_INK = {
  gone: 'color-mix(in oklab, var(--foreground) 78%, transparent)',
  ahead: 'color-mix(in oklab, var(--foreground) 18%, transparent)',
  here: 'var(--tt-brand-color-400)'
} as const

/** How many of the screen's own pixels make a CSS px here, kept up as the window is zoomed or moved to another screen: the strokes stand on those. */
const watchScale = (tell: () => void): (() => void) => (window.addEventListener('resize', tell), () => window.removeEventListener('resize', tell))
export const useScreenScale = (): number => useSyncExternalStore(watchScale, () => window.devicePixelRatio || 1)

/**
 * Calls `tell` whenever `el` may have moved or changed size: its own size or its page's changed, the window did, or
 * something it stands in finished gliding into place. Never on every draw. Returns the way to stop.
 */
function watchPlace(el: Element, tell: () => void): () => void {
  const landed = (event: Event): void => void (event.target instanceof Node && event.target.contains(el) && tell())
  const watch = new ResizeObserver(tell)
  watch.observe(el)
  watch.observe(el.closest('[data-page]') ?? document.body)
  window.addEventListener('resize', tell)
  document.addEventListener('transitionend', landed)
  document.addEventListener('animationend', landed)
  return () => {
    watch.disconnect()
    window.removeEventListener('resize', tell)
    document.removeEventListener('transitionend', landed)
    document.removeEventListener('animationend', landed)
  }
}

/**
 * The room a row of strokes has in `box`: `width`, its width in whole CSS px (the card a row is drawn in), and `room`,
 * the part of it on whole screen pixels, where a row is laid out (lib/stroke-places.ts). A box whose left edge falls
 * between two screen pixels has one pixel fewer: Strokes moves its row right onto the next whole pixel, and a row laid
 * across the box's full width then ran past its right edge by that fraction (the Journal's year at 900 px, half a px
 * over its card, week-walk 19 Dec). `atOnce` reads it as the box is first laid out; else the first read waits for the
 * size watch (a book's strip: read by hand as the reader opened, it laid out the whole window there and then).
 */
export function useStrokeRoom(box: RefObject<HTMLElement | null>, atOnce = false): { width: number; room: number } {
  const [size, setSize] = useState({ width: 0, room: 0 })
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const read = (): void => {
      const k = window.devicePixelRatio || 1
      const { left, width: wide } = el.getBoundingClientRect()
      const width = Math.floor(wide)
      const room = Math.max(0, (Math.floor((left + width) * k) - Math.ceil(left * k)) / k)
      setSize((was) => (was.width === width && was.room === room ? was : { width, room }))
    }
    if (atOnce) read()
    return watchPlace(el, read)
  }, [box, atOnce])
  return size
}

/** Each row as it is drawn now: its places (lib/stroke-places.ts), how far along it is drawn from and its first stroke in sight. The swell (year-zoom.ts) asks here, never the drawing. */
export const drawn = new WeakMap<SVGSVGElement, { row: Places; shift: number; first: number }>()

/**
 * A row of strokes as one drawing, each where `row` says (lib/stroke-places.ts: whole screen pixels, one pitch): `ink`
 * colours each, `tall` raises one (to `TALL`, or by a number of px over it, so a marked stroke can reach up to its
 * name), `attrs` tags each for probes and tips.
 */
export function Strokes({ row, ink, tall, attrs, height = TALL, shift = 0, view, className = '', ...rest }: {
  row: Places; ink: (at: number) => string; tall?: (at: number) => boolean | number; attrs?: (at: number) => Record<string, string | number | undefined>; height?: number
  /** A row spread wider than its card (the Journal's year, pinched): `view` px of it are drawn, starting `shift` px in. */
  shift?: number; view?: number; className?: string
} & Omit<React.SVGProps<SVGSVGElement>, 'height' | 'width'>): React.JSX.Element {
  const width = view ?? row.width
  // Only the strokes in sight: a year spread to thousands of px is never drawn whole.
  const first = row.near(shift - 2)
  const last = row.count ? row.near(shift + width + 2) + 1 : 0
  const svg = useRef<SVGSVGElement>(null)
  useLayoutEffect(() => void (svg.current && drawn.set(svg.current, { row, shift, first })))
  // The drawing's own left edge is wherever its card puts it, often between two screen pixels: the strokes move right
  // by that fraction onto the next whole pixel, never left past the card's edge, inside the room useStrokeRoom left
  // for them. Measured when the drawing or its page changes size, the window does, or something it stands in has
  // finished gliding into place; never on every draw.
  const scale = row.scale
  useLayoutEffect(() => {
    const el = svg.current
    if (!el) return
    const sit = (): void => {
      const left = el.getBoundingClientRect().left * scale
      el.firstElementChild?.setAttribute('transform', `translate(${(Math.ceil(left) - left) / scale} 0)`)
    }
    return watchPlace(el, sit)
  }, [scale])
  return (
    <svg ref={svg} data-strokes width={width} height={height} className={`block shrink-0 overflow-visible ${className}`} {...rest}>
      <g>
        {Array.from({ length: Math.max(0, last - first) }, (_, i) => {
          const at = first + i
          const up = tall?.(at) ?? false
          const h = up === false ? LOW : up === true ? TALL : TALL + up
          return <rect key={at} data-stroke x={row.x(at) - shift} y={height - h} width={row.wide} height={h} fill={ink(at)} shapeRendering="crispEdges" {...attrs?.(at)} />
        })}
      </g>
    </svg>
  )
}

/** The width a line of label text takes in the app's own face, measured once per text. */
const widths = new Map<string, number>()
let pen: CanvasRenderingContext2D | null = null
export const textWidth = (text: string, px = 11, weight = 500): number => {
  const key = `${px}/${weight}/${text}`
  const was = widths.get(key)
  if (was !== undefined) return was
  pen ??= document.createElement('canvas').getContext('2d')
  let said = text.length * px * 0.58
  if (pen) {
    pen.font = `${weight} ${px}px ${getComputedStyle(document.body).fontFamily}`
    said = pen.measureText(text).width
  }
  const w = Math.ceil(said) + 1
  widths.set(key, w)
  return w
}

/**
 * Names over marked strokes, none on another and none past either edge: each takes the lowest of `rows` lines with
 * room, starting just right of its stroke, or ending just left of it when the right edge is too near. A name with
 * no room on any line is left out (`row` null) for the chart to name in a line of its own. A marked stroke reaches up
 * to its own name, so no name on a lower line lies across another's stroke, and no stroke runs up through a name.
 */
export function placeNames<T extends { x: number; w: number }>(marks: T[], width: number, rows = 3, pad = 8): (T & { row: number | null; left: number })[] {
  const lines: [number, number][][] = Array.from({ length: rows }, () => [])
  // The strokes standing so far, each from the ground up to its own name's line.
  const poles: { x: number; row: number }[] = []
  const clear = 3
  return [...marks].sort((a, b) => a.x - b.x).map((one) => {
    if (one.w > width) return { ...one, row: null, left: 0 }
    for (let row = 0; row < rows; row++) {
      // This stroke would pass up through every lower line: no name there may lie across it.
      if (lines.slice(0, row).some((line) => line.some(([a, b]) => one.x > a - clear && one.x < b + clear))) continue
      for (const from of [one.x + 4, one.x - 3 - one.w]) {
        const to = from + one.w
        if (from < 0 || to > width) continue
        if (lines[row].some(([a, b]) => from < b + pad && to > a - pad)) continue
        // Nor may this name lie across a taller stroke placed before it.
        if (poles.some((pole) => pole.row > row && pole.x > from - clear && pole.x < to + clear)) continue
        lines[row].push([from, to])
        poles.push({ x: one.x, row })
        return { ...one, row, left: from }
      }
    }
    return { ...one, row: null, left: 0 }
  })
}

/**
 * Words under a row of strokes at their places (months, weeks, days), each kept inside the row and off the others:
 * a lower `rank` is placed first, so the months keep their words when the weeks crowd them. `fade` dims a word (detail
 * fading in as there is room); `from` and `to` keep only the words in sight.
 */
export function StrokeAxis({ ticks, width, lit, from = -Infinity, to = Infinity, className = '', style }: {
  ticks: { x: number; text: string; rank?: number; fade?: number }[]; width: number; /** The word of the part pointed at, brightened. */ lit?: string | null; from?: number; to?: number; className?: string; style?: React.CSSProperties
}): React.JSX.Element {
  const taken: [number, number][] = []
  const shown = [...ticks].sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0) || a.x - b.x).flatMap((one) => {
    if (one.x < from || one.x > to || one.fade === 0) return []
    const w = textWidth(one.text, 11, 400)
    const left = Math.max(0, Math.min(width - w, one.x))
    if (taken.some(([a, b]) => left < b + 6 && left + w > a - 6)) return []
    taken.push([left, left + w])
    return [{ ...one, left }]
  })
  return (
    <div aria-hidden data-stroke-axis className={`relative mt-1 h-3.5 text-[0.6471rem] leading-none text-muted-foreground ${className}`} style={{ width, ...style }}>
      {shown.map((one) => <span key={`${one.text}${one.x}`} className={`absolute top-0 whitespace-nowrap ${one.text === lit ? 'text-foreground transition-none' : 'transition-colors duration-[120ms]'}`} style={{ left: one.left, opacity: one.fade }}>{one.text}</span>)}
    </div>
  )
}

/** What a stroke is, in one line over the strokes: "Each stroke is a day, the solid ones gone". */
export function StrokeRule({ children, className = '' }: { children: ReactNode; className?: string }): React.JSX.Element {
  return <p data-stroke-rule className={`text-meta text-(--mf-muted-strong) ${className}`}>{children}</p>
}

/**
 * The line under a row of strokes naming the one pointed at, "10 Nov · click for its page": `x` is that stroke's place
 * in the row, `width` the row's, and the tip stays inside it. Placed in the row's own positioned box.
 */
export function StrokeTip({ x, width, glide, shown = true, children }: { x: number; width: number; /** Glides between strokes: a strip whose strokes stand apart, so the tip moves in steps. A book's page strip leaves it off: its page picture follows the pointer itself, and the tip keeps with it. */ glide?: boolean; /** Off, the tip fades out where it stands, still saying what it said: the pointer left the strokes. */ shown?: boolean; children: ReactNode }): React.JSX.Element {
  // Coming back after it faded, it fades in where the pointer now is, never gliding there from where it was left.
  const [was, setWas] = useState(shown)
  if (was !== shown) setWas(shown)
  const back = shown && !was
  return (
    // It glides from stroke to stroke and fades in and out, never jumps or blinks (the owner, 18 Dec: "switch is jolting,
    // instead of fluid", and again that evening: "i remember complaining about the transition here being abrupt").
    <span data-stroke-tip data-stroke-tip-shown={shown || undefined} aria-hidden={!shown || undefined}
      className={`pointer-events-none absolute z-10 -translate-x-1/2 whitespace-nowrap ${glide ? `animate-in fade-in-0 ${back ? 'transition-opacity' : 'transition-[left,opacity]'} duration-150 ease-out motion-reduce:animate-none motion-reduce:transition-none` : ''} ${TIP}`}
      style={{ left: Math.max(70, Math.min(Math.max(width, 140) - 70, x)), top: '100%', marginTop: 4, opacity: shown ? 1 : 0 }}>
      {children}
    </span>
  )
}
