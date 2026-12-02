import { createContext, useContext, useEffect, useId, useRef, useState, type CSSProperties } from 'react'
import { animate, motion, useMotionValue, useTransform } from 'motion/react'
import { num } from '../../../../main/dates'
import { awakeFrames, still, useStill } from '@/lib/motion'
import { PAPER, TYPE } from './wrap-look'

/**
 * The drawn and set pieces of Wrapped's pages: ink drawings with one watercolour wash (drawn here, never borrowed art),
 * a woodcut drop cap, a line copied out by hand, and things set on the page one at a time, each with a little weight,
 * as a pop-up book builds itself. `play` says the page has just come into view: its pieces arrive; otherwise (a page
 * turned past, a key, Reduce motion) they are simply there.
 */

/**
 * How fast a page's pieces arrive: 1 as written; Wrapped runs them faster (WrapPace), so a page has built itself within
 * about six tenths of a second of showing, and a key pressed meanwhile is never kept waiting.
 */
export const WrapPace = createContext(1)

/**
 * When the page's entrance has settled, in seconds after it shows (wrap-story.tsx's timing table): a drawing goes on
 * living only from then, so nothing alive competes with the pieces still arriving.
 */
export const WrapRest = createContext(0)

/** A line copied out in the pen's hand: the person's own words and the lines they kept, set whole. */
export function Hand({ text, className = '', style }: { text: string; className?: string; style?: CSSProperties }): React.JSX.Element {
  return <p data-wrap-hand className={`m-0 ${className}`} style={{ fontFamily: TYPE.hand, color: `var(--wp-ink, ${PAPER.ink})`, ...style }}>{text}</p>
}

/** A number counted up into place once, as the page shows it; at rest it is simply the number. */
export function Roll({ n, play, at: when = 0.3, takes }: { n: number; play: boolean; at?: number; /** Seconds to count up in, when set by a timing table; otherwise by how large it is. */ takes?: number }): React.JSX.Element {
  const pace = useContext(WrapPace)
  const at = when * pace
  const value = useMotionValue(play ? 0 : n)
  const shown = useTransform(value, (v) => num(Math.round(v)))
  useEffect(() => {
    if (!play) return void value.set(n)
    const run = animate(value, n, { duration: takes ?? Math.min(1.4, 0.5 + Math.log10(n + 1) * 0.3) * Math.max(pace, 0.5), delay: at, ease: [0.16, 1, 0.3, 1] })
    return () => run.stop()
  }, [n, play, at, pace, value, takes])
  return <motion.span aria-label={num(n)} className="tabular-nums">{shown}</motion.span>
}

/**
 * Any figure said in words counting up into place (work list 131, second point: "numbers like 21:00 count"): every run
 * of digits in `text` rolls from 0 to its value together, keeping its width ("21:00" passes 07:00, 14:00 on the way),
 * so "3 h 20 min", "61%" and "9 pm" all count. `at` undefined: simply there.
 */
export function RollText({ text, at, takes = 0.9 }: { text: string; at?: number; takes?: number }): React.JSX.Element {
  const parts = text.split(/(\d[\d,]*)/)
  const value = useMotionValue(at === undefined ? 1 : 0)
  const shown = useTransform(value, (k) => parts.map((one, i) => {
    if (i % 2 === 0) return one
    const n = Number(one.replace(/,/g, ''))
    const now = Math.round(n * k)
    // A clock's figures keep their two places (07:00), any other figure grows as it counts.
    const clock = parts[i - 1]?.endsWith(':') || parts[i + 1]?.startsWith(':')
    return one.includes(',') ? num(now) : String(now).padStart(clock ? one.length : 0, '0')
  }).join(''))
  useEffect(() => {
    if (at === undefined || still()) return void value.set(1)
    const run = animate(value, 1, { duration: takes, delay: at, ease: [0.16, 1, 0.3, 1] })
    return () => run.stop()
  }, [at, takes, value])
  return <motion.span aria-label={text} className="tabular-nums">{shown}</motion.span>
}

/**
 * A drop cap as an old printed book opens a chapter: the first letter of the paragraph itself, set large in red and
 * sunk three lines into the text, which runs on beside it ("Y" then "ou kept…"). A faint cut vine in the same red
 * curls behind its foot, as a woodcut initial has; no box round it.
 */
export function DropCap({ letter }: { letter: string }): React.JSX.Element {
  return (
    <span aria-hidden data-wrap-dropcap className="relative isolate float-left mt-[0.06em] mr-[0.01em] -ml-[0.04em] text-[4.6em] leading-[0.82] font-bold"
      style={{ fontFamily: TYPE.serif, color: RED, fontVariationSettings: "'SOFT' 0, 'WONK' 1, 'opsz' 144", textShadow: `0.015em 0.02em 0 color-mix(in srgb, ${RED} 35%, var(--wp-page, ${PAPER.page}))` }}>
      <svg aria-hidden viewBox="0 0 60 60" className="pointer-events-none absolute top-[0.18em] -left-[0.12em] -z-10 size-[0.72em] overflow-visible" fill="none" style={{ stroke: RED }} strokeWidth="1" strokeLinecap="round" opacity="0.32">
        <path d="M6 54 C 4 36, 14 24, 30 22 C 44 20, 52 10, 48 4" />
        <path d="M30 22 C 24 16, 26 8, 34 6 M18 30 C 10 28, 8 20, 14 16 M42 16 C 48 18, 54 14, 54 8 M12 44 C 4 44, 2 36, 8 34" />
        <path d="M34 6 q -1 4 -4 5 M14 16 q 2 3 1 6 M54 8 q -3 1 -5 -1 M8 34 q 3 1 3 4" strokeWidth="2" />
      </svg>
      {letter}
    </span>
  )
}

/** The page's own inks where Wrapped sets them (its paper follows the app's light or dark), the cream page's elsewhere. */
const RED = `var(--wp-red, ${PAPER.red})`

/**
 * A flourish, where a page truly needs a mark between its parts: one short, uneven stroke of the same pen the page's
 * drawing is made with (its own roughening), thicker in its middle as a nib presses, never a rule with a lozenge.
 * Most breaks are only space.
 */
export function Flourish({ className = '' }: { className?: string }): React.JSX.Element {
  const id = useId().replace(/:/g, '')
  return (
    <svg aria-hidden data-wrap-flourish viewBox="0 0 60 10" className={`block h-[0.7em] w-[4.2em] overflow-visible ${className}`}>
      <filter id={`fl${id}`} x="-5%" y="-40%" width="110%" height="180%">
        <feTurbulence type="fractalNoise" baseFrequency="0.08" numOctaves="2" seed="5" />
        <feDisplacementMap in="SourceGraphic" scale="1.4" />
      </filter>
      <g filter={`url(#fl${id})`} fill="none" style={{ stroke: `var(--wp-quiet, ${PAPER.quiet})` }} strokeLinecap="round">
        <path d="M3 6.4 C 12 3.2, 20 3.6, 28 5.6 S 44 7.6, 50 4.4" strokeWidth="1.1" />
        <path d="M50 4.4 c 2.4 -1.3, 4.6 -0.6, 5.6 0.9" strokeWidth="0.7" />
      </g>
    </svg>
  )
}

