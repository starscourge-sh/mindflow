import { type CSSProperties, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { barsOf, issueOf } from '@/lib/share-card'
import { useSurface } from '@/lib/use-alive'
import { useFaceFocus } from '@/lib/face-focus'
import { EASE, still } from '@/lib/motion'
import { dayjs, plural } from '../../../../main/dates'
import { FIBRE, seeded, STAIN, TOOTH } from './digest-prints'
import './digest-tickets.css'

/**
 * What a digest ends on: one whole ticket (the owner, 17 Dec, of a week's three: "i want one full ticket ... line items
 * if you need"), cut and printed as the Argus tickets they sent are: scooped corners, a double rule that follows the
 * cut, a framed picture with the book's name over it, a punched tear line, a stub. It comes down with its picture alone;
 * then its figures print in round it, the three that lead in a cell each with the thing they count drawn beside them
 * (the last page of the owner's film of 15 Dec), the rest on dotted lines.
 */
export type TicketFigure = { label: string; value: ReactNode; kind: 'Wrote' | 'Kept' | 'Did'; /** What its drawing shows: the hour a clock stands at, how many. */ n?: number }
type TicketProps = { period: 'week' | 'month' | 'year'; from: string; days: number; book: string; figures: TicketFigure[]; art: { src: string; title: string }; at?: number }

/** The ticket's two cuts, in its own units: wide, and tall for a narrow page. `tear`: how far along its length the stub begins. */
const CUT = { wide: { w: 1000, h: 452, tear: 838 }, tall: { w: 600, h: 1000, tear: 872 } } as const
type Cut = (typeof CUT)[keyof typeof CUT]
/** Its outline, `inset` from the edge: a scoop out of each corner and a notch at either end of the tear, each keeping one centre, so a rule printed inside follows the paper exactly. */
const outline = ({ w, h, tear }: Cut, inset = 0): string => {
  const tall = h > w
  const [long, short] = tall ? [h, w] : [w, h]
  const [R, N] = [25 + inset, 15 + inset]
  const [a, b] = [Math.sqrt(R * R - inset * inset), Math.sqrt(N * N - inset * inset)]
  const p = (x: number, y: number): string => (tall ? `${y.toFixed(1)} ${x.toFixed(1)}` : `${x.toFixed(1)} ${y.toFixed(1)}`)
  const arc = (r: number, x: number, y: number): string => `A${r} ${r} 0 0 ${tall ? 1 : 0} ${p(x, y)}`
  const [l, t, r, f] = [inset, inset, long - inset, short - inset]
  return `M${p(a, t)}L${p(tear - b, t)}${arc(N, tear + b, t)}L${p(long - a, t)}${arc(R, r, a)}L${p(r, short - a)}${arc(R, long - a, f)}L${p(tear + b, f)}${arc(N, tear - b, f)}L${p(a, f)}${arc(R, l, short - a)}L${p(l, a)}${arc(R, a, t)}Z`
}
const round = (x: number, y: number, r: number): string => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`
/** Punched through: the holes down the tear, and the one the ticket was strung by. */
const punched = ({ w, h, tear }: Cut): string => {
  const tall = h > w
  const short = tall ? w : h
  const n = Math.round((short - 64) / 11)
  return Array.from({ length: n + 1 }, (_, i) => 32 + (i * (short - 64)) / n).map((at) => (tall ? round(at, tear, 2.1) : round(tear, at, 2.1))).join('') + (tall ? round(w / 2, 17, 8) : round(17, h / 2, 8))
}
const url = (svg: string): string => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
const SHAPES = Object.fromEntries(Object.entries(CUT).map(([name, cut]) => {
  const { w, h } = cut
  const hole = h > w ? [w / 2, 17] : [17, h / 2]
  return [name, {
    paper: url(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${w} ${h}' preserveAspectRatio='none'><path fill-rule='evenodd' d='${outline(cut)}${punched(cut)}'/></svg>`),
    rules: <svg key={name} aria-hidden viewBox={`0 0 ${w} ${h}`} className={`tk-rules tk-${name}`} fill="none" stroke="currentColor">
      <path d={outline(cut, 9)} strokeWidth="2.6" /><path d={outline(cut, 14.5)} strokeWidth="0.9" />
      <circle cx={hole[0]} cy={hole[1]} r="14" style={{ fill: 'var(--tk)' }} stroke="none" /><circle cx={hole[0]} cy={hole[1]} r="11" strokeWidth="1.6" />
    </svg>
  }]
})) as Record<keyof typeof CUT, { paper: string; rules: React.JSX.Element }>

