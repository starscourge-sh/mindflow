import { useState } from 'react'
import { motion } from 'motion/react'
import { barsOf, issueOf } from '@/lib/share-card'
import { useSurface } from '@/lib/use-alive'
import { EASE, still } from '@/lib/motion'
import { dayjs, plural } from '../../../../main/dates'
import { Cassette } from './cassette'
import { FIBRE, IssueStamp, seeded, STAIN, TOOTH } from './digest-prints'
import './files-records.css'
import './digest-tickets.css'

/**
 * What a digest ends on: the one thing of its span to keep, made of its own pictures and words, its figures set beside it
 * as the cover sets its contents (the owner, 20 Dec, of the year's: "a pretty dry sparse ending to an entire year, a
 * little ticket?"; the bar is the week's cover, "the most save worthy"):
 * - a week is its stamp, the cover's own (digest-prints.tsx);
 * - a month is a gallery's tall ticket (the Magritte pair): olive card, the painting with rounded corners, the span as
 *   a rule from its first day to its last, the month's name in a book face, a dotted tear above the stub;
 * - a year is its cassette, the whole collection (the owner's tapes: NCT's sheet, Side 01, Starboy's packed Side B), lying
 *   on its own inlay: the year's picture printed over the whole label, and the inlay's two sides listing the months you
 *   wrote in, each by a line of yours, and the works you kept lines from.
 * Each is the size of its half of the page, and is what “Share as picture” shares, cut out on its own ground.
 */
export type Track = { name: string; said: string }
type KeepsakeProps = { period: 'week' | 'month' | 'year'; from: string; days: number; book: string; art: { src: string; title: string }; /** The year's two sides. */ sides?: { name: string; tracks: Track[] }[]; at?: number }
/** What each is cut out on when it is shared: the cover's own sheets. */
export const GROUND = { week: '#3a7687', month: '#17130f', year: '#4a2a22' } as const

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

/** A printed barcode, the same for the same words. */
function Bars({ of }: { of: string }): React.JSX.Element {
  const bars = barsOf(of, 46).reduce<{ x: number; wide: number }[]>((all, wide, i) => [...all, { x: all.length ? all[all.length - 1].x + all[all.length - 1].wide + 1 + ((i - 1) % 3) : 0, wide }], [])
  const at = bars[bars.length - 1].x + bars[bars.length - 1].wide + 1
  return <svg aria-hidden viewBox={`0 0 ${at} 10`} preserveAspectRatio="none" className="tk-bars">{bars.map(({ x, wide }) => <rect key={x} x={x} y={0} width={wide} height={10} fill="currentColor" />)}</svg>
}

/** The month's ticket. */
function MonthTicket({ from, days, book, art }: KeepsakeProps): React.JSX.Element {
  const dark = useSurface() === 'dark' || undefined
  const [first, last] = [dayjs(from), dayjs(from).add(days - 1, 'day')]
  const whole = days >= first.daysInMonth()
  return (
    <div className="tk" data-dark={dark}>
      <div className="tk-paper">
        <span aria-hidden className="tk-stock" style={{ backgroundImage: `${STAIN}, ${FIBRE}, ${TOOTH}` }} />
        <div className="tk-in">
          <div className="tk-punched">
            <div data-ticket-picture className="tk-print">
              <img src={art.src} alt={art.title} draggable={false} />
              <span aria-hidden className="tk-worn" style={{ backgroundImage: worn(from) }} />
            </div>
            <b aria-hidden /><b aria-hidden />
          </div>
          <p className="tk-span"><span>{first.format('D')}</span><i /><span>{last.format('D')}<small>{first.format('YYYY')}</small></span></p>
          <p className="tk-name">{first.format('MMMM')}</p>
          <i aria-hidden className="tk-tear" />
          <p className="tk-no"><b aria-hidden />Digest No. {issueOf('month', from)}<span>{whole ? 'Good for one month' : `${plural(days, 'day')} so far`}</span></p>
          <div className="tk-foot">
            <p className="tk-told">Kept in {book}, {first.format('D')} to {last.format('D MMMM YYYY')}.</p>
            <div className="tk-code"><Bars of={`${from.replace(/-/g, '')}${String(days).padStart(3, '0')}`} /></div>
          </div>
        </div>
      </div>
    </div>
  )
}

/** The year's cassette on its inlay. Its reels turn while it is pointed at, and coast to rest. */
function YearTape({ from, days, book, art, sides = [] }: KeepsakeProps): React.JSX.Element {
  const year = dayjs(from).format('YYYY')
  const [turning, turn] = useState(false)
  return (
    <div className="yt">
      <div className="yt-inlay">
        <span aria-hidden className="yt-stock" style={{ backgroundImage: `${STAIN}, ${FIBRE}, ${TOOTH}` }} />
        {sides.map((side, i) => (
          <section key={side.name} data-tape-side={i ? 'B' : 'A'}>
            <h3><b>{i ? 'B' : 'A'}</b>{side.name}</h3>
            <ol>{side.tracks.map((one, n) => <li key={n} data-tape-track><i>{n + 1}</i><span>{one.name}</span><em>{one.said}</em></li>)}</ol>
          </section>
        ))}
      </div>
      <span className="yt-tape files-tape" onPointerEnter={() => turn(true)} onPointerLeave={() => turn(false)}>
        <Cassette title={year} stamp={`${days >= 365 ? 'The whole year' : `${plural(days, 'day')} so far`}`} day={`Kept in ${book}`} length={`C-${days}`} notes={[art.title]} picture={art.src} fill={0.9} turning={turning} label={`${year}, on a cassette`} />
      </span>
    </div>
  )
}

export function Keepsake(props: KeepsakeProps): React.JSX.Element {
  const { period, from, book, art, at } = props
  const calm = at === undefined || still()
  return (
    <div data-wrap-keepsake={period} className="tk-room">
      <motion.div className="tk-lies" data-period={period} initial={calm ? false : { opacity: 0, y: 90, rotate: 4 }} animate={{ opacity: 1, y: 0, rotate: -0.8 }} transition={{ duration: 0.8, ease: EASE, delay: at ?? 0, opacity: { duration: 0.25, delay: at ?? 0 } }}>
        <div data-wrap-object={GROUND[period]} className="tk-object">
          {period === 'week' ? <IssueStamp period="week" from={from} picture={art} kept={book} /> : period === 'month' ? <MonthTicket {...props} /> : <YearTape {...props} />}
        </div>
      </motion.div>
    </div>
  )
}

/**
 * The keepsake as a row's mark (Home's tiles of digests opened lately), small: a week's stamp, a month's ticket, a
 * year's cassette, so the three read apart at a glance (the 18 Dec board, "Home keeps the ticket"). No picture: a tile
 * has no room to show one truly.
 */
export function TicketChip({ period, from }: { period: 'week' | 'month' | 'year'; from: string }): React.JSX.Element {
  if (period === 'year') return <span aria-hidden data-ticket-chip="year" className="files-tape block w-[42px]" data-size="small"><Cassette title="" words={false} label="" /></span>
  return <span aria-hidden data-ticket-chip={period} className="tk-chip"><b>{issueOf(period, from)}</b>{period === 'month' && <i />}</span>
}