/** What each drawing is of. */
export type DrawingKind = 'horizon' | 'quill' | 'lamp' | 'books' | 'sprig' | 'hourglass'

/**
 * Ink drawn line by line, then the one wash laid in: watercolour that pools a little darker at its edge and sits
 * under the ink. Each drawing is a few hand-set strokes, made a little uneven by a fixed ripple so they read as pen
 * work, not vector art.
 */
export function Drawing({ kind, wash, play, at: when = 0.4, className = '', ink = PAPER.ink, live = false }: { kind: DrawingKind; wash?: string; play: boolean; at?: number; className?: string; /** Another ink: `currentColor` takes the page's own (Wrapped's dark paper). */ ink?: string; /** Wrapped's own page: once drawn, its most familiar part goes on living (Living). Files' sleeves stay still. */ live?: boolean }): React.JSX.Element {
  const id = useId().replace(/:/g, '')
  const pace = useContext(WrapPace)
  const at = when * pace
  const art = ART[kind]
  if (live && LIVE[kind]) return <Living kind={kind} wash={wash} play={play} at={at} pace={pace} className={className} ink={ink} id={id} />
  return (
    <svg aria-hidden data-wrap-drawing={kind} viewBox={art.box} className={`block overflow-visible ${className}`}>
      <Strokes art={art} id={id} wash={wash} ink={ink} play={play} at={at} pace={pace} />
    </svg>
  )
}

/**
 * A drawing's ink and wash, or the part of them in `only` (indices into its ink and wash): the pen's and the wash's
 * own roughening, the wash laid under the ink, each stroke drawn in turn as the page shows.
 */
/** A filter's region: the drawing's own box and a little round it, in its own units. */
const region = (art: Art): { x: number; y: number; width: number; height: number } => {
  const [x, y, w, h] = art.box.split(' ').map(Number)
  return { x: x - 10, y: y - 10, width: w + 20, height: h + 20 }
}

function Strokes({ art, id, wash, ink, play, at, pace, only }: { art: Art; id: string; wash?: string; ink: string; play: boolean; at: number; pace: number; only?: { ink: number[]; wash: number[] } }): React.JSX.Element {
  const inks = art.ink.map((d, i) => [d, i] as const).filter(([, i]) => !only || only.ink.includes(i))
  const washes = art.wash.map((d, i) => [d, i] as const).filter(([, i]) => !only || only.wash.includes(i))
  return (
    <>
      <defs>
        {/* Its region is the whole drawing, not the strokes' own box: a layer of one level stroke has no height, and a region of none draws nothing. */}
        <filter id={`pen${id}`} filterUnits="userSpaceOnUse" {...region(art)}>
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="3" />
          <feDisplacementMap in="SourceGraphic" scale="1.6" />
        </filter>
        <filter id={`wash${id}`} filterUnits="userSpaceOnUse" {...region(art)}>
          <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="3" seed="8" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="5" result="d" />
          <feGaussianBlur in="d" stdDeviation="0.7" />
        </filter>
      </defs>
      {/* The wash first, under the ink: a body of colour and its darker, pooled edge. */}
      {wash && washes.length > 0 && <motion.g filter={`url(#wash${id})`} style={{ mixBlendMode: 'var(--wp-blend, multiply)' as 'multiply' }}
        initial={play ? { opacity: 0, scale: 0.9 } : false} animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.9 * pace, delay: at + 0.75 * pace, ease: [0.16, 1, 0.3, 1] }}>
        {washes.map(([d, i]) => <path key={i} d={d} fill={wash} fillOpacity={0.5} stroke={wash} strokeOpacity={0.55} strokeWidth={1.4} />)}
      </motion.g>}
      {inks.length > 0 && <g filter={`url(#pen${id})`} fill="none" style={{ stroke: ink }} strokeLinecap="round" strokeLinejoin="round">
        {inks.map(([d, i]) => (
          <motion.path key={i} d={d} strokeWidth={i < art.heavy ? 1.35 : 0.85}
            initial={play ? { pathLength: 0, opacity: 0 } : false} animate={{ pathLength: 1, opacity: 1 }}
            transition={{ pathLength: { duration: 0.55 * Math.max(pace, 0.5), delay: at + Math.min(0.7, i * 0.05) * pace, ease: [0.45, 0, 0.25, 1] }, opacity: { duration: 0.05, delay: at + Math.min(0.7, i * 0.05) * pace } }} />
        ))}
      </g>}
    </>
  )
}

/**
 * Slow, uneven drift, -1 to 1: smoothed value noise in two octaves, so nothing alive on a page ever swings like a
 * pendulum or repeats on a beat. `seed` gives each moving part its own.
 */
const lattice = (i: number, seed: number): number => {
  const x = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453
  return (x - Math.floor(x)) * 2 - 1
}
const smooth = (t: number, seed: number): number => {
  const i = Math.floor(t)
  const f = t - i
  const u = f * f * (3 - 2 * f)
  return lattice(i, seed) * (1 - u) + lattice(i + 1, seed) * u
}
const drift = (t: number, seed: number): number => smooth(t, seed) * 0.7 + smooth(t * 2.3 + 11, seed + 5) * 0.3
const clamp = (n: number, low = 0, high = 1): number => Math.min(high, Math.max(low, n))
const ease = (n: number): number => (n = clamp(n), n * n * (3 - 2 * n))

/**
 * A frame loop for something that goes on living once it is drawn: it starts `settle` seconds in (the entrance done)
 * and comes in over a second and a half, so it never jumps into motion. It runs only while the window is looked at
 * (awakeFrames: hidden or behind another window, it holds), never with Reduce motion or the app's Motion off, and
 * ends with the page. `tick` is told the time it has run, how far in it has come (0 to 1) and the frame's step; told
 * 0 as it stops, it puts everything back as drawn.
 */
function useLiving(settle: number, tick: (t: number, come: number, dt: number) => void): void {
  const calm = useStill()
  const latest = useRef(tick)
  useEffect(() => void (latest.current = tick))
  useEffect(() => {
    // Still: drawn once at rest (the water's lines still waved, the rest as drawn).
    if (calm) return void latest.current(0, 0, 0)
    let t = 0
    let last = -1
    const loop = awakeFrames((now) => {
      const dt = last < 0 ? 0 : Math.min(0.05, (now - last) / 1000)
      last = now
      t += dt
      latest.current(t, ease((t - settle) / 1.5), dt)
    })
    return () => (loop.stop(), latest.current(t, 0, 0))
  }, [calm, settle])
}

