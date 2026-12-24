import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, Download } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { lamp, lightOnce } from '@/lib/film'
import { watchInView } from '@/lib/in-view'
import { EASE, still } from '@/lib/motion'
import { pictureOfElement } from '@/lib/offscreen-picture'
import { pictureName } from '@/lib/picture-name'
import { issueOf } from '@/lib/share-card'
import { chime } from '@/lib/sound'
import { dayjs, num } from '../../../../main/dates'
import { figuresOf, type Report } from '../../../../main/report-shape'
import { FIBRE, inWords, labelled, paintingFor, TOOTH } from './digest-prints'
import { RowMenu } from './row-menu'
import { refuse, Rolling, toast, whyFailed } from './ui'
import './print.css'
import './digest-ticket.css'

/**
 * A report's ticket, one for each cadence, all three of one museum (the owner's Louvre, Rijksmuseum and Altento tickets,
 * Studio/ui references/tickets): the same warm paper, letters, small print, credit and code; what differs is where the
 * painting hangs and what is large. The week is a wide strip of its painting over its days and its name, the month its
 * name and then the painting, the year the painting and then the year in the largest type of the three. It lies flat, its
 * corners square, as it was cut. It carries what the span held, nothing of nothing, and is full whatever that is: with
 * few numbers they are larger and the ticket is lower. Cream in every theme, as a ticket is.
 *
 * It stands still as its page opens; once it is on show its numbers roll in, one after another as you would read them.
 */

const NAMES = { words: 'Words you wrote', notes: 'Notes you added', gems: 'Gems you made', pages: 'Pages you read', tasks: 'Tasks you finished', cards: 'Cards you answered' } as const

/** Code 128, set B, a symbol's six widths after another's: a real barcode, so a phone reads the report's own number off it. */
const C128 = '212222222122222221121223121322131222122213122312132212221213221312231212112232122132122231113222123122123221223211221132221231213212223112312131311222321122321221312212322112322211212123212321232121111323131123131321112313132113132311211313231113231311112133112331132131113123113321133121313121211331231131213113213311213131311123311321331121312113312311332111314111221411431111111224111422121124121421141122141221112214112412122114122411142112142211241211221114413111241112134111111242121142121241114212124112124211411212421112421211212141214121412121111143111341131141114113114311411113411311113141114131311141411131211412211214211232'
const bars = (text: string): { x: number; w: number }[] => {
  const at = [104, ...[...text].map((c) => c.charCodeAt(0) - 32)]
  const all = [...at, at.reduce((sum, v, i) => sum + v * Math.max(1, i), 0) % 103]
  const widths = [...all.map((v) => C128.slice(v * 6, v * 6 + 6)).join(''), ...'2331112'].map(Number)
  let x = 0
  return widths.flatMap((w, i) => { const one = { x, w }; x += w; return i % 2 ? [] : [one] })
}
/** The code, and beside it what it says: lying down, or standing at the ticket's right. */
function Code({ value, said = value, stands }: { value: string; said?: string; stands?: boolean }): React.JSX.Element {
  const code = bars(value)
  const long = code.at(-1)!.x + code.at(-1)!.w
  return (
    <div aria-hidden className="dt-bars" data-stands={stands}>
      <svg viewBox={stands ? `0 0 26 ${long}` : `0 0 ${long} 26`} preserveAspectRatio="none">{code.map(({ x, w }) => (stands ? <rect key={x} y={x} width="26" height={w * 0.94} /> : <rect key={x} x={x} width={w * 0.94} height="26" />))}</svg>
      <span>{said}</span>
    </div>
  )
}

/** The fine lines a ticket is printed on so that it cannot be copied: many waves, each a little further on than the last. */
const waves = (high: number): string => Array.from({ length: 30 }, (_, i) => {
  const at = (x: number): string => (high * 0.62 + (i - 15) * 5.2 + 13 * Math.sin(x / 61 + i * 0.21) + 8 * Math.sin(x / 23 - i * 0.13)).toFixed(1)
  return `M${Array.from({ length: 68 }, (_, n) => `${n * 12 - 4} ${at(n * 12 - 4)}`).join('L')}`
}).join('')

