import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { animate, motion, useMotionTemplate, useMotionValue, useTransform, type TargetAndTransition, type Transition } from 'motion/react'
import { EASE, still } from '@/lib/motion'
import { paper as paperSound, stamp as stampSound } from '@/lib/sound'
import { barsOf, issueOf, SPAN_INK } from '@/lib/share-card'
import { dayjs, num, plural } from '../../../../main/dates'
import { TYPE } from './wrap-look'
import { Avatar } from './avatar'
import { RollText } from './wrap-art'
import { useTilt } from './tilt'
import { useFaceDetail, useFaceFocus, useFramed } from '@/lib/face-focus'

/**
 * The digest as a series of printed things (work list 244, Studio/research/digest-244-plan.md, from the owner's board in
 * Studio/ui references): every digest a numbered issue, each span its own object. The week a postage stamp (Kokuro
 * 1995, Kitsune 46c, Gatuno 81, Side Step '26, Japan 100), the month a museum ticket with its stub (MUMO, Magritte,
 * Rijksmuseum, Louvre excursion, LUCK N-198), the year a cassette and a sheet of its twelve month tickets (the NCT sheet,
 * Mix Tape, Stone Temple Pilots, GK.DSN). Two inks an issue: the paper's and the span's cloth.
 *
 * Every motion here is a real-world one (set down, pressed, slid, risen, hung, drawn along a line), a transform or a
 * fade only, after the page has landed; with Reduce motion or Motion off (`at` undefined) each thing is simply there.
 */

type Period = 'week' | 'month' | 'year'
/** The paper a printed thing is on, and the ink it is printed in: the same in light and dark, as a real one is. */
const PRINT = { paper: '#f7f1e3', ink: '#221d1a', quiet: '#6f655a' } as const
const clothInk = (period: Period): string => SPAN_INK[period]

/** "'26" */
const yearMark = (from: string): string => `’${dayjs(from).format('YY')}`