/** Where a part turns from, as a CSS origin on a layer laid over the whole drawing. */
const originAt = (art: Art, [x, y]: readonly [number, number]): string => {
  const [, , w, h] = art.box.split(' ').map(Number)
  return `${((x / w) * 100).toFixed(2)}% ${((y / h) * 100).toFixed(2)}%`
}

/**
 * The parts of a drawing that move, each on a layer of its own laid exactly over the drawing, so a part moves by its
 * layer's transform and opacity alone and nothing is drawn again. `glow`: a soft light of the wash, not a stroke.
 */
/** The horizon's water strokes away from the sun's reflection: the far band (y 86 and 88) and the near one (95 and 97). */
const WAVES = [14, 15, 16, 17] as const
const FAR = new Set<number>([14, 15])
type Part = { name: string; ink?: number[]; wash?: number[]; behind?: boolean; origin?: readonly [number, number]; glow?: readonly [number, number, number] }
const range = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i)
const LIVE: Partial<Record<DrawingKind, Part[]>> = {
  // The sun's warmth behind it; the sun's reflection under it (its three streaks and the wash); each other water
  // stroke on its own, so a band can drift and one line can lift on a swell; the reeds on the bank.
  horizon: [
    { name: 'sun', behind: true, glow: [150, 74, 48], origin: [150, 74] },
    { name: 'glint', ink: [11, 12, 13], wash: [1] },
    ...WAVES.map((i) => ({ name: `wave${i}`, ink: [i] })),
    { name: 'reeds', ink: range(19, 31), origin: [44, 104] }
  ],
  // The flame and its pool of light.
  lamp: [
    { name: 'glow', wash: [1], behind: true, origin: [134, 36] },
    { name: 'flame', ink: [6], wash: [0], origin: [134, 46] }
  ],
  // The sprig moves whole, from where it is held; its drifting leaves are drawn apart (Leaves).
  sprig: [],
  // The stream between the bulbs, quieter while the sand runs down it.
  hourglass: [{ name: 'stream', ink: [6] }]
}

type Nodes = Record<string, HTMLElement | SVGSVGElement | null>
const put = (node: Element | null | undefined, transform: string, opacity?: number): void => {
  if (!(node instanceof HTMLElement || node instanceof SVGElement)) return
  node.style.transform = transform
  if (opacity !== undefined) node.style.opacity = opacity.toFixed(3)
}

/**
 * A drawing on Wrapped's page that goes on living once drawn, by its most familiar part and only that: the lamp's
 * flame flickers and glows (and leans from the pointer as it comes near), the sprig bends in the wind with a leaf
 * now and then drifting past, the water by the low sun glints (a ripple where it is clicked), its reeds sway and the
 * sun glows, the hourglass's sand runs. Small and slow, on uneven noise; moved by transform and opacity alone.
 */
