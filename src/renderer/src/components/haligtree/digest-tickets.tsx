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
 * What a digest ends on: one whole ticket (the owner, 17 Dec: "i want one full ticket"), and a different one for each
 * span, as the owner asked when they sent a ticket for each (the 18 Dec board: "the download artifact for each digest
 * looks exactly the same yet when i pitched it i said i wanted a different one per cadence"):
 * - a week is a museum's excursion strip (the Louvre tickets): the week's painting as a band across the top, its
 *   number large, the figures in columns, a barcode along the end;
 * - a month is a gallery's tall ticket (the Magritte pair): olive card, the painting with rounded corners, the span as
 *   a rule from its first day to its last, the month's name in a book face, a dotted tear above the stub;
 * - a year is the tall cut-corner ticket (LUCK): the painting alone in a ruled frame with its name under it, a
 *   perforated tear, the year in heavy poster type and its number of days written as the serial. Dark in the dark look.
 * Each is printed card: fibre, a stain, the picture rubbed along its creases. It comes down with its picture alone,
 * then its figures print in.
 */
export type TicketFigure = { label: string; value: ReactNode; kind: 'Wrote' | 'Kept' | 'Did'; /** What its drawing shows: the hour a clock stands at, how many. */ n?: number }
type TicketProps = { period: 'week' | 'month' | 'year'; from: string; days: number; book: string; figures: TicketFigure[]; art: { src: string; title: string }; at?: number }
/** Each span's cut: what the probe and the stylesheet key on. */
const CUT = { week: 'strip', month: 'gallery', year: 'chamfer' } as const

const url = (svg: string): string => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`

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

/** A printed barcode, the same for the same words: upright bars, or bars lying down for a tall stub. */
function Bars({ of, lying = false }: { of: string; lying?: boolean }): React.JSX.Element {
  const bars = barsOf(of, 46).reduce<{ x: number; wide: number }[]>((all, wide, i) => [...all, { x: all.length ? all[all.length - 1].x + all[all.length - 1].wide + 1 + ((i - 1) % 3) : 0, wide }], [])
  const at = bars[bars.length - 1].x + bars[bars.length - 1].wide + 1
  return (
    <svg aria-hidden viewBox={lying ? `0 0 10 ${at}` : `0 0 ${at} 10`} preserveAspectRatio="none" className="tk-bars">
      {bars.map(({ x, wide }) => <rect key={x} {...(lying ? { x: 0, y: x, width: 10, height: wide } : { x, y: 0, width: wide, height: 10 })} fill="currentColor" />)}
    </svg>
  )
}

export function Tickets({ period, from, days, book, figures, art, at }: TicketProps): React.JSX.Element {
  const dark = useSurface() === 'dark' || undefined
  const focus = useFaceFocus(art.src, 0.94)
  const [first, last] = [dayjs(from), dayjs(from).add(days - 1, 'day')]
  const whole = days >= (period === 'week' ? 7 : first.endOf(period).diff(first, 'day') + 1)
  const issue = issueOf(period, from)
  const still_ = at === undefined || still()
  /** Printed in after the picture has landed, one after another. */
  const printed = (i: number): object => ({ initial: still_ ? false : { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.5, ease: EASE, delay: (at ?? 0) + 0.85 + i * 0.13 } })
  const code = `${from.replace(/-/g, '')}${String(days).padStart(3, '0')}`
  // The first of what you wrote, kept and did lead; the rest are lines.
  const lead = (['Wrote', 'Kept', 'Did'] as const).flatMap((kind) => figures.find((one) => one.kind === kind) ?? [])
  const cells = lead.length === 3 ? lead : figures.slice(0, 3)
  const rest = figures.filter((one) => !cells.includes(one)).slice(0, 6)
  const lines = (list: TicketFigure[], from = 0): ReactNode => list.length > 0 && (
    <dl className="tk-lines">{list.map((one, i) => <motion.div key={one.label} data-ticket-figure={one.label} {...printed(from + i)}><dt>{one.label}</dt><i /><dd>{one.value}</dd></motion.div>)}</dl>
  )
  const picture = (): ReactNode => (
    <figure className="tk-picture">
      <div data-ticket-picture className="tk-print">
        <img src={art.src} alt={art.title} draggable={false} style={{ objectPosition: focus }} />
        <span aria-hidden className="tk-worn" style={{ backgroundImage: worn(from) }} />
      </div>
    </figure>
  )
  const span = first.month() === last.month() ? `${first.format('D')} to ${last.format('D MMMM')}` : `${first.format('D MMM')} to ${last.format('D MMM')}`
  const face = (() => {
    if (period === 'week') return <>
      {picture()}
      <div className="tk-row">
        <div className="tk-blurb">
          <p>{whole ? 'Good for one week.' : `${plural(days, 'day')} of it so far.`}</p>
          <small>{book} · {span}</small>
          {lines(rest, 3)}
        </div>
        <p className="tk-date"><b>{issue}</b><span>Week<br />{first.format('YYYY')}</span></p>
        <div className="tk-said">
          <p className="tk-name">The week’s digest</p>
          <p className="tk-sub">Digest No. {issue} · {span}</p>
          <dl className="tk-cells" style={{ '--n': cells.length } as CSSProperties}>
            {cells.map((one, i) => <motion.div key={one.label} data-ticket-figure={one.label} data-ticket-cell {...printed(i)}><dt>{one.label}</dt><dd>{one.value}</dd></motion.div>)}
          </dl>
        </div>
        <div className="tk-code"><Bars of={code} /><span aria-hidden className="tabular-nums">{code} · {book}</span></div>
      </div>
    </>
    if (period === 'month') return <>
      <div className="tk-punched">{picture()}<b aria-hidden /><b aria-hidden /></div>
      <p className="tk-span"><span>{first.format('D')}</span><i /><span>{last.format('D')}<small>{first.format('YYYY')}</small></span></p>
      <p className="tk-name">{first.format('MMMM')}</p>
      <i aria-hidden className="tk-tear" />
      <p className="tk-no"><b aria-hidden />Digest No. {issue}<span>{whole ? 'Good for one month' : `${plural(days, 'day')} so far`}</span></p>
      <div className="tk-foot">
        <p className="tk-told">{figures.slice(0, 6).map((one, i) => <motion.span key={one.label} data-ticket-figure={one.label} {...printed(i)}>{i > 0 && ', '}<b>{one.value}</b> {one.label.toLowerCase()}</motion.span>)}.</p>
        <div className="tk-code"><Bars of={code} /></div>
      </div>
    </>
    const wrote = figures.find((one) => one.label === 'Days you wrote on')?.n
    return <>
      {picture()}
      <i aria-hidden className="tk-tear" />
      <p className="tk-motto">{art.title}</p>
      <p className="tk-name">{first.format('YYYY')}</p>
      <div className="tk-foot">
        <p className="tk-meta">{figures.slice(0, 3).map((one, i) => <motion.span key={one.label} data-ticket-figure={one.label} {...printed(i)}>{one.value} {one.label}</motion.span>)}</p>
        <div className="tk-code"><Bars of={code} /></div>
        <p className="tk-serial">N-{wrote ?? days}</p>
      </div>
    </>
  })()
  return (
    <div data-wrap-tickets={period} className="tk-room">
      <motion.div className="tk" data-cut={CUT[period]} data-dark={dark}
        initial={still_ ? false : { opacity: 0, y: 90, rotate: 4 }} animate={{ opacity: 1, y: 0, rotate: -0.7 }} transition={{ duration: 0.8, ease: EASE, delay: at ?? 0, opacity: { duration: 0.25, delay: at ?? 0 } }}>
        <div className="tk-paper">
          <span aria-hidden className="tk-stock" style={{ backgroundImage: `${STAIN}, ${FIBRE}, ${TOOTH}` }} />
          <div className="tk-in">{face}</div>
        </div>
      </motion.div>
    </div>
  )
}

/**
 * The ticket as a row's mark (Home's tiles of digests opened lately): its own cut, stock and number, small, so a week's,
 * a month's and a year's read apart at a glance (the 18 Dec board, "Home keeps the ticket"). No picture: a tile has no
 * room to show one truly.
 */
export function TicketChip({ period, from }: { period: 'week' | 'month' | 'year'; from: string }): React.JSX.Element {
  const issue = period === 'year' ? dayjs(from).format('YY') : issueOf(period, from)
  return (
    <span aria-hidden data-ticket-chip={CUT[period]} className="tk-chip">
      <b>{issue}</b>
      {period === 'week' ? <span className="tk-chip-bars"><Bars of={from} /></span> : <i />}
    </span>
  )
}