/** A once-only sound at a moment of the page's motion (the thump of a postmark, a strip of paper sliding). */
function useCue(at: number | undefined, play: () => void): void {
  useEffect(() => {
    if (at === undefined || still()) return
    const cue = window.setTimeout(play, at * 1000)
    return () => clearTimeout(cue)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
}

/** Set down on the page: from a little above and a touch larger, landing in 300 ms. `at` undefined: simply there. */
const setDown = (at: number | undefined): { initial: false | TargetAndTransition; animate: TargetAndTransition; transition: Transition } => ({
  initial: at === undefined ? false : { opacity: 0, y: -6, scale: 1.03 },
  animate: { opacity: 1, y: 0, scale: 1 },
  transition: { duration: 0.3, ease: EASE, delay: at ?? 0 }
})

/**
 * A perforated edge, as a path: the paper's box with a half-round bite at every tooth, walking round it clockwise.
 * `teeth` along the width; the height gets as many as fit at the same pitch.
 */
const perforated = (w: number, h: number, teeth: number): string => {
  const pitch = w / teeth
  const r = pitch * 0.3
  const down = Math.max(1, Math.round(h / pitch))
  const step = h / down
  let d = 'M0 0'
  for (let i = 0; i < teeth; i++) { const x = (i + 0.5) * pitch; d += ` L${x - r} 0 A${r} ${r} 0 0 0 ${x + r} 0` }
  d += ` L${w} 0`
  for (let i = 0; i < down; i++) { const y = (i + 0.5) * step; d += ` L${w} ${y - r} A${r} ${r} 0 0 0 ${w} ${y + r}` }
  d += ` L${w} ${h}`
  for (let i = teeth - 1; i >= 0; i--) { const x = (i + 0.5) * pitch; d += ` L${x + r} ${h} A${r} ${r} 0 0 0 ${x - r} ${h}` }
  d += ` L0 ${h}`
  for (let i = down - 1; i >= 0; i--) { const y = (i + 0.5) * step; d += ` L0 ${y + r} A${r} ${r} 0 0 0 0 ${y - r}` }
  return `${d} Z`
}

/** A shaped thing's shadow follows its shape (never a box round it: no outlines). */
const LIFT: CSSProperties = { filter: 'drop-shadow(0 1px 1px rgb(30 20 10 / 0.22)) drop-shadow(0 10px 16px rgb(30 20 10 / 0.22))' }

/**
 * A printed thing held in the hand, as the 3D book is (reader-card.tsx, the owner, 2 Dec: "realism can help (e.g the
 * 3d interactive book)"): it tips toward the pointer in depth (the same tilt, tilt.tsx), a light slides across its
 * paper with the pointer, and its shadow on the page deepens and drifts as it lifts, the shadow cut to its own shape
 * (a drop-shadow, so a perforation or a chamfer casts as it is). Let go, it lies back down. Motion off: flat and lit.
 */
export function Held({ children, className = '', by = 9 }: { children: ReactNode; className?: string; /** How far it may tip, in degrees. */ by?: number }): React.JSX.Element {
  const tilt = useTilt(by, 1.025)
  const place = useRef<HTMLDivElement>(null)
  // Over the object's own resting shadow (LIFT): only the lift's, growing and drifting away from the light as it tips.
  const shadow = useMotionTemplate`drop-shadow(${useTransform(tilt.y, (v) => -v * 0.9)}px ${useTransform(tilt.glow, (g) => 3 + g * 12)}px ${useTransform(tilt.glow, (g) => 6 + g * 14)}px rgb(30 20 10 / ${useTransform(tilt.glow, (g) => 0.06 + g * 0.14)}))`
  return (
    <div ref={place} data-series-held className={`[perspective:900px] ${className}`}
      onPointerMove={(event) => place.current && tilt.lean(event, place.current)} onPointerLeave={tilt.flat}>
      <motion.div className="relative [transform-style:preserve-3d]" style={{ rotateX: tilt.x, rotateY: tilt.y, scale: tilt.grow, filter: shadow }}>
        {children}
        {/* The light on the paper, where the pointer is; soft-light, so it brightens the ink and the paper alike. */}
        <motion.span aria-hidden className="pointer-events-none absolute inset-0 mix-blend-soft-light" style={{ backgroundImage: tilt.sheen, opacity: tilt.glow }} />
      </motion.div>
    </div>
  )
}

/**
 * A till receipt, one more printed thing in the series (the owner, 2 Dec, on the week's focus, sites and plan pages:
 * "low quality amateur first draft ... that doesn't even fit into the app"; the black Mono card was a stranger on the
 * paper): thermal paper with torn zigzag ends, the shop's line in spaced capitals, each row a name, a dotted leader and
 * its figure in a typewriter face, a rule, the total large in the display face, and a barcode. With `at`, the rows
 * print one after another, the steps shortening, and the total counts up as the last lands.
 */
export function Receipt({ title, when, rows, total, totalSaid, foot, at }: { title: string; when: string; rows: { name: string; said: string }[]; /** The total's label. */ total: string; totalSaid: string; foot?: string; at?: number }): React.JSX.Element {
  // The torn ends, 6 px of teeth: the top's points up, the foot's down.
  const zig = (top: boolean): string => {
    const teeth = 22
    const points = Array.from({ length: teeth * 2 + 1 }, (_, i) => `${((i / (teeth * 2)) * 100).toFixed(2)}% ${(i % 2 ? 0 : 6) * (top ? 1 : -1) + (top ? 0 : 6)}px`)
    return top ? `polygon(${points.join(', ')}, 100% 6px, 0% 6px)` : `polygon(0% 0px, 100% 0px, ${points.reverse().join(', ')})`
  }
  const mono = 'ui-monospace, "SF Mono", Menlo, monospace'
  const shown = rows.slice(0, 7)
  const print = (i: number): { initial: false | TargetAndTransition; animate: TargetAndTransition; transition: Transition } => ({
    initial: at === undefined || still() ? false : { opacity: 0, y: -4 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.28, ease: EASE, delay: (at ?? 0) + 0.12 * Math.pow(i, 0.85) }
  })
  return (
    <div data-series-receipt className="relative mx-auto w-full max-w-[22em] rotate-[1.2deg]" style={{ color: PRINT.ink, filter: 'drop-shadow(0 1px 1px rgb(30 20 10 / 0.2)) drop-shadow(0 12px 18px rgb(30 20 10 / 0.18))' }}>
      <div className="h-[6px]" style={{ background: '#fbf8f1', clipPath: zig(true) }} />
      <div className="px-[1.6em] pt-[1em] pb-[1.2em]" style={{ background: 'linear-gradient(180deg, #fbf8f1, #f6f1e6 70%, #f1ead9)', fontFamily: mono }}>
        <p className="m-0 text-center" style={caps('0.78em', { letterSpacing: '0.32em' })}>{title}</p>
        <p className="m-0 mt-[0.35em] text-center text-[0.72em]" style={{ color: PRINT.quiet }}>{when}</p>
        <div className="my-[0.9em] border-t border-dashed" style={{ borderColor: 'rgb(34 29 26 / 0.35)' }} />
        <ul className="m-0 list-none space-y-[0.5em] p-0 text-[0.86em]">
          {shown.map((one, i) => (
            <motion.li key={one.name + i} data-series-receipt-row className="flex items-baseline gap-[0.5em]" {...print(i)}>
              <span className="line-clamp-2 min-w-0 [overflow-wrap:anywhere]">{one.name}</span>
              <span aria-hidden className="min-w-[1em] flex-1 translate-y-[-0.2em] border-b border-dotted" style={{ borderColor: 'rgb(34 29 26 / 0.4)' }} />
              <span className="shrink-0 tabular-nums">{one.said}</span>
            </motion.li>
          ))}
          {rows.length > shown.length && <li className="text-[0.9em]" style={{ color: PRINT.quiet }}>and {num(rows.length - shown.length)} more</li>}
        </ul>
        <div className="my-[0.9em] border-t" style={{ borderColor: 'rgb(34 29 26 / 0.55)' }} />
        <div className="flex items-baseline justify-between gap-[1em]">
          <span style={caps('0.72em', { letterSpacing: '0.2em' })}>{total}</span>
          <span className="tabular-nums" style={{ fontFamily: TYPE.display, fontSize: '2.4em', lineHeight: 1 }}><RollText text={totalSaid} at={at === undefined ? undefined : at + 0.12 * Math.pow(shown.length, 0.85)} /></span>
        </div>
        <div aria-hidden className="mt-[1em] flex h-[2.2em] items-stretch justify-center gap-[1.5px]">
          {barsOf(title + when).map((wide, i) => <span key={i} style={{ width: wide * 1.4, background: PRINT.ink }} />)}
        </div>
        {foot && <p className="m-0 mt-[0.6em] text-center text-[0.72em]" style={{ color: PRINT.quiet }}>{foot}</p>}
      </div>
      <div className="h-[6px]" style={{ background: '#f1ead9', clipPath: zig(false) }} />
    </div>
  )
}

/**
 * Your tag as a real one: a manila shipping tag on its string (the owner, 2 Dec, on the old flat circle: "tacky"),
 * its corners cut, a brass eyelet, a band in the tag's own colour, the tag's name written large and how many notes
 * carried it stamped under. It hangs from its string and sways a little on its own; a click sets it swinging, and it
 * settles back (the 26 Nov "sway gently ... with click interaction"). Motion off: it hangs still.
 */
/** The CC0 cut-paper shapes the ticket on Home prints (assets/stamp-art, its README says where each came from). */
const TAG_ART = Object.values(import.meta.glob('../../assets/stamp-art/*.svg', { eager: true, query: '?raw', import: 'default' }) as Record<string, string>)
const hashOf = (text: string): number => [...text].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0
export function LuggageTag({ name, count, tint, at }: { name: string; count: string; tint: string; at?: number }): React.JSX.Element {
  const swing = useMotionValue(0)
  const [push, setPush] = useState(0)
  useEffect(() => {
    if (still()) return
    // An idle sway, slow and small, from where it hangs; a push swings it further, dying away on a soft spring.
    const run = animate(swing, push ? [push, -push * 0.6, push * 0.3, 0, -1.2, 1.2, 0] : [0, -1.4, 1.4, 0], push
      ? { duration: 2.6, ease: 'easeOut', times: [0, 0.2, 0.42, 0.6, 0.75, 0.9, 1] }
      : { duration: 6.5, ease: 'easeInOut', repeat: Infinity })
    return () => run.stop()
  }, [push, swing])
  return (
    <div data-series-tag className="relative mx-auto w-[min(100%,13.5em)] pt-[3em]">
      {/* The string, from above the page to the eyelet. */}
      <svg aria-hidden viewBox="0 0 100 60" preserveAspectRatio="none" className="absolute top-0 left-1/2 h-[4.2em] w-[3em] -translate-x-1/2 overflow-visible">
        <path d="M50 -40 C 46 10, 56 30, 50 60" fill="none" stroke="#8a6a3f" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
      <motion.button type="button" aria-label={`#${name}, ${count}`} onClick={() => setPush((was) => (was > 0 ? -9 : 9))}
        className="relative block w-full cursor-pointer text-left" style={{ rotate: swing, transformOrigin: '50% 0.9em' }}
        initial={at === undefined || still() ? false : { y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 120, damping: 14, delay: at ?? 0 }}>
        <div className="relative aspect-[5/8] w-full" style={{ clipPath: 'polygon(22% 0, 78% 0, 100% 14%, 100% 100%, 0 100%, 0 14%)', background: 'linear-gradient(160deg, #efdcae, #e2c88f 60%, #d6b97c)', filter: 'drop-shadow(0 10px 14px rgb(30 20 10 / 0.3))' }}>
          {/* Paper fibre, faint. */}
          <div aria-hidden className="absolute inset-0 opacity-40 mix-blend-multiply" style={{ backgroundImage: 'var(--wp-grain)', backgroundSize: '140px' }} />
          {/* The brass eyelet and its reinforcing ring. */}
          <span aria-hidden className="absolute top-[4%] left-1/2 size-[2.2em] -translate-x-1/2 rounded-full" style={{ background: 'radial-gradient(circle, transparent 38%, #c9a55c 40%, #f2dc9c 52%, #a98439 66%, #e8d3a3 68%)' }} />
          {/* The tag's printed face, after the card the owner liked (2026-12-01T1702-03.jpg): a dark field in the tag's
              own colour, one big cut-paper shape in its light tone cropped by the tag's edge, a second shape faint
              behind it as a repeating motif, grain over all, and the name small in a bold serif at its foot. */}
          <div className="absolute inset-x-[7%] top-[22%] bottom-[16%] overflow-hidden rounded-[3px]" style={{ background: `color-mix(in oklab, ${tint} 26%, #2a241e)` }}>
            <span aria-hidden className="absolute -top-[18%] -right-[30%] size-[85%] opacity-45 [&_svg]:size-full" style={{ color: `color-mix(in oklab, ${tint} 45%, #2a241e)` }} dangerouslySetInnerHTML={{ __html: TAG_ART[(hashOf(name) + 3) % TAG_ART.length] }} />
            <span aria-hidden className="absolute -bottom-[14%] -left-[22%] size-[105%] [&_svg]:size-full" style={{ color: `color-mix(in oklab, ${tint} 38%, #efe4cc)` }} dangerouslySetInnerHTML={{ __html: TAG_ART[hashOf(name) % TAG_ART.length] }} />
            <span aria-hidden className="absolute inset-0 opacity-50 mix-blend-overlay" style={{ backgroundImage: 'var(--wp-grain)', backgroundSize: '120px' }} />
            <span className="absolute right-0 bottom-0 left-0 px-[8%] pt-[0.5em] pb-[0.45em] [overflow-wrap:anywhere]" style={{ background: `color-mix(in oklab, ${tint} 22%, #1f1a15)`, fontFamily: TYPE.serif, fontWeight: 700, fontSize: name.length > 14 ? '1.05em' : '1.35em', lineHeight: 1.05, color: `color-mix(in oklab, ${tint} 25%, #f4efe4)` }}>#{name}</span>
          </div>
          <span className="absolute bottom-[4%] left-[8%] inline-block rounded-[3px] border-2 px-[0.5em] py-[0.1em] rotate-[-4deg]" style={{ ...caps('0.72em'), borderColor: '#5b4526', color: '#5b4526' }}>{count}</span>
        </div>
      </motion.button>
    </div>
  )
}

/** The postmark: two rings and wavy cancel lines, pressed over a corner and running off it (Prey '26, the J-stamp). */
export function Postmark({ at, className = '', style, label, waves = true }: { at?: number; className?: string; style?: CSSProperties; label?: string; /** The cancel lines beside the rings; off where they would run over words. */ waves?: boolean }): React.JSX.Element {
  useCue(at, stampSound)
  return (
    <motion.svg aria-hidden data-series-postmark viewBox="0 0 120 60" className={`pointer-events-none absolute overflow-visible ${className}`} style={style}
      initial={at === undefined ? false : { opacity: 0, scale: 1.25 }} animate={{ opacity: 0.62, scale: 1 }}
      transition={{ duration: 0.12, ease: 'easeOut', delay: at ?? 0 }}>
      <g fill="none" stroke={PRINT.ink} strokeWidth="1.6">
        <circle cx="30" cy="30" r="24" />
        <circle cx="30" cy="30" r="18" />
        {waves && [0, 1, 2, 3].map((n) => <path key={n} d={`M58 ${17 + n * 9} q 7.5 -4 15 0 t 15 0 t 15 0 t 15 0`} />)}
      </g>
      {label && <text x="30" y="33" textAnchor="middle" fontSize="7" fontWeight="700" letterSpacing="0.8" fill={PRINT.ink} style={{ fontFamily: TYPE.label }}>{label}</text>}
    </motion.svg>
  )
}

/** Small capitals in the label face, for the metadata a printed thing carries. */
const caps = (size: string, extra: CSSProperties = {}): CSSProperties => ({ fontFamily: TYPE.label, fontSize: size, fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', lineHeight: 1.1, ...extra })

/**
 * The week's stamp (Kokuro 1995, Kitsune 46c, Side Step '26): perforated paper, a field in the cloth with a frame line
 * inside it and engraved hairlines across its foot, the issue's numeral huge with a round full stop, the year's mark in
 * the value corner, the span in small capitals. `blank`: the quiet page's stamp, no numeral. `at`: set down then.
 */
export function SeriesStamp({ period, from, words, blank = false, at, mark = true, picture, className = '' }: { period: Period; from: string; /** The span, in small capitals at its foot. */ words: string; blank?: boolean; at?: number; /** The postmark, pressed after it lands. */ mark?: boolean; /** One of your pictures, printed in the stamp's field in the cloth's ink, as a stamp's engraving is. */ picture?: { src: string; title: string }; className?: string }): React.JSX.Element {
  const cloth = clothInk(period)
  const issue = issueOf(period, from)
  return (
    <motion.div data-series-stamp={period} className={`relative aspect-[4/5] [container-type:inline-size] ${className}`} style={LIFT} {...setDown(at)}>
      <svg aria-hidden viewBox="0 0 100 125" className="absolute inset-0 size-full">
        <defs>
          <pattern id={`engrave-${period}`} width="2" height="2.4" patternUnits="userSpaceOnUse"><path d="M0 0.6 H2" stroke={PRINT.paper} strokeWidth="0.5" opacity="0.32" /></pattern>
        </defs>
        <path d={perforated(100, 125, 13)} fill={PRINT.paper} />
        <rect x="8" y="8" width="84" height="109" fill={cloth} />
        <circle cx="70" cy="44" r="24" fill={PRINT.paper} opacity="0.13" />
        <rect x="8" y="82" width="84" height="35" fill={`url(#engrave-${period})`} />
        <rect x="11.5" y="11.5" width="77" height="102" fill="none" stroke={PRINT.paper} strokeWidth="0.6" opacity="0.85" />
      </svg>
      {/* A real stamp's picture (the owner's references: postage stamps with public-domain art and a big numeral; the
          owner, 2 Dec, on the flat field with a pale disc: "tacky"): one of your pictures printed in two inks, its
          darks in the cloth and its lights the paper, cropped round its faces, fine engraving lines over it, and the
          cloth deepening at its foot so the numeral and the words stay legible. */}
      {picture && <div aria-hidden data-series-stamp-picture className="absolute top-[6.4%] right-[8%] bottom-[6.4%] left-[8%] overflow-hidden" style={{ background: PRINT.paper }}>
        <Detail src={picture.src} title={picture.title} zoom={1.15} className="size-full [&_img]:[filter:grayscale(1)_contrast(1.25)_brightness(1.08)]" />
        <span className="absolute inset-0 mix-blend-screen" style={{ background: cloth }} />
        <span className="absolute inset-0" style={{ background: `linear-gradient(180deg, color-mix(in srgb, ${cloth} 70%, transparent) 0%, transparent 26%, transparent 42%, color-mix(in srgb, ${cloth} 92%, transparent) 78%)` }} />
        <span className="absolute inset-0 opacity-30" style={{ backgroundImage: `repeating-linear-gradient(0deg, ${PRINT.paper} 0 0.5px, transparent 0.5px 2.4px)` }} />
        <span className="absolute inset-[4%] border" style={{ borderColor: `color-mix(in srgb, ${PRINT.paper} 85%, transparent)` }} />
      </div>}
      <div className="absolute inset-[12%_14%_12%_14%] flex flex-col" style={{ color: PRINT.paper }}>
        <div className="flex items-start justify-between">
          <span style={caps('6.5cqw')}>Haligtree</span>
          <span style={{ fontFamily: TYPE.display, fontSize: '13cqw', lineHeight: 0.8 }}>{yearMark(from)}</span>
        </div>
        {!blank && <p className="m-0 mt-auto tabular-nums" style={{ fontFamily: TYPE.display, fontSize: '50cqw', lineHeight: 0.8, letterSpacing: '-0.02em' }}>
          {issue}<span aria-hidden className="ml-[0.04em] inline-block size-[0.14em] rounded-full align-baseline" style={{ background: PRINT.paper }} />
        </p>}
        <p className={`m-0 ${blank ? 'mt-auto' : 'mt-[5cqw]'}`} style={caps('7.5cqw')}>{period === 'week' ? `Week No. ${issue}` : period === 'month' ? `No. ${issue}` : 'The year'}</p>
        <p className="m-0 mt-[1.6cqw]" style={caps('5.4cqw', { fontWeight: 600 })}>{words}</p>
      </div>
      {/* Pressed over the field's sun, right of the numeral, its cancel lines running off the right edge: across the
          picture and the edge, never over a word. */}
      {/* Pressed on the stamp's own top right corner, rings only: the cancel lines that ran off into the page read as a stray. */}
      {mark && <Postmark at={at === undefined ? undefined : at + 0.3} waves={false} label={dayjs(from).format('D MMM').toUpperCase()} className="top-[2%] right-[-10%] w-[44%] opacity-90" />}
    </motion.div>
  )
}

export function Barcode({ seed, className = '', color = PRINT.ink, vertical = false }: { seed: string; className?: string; color?: string; vertical?: boolean }): React.JSX.Element {
  const bars = barsOf(seed)
  // Where each bar starts: the widths and gaps before it.
  const starts = bars.map((_, i) => bars.slice(0, i).reduce((sum, b) => sum + b + 1, 0))
  const total = starts.at(-1)! + bars.at(-1)! + 1
  return (
    <svg aria-hidden viewBox={vertical ? `0 0 20 ${total}` : `0 0 ${total} 20`} preserveAspectRatio="none" className={className}>
      {bars.map((b, i) => (i % 2 ? null : vertical ? <rect key={i} x="0" y={starts[i]} width="20" height={b} fill={color} /> : <rect key={i} x={starts[i]} y="0" width={b} height="20" fill={color} />))}
    </svg>
  )
}

/** A detail of one of your pictures, never the whole image (MUMO's crops, "Sometimes we are too sad"). */
export function Detail({ src, title, focus: asked = '50% 32%', zoom: near = 2.1, className = '', brackets }: { src: string; title: string; focus?: string; zoom?: number; className?: string; /** MUMO's thin "( )" round the face, in this ink. */ brackets?: string }): React.JSX.Element {
  // Leaned in on the faces the Mac finds (lib/face-focus.ts), never through them; a picture with none is shown less
  // close, from its middle, so a figure too small to be found is not sliced either.
  const faces = useFaceDetail(src)
  const focus = faces ? faces.focus : faces === null ? '50% 45%' : asked
  // With no face found the picture is shown whole, never leaned in on: a face too small for the Mac to find would
  // otherwise be cut by the crop (the owner, 2 Dec: "there are faces in that image").
  const zoom = faces ? faces.zoom : faces === null ? 1 : near
  return (
    <div data-series-detail data-faces={faces ? 'framed' : faces === null ? 'none' : undefined} className={`relative overflow-hidden ${className}`}>
      <img src={src} alt={title} draggable={false} decoding="async" className={`block size-full transition-opacity duration-300 ${faces === null ? 'object-contain' : 'object-cover'}`} style={{ transform: `scale(${zoom})`, transformOrigin: focus, objectPosition: focus, opacity: faces === undefined ? 0 : 1 }} />
      {brackets && <span aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-between px-[6%]" style={{ color: brackets, fontFamily: TYPE.display, fontSize: '3.2em', lineHeight: 1, opacity: 0.9 }}><span>(</span><span>)</span></span>}
    </div>
  )
}

/**
 * The month's ticket (MUMO, Louvre excursion, LUCK N-198): chamfered corners, the cloth spine with the month set
 * vertical in heavy capitals, the month's number huge with its name and year stacked beside it, the first and last
 * days joined by a long hairline (Magritte), a detail of your picture in brackets, then a dotted fold and the stub
 * with its barcode and serial.
 */
export function SeriesTicket({ from, to, picture, at, className = '' }: { from: string; to: string; picture?: { src: string; title: string }; at?: number; className?: string }): React.JSX.Element {
  const cloth = clothInk('month')
  const d = dayjs(from)
  const issue = issueOf('month', from)
  const cut = 'polygon(4% 0, 96% 0, 100% 8%, 100% 92%, 96% 100%, 4% 100%, 0 92%, 0 8%)'
  return (
    <motion.div data-series-ticket className={`relative [container-type:inline-size] ${className}`} style={LIFT} {...setDown(at)}>
      <div className="grid aspect-[2.15/1] grid-cols-[1fr_27%]" style={{ clipPath: cut, background: PRINT.paper, color: PRINT.ink }}>
        <div className="flex min-w-0">
          <div className="grid w-[13%] shrink-0 place-items-center" style={{ background: cloth, color: PRINT.paper }}>
            <span style={{ ...caps('4.6cqw', { fontWeight: 800, letterSpacing: '0.18em' }), writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}>{d.format('MMMM')}</span>
          </div>
          <div className="flex min-w-0 flex-1 flex-col p-[3.2cqw_3.6cqw]">
            <div className="flex items-start justify-between gap-[2cqw]">
              <span style={caps('2.4cqw', { color: PRINT.quiet })}>Haligtree · a digest · admit one</span>
              <span style={caps('2.4cqw', { color: cloth })}>No. {issue}</span>
            </div>
            <div className="mt-auto flex items-end gap-[3cqw]">
              <span className="tabular-nums" style={{ fontFamily: TYPE.display, fontSize: '19cqw', lineHeight: 0.78, color: cloth }}>{String(issue).padStart(2, '0')}</span>
              <span className="mb-[0.6cqw] flex flex-col" style={{ fontFamily: TYPE.display, fontSize: '5.4cqw', lineHeight: 1 }}><span>{d.format('MMMM')}</span><span style={{ color: PRINT.quiet }}>{d.format('YYYY')}</span></span>
              {picture && <Detail src={picture.src} title={picture.title} brackets={cloth} className="ml-auto aspect-[3/4] w-[20cqw] rounded-[2px]" />}
            </div>
            <div className="mt-[2.4cqw] flex items-center gap-[1.6cqw]" style={caps('2.4cqw', { color: PRINT.quiet })}>
              <span>{d.format('D MMM')}</span><span aria-hidden className="h-px flex-1" style={{ background: PRINT.quiet, opacity: 0.6 }} /><span>{dayjs(to).format('D MMM')}</span>
            </div>
          </div>
        </div>
        {/* The fold: a dotted line with a notch at each end, then the stub. */}
        <div className="relative flex flex-col items-center justify-between py-[3cqw]" style={{ backgroundImage: `radial-gradient(circle, ${PRINT.quiet} 0.7px, transparent 1px)`, backgroundSize: '4px 6px', backgroundRepeat: 'repeat-y', backgroundPosition: 'left top' }}>
          <span style={{ ...caps('2.6cqw', { fontWeight: 800 }), writingMode: 'vertical-rl' }}>Digest · {d.format('MMM YYYY')}</span>
          <Barcode seed={`month:${from}`} className="h-[7cqw] w-[70%]" />
          <span className="tabular-nums" style={caps('2.6cqw')}>N-{String(issue).padStart(3, '0')}</span>
        </div>
      </div>
      {/* No postmark: a ticket is torn at its stub, never cancelled, and a ring hanging off its foot read as a stray
          (the owner, 2 Dec: "wtf is this"). */}
    </motion.div>
  )
}

/**
 * The year's cassette (Stone Temple Pilots, Mix Tape, studio1.04): the shell in the cloth with its screws, a kraft
 * label with ruled lines and the year written on it by hand, side A and side B as the year's two halves, the reels in
 * their window. Its one motion: set down, then the reels turn once.
 */
export function SeriesCassette({ from, at, className = '' }: { from: string; at?: number; className?: string }): React.JSX.Element {
  const cloth = clothInk('year')
  const year = dayjs(from).format('YYYY')
  const cy = 49
  // How far through the year the tape has run: the left spool full at New Year, the right one by December (the
  // photoreal tapes' wound spools, 2026-11-29T2036-24, -30).
  const run = Math.min(1, Math.max(0, dayjs().diff(dayjs(from).startOf('year'), 'day') / 365))
  const reel = (cx: number, wound: number): React.JSX.Element => (
    <g>
      {/* The tape wound on this spool, brown and glossy, as wide as what has run onto it. */}
      <circle cx={cx} cy={cy} r={8 + wound * 8} fill="#3b2a1e" />
      <circle cx={cx} cy={cy} r={8 + wound * 8} fill="url(#tape-sheen)" />
      {/* The hub turns: once as the cassette is set down, then slowly on, as a tape plays (Motion off: still). */}
      <motion.g style={{ originX: `${cx}px`, originY: `${cy}px`, transformBox: 'view-box' } as CSSProperties} initial={false}
        animate={still() ? { rotate: 0 } : { rotate: [0, 360] }} transition={still() ? { duration: 0 } : { duration: 9, ease: 'linear', repeat: Infinity, delay: (at ?? 0) + 0.35 }}>
        <circle cx={cx} cy={cy} r="7" fill={PRINT.paper} />
        <circle cx={cx} cy={cy} r="3" fill={cloth} />
        {[0, 60, 120, 180, 240, 300].map((a) => <rect key={a} x={cx - 0.8} y={cy - 6.6} width="1.6" height="3" fill={cloth} transform={`rotate(${a} ${cx} ${cy})`} />)}
      </motion.g>
    </g>
  )
  return (
    <motion.div data-series-cassette className={`relative ${className}`} style={LIFT} {...setDown(at)}>
      {/* A tape as the owner's photoreal references are (2026-11-29T2036-24, -27, -30): a ribbed plastic shell in the
          cloth with screws, light raking across it and an edge catching it, the reels' window showing the wound tape
          and the hubs turning, a typed label with its two sides and fine print. */}
      <svg role="img" aria-label={`The ${year} cassette: side A, January to June; side B, July to December`} viewBox="0 0 160 100" className="block w-full">
        <defs>
          <linearGradient id="shell-light" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0.28" />
            <stop offset="0.45" stopColor="#fff" stopOpacity="0.04" />
            <stop offset="1" stopColor="#000" stopOpacity="0.3" />
          </linearGradient>
          <pattern id="shell-ribs" width="1.6" height="100" patternUnits="userSpaceOnUse"><rect width="0.5" height="100" fill="#000" opacity="0.12" /></pattern>
          <radialGradient id="tape-sheen" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stopColor="#c8925c" stopOpacity="0.55" /><stop offset="0.6" stopColor="#c8925c" stopOpacity="0.08" /><stop offset="1" stopColor="#000" stopOpacity="0.25" /></radialGradient>
          <clipPath id="reel-window"><rect x="40" y="37" width="80" height="24" rx="12" /></clipPath>
          <linearGradient id="window-glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.22" /><stop offset="0.5" stopColor="#fff" stopOpacity="0" /></linearGradient>
        </defs>
        <rect x="0" y="0" width="160" height="100" rx="6" fill={cloth} />
        <rect x="0" y="0" width="160" height="100" rx="6" fill="url(#shell-ribs)" />
        <rect x="0" y="0" width="160" height="100" rx="6" fill="url(#shell-light)" />
        <rect x="0.4" y="0.4" width="159.2" height="99.2" rx="5.8" fill="none" stroke="#fff" strokeOpacity="0.25" strokeWidth="0.8" />
        {[[7, 7], [153, 7], [7, 93], [153, 93], [80, 93]].map(([x, y]) => <g key={`${x}${y}`}><circle cx={x} cy={y} r="2.2" fill="#d8d2c8" /><circle cx={x} cy={y} r="2.2" fill="url(#shell-light)" /><path d={`M${x - 1.3} ${y} H${x + 1.3} M${x} ${y - 1.3} V${y + 1.3}`} stroke={PRINT.ink} strokeWidth="0.45" opacity="0.6" /></g>)}
        <rect x="12" y="11" width="136" height="64" rx="3" fill={PRINT.paper} />
        {[22, 28, 34].map((y) => <path key={y} d={`M18 ${y} H142`} stroke={PRINT.quiet} strokeWidth="0.3" opacity="0.55" />)}
        <text x="18" y="20" fontSize="9" fill={PRINT.ink} style={{ fontFamily: TYPE.hand }}>my {year}, kept</text>
        <text x="18" y="33" fontSize="3" fill={PRINT.quiet} style={{ fontFamily: 'ui-monospace, Menlo, monospace' }}>SIDE A: January to June · SIDE B: July to December</text>
        <rect x="12" y="66" width="136" height="9" fill={cloth} opacity="0.92" />
        <text x="18" y="72.4" fontSize="4.2" fontWeight="700" letterSpacing="0.6" fill={PRINT.paper} style={{ fontFamily: TYPE.label }}>A · JAN TO JUN</text>
        <text x="142" y="72.4" fontSize="4.2" fontWeight="700" letterSpacing="0.6" textAnchor="end" fill={PRINT.paper} style={{ fontFamily: TYPE.label }}>B · JUL TO DEC</text>
        {/* The reels' window sits on the label above its band, clear of every word on it; glass over it. */}
        <rect x="40" y="37" width="80" height="24" rx="12" fill="#14110e" />
        <g clipPath="url(#reel-window)">
          {reel(58, 1 - run)}
          {reel(102, run)}
        </g>
        <rect x="40" y="37" width="80" height="24" rx="12" fill="url(#window-glass)" stroke="#000" strokeOpacity="0.5" strokeWidth="0.6" />
        <path d="M44 100 L52 82 H108 L116 100 Z" fill={PRINT.ink} opacity="0.3" />
        <text x="142" y="33" textAnchor="end" fontSize="14" fill={cloth} style={{ fontFamily: TYPE.display }}>{year}</text>
        <text x="148" y="80.5" textAnchor="end" fontSize="2.6" fill="#fff" opacity="0.55" style={{ fontFamily: 'ui-monospace, Menlo, monospace' }}>365 DAYS · TYPE II · HIGH BIAS</text>
      </svg>
    </motion.div>
  )
}

/**
 * The year's sheet of twelve month tickets (the NCT sheet, GK.DSN's nine): each month a small ticket in the cloth,
 * the days written in it as its figure; a month with nothing in it has no figure, and one still to come is faint.
 */
export function MonthSheet({ from, days }: { from: string; /** Days written on, by month index. */ days: number[] }): React.JSX.Element {
  const cloth = clothInk('year')
  const now = dayjs()
  return (
    <div data-series-sheet className="grid grid-cols-4 gap-[0.5em]">
      {days.map((n, i) => {
        const m = dayjs(from).add(i, 'month')
        const ahead = m.isAfter(now, 'month')
        return (
          <div key={i} data-series-month={m.format('MM')} className="flex aspect-[1.7/1] overflow-hidden rounded-[3px] [container-type:inline-size]"
            style={{ background: PRINT.paper, color: PRINT.ink, opacity: ahead ? 0.3 : n ? 1 : 0.6, boxShadow: '0 1px 2px rgb(30 20 10 / 0.18)' }}>
            <span className="w-[16%] shrink-0" style={{ background: cloth }} />
            <span className="flex min-w-0 flex-1 flex-col justify-between p-[6cqw_7cqw]">
              <span style={caps('11cqw', { fontWeight: 800 })}>{m.format('MMM')}</span>
              {n > 0 && <span className="flex items-baseline gap-[4cqw]"><span className="tabular-nums" style={{ fontFamily: TYPE.display, fontSize: '30cqw', lineHeight: 0.8, color: cloth }}>{num(n)}</span><span style={caps('8cqw', { color: PRINT.quiet, letterSpacing: '0.06em' })}>{n === 1 ? 'day' : 'days'}</span></span>}
            </span>
          </div>
        )
      })}
    </div>
  )
}

/** A ticket stub for a kept line (Rijksmuseum's three, the Louvre strip): cloth edge on the left, torn on the right. */
export function Stub({ children, source, period, i, at, big = false, line }: { children: ReactNode; source: ReactNode; period: Period; i: number; at?: number; big?: boolean; /** The whole line kept, for screen readers and checks, when the stub shows it cut. */ line: string }): React.JSX.Element {
  // One paper slide for the run of stubs, as the first comes in.
  useCue(i === 0 ? at : undefined, () => paperSound('slide'))
  // The torn right edge: a jagged run of points, the same for each stub's place every time.
  const torn = Array.from({ length: 13 }, (_, k) => `${97 - ((k * 37 + i * 11) % 5)}% ${(k / 12) * 100}%`).join(', ')
  return (
    <motion.div data-series-stub style={LIFT}
      initial={at === undefined ? false : { opacity: 0, x: 28 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.32, ease: EASE, delay: (at ?? 0) + i * 0.06 }}>
      <div className="flex" style={{ background: PRINT.paper, color: PRINT.ink, clipPath: `polygon(0 0, ${torn}, 0 100%)` }}>
        <div className="min-w-0 flex-1 py-[0.8em] pr-[2.2em] pl-[1.2em]" style={{ borderLeft: `1px dashed color-mix(in srgb, ${clothInk(period)} 45%, transparent)` }}>
          <p data-wrap-hand aria-label={line} className={`m-0 text-pretty ${big ? 'text-[1.45em] leading-[1.22]' : 'text-[1.08em] leading-[1.28]'}`} style={{ fontFamily: TYPE.hand }}>{children}</p>
          <div className="mt-[0.5em] flex items-center gap-[0.8em]">
            <span className="min-w-0 truncate" style={caps('0.62em', { color: PRINT.quiet })}>{source}</span>
            <span className="ml-auto shrink-0 tabular-nums" style={caps('0.6em', { color: clothInk(period), letterSpacing: '0.2em' })}>No. {String(i + 2).padStart(2, '0')}</span>
          </div>
        </div>
      </div>
    </motion.div>
  )
}

/** Book spines on a shelf, the most lines tallest ("Favorite books", the re-reads page): they rise onto the shelf, 40 ms apart. */
export function Shelf({ books, period, at }: { books: { title: string; by?: string | null; n: number }[]; period: Period; at?: number }): React.JSX.Element {
  const most = Math.max(1, ...books.map((one) => one.n))
  const tones = [0, 22, 10, 34, 16, 28]
  // Legible first (the owner, 2 Dec: "not leggible"): each spine as wide as the shelf allows, its title on a printed
  // paper label down the spine in the app's own sans, dark on cream, large enough to read across the room; the spine
  // itself shaded round as cloth over board is, its head and tail bands catching the light.
  return (
    <div data-series-shelf className="my-auto">
      <div className="flex h-[19em] items-end gap-[0.3em] overflow-hidden px-[0.4em] [perspective:900px]">
        {books.slice(0, 5).map((one, i) => i === 0 && books.length > 1 ? (
          // The work you kept most from stands turned face out on the shelf, its cover readable at a glance, as the
          // owner's board shows a favourite among spines ("ui references" videoframe_4567.png, "FAVORITE BOOKS").
          <motion.div key={one.title} data-series-face className="relative flex h-[88%] w-[9.5em] shrink-0 flex-col justify-between rounded-r-[3px] p-[0.9em]"
            style={{ background: `linear-gradient(90deg, rgb(0 0 0 / 0.35) 0, rgb(255 255 255 / 0.12) 4%, transparent 9%), color-mix(in srgb, ${clothInk(period)} 88%, ${PRINT.ink})`, color: PRINT.paper, boxShadow: '4px 6px 10px -4px rgb(0 0 0 / 0.45), inset 0 0 0 1px rgb(255 255 255 / 0.08)' }}
            initial={at === undefined ? false : { y: '0%', rotateY: -78, opacity: 0.9 }} animate={{ y: '0%', rotateY: 0, opacity: 1 }}
            transition={{ duration: 0.7, ease: EASE, delay: (at ?? 0) + 0.05 * books.length + 0.3 }}
            onAnimationStart={() => at !== undefined && !still() && window.setTimeout(() => paperSound('slide'), ((at ?? 0) + 0.05 * books.length + 0.3) * 1000)}>
            <span aria-hidden className="h-px w-full" style={{ background: 'linear-gradient(90deg, #b8913a, #f0d488, #b8913a)' }} />
            <span className="text-balance" style={{ fontFamily: TYPE.display, fontSize: '1.45em', lineHeight: 1.05 }}>{one.title.length > 48 ? `${one.title.slice(0, 47).replace(/\s+\S*$/, '')}…` : one.title}</span>
            {one.by && <span style={caps('0.62em', { color: 'rgb(247 241 227 / 0.8)' })}>{one.by.length > 28 ? `${one.by.slice(0, 27)}…` : one.by}</span>}
            <span className="flex items-baseline gap-[0.4em]"><span className="tabular-nums" style={{ fontFamily: TYPE.display, fontSize: '1.6em', lineHeight: 1 }}>{num(one.n)}</span><span style={caps('0.6em')}>{one.n === 1 ? 'line kept' : 'lines kept'}</span></span>
          </motion.div>
        ) : (
          <motion.div key={one.title} data-series-spine className="relative flex min-w-0 max-w-[4.8em] flex-1 flex-col items-center justify-between rounded-t-[3px] py-[0.55em]"
            style={{ height: `${52 + 48 * (one.n / most)}%`, background: `linear-gradient(90deg, rgb(0 0 0 / 0.28), rgb(255 255 255 / 0.10) 28%, rgb(255 255 255 / 0.04) 55%, rgb(0 0 0 / 0.30)), color-mix(in srgb, ${clothInk(period)} ${100 - tones[i % tones.length]}%, ${PRINT.ink})`, color: PRINT.paper, boxShadow: 'inset 0 1px 0 rgb(255 255 255 / 0.18), 2px 0 3px -1px rgb(0 0 0 / 0.35)' }}
            initial={at === undefined ? false : { y: '102%' }} animate={{ y: '0%' }} transition={{ duration: 0.42, ease: EASE, delay: (at ?? 0) + 0.05 * Math.pow(i, 0.85) }}>
            <span aria-hidden className="h-[0.2em] w-[78%] rounded-full" style={{ background: 'linear-gradient(90deg, #b8913a, #f0d488, #b8913a)', opacity: 0.85 }} />
            <span className="my-[0.5em] flex min-h-0 w-[78%] flex-1 items-center justify-center overflow-hidden rounded-[2px] px-[0.15em] py-[0.6em]" style={{ background: PRINT.paper, color: PRINT.ink, boxShadow: 'inset 0 0 0 1px rgb(34 29 26 / 0.15)' }}>
              <span className="max-h-full overflow-hidden text-[1.02em] leading-[1.1] font-semibold whitespace-nowrap" style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)', fontFamily: TYPE.label }}>
                {/* Cut at a word, never mid-word ("The Picture of Dorian Grav"). */}
                {one.title.length > 24 ? `${one.title.slice(0, 24).replace(/\s+\S*$/, '')}…` : one.title}
              </span>
            </span>
            <span className="tabular-nums" style={caps('0.78em', { letterSpacing: '0.02em' })}>{num(one.n)}</span>
            <span aria-hidden className="mt-[0.35em] h-[0.2em] w-[78%] rounded-full" style={{ background: 'linear-gradient(90deg, #b8913a, #f0d488, #b8913a)', opacity: 0.85 }} />
          </motion.div>
        ))}
      </div>
      <div aria-hidden className="h-[0.45em] rounded-[1px]" style={{ background: 'linear-gradient(180deg, color-mix(in srgb, var(--wp-ink) 80%, transparent), color-mix(in srgb, var(--wp-ink) 55%, transparent))', boxShadow: '0 6px 10px -6px rgb(0 0 0 / 0.5)' }} />
      <p className="m-0 mt-[0.6em]" style={caps('0.66em', { color: 'var(--wp-quiet)' })}>Each spine a work you kept lines from; the figure, how many</p>
    </div>
  )
}

/** A timeline down the page (the 22.07 portraits, Jeanne's journey): the line draws down, each face fading in as it is reached. */
export function Timeline({ rows, at }: { rows: { name: string; first?: string; note: string; face: boolean }[]; at?: number }): React.JSX.Element {
  const draw = 0.4
  return (
    <div data-series-timeline className="relative my-auto pl-[0.2em]">
      <motion.span aria-hidden className="absolute top-[0.9em] bottom-[0.9em] left-[1.7em] w-px origin-top" style={{ background: 'var(--wp-ink)', opacity: 0.45 }}
        initial={at === undefined ? false : { scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ duration: draw, ease: 'linear', delay: at ?? 0 }} />
      <ol className="relative m-0 list-none space-y-[0.95em] p-0">
        {rows.map((one, i) => (
          <motion.li key={one.name} data-series-met={one.name} className="flex items-center gap-[0.9em]"
            initial={at === undefined ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2, delay: (at ?? 0) + draw * (rows.length > 1 ? i / (rows.length - 1) : 0) }}>
            <span className="grid size-[3.4em] shrink-0 place-items-center overflow-hidden rounded-full" style={{ background: 'var(--wp-page)' }}>
              {one.face ? <Avatar name={one.name} size={52} /> : <span aria-hidden className="size-[0.7em] rounded-full" style={{ background: 'var(--wp-ink)' }} />}
            </span>
            <span className="min-w-0">
              {one.first && <span className="block tabular-nums" style={caps('0.62em', { color: 'var(--wp-quiet)' })}>{dayjs(one.first).format('D MMM')}</span>}
              <span className="block truncate text-[1.1em] leading-[1.2]" style={{ fontFamily: TYPE.display }}>{one.name.length > 40 ? `${one.name.slice(0, 39)}…` : one.name}</span>
              <span className="block text-[0.82em]" style={{ color: 'var(--wp-quiet)' }}>{one.note}</span>
            </span>
          </motion.li>
        ))}
      </ol>
    </div>
  )
}

/**
 * Your pictures as a stereo viewer's reel (the owner's references, 1 Dec: "Reels around Malaysia" and "Europe Deluxe,
 * Disc 1, June 2026", 2026-12-01-From Klickpin.com-*.mp4; the amateur film strip went, 2 Dec 4795): a cream card disc,
 * fourteen little windows round its rim, each picture in two of them opposite each other as a reel's stereo pairs are,
 * numbered 1 to 7 at their side, notches between; in its middle the span's name in a red script, "Disc" and its issue,
 * the month and year either side of the hole, and what it includes in small type. It turns slowly on its own, as the
 * reference films do; a click clicks it on one scene, as the viewer's lever does. Each window is cropped round its
 * faces (lib/face-focus.ts). Motion off: it holds still.
 */
export function Reel({ pictures, title, issue, when, at }: { pictures: { src: string; title: string; id: string }[]; /** The script in its middle. */ title: string; issue: string; /** Its two sides of the hole, e.g. ["November", "2026"]. */ when: [string, string]; at?: number }): React.JSX.Element {
  const scenes = Array.from({ length: 7 }, (_, i) => pictures[i % Math.max(1, pictures.length)]).filter(Boolean)
  const turn = useMotionValue(0)
  const [lever, setLever] = useState(0)
  useEffect(() => {
    if (still()) return
    // A click of the lever moves it on one scene with a small overshoot, from wherever it is; then the slow drift round
    // (three minutes a turn) goes on from there, never a jump.
    let drift: ReturnType<typeof animate> | undefined
    const round = (): void => void (drift = animate(turn, [turn.get(), turn.get() + 360], { duration: 180, ease: 'linear', repeat: Infinity }))
    const click = lever ? animate(turn, turn.get() + 360 / 7, { duration: 0.5, ease: [0.3, 1.35, 0.5, 1] }) : null
    if (click) void click.then(round)
    else round()
    return () => (click?.stop(), drift?.stop())
  }, [lever, turn])
  return (
    <div data-series-reel className="relative mx-auto aspect-square w-[min(100%,24em)] [container-type:inline-size]">
      <motion.button type="button" aria-label={`${title}: ${plural(scenes.length, 'picture')}. Click to turn on one.`} onClick={() => setLever((was) => was + 1)}
        className="absolute inset-0 cursor-pointer rounded-full" style={{ rotate: turn, filter: 'drop-shadow(0 2px 2px rgb(30 20 10 / 0.25)) drop-shadow(0 16px 22px rgb(30 20 10 / 0.3))' }}
        initial={at === undefined || still() ? false : { scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 140, damping: 18, delay: at ?? 0 }}>
        {/* The card disc: cream board, a faint fibre, a little lighter where the light falls. */}
        <span className="absolute inset-0 rounded-full" style={{ background: 'radial-gradient(circle at 35% 30%, #fbf6e8, #efe6d2 60%, #e3d7bd)', boxShadow: 'inset 0 0 0 1px rgb(120 95 60 / 0.25)' }} />
        <span className="absolute inset-0 rounded-full opacity-40 mix-blend-multiply" style={{ backgroundImage: 'var(--wp-grain)', backgroundSize: '120px' }} />
        {Array.from({ length: 14 }, (_, i) => {
          const scene = scenes[i % 7]
          const angle = (i / 14) * 360
          return (
            <span key={i} className="absolute top-1/2 left-1/2" style={{ transform: `rotate(${angle}deg) translateY(-37cqw)` }}>
              {/* The window, its picture set square in the card as a reel's film chip is. */}
              {scene && <ReelWindow src={scene.src} title={scene.title} />}
              {/* A notch between each pair of windows, and each scene's number beside its first window. */}
              <span aria-hidden className="absolute top-[-1.2cqw] left-[6.6cqw] h-[3cqw] w-[1.3cqw] rounded-[1px]" style={{ background: '#2a2219', transform: 'rotate(13deg)' }} />
              {i < 7 && <span aria-hidden className="absolute top-[7cqw] left-[-8.6cqw] tabular-nums" style={{ ...caps('2.6cqw'), color: '#3a2e22' }}>{i + 1}</span>}
            </span>
          )
        })}
        <span aria-hidden className="absolute top-1/2 left-1/2 size-[5.5cqw] -translate-1/2 rounded-full" style={{ background: 'radial-gradient(circle, #1b1510 55%, #6b5a44 60%, #efe6d2 66%)' }} />
        <span className="absolute inset-[24%] flex flex-col items-center justify-center text-center" style={{ color: '#2a2219' }}>
          <span style={{ fontFamily: TYPE.hand, fontSize: '7.5cqw', lineHeight: 1, color: '#b5362b' }}>{title}</span>
          <span className="mt-[1cqw]" style={caps('2.6cqw')}>{issue}</span>
          <span className="mt-[9cqw] flex w-full justify-between px-[4cqw]" style={{ fontFamily: TYPE.display, fontSize: '4.2cqw' }}><span>{when[0]}</span><span>{when[1]}</span></span>
        </span>
      </motion.button>
    </div>
  )
}

/** One window of the reel: square, cropped round its faces, with the faint shine of film in it. */
function ReelWindow({ src, title }: { src: string; title: string }): React.JSX.Element {
  const at = useFaceFocus(src, 1)
  const framed = useFramed(src)
  return (
    <span className="absolute -top-[5.5cqw] -left-[5.5cqw] block size-[11cqw] overflow-hidden rounded-[1.4cqw]" style={{ boxShadow: 'inset 0 0 0 0.5cqw #2a2219, 0 0 0 0.4cqw rgb(255 255 255 / 0.5)' }}>
      <img data-series-print data-faces={at ? 'framed' : undefined} src={src} alt={title} draggable={false} decoding="async" className="block size-full object-cover transition-opacity duration-300" style={{ objectPosition: at, opacity: framed ? 1 : 0 }} />
      <span aria-hidden className="absolute inset-0" style={{ background: 'linear-gradient(135deg, rgb(255 255 255 / 0.28), transparent 45%)' }} />
    </span>
  )
}

/**
 * A month as a wall calendar with the days written torn open (the torn calendar, the collaged "03", "Baptism night"):
 * each day you wrote on a piece of paper lifted off the page, a line of yours under it where there is one. A week shows
 * its own seven days. The pieces lift slightly as the page shows.
 */
export function TornCalendar({ from, to, period, written, lines, at, perDay = {}, pictures = new Map() }: { from: string; to: string; period: Period; written: Set<string>; lines?: Map<string, string>; at?: number; /** Things written each day. */ perDay?: Record<string, number>; /** A picture you kept on a day, by its day. */ pictures?: Map<string, string> }): React.JSX.Element {
  const cloth = clothInk(period)
  const start = period === 'week' ? dayjs(from) : dayjs(from).startOf('month')
  const cells: (string | null)[] = period === 'week' ? [] : Array.from({ length: (start.day() + 6) % 7 }, () => null)
  const end = period === 'week' ? dayjs(to) : start.endOf('month')
  for (let d = start; !d.isAfter(end, 'day'); d = d.add(1, 'day')) cells.push(d.format('YYYY-MM-DD'))
  const said = [...(lines ?? [])].filter(([day]) => written.has(day)).slice(0, 2)
  const most = Math.max(1, ...Object.values(perDay))
  const today = dayjs().format('YYYY-MM-DD')
  return (
    <div data-series-calendar className="my-auto">
      <div className="grid grid-cols-7 gap-[0.3em]">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((one, i) => <span key={i} className="text-center" style={caps('0.6em', { color: 'var(--wp-quiet)' })}>{one}</span>)}
        {cells.map((day, i) => {
          if (!day) return <span key={i} />
          const on = written.has(day)
          const n = perDay[day] ?? 0
          const picture = pictures.get(day)
          const tilt = ((i * 37) % 7) - 3
          // Each day drawn as it was (the owner, 3 Dec: "for tackiness sometimes the solution is extreme detail and
          // realism"): a day you kept a picture on is that picture, tipped in with its date written over it; a written
          // day is a torn leaf whose ink marks count what you wrote (a tally, five to a gate); a day with nothing is the
          // bare printed date, faint; a day still to come is fainter still.
          return (
            <span key={day} data-day={day} data-torn={on ? '' : undefined} data-day-n={n || undefined} className="relative grid aspect-square place-items-center text-[0.82em] tabular-nums" style={{ color: 'var(--wp-quiet)', opacity: day > today ? 0.35 : 1 }}>
              {on ? (
                <motion.span className="absolute inset-[4%] grid place-items-center" style={LIFT}
                  initial={at === undefined ? false : { y: 0, rotate: 0 }} animate={{ y: at === undefined ? -1.5 : -2, rotate: tilt }} transition={{ duration: 0.35, ease: EASE, delay: (at ?? 0) + (i % 7) * 0.02 }}>
                  {picture ? (
                    <span className="relative block size-full overflow-hidden" style={{ background: PRINT.paper, padding: '7%' }}>
                      <img src={picture} alt="" draggable={false} decoding="async" className="block size-full object-cover" />
                      <span className="absolute top-[8%] left-[10%]" style={{ fontFamily: TYPE.display, fontSize: '1.05em', color: '#fff', textShadow: '0 1px 3px rgb(0 0 0 / 0.6)' }}>{dayjs(day).date()}</span>
                    </span>
                  ) : (
                    <span className="relative flex size-full flex-col items-center justify-center" style={{ background: `linear-gradient(170deg, #fbf7ec, ${PRINT.paper} 60%, #ece3cf)`, color: cloth, clipPath: 'polygon(0 6%, 18% 0, 40% 5%, 62% 0, 84% 4%, 100% 0, 97% 30%, 100% 58%, 96% 82%, 100% 100%, 70% 96%, 44% 100%, 20% 95%, 0 100%, 4% 70%, 0 40%)' }}>
                      <span style={{ fontFamily: TYPE.display, fontSize: '1.2em', lineHeight: 1 }}>{dayjs(day).date()}</span>
                      {n > 0 && <svg aria-label={`${n} written`} viewBox="0 0 40 10" className="mt-[8%] h-[0.55em] w-[70%]" style={{ opacity: 0.35 + 0.65 * (n / most) }}>
                        {Array.from({ length: Math.min(10, n) }, (_, k) => {
                          const gate = Math.floor(k / 5)
                          const x = gate * 20 + (k % 5) * 3.6 + 1
                          return k % 5 === 4
                            ? <path key={k} d={`M${gate * 20} 8 L${gate * 20 + 16} 2`} stroke={PRINT.ink} strokeWidth="1" strokeLinecap="round" />
                            : <path key={k} d={`M${x} 1.5 L${x + 0.4} 8.5`} stroke={PRINT.ink} strokeWidth="1" strokeLinecap="round" />
                        })}
                      </svg>}
                    </span>
                  )}
                </motion.span>
              ) : <span style={{ opacity: 0.55 }}>{dayjs(day).date()}</span>}
            </span>
          )
        })}
      </div>
      {said.length > 0 && <div className="mt-[1em] space-y-[0.5em]">
        {said.map(([day, line]) => (
          <p key={day} className="m-0 flex items-baseline gap-[0.6em]">
            <span className="shrink-0 tabular-nums" style={caps('0.62em', { color: cloth })}>{dayjs(day).format('D MMM')}</span>
            <span className="min-w-0 text-[1.05em] leading-[1.25]" style={{ fontFamily: TYPE.hand }}>{line.length > 90 ? `${line.slice(0, 89).replace(/\s+\S*$/, '')}…` : line}</span>
          </p>
        ))}
      </div>}
    </div>
  )
}

/**
 * A sealed envelope over what it holds (the owner's board, R115 "Blind date with a book": wrapped in kraft, a typed tag,
 * a wax seal; Spotify's "Your top five are sealed inside"): kraft paper with a flap and a red wax seal, the clue typed
 * on its tag. It holds for a beat, then the seal breaks, the flap lifts and the envelope slides away, and what was
 * inside is dealt out; a click opens it at once. Motion off: there is no envelope, the contents are simply there.
 */
export function Sealed({ clue, at, children }: { clue: string; at?: number; children: ReactNode }): React.JSX.Element {
  const [open, setOpen] = useState(at === undefined || still())
  useEffect(() => {
    if (open || at === undefined) return
    const t = window.setTimeout(() => setOpen(true), (at + 1.6) * 1000)
    return () => clearTimeout(t)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => void (open && at !== undefined && !still() && paperSound('fold')), [open]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div data-series-sealed={open ? 'open' : 'sealed'} className="relative">
      {/* Laid out under the envelope from the first frame, so nothing below moves when it opens. */}
      <div style={{ visibility: open ? 'visible' : 'hidden' }}>{children}</div>
      {!still() && at !== undefined && (
        <motion.button type="button" aria-label={`Open: ${clue}`} onClick={() => setOpen(true)} disabled={open}
          className="absolute inset-[-2%] cursor-pointer [perspective:900px]" style={{ pointerEvents: open ? 'none' : 'auto' }}
          initial={{ opacity: 0, y: 14 }} animate={open ? { opacity: 0, y: 40, rotate: 3 } : { opacity: 1, y: 0 }}
          transition={open ? { duration: 0.5, ease: EASE, delay: 0.25 } : { duration: 0.4, ease: EASE, delay: at }}>
          <span className="absolute inset-0 block" style={{ ...LIFT, background: 'linear-gradient(160deg, #cfae7c, #b98f57 55%, #a67c46)', borderRadius: 3 }}>
            <span aria-hidden className="absolute inset-0 opacity-60 mix-blend-multiply" style={{ backgroundImage: 'var(--wp-grain)', backgroundSize: '120px' }} />
            {/* The back's folds, then the flap that lifts open. */}
            <span aria-hidden className="absolute inset-0" style={{ background: 'linear-gradient(32deg, transparent 49.6%, rgb(70 45 20 / 0.25) 50%, transparent 50.6%), linear-gradient(-32deg, transparent 49.6%, rgb(70 45 20 / 0.25) 50%, transparent 50.6%)' }} />
            <motion.span aria-hidden className="absolute inset-x-0 top-0 block h-[56%] origin-top" style={{ background: 'linear-gradient(180deg, #c9a571, #b48a52)', clipPath: 'polygon(0 0, 100% 0, 50% 100%)', filter: 'drop-shadow(0 3px 3px rgb(60 35 15 / 0.35))' }}
              animate={{ rotateX: open ? 170 : 0 }} transition={{ duration: 0.45, ease: EASE }} />
            {/* The wax seal, breaking as it opens. */}
            <motion.span aria-hidden className="absolute top-[56%] left-1/2 grid size-[13%] -translate-1/2 place-items-center rounded-full" style={{ aspectRatio: '1', minWidth: '2.6em', background: 'radial-gradient(circle at 38% 32%, #c0473a, #8e2419 60%, #6d170f)', boxShadow: 'inset 0 0 0 0.25em rgb(0 0 0 / 0.18), 0 2px 4px rgb(60 20 10 / 0.4)', color: 'rgb(255 220 200 / 0.75)', fontFamily: TYPE.display, fontSize: '1.2em' }}
              animate={open ? { scale: 0.6, opacity: 0 } : { scale: 1, opacity: 1 }} transition={{ duration: 0.25 }}>H</motion.span>
            {/* The typed tag with its clue. */}
            <span className="absolute right-[6%] bottom-[8%] max-w-[46%] rotate-[-3deg] px-[0.8em] py-[0.5em] text-left" style={{ background: '#efe4cc', color: PRINT.ink, fontFamily: 'ui-monospace, "SF Mono", Menlo, monospace', fontSize: '0.8em', lineHeight: 1.35, boxShadow: '0 2px 4px rgb(60 35 15 / 0.3)' }}>{clue}</span>
          </span>
        </motion.button>
      )}
    </div>
  )
}

/**
 * A figure printed on the page itself (the owner, 3 Dec, of the black Mono card on the paper: "this graph design does
 * not look like its foreign here to you?"): Mono Charts' order kept (one hero number, what it counts, two facts in
 * small capitals, then one chart), but set in the page's own inks, as a printed almanac sets a table: the hero in the
 * display face, the facts under a hairline, the chart's marks in ink on the paper. Light and dark follow the page.
 */
const MONO = { ink: 'var(--wp-ink)', lit: 'var(--wp-red)', grey: 'color-mix(in srgb, var(--wp-ink) 55%, transparent)', dim: 'color-mix(in srgb, var(--wp-ink) 13%, transparent)' } as const
/** The `i`th mark's growing in, from its foot or its left edge, `at` seconds after the page shows; none without `at`. */
const grow = (at: number | undefined, i: number, axis: 'x' | 'y'): { initial: false | TargetAndTransition; animate: TargetAndTransition; transition: Transition; style: CSSProperties } => ({
  initial: at === undefined || still() ? false : axis === 'y' ? { scaleY: 0 } : { scaleX: 0 },
  animate: axis === 'y' ? { scaleY: 1 } : { scaleX: 1 },
  transition: { duration: 0.55, ease: EASE, delay: (at ?? 0) + 0.07 * Math.pow(i, 0.8) },
  style: { transformOrigin: axis === 'y' ? '50% 100%' : '0% 50%' }
})
export function MonoCard({ hero, unit, chips, at, children }: { hero: ReactNode; unit: string; chips: string[]; /** The page's accent: the hero counts up. */ at?: number; children: ReactNode }): React.JSX.Element {
  return (
    <div data-series-mono className="my-auto" style={{ color: MONO.ink }}>
      <p data-series-hero className="m-0 tabular-nums" style={{ fontFamily: TYPE.display, fontSize: '4.2em', lineHeight: 0.95, letterSpacing: '-0.01em' }}>{typeof hero === 'string' ? <RollText text={hero} at={at} /> : hero}</p>
      <p className="m-0 mt-[0.3em]" style={{ fontFamily: TYPE.serif, fontStyle: 'italic', fontSize: '1.05em', color: MONO.grey }}>{unit}</p>
      <p className="m-0 mt-[0.9em] border-t pt-[0.5em]" style={{ ...caps('0.66em', { color: MONO.grey, letterSpacing: '0.16em' }), borderColor: MONO.dim }}>{chips.join('  ·  ')}</p>
      <div className="mt-[1.2em]">{children}</div>
    </div>
  )
}

/** The day's 24 hours as an almanac's dot table, printed in the page's ink: a column each, filled by how much came in; the busiest hour in red. */
export function HourDots({ hours, hour, at }: { hours: number[]; hour: number; at?: number }): React.JSX.Element {
  const most = Math.max(1, ...hours)
  const rows = 6
  return (
    <div data-series-dots>
      <div className="grid gap-x-[0.2em]" style={{ gridTemplateColumns: 'repeat(24, minmax(0, 1fr))' }}>
        {hours.map((n, h) => {
          const lit = n ? Math.max(1, Math.round((n / most) * rows)) : 0
          return (
            <span key={h} className="flex flex-col-reverse items-center gap-[0.2em]">
              {/* The lit dots fill up their column from the foot as the hour figure counts: midnight first, the day across. */}
              {Array.from({ length: rows }, (_, r) => (
                <span key={r} className="relative size-[0.5em] rounded-full" style={{ background: MONO.dim }}>
                  {r < lit && <motion.span className="absolute inset-0 rounded-full" style={{ background: h === hour ? MONO.lit : MONO.ink }}
                    initial={at !== undefined && !still() ? { opacity: 0 } : false} animate={{ opacity: 1 }}
                    transition={{ duration: 0.25, ease: EASE, delay: (at ?? 0) + h * 0.025 + r * 0.04 }} />}
                </span>
              ))}
            </span>
          )
        })}
      </div>
      <div className="mt-[0.6em] flex justify-between border-t pt-[0.4em]" style={{ ...caps('0.6em', { color: MONO.grey, letterSpacing: '0.1em' }), borderColor: MONO.dim }}>
        <span>Midnight</span><span>6 am</span><span>Noon</span><span>6 pm</span><span>11 pm</span>
      </div>
    </div>
  )
}

/**
 * The season's habits as Mono Charts' dot matrix (the hours card the owner kept, "ok"): one row a habit, one dot a day
 * of the span, white where it was ticked at the day's close; a year is one dot a week, brighter the more of its days
 * were ticked. Each row ends with its count, so the dots and the figure always say the same thing.
 */
export function HabitDots({ habits, from, to, of, at }: { habits: { name: string; days: string[] }[]; from: string; to: string; /** Days of the span so far, which each count is out of. */ of: number; at?: number }): React.JSX.Element {
  const span = Math.max(1, dayjs(to).diff(dayjs(from), 'day') + 1)
  const weeks = span > 62
  const cells = weeks ? Math.ceil(span / 7) : span
  return (
    <div data-series-habits className="space-y-[0.8em]">
      {habits.map((habit, row) => {
        const ticked = new Set(habit.days)
        const fill = Array.from({ length: cells }, (_, i) => {
          if (!weeks) return ticked.has(dayjs(from).add(i, 'day').format('YYYY-MM-DD')) ? 1 : 0
          let n = 0
          for (let d = 0; d < 7; d++) n += ticked.has(dayjs(from).add(i * 7 + d, 'day').format('YYYY-MM-DD')) ? 1 : 0
          return n / 7
        })
        return (
          <div key={habit.name}>
            <div className="mb-[0.35em] flex items-baseline justify-between gap-[1em]" style={{ fontFamily: TYPE.label }}>
              <span className="min-w-0 truncate text-[0.95em]" style={{ color: MONO.ink, fontFamily: TYPE.serif }}>{habit.name}</span>
              <span className="shrink-0 tabular-nums" style={caps('0.62em', { color: MONO.grey })}>{num(habit.days.length)} of {num(of)} days</span>
            </div>
            <div className="grid gap-[0.16em]" style={{ gridTemplateColumns: `repeat(${Math.min(cells, 31)}, minmax(0, 1fr))` }}>
              {fill.map((n, i) => (
                <motion.span key={i} className="aspect-square w-full max-w-[0.55em] rounded-full" style={{ background: n ? (weeks ? `color-mix(in srgb, var(--wp-ink) ${Math.round(30 + 70 * n)}%, transparent)` : MONO.ink) : MONO.dim }}
                  initial={n && at !== undefined && !still() ? { opacity: 0.25 } : false} animate={{ opacity: 1 }}
                  transition={{ duration: 0.25, ease: EASE, delay: (at ?? 0) + row * 0.12 + i * 0.012 }} />
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}

/**
 * "The words you reach for" as a poster and a graph in one (work list 131, first point; the owner, 2 Dec, on the old
 * page: "straight dog shit"; the big-word posters 2026-12-01T1859-46 "TOMORROW" and -33): the word you wrote most set
 * huge in the display face, fitted to the column's width, in the page's ink; under it the next words, each a hairline
 * bar as long as its share with the word at its start and the count at its end, ruled like a ledger. Printed on the
 * page's own paper, not a card. The hero rises in first, then the bars draw out top first, the steps shortening.
 */
export function WordBars({ words, at }: { words: { word: string; n: number }[]; at?: number }): React.JSX.Element {
  const [top, ...rest] = words.slice(0, 8)
  const most = Math.max(1, top?.n ?? 1)
  // The hero fills the column: fewer letters, larger, never past its edge (cqw: the column's own width).
  const size = Math.min(34, 150 / Math.max(3, top?.word.length ?? 3))
  return (
    <div data-series-word-bars className="[container-type:inline-size]">
      {top && <motion.p className="m-0 leading-[0.85] tracking-[-0.02em]" style={{ fontFamily: TYPE.display, fontSize: `${size}cqw`, color: 'var(--wp-ink)' }}
        initial={at === undefined || still() ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE, delay: at ?? 0 }}>
        {top.word}
      </motion.p>}
      {top && <p className="m-0 mt-[1.1em] tabular-nums" style={caps('0.7em', { color: 'var(--wp-red)' })}><RollText text={`${num(top.n)} times`} at={at} /></p>}
      <ol className="m-0 mt-[1.2em] list-none space-y-[0.55em] border-t p-0 pt-[0.7em]" style={{ borderColor: 'color-mix(in srgb, var(--wp-ink) 30%, transparent)' }}>
        {rest.map((one, i) => (
          <li key={one.word} className="grid items-center gap-x-[0.8em]" style={{ gridTemplateColumns: 'minmax(5em, auto) minmax(0, 1fr) auto' }}>
            <span className="truncate text-[1.05em]" style={{ fontFamily: TYPE.serif }}>{one.word}</span>
            <span className="relative h-[0.5em]">
              <motion.span className="absolute inset-y-0 left-0 block" {...grow(at === undefined ? undefined : at + 0.3, i, 'x')}
                style={{ ...grow(at, i, 'x').style, width: `${Math.max(2, (one.n / most) * 100)}%`, background: `color-mix(in srgb, var(--wp-ink) ${i < 2 ? 70 : 40}%, transparent)` }} />
            </span>
            <span className="text-[0.8em] tabular-nums" style={{ color: 'var(--wp-quiet)', fontFamily: TYPE.label }}>{num(one.n)}×</span>
          </li>
        ))}
      </ol>
    </div>
  )
}

/**
 * Your themes as a countdown (the owner's own Wrapped, 2 Dec: "But one rose above them all. Cue the countdown."; the
 * "Our fan fave best sellers" and "1959 ... 1946" strips on the ui references board): each tag a strip of printer's
 * tape in the page's ink, its rank in red and its count at its end, laid down from the fifth up to the second, the
 * steps slowing as they near the top, so the first is held back for the tag beside them. One ink, never a colour per
 * tag (the 3 Dec run: "garish tag squares in dark").
 */
export function ThemeCountdown({ themes, at }: { themes: { name: string; n: number }[]; at?: number }): React.JSX.Element {
  // Laid down last to first: the fifth at once, each next one a beat later than the one before.
  const delayOf = (i: number): number => (at ?? 0) + 0.35 * (themes.length - 1 - i) + 0.08 * Math.pow(themes.length - 1 - i, 1.6)
  // Each strip pressed down with a soft tap of paper as it lands, so the count is heard as well as seen.
  useEffect(() => {
    if (at === undefined || still()) return
    const taps = themes.map((_, i) => window.setTimeout(() => paperSound('tap'), (delayOf(i) + 0.2) * 1000))
    return () => taps.forEach(clearTimeout)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <ol data-series-countdown className="m-0 list-none space-y-[0.7em] p-0">
      {themes.map((one, i) => (
        <motion.li key={one.name} data-series-rank={i + 2} className="flex items-center gap-[0.8em]"
          initial={at === undefined || still() ? false : { opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.32, ease: EASE, delay: delayOf(i) }}>
          <span className="w-[1.4em] shrink-0 text-right tabular-nums" style={{ fontFamily: TYPE.display, fontSize: '2em', lineHeight: 1, color: 'var(--wp-red)' }}>{i + 2}</span>
          <span className="flex min-w-0 items-baseline gap-[0.8em] px-[0.8em] py-[0.35em]" style={{ ...LIFT, background: 'var(--wp-ink)', color: 'var(--wp-page)', rotate: `${((i * 7) % 3) - 1}deg`,
            clipPath: 'polygon(0.6% 4%, 99.2% 0, 100% 52%, 99.4% 100%, 0 96%, 0.8% 48%)' }}>
            <span className="min-w-0 truncate" style={caps('1.05em', { letterSpacing: '0.1em' })}>#{one.name.length > 22 ? `${one.name.slice(0, 21)}…` : one.name}</span>
            <span className="shrink-0 tabular-nums" style={caps('0.7em', { opacity: 0.75 })}>{num(one.n)} {one.n === 1 ? 'note' : 'notes'}</span>
          </span>
        </motion.li>
      ))}
    </ol>
  )
}

/**
 * Your pictures as a stack of prints on the page (the "travelling treasures" stack and the stacked photographs on the
 * owner's board): white-bordered prints laid a little askew, the top one whole and large, cropped round its faces,
 * the rest fanned under it. A click puts the top print to the bottom of the pile. Motion off: it lies still.
 */
export function PrintStack({ pictures, at }: { pictures: { src: string; title: string; id: string }[]; at?: number }): React.JSX.Element {
  const [first, setFirst] = useState(0)
  const pile = pictures.slice(0, 5)
  const order = pile.map((_, i) => pile[(first + i) % pile.length])
  const TILT = [-2.5, 4, -6, 7, -9]
  return (
    <button type="button" data-series-prints aria-label={`${pile.length} of your pictures. Click for the next.`} onClick={() => pile.length > 1 && (paperSound('slide'), setFirst((was) => (was + 1) % pile.length))}
      className="relative mx-auto block aspect-[4/5] w-[min(86%,22em)] cursor-pointer">
      {[...order].reverse().map((one, k) => {
        const i = order.length - 1 - k
        return (
          <motion.span key={one.id} className="absolute inset-0 block" style={{ zIndex: 10 - i, ...LIFT }}
            initial={at === undefined || still() ? false : { opacity: 0, y: 24, rotate: 0 }}
            animate={{ opacity: 1, y: i * 3, x: i * 4, rotate: TILT[i] ?? 0 }}
            transition={{ type: 'spring', stiffness: 160, damping: 22, delay: at === undefined ? 0 : at + 0.09 * (order.length - 1 - i) }}>
            <Print src={one.src} title={one.title} />
          </motion.span>
        )
      })}
    </button>
  )
}

/** One print: a white border, the picture cropped round its faces, a faint sheen of photographic paper. */
function Print({ src, title }: { src: string; title: string }): React.JSX.Element {
  const focus = useFaceFocus(src, 0.8)
  const framed = useFramed(src)
  return (
    <span className="block size-full p-[5%] pb-[14%]" style={{ background: 'linear-gradient(170deg, #fdfbf5, #f3eee2)' }}>
      <span className="relative block size-full overflow-hidden" style={{ background: '#2a241e' }}>
        <img data-series-print src={src} alt={title} draggable={false} decoding="async" className="block size-full object-cover transition-opacity duration-300" style={{ objectPosition: focus, opacity: framed ? 1 : 0 }} />
        <span aria-hidden className="absolute inset-0" style={{ background: 'linear-gradient(135deg, rgb(255 255 255 / 0.16), transparent 40%)', boxShadow: 'inset 0 0 0 1px rgb(0 0 0 / 0.12)' }} />
      </span>
    </span>
  )
}

/**
 * The closing sheet of stamps, after the Japan 100 trio on the owner's board: each a wide stamp, the left half pure
 * type (the figure as the hero, what it counts in small capitals, what it is set against under it), the right half an
 * engraved panel of fine lines with a crest in a ring, so no stamp is a number over an empty middle (the owner, 3 Dec:
 * "cards that are mostly empty are also tacky"). The figure is sized by its length so it never runs off its stamp
 * ("1 h 35 min"). The first breaks the set in solid cloth. Laid one after another, the last postmarked.
 */
export function StampSheet({ figures, period, at, from }: { figures: { label: string; value: ReactNode; note?: string; long: number }[]; period: Period; at?: number; from: string }): React.JSX.Element {
  const cloth = clothInk(period)
  return (
    <div data-series-figures className="grid grid-cols-2 gap-[0.8em]">
      {figures.flatMap((one, i) => {
        const solid = i === 0
        const ink = solid ? PRINT.paper : PRINT.ink
        const line = solid ? 'rgb(247 241 227 / 0.4)' : `color-mix(in srgb, ${cloth} 55%, transparent)`
        return [
          <StampThud key={one.label} at={at === undefined ? undefined : at + i * 0.07} />,
          <motion.div key={one.label + ':stamp'} data-series-figure={one.label} className="relative aspect-[2/1] [container-type:inline-size]" style={LIFT}
            initial={at === undefined ? false : { opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24, ease: EASE, delay: (at ?? 0) + i * 0.07 }}>
            <svg aria-hidden viewBox="0 0 200 100" preserveAspectRatio="none" className="absolute inset-0 size-full">
              <path d={perforated(200, 100, 20)} fill={solid ? cloth : PRINT.paper} />
            </svg>
            <span aria-hidden className="absolute inset-0 opacity-50 mix-blend-multiply" style={{ backgroundImage: 'var(--wp-grain)', backgroundSize: '110px', clipPath: 'inset(4%)' }} />
            <div className="absolute inset-[7%_5%_9%_6%] flex">
              <div className="flex min-w-0 flex-[1.2] flex-col pr-[4cqw]" style={{ color: ink }}>
                <span className="tabular-nums whitespace-nowrap" style={{ fontFamily: TYPE.display, fontSize: `${Math.min(17, 84 / Math.max(2.5, one.long))}cqw`, lineHeight: 0.9, color: solid ? PRINT.paper : cloth }}>{one.value}</span>
                <span className="mt-auto" style={caps('4.2cqw', { letterSpacing: '0.08em' })}>{one.label}</span>
                {one.note && <span className="mt-[1cqw] truncate" style={caps('3.2cqw', { fontWeight: 600, letterSpacing: '0.04em', opacity: 0.72 })}>{one.note}</span>}
              </div>
              {/* The engraved panel: hairlines across, a crest in a ring over them, the series code in its corner. */}
              <div className="relative flex-1 overflow-hidden" style={{ backgroundImage: `repeating-linear-gradient(180deg, ${line} 0 0.7px, transparent 0.7px 2.6px)` }}>
                <span aria-hidden className="absolute top-1/2 left-1/2 grid size-[62%] -translate-1/2 place-items-center rounded-full [&_svg]:size-[78%]"
                  style={{ background: solid ? cloth : PRINT.paper, boxShadow: `0 0 0 0.8cqw ${solid ? cloth : PRINT.paper}, 0 0 0 1.1cqw ${line}`, color: solid ? PRINT.paper : cloth }}
                  dangerouslySetInnerHTML={{ __html: TAG_ART[hashOf(one.label) % TAG_ART.length] }} />
                <span aria-hidden className="absolute right-[3%] bottom-[2%]" style={caps('2.6cqw', { color: ink, opacity: 0.7, letterSpacing: '0.06em' })}>No.{i + 1} {yearMark(from)}</span>
              </div>
            </div>
            {i === figures.length - 1 && <Postmark at={at === undefined ? undefined : at + i * 0.07 + 0.3} className="-right-[8%] -bottom-[14%] w-[48%]" waves={false} />}
          </motion.div>
        ]
      })}
    </div>
  )
}

/** A stamp's own thud as it is set down: a soft paper tap, so a sheet of six is heard landing one by one. */
function StampThud({ at }: { at?: number }): null {
  useCue(at, () => paperSound('tap'))
  return null
}