function Living({ kind, wash, play, at, pace, className, ink, id }: { kind: DrawingKind; wash?: string; play: boolean; at: number; pace: number; className: string; ink: string; id: string }): React.JSX.Element {
  const art = ART[kind]
  const parts = LIVE[kind] ?? []
  const nodes = useRef<Nodes>({})
  const room = useRef<HTMLSpanElement>(null)
  const calm = useStill()
  const rest = useContext(WrapRest)
  // Drawn in full by then (the last stroke and the wash both down), and never before the page's whole entrance settles.
  const settle = Math.max(play ? at + Math.max(0.7 * pace + 0.55 * Math.max(pace, 0.5), 0.75 * pace + 0.9 * pace) + 0.2 : 0, rest)
  const pointer = useRef<{ x: number; y: number } | null>(null)
  useEffect(() => {
    if (kind !== 'lamp' || calm) return
    const move = (event: PointerEvent): void => void (pointer.current = { x: event.clientX, y: event.clientY })
    const gone = (): void => void (pointer.current = null)
    addEventListener('pointermove', move, { passive: true })
    document.documentElement.addEventListener('pointerleave', gone)
    return () => (removeEventListener('pointermove', move), document.documentElement.removeEventListener('pointerleave', gone))
  }, [kind, calm])
  const state = useRef({ flame: 0, near: 0, lean: 0, leaves: [] as Leaf[], next: -1, water: null as Water | null, wind: null as Wind | null })
  useLiving(settle, (t, come, dt) => {
    const n = nodes.current
    const s = state.current
    if (kind === 'lamp') {
      // Near the pointer the flame quickens and leans away from it, as from a breath; far off, it is its own.
      let near = 0
      let lean = 0
      const flame = n.flame
      if (pointer.current && flame && come > 0) {
        const box = flame.getBoundingClientRect()
        const [cx, cy] = [box.left + box.width * (134 / 150), box.top + box.height * (36 / 110)]
        const [dx, dy] = [cx - pointer.current.x, cy - pointer.current.y]
        near = clamp(1 - Math.hypot(dx, dy) / 150)
        lean = near * clamp(dx / 70, -1, 1)
      }
      const follow = clamp(dt * 3)
      s.near += (near - s.near) * follow
      s.lean += (lean - s.lean) * follow
      s.flame += dt * (1 + s.near * 1.3)
      const f = s.flame
      const sy = 1 + come * (0.07 * drift(f * 1.9, 1) + 0.03 * drift(f * 5.3, 2) + s.near * 0.05)
      const sx = 1 - come * 0.04 * drift(f * 2.3, 3)
      const skew = come * (2.4 * drift(f * 1.1, 4) + s.lean * 9)
      put(n.flame, `skewX(${skew.toFixed(2)}deg) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`)
      put(n.glow, `scale(${(1 + come * (0.04 * drift(f * 0.9, 6) + s.near * 0.08)).toFixed(3)})`, 1 - come * clamp(0.17 + 0.12 * drift(f * 1.4, 5) - s.near * 0.15))
    } else if (kind === 'sprig') {
      sway(s, t, come, dt, n)
      leaves(s, t, come, room.current, n)
    } else if (kind === 'horizon') {
      // The sun glows: its light breathes out and back, slow and uneven, a warmth you see without looking for it.
      const breath = 0.5 + 0.5 * drift(t * 0.16, 1)
      put(n.sun, `scale(${(1 + come * (0.04 + 0.1 * breath)).toFixed(3)})`, come * (0.55 + 0.45 * breath))
      water(s, t, come, dt, n)
      const gust = 0.55 + 0.45 * drift(t * 0.07, 7)
      put(n.reeds, `rotate(${(come * gust * (0.35 + 0.9 * drift(t * 0.21, 8))).toFixed(3)}deg)`)
    } else if (kind === 'hourglass') {
      // The sand falls at an even rate, as sand does; its grains are set unevenly, so the stream never reads as a belt.
      put(n.stream, '', 1 - come * 0.6)
      put(n.sand, `translateY(${((t * 13) % SAND).toFixed(2)}px)`, come * 0.9)
    }
  })

  // Clicked water ripples out from where it was touched, and the page stays where it is.
  const ripple = (event: React.PointerEvent<HTMLSpanElement>): void => {
    const box = room.current?.getBoundingClientRect()
    if (!box || !room.current) return
    for (const [delay, reach, strength] of [[0, 1, 0.55], [260, 0.62, 0.35]] as const) {
      const ring = document.createElement('span')
      ring.style.cssText = `position:absolute;left:${event.clientX - box.left}px;top:${event.clientY - box.top}px;width:24%;aspect-ratio:5/1;border:1px solid currentColor;border-radius:50%;pointer-events:none;opacity:0`
      room.current.append(ring)
      ring.animate([{ transform: 'translate(-50%, -50%) scale(0.12)', opacity: strength }, { transform: `translate(-50%, -50%) scale(${reach})`, opacity: 0 }], { duration: 1600, delay, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }).onfinish = () => ring.remove()
    }
  }

  const all = new Set(parts.flatMap((part) => part.ink ?? []))
  const washed = new Set(parts.flatMap((part) => part.wash ?? []))
  const base = { ink: art.ink.map((_, i) => i).filter((i) => !all.has(i)), wash: art.wash.map((_, i) => i).filter((i) => !washed.has(i)) }
  const layer = (part: Part): React.JSX.Element => (
    <svg key={part.name} ref={(node) => void (nodes.current[part.name] = node)} data-wrap-live={part.name} viewBox={art.box}
      className="pointer-events-none absolute inset-0 size-full overflow-visible" style={{ transformOrigin: part.origin ? originAt(art, part.origin) : undefined, willChange: calm ? undefined : 'transform, opacity', opacity: part.glow ? 0 : undefined }}>
      {part.glow ? (
        <>
          <defs><radialGradient id={`glow${id}`}><stop offset="0" stopColor={wash ?? 'currentColor'} stopOpacity="0.6" /><stop offset="0.45" stopColor={wash ?? 'currentColor'} stopOpacity="0.28" /><stop offset="1" stopColor={wash ?? 'currentColor'} stopOpacity="0" /></radialGradient></defs>
          <circle cx={part.glow[0]} cy={part.glow[1]} r={part.glow[2]} fill={`url(#glow${id})`} />
        </>
      ) : <Strokes art={art} id={`${id}${part.name}`} wash={wash} ink={ink} play={play} at={at} pace={pace} only={{ ink: part.ink ?? [], wash: part.wash ?? [] }} />}
    </svg>
  )
  return (
    <span ref={room} aria-hidden data-wrap-drawing={kind} className={`relative block ${className}`} style={{ color: ink }}>
      {parts.filter((part) => part.behind).map(layer)}
      <svg ref={(node) => void (nodes.current.base = node)} data-wrap-live-base viewBox={art.box} className="relative block w-full overflow-visible"
        style={kind === 'sprig' ? { transformOrigin: originAt(art, STEM[0]), willChange: calm ? undefined : 'transform' } : undefined}>
        <Strokes art={art} id={id} wash={wash} ink={ink} play={play} at={at} pace={pace} only={base} />
      </svg>
      {parts.filter((part) => !part.behind).map(layer)}
      {kind === 'sprig' && !calm && [0, 1].map((i) => (
        <svg key={i} ref={(node) => void (nodes.current[`leaf${i}`] = node)} data-wrap-leaf viewBox="0 0 20 10" className="pointer-events-none absolute top-0 left-0 w-[8%] overflow-visible" style={{ opacity: 0, willChange: 'transform, opacity' }}>
          <path d="M1 5 Q 10 -0.5, 19 5 Q 10 10.5, 1 5 Z M2 5 H 17" fill={wash ?? 'none'} fillOpacity={0.5} style={{ stroke: ink }} strokeWidth={0.7} strokeLinecap="round" />
        </svg>
      ))}
      {kind === 'hourglass' && !calm && (
        <span aria-hidden className="pointer-events-none absolute top-[51.5%] left-1/2 h-[21%] w-[4px] -translate-x-1/2 overflow-hidden" style={{ maskImage: 'linear-gradient(transparent, black 18%, black 75%, transparent)' }}>
          <span ref={(node) => void (nodes.current.sand = node)} className="absolute inset-x-0 block" style={{
            top: -SAND, bottom: 0, opacity: 0, willChange: 'transform, opacity',
            backgroundImage: 'radial-gradient(circle at 50% 50%, currentColor 0.6px, transparent 1px), radial-gradient(circle at 30% 50%, currentColor 0.5px, transparent 0.9px)',
            backgroundSize: `4px 7px, 4px 11px`, backgroundPosition: '0 0, 0.5px 3px'
          }} />
        </span>
      )}
      {kind === 'sprig' && !calm && (
        <span className="absolute inset-0 cursor-pointer" onPointerDown={() => void (state.current.wind && (state.current.wind.kick = 1))} onClick={(event) => event.stopPropagation()} />
      )}
      {kind === 'horizon' && !calm && (
        <span className="absolute top-[66%] left-[30%] h-[18%] w-[64%] cursor-pointer" onPointerDown={ripple} onClick={(event) => event.stopPropagation()} />
      )}
    </span>
  )
}

/** A water stroke's path and how to speak of its length in the units its dashes are read in (Motion's pathLength sets 1). */
type Stroke = { path: SVGPathElement; long: number; unit: number }
/** The water's running state: each stroke, how far its break has travelled, and the swell lifting a line, if one is. */
type Water = { strokes: Record<string, Stroke[]>; run: Record<number, number>; swell: { line: number; from: number; takes: number } | null; next: number }
const strokesOf = (layer: Element | null | undefined): Stroke[] => [...(layer?.querySelectorAll<SVGPathElement>('g[fill="none"] > path') ?? [])].map((path) => {
  const long = path.getTotalLength()
  return { path, long, unit: (Number(path.getAttribute('pathLength')) || long) / Math.max(long, 0.001) }
})
const dash = ({ path, unit }: Stroke, array: number[] | null, offset = 0): void => {
  path.style.strokeDasharray = array ? array.map((n) => (Math.max(0, n) * unit).toFixed(4)).join(' ') : ''
  path.style.strokeDashoffset = array ? (offset * unit).toFixed(4) : ''
}

