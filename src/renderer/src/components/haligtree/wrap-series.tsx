import { useEffect, type CSSProperties, type ReactNode } from 'react'
import { motion, type TargetAndTransition, type Transition } from 'motion/react'
import { EASE, still } from '@/lib/motion'
import { paper as paperSound, stamp as stampSound } from '@/lib/sound'
import { barsOf, issueOf, SPAN_INK } from '@/lib/share-card'
import { dayjs, num } from '../../../../main/dates'
import { TYPE } from './wrap-look'
import { Avatar } from './avatar'
import { tagTint } from './tag-icon'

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
export function SeriesStamp({ period, from, words, blank = false, at, mark = true, className = '' }: { period: Period; from: string; /** The span, in small capitals at its foot. */ words: string; blank?: boolean; at?: number; /** The postmark, pressed after it lands. */ mark?: boolean; className?: string }): React.JSX.Element {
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
      <div className="absolute inset-[12%_14%_12%_14%] flex flex-col" style={{ color: PRINT.paper }}>
        <div className="flex items-start justify-between">
          <span style={caps('6.5cqw')}>Haligtree</span>
          <span style={{ fontFamily: TYPE.display, fontSize: '13cqw', lineHeight: 0.8 }}>{yearMark(from)}</span>
        </div>
        {!blank && <p className="m-0 mt-auto tabular-nums" style={{ fontFamily: TYPE.display, fontSize: '50cqw', lineHeight: 0.8, letterSpacing: '-0.02em' }}>
          {issue}<span aria-hidden className="ml-[0.04em] inline-block size-[0.14em] rounded-full align-baseline" style={{ background: PRINT.paper }} />
        </p>}
        <p className={`m-0 ${blank ? 'mt-auto' : 'mt-[5cqw]'}`} style={caps('7.5cqw')}>{period === 'week' ? `Week No. ${issue}` : period === 'month' ? `No. ${issue}` : 'The year'}</p>
        <p className="m-0 mt-[1.6cqw] opacity-80" style={caps('5.4cqw', { fontWeight: 600 })}>{words}</p>
      </div>
      {/* Pressed over the field's sun, right of the numeral, its cancel lines running off the right edge: across the
          picture and the edge, never over a word. */}
      {mark && <Postmark at={at === undefined ? undefined : at + 0.3} label={dayjs(from).format('D MMM').toUpperCase()} className="top-[24%] right-[-58%] w-[86%]" />}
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
export function Detail({ src, title, focus = '50% 32%', zoom = 2.1, className = '', brackets }: { src: string; title: string; focus?: string; zoom?: number; className?: string; /** MUMO's thin "( )" round the face, in this ink. */ brackets?: string }): React.JSX.Element {
  return (
    <div data-series-detail className={`relative overflow-hidden ${className}`}>
      <img src={src} alt={title} draggable={false} decoding="async" className="block size-full object-cover" style={{ transform: `scale(${zoom})`, transformOrigin: focus, objectPosition: focus }} />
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
      {/* Rings only, pressed across the ticket's foot edge over the hairline between its days: never over the stub's
          serial, its barcode or a word. */}
      <Postmark at={at === undefined ? undefined : at + 0.3} waves={false} label={dayjs(to).format('MMM').toUpperCase()} className="bottom-[-18%] left-[26%] w-[36%]" />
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
  const reel = (cx: number): React.JSX.Element => (
    <motion.g style={{ originX: `${cx}px`, originY: `${cy}px`, transformBox: 'view-box' } as CSSProperties} initial={false} animate={{ rotate: at === undefined ? 0 : 360 }} transition={{ duration: 1.1, ease: EASE, delay: (at ?? 0) + 0.35 }}>
      <circle cx={cx} cy={cy} r="8" fill={PRINT.paper} />
      <circle cx={cx} cy={cy} r="3" fill={cloth} />
      {[0, 60, 120, 180, 240, 300].map((a) => <rect key={a} x={cx - 0.8} y={cy - 7.6} width="1.6" height="3" fill={cloth} transform={`rotate(${a} ${cx} ${cy})`} />)}
    </motion.g>
  )
  return (
    <motion.div data-series-cassette className={`relative ${className}`} style={LIFT} {...setDown(at)}>
      <svg role="img" aria-label={`The ${year} cassette: side A, January to June; side B, July to December`} viewBox="0 0 160 100" className="block w-full">
        <rect x="0" y="0" width="160" height="100" rx="6" fill={cloth} />
        {[[7, 7], [153, 7], [7, 93], [153, 93], [80, 93]].map(([x, y]) => <g key={`${x}${y}`}><circle cx={x} cy={y} r="2.2" fill={PRINT.ink} opacity="0.35" /><path d={`M${x - 1.3} ${y} H${x + 1.3}`} stroke={PRINT.paper} strokeWidth="0.5" opacity="0.6" /></g>)}
        <rect x="12" y="11" width="136" height="64" rx="3" fill={PRINT.paper} />
        {[22, 28, 34].map((y) => <path key={y} d={`M18 ${y} H142`} stroke={PRINT.quiet} strokeWidth="0.3" opacity="0.55" />)}
        <text x="18" y="20" fontSize="9" fill={PRINT.ink} style={{ fontFamily: TYPE.hand }}>my {year}, kept</text>
        <rect x="12" y="66" width="136" height="9" fill={cloth} opacity="0.92" />
        <text x="18" y="72.4" fontSize="4.2" fontWeight="700" letterSpacing="0.6" fill={PRINT.paper} style={{ fontFamily: TYPE.label }}>A · JAN TO JUN</text>
        <text x="142" y="72.4" fontSize="4.2" fontWeight="700" letterSpacing="0.6" textAnchor="end" fill={PRINT.paper} style={{ fontFamily: TYPE.label }}>B · JUL TO DEC</text>
        {/* The reels' window sits on the label above its band, clear of every word on it. */}
        <rect x="44" y="39" width="72" height="20" rx="10" fill={PRINT.ink} opacity="0.9" />
        {reel(58)}
        {reel(102)}
        <path d="M44 100 L52 82 H108 L116 100 Z" fill={PRINT.ink} opacity="0.28" />
        <text x="142" y="33" textAnchor="end" fontSize="14" fill={cloth} style={{ fontFamily: TYPE.display }}>{year}</text>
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
        <span className="w-[0.45em] shrink-0" style={{ background: clothInk(period) }} />
        <div className="min-w-0 flex-1 py-[0.8em] pr-[2.2em] pl-[1em]">
          <p data-wrap-hand aria-label={line} className={`m-0 text-pretty ${big ? 'text-[1.45em] leading-[1.22]' : 'text-[1.08em] leading-[1.28]'}`} style={{ fontFamily: TYPE.hand }}>{children}</p>
          <div className="mt-[0.5em] flex items-center gap-[0.8em]">
            <span className="min-w-0 truncate" style={caps('0.62em', { color: PRINT.quiet })}>{source}</span>
            <Barcode seed={`stub${i}`} className="ml-auto h-[0.9em] w-[3.2em] shrink-0 opacity-70" />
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
  return (
    <div data-series-shelf className="my-auto">
      <div className="flex h-[17em] items-end gap-[0.35em] overflow-hidden px-[0.4em]">
        {books.map((one, i) => (
          <motion.div key={one.title} data-series-spine className="flex w-[2.7em] shrink-0 flex-col items-center justify-between rounded-t-[2px] py-[0.6em]"
            style={{ height: `${46 + 54 * (one.n / most)}%`, background: `color-mix(in srgb, ${clothInk(period)} ${100 - tones[i % tones.length]}%, ${PRINT.ink})`, color: PRINT.paper }}
            initial={at === undefined ? false : { y: '102%' }} animate={{ y: '0%' }} transition={{ duration: 0.42, ease: EASE, delay: (at ?? 0) + i * 0.04 }}>
            <span aria-hidden className="h-[0.18em] w-[70%]" style={{ background: PRINT.paper, opacity: 0.5 }} />
            <span className="min-h-0 flex-1 overflow-hidden py-[0.5em] text-[0.92em] leading-[1.05]" style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)', fontFamily: TYPE.display }}>
              {one.title.length > 34 ? `${one.title.slice(0, 33).replace(/\s+\S*$/, '')}…` : one.title}
            </span>
            <span className="tabular-nums" style={caps('0.62em', { letterSpacing: '0.04em' })}>{num(one.n)}</span>
          </motion.div>
        ))}
      </div>
      <div aria-hidden className="h-[0.35em] rounded-[1px]" style={{ background: 'color-mix(in srgb, var(--wp-ink) 70%, transparent)' }} />
      <p className="m-0 mt-[0.5em]" style={caps('0.62em', { color: 'var(--wp-quiet)' })}>Each spine a work you kept lines from; the figure, how many</p>
    </div>
  )
}

/** A timeline down the page (the 22.07 portraits, Jeanne's journey): the line draws down, each face fading in as it is reached. */
export function Timeline({ rows, at }: { rows: { name: string; first?: string; note: string; face: boolean }[]; at?: number }): React.JSX.Element {
  const draw = 0.4
  return (
    <div data-series-timeline className="relative my-auto pl-[0.2em]">
      <motion.span aria-hidden className="absolute top-[0.9em] bottom-[0.9em] left-[1.3em] w-px origin-top" style={{ background: 'var(--wp-ink)', opacity: 0.45 }}
        initial={at === undefined ? false : { scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ duration: draw, ease: 'linear', delay: at ?? 0 }} />
      <ol className="relative m-0 list-none space-y-[0.95em] p-0">
        {rows.map((one, i) => (
          <motion.li key={one.name} data-series-met={one.name} className="flex items-center gap-[0.9em]"
            initial={at === undefined ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2, delay: (at ?? 0) + draw * (rows.length > 1 ? i / (rows.length - 1) : 0) }}>
            <span className="grid size-[2.6em] shrink-0 place-items-center overflow-hidden rounded-full" style={{ background: 'var(--wp-page)' }}>
              {one.face ? <Avatar name={one.name} size={36} /> : <span aria-hidden className="size-[0.7em] rounded-full" style={{ background: 'var(--wp-ink)' }} />}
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

/** Where things hang on the drawn tree, lowest first: the most used tag hangs lowest and largest. */
const HOOKS: [number, number][] = [[24, 52], [74, 50], [38, 40], [62, 37], [13, 33], [87, 31], [50, 25], [28, 18], [72, 16], [50, 9]]
/** A bare tree with your tags hung on its branches (the three tree collages): each hangs in, swinging once to rest. */
export function TreeCollage({ themes, at }: { themes: { name: string; n: number }[]; at?: number }): React.JSX.Element {
  const shown = themes.slice(0, HOOKS.length)
  const most = Math.max(1, ...shown.map((one) => one.n))
  return (
    <div data-series-tree className="relative my-auto aspect-[1/0.92] w-full">
      <svg aria-hidden viewBox="0 0 100 92" className="absolute inset-0 size-full" fill="none" stroke="var(--wp-ink)" strokeLinecap="round" opacity="0.8">
        <path d="M49 92 C 50 80, 47 70, 50 58 C 51 50, 49 42, 50 30" strokeWidth="2.6" />
        <path d="M50 62 C 40 58, 30 56, 22 51 M50 60 C 60 56, 68 54, 76 49 M50 48 C 44 44, 40 42, 36 39 M50 46 C 56 42, 60 40, 64 36 M36 39 C 26 36, 18 35, 11 32 M64 36 C 74 34, 82 32, 89 30 M50 30 C 50 26, 50 24, 50 8 M50 26 C 42 22, 34 20, 27 17 M50 24 C 58 20, 66 18, 73 15" strokeWidth="1.1" />
        <path d="M22 51 l-4 -3 M76 49 l4 -3 M11 32 l-3 -2 M89 30 l3 -2 M27 17 l-3 -3 M73 15 l3 -3 M50 8 l-2 -4 M50 8 l2 -4" strokeWidth="0.6" />
      </svg>
      {shown.map((one, i) => {
        const [x, y] = HOOKS[i]
        const size = 2.6 + 2.2 * (one.n / most)
        const tint = tagTint(one.name)
        return (
          <motion.div key={one.name} data-series-hung={one.name} className="absolute flex -translate-x-1/2 flex-col items-center" style={{ left: `${x}%`, top: `${y}%`, transformOrigin: '50% 0' }}
            initial={at === undefined ? false : { opacity: 0, rotate: 2 }} animate={{ opacity: 1, rotate: at === undefined ? 0 : [2, -1.3, 0.6, 0] }}
            transition={{ opacity: { duration: 0.2, delay: (at ?? 0) + i * 0.05 }, rotate: { duration: 0.9, ease: 'easeOut', delay: (at ?? 0) + i * 0.05 } }}>
            <span aria-hidden className="h-[0.9em] w-px" style={{ background: 'var(--wp-ink)', opacity: 0.5 }} />
            <span className="relative grid place-items-end overflow-hidden rounded-[2px] p-[0.25em]" style={{ width: `${size}em`, height: `${size * 0.8}em`, background: tint, boxShadow: '0 2px 5px rgb(30 20 10 / 0.25)' }}>
              <span aria-hidden className="absolute inset-0" style={{ backgroundImage: 'var(--wp-grain)', backgroundSize: '120px', mixBlendMode: 'multiply', opacity: 0.5 }} />
              <span className="relative tabular-nums" style={caps('0.62em', { color: PRINT.paper, letterSpacing: '0.04em' })}>{num(one.n)}</span>
            </span>
            <span className="mt-[0.2em] max-w-[7em] truncate text-[0.78em]" style={{ fontFamily: TYPE.display }}>{one.name}</span>
          </motion.div>
        )
      })}
    </div>
  )
}

/** Your photos as a strip of film (Past Lives, the portrait strip): sprocket holes, frame numbers; it slides one frame left and stops. */
export function FilmStrip({ pictures, at }: { pictures: { src: string; title: string; id: string }[]; at?: number }): React.JSX.Element {
  useCue(at, () => paperSound('slide'))
  const holes = (key: string): React.JSX.Element => (
    <div key={key} aria-hidden className="flex justify-between px-[0.4em] py-[0.35em]">
      {Array.from({ length: 6 * pictures.length + 2 }, (_, i) => <span key={i} className="h-[0.45em] w-[0.6em] rounded-[1.5px]" style={{ background: '#e9dfc9', opacity: 0.85 }} />)}
    </div>
  )
  return (
    <div data-series-film className="my-auto overflow-hidden">
      <motion.div className="inline-block max-w-full rounded-[3px]" style={{ background: '#161311' }}
        initial={at === undefined ? false : { x: `${100 / (pictures.length + 1)}%` }} animate={{ x: '0%' }} transition={{ duration: 0.7, ease: EASE, delay: at ?? 0 }}>
        {holes('top')}
        <div className="flex gap-[0.5em] px-[0.5em]">
          {pictures.map((one) => (
            <img key={one.id} src={one.src} alt={one.title} draggable={false} decoding="async" className="block aspect-[4/3] min-w-0 flex-1 object-cover" style={{ width: `${Math.min(13, 34 / pictures.length)}em` }} />
          ))}
        </div>
        <div className="flex gap-[0.5em] px-[0.5em] pt-[0.3em]">
          {pictures.map((one, i) => <span key={one.id} className="flex-1 tabular-nums" style={{ fontFamily: 'ui-monospace, Menlo, monospace', fontSize: '0.62em', color: '#e2a54a' }}>{i + 1} ▸ {i + 1}A</span>)}
        </div>
        {holes('foot')}
      </motion.div>
      <div className="mt-[0.6em] flex gap-[1.2em]">
        {pictures.map((one, i) => <span key={one.id} className="min-w-0 flex-1 truncate text-[0.95em]" style={{ fontFamily: TYPE.hand }}>{i + 1}. {one.title}</span>)}
      </div>
    </div>
  )
}

/**
 * A month as a wall calendar with the days written torn open (the torn calendar, the collaged "03", "Baptism night"):
 * each day you wrote on a piece of paper lifted off the page, a line of yours under it where there is one. A week shows
 * its own seven days. The pieces lift slightly as the page shows.
 */
export function TornCalendar({ from, to, period, written, lines, at }: { from: string; to: string; period: Period; written: Set<string>; lines?: Map<string, string>; at?: number }): React.JSX.Element {
  const cloth = clothInk(period)
  const start = period === 'week' ? dayjs(from) : dayjs(from).startOf('month')
  const cells: (string | null)[] = period === 'week' ? [] : Array.from({ length: (start.day() + 6) % 7 }, () => null)
  const end = period === 'week' ? dayjs(to) : start.endOf('month')
  for (let d = start; !d.isAfter(end, 'day'); d = d.add(1, 'day')) cells.push(d.format('YYYY-MM-DD'))
  const said = [...(lines ?? [])].filter(([day]) => written.has(day)).slice(0, 2)
  return (
    <div data-series-calendar className="my-auto">
      <div className="grid grid-cols-7 gap-[0.3em]">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((one, i) => <span key={i} className="text-center" style={caps('0.6em', { color: 'var(--wp-quiet)' })}>{one}</span>)}
        {cells.map((day, i) => {
          if (!day) return <span key={i} />
          const on = written.has(day)
          const tilt = ((i * 37) % 7) - 3
          return (
            <span key={day} data-day={day} data-torn={on ? '' : undefined} className="relative grid aspect-square place-items-center text-[0.82em] tabular-nums" style={{ color: 'var(--wp-quiet)' }}>
              {on ? (
                <motion.span className="absolute inset-[4%] grid place-items-center" style={LIFT}
                  initial={at === undefined ? false : { y: 0, rotate: 0 }} animate={{ y: at === undefined ? -1.5 : -2, rotate: tilt }} transition={{ duration: 0.35, ease: EASE, delay: (at ?? 0) + (i % 7) * 0.02 }}>
                  <span className="grid size-full place-items-center" style={{ background: PRINT.paper, color: cloth, clipPath: 'polygon(0 6%, 18% 0, 40% 5%, 62% 0, 84% 4%, 100% 0, 97% 30%, 100% 58%, 96% 82%, 100% 100%, 70% 96%, 44% 100%, 20% 95%, 0 100%, 4% 70%, 0 40%)', fontFamily: TYPE.display, fontSize: '1.25em' }}>{dayjs(day).date()}</span>
                </motion.span>
              ) : dayjs(day).date()}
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
 * A figure card in the manner of Mono Charts: one hero number top left, what it is under it, two small chips in mono
 * type, then one chart; white and greys on near black, the same in light and dark.
 */
const MONO = { card: '#131313', ink: '#f2f2f2', grey: '#8d8d8d', dim: '#2b2b2b', chip: '#232323' } as const
export function MonoCard({ hero, unit, chips, children }: { hero: ReactNode; unit: string; chips: string[]; children: ReactNode }): React.JSX.Element {
  return (
    <div data-series-mono className="my-auto rounded-[8px] p-[1.3em]" style={{ background: MONO.card, color: MONO.ink }}>
      <div className="flex items-start justify-between gap-[1em]">
        <div className="min-w-0">
          <p className="m-0 tabular-nums" style={{ fontFamily: TYPE.label, fontSize: '2.5em', fontWeight: 600, lineHeight: 1, letterSpacing: '-0.02em' }}>{hero}</p>
          <p className="m-0 mt-[0.35em] text-[0.85em]" style={{ color: MONO.grey, fontFamily: TYPE.label }}>{unit}</p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-[0.35em]">
          {chips.map((one) => <span key={one} className="rounded-full px-[0.7em] py-[0.2em] whitespace-nowrap" style={{ background: MONO.chip, color: MONO.grey, fontFamily: 'ui-monospace, Menlo, monospace', fontSize: '0.68em' }}>{one}</span>)}
        </div>
      </div>
      <div className="mt-[1.2em]">{children}</div>
    </div>
  )
}

/** Mono Charts' dot matrix: the day's 24 hours, a column each, filled by how much came in; the busiest hour in white. */
export function HourDots({ hours, hour }: { hours: number[]; hour: number }): React.JSX.Element {
  const most = Math.max(1, ...hours)
  const rows = 6
  return (
    <div data-series-dots>
      <div className="grid gap-x-[0.16em]" style={{ gridTemplateColumns: 'repeat(24, minmax(0, 1fr))' }}>
        {hours.map((n, h) => {
          const lit = n ? Math.max(1, Math.round((n / most) * rows)) : 0
          return (
            <span key={h} className="flex flex-col-reverse items-center gap-[0.16em]">
              {Array.from({ length: rows }, (_, r) => <span key={r} className="size-[0.42em] rounded-full" style={{ background: r < lit ? (h === hour ? MONO.ink : MONO.grey) : MONO.dim }} />)}
            </span>
          )
        })}
      </div>
      <div className="mt-[0.5em] flex justify-between" style={{ color: MONO.grey, fontFamily: 'ui-monospace, Menlo, monospace', fontSize: '0.62em' }}>
        <span>12 am</span><span>6 am</span><span>12 pm</span><span>6 pm</span><span>11 pm</span>
      </div>
    </div>
  )
}

/** Mono Charts' stacked tones bar: one bar split by share, white to greys, and its key under it. */
export function TonesBar({ parts }: { parts: { name: string; n: number; said: string }[] }): React.JSX.Element {
  const total = parts.reduce((s, one) => s + one.n, 0) || 1
  const tone = (i: number): string => [MONO.ink, '#bdbdbd', '#8d8d8d', '#5e5e5e', '#454545'][i % 5]
  return (
    <div data-series-tones>
      <div className="flex h-[0.9em] gap-[2px] overflow-hidden rounded-[2px]">
        {parts.map((one, i) => <span key={one.name} style={{ width: `${(one.n / total) * 100}%`, background: tone(i) }} />)}
      </div>
      <div className="mt-[0.9em] space-y-[0.4em]">
        {parts.map((one, i) => (
          <p key={one.name} className="m-0 flex items-center gap-[0.6em] text-[0.9em]" style={{ fontFamily: TYPE.label }}>
            <span aria-hidden className="size-[0.6em] shrink-0 rounded-[1px]" style={{ background: tone(i) }} />
            <span className="min-w-0 flex-1 truncate">{one.name}</span>
            <span className="shrink-0 tabular-nums" style={{ color: MONO.grey }}>{one.said}</span>
          </p>
        ))}
      </div>
    </div>
  )
}

/** Mono Charts' pillars: one per row, by size; `of`, a second quieter pillar behind it (planned against done). */
export function Pillars({ rows }: { rows: { name: string; n: number; of?: number; said: string }[] }): React.JSX.Element {
  const most = Math.max(1, ...rows.map((one) => Math.max(one.n, one.of ?? 0)))
  return (
    <div data-series-pillars>
      <div className="flex h-[7em] items-end gap-[0.8em]">
        {rows.map((one) => (
          <span key={one.name} className="relative flex h-full min-w-0 flex-1 items-end justify-center">
            {one.of !== undefined && <span className="absolute bottom-0 w-[70%] rounded-[2px]" style={{ height: `${Math.max(3, (one.of / most) * 100)}%`, background: MONO.dim }} />}
            <span className="relative w-[70%] rounded-[2px]" style={{ height: `${one.n ? Math.max(3, (one.n / most) * 100) : 0}%`, background: MONO.ink }} />
          </span>
        ))}
      </div>
      <div className="mt-[0.5em] flex gap-[0.8em]">
        {rows.map((one) => (
          <span key={one.name} className="min-w-0 flex-1 text-center" style={{ fontFamily: TYPE.label }}>
            <span className="block truncate text-[0.72em]">{one.name}</span>
            <span className="block truncate text-[0.66em] tabular-nums" style={{ color: MONO.grey }}>{one.said}</span>
          </span>
        ))}
      </div>
    </div>
  )
}

/**
 * The closing sheet of stamps (GK.DSN's nine, the Japan 100 trio, "Total orders 6,184"): one stamp a figure that is not
 * zero, its number big and its word small; the first breaks the set in solid cloth. Laid one after another 50 ms
 * apart, the last one postmarked.
 */
export function StampSheet({ figures, period, at }: { figures: { label: string; value: ReactNode; note?: string }[]; period: Period; at?: number }): React.JSX.Element {
  const cloth = clothInk(period)
  const last = figures.length - 1
  return (
    <div data-series-figures className="grid grid-cols-3 gap-[0.9em]">
      {figures.map((one, i) => {
        const solid = i === 0
        return (
          <motion.div key={one.label} data-series-figure={one.label} className="relative aspect-[5/4] [container-type:inline-size]" style={LIFT}
            initial={at === undefined ? false : { opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24, ease: EASE, delay: (at ?? 0) + i * 0.05 }}>
            <svg aria-hidden viewBox="0 0 100 80" preserveAspectRatio="none" className="absolute inset-0 size-full">
              <path d={perforated(100, 80, 11)} fill={solid ? cloth : PRINT.paper} />
              <rect x="6" y="6" width="88" height="68" fill="none" stroke={solid ? PRINT.paper : cloth} strokeWidth="0.6" opacity="0.7" />
            </svg>
            <div className="absolute inset-[11%_12%] flex flex-col" style={{ color: solid ? PRINT.paper : PRINT.ink }}>
              <span className="tabular-nums" style={{ fontFamily: TYPE.display, fontSize: '27cqw', lineHeight: 0.9, color: solid ? PRINT.paper : cloth, whiteSpace: 'nowrap' }}>{one.value}</span>
              <span className="mt-auto" style={caps('7.4cqw', { letterSpacing: '0.08em' })}>{one.label}</span>
              {one.note && <span className="mt-[1.5cqw] truncate" style={caps('5.6cqw', { fontWeight: 600, letterSpacing: '0.04em', opacity: 0.7 })}>{one.note}</span>}
            </div>
            {/* Across the last stamp's top right corner and off it: never over its figure or its words. */}
            {i === last && <Postmark at={at === undefined ? undefined : at + i * 0.05 + 0.3} waves={false} className="top-[-26%] right-[-62%] w-[80%]" />}
          </motion.div>
        )
      })}
    </div>
  )
}