/** A picture that has been carried: creases gone white, and the ink rubbed off along them, the same for the same ticket. */
const worn = (of: string): string => {
  const next = seeded(`worn:${of}`)
  const crease = (): string => {
    let [x, y] = [next() * 300, next() * 400]
    const lean = next() * Math.PI
    return `M${x.toFixed(0)} ${y.toFixed(0)}` + Array.from({ length: 5 + Math.floor(next() * 5) }, () => ((x += Math.cos(lean + next() - 0.5) * 26), (y += Math.sin(lean + next() - 0.5) * 26), `L${x.toFixed(0)} ${y.toFixed(0)}`)).join('')
  }
  return url(`<svg xmlns='http://www.w3.org/2000/svg' width='300' height='400'><filter id='r' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='.09' numOctaves='3' seed='${Math.floor(next() * 90)}'/><feColorMatrix values='0 0 0 0 1 0 0 0 0 .95 0 0 0 0 .85 5 0 0 0 -3.35'/><feComposite operator='in' in2='SourceGraphic'/></filter><g fill='none' stroke='#fff6e4' stroke-linecap='round'><g filter='url(#r)' stroke-width='9'>${[0, 1, 2, 3].map(() => `<path d='${crease()}'/>`).join('')}</g><g stroke-width='.8' opacity='.75'>${[0, 1, 2].map(() => `<path d='${crease()}'/>`).join('')}</g></g></svg>`)
}

/** A printed barcode, the same for the same words. */
function Bars({ of }: { of: string }): React.JSX.Element {
  let at = 0
  const bars = barsOf(of, 46).map((wide, i) => { const x = at; at += wide + 1 + (i % 3); return { x, wide } })
  return <>{[true, false].map((wide) => (
    <svg key={String(wide)} aria-hidden viewBox={wide ? `0 0 10 ${at}` : `0 0 ${at} 10`} preserveAspectRatio="none" className={`tk-bars ${wide ? 'tk-wide' : 'tk-tall'}`}>
      {bars.map(({ x, wide: thick }) => <rect key={x} {...(wide ? { x: 0, y: x, width: 10, height: thick } : { x, y: 0, width: thick, height: 10 })} fill="currentColor" />)}
    </svg>
  ))}</>
}

/**
 * The thing a figure counts, cut as an old printer's block is: solid ink with its lights scratched out. A clock stands
 * at the hour it names; a calendar is inked for as many days as it counts.
 */