/**
 * Water at rest, as water is: the far band of strokes drifts one way and the near band the other, slowly; along each
 * stroke a small break travels and opens and closes, so a line parts and joins again; the sun's three reflection
 * streaks shimmer, each its own length and brightness; and now and then a slow swell lifts one line and lets it down.
 * All of it on uneven noise, never on a beat; moved by the layers' transform and opacity and the strokes' dashes alone.
 * Told 0 (`come`), it puts every stroke back as drawn.
 */
/** A straight water stroke ('M x y h long') as it was drawn, kept so its ripple is laid on the same line each frame. */
const drawn = new WeakMap<SVGPathElement, [number, number, number]>()
/**
 * A wave running along a water stroke: its line bends up and down by `amp` units (a fraction of the stroke's weight
 * shows as a ripple, not a squiggle), about eleven units a crest, travelling slowly; the ends stay put, so the stroke's
 * length and its dashes hold. Told 0, the stroke is straight again.
 */
function ripple(path: SVGPathElement, t: number, amp: number, seed: number): void {
  let line = drawn.get(path)
  if (!line) {
    const m = /^M\s*([\d.-]+)\s+([\d.-]+)\s*h\s*([\d.-]+)\s*$/.exec(path.getAttribute('d') ?? '')
    if (!m) return
    drawn.set(path, (line = [Number(m[1]), Number(m[2]), Number(m[3])]))
  }
  const [x, y, long] = line
  // Still, it is water all the same: a gentle wave drawn in, never a straight rule (the owner, 27 Nov: the lines did
  // not read as water whenever nothing was moving them, Reduce motion, Motion off, or a still picture of the page).
  if (amp <= 0.001) (amp = 1.4), (t = 0)
  const steps = Math.max(6, Math.round(long / 1.5))
  const swell = 0.75 + 0.25 * drift(t * 0.2, seed)
  let d = `M${x} ${y.toFixed(2)}`
  for (let k = 1; k <= steps; k++) {
    const u = k / steps
    // Tapered at both ends, so the stroke still starts and stops on its drawn line.
    const taper = Math.sin(Math.PI * u)
    const dy = amp * swell * taper * Math.sin(((x + u * long) / 14) * 2 * Math.PI - t * 2.2 + seed)
    d += ` L${(x + u * long).toFixed(2)} ${(y + dy).toFixed(2)}`
  }
  path.setAttribute('d', d)
}

function water(s: { water: Water | null }, t: number, come: number, dt: number, n: Nodes): void {
  const w = (s.water ??= { strokes: {}, run: {}, swell: null, next: -1 })
  const of = (name: string): Stroke[] => (w.strokes[name] ??= strokesOf(n[name]))
  if (come <= 0) {
    for (const name of ['glint', ...WAVES.map((i) => `wave${i}`)]) {
      for (const one of of(name)) (dash(one, null), (one.path.style.opacity = ''), ripple(one.path, 0, 0, name.length * 7))
      put(n[name], '', 1)
    }
    return
  }
  // Every water line ripples: a small wave runs along it, so the lines read as water at a glance, not as rules.
  // Big enough to be seen: at 1 unit (about 0.3 on screen once tapered) the lines read as straight (the owner, 27 Nov).
  for (const [name, amp] of [['glint', 1.4], ...WAVES.map((i) => [`wave${i}`, i === 17 || i === 16 ? 2.2 : 2.8] as const)] as const) {
    of(name).forEach((one, i) => ripple(one.path, t, come * amp, name.length * 7 + i))
  }
  // The reflection: each streak shown at a length from half to whole about its middle, its brightness wandering.
  of('glint').forEach((one, i) => {
    const k = clamp(0.74 + 0.3 * drift(t * 0.45, 40 + i), 0.45, 1)
    const shown = one.long * (1 - come * (1 - k))
    dash(one, [shown, one.long * 2], -(one.long - shown) / 2)
    one.path.style.opacity = (1 - come * clamp(0.3 - 0.45 * drift(t * 0.8, 50 + i), 0, 0.75)).toFixed(3)
  })
  put(n.glint, '', 1 - come * clamp(0.12 + 0.12 * drift(t * 0.3, 44), 0, 0.3))
  // The two bands drift against each other, a couple of pixels each way, never in step.
  const tide = drift(t * 0.05, 31)
  // A swell now and then, every six to fourteen seconds, lifting one line and letting it down over two and a half.
  if (w.next < 0) w.next = t + 3 + Math.random() * 5
  if (!w.swell && t >= w.next) w.swell = { line: WAVES[Math.floor(Math.random() * WAVES.length)], from: t, takes: 2.2 + Math.random() * 1.2 }
  if (w.swell && t - w.swell.from > w.swell.takes) (w.swell = null, (w.next = t + 6 + Math.random() * 8))
  for (const i of WAVES) {
    const far = FAR.has(i)
    const x = (far ? 1 : -1) * 1.8 * tide + 0.6 * drift(t * 0.13, 60 + i)
    const p = w.swell?.line === i ? (t - w.swell.from) / w.swell.takes : 0
    const lift = -1.5 * Math.sin(Math.PI * clamp(p)) ** 2
    put(n[`wave${i}`], `translate(${(come * x).toFixed(2)}px, ${(come * lift).toFixed(2)}px)`, 1)
    // The break: a gap of up to three units (often none) that runs along the stroke the way its band drifts.
    const [one] = of(`wave${i}`)
    if (!one) continue
    const gap = come * 3.2 * clamp(drift(t * 0.16, 70 + i) + 0.1)
    const period = one.long * 1.7
    w.run[i] = (w.run[i] ?? Math.random() * period) + dt * (far ? 1 : -1) * (3 + 1.5 * drift(t * 0.1, 80 + i))
    const along = ((w.run[i] % period) + period) % period
    dash(one, [period - gap, gap], -along)
  }
}

/**
 * The wind on the sprig: a gust comes (a slow lean of four to six degrees from where it is held, over a second or
 * two), holds, eases back, and rests a while; each part of it a different length, so it never swings on a beat. The
 * leaves trail the stem a beat later, and each flutters a little on its own; the wash on three of them moves with
 * them. Moved by transforms alone: the whole sprig on its layer, each leaf on its own path.
 */