/** What a span's ticket says of its days. `high`: of a ticket 800 wide, lower with few numbers so no paper stands empty between them and the name. */
const facts = ({ period, from, till }: Report, held: number): { name: string; high: number; days: string } => {
  const a = dayjs(from)
  if (period === 'week') return { name: `Week ${issueOf('week', from)}, ${a.add(3, 'day').format('YYYY')}`, high: 304, days: `${a.format('D MMMM')} to ${a.add(6, 'day').format('D MMMM YYYY')}` }
  if (period === 'month') return { name: a.format('MMMM YYYY'), high: held > 3 ? 250 : 222, days: '' }
  return { name: a.format('YYYY'), high: held > 3 ? 270 : 236, days: `${a.format('D MMMM')} to ${dayjs(till).format('D MMMM')}` }
}
/** Where a count stands on the month's and the year's, whose numbers fill the width whatever their count: six as three and three, five as two and three, four as two and two, fewer on one row. `wide` in sixths. */
const place = (i: number, held: number): { wide: number; starts: boolean } => {
  const top = held === 4 || held === 5 ? 2 : Math.min(held, 3)
  return { wide: 6 / (i < top ? top : held - top), starts: i === 0 || i === top }
}
/** What the ticket is for, in the largest type, with REPORT turned up its left side. */
const Title = ({ children }: { children: ReactNode }): React.JSX.Element => <div aria-hidden className="dt-title mf-printed"><span className="mf-clear">REPORT</span><b>{children}</b></div>

function Ticket({ report, art }: { report: Report; art: (shown: { painting: ReactNode; numbers: ReactNode }) => ReactNode }): React.JSX.Element {
  const figures = figuresOf(report)
  const { name, high, days } = facts(report, figures.length)
  const painting = paintingFor(report.period, report.from)
  const [title, by] = labelled(painting.title)
  const stock = useRef<HTMLDivElement>(null)
  const [on, setOn] = useState(still)
  useEffect(() => {
    if (on) return
    return watchInView(stock.current!, (seen) => {
      if (!seen) return
      setOn(true)
      lightOnce(stock.current?.querySelector<HTMLElement>('[data-lit]'))
    }, { part: 0.8 })
  }, [on])

  const [is, setIs] = useState<'idle' | 'busy' | 'saved'>('idle')
  useEffect(() => {
    if (is !== 'saved') return
    const late = setTimeout(() => setIs('idle'), 2600)
    return () => clearTimeout(late)
  }, [is])
  // Drawn again at one size, so it is the same picture from a narrow window as from a wide one.
  const drawn = (): Promise<Uint8Array> => pictureOfElement(stock.current!, '[data-film], .dt-save', { width: 1080, height: (1080 * high) / 800 })
  const save = async (): Promise<void> => {
    if (is === 'busy') return
    setIs('busy')
    try {
      const kept = await window.api.savePicture(pictureName(name), await drawn())
      if (kept) chime('shutter')
      setIs(kept ? 'saved' : 'idle')
    } catch (error) {
      setIs('idle')
      refuse(`Could not save the picture: ${whyFailed(error)}`, 'error')
    }
  }
  const copy = async (): Promise<void> => {
    try {
      if (!(await window.api.copyPicture(await drawn()))) throw new Error('the clipboard did not take it')
      chime('copy')
      toast('Copied as a picture: paste it anywhere')
    } catch (error) {
      refuse(`Could not copy the picture: ${whyFailed(error)}`, 'error')
    }
  }
  return (
    <RowMenu items={[{ label: 'Save picture', run: () => void save() }, { label: 'Copy picture', run: () => void copy() }]}>
      <div ref={stock} role="group" data-digest-ticket={report.period} data-held={figures.length} className="dt-stock mf-stockpaper" style={{ '--high': high } as CSSProperties} {...lamp}
        aria-label={`A ticket for ${name}${days && `, ${days}`}, with ${title} on it${figures.map(({ what, n }) => `. ${NAMES[what]}: ${num(n)}`).join('')}`}>
        <svg aria-hidden className="dt-waves" viewBox={`0 0 800 ${high}`} preserveAspectRatio="none"><path d={waves(high)} /></svg>
        {art({
          painting: (
            <div data-lit className="dt-art">
              <img src={painting.src} alt="" decoding="sync" draggable={false} />
              <p aria-hidden>{title}<br />{by}</p>
              <Button variant="secondary" size="lg" data-ticket-save={is} className="dt-save" onClick={() => void save()}>
                {is === 'saved' ? <Check aria-hidden /> : <Download aria-hidden />}<span aria-live="polite">{{ idle: 'Save picture', busy: 'Saving…', saved: 'Saved' }[is]}</span>
              </Button>
            </div>
          ),
          numbers: (
            <div aria-hidden className="dt-held">
              {figures.map(({ what, n }, i) => <div key={what} data-starts={(report.period === 'week' ? i === 0 : place(i, figures.length).starts) ? '' : undefined} style={{ '--wide': place(i, figures.length).wide } as CSSProperties}><p className="mf-clear">{NAMES[what]}</p><b className="mf-printed"><Rolling text={n} arrives={{ on, after: 260 + i * 130 }} /></b></div>)}
            </div>
          )
        })}
        <span aria-hidden className="dt-tooth" style={{ backgroundImage: `${TOOTH}, ${FIBRE}` }} />
      </div>
    </RowMenu>
  )
}