function Block({ label, n = 0 }: { label: string; n?: number }): React.JSX.Element {
  const ink = { fill: 'currentColor' }
  const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.4, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
  const cut = { fill: 'none', stroke: 'var(--tk)', strokeWidth: 1.3, strokeLinecap: 'round' } as const
  const turn = (by: number): CSSProperties => ({ transform: `rotate(${by}deg)`, transformOrigin: '32px 32px' })
  const draw = ((): ReactNode => {
    switch (label) {
      // A steel nib, its slit, its breather hole, and the light down its side.
      case 'Words you wrote': return <g style={turn(38)}><path {...ink} d="M32 62C29 50 21 42 21 31C21 22 25 12 26 3H38C39 12 43 22 43 31C43 42 35 50 32 62Z" /><path {...cut} d="M32 59V33M25.5 8H38.5M25 12H39M39.5 25C40.5 33 37 42 34.5 48M37 24C38 32 35.5 39 34 44" /><circle cx="32" cy="30" r="3.2" style={{ fill: 'var(--tk)' }} /></g>
      case 'Busiest hour': return <><circle cx="32" cy="32" r="27" {...ink} /><circle cx="32" cy="32" r="22.5" style={{ fill: 'var(--tk)' }} />{Array.from({ length: 12 }, (_, i) => <path key={i} {...line} strokeWidth={i % 3 ? 1.4 : 3} d={`M32 ${i % 3 ? 13 : 13.5}V${i % 3 ? 15.5 : 17.5}`} style={turn(i * 30)} />)}<path {...line} strokeWidth="4" d="M32 34V21" style={turn((n % 12) * 30)} /><path {...line} d="M32 36V14.5" /><circle cx="32" cy="32" r="2.8" {...ink} /></>
      case 'Days you wrote on': case 'Longest run': return <><path {...ink} d="M7 12H57V22H7Z" /><path {...line} d="M7 12H57V56H7ZM18 6V15M46 6V15" />{Array.from({ length: 21 }, (_, i) => <rect key={i} x={11 + (i % 7) * 6.2} y={27 + Math.floor(i / 7) * 9} width="4.6" height="6" style={{ fill: 'currentColor', opacity: i < n ? 1 : 0.16 }} />)}</>
      // A cut stone, its facets scratched.
      case 'Gems kept': return <><path {...ink} d="M15 10H49L61 25L32 59L3 25Z" /><path {...cut} d="M4 25H60M15 10L21 25L32 58L43 25L49 10M21 25L32 10L43 25M11 28L28 50M15 29L27 46M7.5 22L14 13" /></>
      case 'Lines kept': return <><path {...ink} d="M6 34C6 20 13 11 26 8L27 14C20 17 17 22 17 28H27V50H6ZM36 34C36 20 43 11 56 8L57 14C50 17 47 22 47 28H57V50H36Z" /><path {...cut} d="M10 46H23M10 42H23M10 38H23M40 46H53M40 42H53M40 38H53" /></>
      case 'Cards reviewed': return <>{[-17, -5, 8].map((by, i) => <g key={by} style={turn(by)}><path d="M17 9H47V55H17Z" style={{ fill: 'var(--tk)', stroke: 'currentColor', strokeWidth: 2.4, strokeLinejoin: 'round' }} />{i === 2 && <><path {...ink} d="M21 13H43V31H21Z" /><path {...cut} d="M22 29L29 20L34 25L38 21L42 26" /><path {...line} strokeWidth="1.8" d="M22 37H42M22 42H42M22 47H35" /></>}</g>)}</>
      case 'Tasks done': return <><path {...ink} d="M9 9H55V55H9Z" /><path {...cut} strokeWidth="6.5" strokeLinejoin="round" d="M20 33L29 42L45 21" /><path {...cut} d="M13 13H51M13 51H51" /></>
      case 'Focus': return <><path {...ink} d="M12 4H52V10H12ZM12 54H52V60H12Z" /><path {...line} d="M16 10C16 24 29 26 29 32C29 38 16 40 16 54M48 10C48 24 35 26 35 32C35 38 48 40 48 54" /><path {...ink} d="M22 20H42C40 26 34 27 32 33C30 27 24 26 22 20ZM20 54C22 46 29 45 32 41C35 45 42 46 44 54Z" /></>
      case 'Pages begun': return <><path d="M11 8H45V58H11Z" style={{ fill: 'var(--tk)', stroke: 'currentColor', strokeWidth: 2.4 }} /><path {...ink} d="M17 3H53V47L42 55H17Z" /><path {...cut} d="M23 13H47M23 19H47M23 25H47M23 31H47M23 37H38M42 54V46H53" /></>
      // Caught: a butterfly pinned, as a collector keeps one.
      default: return <><path {...ink} d="M31 28C25 10 8 5 4 12C1 20 10 32 28 32C14 33 9 44 14 52C20 58 30 46 32 34C34 46 44 58 50 52C55 44 50 33 36 32C54 32 63 20 60 12C56 5 39 10 33 28Z" /><path {...cut} d="M27 27C21 18 14 13 8 13M26 29C19 25 12 22 8 22M37 27C43 18 50 13 56 13M38 29C45 25 52 22 56 22M28 37C24 43 20 47 17 48M36 37C40 43 44 47 47 48" /><path {...line} strokeWidth="1.5" d="M31 26C29 18 26 14 23 12M33 26C35 18 38 14 41 12M32 24V48" /></>
    }
  })()
  return <svg aria-hidden data-ticket-block viewBox="0 0 64 64" className="tk-block">{draw}</svg>
}

const NAMED = { week: 'Week', month: 'Month', year: 'Year' } as const