type Wind = { phase: 'rest' | 'lean' | 'hold' | 'back'; until: number; target: number; bend: number; speed: number; lag: number; /** A click's rustle, 1 as it is clicked, dying away. */ kick: number; leaves: { ink: SVGPathElement; wash?: SVGPathElement; at: [number, number] }[] | null }
function sway(s: { wind: Wind | null }, t: number, come: number, dt: number, n: Nodes): void {
  const w = (s.wind ??= { phase: 'rest', until: t + 0.5, target: 0, bend: 0, speed: 0, lag: 0, kick: 0, leaves: null })
  if (!w.leaves) {
    const base = n.base
    const inks = [...(base?.querySelectorAll<SVGPathElement>('g[fill="none"] > path') ?? [])]
    const washes = [...(base?.querySelectorAll<SVGPathElement>('g[filter] > path[fill]') ?? [])]
    w.leaves = inks.slice(1).map((ink, i) => {
      const { x, y } = onStem(0.08 + i * 0.09)
      const wash = washes[LEAF_WASH.indexOf(i + 1)]
      for (const one of [ink, wash]) if (one) (one.style.transformBox = 'view-box'), (one.style.transformOrigin = `${x.toFixed(1)}px ${y.toFixed(1)}px`)
      return { ink, wash, at: [x, y] }
    })
  }
  if (come <= 0) {
    put(n.base, '')
    for (const leaf of w.leaves) (leaf.ink.style.transform = ''), leaf.wash && (leaf.wash.style.transform = '')
    return
  }
  if (t >= w.until) {
    const next = { rest: 'lean', lean: 'hold', hold: 'back', back: 'rest' } as const
    w.phase = next[w.phase]
    if (w.phase === 'lean') (w.target = 4 + Math.random() * 2), (w.until = t + 1.2 + Math.random() * 1.3)
    else if (w.phase === 'hold') w.until = t + 0.8 + Math.random() * 1.4
    else if (w.phase === 'back') (w.target = 0.3 + Math.random() * 0.6), (w.until = t + 2 + Math.random() * 1.2)
    else w.until = t + 1 + Math.random() * 3
  }
  // A soft spring toward where the wind has it, a little uneven while it holds.
  const want = w.target + (w.phase === 'hold' ? 0.6 * drift(t * 0.9, 9) : 0)
  w.speed += ((want - w.bend) * 4 - w.speed * 3.2) * dt
  w.bend += w.speed * dt
  w.lag += (w.bend - w.lag) * clamp(dt * 2.2)
  put(n.base, `rotate(${(come * w.bend).toFixed(3)}deg)`)
  // A click shakes it: the stem is pushed, and every leaf rustles hard for a moment, then settles.
  if (w.kick >= 1) (w.speed += 26), (w.kick = 0.999)
  w.kick = Math.max(0, w.kick - dt * 0.9)
  const strength = clamp(Math.abs(w.bend) / 5) + 3 * w.kick
  w.leaves.forEach((leaf, i) => {
    const flutter = (0.6 + 2.2 * strength) * drift(t * (1.1 + i * 0.07), 30 + i)
    const turn = come * ((w.lag - w.bend) * (0.8 + i * 0.05) + flutter)
    leaf.ink.style.transform = `rotate(${turn.toFixed(2)}deg)`
    if (leaf.wash) leaf.wash.style.transform = leaf.ink.style.transform
  })
}

/** One period of the sand's grains (both their spacings, 7 and 11, fit it whole), so the stream runs on without a seam. */
const SAND = 77

/** A leaf blown past the sprig: when it set off, how long it takes across, how high, which way it turns. */
type Leaf = { from: number; takes: number; y: number; turn: number; seed: number }
/**
 * Now and then a leaf comes in on the wind at the drawing's left, drifts across, tumbling a little, and goes out at
 * its right, fading in and out at the edges; never more than two at once.
 */
function leaves(s: { leaves: Leaf[]; next: number }, t: number, come: number, room: HTMLElement | null, n: Nodes): void {
  if (!room) return
  if (s.next < 0) s.next = t + 2.5 + Math.random() * 2
  if (come > 0.5 && t >= s.next && s.leaves.length < 2) {
    s.leaves.push({ from: t, takes: 7 + Math.random() * 3.5, y: 0.15 + Math.random() * 0.55, turn: Math.random() < 0.5 ? -1 : 1, seed: Math.floor(Math.random() * 100) })
    s.next = t + 4.5 + Math.random() * 5
  }
  s.leaves = s.leaves.filter((leaf) => t - leaf.from < leaf.takes)
  const [w, h] = [room.offsetWidth, room.offsetHeight]
  for (let i = 0; i < 2; i++) {
    const leaf = s.leaves[i]
    const node = n[`leaf${i}`]
    if (!leaf) {
      put(node, 'none', 0)
      continue
    }
    const p = (t - leaf.from) / leaf.takes
    const x = (-0.14 + 1.24 * p) * w
    const y = (leaf.y + 0.1 * p) * h + 7 * drift(t * 0.45, leaf.seed)
    const spin = leaf.turn * p * 140 + 30 * drift(t * 0.35, leaf.seed + 3)
    put(node, `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${spin.toFixed(1)}deg)`, come * 0.85 * ease(p / 0.16) * ease((1 - p) / 0.16))
  }
}

/**
 * The small ink gull on the foot's horizon, the run's progress. At rest it flies as a gull does: a run of three to six
 * beats at about three a second, each a quick, strong downstroke (two fifths of the beat) and a slower recovery, the
 * body lifting a hair on each downstroke; then a glide of two to six seconds, wings held a little raised, the body
 * sinking slowly; now and then a slight bank, one way, and level again. Never a sine flap, never on a count. As a page
 * turns (`beat` changes, with `play`) it keeps flying and a short run carries it to its place; nothing pauses it. Still with Reduce motion or Motion off.
 */