/** The week: under its painting its days, its name and its numbers. With one number or two there is one row under it, and the painting takes the room of the other. */
function WeekTicket({ report }: { report: Report }): React.JSX.Element {
  const [a, b] = [dayjs(report.from), dayjs(report.to)]
  const no = issueOf('week', report.from)
  const said = inWords(no)
  return (
    <Ticket report={report} art={({ painting, numbers }) => (
      <>
        {painting}
        <Title>{a.format('D')}–{b.format('D')}</Title>
        <p aria-hidden className="dt-when">{a.isSame(b, 'month') ? a.format('MMMM') : `${a.format('MMM')} to ${b.format('MMM')}`}<br />{b.format('YYYY')}</p>
        <p aria-hidden className="dt-name mf-printed" style={{ '--len': said.length + 5 } as CSSProperties}>Week {figuresOf(report).length < 3 && <br />}{said}</p>
        {numbers}
        <Code value={`${a.add(3, 'day').format('YYYY')}-W${String(no).padStart(2, '0')}`} />
      </>
    )} />
  )
}
function MonthTicket({ report }: { report: Report }): React.JSX.Element {
  const a = dayjs(report.from)
  return <Ticket report={report} art={({ painting, numbers }) => <><Title>{a.format('MMMM')}<br />{a.format('YYYY')}</Title>{numbers}{painting}<Code stands value={a.format('YYYY-MM')} /></>} />
}
function YearTicket({ report }: { report: Report }): React.JSX.Element {
  const [year, till] = [dayjs(report.from).format('YYYY'), dayjs(report.till).format('D MMM')]
  return <Ticket report={report} art={({ painting, numbers }) => <>{painting}<Title>{year}</Title>{numbers}<Code stands value={year} said={`1 Jan to ${till}`} /></>} />
}

const TICKETS = { week: WeekTicket, month: MonthTicket, year: YearTicket }
/** The first ticket of a page is simply there; another report's in its place fades in. */
export function DigestTicket({ report }: { report: Report }): React.JSX.Element {
  const One = TICKETS[report.period]
  return (
    <div className="dt">
      <AnimatePresence initial={false}>
        <motion.div key={report.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.22, ease: EASE }}><One report={report} /></motion.div>
      </AnimatePresence>
    </div>
  )
}