export function Tickets({ period, from, days, book, figures, art, at }: TicketProps): React.JSX.Element {
  const dark = useSurface() === 'dark' || undefined
  const focus = useFaceFocus(art.src, 0.94)
  const [first, last] = [dayjs(from), dayjs(from).add(days - 1, 'day')]
  const whole = days >= (period === 'week' ? 7 : first.endOf(period).diff(first, 'day') + 1)
  // The first of what you wrote, kept and did lead, each in a cell; the rest are lines.
  const lead = (['Wrote', 'Kept', 'Did'] as const).flatMap((kind) => figures.find((one) => one.kind === kind) ?? [])
  const cells = lead.length === 3 ? lead : figures.slice(0, 3)
  const lines = figures.filter((one) => !cells.includes(one)).slice(0, 6)
  const name = period === 'year' ? first.format('YYYY') : period === 'month' ? first.format('MMMM') : first.month() === last.month() ? `${first.format('D')} to ${last.format('D MMMM')}` : `${first.format('D MMM')} to ${last.format('D MMM')}`
  const issue = issueOf(period, from)
  const still_ = at === undefined || still()
  /** Printed in after the picture has landed, one after another. */
  const printed = (i: number): object => ({ initial: still_ ? false : { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.5, ease: EASE, delay: (at ?? 0) + 0.85 + i * 0.13 } })
  const code = `${from.replace(/-/g, '')}${String(days).padStart(3, '0')}`
  const body = <>
    <div className="tk-face">
      <span aria-hidden className="tk-stock" style={{ backgroundImage: `${STAIN}, ${FIBRE}, ${TOOTH}` }} />
      {SHAPES.wide.rules}{SHAPES.tall.rules}
    </div>
  </>
  return (
    <div data-wrap-tickets={period} className="tk-room">
      <motion.div className="tk" data-period={period} data-dark={dark} style={{ '--cut-wide': SHAPES.wide.paper, '--cut-tall': SHAPES.tall.paper } as CSSProperties}
        initial={still_ ? false : { opacity: 0, y: 90, rotate: 4 }} animate={{ opacity: 1, y: 0, rotate: -0.7 }} transition={{ duration: 0.8, ease: EASE, delay: at ?? 0, opacity: { duration: 0.25, delay: at ?? 0 } }}>
        <div className="tk-sheet tk-body">
          {body}
          <div className="tk-in">
            <figure className="tk-picture">
              <div data-ticket-picture className="tk-print">
                <img src={art.src} alt={art.title} draggable={false} style={{ objectPosition: focus }} />
                <span aria-hidden className="tk-worn" style={{ backgroundImage: worn(from) }} />
                <p className="tk-over"><span>{book}</span><span>{period === 'year' ? 'The year’s digest' : `Digest No. ${issue}`}</span></p>
              </div>
              <figcaption><span>{first.format(period === 'year' ? 'MMM' : 'ddd D')}</span><i />{<span>{last.format(period === 'year' ? 'MMM' : 'ddd D')}</span>}</figcaption>
            </figure>
            <div className="tk-said">
              {/* As wide as its place, whatever the span is called. */}
              <p className="tk-name" style={{ '--name': Math.min(70, 800 / name.length) } as CSSProperties}>{name}</p>
              <p className="tk-sub"><span>{period === 'year' ? `To ${last.format('D MMMM')}` : first.format('YYYY')}</span><i /><span>{whole ? `Good for one ${period}` : `${plural(days, 'day')} so far`}</span></p>
              <dl className="tk-cells" style={{ '--n': cells.length } as CSSProperties}>
                {cells.map((one, i) => <motion.div key={one.label} data-ticket-figure={one.label} data-ticket-cell {...printed(i)}><Block label={one.label} n={one.n} /><dd>{one.value}</dd><dt>{one.label}</dt></motion.div>)}
              </dl>
              {lines.length > 0 && <dl className="tk-lines">
                {lines.map((one, i) => <motion.div key={one.label} data-ticket-figure={one.label} {...printed(3 + i)}><dt>{one.label}</dt><i /><dd>{one.value}</dd></motion.div>)}
              </dl>}
            </div>
          </div>
        </div>
        <div className="tk-sheet tk-stub">
          {body}
          <div className="tk-in">
            <p className="tk-no"><span>{NAMED[period]}</span><b>{period === 'year' ? first.format('YY') : issue}</b></p>
            <div className="tk-code"><Bars of={from} /><span className="tabular-nums">{code}</span></div>
            <p className="tk-keep">Keep this half</p>
          </div>
        </div>
      </motion.div>
    </div>
  )
}
