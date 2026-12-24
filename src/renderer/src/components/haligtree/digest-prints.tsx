import { createContext, useContext, useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { EASE, still } from '@/lib/motion'
import { paper as paperSound, stamp as stampSound } from '@/lib/sound'
import { useFramed } from '@/lib/picture-focus'
import { useSurface } from '@/lib/use-alive'
import { usePrinted, type Rgb } from '@/lib/worn'
import { issueOf } from '@/lib/share-card'
import { clip } from '../../../../main/clip'
import { dayjs } from '../../../../main/dates'
import type { FutureStamp } from '../../../../main/future-notes'
import { TYPE } from './wrap-look'
import { paintingFor } from './wrap-series'
import { arch, bitten, cutTo, sheet } from './stamp-edge'
import './digest-tickets.css'

/**
 * The digest's cover, its pile of photographs and the stamp on its closing postcard, drawn after the pictures the owner
 * sent on 16 Dec ("the above is for digest"; Studio/research/digest-refs-29nov, 16dec-1 to 16dec-7): the week a stamp
 * printed in two inks on a sheet of coloured card (picture 6), the month three arch-topped tickets on black (picture 7),
 * the year a length of film with its title set in a frame (pictures 3 and 5), what you saw a pile of deckle-edged prints
 * under a steel paperclip (picture 2), and the issue's stamp again in the postcard's box (picture 1, postcard.tsx).
 *
 * One light for all of it, from the upper left. An edge belongs to one kind of thing: a stamp and a ticket are
 * perforated, a photograph is deckled, film has its sprocket holes. Everything uneven is seeded, so an issue always
 * looks the same. A thing moves as it would in the hand, once; with Reduce motion or Motion off it is simply there.
 */

type Period = 'week' | 'month' | 'year'
type Shown = { src: string; title: string }
type Point = [number, number]
/** Which issue a stamp is of, kept with a postcard so the one that lands wears the stamp it was sent with. */
export type Issue = FutureStamp

const HEAVY = "'Archivo Black', 'Helvetica Neue', sans-serif"
export const TYPED = "'Courier Prime', Courier, 'Courier New', monospace"

/** The same run of numbers, 0 to 1, for the same words. */
export const seeded = (text: string): (() => number) => {
  let a = [...text].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Paper's unevenness as a tile to lay over it: `grain` how fine (across and down), `ink` its colour, `least` how much of it shows none. */
const texture = (grain: string, ink: [number, number, number], much: number, least: number, size = 240): string =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}'><filter id='n' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='${grain}' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 ${ink[0]} 0 0 0 0 ${ink[1]} 0 0 0 0 ${ink[2]} ${much} 0 0 0 ${-least}'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>`)}")`
/** The tooth of uncoated paper, the mottle of its pulp, the stain of age, and the light its raised grain catches. */
export const TOOTH = texture('0.85', [0.24, 0.17, 0.1], 1.5, 0.58)
export const FIBRE = texture('0.2 0.32', [0.32, 0.24, 0.14], 1.4, 0.62, 320)
export const STAIN = texture('0.011 0.016', [0.42, 0.28, 0.12], 2, 0.86, 600)
const GLINT = texture('0.7', [1, 1, 1], 1.5, 0.66)

const STAMP = bitten(sheet(100, 100), 100 / 22)
const TALL = { w: 43, h: 115 }
const SHORT = { w: 30, h: 80 }
const TICKET = { tall: bitten(arch(TALL.w, TALL.h), 1.56, 0.36), short: bitten(arch(SHORT.w, SHORT.h), 1.56, 0.36) }
/** The stamp's shaped window (picture 6): very round shoulders, a wide notch cut up into its foot, so it stands on two legs. */
const WINDOW = 'M21 6.3C40 5.5 60 5.5 79 6.3C88.4 6.8 94.6 14 94.8 27C95.2 38 95 47 94 54C92.6 64 86 71.8 73.6 72.8C73 68 72.4 65.6 71 63.2C69.6 61 67.6 60.1 64.5 60.1L35.5 60.1C32.4 60.1 30.4 61 29 63.2C27.6 65.6 27 68 26.4 72.8C14 71.8 7.4 64 6 54C5 47 4.8 38 5.2 27C5.4 14 11.6 6.8 21 6.3Z'

/** A cut sheet of paper, lit from the upper left: the shadow it throws, the thickness of its lower edges, its face. */
function Sheet({ d, w, h, paper, under, lift = 1 }: { d: string; w: number; h: number; paper: string; /** The cut edge's own shade. */ under: string; lift?: number }): React.JSX.Element {
  const id = useId().replace(/[^a-z0-9]/gi, '')
  const k = w / 100
  return (
    <svg aria-hidden viewBox={`0 0 ${w} ${h}`} className="absolute inset-0 size-full overflow-visible">
      <defs>
        <filter id={`${id}near`} x="-10%" y="-10%" width="120%" height="125%"><feGaussianBlur stdDeviation={0.35 * k} /></filter>
        <filter id={`${id}far`} x="-15%" y="-15%" width="135%" height="140%"><feGaussianBlur stdDeviation={2.1 * k * lift} /></filter>
      </defs>
      <path d={d} transform={`translate(${1.7 * k * lift} ${2.6 * k * lift})`} fill="rgb(12 8 4 / 0.42)" filter={`url(#${id}far)`} />
      <path d={d} transform={`translate(${0.45 * k} ${0.6 * k})`} fill="rgb(12 8 4 / 0.5)" filter={`url(#${id}near)`} />
      <path d={d} transform={`translate(${0.22 * k} ${0.3 * k})`} fill={under} />
      <path d={d} fill={paper} />
    </svg>
  )
}

/** How wide a picture is for its height, read once as it loads; null until then, and 1 for one that cannot be read. */
const shapes = new Map<string, number>()
const useShapes = (srcs: string[]): boolean => {
  const [done, setDone] = useState(() => srcs.every((src) => shapes.has(src)))
  useEffect(() => {
    let live = true
    void Promise.all(srcs.filter((src) => !shapes.has(src)).map((src) => new Promise<void>((next) => {
      const image = new Image()
      image.onload = () => (shapes.set(src, image.naturalWidth / image.naturalHeight), next())
      image.onerror = () => (shapes.set(src, 1), next())
      image.src = src
    }))).then(() => live && setDone(true))
    return () => void (live = false)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return done
}

/** A picture filling a window of another shape, cut by the one rule (lib/picture-focus.ts). Unseen until that cut is known, so it never moves after. */
function Print({ one, at, style }: { one: Shown; /** Which part across it, of a picture shown more than once. */ at?: string; style?: CSSProperties }): React.JSX.Element {
  const framed = useFramed(one.src)
  return <img src={one.src} alt={one.title} draggable={false} decoding="async" data-focus-x={at} className="block size-full object-cover transition-opacity duration-300" style={{ opacity: framed ? 1 : 0, ...style }} />
}

/** Set down on the page with the stamp's own thud: 300 ms, from a little above. No `at`: simply there. */
function SetDown({ at, quiet = false, className = '', style, children }: { at?: number; quiet?: boolean; className?: string; style?: CSSProperties; children: ReactNode }): React.JSX.Element {
  const calm = at === undefined || still()
  useEffect(() => {
    if (calm || quiet) return
    const cue = window.setTimeout(stampSound, (at + 0.2) * 1000)
    return () => clearTimeout(cue)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <motion.div className={className} style={style} initial={calm ? false : { opacity: 0, y: -8, scale: 1.035 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.3, ease: EASE, delay: at ?? 0 }}>{children}</motion.div>
  )
}

const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen']
export const inWords = (n: number): string => (n < 20 ? ONES[n] : `${['twenty', 'thirty', 'forty', 'fifty'][Math.floor(n / 10) - 2]}${n % 10 ? ` ${ONES[n % 10]}` : ''}`)
/** An issue's name as it is printed large: "Week fifty", "December", "May 2026" (a short month has room for its year), "The year 2026". */
const issueName = (period: Period, from: string): string => {
  const d = dayjs(from)
  if (period === 'week') return `Week ${inWords(issueOf('week', from))}`
  if (period === 'year') return `Year ${d.format('YYYY')}`
  return d.format('MMMM').length < 6 ? d.format('MMMM YYYY') : d.format('MMMM')
}
const daysOf = (period: Period, from: string): string => {
  const [a, b] = [dayjs(from), dayjs(from).endOf(period)]
  if (period === 'year') return 'January to December'
  return `${a.format(a.month() === b.month() ? 'D' : 'D MMMM')} to ${b.format('D MMMM')}`
}

/** Colours from darkest to lightest, as the filter that prints a picture in them. */
const inked = (inks: Rgb[]): Record<'R' | 'G' | 'B', string> => {
  const part = (i: number): string => inks.map((one) => (one[i] / 255).toFixed(3)).join(' ')
  return { R: part(0), G: part(1), B: part(2) }
}
/** A painting's label is “Title, painter, year”, and a title may have commas of its own: read from its end. */
export const labelled = (credit: string): [title: string, by: string] => {
  const parts = credit.split(', ')
  const by = parts.splice(/\d{4}$/.test(credit) ? -2 : -1)
  return parts.length ? [parts.join(', '), by.join(', ')] : [credit, '']
}

const TALLER = bitten(sheet(100, 135), 100 / 23, 0.31)
const FAT = "'Abril Fatface', Didot, serif"
/**
 * The year's own stamp (after the owner's “1995” one): laid paper, a disc of the warm ink, the picture in one ink over it,
 * and the year in the heaviest type there is. On dark paper the picture is printed light on dark, as its words are.
 */
function YearStamp({ from, picture }: { from: string; picture?: Shown | null }): React.JSX.Element {
  const id = useId().replace(/[^a-z0-9]/gi, '')
  const { dark, stamp } = usePrinted()
  const art = picture ?? paintingFor(`issue:year:${from}`)
  const title = clip(picture ? picture.title : labelled(art.title)[0], 28).toUpperCase()
  const year = dayjs(from).format('YYYY')
  return (
    <div role="img" data-issue-stamp="year" aria-label={`The stamp of ${year}, with ${art.title} on it`} className="relative w-full" style={{ aspectRatio: '100 / 135' }}>
      <svg aria-hidden viewBox="0 0 100 135" className="absolute inset-0 size-full overflow-visible">
        <defs><filter id={`${id}f`} x="-15%" y="-15%" width="135%" height="140%"><feGaussianBlur stdDeviation="2.1" /></filter></defs>
        <path d={TALLER} transform="translate(1.7 2.6)" fill="rgb(0 0 0 / 0.55)" filter={`url(#${id}f)`} />
        <path d={TALLER} transform="translate(0.25 0.35)" fill={stamp.under} />
        <path d={TALLER} fill={stamp.paper} />
      </svg>
      <div aria-hidden className="absolute isolate overflow-hidden" style={{ left: '5.6%', top: '4.4%', width: '88.8%', height: '74.4%' }}>
        <i className="absolute aspect-square shrink-0 rounded-full" style={{ left: '-30.5%', top: 0, width: '109.2%', background: stamp.one }} />
        <div className="absolute inset-0" style={{ mixBlendMode: dark ? 'screen' : 'multiply' }}><Print one={art} style={{ filter: 'grayscale(1) contrast(2.1) brightness(1.5)' }} /></div>
      </div>
      <svg aria-hidden viewBox="0 0 100 135" className="absolute inset-0 size-full" style={{ fontFamily: FAT, fill: stamp.ink }}>
        <text x="6" y="129.4" textLength="45" lengthAdjust="spacingAndGlyphs" style={{ fontSize: 29.5 }}>{year}</text>
        <circle cx="55.6" cy="127.4" r="1.9" fill={stamp.one} />
        <circle cx="58.6" cy="127.4" r="1.9" />
        <text transform="translate(87.4 6.6) rotate(90)" textLength="42" lengthAdjust="spacingAndGlyphs" fill={stamp.one} style={{ fontSize: 9.4 }}>Your year</text>
        <text x="94" y="129.4" textAnchor="end" textLength={Math.min(29, title.length * 1.9)} lengthAdjust="spacingAndGlyphs" style={{ fontSize: 4.2 }}>{title}</text>
      </svg>
      {/* Laid paper: its fine lines, and its tooth through the ink. */}
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: 'repeating-linear-gradient(rgb(0 0 0 / 0.055) 0 0.5px, transparent 0.5px 2.2px)', ...cutTo(TALLER, 100, 135) }}>
        <span className="absolute inset-0" style={{ backgroundImage: TOOTH, backgroundSize: '120px', opacity: 0.38 }} />
      </div>
    </div>
  )
}

/**
 * An issue's stamp (picture 6, "Mount Asama"): perforated paper, its picture printed in two inks in the shaped window,
 * the name under it in one heavy wide line, a line of fine capitals, then the year with the printer's check of the two
 * inks at the far right. Its paper and its inks are the theme's (lib/worn.ts), so it belongs to the page it lies on; on a
 * dark one it is a second printing on dark stock, never the light one turned inside out. All of it is sized by its own
 * width, so the postcard's small one is the cover's large one. A year has a stamp of its own.
 */
export const IssueStamp = (issue: IssueShown): React.JSX.Element => (issue.period === 'year' ? <YearStamp {...issue} /> : <SpanStamp {...issue} />)
type IssueShown = { period: Period; from: string; picture?: Shown | null; /** The book it was kept in, named on the cover's. */ kept?: string }
function SpanStamp({ period, from, picture, kept }: IssueShown): React.JSX.Element {
  const id = useId().replace(/[^a-z0-9]/gi, '')
  const { dark, stamp } = usePrinted()
  const art = picture ?? paintingFor(`issue:${period}:${from}`)
  const issue = issueOf(period, from)
  const plate = inked(stamp.plate)
  const name = issueName(period, from).toUpperCase()
  const fine = `${kept ? `Kept in ${clip(kept, 24)} ` : ''}${daysOf(period, from)}`.toUpperCase()
  // Set to the stamp's full measure: the size its letters reach it at, a third wider than they are drawn.
  const size = Math.min(11.5, 90 / (name.length * 0.72 * 1.28))
  return (
    <div role="img" data-issue-stamp={period} aria-label={`The stamp of ${issueName(period, from)}, ${daysOf(period, from)} ${dayjs(from).format('YYYY')}`} className="relative aspect-square w-full">
      <Sheet d={STAMP} w={100} h={100} paper={stamp.paper} under={stamp.under} />
      <svg aria-hidden width="0" height="0" className="absolute">
        <clipPath id={`${id}w`} clipPathUnits="objectBoundingBox"><path d={WINDOW} transform="scale(0.01)" /></clipPath>
        <filter id={`${id}p`} colorInterpolationFilters="sRGB">
          <feColorMatrix values="0.38 0.76 0.15 0 -0.07  0.38 0.76 0.15 0 -0.07  0.38 0.76 0.15 0 -0.07  0 0 0 1 0" />
          <feComponentTransfer><feFuncR type="table" tableValues={plate.R} /><feFuncG type="table" tableValues={plate.G} /><feFuncB type="table" tableValues={plate.B} /></feComponentTransfer>
        </filter>
      </svg>
      <div aria-hidden className="absolute inset-0" style={{ clipPath: `url(#${id}w)` }}>
        <div className="absolute" style={{ left: '4.8%', top: '5.4%', width: '90.4%', height: '67.6%' }}><Print one={art} style={{ filter: `url(#${id}p)` }} /></div>
      </div>
      <svg aria-hidden viewBox="0 0 100 100" className="absolute inset-0 size-full" style={{ fill: stamp.ink }}>
        <text x="5" y="82.4" textLength="90" lengthAdjust="spacingAndGlyphs" style={{ fontFamily: HEAVY, fontSize: size }}>{name}</text>
        <text x="5.2" y="87.6" textLength="89.6" lengthAdjust={fine.length < 24 ? 'spacing' : 'spacingAndGlyphs'} style={{ fontFamily: TYPE.label, fontSize: Math.min(4, 89.6 / (fine.length * 0.64)), fontWeight: 400 }}>{fine}</text>
        <text x="5" y="94" textLength="19.5" lengthAdjust="spacingAndGlyphs" style={{ fontFamily: HEAVY, fontSize: 5.9 }}>{dayjs(from).format('YYYY')}</text>
        <text x="27.6" y="93.8" textLength="42" lengthAdjust="spacing" style={{ fontFamily: TYPE.label, fontSize: 4, fontWeight: 400 }}>{`DIGEST NO. ${issue}`}</text>
        <circle cx="87.6" cy="91.9" r="2.6" fill={stamp.one} />
        <circle cx="91.6" cy="91.9" r="2.6" fill={stamp.two} style={{ mixBlendMode: dark ? 'normal' : 'multiply' }} />
      </svg>
      {/* The press: the paper's tooth through the ink, and the ink's own grain. */}
      <div aria-hidden className="pointer-events-none absolute inset-0" style={cutTo(STAMP, 100, 100)}>
        <span className="absolute inset-0" style={{ backgroundImage: TOOTH, backgroundSize: '150px', opacity: dark ? 0.8 : 0.55 }} />
        <span className="absolute inset-0" style={{ backgroundImage: GLINT, backgroundSize: '130px', opacity: dark ? 0.16 : 0.5 }} />
      </div>
    </div>
  )
}

/** One arch-topped ticket: its picture in a window that follows its own arch, one great numeral, everything else small. */
function ArchTicket({ tall = false, art, crop, glyph, name, line: said, below, year, paper, ink, plum }: { tall?: boolean; art: Shown; crop?: string; glyph: string; name: string; line: string; below: string; year: string; paper: [string, string]; ink: string; plum: string }): React.JSX.Element {
  const { w, h } = tall ? TALL : SHORT
  const d = tall ? TICKET.tall : TICKET.short
  // Shares of the ticket's own width, so both sizes are one design.
  const inset = tall ? 6.5 : 6.6
  const foot = tall ? 68.4 : 68.2
  const small: CSSProperties = { fontFamily: TYPE.label, fontSize: tall ? 'max(7cqw, var(--wp-floor, 0px))' : 'max(8.4cqw, var(--wp-floor, 0px))', lineHeight: 1.22 }
  return (
    <div className="relative w-full [container-type:inline-size]" style={{ aspectRatio: `${w} / ${h}` }}>
      <Sheet d={d} w={w} h={h} paper={paper[0]} under={paper[1]} lift={tall ? 1 : 1.2} />
      <div className="absolute overflow-hidden" style={{ left: `${inset}%`, right: `${inset}%`, top: `${(inset * w) / h}%`, height: `${foot - (inset * w) / h}%`, borderRadius: '50cqw 50cqw 0 0', cornerShape: 'round' } as CSSProperties}>
        <Print one={art} at={crop} style={{ filter: 'saturate(0.82) contrast(1.04) sepia(0.14)' }} />
      </div>
      <p className="absolute m-0 tabular-nums" style={{ left: `${inset - 1}%`, bottom: tall ? '10%' : '9.6%', fontFamily: TYPE.serif, fontWeight: 900, fontSize: glyph.length > 1 ? (tall ? '46cqw' : '36cqw') : '62cqw', lineHeight: 0.74, letterSpacing: '-0.07em', color: plum, fontVariantNumeric: 'lining-nums' }}>{glyph}</p>
      <div className="absolute" style={{ left: tall ? '60%' : '58%', right: '3%', top: `${foot + 2.2}%`, color: ink }}>
        <p className="m-0 font-bold whitespace-nowrap" style={{ ...small, fontSize: name.length > 7 ? 'max(5.9cqw, var(--wp-floor, 0px))' : small.fontSize }}>{name}</p>
        <p className="m-0" style={small}>{said}</p>
        <p className="m-0 mt-[0.7em] text-pretty" style={small}>{below}</p>
      </div>
      <p className="absolute m-0 flex items-start" style={{ left: tall ? '60%' : '58%', bottom: tall ? '2.6%' : '2.4%', color: ink, fontFamily: TYPE.label, fontWeight: 700, fontSize: tall ? '13cqw' : '14cqw', lineHeight: 0.9, letterSpacing: '-0.04em' }}><span style={{ fontSize: '0.8em' }}>’</span>{year}</p>
      <div aria-hidden className="pointer-events-none absolute inset-0" style={cutTo(d, w, h)}>
        <span className="absolute inset-0" style={{ backgroundImage: TOOTH, backgroundSize: '170px', opacity: 0.34 }} />
      </div>
    </div>
  )
}

/**
 * The month's three tickets (picture 7): one shape at two sizes, the middle half as tall again. The middle carries the
 * month's numeral, the one on its left the first day's and the one on its right the last day's, or today's while the
 * month runs. With fewer than three pictures the side windows look closer into the same one, as the picture's do.
 */
function ArchTickets({ from, to, running, kept, pictures, at }: { from: string; to: string; running: boolean; kept: string; pictures: Shown[]; at?: number }): React.JSX.Element {
  const dark = useSurface() === 'dark'
  const [first, second, third] = pictures.length ? pictures : [paintingFor(`issue:month:${from}`)]
  const look = { paper: (dark ? ['#4b3f2d', '#1d160c'] : ['#e9dcc4', '#b3a284']) as [string, string], ink: dark ? '#f1e8d6' : '#1c1816', plum: dark ? '#e39a83' : '#8c2c20', year: dayjs(from).format('YY') }
  const set = (i: number): number | undefined => (at === undefined ? undefined : at + i * 0.09)
  return (
    <div role="img" data-arch-tickets aria-label={`Three tickets for ${dayjs(from).format('MMMM YYYY')}`} className="flex w-full items-end justify-between">
      <SetDown at={set(0)} quiet style={{ width: `${SHORT.w / 1.08}%` }}>
        <ArchTicket {...look} art={second ?? first} crop={second ? undefined : '12%'} glyph="1" name={dayjs(from).format('ddd')} line="First day" below={dayjs(from).format('D MMM')} />
      </SetDown>
      <SetDown at={set(1)} style={{ width: `${TALL.w / 1.08}%` }}>
        <ArchTicket {...look} tall art={first} glyph={String(dayjs(from).month() + 1)} name={dayjs(from).format('MMMM')} line={`No. ${dayjs(from).month() + 1}`} below={`Kept in ${clip(kept, 22)}.`} />
      </SetDown>
      <SetDown at={set(2)} quiet style={{ width: `${SHORT.w / 1.08}%` }}>
        <ArchTicket {...look} art={third ?? first} crop={third ? undefined : '88%'} glyph={String(dayjs(to).date())} name={dayjs(to).format('ddd')} line={running ? 'So far' : 'Last day'} below={dayjs(to).format('D MMM')} />
      </SetDown>
    </div>
  )
}

/**
 * The year as a length of film (picture 5, with the stock of picture 3): frames with round corners running off the
 * page's head and foot, so there is more before and after; the base near black; one sprocket hole in the margin by the
 * middle frame, its light spilling on that frame alone (the owner, 16 Dec: "the reference only has one of those"); the
 * red and blue a hair apart; the year set inside a frame, in letter-spaced yellow, and the credit up the edge, ending
 * under the hole. It is wound on one frame as the page lands, then rests.
 */
function YearFilm({ from, to, kept, pictures, at }: { from: string; to: string; kept: string; pictures: Shown[]; at?: number }): React.JSX.Element {
  const id = useId().replace(/[^a-z0-9]/gi, '')
  // Wide pictures first, as a camera takes them, and those alone where there are enough for the three frames in full view.
  const known = useShapes(pictures.map((one) => one.src))
  const wide = pictures.filter((one) => (shapes.get(one.src) ?? 1) >= 1.2)
  const own = (wide.length >= 3 ? wide : [...wide, ...pictures.filter((one) => !wide.includes(one))]).slice(0, 4)
  // One after another round the film; a single picture is several exposures of one scene, panned a little across.
  const frames = Array.from({ length: 5 }, (_, i) => (own.length ? { one: own[(i + own.length - 1) % own.length], at: own.length > 1 ? undefined : `${12 + i * 19}%` } : { one: paintingFor(`film:${from}:${i}`), at: undefined }))
  const calm = at === undefined || still()
  return (
    <div role="img" data-year-film data-wrap-object="#17130f" aria-label={`${dayjs(from).format('YYYY')} on film`} className="absolute inset-0 overflow-hidden [container-type:size]" style={{ background: '#060505' }}>
      <svg aria-hidden width="0" height="0" className="absolute">
        {/* The three colours printed a hair apart, and each frame's edge soft as a gate throws it. */}
        <filter id={`${id}f`} x="-2%" y="0" width="104%" height="100%" colorInterpolationFilters="sRGB">
          <feGaussianBlur stdDeviation="0.45" result="s" />
          <feColorMatrix in="s" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r" /><feOffset in="r" dx="-1.5" dy="-0.5" result="r1" />
          <feColorMatrix in="s" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="g" />
          <feColorMatrix in="s" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="b" /><feOffset in="b" dx="1.5" dy="0.5" result="b1" />
          <feBlend in="r1" in2="g" mode="screen" result="rg" /><feBlend in="rg" in2="b1" mode="screen" />
        </filter>
      </svg>
      <motion.div className="absolute inset-x-0 top-0" style={{ height: '100cqh' }} initial={calm ? false : { y: '-32cqh' }} animate={{ y: 0 }} transition={{ duration: 0.4, ease: [0.45, 0, 0.2, 1], delay: at ?? 0 }}>
        <div className="absolute inset-x-0" style={{ top: '-32cqh', height: '164cqh', background: '#060505', filter: `url(#${id}f)` }}>
          {frames.map((frame, i) => (
            <span key={i} className="absolute block overflow-hidden" style={{ left: '17%', right: '2%', top: `${3 + i * 32}cqh`, height: '30.6cqh', borderRadius: '4.6cqh', cornerShape: 'round', background: '#1b120c' } as CSSProperties}>
              {known && <Print key={frame.one.src} one={frame.one} at={frame.at} style={{ filter: `${i === 3 ? 'brightness(0.52) ' : 'brightness(0.94) '}contrast(1.12) saturate(0.92) sepia(0.24)` }} />}
              <span className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 75% 78% at 52% 48%, transparent 45%, rgb(12 8 6 / 0.6))' }} />
              {i === 2 && <span className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 13% 62% at 0% 50%, rgb(255 232 208 / 0.78), rgb(255 214 180 / 0.3) 52%, transparent)' }} />}
            </span>
          ))}
          <span aria-hidden className="absolute inset-0" style={{ backgroundImage: TOOTH, backgroundSize: '130px', opacity: 0.6 }} />
          {/* The one hole, over the grain: the backlight shows through it, as through a real sprocket hole (the 18 Dec
              board: drawn black it read as an empty frame), brightest at its middle. */}
          <span data-film-hole className="absolute block" style={{ right: '81.2%', width: 'min(16.4cqw, 13.6cqh)', top: '72.8cqh', height: '19cqh', borderRadius: '2.2cqh', cornerShape: 'round', background: 'radial-gradient(ellipse 70% 60% at 50% 50%, #fff6e8, #f3dcbd 60%, #e2c29a)', boxShadow: '0 0 1.5px 1px rgb(255 240 226 / 0.62), 0 0 10px 3px rgb(255 224 198 / 0.4)' } as CSSProperties} />
        </div>
        {/* The title, in the picture and not over the page: the third frame down, on its left. */}
        <p className="absolute m-0 whitespace-nowrap" style={{ left: '20.5%', top: '79cqh', color: '#d8c545', fontFamily: "'Helvetica Neue', Arial, sans-serif", fontWeight: 700, fontSize: '5.6cqw', lineHeight: 1, letterSpacing: '0.18em', textShadow: '-0.8px 0 rgb(255 70 40 / 0.5), 0.9px 0 rgb(60 150 255 / 0.4), 0 1px 8px rgb(0 0 0 / 0.5)' }}>Your {dayjs(from).format('YYYY')}</p>
      </motion.div>
      <p data-film-credit className="absolute bottom-[2.6cqh] m-0 overflow-hidden text-ellipsis whitespace-nowrap uppercase" style={{ right: 'calc(83% + 0.45em)', maxHeight: '35cqh', writingMode: 'vertical-rl', transform: 'rotate(180deg)', color: 'rgb(246 240 228 / 0.86)', fontFamily: "'Helvetica Neue', Arial, sans-serif", fontWeight: 500, fontSize: 'max(0.7em, var(--wp-floor, 0px))', letterSpacing: '0.03em' }}>{kept.length > 16 ? clip(kept, 26) : `Kept in ${kept}`} | {dayjs(from).format('D MMM')} to {dayjs(to).format('D MMM')}</p>
    </div>
  )
}

/** How much of the page's stage the cover takes beside the contents: the left column's share of the two, as wrap-story.tsx lays them. */
export const COVER_SHARE: Record<Period, number> = { week: 1.5, month: 1.5, year: 1.5 }

/**
 * The cover: the issue as its printed thing, on a sheet of its own colour laid over the notebook page from the margin's
 * rule, running off its head and foot. On a narrow page the sheet is a band across the top with the contents under it.
 * Placed on the page's stage itself, whose insets its own undo (5.5% above, 5% below, 3.5% from the rule).
 */
export function Cover({ period, from, to, running, kept, pictures, caption, at }: { period: Period; from: string; /** The last day it counts: today while it still runs. */ to: string; running: boolean; kept: string; pictures: Shown[]; /** The picture's name and day, under the week's stamp. */ caption?: { name: string; said: string }; at?: number }): React.JSX.Element {
  const dark = useSurface() === 'dark'
  const share = COVER_SHARE[period] / (COVER_SHARE[period] + 1)
  return (
    <div data-print-cover={period} className="relative -mr-[4.8%] -ml-[4.2%] h-[27em] @xl:absolute @xl:top-[-6.2%] @xl:bottom-[-5.6%] @xl:left-[-4.2%] @xl:m-0 @xl:h-auto @xl:w-(--cover)" style={{ '--cover': `calc((100% - 2.2em) * ${share.toFixed(4)} + 4.2% + 0.7em)` } as CSSProperties}>
      {/* The sheet's own edge on the page it lies on: its thickness, and the shadow it throws to the right. */}
      <span aria-hidden className="absolute inset-0" style={{ boxShadow: '1px 0 0 rgb(0 0 0 / 0.35), 3px 1px 4px rgb(30 20 10 / 0.3), 8px 3px 18px rgb(30 20 10 / 0.2)' }} />
      <div className="absolute inset-0 flex flex-col items-center justify-center overflow-hidden [container-type:size]" style={{ background: period === 'week' ? (dark ? '#24505c' : '#3a7687') : '#0e0c0b' }}>
        {period !== 'year' && <span aria-hidden className="pointer-events-none absolute inset-0" style={{ backgroundImage: `${TOOTH}, ${GLINT}`, backgroundSize: '170px, 210px', opacity: period === 'week' ? 0.5 : 0.22 }} />}
        {period !== 'year' && <span aria-hidden className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(ellipse 80% 60% at 25% 22%, rgb(255 246 226 / 0.13), transparent 70%)' }} />}
        {period === 'year' ? <YearFilm from={from} to={to} kept={kept} pictures={pictures} at={at} />
          : period === 'week' ? <SetDown at={at} className="relative w-[min(80cqw,78cqh)]"><div data-wrap-object="#3a7687" className="rotate-[-0.8deg]"><IssueStamp period="week" from={from} picture={pictures[0]} kept={kept} /></div></SetDown>
            : <div data-wrap-object="#17130f" className="relative w-[min(88cqw,79cqh)]"><ArchTickets from={from} to={to} running={running} kept={kept} pictures={pictures} at={at} /></div>}
        {caption && period !== 'year' && (
          <p data-print-caption className="relative m-0 mt-[1.3em] max-w-[84%] text-center text-pretty" style={{ color: '#fbf6ea', fontFamily: TYPE.serif, fontSize: '0.86em', lineHeight: 1.35 }}><i>{caption.name}</i>, {caption.said}</p>
        )}
      </div>
    </div>
  )
}

/** A print's outline, cut by a deckle: small scallops, each a little longer, deeper or shallower than the last, a corner worn soft. */
export const deckled = (w: number, h: number, next: () => number): string => {
  const corners: Point[] = [[0, 0], [w, 0], [w, h], [0, h]]
  let d = ''
  corners.forEach((a, side) => {
    const b = corners[(side + 1) % 4]
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    const [tx, ty] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long]
    // `on` along the edge, `into` the paper.
    const spot = (on: number, into: number): string => `${(a[0] + tx * on - ty * into).toFixed(2)} ${(a[1] + ty * on + tx * into).toFixed(2)}`
    let on = 1 + next() * 0.5
    d += `${d ? 'Q' : 'M'}${d ? `${spot(0.15, 0.15)} ` : ''}${spot(on, 0.35 + next() * 0.3)}`
    while (on < long - 4.6) {
      const step = 0.95 + next() * next() * 3.4
      d += `Q${spot(on + step * (0.35 + next() * 0.3), -0.1 - next() * 0.55)} ${spot(on + step, 0.1 + next() * 0.65)}`
      on += step
    }
    d += `Q${spot((on + long - 1.2) / 2, -0.4)} ${spot(long - 1.2, 0.4)}`
  })
  return `${d}Z`
}

/** The white round a print's picture; 100 units is the pile's width. */
const RIM = 2.1
/**
 * A print's size, from its picture's own shape, so nothing is cropped off it: every picture about as much paper as the
 * next, none past the pile's room, and one very long or very narrow on a sheet wide enough to hold.
 */
const formatFor = (src: string): { w: number; h: number; inner: { w: number; h: number } } => {
  const shape = shapes.get(src) ?? 1
  const full = Math.sqrt(4600 * shape)
  const w = Math.min(full, 82, 82 * shape)
  const inner = { w, h: w / shape }
  return { w: Math.max(26, inner.w + RIM * 2), h: Math.max(26, inner.h + RIM * 2), inner }
}

/** The white left under a picture for what is written there. */
const FOOT = 5.4
/** One old photograph: deckled cream paper gone tan at its edges, the picture printed on it in warm, faded ink. */
function Photograph({ one, seed, lifted, foot, vivid = false }: { one: Shown; seed: string; lifted: boolean; /** Written on the white under the picture. */ foot?: ReactNode; /** In its own colours, the fade gone. */ vivid?: boolean }): React.JSX.Element {
  const id = useId().replace(/[^a-z0-9]/gi, '')
  const { w, h: bare, inner } = formatFor(one.src)
  const h = bare + (foot ? FOOT : 0)
  const top = (bare - inner.h) / 2
  const [d] = useState(() => deckled(w, h, seeded(seed)))
  return (
    <span className="relative block" style={{ width: `${w}cqw`, height: `${h}cqw` }}>
      <svg aria-hidden viewBox={`0 0 ${w} ${h}`} className="absolute inset-0 size-full overflow-visible">
        <defs>
          <filter id={`${id}n`} x="-10%" y="-10%" width="120%" height="125%"><feGaussianBlur stdDeviation="0.45" /></filter>
          <filter id={`${id}f`} x="-20%" y="-20%" width="145%" height="150%"><feGaussianBlur stdDeviation="2.2" /></filter>
          <radialGradient id={`${id}a`} cx="46%" cy="44%" r="74%"><stop offset="66%" stopColor="#f1e6d8" /><stop offset="90%" stopColor="#e9d8c3" /><stop offset="100%" stopColor="#d8bd9e" /></radialGradient>
        </defs>
        <path d={d} fill="rgb(30 18 8 / 0.66)" filter={`url(#${id}f)`} className="transition-transform duration-200" style={{ transform: lifted ? 'translate(4.2px, 6px)' : 'translate(1.3px, 2px)' }} />
        <path d={d} transform="translate(0.5 0.65)" fill="rgb(38 24 12 / 0.6)" filter={`url(#${id}n)`} />
        <path d={d} transform="translate(0.24 0.34)" fill="#8f6f4a" />
        <path d={d} transform="translate(-0.14 -0.2)" fill="#fff6e4" />
        <path d={d} fill={`url(#${id}a)`} />
      </svg>
      <span className="absolute inset-0" style={cutTo(d, w, h)}>
        <span className="absolute inset-0" style={{ backgroundImage: `${STAIN}, ${TOOTH}`, backgroundSize: '420px, 170px', opacity: 0.5 }} />
      </span>
      <span className="absolute overflow-hidden" style={{ left: `${(w - inner.w) / 2}cqw`, top: `${top}cqw`, width: `${inner.w}cqw`, height: `${inner.h}cqw`, background: '#b79f80' }}>
        <img data-series-print src={one.src} alt={one.title} draggable={false} decoding="async" className="block size-full transition-[filter] duration-300" style={{ filter: vivid ? 'sepia(0) hue-rotate(0deg) saturate(1) contrast(1) brightness(1)' : 'sepia(0.92) hue-rotate(-9deg) saturate(0.66) contrast(1.04) brightness(1.04)' }} />
        {/* Faded as prints fade: the darks gone warm and thin, the paper's surface over the whole. */}
        <span className="absolute inset-0 transition-opacity duration-300" style={{ background: 'linear-gradient(135deg, rgb(255 236 204 / 0.2), rgb(120 70 30 / 0.12))', opacity: vivid ? 0 : 1 }} />
        <span className="absolute inset-0" style={{ backgroundImage: TOOTH, backgroundSize: '150px', opacity: 0.35 }} />
      </span>
      {foot && <span className="absolute inset-x-[4cqw] bottom-[1.1cqw] flex h-[5.6cqw] items-center justify-center truncate" style={{ color: '#3d2d1f' }}>{foot}</span>}
    </span>
  )
}

/** The bent steel clip (picture 2): one wire, dark where it turns from the light, a hard bright line along its top. */
function Paperclip({ className, style }: { className?: string; style?: CSSProperties }): React.JSX.Element {
  const id = useId().replace(/[^a-z0-9]/gi, '')
  // From its inner end, round the blunt end that stands off the pile, along the foot, round the point and back.
  const wire = 'M19 12.6L84 12.6Q88 12.6 90.6 15.2L97.4 22.6Q100 25.6 97.4 28.6L90.6 36Q88 38.6 84 38.6L14 38.6Q5.4 38.6 5.4 30.4L5.4 15.2Q5.4 6.4 14 6.4L30 6.4'
  return (
    <svg aria-hidden viewBox="0 0 106 46" className={`pointer-events-none absolute overflow-visible ${className ?? ''}`} style={style} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <filter id={`${id}s`} x="-10%" y="-30%" width="125%" height="180%"><feGaussianBlur stdDeviation="1.5" /></filter>
        <linearGradient id={`${id}m`} x1="0" y1="0" x2="1" y2="0.5"><stop offset="0" stopColor="#8e8781" /><stop offset="0.28" stopColor="#4c4540" /><stop offset="0.55" stopColor="#9b938b" /><stop offset="0.8" stopColor="#554d47" /><stop offset="1" stopColor="#857c74" /></linearGradient>
      </defs>
      <path d={wire} transform="translate(1.6 3.4)" stroke="rgb(30 18 8 / 0.62)" strokeWidth="3.6" filter={`url(#${id}s)`} />
      <path d={wire} stroke="#1f1a17" strokeWidth="3.9" />
      <path d={wire} transform="translate(-0.2 -0.3)" stroke={`url(#${id}m)`} strokeWidth="2.7" />
      <path d={wire} transform="translate(-0.45 -0.75)" stroke="#e9e3da" strokeWidth="0.75" strokeDasharray="34 5 18 9 46 7" opacity="0.92" />
    </svg>
  )
}

/** How a print lies in the pile: the top one near square to the page, each under it turned and slid its own way. */
const lie = (seed: string, place: number, depth: number): { x: string; y: string; rotate: number } => {
  const next = seeded(seed)
  const [a, b, c] = [next(), next(), next()]
  if (!depth) return { x: '0cqw', y: '0cqw', rotate: 0.6 + a * 1.2 }
  const way = place % 2 ? 1 : -1
  return { x: `${(way * (1.5 + b * 4.5)).toFixed(2)}cqw`, y: `${((c - 0.5) * 9).toFixed(2)}cqw`, rotate: way * (2.2 + a * 7) }
}
/** A print drawn out of the pile, then laid back: 240 ms each way. */
const LEAF = 0.24

/**
 * What you saw, as a pile of old photographs under a paperclip (picture 2): every print at its own slight angle with its
 * own thin shadow, the top one whole. A click, or → once the pile has the focus, draws the top print out from under the
 * clip and lays it at the bottom; ← brings the last one back; `top` (a name pressed in the list) brings that one up.
 * → at the last print, and ← at the first, are the page's own again (`data-wrap-own-keys`, wrap-story.tsx).
 */
export function PrintPile({ pictures, order, onOrder, at }: { /** Told apart by the picture itself: two of one note are two prints (told by the note, one was lost, 23 Dec). */ pictures: Shown[]; /** Which print lies where, from the top down. */ order: number[]; onOrder: (next: number[]) => void; at?: number }): React.JSX.Element {
  const ready = useShapes(pictures.map((one) => one.src))
  // The print in the hand: it has slid clear of the pile and has not been laid down yet, with the pile as it will be then.
  const [hand, setHand] = useState<number | null>(null)
  const was = useRef(order)
  const [shown, setShown] = useState(order)
  useEffect(() => {
    if (was.current === order) return
    // The one that moved: the old top when it went under, else the one that came up.
    const moved = order[0] === was.current[0] ? null : order.at(-1) === was.current[0] && order.length > 1 ? was.current[0] : order[0]
    was.current = order
    if (still() || moved === null) return setShown(order)
    paperSound('tap')
    setHand(moved)
    const down = setTimeout(() => (setShown(order), setHand(null)), LEAF * 1000)
    return () => clearTimeout(down)
  }, [order])
  const many = pictures.length > 1
  const under = (): void => onOrder([...order.slice(1), order[0]])
  const back = (): void => onOrder([order.at(-1)!, ...order.slice(0, -1)])
  const first = order[0] === 0
  const last = order[0] === pictures.length - 1
  const top = pictures[order[0]]
  const calm = at === undefined || still()
  return (
    <motion.button type="button" data-own-focus="" data-print-pile={pictures.length} data-print-top={top.src} data-wrap-own-keys={many ? `${last ? '' : 'ArrowRight '}${first ? '' : 'ArrowLeft'}` : undefined}
      aria-label={`${top.title}, ${many ? `the top of ${pictures.length} photographs. Press to lift it off` : 'a photograph'}`}
      onClick={() => many && under()}
      onKeyDown={(event) => {
        if (!many || event.metaKey || event.ctrlKey || event.altKey) return
        if (event.key === 'ArrowRight' && !last) { event.preventDefault(); event.stopPropagation(); under() }
        if (event.key === 'ArrowLeft' && !first) { event.preventDefault(); event.stopPropagation(); back() }
      }}
      className={`group relative mx-auto block aspect-[100/92] w-full outline-none [container-type:inline-size] ${many ? 'cursor-pointer' : 'cursor-default'}`}
      initial={calm ? false : { opacity: 0, y: -8 }} animate={{ opacity: ready ? 1 : 0, y: 0 }} transition={{ duration: 0.3, ease: EASE, delay: at ?? 0 }}>
      {ready && pictures.map((one, place) => {
        const depth = shown.indexOf(place)
        // Under the ninth a print cannot be seen: forty are drawn as nine.
        if (depth > 8 && hand !== place) return null
        const pose = lie(one.src, place, depth)
        const held = hand === place
        const { w, h } = formatFor(one.src)
        return (
          <motion.span key={one.src} aria-hidden={depth > 0 || held} className="absolute block" style={{ left: `${50 - w / 2}%`, top: `calc(50% - ${h / 2}cqw)`, zIndex: pictures.length - depth }}
            initial={false} animate={held ? { x: '62cqw', y: '-6cqw', rotate: 9, scale: 1.03 } : { ...pose, scale: 1 }} transition={still() ? { duration: 0 } : { duration: LEAF, ease: held ? [0.4, 0, 0.4, 1] : [0.4, 0, 0.2, 1] }}>
            <span className={`block transition-transform duration-200 ${depth === 0 && many ? 'group-hover:-translate-y-[0.6cqw] group-focus-visible:-translate-y-[1cqw]' : ''}`}><Photograph one={one} seed={one.src} lifted={held} /></span>
          </motion.span>
        )
      })}
      {/* Half on the pile and half off it, over every print, whatever is drawn out from under it. */}
      {ready && <Paperclip className="w-[25cqw]" style={{ left: '4%', top: '62%', rotate: '17deg', zIndex: pictures.length + 1 }} />}
    </motion.button>
  )
}

/** Which of a page's lines, or its prints, is pointed at: each lights the other. */
const Pointed = createContext<{ lit: string | null; point: (id: string | null) => void; /** The lines with a print of their own: only these answer to the pointer. */ has: (id: string) => boolean }>({ lit: null, point: () => undefined, has: () => false })
/** One of a page's lines, with a print of its own in the pile beside it. */
export function PileLine({ id, children, as: As = 'div', ...rest }: { id: string; children: ReactNode; as?: 'div' | 'li'; [data: `data-${string}`]: string | undefined }): React.JSX.Element {
  const { lit, point, has } = useContext(Pointed)
  return <As {...rest} data-dp-lit={lit === id ? '' : undefined} data-dp-print={has(id) ? '' : undefined} className="dp-line" onPointerEnter={() => has(id) && point(id)} onPointerLeave={() => point(null)}>{children}</As>
}
/** A dot, or any small mark, that answers for a print in the same way. */
export const usePrint = (id: string): { lit: boolean; onPointerEnter: () => void; onPointerLeave: () => void } => {
  const { lit, point } = useContext(Pointed)
  return { lit: lit === id, onPointerEnter: () => point(id), onPointerLeave: () => point(null) }
}
export type TallPrint = Shown & { id: string; /** Written in the hand on one of yours. */ said?: string; /** Not yours: its painter in small print, never in the hand. */ credit?: string }

/**
 * A page's lines and, beside them, a tall pile of old photographs under one clip, a print for each line (the owner, 16
 * Dec, of a single painting beside the words: "maybe rather use this [the pile] but a vertical interpretation"). It
 * hangs from under the date down to the page's foot, the last print whole. A line pointed at brings its print out, straight and in its
 * own colours; a print pointed at lights its line.
 */
export function Piled({ prints, children, at }: { prints: TallPrint[]; children: ReactNode; at?: number }): React.JSX.Element {
  const [lit, point] = useState<string | null>(null)
  const ready = useShapes(prints.map((one) => one.src))
  const calm = at === undefined || still()
  const step = prints.length > 1 ? Math.min(34, 82 / prints.length) : 0
  const top = prints.length > 1 ? '6%' : '16%'
  return (
    <Pointed.Provider value={{ lit, point, has: (id) => prints.some((one) => one.id === id) }}>
      <div className="dp-piled">
        <div className="flex min-h-0 min-w-0 flex-col">{children}</div>
        <div data-tall-pile={prints.length} className="dp-tall relative min-h-0 [container-type:inline-size]">
          {ready && prints.map((one, i) => {
            const { w, h } = formatFor(one.src)
            const next = seeded(one.id)
            const way = i % 2 ? 1 : -1
            const turn = way * (1.6 + next() * 2.6)
            const left = (100 - w) / 2 + way * Math.min(7, (100 - w) / 3) * (0.5 + next() * 0.5)
            const up = lit === one.id
            return (
              <motion.span key={one.id} aria-hidden data-tall-print={one.id} data-lit={up ? '' : undefined} className="absolute block" style={{ left: `${left}%`, top: prints.length > 1 ? `calc(6% + min(${i * step}%, ${i * 46}cqw, (94% - ${h + 9}cqw) * ${i / (prints.length - 1)}))` : top, zIndex: up ? 20 : prints.length - i }}
                onPointerEnter={() => point(one.id)} onPointerLeave={() => point(null)}
                initial={calm ? false : { opacity: 0, y: -46, rotate: turn * 2.4 }} animate={{ opacity: 1, y: 0, x: up ? '-3cqw' : '0cqw', rotate: up ? turn * 0.2 : turn, scale: up ? 1.05 : 1 }}
                transition={still() ? { duration: 0 } : { duration: 0.34, ease: [0.22, 1, 0.36, 1], ...(lit === null && !calm ? { opacity: { duration: 0.2, delay: at! + (prints.length - 1 - i) * 0.13 }, y: { duration: 0.5, ease: [0.22, 1, 0.36, 1], delay: at! + (prints.length - 1 - i) * 0.13 } } : {}) }}>
                <Photograph one={one} seed={one.id} lifted={up} vivid={up}
                  foot={one.said ? <span style={{ fontFamily: TYPE.hand, fontSize: '5.6cqw' }}>{one.said}</span> : one.credit ? <span className="truncate italic" style={{ fontFamily: TYPE.serif, fontSize: '2.9cqw' }}>{one.credit}</span> : undefined} />
              </motion.span>
            )
          })}
          {/* On the first print's picture, never on the words under it: the clip is some 14cqw tall as it lies. */}
          {ready && prints[0] && <motion.span aria-hidden data-tall-clip className="pointer-events-none absolute block w-[27cqw]" style={{ left: '-3%', top: `min(${prints.length > 1 ? `8% + min(${step}%, 46cqw)` : '30%'}, ${top} + ${formatFor(prints[0].src).h - 16}cqw)`, zIndex: 21 }}
            initial={calm ? false : { opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3, ease: EASE, delay: calm ? 0 : at! + prints.length * 0.13 + 0.25 }}><Paperclip className="inset-0 w-full" style={{ rotate: '13deg' }} /></motion.span>}
        </div>
      </div>
    </Pointed.Provider>
  )
}
