import { createContext, useContext, useEffect, useId, useRef, type CSSProperties, type ReactNode } from 'react'
import { animate, motion, useMotionValue, useTransform } from 'motion/react'
import { num } from '../../../../main/dates'
import { awakeFrames, useStill } from '@/lib/motion'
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

/** How a piece lands: a short drop with weight, settling on a soft spring; never a bounce back past its place. */
const LAND = { type: 'spring', stiffness: 170, damping: 22, mass: 1.1 } as const

/** Something set on the page at `at` seconds after the page shows: lowered onto it from a hair above. */
export function Arrive({ play, at: when = 0, children, className, style, rise = 10 }: { play: boolean; at?: number; children: ReactNode; className?: string; style?: CSSProperties; rise?: number }): React.JSX.Element {
  const pace = useContext(WrapPace)
  const at = when * pace
  const land = pace < 1 ? { type: 'spring', stiffness: 420, damping: 36 } as const : LAND
  return (
    <motion.div className={className} style={style}
      initial={play ? { opacity: 0, y: -rise, scale: rise ? 1.015 : 1 } : false}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ ...land, delay: at, opacity: { duration: 0.35 * Math.max(pace, 0.6), delay: at, ease: 'easeOut' } }}>
      {children}
    </motion.div>
  )
}

/**
 * A line copied out in the pen's hand, word by word in the rhythm it would be written, starting at `at`. The words are
 * there from the first frame for a screen reader; only their ink comes in.
 */
export function Hand({ text, play, at: when = 0, className = '', style }: { text: string; play: boolean; at?: number; className?: string; style?: CSSProperties }): React.JSX.Element {
  const pace = useContext(WrapPace)
  const at = when * pace
  const words = text.split(/(\s+)/)
  // A longer line is written a little faster per word, so no line takes more than about two seconds (at its pace).
  const step = Math.min(0.07, (pace < 1 ? 1.2 : 1.8) / Math.max(1, words.length / 2)) * pace
  let n = 0
  return (
    <p data-wrap-hand className={`m-0 ${className}`} style={{ fontFamily: TYPE.hand, color: `var(--wp-ink, ${PAPER.ink})`, ...style }} aria-label={text}>
      {words.map((word, i) => /\s/.test(word) ? word : (
        <motion.span key={i} aria-hidden className="inline-block" initial={play ? { opacity: 0, y: 1.5, filter: 'blur(1.2px)' } : false}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ duration: pace < 1 ? 0.2 : 0.28, delay: at + n++ * step, ease: 'easeOut' }}>{word}</motion.span>
      ))}
    </p>
  )
}

/** A number counted up into place once, as the page shows it; at rest it is simply the number. */
export function Roll({ n, play, at: when = 0.3 }: { n: number; play: boolean; at?: number }): React.JSX.Element {
  const pace = useContext(WrapPace)
  const at = when * pace
  const value = useMotionValue(play ? 0 : n)
  const shown = useTransform(value, (v) => num(Math.round(v)))
  useEffect(() => {
    if (!play) return void value.set(n)
    const run = animate(value, n, { duration: Math.min(1.4, 0.5 + Math.log10(n + 1) * 0.3) * Math.max(pace, 0.5), delay: at, ease: [0.16, 1, 0.3, 1] })
    return () => run.stop()
  }, [n, play, at, pace, value])
  return <motion.span aria-label={num(n)} className="tabular-nums">{shown}</motion.span>
}

/**
 * A drop cap as an old printed book opens a chapter: the first letter of the paragraph itself, set large in red and
 * sunk three lines into the text, which runs on beside it ("Y" then "ou kept…"). A faint cut vine in the same red
 * curls behind its foot, as a woodcut initial has; no box round it.
 */
export function DropCap({ letter, play, at: when = 0 }: { letter: string; wash?: string; play: boolean; at?: number }): React.JSX.Element {
  const at = when * useContext(WrapPace)
  return (
    <motion.span aria-hidden data-wrap-dropcap className="relative isolate float-left mt-[0.06em] mr-[0.1em] -ml-[0.04em] text-[4.6em] leading-[0.82] font-bold"
      initial={play ? { opacity: 0, y: -6 } : false} animate={{ opacity: 1, y: 0 }} transition={{ ...LAND, delay: at }}
      style={{ fontFamily: TYPE.serif, color: RED, fontVariationSettings: "'SOFT' 0, 'WONK' 1, 'opsz' 144", textShadow: `0.015em 0.02em 0 color-mix(in srgb, ${RED} 35%, var(--wp-page, ${PAPER.page}))` }}>
      <svg aria-hidden viewBox="0 0 60 60" className="pointer-events-none absolute top-[0.18em] -left-[0.12em] -z-10 size-[0.72em] overflow-visible" fill="none" style={{ stroke: RED }} strokeWidth="1" strokeLinecap="round" opacity="0.32">
        <path d="M6 54 C 4 36, 14 24, 30 22 C 44 20, 52 10, 48 4" />
        <path d="M30 22 C 24 16, 26 8, 34 6 M18 30 C 10 28, 8 20, 14 16 M42 16 C 48 18, 54 14, 54 8 M12 44 C 4 44, 2 36, 8 34" />
        <path d="M34 6 q -1 4 -4 5 M14 16 q 2 3 1 6 M54 8 q -3 1 -5 -1 M8 34 q 3 1 3 4" strokeWidth="2" />
      </svg>
      {letter}
    </motion.span>
  )
}