export function Gull({ beat, play, color, rest }: { beat: number; play: boolean; color: string; /** Seconds after a turn (or the opening) before it may move: the page has landed and its accent is done. */ rest: number }): React.JSX.Element {
  const body = useRef<SVGSVGElement>(null)
  const left = useRef<SVGPathElement>(null)
  const right = useRef<SVGPathElement>(null)
  const state = useRef<Flight>({ beats: 0, glide: 1.5 + Math.random() * 2, p: 0, period: 0.33, wing: GLIDE, y: 0, vy: 0, bank: 0, banking: 0, nextBank: 4 + Math.random() * 6, beat, asked: false })
  useEffect(() => {
    // A page turned: it keeps flying, and a short run of beats carries it to its place. It never stops for a turn.
    if (state.current.beat !== beat && play) state.current.asked = true
    state.current.beat = beat
  }, [beat, play, rest])
  // Its life comes in once, after the opening; a turn never holds it or starts it afresh.
  const [settle] = useState(rest)
  useLiving(settle, (t, come, dt) => {
    const s = state.current
    const awake = come
    let target = GLIDE + 1.2 * drift(t * 0.35, 23)
    if (s.beats > 0) {
      // One beat: a quick, strong downstroke (two fifths of it), then a slower recovery up.
      s.p += dt / s.period
      if (s.p >= 1) {
        s.p -= 1
        s.beats -= 1
        s.period = 0.3 + Math.random() * 0.06
        if (s.beats === 0) s.glide = 2 + Math.random() * 4
      }
      const down = s.p < DOWN
      target = down ? UP + (LOW - UP) * inOut(s.p / DOWN) : LOW + (UP - LOW) * sineInOut((s.p - DOWN) / (1 - DOWN))
      s.wing = target
      // Each downstroke lifts the body a hair; the recovery lets it settle a little.
      s.vy += (down ? -7 : 2.2) * dt
    } else {
      // The glide: wings eased to a slightly raised hold, the body sinking slowly, until the next run of three to six.
      s.wing += (target - s.wing) * clamp(dt * 3)
      s.vy += 0.5 * dt
      s.glide -= dt
      // A page turned: a short run of three carries it to its place, beside a living drawing too.
      if (s.asked) (s.asked = false), (s.glide = 0), (s.beats = 3), (s.p = fromHold(s.wing))
      // A run begins from where the wings are, on the way up into its first downstroke: never a snap to the top.
      else if (s.glide <= 0) (s.beats = 3 + Math.floor(Math.random() * 4)), (s.p = fromHold(s.wing))
    }
    s.vy *= 1 - clamp(dt * 2.5)
    s.y = clamp(s.y + s.vy * dt, -1.6, 1.6)
    if (Math.abs(s.y) >= 1.6) s.vy = 0
    // Now and then it banks a little, one way, and levels again.
    s.nextBank -= dt
    if (s.nextBank <= 0) (s.banking = (Math.random() < 0.5 ? -1 : 1) * (1.5 + Math.random() * 2.5)), (s.nextBank = 5 + Math.random() * 8)
    else if (s.nextBank < 3.5) s.banking = 0
    s.bank += (s.banking - s.bank) * clamp(dt * 1.2)
    const wing = awake * s.wing
    left.current?.setAttribute('transform', `rotate(${wing.toFixed(2)} 12 7)`)
    right.current?.setAttribute('transform', `rotate(${(-wing).toFixed(2)} 12 7)`)
    put(body.current, `translateY(${(awake * s.y).toFixed(2)}px) rotate(${(awake * s.bank).toFixed(2)}deg)`)
  })
  return (
    <svg ref={body} data-wrap-gull viewBox="0 0 24 12" className="absolute -top-[3px] -left-[11px] h-[12px] w-[22px] overflow-visible">
      <g fill="none" style={{ stroke: color }} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
        <path ref={left} d="M2 7 Q 7 2, 12 7" />
        <path ref={right} d="M12 7 Q 17 2, 22 7" />
      </g>
    </svg>
  )
}

/** The gull's flight: beats left in this run, the glide's time left, where it is in a beat and how long the beat is,
 * the wings' angle, the body's height and its drift, and its bank. */
type Flight = { beats: number; glide: number; p: number; period: number; wing: number; y: number; vy: number; bank: number; banking: number; nextBank: number; beat: number; asked: boolean }
/** Wing angles (up is positive): the top of a beat, its bottom, the glide's hold; and the downstroke's share of a beat. */
const [UP, LOW, GLIDE, DOWN] = [11, -9, 3, 0.4]
const inOut = (n: number): number => (n = clamp(n), n < 0.5 ? 2 * n * n : 1 - (-2 * n + 2) ** 2 / 2)
const sineInOut = (n: number): number => -(Math.cos(Math.PI * clamp(n)) - 1) / 2
/** Where in a beat's recovery the wings stand at `wing`, so a run of beats starts from the glide's hold without a jump. */
const fromHold = (wing: number): number => DOWN + (1 - DOWN) * (Math.acos(1 - 2 * clamp((wing - LOW) / (UP - LOW))) / Math.PI)

/** The sprig's stem, a cubic curve, and the point and heading at `t` along it. */
const STEM = [[20, 100], [50, 84], [96, 56], [146, 16]] as const
const onStem = (t: number): { x: number; y: number; angle: number } => {
  const [a, b, c, d] = STEM
  const u = 1 - t
  const x = u ** 3 * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t ** 3 * d[0]
  const y = u ** 3 * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t ** 3 * d[1]
  const dx = 3 * u * u * (b[0] - a[0]) + 6 * u * t * (c[0] - b[0]) + 3 * t * t * (d[0] - c[0])
  const dy = 3 * u * u * (b[1] - a[1]) + 6 * u * t * (c[1] - b[1]) + 3 * t * t * (d[1] - c[1])
  return { x, y, angle: Math.atan2(dy, dx) }
}
/** Leaves set alternately along the stem, each a pointed oval leaning forward from its stalk, smaller toward the tip. */
const sprig = (): string[] => Array.from({ length: 10 }, (_, i) => {
  const { x, y, angle } = onStem(0.08 + i * 0.09)
  const lean = angle + (i % 2 ? -0.75 : 0.75)
  const [long, wide] = [19 - i * 0.9, 5 - i * 0.22]
  const [dx, dy, px, py] = [Math.cos(lean), Math.sin(lean), -Math.sin(lean), Math.cos(lean)]
  const [mx, my] = [x + (dx * long) / 2, y + (dy * long) / 2]
  const f = (n: number): string => n.toFixed(1)
  return `M${f(x)} ${f(y)} Q${f(mx + px * wide)} ${f(my + py * wide)} ${f(x + dx * long)} ${f(y + dy * long)} Q${f(mx - px * wide)} ${f(my - py * wide)} ${f(x)} ${f(y)}`
})
/** The leaves (indices into sprig()) the green wash is laid on. */
const LEAF_WASH = [1, 4, 7]

