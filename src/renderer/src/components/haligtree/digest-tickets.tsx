import { type CSSProperties, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { barsOf } from '@/lib/share-card'
import { useSurface } from '@/lib/use-alive'
import { EASE, still } from '@/lib/motion'
import { dayjs, num } from '../../../../main/dates'
import { TOOTH } from './digest-prints'
import { TYPE } from './wrap-look'
import './digest-tickets.css'

/**
 * What a digest ends on: a ticket, the span's figures printed on it as a ticket prints its hour and its price (the
 * owner, 16 Dec, with three sets of museum tickets). A month is one long white ticket, a painting across it over a quiet
 * row of print; a week is three laid over each other, scooped at the corners, each with its coloured band and a stub;
 * a year is one large cream ticket with the year as its name. The pictures are yours where you kept some.
 */
export type TicketFigure = { label: string; value: ReactNode; note?: string; kind: 'Wrote' | 'Kept' | 'Did' }
type Art = { src: string; title: string }
type TicketProps = { from: string; days: number; book: string; figures: TicketFigure[]; art: Art[]; at?: number }

const label: CSSProperties = { fontFamily: TYPE.label }
const display: CSSProperties = { fontFamily: TYPE.display }

/** A printed barcode, the same for the same words. */
function Bars({ of, upright = false, className, style }: { of: string; upright?: boolean; className?: string; style?: CSSProperties }): React.JSX.Element {
  const widths = barsOf(of, 46)
  let at = 0
  const bars = widths.map((wide, i) => { const x = at; at += wide + 1 + (i % 3); return { x, wide } })
  return (
    <svg aria-hidden viewBox={upright ? `0 0 10 ${at}` : `0 0 ${at} 10`} preserveAspectRatio="none" className={className} style={style}>
      {bars.map(({ x, wide }) => <rect key={x} {...(upright ? { x: 0, y: x, width: 10, height: wide } : { x, y: 0, width: wide, height: 10 })} fill="#1d1712" />)}
    </svg>
  )
}
const digits = (from: string, n: number): string => `${from.replace(/-/g, ' ')} ${String(n).padStart(3, '0')}`
const Tooth = (): React.JSX.Element => <span aria-hidden className="tk-tooth" style={{ backgroundImage: TOOTH }} />
const Print = ({ art, children }: { art: Art; children?: ReactNode }): React.JSX.Element => <div className="tk-print"><img src={art.src} alt={art.title} draggable={false} />{children}<Tooth /></div>
const Figures = ({ figures, style }: { figures: TicketFigure[]; style?: CSSProperties }): React.JSX.Element => <dl>{figures.map((one) => <div key={one.label} data-ticket-figure={one.label}><dt style={label}>{one.label}</dt><dd style={style}>{one.value}</dd></div>)}</dl>

/** Laid on the page: up from below it and round a little, each after the last. */
const laid = (at: number | undefined, i = 0, turn = 0): object => ({
  initial: at === undefined || still() ? false : { opacity: 0, y: 70, rotate: turn + 5 },
  animate: { opacity: 1, y: 0, rotate: turn },
  transition: { duration: 0.7, ease: EASE, delay: (at ?? 0) + i * 0.22, opacity: { duration: 0.25, delay: (at ?? 0) + i * 0.22 } }
})

const WEEK = [
  { paper: '#efdcb6', band: '#6d6726', on: '#f7efd9', left: '3%', turn: 4.5 },
  { paper: '#f6efe3', band: '#e17a5c', on: '#33150b', left: '44%', turn: -1.6 },
  { paper: '#efdcb6', band: '#b9cbef', on: '#1c2740', left: '2%', turn: -2.6 }
] as const

function WeekTickets({ from, figures, art, at }: TicketProps): React.JSX.Element {
  const dark = useSurface() === 'dark' || undefined
  const sets = (['Wrote', 'Kept', 'Did'] as const).map((kind) => ({ kind, all: figures.filter((one) => one.kind === kind).slice(0, 3) })).filter((one) => one.all.length)
  return (
    <div data-wrap-tickets="week" className="tk-fan">
      {sets.map(({ kind, all: [first, ...rest] }, i) => {
        const { paper, band, on, left, turn } = WEEK[i]
        return (
          <motion.div key={kind} data-wrap-ticket-of={kind} style={{ marginLeft: left, zIndex: i === 1 ? 3 : i + 1 }} {...laid(at, i, turn)}>
            <div className="tk" data-dark={dark}>
              <div className="tk-week" style={{ '--tk': paper, '--band': band, '--on-band': on } as CSSProperties}>
                <div className="tk-body">
                  <p className="tk-band" style={label}><span className="tk-side">{art[i].title}</span></p>
                  <div className="tk-said">
                    <div data-ticket-figure={first.label}>
                      <p className="tabular-nums" style={{ ...display, fontSize: '7.4cqw', lineHeight: 0.92 }}>{first.value}</p>
                      <p style={{ ...display, fontSize: '3.1cqw', lineHeight: 1.1 }}>{first.label.toLowerCase()}</p>
                    </div>
                    <Figures figures={rest} style={display} />
                  </div>
                  <Print art={art[i]}><b style={display}>{kind}</b></Print>
                  <Tooth />
                </div>
                <div className="tk-stub">
                  <span className="tk-side" style={{ ...label, fontSize: 'max(1.3cqw, 0.68em)', rotate: '180deg', maxHeight: '100%' }}>{dayjs(from).format('D MMM YYYY')}</span>
                  <Bars of={`${from}:${kind}`} upright style={{ width: '4.6cqw', height: '100%' }} />
                  <Tooth />
                </div>
              </div>
            </div>
          </motion.div>
        )
      })}
    </div>
  )
}

function MonthTicket({ from, days, book, figures, art, at }: TicketProps): React.JSX.Element {
  const day = dayjs(from)
  return (
    <motion.div data-wrap-tickets="month" className="my-auto w-full" {...laid(at)}>
      <div className="tk" data-dark={useSurface() === 'dark' || undefined}>
        <div className="tk-month">
          <Print art={art[0]} />
          <div className="tk-foot" style={label}>
            <p className="tk-name tk-small flex flex-col"><span>{art[0].title}</span><span className="mt-auto text-[#6a635a]">Good for one month. Not to be lost.</span></p>
            <div className="tk-when">
              <p className="flex items-center gap-[0.9cqw]"><span className="tabular-nums" style={{ fontSize: '4.6cqw', lineHeight: 0.95, fontWeight: 600, letterSpacing: '-0.04em' }}>{day.format('MM')}</span>
                <span className="tk-small border-l border-[rgb(38_34_30/0.4)] pl-[0.9cqw]">{day.format('MMMM')}<br />{day.format('YYYY')}</span></p>
              <p className="tk-small mt-[1.2cqw]">{num(days)} {days === 1 ? 'day' : 'days'}{days < day.daysInMonth() ? ' so far' : ''}, from the 1st.</p>
            </div>
            <div className="tk-mid min-w-0">
              <p className="truncate text-center uppercase" style={{ fontSize: '2.5cqw', lineHeight: 1.05, fontWeight: 300, letterSpacing: '-0.01em' }}>{book}</p>
              <p className="tk-small text-center">Monthly digest</p>
              <Figures figures={figures.slice(0, 6)} />
            </div>
            <div className="tk-code flex flex-col">
              <Bars of={from} className="min-h-0 w-full flex-1" />
              <p className="mt-[0.6cqw] flex justify-between tabular-nums" style={{ fontSize: 'max(0.95cqw, 0.68em)' }}>{digits(from, days).split(' ').map((one, i) => <span key={i}>{one}</span>)}</p>
            </div>
          </div>
          <Tooth />
        </div>
      </div>
    </motion.div>
  )
}

function YearTicket({ from, days, book, figures, art, at }: TicketProps): React.JSX.Element {
  return (
    <motion.div data-wrap-tickets="year" className="my-auto w-full" {...laid(at, 0, -1.2)}>
      <div className="tk" data-dark={useSurface() === 'dark' || undefined}>
        <div className="tk-year">
          <div className="tk-body">
            <div className="tk-said">
              <p className="tabular-nums" style={{ ...display, fontSize: '13cqw', lineHeight: 0.8, letterSpacing: '-0.02em', marginTop: '1.4cqw' }}>{dayjs(from).format('YYYY')}</p>
              <p style={{ ...display, fontSize: '3.2cqw', lineHeight: 1.1, marginTop: '1.6cqw' }}>{num(days)} days{days < (dayjs(from).endOf('year').diff(dayjs(from), 'day') + 1) ? ' so far' : ''}</p>
              <Figures figures={figures.slice(0, 6)} style={display} />
            </div>
            <Print art={art[0]}><b style={display}>{book}</b></Print>
            <Tooth />
          </div>
          <div className="tk-stub">
            <Bars of={from} upright style={{ width: '4.2cqw', height: '100%' }} />
            <span className="tk-side tabular-nums" style={{ ...label, fontSize: 'max(1.2cqw, 0.68em)' }}>{digits(from, days)}</span>
            <span className="tk-side" style={{ ...label, fontSize: 'max(0.95cqw, 0.68em)' }}>{art[0].title}</span>
            <Tooth />
          </div>
        </div>
      </div>
    </motion.div>
  )
}

export function Tickets({ period, ...rest }: TicketProps & { period: 'week' | 'month' | 'year' }): React.JSX.Element {
  return period === 'week' ? <WeekTickets {...rest} /> : period === 'month' ? <MonthTicket {...rest} /> : <YearTicket {...rest} />
}