/** The page's own inks where Wrapped sets them (its paper follows the app's light or dark), the cream page's elsewhere. */
const RED = `var(--wp-red, ${PAPER.red})`
const RULE = `var(--wp-rule, ${PAPER.rule})`

/** A fine printer's rule with a lozenge at its middle, between parts of a page. */
export function Ornament({ className = '' }: { className?: string }): React.JSX.Element {
  return (
    <svg aria-hidden viewBox="0 0 120 8" className={`block h-[0.6em] w-[7em] ${className}`}>
      <path d="M2 4 H52 M68 4 H118" style={{ stroke: RULE }} strokeWidth="0.8" />
      <path d="M60 0.5 L64 4 L60 7.5 L56 4 Z" style={{ fill: RULE }} />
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
function Strokes({ art, id, wash, ink, play, at, pace, only }: { art: Art; id: string; wash?: string; ink: string; play: boolean; at: number; pace: number; only?: { ink: number[]; wash: number[] } }): React.JSX.Element {
  const inks = art.ink.map((d, i) => [d, i] as const).filter(([, i]) => !only || only.ink.includes(i))
  const washes = art.wash.map((d, i) => [d, i] as const).filter(([, i]) => !only || only.wash.includes(i))
  return (
    <>
      <defs>
        <filter id={`pen${id}`} x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="3" />
          <feDisplacementMap in="SourceGraphic" scale="1.6" />
        </filter>
        <filter id={`wash${id}`} x="-15%" y="-15%" width="130%" height="130%">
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
    if (calm) return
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
type Part = { name: string; ink?: number[]; wash?: number[]; behind?: boolean; origin?: readonly [number, number]; glow?: readonly [number, number, number] }
const range = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i)
const LIVE: Partial<Record<DrawingKind, Part[]>> = {
  // The sun's warmth behind it; the water's strokes in two sets that catch the light by turns; the reeds on the bank.
  horizon: [
    { name: 'sun', behind: true, glow: [150, 74, 34], origin: [150, 74] },
    { name: 'water', ink: [11, 13, 15, 17], wash: [1] },
    { name: 'water2', ink: [12, 14, 16] },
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
  // Drawn in full by then: the last stroke and the wash both down.
  const settle = play ? at + Math.max(0.7 * pace + 0.55 * Math.max(pace, 0.5), 0.75 * pace + 0.9 * pace) + 0.2 : 0
  const pointer = useRef<{ x: number; y: number } | null>(null)
  useEffect(() => {
    if (kind !== 'lamp' || calm) return
    const move = (event: PointerEvent): void => void (pointer.current = { x: event.clientX, y: event.clientY })
    const gone = (): void => void (pointer.current = null)
    addEventListener('pointermove', move, { passive: true })
    document.documentElement.addEventListener('pointerleave', gone)
    return () => (removeEventListener('pointermove', move), document.documentElement.removeEventListener('pointerleave', gone))
  }, [kind, calm])
  const state = useRef({ flame: 0, near: 0, lean: 0, leaves: [] as Leaf[], next: -1 })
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
      // The wind comes and goes in gusts; the sprig bends with it from where it is held and comes back.
      const gust = 0.55 + 0.45 * drift(t * 0.06, 7)
      put(n.base, `rotate(${(come * gust * (1.1 * drift(t * 0.17, 1) + 0.3 * drift(t * 0.55, 2))).toFixed(3)}deg)`)
      leaves(s, t, come, room.current, n)
    } else if (kind === 'horizon') {
      put(n.sun, `scale(${(1 + come * 0.03 * drift(t * 0.09, 2)).toFixed(3)})`, come * (0.62 + 0.3 * drift(t * 0.11, 1)))
      put(n.water, `translateX(${(come * 1.1 * drift(t * 0.22, 3)).toFixed(2)}px)`, 1 - come * (0.24 + 0.2 * drift(t * 0.5, 4)))
      put(n.water2, `translateX(${(come * 1.1 * drift(t * 0.2, 5)).toFixed(2)}px)`, 1 - come * (0.24 + 0.2 * drift(t * 0.47, 6)))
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
          <defs><radialGradient id={`glow${id}`}><stop offset="0" stopColor={wash ?? 'currentColor'} stopOpacity="0.32" /><stop offset="1" stopColor={wash ?? 'currentColor'} stopOpacity="0" /></radialGradient></defs>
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
      {kind === 'horizon' && !calm && (
        <span className="absolute top-[66%] left-[30%] h-[18%] w-[64%] cursor-pointer" onPointerDown={ripple} onClick={(event) => event.stopPropagation()} />
      )}
    </span>
  )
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
 * The small ink gull on the foot's horizon, the run's progress. At rest it keeps flying: a few slow, easy wing beats,
 * then a glide with its wings held a little up, never on a beat you could count. As a page turns (`beat` changes,
 * with `play`) it gives one full beat as it flies to its new place. Still with Reduce motion or Motion off.
 */
export function Gull({ beat, play, color }: { beat: number; play: boolean; color: string }): React.JSX.Element {
  const body = useRef<SVGSVGElement>(null)
  const left = useRef<SVGPathElement>(null)
  const right = useRef<SVGPathElement>(null)
  const state = useRef({ phase: 0, push: 0, beat })
  useEffect(() => {
    if (state.current.beat !== beat && play) state.current.push = 1
    state.current.beat = beat
  }, [beat, play])
  useLiving(0, (t, come, dt) => {
    const s = state.current
    // Beating or gliding, by a slow wander: a bout of a few beats, then a glide, its length never the same.
    const flying = ease((drift(t * 0.13, 21) + 0.15) * 2.2)
    s.push = Math.max(0, s.push - dt * 1.1)
    const strength = Math.max(flying * 0.75, s.push)
    s.phase += dt * Math.PI * 2 * (0.85 + 0.25 * drift(t * 0.3, 22)) * (0.35 + 0.65 * strength)
    // Wings up is positive: a beat swings them about 9 degrees up and down; a glide holds them a little up.
    const wing = come * (strength * 9 * Math.sin(s.phase) + (1 - strength) * (3 + 1.5 * drift(t * 0.4, 23)))
    left.current?.setAttribute('transform', `rotate(${wing.toFixed(2)} 12 7)`)
    right.current?.setAttribute('transform', `rotate(${(-wing).toFixed(2)} 12 7)`)
    put(body.current, `translateY(${(come * (strength * 0.7 * Math.cos(s.phase) + 0.5 * drift(t * 0.25, 24))).toFixed(2)}px)`)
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
const berry = (t: number, off: number): string => {
  const { x, y, angle } = onStem(t)
  const [bx, by] = [x + Math.cos(angle + Math.PI / 2) * off, y + Math.sin(angle + Math.PI / 2) * off]
  return `M${(bx - 3).toFixed(1)} ${by.toFixed(1)} a 3 3 0 1 0 6 0 a 3 3 0 1 0 -6 0`
}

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
    wash: [berry(0.3, 6), berry(0.55, -6), berry(0.78, 5)]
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
export function DateStamp({ label, color, className = '' }: { label: string; color: string; className?: string }): React.JSX.Element {
  return (
    <span aria-hidden data-wrap-date className={`inline-grid place-items-center px-[0.5em] py-[0.15em] text-[0.72em] font-bold tracking-[0.18em] uppercase ${className}`}
      style={{
        color, border: `1.5px solid color-mix(in srgb, ${color} 78%, transparent)`, borderRadius: '3px 4px 2px 5px',
        background: `radial-gradient(ellipse at 35% 45%, color-mix(in srgb, ${color} 12%, transparent), transparent 70%)`,
        opacity: 0.88, transform: `rotate(${lean(label, 9).toFixed(1)}deg)`,
        textShadow: `0.35px 0.25px 0.5px color-mix(in srgb, ${color} 50%, transparent)`
      }}>{label}</span>
  )
}

/**
 * An inked ring round the page's one key figure, pressed on the page like a stamp, with what it counts set small
 * under it: never a number standing alone.
 */
export function InkStamp({ n, says, color, play, at: when = 0.5 }: { n: number; says: string; color: string; play: boolean; at?: number }): React.JSX.Element {
  const at = when * useContext(WrapPace)
  return (
    <motion.span data-wrap-stamp className="inline-flex flex-col items-center" initial={play ? { opacity: 0, scale: 1.3, y: -4 } : false} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 520, damping: 22, delay: at }}>
      <span className="relative grid size-[3.1em] place-items-center text-[1.1em] font-bold tabular-nums"
        style={{ color, background: `radial-gradient(circle at 38% 32%, color-mix(in srgb, ${color} 14%, transparent), transparent 60%)`, borderRadius: '50%', transform: `rotate(${lean(says, 16).toFixed(1)}deg)` }}>
        {/* The ring, inked round as the stamp lands. */}
        <svg aria-hidden viewBox="0 0 40 40" className="absolute inset-0 size-full -rotate-90 overflow-visible">
          <motion.circle cx="20" cy="20" r="18.6" fill="none" style={{ stroke: color }} strokeWidth="1.5" strokeLinecap="round" opacity={0.85}
            initial={play ? { pathLength: 0 } : false} animate={{ pathLength: 1 }} transition={{ duration: 0.32, delay: at + 0.06, ease: [0.45, 0, 0.25, 1] }} />
          <circle cx="20" cy="20" r="16.4" fill="none" style={{ stroke: color }} strokeWidth="3" opacity={0.1} />
        </svg>
        <span className="relative">{num(n)}</span>
      </span>
      <span className="mt-[0.35em] text-[0.58em] font-bold tracking-[0.16em] whitespace-nowrap uppercase" style={{ color }}>{says}</span>
    </motion.span>
  )
}
