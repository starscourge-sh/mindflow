import { useId, type CSSProperties } from 'react'
import { useFramed } from '@/lib/picture-focus'
import { usePrinted, type Rgb } from '@/lib/worn'
import { issueOf } from '@/lib/share-card'
import { clip } from '../../../../main/clip'
import { dayjs } from '../../../../main/dates'
import type { FutureStamp } from '../../../../main/future-notes'
import { paintingCredit } from './scenery'
import { bitten, cutTo, sheet } from './stamp-edge'

/**
 * What a digest's printed things share (its ticket, its postcard and the stamp on it): the paper's grain, the painting a
 * span is printed with, and the span's stamp, drawn after the pictures the owner sent on 16 Dec (Studio/research/
 * digest-refs-29nov, 16dec-1 to 16dec-7). One light for all of it, from the upper left.
 */

type Period = 'week' | 'month' | 'year'
type Shown = { src: string; title: string }
/** Which issue a stamp is of, kept with a postcard so the one that lands wears the stamp it was sent with. */
export type Issue = FutureStamp

const HEAVY = "'Archivo Black', 'Helvetica Neue', sans-serif"
const FINE = "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Helvetica Neue', sans-serif"
export const TYPED = "'Courier Prime', Courier, 'Courier New', monospace"

/** Paper's unevenness as a tile to lay over it: `grain` how fine (across and down), `ink` its colour, `least` how much of it shows none. */
const texture = (grain: string, ink: [number, number, number], much: number, least: number, size = 240): string =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}'><filter id='n' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='${grain}' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 ${ink[0]} 0 0 0 0 ${ink[1]} 0 0 0 0 ${ink[2]} ${much} 0 0 0 ${-least}'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>`)}")`
/** The tooth of uncoated paper, the mottle of its pulp, the stain of age, and the light its raised grain catches. */
export const TOOTH = texture('0.85', [0.24, 0.17, 0.1], 1.5, 0.58)
export const FIBRE = texture('0.2 0.32', [0.32, 0.24, 0.14], 1.4, 0.62, 320)
export const STAIN = texture('0.011 0.016', [0.42, 0.28, 0.12], 2, 0.86, 600)
const GLINT = texture('0.7', [1, 1, 1], 1.5, 0.66)

const STAMP = bitten(sheet(100, 100), 100 / 22)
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

/** A picture filling a window of another shape, cut by the one rule (lib/picture-focus.ts). Unseen until that cut is known, so it never moves after. */
function Print({ one, at, style }: { one: Shown; /** Which part across it, of a picture shown more than once. */ at?: string; style?: CSSProperties }): React.JSX.Element {
  const framed = useFramed(one.src)
  return <img src={one.src} alt={one.title} draggable={false} decoding="async" data-focus-x={at} className="block size-full object-cover transition-opacity duration-300" style={{ opacity: framed ? 1 : 0, ...style }} />
}

/**
 * The public-domain paintings the app ships (assets/scenery, credited in scenery.tsx). The moonlit ones are left out:
 * printed small they read as a black square.
 */
const PAINTED = Object.entries(import.meta.glob('../../assets/scenery/*.webp', { eager: true, import: 'default' }) as Record<string, string>)
  .map(([path, src]) => ({ src, name: path.replace(/^.*\//, '').replace(/\.webp$/, '') }))
  .filter((one) => !/moon|night|twilight|dnieper/.test(one.name))
const hashOf = (text: string): number => [...text].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0
/** The painting a span is printed with: the same one on its ticket, its postcard and its stamp, whenever it is opened. */
export const paintingFor = (period: Period, from: string): { src: string; name: string; title: string; credit: string | null } => {
  const one = PAINTED[hashOf(`issue:${period}:${from}`) % PAINTED.length]
  const credit = paintingCredit(one.name)
  return { ...one, title: credit ?? one.name, credit }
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
  const art = picture ?? paintingFor('year', from)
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
  const art = picture ?? paintingFor(period, from)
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
        <text x="5.2" y="87.6" textLength="89.6" lengthAdjust={fine.length < 24 ? 'spacing' : 'spacingAndGlyphs'} style={{ fontFamily: FINE, fontSize: Math.min(4, 89.6 / (fine.length * 0.64)), fontWeight: 400 }}>{fine}</text>
        <text x="5" y="94" textLength="19.5" lengthAdjust="spacingAndGlyphs" style={{ fontFamily: HEAVY, fontSize: 5.9 }}>{dayjs(from).format('YYYY')}</text>
        <text x="27.6" y="93.8" textLength="42" lengthAdjust="spacing" style={{ fontFamily: FINE, fontSize: 4, fontWeight: 400 }}>{`DIGEST NO. ${issue}`}</text>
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
