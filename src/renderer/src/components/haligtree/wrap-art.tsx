import { createContext, useContext, useEffect, useId, type CSSProperties, type ReactNode } from 'react'
import { animate, motion, useMotionValue, useTransform } from 'motion/react'
import { num } from '../../../../main/dates'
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
export function Drawing({ kind, wash, play, at: when = 0.4, className = '', ink = PAPER.ink }: { kind: DrawingKind; wash?: string; play: boolean; at?: number; className?: string; /** Another ink: `currentColor` takes the page's own (Wrapped's dark paper). */ ink?: string }): React.JSX.Element {
  const id = useId().replace(/:/g, '')
  const pace = useContext(WrapPace)
  const at = when * pace
  const art = ART[kind]
  return (
    <svg aria-hidden data-wrap-drawing={kind} viewBox={art.box} className={`block overflow-visible ${className}`}>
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
      {wash && <motion.g filter={`url(#wash${id})`} style={{ mixBlendMode: 'var(--wp-blend, multiply)' as 'multiply' }}
        initial={play ? { opacity: 0, scale: 0.9 } : false} animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.9 * pace, delay: at + 0.75 * pace, ease: [0.16, 1, 0.3, 1] }}>
        {art.wash.map((d, i) => <path key={i} d={d} fill={wash} fillOpacity={0.5} stroke={wash} strokeOpacity={0.55} strokeWidth={1.4} />)}
      </motion.g>}
      <g filter={`url(#pen${id})`} fill="none" style={{ stroke: ink }} strokeLinecap="round" strokeLinejoin="round">
        {art.ink.map((d, i) => (
          <motion.path key={i} d={d} strokeWidth={i < art.heavy ? 1.35 : 0.85}
            initial={play ? { pathLength: 0, opacity: 0 } : false} animate={{ pathLength: 1, opacity: 1 }}
            transition={{ pathLength: { duration: 0.55 * Math.max(pace, 0.5), delay: at + Math.min(0.7, i * 0.05) * pace, ease: [0.45, 0, 0.25, 1] }, opacity: { duration: 0.05, delay: at + Math.min(0.7, i * 0.05) * pace } }} />
        ))}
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
const ART: Record<DrawingKind, { box: string; heavy: number; ink: string[]; wash: string[] }> = {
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
