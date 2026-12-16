import { Fragment, useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { animate, motion, useMotionTemplate, useMotionValue, useTransform, type TargetAndTransition, type Transition } from 'motion/react'
import { EASE, still } from '@/lib/motion'
import { pageTurn, paper as paperSound, stamp as stampSound } from '@/lib/sound'
import { barsOf, issueOf, SPAN_INK } from '@/lib/share-card'
import { dayjs, num, plural } from '../../../../main/dates'
import { barCount, hourName, hourTicks, tickAlign } from '@/lib/hour-chart'
import { TYPE } from './wrap-look'
import { Avatar } from './avatar'
import { RollText } from './wrap-art'
import { CancelMark, PRESS } from './ink'
import { paintingCredit } from './scenery'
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

/** A once-only sound at a moment of the page's motion (the thump of a postmark, a tag's strip tapped down). */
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
 * `teeth` along the width; the height gets as many as fit at the same pitch. `coil`: a coil stamp's, torn from a roll,
 * its top and foot cut straight and only its sides perforated (R038, the GOJIRA stamp on the owner's board).
 */
const perforated = (w: number, h: number, teeth: number, coil = false): string => {
  const pitch = w / teeth
  const r = pitch * 0.3
  const down = Math.max(1, Math.round(h / pitch))
  const step = h / down
  let d = 'M0 0'
  if (!coil) for (let i = 0; i < teeth; i++) { const x = (i + 0.5) * pitch; d += ` L${x - r} 0 A${r} ${r} 0 0 0 ${x + r} 0` }
  d += ` L${w} 0`
  for (let i = 0; i < down; i++) { const y = (i + 0.5) * step; d += ` L${w} ${y - r} A${r} ${r} 0 0 0 ${w} ${y + r}` }
  d += ` L${w} ${h}`
  if (!coil) for (let i = teeth - 1; i >= 0; i--) { const x = (i + 0.5) * pitch; d += ` L${x + r} ${h} A${r} ${r} 0 0 0 ${x - r} ${h}` }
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
    <div data-series-receipt className="relative mx-auto w-full max-w-[22em] [transform:rotate(1.2deg)]" style={{ color: PRINT.ink, filter: 'drop-shadow(0 1px 1px rgb(30 20 10 / 0.2)) drop-shadow(0 12px 18px rgb(30 20 10 / 0.18))' }}>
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

/** The heavy face of a stamp's title band (GOJIRA's condensed black capitals): Archivo Black, shipped for the Brutal style. */
const HEAVY = "'Archivo Black', 'Helvetica Neue', sans-serif"
/** The CC0 cut-paper shapes the ticket on Home prints (assets/stamp-art, its README says where each came from). */
const TAG_ART = Object.values(import.meta.glob('../../assets/stamp-art/*.svg', { eager: true, query: '?raw', import: 'default' }) as Record<string, string>)
const hashOf = (text: string): number => [...text].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0
/**
 * The public-domain paintings the app ships (assets/scenery, credited in scenery.tsx), for a printed thing with no
 * picture of the person's own to carry. The moonlit ones are left out: printed small they read as a black square.
 */
const PAINTED = Object.entries(import.meta.glob('../../assets/scenery/*.webp', { eager: true, import: 'default' }) as Record<string, string>)
  .map(([path, src]) => ({ src, name: path.replace(/^.*\//, '').replace(/\.webp$/, '') }))
  .filter((one) => !/moon|night|twilight|dnieper/.test(one.name))
/**
 * The paintings given out since the digest opened, by seed, so no painting is printed twice in one digest: the Lines
 * page and the Themes stamp both drew Turner's Dido building Carthage (the 13 Dec walk). A seed keeps its painting for
 * as long as the digest is open; `freshPaintings` starts the count again as one opens.
 */
const given = new Map<string, (typeof PAINTED)[number]>()
export const freshPaintings = (): void => given.clear()
/** A painting for a seed, the same one each time; one by the painter quoted first, when the app ships one of theirs. */
export const paintingFor = (seed: string, painter?: string | null): { src: string; title: string; credit: string | null } => {
  const who = painter?.trim().toLowerCase() ?? ''
  const key = `${seed}|${who}`
  let one = given.get(key)
  if (!one) {
    const taken = new Set([...given.values()].map((each) => each.name))
    const by = who.length >= 4 ? PAINTED.find((each) => !taken.has(each.name) && (paintingCredit(each.name) ?? '').toLowerCase().includes(who)) : undefined
    const start = hashOf(seed) % PAINTED.length
    one = by ?? PAINTED.map((_, i) => PAINTED[(start + i) % PAINTED.length]).find((each) => !taken.has(each.name)) ?? PAINTED[start]
    given.set(key, one)
  }
  const credit = paintingCredit(one.name)
  return { src: one.src, title: credit ?? one.name, credit }
}
/** A long tag set on two lines, broken at the hyphen or space nearest its middle (the hyphen kept on the first). */
const splitName = (name: string): string[] => {
  const cuts = [...name.matchAll(/[-\s_/]/g)].map((one) => one.index!)
  if (!cuts.length) return [name]
  const at = cuts.reduce((best, i) => (Math.abs(i - name.length / 2) < Math.abs(best - name.length / 2) ? i : best))
  return [name.slice(0, at + (name[at] === '-' ? 1 : 0)), name.slice(at + 1)]
}

/**
 * The postmark, struck by hand over a corner (Prey '26, Side Step '26, the J-stamp, Kyoto 84c): a cancel in real ink
 * (ink.tsx CancelMark), the place round the top of its ring and the date round its foot, a few degrees off square, its
 * cancel lines running off to one side. The ink sits into the paper: multiplied over the stamp and the picture on a
 * light page, laid plain on a dark one, where multiplying would sink it to nothing.
 */
export function Postmark({ at, className = '', style, label, waves = null, ink = PRINT.ink, seed = 3, tilt = -9 }: { at?: number; className?: string; style?: CSSProperties; /** The date, set round the ring's foot. */ label?: string; /** Which way the cancel lines run off; none where they would run over words. */ waves?: 'left' | 'right' | null; /** The cancel's ink: black on paper, or the page's red where part of it lies on the page itself. */ ink?: string; seed?: number; tilt?: number }): React.JSX.Element {
  useCue(at, stampSound)
  return (
    <motion.svg aria-hidden data-series-postmark viewBox="0 0 120 60" className={`pointer-events-none absolute overflow-visible ${className}`} style={{ mixBlendMode: 'var(--wp-blend, multiply)' as CSSProperties['mixBlendMode'], ...style }}
      initial={at === undefined || still() ? false : { opacity: 0, scale: 1.25 }} animate={{ opacity: ink === PRINT.ink ? 0.78 : 0.92, scale: 1 }}
      transition={{ duration: 0.12, ease: 'easeInOut', delay: at ?? 0 }}>
      <CancelMark cx={30} cy={30} r={24} place="HALIGTREE" date={label} waves={waves} ink={ink} seed={seed} tilt={tilt} />
    </motion.svg>
  )
}

/** Small capitals in the label face, for the metadata a printed thing carries. */
const caps = (size: string, extra: CSSProperties = {}): CSSProperties => ({ fontFamily: TYPE.label, fontSize: size, fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', lineHeight: 1.1, ...extra })

/**
 * A tag's stamp (the owner, 3 Dec, pointing the tag page at R038 GOJIRA and R118 YAMANASHI on the board): a coil
 * stamp, its sides perforated and its top and foot cut straight, on cream paper with a tooth to it, aged a little at
 * its edges; a picture printed to the edges of its field inside an ink keyline, a fine screen and the paper's grain
 * over it and the light falling off to its corners; the count as the stamp's value in its top corner, set as "12c"
 * is; and GOJIRA's title band at its foot, a cell with the tag's mark and the name in heavy condensed capitals, the
 * keyline printed a hair off register as a real printing's is. One of the person's pictures from the tag's own notes,
 * else one of the paintings the app ships, credited under it. It lands with the stamp's thud, then is franked: the
 * cancel pressed over its top corner in the page's red, which reads on the stamp's cream and on the page round it in
 * light and in dark alike (black ink off the stamp vanished on the dark page and read as a stray ring, 3 Dec).
 */
function CoilStamp({ name, count, unit, picture, at, className, postDay }: { name: string; count: number; unit: string; picture?: { src: string; title: string } | null; at?: number; className: string; /** The day in the postmark's rings ("3 DEC"). */ postDay?: string }): React.JSX.Element {
  const id = useId().replace(/[^a-z0-9]/gi, '')
  const painting = picture ? null : paintingFor(`tag:${name}`)
  // The name sized to its band; on two lines once one would set too small.
  const parts = name.length > 13 ? splitName(name) : [name]
  const longest = Math.max(...parts.map((one) => one.length))
  const size = Math.min(parts.length > 1 ? 7 : 12, 58 / (longest * 0.66))
  const paper = perforated(100, 128, 11, true)
  return (
    <figure className={`m-0 ${className}`}>
      <motion.div data-series-stamp="tag" data-stamp-art={picture ? 'yours' : 'painting'} className="relative aspect-[100/128] w-full [container-type:inline-size]" style={LIFT} {...setDown(at)}>
        <StampThud at={at === undefined ? undefined : at + 0.2} />
        <svg aria-hidden viewBox="0 0 100 128" className="absolute inset-0 size-full">
          <defs>
            {/* The paper's tooth: a fine fibre noise in a warm grey, cut to the paper's own perforated shape. */}
            <filter id={`${id}tooth`} x="0" y="0" width="100%" height="100%">
              <feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="3" seed="7" />
              <feColorMatrix values="0 0 0 0 0.42  0 0 0 0 0.34  0 0 0 0 0.24  0 0 0 -1.3 0.85" />
              <feComposite in2="SourceGraphic" operator="in" />
            </filter>
            <radialGradient id={`${id}age`} cx="50%" cy="48%" r="72%">
              <stop offset="62%" stopColor="#e8dcc0" stopOpacity="0" />
              <stop offset="100%" stopColor="#d6c39b" stopOpacity="0.8" />
            </radialGradient>
          </defs>
          <path d={paper} fill={PRINT.paper} />
          <path d={paper} fill={`url(#${id}age)`} />
          <path d={paper} fill="#000" filter={`url(#${id}tooth)`} opacity="0.5" />
        </svg>
        {/* The ink's slip: the keyline printed twice, the second a hair off. */}
        <span aria-hidden className="absolute top-[5.3%] right-[7.3%] bottom-[4.1%] left-[8.7%]" style={{ boxShadow: `inset 0 0 0 0.6cqw color-mix(in srgb, ${PRINT.ink} 28%, transparent)` }} />
        <div className="absolute top-[4.7%] right-[8%] bottom-[4.7%] left-[8%] flex flex-col gap-[1.3cqw] p-[0.9cqw]" style={{ background: PRINT.ink }}>
          <div data-series-stamp-picture className="relative min-h-0 flex-1 overflow-hidden" style={{ background: '#2d3a4f' }}>
            {picture
              ? <Detail src={picture.src} title={picture.title} zoom={1.1} className="size-full [&_img]:[filter:saturate(1.1)_contrast(1.08)]" />
              : <img src={painting!.src} alt={painting!.title} draggable={false} decoding="async" className="block size-full object-cover" style={{ filter: 'saturate(1.12) contrast(1.06)' }} />}
            {/* Printed, not shown on a screen: a fine screen of dots, the paper's grain through the ink, the light falling off. */}
            <span aria-hidden className="absolute inset-0 opacity-[0.16] mix-blend-multiply" style={{ backgroundImage: 'radial-gradient(circle, #000 0.22cqw, transparent 0.3cqw)', backgroundSize: '0.9cqw 0.9cqw' }} />
            <span aria-hidden className="absolute inset-0 opacity-45 mix-blend-multiply" style={{ backgroundImage: 'var(--wp-grain)', backgroundSize: '100px' }} />
            <span aria-hidden className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 80% 75% at 50% 45%, transparent 55%, rgb(20 14 8 / 0.34))' }} />
            {/* The value, as "12c" is set: the count large, what it counts small under it, white over a soft shade. */}
            <span data-series-stamp-value className="absolute top-[2.4cqw] right-[3cqw] flex flex-col items-end" style={{ color: '#fbf7ee', textShadow: '0 0.2cqw 0.6cqw rgb(0 0 0 / 0.45), 0 0 3cqw rgb(0 0 0 / 0.4)' }}>
              <span className="tabular-nums" style={{ fontFamily: HEAVY, fontSize: count > 999 ? '9cqw' : '13cqw', lineHeight: 0.95, letterSpacing: '-0.02em' }}>{num(count)}</span>
              <span style={caps('max(3.6cqw, var(--wp-floor, 0px))', { letterSpacing: '0.18em' })}>{unit}</span>
            </span>
          </div>
          <div data-series-stamp-band className="flex h-[17cqw] shrink-0 gap-[1.3cqw]">
            <span aria-hidden className="grid aspect-square h-full place-items-center" style={{ background: PRINT.paper, color: PRINT.ink, fontFamily: HEAVY, fontSize: '10.5cqw', lineHeight: 1 }}>#</span>
            <span className="flex min-w-0 flex-1 flex-col justify-center overflow-hidden px-[2.6cqw]" style={{ background: PRINT.paper, color: PRINT.ink }}>
              {parts.map((one) => (
                <span key={one} className="block whitespace-nowrap uppercase" style={{ fontFamily: HEAVY, fontSize: `${size}cqw`, lineHeight: 0.98, transform: 'scaleX(0.84)', transformOrigin: 'left center', textShadow: '0.3cqw 0.2cqw 0 rgb(196 64 44 / 0.22)' }}>{one}</span>
              ))}
            </span>
          </div>
        </div>
        {/* The cancel over the picture's top corner, rings only (no lines over the value or the name). */}
        <Postmark at={at === undefined ? undefined : at + 0.75} ink="var(--wp-red)" label={postDay} waves="left" seed={hashOf(name) % 50} className="top-[-11.7%] left-[-15%] w-full" />
      </motion.div>
      {painting?.credit && <figcaption className="mt-[0.9em] text-center text-balance" style={caps('0.66em', { color: 'var(--wp-quiet)', letterSpacing: '0.08em', fontWeight: 600 })}>After {painting.credit}</figcaption>}
    </figure>
  )
}

/**
 * The week's stamp (Kokuro 1995, Kitsune 46c, Side Step '26): perforated paper, a field in the cloth with a frame line
 * inside it and engraved hairlines across its foot, the issue's numeral huge with a round full stop, the year's mark in
 * the value corner, the span in small capitals. `blank`: the quiet page's stamp, no numeral. `at`: set down then.
 */
export function SeriesStamp({ period, from, words, blank = false, at, mark = true, picture, tag, className = '' }: { period: Period; from: string; /** A tag's stamp instead of the span's: a coil stamp with its picture, its count as the value and its name in the title band (CoilStamp). */ tag?: { name: string; count: number; unit: string; picture?: { src: string; title: string } | null }; /** The span, in small capitals at its foot. */ words: string; blank?: boolean; at?: number; /** The postmark, pressed after it lands. */ mark?: boolean; /** One of your pictures, printed in the stamp's field in the cloth's ink, as a stamp's engraving is. */ picture?: { src: string; title: string }; className?: string }): React.JSX.Element {
  if (tag) return <CoilStamp {...tag} at={at} className={className} postDay={dayjs(from).format('D MMM').toUpperCase()} />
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
      {mark && <Postmark at={at === undefined ? undefined : at + 0.3} tilt={12} seed={7} label={dayjs(from).format('D MMM').toUpperCase()} className="top-[2%] right-[-10%] w-[44%] opacity-90" />}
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
 * The year's cassette, drawn as a real one lying on the desk, top down (the owner, 3 Dec, of the flat one: "still
 * tacky, you can do better than this"; after the board's studio1.04, Mix Tape, the red Side 01 and the pink HD.8):
 * a moulded shell in the year's cloth with its fine ribbing round the rim, a bevel catching the light, five steel
 * screws, the raised foot with its head openings and the tape showing through; a paper label, a little worn, with a
 * printed band in the cloth, the side letter in its box, "my 2026, kept" written on it by hand in pen, a typed line
 * for its two sides and a red dot sticker; the smoked window over the wound tape and the white toothed hubs, which
 * turn as a tape plays. Its one motion: set down, then the hubs turn.
 */
export function SeriesCassette({ from, at, className = '' }: { from: string; at?: number; className?: string }): React.JSX.Element {
  const id = useId().replace(/[^a-z0-9]/gi, '')
  const cloth = clothInk('year')
  const year = dayjs(from).format('YYYY')
  const cy = 45
  // How far through the year the tape has run: the left spool full at New Year, the right one by December.
  const run = Math.min(1, Math.max(0, dayjs().diff(dayjs(from).startOf('year'), 'day') / 365))
  const hub = (cx: number, wound: number): React.JSX.Element => (
    <g>
      {/* The tape wound on this spool, brown and glossy, as wide as what has run onto it. */}
      <circle cx={cx} cy={cy} r={7.2 + wound * 9} fill="#2e2018" />
      <circle cx={cx} cy={cy} r={7.2 + wound * 9} fill={`url(#${id}tape)`} />
      {/* The hub turns: once as the cassette is set down, then slowly on, as a tape plays (Motion off: still). */}
      <motion.g style={{ originX: `${cx}px`, originY: `${cy}px`, transformBox: 'view-box' } as CSSProperties} initial={false}
        animate={still() ? { rotate: 0 } : { rotate: [0, 360] }} transition={still() ? { duration: 0 } : { duration: 9, ease: 'easeInOut', repeat: Infinity, delay: (at ?? 0) + 0.35 }}>
        <circle cx={cx} cy={cy} r="6.4" fill="#ece8df" />
        <circle cx={cx} cy={cy} r="6.4" fill={`url(#${id}hubShade)`} />
        <circle cx={cx} cy={cy} r="3.3" fill="#17130f" />
        {[0, 60, 120, 180, 240, 300].map((a) => <rect key={a} x={cx - 0.65} y={cy - 3.4} width="1.3" height="1.7" fill="#ece8df" transform={`rotate(${a} ${cx} ${cy})`} />)}
      </motion.g>
    </g>
  )
  const screw = (x: number, y: number): React.JSX.Element => (
    <g key={`${x}-${y}`}>
      <circle cx={x} cy={y} r="2.7" fill="#000" opacity="0.35" />
      <circle cx={x} cy={y} r="2.2" fill={`url(#${id}steel)`} />
      <path d={`M${x - 1.4} ${y + 0.4} L${x + 1.4} ${y - 0.4}`} stroke="#3a3836" strokeWidth="0.55" strokeLinecap="round" />
    </g>
  )
  const shell = `color-mix(in srgb, ${cloth} 78%, #0b0710)`
  return (
    <motion.div data-series-cassette className={`relative ${className}`} style={{ ...LIFT, rotate: '-2.5deg' }} {...setDown(at)}>
      <svg role="img" aria-label={`The ${year} cassette: side A, January to June; side B, July to December`} viewBox="0 0 160 102" className="block w-full overflow-visible"
        style={{ filter: 'drop-shadow(0 1.5px 1.5px rgb(0 0 0 / 0.35)) drop-shadow(0 12px 16px rgb(0 0 0 / 0.3))' }}>
        <defs>
          <linearGradient id={`${id}light`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0.2" />
            <stop offset="0.4" stopColor="#fff" stopOpacity="0.03" />
            <stop offset="1" stopColor="#000" stopOpacity="0.32" />
          </linearGradient>
          {/* The moulded rim's fine ribbing, as on the red Side 01. */}
          <pattern id={`${id}ribs`} width="1.3" height="4" patternUnits="userSpaceOnUse"><rect width="0.55" height="4" fill="#000" opacity="0.22" /><rect x="0.55" width="0.3" height="4" fill="#fff" opacity="0.07" /></pattern>
          {/* Plastic and paper are never one flat colour: a fine mottle over each. */}
          <filter id={`${id}grain`} x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="5" />
            <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.6 1.1" />
            <feComposite in2="SourceGraphic" operator="in" />
          </filter>
          <filter id={`${id}fibre`} x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.9 1.8" numOctaves="3" seed="12" />
            <feColorMatrix values="0 0 0 0 0.45  0 0 0 0 0.37  0 0 0 0 0.25  0 0 0 -1.4 0.95" />
            <feComposite in2="SourceGraphic" operator="in" />
          </filter>
          {/* The label's age: darker toward its edges, a scuff where a thumb has rubbed it. */}
          <radialGradient id={`${id}age`} cx="50%" cy="45%" r="70%"><stop offset="0.6" stopColor="#c9b48a" stopOpacity="0" /><stop offset="1" stopColor="#b59a6a" stopOpacity="0.55" /></radialGradient>
          <radialGradient id={`${id}steel`} cx="0.35" cy="0.3" r="0.8"><stop offset="0" stopColor="#f4f4f2" /><stop offset="0.55" stopColor="#a9a7a3" /><stop offset="1" stopColor="#5d5b58" /></radialGradient>
          <radialGradient id={`${id}hubShade`} cx="0.4" cy="0.35" r="0.7"><stop offset="0.5" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity="0.3" /></radialGradient>
          <radialGradient id={`${id}tape`} cx="0.35" cy="0.3" r="0.8"><stop offset="0" stopColor="#b9875a" stopOpacity="0.5" /><stop offset="0.55" stopColor="#b9875a" stopOpacity="0.08" /><stop offset="1" stopColor="#000" stopOpacity="0.3" /></radialGradient>
          <linearGradient id={`${id}glass`} x1="0" y1="0" x2="0.3" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.26" /><stop offset="0.35" stopColor="#fff" stopOpacity="0.04" /><stop offset="0.36" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#fff" stopOpacity="0.06" /></linearGradient>
          <clipPath id={`${id}window`}><rect x="45" y="35" width="70" height="20" rx="4" /></clipPath>
          {/* The label with the window cut out of it. */}
          <mask id={`${id}cut`}><rect x="0" y="0" width="160" height="102" fill="#fff" /><rect x="43.5" y="33.5" width="73" height="23" rx="5" fill="#000" /></mask>
        </defs>
        {/* The shell: moulded plastic in the cloth, ribbed round its rim, a bevel catching the light along its top and left. */}
        <rect x="0" y="0" width="160" height="102" rx="5" style={{ fill: shell }} />
        <rect x="0" y="0" width="160" height="102" rx="5" fill={`url(#${id}ribs)`} />
        <rect x="0" y="0" width="160" height="102" rx="5" fill="#000" filter={`url(#${id}grain)`} opacity="0.35" />
        <rect x="0" y="0" width="160" height="102" rx="5" fill={`url(#${id}light)`} />
        <rect x="0.5" y="0.5" width="159" height="101" rx="4.6" fill="none" stroke="#fff" strokeOpacity="0.22" strokeWidth="0.7" />
        <rect x="0.2" y="0.2" width="159.6" height="101.6" rx="4.8" fill="none" stroke="#000" strokeOpacity="0.5" strokeWidth="0.4" />
        {/* The recess the label sits in. */}
        <rect x="8" y="4.5" width="144" height="68" rx="3" fill="#000" opacity="0.28" />
        <rect x="8" y="4.5" width="144" height="68" rx="3" fill="none" stroke="#fff" strokeOpacity="0.12" strokeWidth="0.5" transform="translate(0.4 0.5)" />
        {/* What shows through the window: the smoked inside, the tape across between the spools, the hubs. */}
        <rect x="45" y="35" width="70" height="20" rx="4" fill="#120e0c" />
        <g clipPath={`url(#${id}window)`}>
          <rect x="45" y="35" width="70" height="20" fill={shell} opacity="0.35" />
          {hub(62, 1 - run)}
          {hub(98, run)}
          {[52, 58, 64, 70, 76, 82, 88, 94, 100, 106].map((x) => <path key={x} d={`M${x} 35.6 V37.4`} stroke="#fff" strokeOpacity="0.45" strokeWidth="0.35" />)}
        </g>
        <rect x="45" y="35" width="70" height="20" rx="4" fill={`url(#${id}glass)`} stroke="#000" strokeOpacity="0.6" strokeWidth="0.5" />
        {/* The label: paper, a little worn, its band printed in the cloth. */}
        <g mask={`url(#${id}cut)`}>
          <rect x="10" y="6.5" width="140" height="64" rx="2" fill={PRINT.paper} />
          <rect x="10" y="6.5" width="140" height="64" rx="2" fill="#000" filter={`url(#${id}fibre)`} opacity="0.5" />
          <rect x="10" y="6.5" width="140" height="64" rx="2" fill={`url(#${id}age)`} />
          <rect x="10" y="59.5" width="140" height="11" style={{ fill: cloth }} opacity="0.94" />
          <rect x="10" y="59.5" width="140" height="11" fill="#000" filter={`url(#${id}fibre)`} opacity="0.35" />
          {[18, 25.5].map((y) => <path key={y} d={`M27 ${y} H142`} stroke={PRINT.quiet} strokeWidth="0.3" opacity="0.6" />)}
        </g>
        {/* The side letter in its printed box, as on the Stone Temple Pilots tape and the HD.8's "A". */}
        <rect x="14" y="10" width="9" height="10" fill="none" stroke={PRINT.ink} strokeWidth="0.6" />
        <text x="18.5" y="18.2" textAnchor="middle" fontSize="8" fontWeight="700" fill={PRINT.ink} style={{ fontFamily: TYPE.label }}>A</text>
        {/* Written by hand, in pen, a little off the line. */}
        <text x="29" y="17" fontSize="9" fill="#1f2a4a" transform="rotate(-1.2 29 17)" style={{ fontFamily: TYPE.hand }}>my {year}, kept</text>
        <text x="29" y="24.6" fontSize="2.9" letterSpacing="0.2" fill={PRINT.ink} opacity="0.8" style={{ fontFamily: 'ui-monospace, Menlo, monospace' }}>SIDE A: JANUARY TO JUNE   SIDE B: JULY TO DECEMBER</text>
        {/* The red dot sticker, as on the Mix Tape, a touch off round where it was pressed down. */}
        <ellipse cx="143" cy="13.5" rx="3.6" ry="3.45" fill="#c8402e" />
        <ellipse cx="142.2" cy="12.6" rx="1.6" ry="1" fill="#fff" opacity="0.22" />
        {/* Either side of the window: the length and the year, typed. */}
        <text x="16" y="44" fontSize="2.6" letterSpacing="0.3" fill={PRINT.quiet} style={{ fontFamily: 'ui-monospace, Menlo, monospace' }}>C-365</text>
        <text x="16" y="48" fontSize="2.6" letterSpacing="0.3" fill={PRINT.quiet} style={{ fontFamily: 'ui-monospace, Menlo, monospace' }}>TYPE I</text>
        <text x="144" y="49" textAnchor="end" fontSize="11" style={{ fontFamily: TYPE.display, fill: cloth }}>{year}</text>
        <text x="16" y="66.6" fontSize="3.4" fontWeight="700" letterSpacing="0.7" fill={PRINT.paper} style={{ fontFamily: TYPE.label }}>HALIGTREE</text>
        <text x="144" y="66.6" textAnchor="end" fontSize="3" letterSpacing="0.5" fill={PRINT.paper} opacity="0.85" style={{ fontFamily: 'ui-monospace, Menlo, monospace' }}>365 DAYS · NORMAL POSITION</text>
        {/* The raised foot, with its head openings and the tape showing at the middle one. */}
        <path d="M30 102 L36.5 77 H123.5 L130 102 Z" style={{ fill: shell }} />
        <path d="M30 102 L36.5 77 H123.5 L130 102 Z" fill="#fff" opacity="0.06" />
        <path d="M36.5 77 H123.5" stroke="#fff" strokeOpacity="0.2" strokeWidth="0.6" />
        <path d="M30 102 L36.5 77" stroke="#000" strokeOpacity="0.35" strokeWidth="0.5" />
        <circle cx="43" cy="94" r="2.6" fill="#0d0a08" />
        <circle cx="117" cy="94" r="2.6" fill="#0d0a08" />
        <rect x="55" y="90.5" width="4.4" height="4.4" fill="#0d0a08" />
        <rect x="100.6" y="90.5" width="4.4" height="4.4" fill="#0d0a08" />
        <rect x="71" y="89" width="18" height="8" rx="0.8" fill="#0d0a08" />
        <rect x="72.2" y="93.6" width="15.6" height="2" fill="#4a3324" />
        {/* Wear: a few fine scuffs in the plastic. */}
        <path d="M134 80 l9 -3 M140 86 l6 -1.5 M18 84 l5 2" stroke="#fff" strokeOpacity="0.12" strokeWidth="0.35" strokeLinecap="round" />
        {[[4.5, 4.5], [155.5, 4.5], [4.5, 97.5], [155.5, 97.5], [80, 82]].map(([x, y]) => screw(x, y))}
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
  // Three across on a narrow page, so a ticket's month and "days" stay readable (4 to 6 px at 820 wide, the 13 Dec walk).
  return (
    <div data-series-sheet className="grid grid-cols-3 gap-[0.5em] @2xl:grid-cols-4">
      {days.map((n, i) => {
        const m = dayjs(from).add(i, 'month')
        const ahead = m.isAfter(now, 'month')
        return (
          <div key={i} data-series-month={m.format('MM')} className="flex aspect-[1.7/1] overflow-hidden rounded-[3px] [container-type:inline-size]"
            style={{ background: PRINT.paper, color: PRINT.ink, opacity: ahead ? 0.3 : n ? 1 : 0.6, boxShadow: '0 1px 2px rgb(30 20 10 / 0.18)' }}>
            <span className="w-[16%] shrink-0" style={{ background: cloth }} />
            <span className="flex min-w-0 flex-1 flex-col justify-between p-[6cqw_7cqw]">
              <span style={caps('max(11cqw, var(--wp-floor, 0px))', { fontWeight: 800 })}>{m.format('MMM')}</span>
              {n > 0 && <span className="flex items-baseline gap-[4cqw]"><span className="tabular-nums" style={{ fontFamily: TYPE.display, fontSize: '30cqw', lineHeight: 0.8, color: cloth }}>{num(n)}</span><span style={caps('max(10.5cqw, var(--wp-floor, 0px))', { color: PRINT.quiet, letterSpacing: '0.06em' })}>{n === 1 ? 'day' : 'days'}</span></span>}
            </span>
          </div>
        )
      })}
    </div>
  )
}

/** Plain cloth spines in a few muted inks (R163's rust, greys and charcoal), each with the ink its title is set in. */
const SPINES = [{ cloth: '#9c4421', ink: '#f6eee2' }, { cloth: '#bcb8b1', ink: '#1f1c19' }, { cloth: '#2b2927', ink: '#efe8dc' }, { cloth: '#d1cdc6', ink: '#1f1c19' }, { cloth: '#5c564f', ink: '#f3ece0' }]
/** The book turned to face you: charcoal cloth, cream ink, as R163's. */
const BOOK = { cloth: '#242220', ink: '#eee7da' }
/** A title kept whole: cut only past 70 letters, and then at a word. */
const whole = (title: string): string => (title.length > 70 ? `${title.slice(0, 69).replace(/\s+\S*$/, '')}…` : title)

/** A title down a spine, read top to bottom, sized to fit whole: one column, or two broken at a word when it is long. */
function SpineTitle({ title, along }: { title: string; along: number }): React.JSX.Element {
  const text = whole(title)
  const one = along / (text.length * 0.56)
  const size = one >= 0.7 ? Math.min(0.95, one) : Math.max(0.58, Math.min(0.78, (2 * along) / (text.length * 0.56)))
  return <span className="block" style={{ writingMode: 'vertical-rl', fontFamily: TYPE.label, fontWeight: 600, fontSize: `${size}em`, lineHeight: 1.08, height: `${along / size}em`, wordBreak: 'keep-all', overflowWrap: 'normal' }}>{text}</span>
}

/**
 * The works you kept lines from (the owner, 3 Dec: "yes" to R163, "Favorite books"): a row of plain spines in a few
 * muted inks, each title set whole down its spine, under a thin-ruled heading in small capitals; and among them the
 * work you kept most from, turned in depth to face you as a real book is, its spine and the thickness of its pages
 * seen on the turn, its cover drawn: the title, the author, a fine line drawing of the app's own, and how many lines
 * you kept from it, small. The spines rise in, then the book turns once with a paper slide. Motion off: it is there.
 */
export function Shelf({ books, at }: { books: { title: string; by?: string | null; n: number }[]; period?: Period; at?: number }): React.JSX.Element {
  const [top, ...rest] = books
  const spines = rest.slice(0, 5)
  const turnAt = (at ?? 0) + 0.06 * spines.length + 0.35
  // The book turning to face you is heard as the app's soft page, never the paper slide (it reads as a tear).
  useCue(at === undefined ? undefined : turnAt, () => pageTurn(true))
  const W = 8.2, H = 12.4, D = 1.5
  const book = (
    <motion.div key=":book" data-series-face className="relative shrink-0 [transform-style:preserve-3d]" style={{ width: `${W}em`, height: `${H}em` }}
      initial={at === undefined || still() ? false : { rotateY: 86 }} animate={{ rotateY: 22 }} transition={{ duration: 1.1, ease: EASE, delay: turnAt }}>
      {/* The back board, the page block on the fore-edge, and the spine, so the turn shows a book, not a card. */}
      <span aria-hidden className="absolute inset-0" style={{ background: BOOK.cloth, transform: `translateZ(-${D / 2}em) rotateY(180deg)` }} />
      <span aria-hidden className="absolute top-[0.2em] bottom-[0.2em] block" style={{ left: `${W - 0.08}em`, width: `${D - 0.16}em`, transformOrigin: 'left center', transform: `translateZ(-${D / 2 - 0.08}em) rotateY(-90deg)`, background: 'repeating-linear-gradient(90deg, #f1eadb 0 1px, #ddd3bf 1px 2px)' }} />
      <span className="absolute top-0 left-0 flex justify-center pt-[0.7em]" style={{ width: `${D}em`, height: `${H}em`, transformOrigin: 'left center', transform: `translateZ(-${D / 2}em) rotateY(-90deg)`, background: `linear-gradient(90deg, rgb(0 0 0 / 0.3), rgb(255 255 255 / 0.08) 40%, rgb(0 0 0 / 0.25)), ${BOOK.cloth}`, color: BOOK.ink }}>
        {/* Read while the book comes in spine first; turned to face you (22°), the spine is a sliver that cut its title to a
            stray strip of letters (15 Dec frames), so the title goes as the cover, which carries it, comes round. */}
        <motion.span className="flex" initial={at === undefined || still() ? false : { opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 0.5, ease: EASE, delay: turnAt + 0.4 }}>
          <SpineTitle title={top.title} along={H - 1.4} />
        </motion.span>
      </span>
      <div data-series-cover className="absolute inset-0 flex flex-col overflow-hidden p-[0.85em]" style={{ transform: `translateZ(${D / 2}em)`, background: `linear-gradient(90deg, rgb(0 0 0 / 0.35), rgb(255 255 255 / 0.06) 3%, transparent 8%, transparent 92%, rgb(0 0 0 / 0.2)), ${BOOK.cloth}`, color: BOOK.ink, boxShadow: '0 1px 0 rgb(255 255 255 / 0.06) inset, 0 0 0 1px color-mix(in srgb, var(--wp-ink) 12%, transparent)' }}>
        {/* The cover is turned 22° in depth, which prints its far side a few per cent smaller than set: its small print stands a step over the floor so it still reads at the labels' size (round 48: "Mary Shelley" at 6.7 px). */}
        <span aria-hidden className="absolute inset-0 opacity-30 mix-blend-screen" style={{ backgroundImage: 'var(--wp-grain)', backgroundSize: '90px' }} />
        <span className="relative text-pretty" style={{ fontFamily: TYPE.label, fontWeight: 600, fontSize: whole(top.title).length > 34 ? '0.78em' : '0.98em', lineHeight: 1.12 }}>{whole(top.title)}</span>
        {top.by && <span className="relative mt-[0.5em]" style={caps('max(0.68em, var(--wp-floor, 0px))', { opacity: 0.8, letterSpacing: '0.08em' })}>{top.by.length > 32 ? `${top.by.slice(0, 31)}…` : top.by}</span>}
        <span className="relative my-auto block aspect-[4/3] w-full overflow-hidden"><img src={paintingFor(top.title, top.by).src} alt="" draggable={false} decoding="async" className="block size-full object-cover" /></span>
        <span data-series-cover-count className="relative flex items-baseline gap-[0.35em]">
          <span className="tabular-nums" style={{ fontFamily: TYPE.label, fontWeight: 600, fontSize: 'max(0.68em, var(--wp-floor, 0px))' }}>{num(top.n)}</span>
          <span style={caps('max(0.68em, var(--wp-floor, 0px))', { opacity: 0.75, letterSpacing: '0.08em' })}>{top.n === 1 ? 'line kept' : 'lines kept'}</span>
        </span>
      </div>
    </motion.div>
  )
  const row = spines.map((one, i) => {
    const look = SPINES[i % SPINES.length]
    // A hairline in the page's ink round each spine and the cover: in the dark look the dark cloths (#2b2927, #242220)
    // sat on the dark paper (#27231e) with no edge at all, the book gone but for its title.
    return (
      <motion.div key={one.title} data-series-spine className="flex shrink-0 justify-center pt-[0.8em]" style={{ width: '2.3em', height: '12.6em', background: look.cloth, color: look.ink, boxShadow: 'inset 0 1px 0 rgb(255 255 255 / 0.12), 0 0 0 1px color-mix(in srgb, var(--wp-ink) 12%, transparent), 0 6px 10px -6px rgb(20 12 4 / 0.45)' }}
        initial={at === undefined || still() ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: EASE, delay: (at ?? 0) + 0.06 * i }}>
        <SpineTitle title={one.title} along={11} />
      </motion.div>
    )
  })
  const place = Math.min(3, row.length)
  return (
    <div data-series-shelf className="my-auto">
      <div className="mb-[1.6em] flex items-center justify-center gap-[0.9em]">
        <span aria-hidden className="h-px w-[3.2em]" style={{ background: 'var(--wp-ink)', opacity: 0.5 }} />
        <span style={{ fontFamily: TYPE.display, fontSize: '1.15em', letterSpacing: '0.06em', textTransform: 'uppercase', lineHeight: 1, color: 'var(--wp-ink)' }}>The works you drew on</span>
        <span aria-hidden className="h-px w-[3.2em]" style={{ background: 'var(--wp-ink)', opacity: 0.5 }} />
      </div>
      {/* Spaced as books stand on a shelf (R163): a finger's gap between spines, and the turned book clear of both
          neighbours by more than a spine's width, so its turn never brushes them (the owner, 3 Dec: "too close"). */}
      <div className="flex items-end justify-center gap-[1.15em] [perspective:1200px]">
        {[...row.slice(0, place), <div key=":turned" data-series-turned className="shrink-0 px-[2.2em]">{book}</div>, ...row.slice(place)]}
      </div>
    </div>
  )
}

/** A timeline down the page (the 22.07 portraits, Jeanne's journey): the line draws down, each face fading in as it is reached. */
export function Timeline({ rows, at }: { rows: { name: string; first?: string; note: string; face: boolean }[]; at?: number }): React.JSX.Element {
  const draw = 0.4
  return (
    <div data-series-timeline className="relative my-auto pl-[0.2em]">
      <motion.span aria-hidden className="absolute top-[1.7em] bottom-[1.7em] left-[calc(1.9em-0.5px)] w-px origin-top" style={{ background: 'var(--wp-ink)', opacity: 0.45 }}
        initial={at === undefined ? false : { scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ duration: draw, ease: 'easeInOut', delay: at ?? 0 }} />
      <ol className="relative m-0 list-none space-y-[0.95em] p-0">
        {rows.map((one, i) => (
          <motion.li key={one.name} data-series-met={one.name} className="flex items-center gap-[0.9em]"
            initial={at === undefined ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2, delay: (at ?? 0) + draw * (rows.length > 1 ? i / (rows.length - 1) : 0), ease: [0.42, 0, 0.58, 1] as const }}>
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

/** The film's own colours: R018's orange-brown base, and the cream its edge is printed in. */
const FILM = { base: '#ad4f1f', edge: 'rgb(255 238 218 / 0.96)', gate: '#17120d' } as const
/** One sprocket hole in a run of them down a rail, as a mask: the base kept, a rounded hole punched through it. */
const sprocket = (side: 'left' | 'right'): string => {
  const x = side === 'left' ? 2.5 : 8.5
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 10' preserveAspectRatio='none'><path fill-rule='evenodd' d='M0 0H16V10H0Z M${x + 1} 2.2h3a1 1 0 0 1 1 1v3.6a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1V3.2a1 1 0 0 1 1-1Z'/></svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
}
/** The base with its holes punched down both rails (`rail` em wide, a hole every `pitch` em). */
const punched = (rail: number, pitch: number): CSSProperties => {
  const image = `${sprocket('left')}, ${sprocket('right')}, linear-gradient(#000, #000)`
  const size = `${rail}em ${pitch}em, ${rail}em ${pitch}em, calc(100% - ${2 * rail}em) 100%`
  return { maskImage: image, WebkitMaskImage: image, maskSize: size, WebkitMaskSize: size, maskPosition: 'left top, right top, center top', WebkitMaskPosition: 'left top, right top, center top', maskRepeat: 'repeat-y, repeat-y, no-repeat', WebkitMaskRepeat: 'repeat-y, repeat-y, no-repeat' }
}

/**
 * Your pictures as a strip of film (the owner, 3 Dec, pointing "What you saw" at R018 and R092 on the board): an
 * orange-brown base with its sprocket holes punched through down both rails, the grain of the stock and the light
 * falling off to its edges, each picture in a gate with rounded corners, cropped round its faces, and the edge print
 * between the holes: each frame's number and its "A", the span, the stock's name. It winds on through its frames on
 * the page's own time, gliding, a paper slide as each comes up, and a click winds it on by hand. With one to three
 * pictures it shows only those, the leader's bare film round them, never one twice. Motion off: it holds still.
 */
export function FilmStrip({ pictures, mark, at }: { pictures: { src: string; title: string; id: string }[]; /** The span in the edge print ("NOV 26"). */ mark: string; at?: number }): React.JSX.Element {
  const frames = pictures.slice(0, 7)
  const RAIL = 1.7, GATE = 10.4, FRAME = 7.8, GAP = 0.8, LEAD = 2.4
  const pitch = FRAME + GAP
  const film = LEAD * 2 + frames.length * pitch - GAP
  const runs = frames.length > 3
  const view = runs ? 2.55 * pitch : film
  const most = Math.max(0, film - view)
  const stops = runs ? Array.from({ length: Math.ceil(most / pitch) + 1 }, (_, k) => Math.min(most, k * pitch)) : [0]
  const y = useMotionValue(0)
  const top = useTransform(y, (v) => `${-v}em`)
  const stop = useRef(0)
  const timers = useRef<number[]>([])
  const wind = (k: number): void => {
    stop.current = k
    if (still()) y.set(stops[k])
    else animate(y, stops[k], { duration: 0.9, ease: EASE })
  }
  useEffect(() => {
    if (!runs || at === undefined || still()) return
    // On the page's own time: after it lands, one frame every 2.4 s to the last, then it rests there.
    timers.current = stops.slice(1).map((_, k) => window.setTimeout(() => wind(k + 1), (at + 1.4 + k * 2.4) * 1000))
    return () => timers.current.forEach(clearTimeout)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // No sound as it comes or winds on: film is not paper, and the slide read as a tear (the owner, 3 Dec).
  // How far it has wound: a frame's label slides in once the frame has come up (R153), never before.
  const [reach, setReach] = useState(0)
  useEffect(() => y.on('change', (v) => setReach((was) => Math.max(was, v))), [y])
  // The edge print as film prints it, legible at arm's length (it was 0.42em and read as texture): the frame numbers
  // and the span in the stock's cream, bold, set in the rail between the holes and the gate.
  const lane: CSSProperties = { ...caps('0.64em', { letterSpacing: '0.1em', color: FILM.edge, fontWeight: 800 }), writingMode: 'vertical-rl', transform: 'rotate(180deg)', position: 'absolute', whiteSpace: 'nowrap', textShadow: '0 0 0.4em rgb(255 200 150 / 0.25)' }
  return (
    <motion.button type="button" data-series-film={frames.length} aria-label={`${plural(frames.length, 'picture')} on a strip of film.${runs ? ' Click to wind it on.' : ''}`}
      onClick={() => runs && (timers.current.forEach(clearTimeout), wind((stop.current + 1) % stops.length))}
      className={`relative mx-auto block overflow-hidden ${runs ? 'cursor-pointer' : 'cursor-default'}`}
      style={{ width: `${2 * RAIL + GATE}em`, height: `${view}em`, filter: 'drop-shadow(0 2px 2px rgb(30 20 10 / 0.22)) drop-shadow(0 12px 18px rgb(30 20 10 / 0.24))', ...(runs ? { maskImage: 'linear-gradient(180deg, transparent, #000 6%, #000 94%, transparent)' } : {}) }}
      initial={at === undefined || still() ? false : { opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE, delay: at ?? 0 }}>
      <motion.span className="absolute inset-x-0 top-0 block" style={{ y: top, height: `${film}em`, background: `linear-gradient(90deg, rgb(0 0 0 / 0.22), transparent 13%, rgb(255 255 255 / 0.05) 50%, transparent 87%, rgb(0 0 0 / 0.22)), ${FILM.base}`, ...punched(RAIL, 0.8) }}>
        <span aria-hidden className="absolute inset-0 opacity-40 mix-blend-multiply" style={{ backgroundImage: 'var(--wp-grain)', backgroundSize: '110px' }} />
        <span aria-hidden style={{ ...lane, top: '0.3em', right: `${RAIL * 0.56}em` }}>Haligtree 200</span>
        {frames.map((one, k) => {
          const edge = LEAD + k * pitch
          // Up once most of the frame is in the window.
          const up = edge + FRAME * 0.7 <= reach + view
          const first = edge + FRAME * 0.7 <= view
          return (
            <span key={one.id} className="contents">
              <span className="absolute block" style={{ top: `${edge}em`, left: `${RAIL}em`, width: `${GATE}em`, height: `${FRAME}em` }}>
                <FilmFrame src={one.src} title={one.title} />
                <FrameLabel n={k + 1} title={one.title} up={up} at={at === undefined ? undefined : first ? at + 0.9 + k * 0.35 : 0.55} />
              </span>
              <span aria-hidden style={{ ...lane, top: `${edge + 0.2}em`, left: `${RAIL * 0.5}em` }}>{k + 1}</span>
              <span aria-hidden style={{ ...lane, top: `${edge + FRAME * 0.58}em`, left: `${RAIL * 0.5}em` }}>▸{k + 1}A</span>
              <span aria-hidden style={{ ...lane, top: `${edge + FRAME * 0.28}em`, right: `${RAIL * 0.56}em` }}>{mark}</span>
            </span>
          )
        })}
      </motion.span>
    </motion.button>
  )
}

/** A picture's own name, without its file ending. */
const nameOf = (title: string): string => title.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_-]+/g, ' ').trim()

/**
 * A paper label slid in over a picture at an angle to name it (R153: the white tag "34. H/DE" sliding over the
 * portrait): plain white paper, black heavy type, the picture's number and its own name. It slides in from past the
 * picture's edge, tipped hard, and settles at a slight angle once `up`; with Reduce motion or Motion off it is simply there.
 */
export function PaperLabel({ n, name, up = true, at, corner = 'bottom-right', className = '' }: { n: number; name: string; /** Slid in; false holds it off the picture until its frame comes up. */ up?: boolean; at?: number; corner?: 'bottom-right' | 'top-left' | 'top-right'; className?: string }): React.JSX.Element {
  const calm = at === undefined || still()
  const right = corner !== 'top-left'
  const away = { x: right ? '170%' : '-170%', rotate: right ? -18 : 14, opacity: 0 }
  const rest = { x: '0%', rotate: right ? -5 : 4, opacity: 1 }
  const place = corner === 'bottom-right' ? 'right-[5%] bottom-[7%]' : corner === 'top-right' ? 'right-[5%] top-[8%]' : 'left-[5%] top-[8%]'
  return (
    <motion.span aria-hidden data-series-label={n} className={`pointer-events-none absolute block max-w-[86%] px-[0.5em] pt-[0.36em] pb-[0.32em] ${place} ${className}`}
      style={{ background: '#fbfaf6', color: '#141210', boxShadow: '0 0.12em 0.2em rgb(0 0 0 / 0.25), 0 0.5em 1em -0.3em rgb(0 0 0 / 0.45)', transformOrigin: right ? '100% 100%' : '0% 0%' }}
      initial={calm ? false : away} animate={up || calm ? rest : away} transition={{ duration: 0.6, ease: EASE, delay: up ? at ?? 0 : 0 }}>
      <span className="block tabular-nums" style={{ fontFamily: HEAVY, fontSize: '0.86em', lineHeight: 1 }}>{n}.</span>
      {/* A word is never split ("ANNUNCIATIO / N", 13 Dec): the label widens to its longest word, up to the frame. */}
      <span className="mt-[0.15em] line-clamp-2 block uppercase [overflow-wrap:normal] [word-break:normal]" style={{ fontFamily: HEAVY, fontSize: '0.62em', lineHeight: 1.08, letterSpacing: '0.03em' }}>{name}</span>
    </motion.span>
  )
}
function FrameLabel({ n, title, up, at }: { n: number; title: string; up: boolean; at?: number }): React.JSX.Element | null {
  const name = nameOf(title)
  if (name.length < 2) return null
  // A label names, it does not tell: the title's head before its colon or question ("Leonardo's Annunciation"), at most
  // 24 letters cut at a word, so it never wraps over most of the picture (3 Dec frames: four lines over the Annunciation).
  const head = name.split(/\s*[:?—]\s*/)[0] || name
  const short = head.length > 24 ? `${head.slice(0, 23).replace(/\s+\S*$/, '')}…` : head
  return <PaperLabel n={n} name={short} up={up} at={at} />
}

/** One frame in its gate: corners rounded as a camera's gate leaves them, cropped round its faces, a little falloff. */
function FilmFrame({ src, title }: { src: string; title: string }): React.JSX.Element {
  const focus = useFaceFocus(src, 0.8)
  const framed = useFramed(src)
  return (
    <span className="relative block size-full overflow-hidden rounded-[0.34em]" style={{ background: FILM.gate }}>
      <img data-series-print src={src} alt={title} draggable={false} decoding="async" className="block size-full object-cover transition-opacity duration-300" style={{ objectPosition: focus, opacity: framed ? 1 : 0 }} />
      <span aria-hidden className="absolute inset-0 rounded-[0.34em]" style={{ background: 'radial-gradient(ellipse 85% 80% at 50% 50%, transparent 58%, rgb(15 8 2 / 0.36))', boxShadow: 'inset 0 0 0 1px rgb(0 0 0 / 0.3)' }} />
    </span>
  )
}

/**
 * A public-domain painting the app ships (assets/scenery), set large in place of a line drawing (the owner, 3 Dec, of
 * the quill and the inkwell: "tacky artwork ... just using the art pieces you already have access to"), its credit
 * quiet under it. The same seed shows the same painting.
 */
export function Painting({ seed, className = '' }: { seed: string; className?: string }): React.JSX.Element {
  const one = paintingFor(seed)
  return (
    <figure data-wrap-drawing="painting" className={`m-0 block ${className}`}>
      <span className="block overflow-hidden rounded-[4px]" style={{ boxShadow: '0 12px 26px -16px rgb(20 12 4 / 0.6)' }}>
        <img src={one.src} alt={one.title} draggable={false} decoding="async" className="block aspect-[4/3] w-full object-cover" />
      </span>
      <figcaption className="mt-[0.5em] line-clamp-2 italic" style={{ fontFamily: TYPE.serif, fontSize: '0.8em', color: 'var(--wp-quiet)' }}>{one.credit ?? one.title}</figcaption>
    </figure>
  )
}

/** A day still to come: its square struck through with fine lines, as a printed calendar hatches the days it does not cover, never left bare as a day with nothing written is. */
const AHEAD = 'repeating-linear-gradient(135deg, color-mix(in srgb, var(--wp-ink) 13%, transparent) 0 1px, transparent 1px 6px)'
/** The grid's hairline, and the square of an empty lead-in cell. */
const DAY_RULE = 'color-mix(in srgb, var(--wp-ink) 18%, transparent)'
/**
 * A day drawn too small to carry its date (a year's twelve months of squares): the calendar's two marks at that size,
 * so a day is one look in a week, a month and a year. Today is ringed in the red its tab has in a month, clear of its
 * square by a line of the paper so it shows round any fill; a day still to come is one stroke of the month's hatch
 * with no square under it, never the square of a day with nothing written.
 */
export const DAY_SMALL = {
  today: { boxShadow: '0 0 0 1px var(--wp-page), 0 0 0 2px var(--wp-red)' },
  ahead: { backgroundImage: 'linear-gradient(135deg, transparent 42%, color-mix(in srgb, var(--wp-ink) 32%, transparent) 42% 58%, transparent 58%)' }
} as const satisfies Record<string, CSSProperties>

/**
 * A span's days as a paper wall calendar prints them, the one way the digest draws a day that has a date (the board's
 * R023, R082, R130; the owner, 3 Dec, of the days page: "that calendar is tacky, you have ui references", and 16 Dec,
 * of the journal's small squares with the weather drawn over their dates: "could look better"): one hairline grid as
 * wide as its column, the squares meeting on its lines; each day's date small in its top left corner, always there
 * and never under anything; what the day held drawn by its page in the rest of the square (`held`). A day that held
 * something has its date in `ink`, one with nothing in the quiet ink; today's is reversed out of a red tab, and a day
 * still to come is hatched with its date on a clear tab of the paper, so neither reads as a day with nothing written.
 * No date is dimmed: every one is read at full ink. Under the grid, one key in words, a short named row for each kind
 * of mark: the page's own (`marks`), then the days' (a day gone by with nothing, today, the days to come), each only
 * where the span has one. A month hangs from its Monday; a week is its own seven days.
 */
export function DayGrid({ from, to, period, at, ink = 'var(--wp-ink)', day: read, marks = [], bare, cell = '' }: {
  from: string; to: string; period: Period; at?: number
  /** The ink of the date of a day that held something. */
  ink?: string
  /** What a day held: `on` when it held anything, and what is drawn in its square, clear of its date. Anything else is set on the square. */
  day: (day: string) => { on: boolean; held?: ReactNode; [attr: `data-${string}`]: string | number | undefined }
  /** The page's own marks for the key: a named row of them each ("Weather", then every weather mark with its word). */
  marks?: [name: string, marks: ReactNode][]
  /** What the key calls a day gone by that held nothing ("not written"), on a page whose key should name it. */
  bare?: string
  /** A class for every day's square: a page whose marks need more room in a narrow column gives the square another shape there. */
  cell?: string
}): React.JSX.Element {
  const start = period === 'week' ? dayjs(from) : dayjs(from).startOf('month')
  const cells: (string | null)[] = period === 'week' ? [] : Array.from({ length: (start.day() + 6) % 7 }, () => null)
  const end = period === 'week' ? dayjs(to) : start.endOf('month')
  for (let d = start; !d.isAfter(end, 'day'); d = d.add(1, 'day')) cells.push(d.format('YYYY-MM-DD'))
  // The last week is drawn whole, as the first is: left short, the grid's own line colour showed through where its
  // squares were missing, a grey slab after the month's last day (the month's walk, 16 Dec: three squares after the 31st).
  while (cells.length % 7) cells.push(null)
  const today = dayjs().format('YYYY-MM-DD')
  const date: CSSProperties = { fontFamily: TYPE.display, fontSize: '0.95em', lineHeight: 1.1 }
  const tab: CSSProperties = { borderBottomRightRadius: '0.45em' }
  const now: CSSProperties = { ...tab, background: 'var(--wp-red)', color: 'var(--wp-page)' }
  const later: CSSProperties = { ...tab, background: 'var(--wp-page)', color: 'var(--wp-quiet)' }
  const days = cells.map((day) => (day ? { day, ...read(day) } : null))
  const has = { today: cells.includes(today), ahead: cells.some((day) => !!day && day > today), bare: !!bare && days.some((one) => !!one && one.day < today && !one.on) }
  // The days' own row of the key, in the order they come: gone by, today, still to come.
  const rows: [string, ReactNode][] = [...marks, ...(has.bare || has.today || has.ahead ? [['Days', <>
    {has.bare && <DayMark kind="bare" words={bare ?? ''}><span className="block size-[1.05em]" style={{ boxShadow: `inset 0 0 0 1px ${DAY_RULE}` }} /></DayMark>}
    {has.today && <DayMark kind="today" words="today"><span className="px-[0.42em] pt-[0.1em] pb-[0.06em] tabular-nums" style={{ ...date, ...now }}>{dayjs(today).date()}</span></DayMark>}
    {has.ahead && <DayMark kind="ahead" words="still to come"><span className="block size-[1.05em]" style={{ backgroundImage: AHEAD, boxShadow: `inset 0 0 0 1px ${DAY_RULE}` }} /></DayMark>}
  </>] as [string, ReactNode]] : [])]
  return (
    <>
      <div className="grid grid-cols-7">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((one) => <span key={one} className="pb-[0.5em] pl-[0.4em]" style={caps('0.66em', { color: 'var(--wp-quiet)' })}>{one}</span>)}
      </div>
      <div data-series-days className="grid grid-cols-7" style={{ border: `1px solid ${DAY_RULE}`, gap: '1px', background: DAY_RULE }}>
        {days.map((one, i) => {
          if (!one) return <span key={i} style={{ background: 'var(--wp-page)' }} />
          const { day, on, held, ...attrs } = one
          const ahead = day > today
          return (
            <motion.span key={day} data-day={day} data-day-when={ahead ? 'ahead' : day === today ? 'today' : undefined} {...attrs} className={`relative block aspect-[1/0.86] overflow-hidden ${cell}`} style={{ backgroundColor: 'var(--wp-page)', backgroundImage: ahead ? AHEAD : undefined }}
              initial={at === undefined || still() || !on ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4, ease: EASE, delay: (at ?? 0) + (i % 7) * 0.03 }}>
              {/* The date keeps one box in every square: its corner, its size and its inset never change with what the day held. */}
              <span data-day-date className="absolute top-0 left-0 px-[0.42em] pt-[0.26em] pb-[0.16em] tabular-nums" style={{ ...date, ...(day === today ? now : ahead ? later : { color: on ? ink : 'var(--wp-quiet)' }) }}>{dayjs(day).date()}</span>
              {held}
            </motion.span>
          )
        })}
      </div>
      {/* Each kind of mark on its own short line, its name leading it in the page's ink once there is more than one kind
          (eleven marks run together wrapped into three lines with no order to them). The names are plain words, not
          small capitals: the grid's own label over it is the one heading here. */}
      {rows.length > 0 && (
        <div data-series-days-key className="mt-[0.7em] grid items-start gap-x-[0.9em] gap-y-[0.35em] text-[0.74em] leading-[1.3]" style={{ gridTemplateColumns: rows.length > 1 ? 'auto minmax(0, 1fr)' : 'minmax(0, 1fr)', color: 'var(--wp-quiet)' }}>
          {rows.map(([name, of]) => (
            <Fragment key={name}>
              {rows.length > 1 && <span style={{ color: 'var(--wp-ink)' }}>{name}</span>}
              <span className="flex flex-wrap items-center gap-x-[1.2em] gap-y-[0.3em]">{of}</span>
            </Fragment>
          ))}
        </div>
      )}
    </>
  )
}

/** One entry of a day grid's key: the mark as it is drawn in a square, then its words. `kind` names what it is the key of. */
export function DayMark({ kind, words, children }: { kind: string; words: string; children: ReactNode }): React.JSX.Element {
  return <span data-day-key={kind} className="inline-flex items-center gap-[0.45em] whitespace-nowrap"><span aria-hidden className="grid shrink-0">{children}</span>{words}</span>
}

/**
 * The days you wrote on, as a wall calendar (DayGrid): a day you wrote on has its date in the span's cloth and how
 * many things you wrote set small in its corner, a day with a picture of yours shows it under its date, and a line of
 * yours is set under the grid where there is one. Nothing tilted, lifted or tallied.
 */
export function TornCalendar({ from, to, period, written, lines, at, perDay = {}, pictures = new Map() }: { from: string; to: string; period: Period; written: Set<string>; lines?: Map<string, string>; at?: number; /** Things written each day. */ perDay?: Record<string, number>; /** A picture you kept on a day, by its day. */ pictures?: Map<string, string> }): React.JSX.Element {
  // The book's cloth drawn toward the page's ink, so it reads on a dark page as on a light one: the week's navy was
  // near black on the dark paper, its dates and day numbers lost (the 13 Dec walk).
  const cloth = `color-mix(in srgb, ${clothInk(period)} 60%, var(--wp-ink))`
  const said = [...(lines ?? [])].filter(([day]) => written.has(day)).slice(0, 2)
  return (
    // Hung from the top of its column, level with the page's figure beside it, not floated to the middle: centred, a
    // week's one row sat low on the right with the page's top half bare (the owner, 13 Dec).
    // Its own width decides how a day's count is said: "10 kept" in the square while seven squares have room for it,
    // the figure alone with one key line under the grid once they do not ("10 kept" ran out of its square, cut, at
    // 620 wide: the 14 Dec run).
    <div data-series-calendar className="@container">
      <DayGrid from={from} to={to} period={period} at={at} ink={cloth} day={(day) => {
        const on = written.has(day)
        const n = perDay[day] ?? 0
        const picture = on ? pictures.get(day) : undefined
        return {
          on, 'data-written': on ? '' : undefined, 'data-day-n': n || undefined,
          held: <>
            {picture && <img src={picture} alt="" draggable={false} decoding="async" className="absolute inset-[0.3em] top-[1.55em] block h-auto w-auto object-cover" style={{ width: 'calc(100% - 0.6em)', height: n > 0 ? 'calc(100% - 2.85em)' : 'calc(100% - 1.85em)' }} />}
            {/* What the figure counts, said in it (the owner, 4 Dec, of a bare "4" in a corner: "not really clear"): the
                things kept that day, on every day written, a picture's day too. */}
            {on && n > 0 && <span data-day-kept className="absolute right-[0.45em] bottom-[0.3em] whitespace-nowrap tabular-nums" style={{ ...caps('0.66em', { color: 'var(--wp-quiet)', letterSpacing: '0.02em' }) }} title={`${num(n)} kept`}>{barCount(n)}<span className="@max-[28em]:hidden"> kept</span></span>}
          </>
        }
      }} />
      {Object.entries(perDay).some(([day, n]) => n > 0 && written.has(day)) && <p data-series-calendar-key className="m-0 mt-[0.6em] hidden @max-[28em]:block" style={caps('0.66em', { color: 'var(--wp-quiet)', letterSpacing: '0.02em' })}>The small figure in a day: things kept that day</p>}
      {said.length > 0 && <div className="mt-[1em] space-y-[0.5em]">
        {said.map(([day, line]) => (
          <p key={day} className="m-0 flex items-baseline gap-[0.6em]">
            <span className="shrink-0 tabular-nums" style={caps('0.62em', { color: cloth })}>{dayjs(day).format('D MMM')}</span>
            <span className="min-w-0 text-[1.05em] leading-[1.25] italic" style={{ fontFamily: TYPE.serif }}>{line.length > 90 ? `${line.slice(0, 89).replace(/\s+\S*$/, '')}…` : line}</span>
          </p>
        ))}
      </div>}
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
  // A bar an hour, its count over it, read without the words above (the owner, 13 Dec: "unless i read the text above,
  // ive never quite understand this graph"): the grey filler dots read as texture, and the lit ones were scaled, so 8
  // things showed as 6 dots. Now each bar's height is its share of the busiest hour and its own figure says how many.
  // No caption of its own: the card's one small-caps line over it says what the bars are (two stacked lines said it
  // twice). Counts and axis names are cut to a bar's width (lib/hour-chart.ts): "1.2k", never "1,234" over three bars,
  // and a sixth hour gives way to the busiest beside it, never "Midnight" printed over "1 am".
  const most = Math.max(1, ...hours)
  return (
    <div data-series-dots>
      <div className="grid h-[6em] items-end gap-x-[0.2em]" style={{ gridTemplateColumns: 'repeat(24, minmax(0, 1fr))' }}>
        {hours.map((n, h) => (
          <span key={h} data-hour={h} className="flex h-full min-w-0 flex-col items-center justify-end gap-[0.2em]">
            {n > 0 && <span data-hour-n title={num(n)} className="tabular-nums leading-none whitespace-nowrap" style={{ fontSize: 'max(0.6em, var(--wp-floor, 0px))', color: h === hour ? MONO.lit : MONO.grey }}>{barCount(n)}</span>}
            <motion.span className="w-full max-w-[0.7em] origin-bottom rounded-[2px]" style={{ height: n ? `${Math.max(6, (n / most) * 78)}%` : '1px', background: n ? (h === hour ? MONO.lit : MONO.ink) : MONO.dim }}
              initial={at !== undefined && !still() ? { scaleY: 0 } : false} animate={{ scaleY: 1 }}
              transition={{ duration: 0.35, ease: EASE, delay: (at ?? 0) + h * 0.025 }} />
          </span>
        ))}
      </div>
      <div data-hour-axis className="mt-[0.4em] grid border-t pt-[0.4em]" style={{ gridTemplateColumns: 'repeat(24, minmax(0, 1fr))', ...caps('max(0.55em, var(--wp-floor, 0px))', { color: MONO.grey, letterSpacing: '0.06em' }), borderColor: MONO.dim }}>
        {hourTicks(hour).map((h) => <span key={h} data-hour-tick={h} className="whitespace-nowrap" style={{ gridColumn: `${h + 1}`, gridRow: 1, justifySelf: tickAlign(h), color: h === hour ? MONO.lit : undefined }}>{hourName(h)}</span>)}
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
            {/* A year's weeks on one line, as a month's days are: at 31 to a row its 53 weeks broke over two rows that read as two habits. */}
            <div className="grid gap-[0.16em]" style={{ gridTemplateColumns: `repeat(${weeks ? cells : Math.min(cells, 31)}, minmax(0, 1fr))` }}>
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
  // The first two bars inked darker, by their count, not their place: two words used as often look the same (the 13 Dec
  // walk: "earth" 7× dark beside "frankenstein" 7× light). A count shared with the shortest bar is never darker.
  const lead = (n: number): boolean => n >= (rest[1]?.n ?? 0) && n > (rest.at(-1)?.n ?? 0)
  return (
    <div data-series-word-bars className="[container-type:inline-size]">
      {/* The hero set loose enough that its descenders sit inside its own box, and the count a clear line under them: the gap is most of the count's own line (the owner, 3 Dec: "i told you these things are too close"). */}
      {top && <motion.p data-series-word className="m-0 leading-[1.18] tracking-[-0.02em]" style={{ fontFamily: TYPE.display, fontSize: `${size}cqw`, color: 'var(--wp-ink)', ...PRESS }}
        initial={at === undefined || still() ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE, delay: at ?? 0 }}>
        {top.word}
      </motion.p>}
      {top && <p data-series-word-count className="m-0 mt-[0.9em] tabular-nums" style={caps('0.7em', { color: 'var(--wp-red)' })}><RollText text={`${num(top.n)} times`} at={at} /></p>}
      <ol className="m-0 mt-[1.2em] list-none space-y-[0.55em] border-t p-0 pt-[0.7em]" style={{ borderColor: 'color-mix(in srgb, var(--wp-ink) 30%, transparent)' }}>
        {rest.map((one, i) => (
          <li key={one.word} className="grid items-center gap-x-[0.8em]" style={{ gridTemplateColumns: `${Math.min(9, Math.max(5, ...rest.map((w) => w.word.length * 0.55)))}em minmax(0, 1fr) 2.4em` }}>
            <span className="truncate text-[1.05em]" style={{ fontFamily: TYPE.serif }}>{one.word}</span>
            <span className="relative h-[0.5em]">
              <motion.span className="absolute inset-y-0 left-0 block" {...grow(at === undefined ? undefined : at + 0.3, i, 'x')}
                style={{ ...grow(at, i, 'x').style, width: `${Math.max(2, (one.n / most) * 100)}%`, background: `color-mix(in srgb, var(--wp-ink) ${lead(one.n) ? 70 : 40}%, transparent)` }} />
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
            <span className="shrink-0 tabular-nums" style={caps('max(0.7em, var(--wp-floor, 0px))', { opacity: 0.75 })}>{num(one.n)} {one.n === 1 ? 'note' : 'notes'}</span>
          </span>
        </motion.li>
      ))}
    </ol>
  )
}

/**
 * The closing sheet of stamps, after the Japan 100 trio on the owner's board: each a wide stamp, the left half pure
 * type (the figure as the hero, what it counts in small capitals, what it is set against under it), the right half an
 * engraved panel of fine lines with a crest in a ring, so no stamp is a number over an empty middle (the owner, 3 Dec:
 * "cards that are mostly empty are also tacky"). The figure is sized by its length so it never runs off its stamp
 * ("1 h 35 min"). The first breaks the set in solid cloth. No postmark over them (the owner, 3 Dec: "tacky stamp").
 *
 * They arrive one at a time, never all at once: each fades up a few pixels into its place, quietly (no thud: nothing
 * is pressed down), and what it counts types in under its figure; then the next. Nothing moves once laid, so the
 * sheet comes to rest whole. Motion off: all there.
 */
export const STAMP_STEP = 0.55
export function StampSheet({ figures, period, at, from }: { figures: { label: string; value: ReactNode; note?: string; long: number }[]; period: Period; at?: number; from: string }): React.JSX.Element {
  const cloth = clothInk(period)
  const when = (i: number): number | undefined => (at === undefined ? undefined : at + i * STAMP_STEP)
  return (
    <div data-series-figures className="grid grid-cols-2 gap-[0.8em]">
      {figures.flatMap((one, i) => {
        const solid = i === 0
        const ink = solid ? PRINT.paper : PRINT.ink
        const line = solid ? 'rgb(247 241 227 / 0.4)' : `color-mix(in srgb, ${cloth} 55%, transparent)`
        const t = when(i)
        return [
          <motion.div key={one.label + ':stamp'} data-series-figure={one.label} className="relative aspect-[2/1] [container-type:inline-size]" style={LIFT}
            initial={t === undefined || still() ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: EASE, delay: t ?? 0 }}>
            <svg aria-hidden viewBox="0 0 200 100" preserveAspectRatio="none" className="absolute inset-0 size-full">
              <path d={perforated(200, 100, 20)} fill={solid ? cloth : PRINT.paper} />
            </svg>
            <span aria-hidden className="absolute inset-0 opacity-50 mix-blend-multiply" style={{ backgroundImage: 'var(--wp-grain)', backgroundSize: '110px', clipPath: 'inset(4%)' }} />
            <div className="absolute inset-[7%_5%_9%_6%] flex">
              {/* The words take most of the stamp and wrap whole, never cut ("in your ow…" at 820 wide, the 13 Dec walk). */}
              <div className="flex min-w-0 flex-[1.7] flex-col pr-[3cqw]" style={{ color: ink }}>
                <span className="tabular-nums whitespace-nowrap" style={{ fontFamily: TYPE.display, fontSize: `${Math.min(17, 84 / Math.max(2.5, one.long))}cqw`, lineHeight: 0.9, color: solid ? PRINT.paper : cloth }}>{one.value}</span>
                <span className="mt-auto" style={caps('max(4.2cqw, var(--wp-floor, 0px))', { letterSpacing: '0.08em' })}>{one.label}</span>
                {one.note && <span className="mt-[1cqw] leading-[1.1]" style={caps('max(3.2cqw, var(--wp-floor, 0px))', { fontWeight: 600, letterSpacing: '0.04em', opacity: 0.72 })}>{one.note}</span>}
              </div>
              {/* The engraved panel: hairlines across, a crest in a ring over them, the series code in its corner. */}
              <div className="relative flex-1 overflow-hidden" style={{ backgroundImage: `repeating-linear-gradient(180deg, ${line} 0 0.7px, transparent 0.7px 2.6px)` }}>
                <span aria-hidden className="absolute top-1/2 left-1/2 grid size-[62%] -translate-1/2 place-items-center rounded-full [&_svg]:size-[78%]"
                  style={{ background: solid ? cloth : PRINT.paper, boxShadow: `0 0 0 0.8cqw ${solid ? cloth : PRINT.paper}, 0 0 0 1.1cqw ${line}`, color: solid ? PRINT.paper : cloth }}
                  dangerouslySetInnerHTML={{ __html: TAG_ART[hashOf(one.label) % TAG_ART.length] }} />
                <span aria-hidden className="absolute right-[3%] bottom-[2%]" style={caps('2.6cqw', { color: ink, opacity: 0.7, letterSpacing: '0.06em' })}>No.{i + 1} {yearMark(from)}</span>
              </div>
            </div>
          </motion.div>
        ]
      })}
    </div>
  )
}

/**
 * A plan struck and rewritten (R155: "pressure" swept with a red highlighter, then "a pause before the next move"
 * written under it): the planned figure is swept red and struck through, then what happened appears on the line
 * below, its room kept from the start so nothing moves. The sweep is silent (a paper slide read as a tear), the rewrite a tap.
 */
export function Struck({ lead, struck, then, at }: { lead: ReactNode; struck: string; then: ReactNode; at?: number }): React.JSX.Element {
  const calm = at === undefined || still()
  useCue(at === undefined ? undefined : at + 1.15, () => paperSound('tap'))
  return (
    <span data-series-struck className="block">
      <span className="block">{lead}<span className="relative inline-block whitespace-nowrap">
        <motion.span aria-hidden className="absolute -inset-x-[0.12em] top-[0.2em] bottom-[0.02em] origin-left rounded-[0.18em_0.4em_0.22em_0.35em]"
          style={{ background: 'color-mix(in srgb, var(--wp-red) 62%, transparent)', mixBlendMode: 'var(--wp-blend)' as 'multiply', rotate: '-1.2deg' }}
          initial={calm ? false : { scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.5, ease: [0.42, 0, 0.58, 1] as const, delay: (at ?? 0) + 0.35 }} />
        <span className="relative">{struck}</span>
        <motion.span aria-hidden className="absolute inset-x-[-0.06em] top-[56%] h-[0.07em] origin-left rounded-full" style={{ background: 'var(--wp-ink)' }}
          initial={calm ? false : { scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.3, ease: EASE, delay: (at ?? 0) + 0.8 }} />
      </span></span>
      <motion.span data-series-rewrite className="block" style={{ color: 'var(--wp-red)' }}
        initial={calm ? false : { opacity: 0, y: '0.25em', filter: 'blur(3px)' }} animate={{ opacity: 1, y: '0em', filter: 'blur(0px)' }} transition={{ duration: 0.5, ease: EASE, delay: (at ?? 0) + 1.15 }}>{then}</motion.span>
    </span>
  )
}

/**
 * Words typed in one letter after another from `at` (R151's "-153°C" under the planet), at a typewriter's pace; the
 * whole line holds its room from the start, so nothing beside it moves. Motion off or no `at`: simply there.
 */
export function Typed({ text, at, perSecond = 34 }: { text: string; at?: number; perSecond?: number }): React.JSX.Element {
  const k = useMotionValue(at === undefined || still() ? text.length : 0)
  const shown = useTransform(k, (v) => text.slice(0, Math.round(v)))
  const rest = useTransform(k, (v) => text.slice(Math.round(v)))
  useEffect(() => {
    if (at === undefined || still()) return void k.set(text.length)
    const run = animate(k, text.length, { duration: text.length / perSecond, delay: at, ease: 'easeInOut' })
    return () => run.stop()
  }, [at, text, perSecond, k])
  return <span aria-label={text}><motion.span aria-hidden>{shown}</motion.span><motion.span aria-hidden style={{ visibility: 'hidden' }}>{rest}</motion.span></span>
}

/** A stamp's own thud as it is set down: a soft paper tap, so a sheet of six is heard landing one by one. */
function StampThud({ at }: { at?: number }): null {
  useCue(at, () => paperSound('tap'))
  return null
}