/** Each drawing: its box, its ink strokes (the first `heavy` drawn a little heavier) and its wash. */
type Art = { box: string; heavy: number; ink: string[]; wash: string[] }
const ART: Record<DrawingKind, Art> = {
  // A low sun over still water, a bank of grass in front: the drawing the book opens and closes on.
  horizon: {
    box: '0 0 240 120', heavy: 2,
    ink: [
      'M14 78 C 60 77.4, 118 78.6, 232 77.8',
      'M128 78 A 22 22 0 0 1 172 78',
      'M150 48 V 38', 'M133 54 L 126 47', 'M167 54 L 174 47', 'M123 67 L 114 63', 'M177 67 L 186 63',
      'M170 78 C 186 74, 200 73, 222 77.4', 'M30 78 C 40 75.5, 52 75.5, 62 77.8',
      'M58 46 c 3 -7 13 -8 17 -2 c 3 -6 13 -6 15 1 c 6 -1 9 4 6 7 h -42 c -3 -3 0 -7 4 -6 z',
      'M182 40 c 2 -5 10 -6 13 -1 c 3 -3 9 -2 10 2 h -25 z',
      'M136 85 h 28', 'M140 91 h 20', 'M145 97 h 10', 'M78 86 h 34', 'M184 88 h 30', 'M96 95 h 22', 'M196 97 h 18',
      'M6 116 C 30 96, 64 90, 98 98 C 120 104, 140 112, 164 117',
      'M26 104 l -2 -10', 'M30 102 l 1 -12', 'M35 101 l 3 -9', 'M44 98 l -1 -11', 'M48 97 l 2 -8', 'M58 96 l 0 -9', 'M64 96 l 3 -8', 'M84 97 l 1 -9',
      'M40 99 C 39 88, 41 80, 44 72', 'M44 72 c -3 -1 -4 -4 -2 -6 c 2 2 3 4 2 6', 'M41 84 c -4 -1 -6 -4 -5 -6 c 3 1 5 3 5 6', 'M53 96 C 54 86, 56 80, 60 75', 'M60 75 c -2 -2 -2 -5 0 -6 c 2 1 2 4 0 6'
    ],
    wash: ['M128 78 A 22 22 0 0 1 172 78 Z', 'M138 86 h 24 v 2 h -24 z']
  },
  quill: {
    box: '0 0 130 140', heavy: 3,
    ink: [
      'M32 100 C 32 92, 42 88, 62 88 C 82 88, 92 92, 92 100 L 94 124 C 94 131, 30 131, 30 124 Z',
      'M50 88 L 50 79 L 74 79 L 74 88', 'M48 79 C 48 75.5, 76 75.5, 76 79',
      'M62 84 C 72 60, 88 32, 108 8',
      'M108 8 C 90 18, 76 38, 70 60 C 76 50, 84 46, 88 40 C 96 30, 103 20, 108 8',
      'M100 18 l -9 2', 'M96 25 l -10 3', 'M92 32 l -10 4', 'M88 39 l -9 5', 'M83 46 l -7 5',
      'M24 131 h 78', 'M30 134 h 10', 'M48 134 h 22', 'M80 134 h 14',
      'M38 104 C 46 101, 78 101, 86 104'
    ],
    wash: ['M33 101 C 34 94, 44 91, 62 91 C 80 91, 90 94, 91 101 L 93 123 C 93 129, 31 129, 31 123 Z']
  },
  lamp: {
    box: '0 0 150 110', heavy: 2,
    ink: [
      'M22 72 C 20 58, 50 52, 72 54 C 92 56, 106 62, 122 54 L 132 50 C 127 60, 116 68, 102 72 C 90 78, 42 82, 22 72 Z',
      'M22 68 C 8 64, 8 48, 24 52',
      'M52 78 L 48 90 L 92 90 L 84 76', 'M42 92 h 56',
      'M64 54 C 64 46, 80 46, 80 54', 'M72 46 v -4',
      'M132 46 C 126 38, 129 30, 134 22 C 138 30, 142 38, 136 46 Z',
      'M30 96 h 80', 'M60 99 h 26'
    ],
    wash: ['M135 44 C 130 38, 131 32, 134 26 C 137 32, 140 38, 136 44 Z', 'M134 36 m -16 0 a 16 16 0 1 0 32 0 a 16 16 0 1 0 -32 0']
  },
  books: {
    box: '0 0 170 120', heavy: 3,
    ink: [
      'M14 96 L 150 96 L 150 110 L 14 110 Z', 'M24 80 L 140 82 L 138 96 L 22 95 Z', 'M32 64 L 132 60 L 134 76 L 34 80 Z',
      'M30 96 v 14', 'M134 96 v 14', 'M40 81 l -1 14', 'M122 82 l -1 14', 'M46 63 l 1 16', 'M118 61 l 1 16',
      'M70 100 h 24', 'M66 86 h 22', 'M70 68 h 26',
      'M120 60 C 128 44, 140 36, 156 32', 'M128 48 c 4 -6 12 -6 14 -2 c -4 4 -10 4 -14 2', 'M138 40 c 2 -7 10 -9 14 -6 c -3 5 -9 7 -14 6',
      'M8 114 h 150'
    ],
    wash: ['M25 81 L 139 83 L 137 95 L 23 94 Z']
  },
  sprig: {
    box: '0 0 160 110', heavy: 1,
    ink: ['M20 100 C 50 84, 96 56, 146 16', ...sprig()],
    // The wash laid on three of the leaves themselves, so it moves with them and never floats beside them.
    wash: LEAF_WASH.map((i) => sprig()[i])
  },
  hourglass: {
    box: '0 0 120 140', heavy: 4,
    ink: [
      'M28 14 h 64', 'M28 126 h 64', 'M34 14 v 112', 'M86 14 v 112',
      'M42 20 C 42 48, 57 60, 60 70 C 63 60, 78 48, 78 20 Z', 'M42 120 C 42 92, 57 80, 60 70 C 63 80, 78 92, 78 120 Z',
      'M60 72 v 30', 'M26 10 h 68', 'M26 130 h 68'
    ],
    wash: ['M46 120 C 49 105, 56 101, 60 99 C 64 101, 71 105, 74 120 Z', 'M52 40 C 54 50, 58 56, 60 60 C 62 56, 66 50, 68 40 Z']
  }
}

/** A small fixed tilt from a word, so a stamp lands the same way every time it is drawn. */
const lean = (word: string, spread: number): number => {
  let h = 7
  for (const one of word) h = (h * 31 + one.charCodeAt(0)) >>> 0
  return ((h % 1000) / 1000 - 0.5) * spread
}

/** A rubber date stamp (NOV 26): an inked box, a little crooked, its ink a little thin in one corner. */
export function DateStamp({ label, color, className = '', thump }: { label: string; color: string; className?: string; /** Pressed onto the page this many seconds in: it comes down from a little above, larger, and lands hard. */ thump?: number }): React.JSX.Element {
  const tilt = lean(label, 9)
  return (
    <motion.span aria-hidden data-wrap-date className={`inline-grid place-items-center px-[0.5em] py-[0.15em] text-[0.72em] font-bold tracking-[0.18em] uppercase ${className}`}
      style={{
        color, border: `1.5px solid color-mix(in srgb, ${color} 78%, transparent)`, borderRadius: '3px 4px 2px 5px',
        background: `radial-gradient(ellipse at 35% 45%, color-mix(in srgb, ${color} 12%, transparent), transparent 70%)`,
        textShadow: `0.35px 0.25px 0.5px color-mix(in srgb, ${color} 50%, transparent)`
      }}
      initial={thump === undefined ? false : { opacity: 0, scale: 1.5, rotate: tilt - 4 }} animate={{ opacity: 0.88, scale: 1, rotate: tilt }}
      transition={{ type: 'spring', stiffness: 760, damping: 30, mass: 0.8, delay: thump ?? 0, opacity: { duration: 0.08, delay: thump ?? 0 } }}>{label}</motion.span>
  )
}

