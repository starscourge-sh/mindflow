import { type CSSProperties, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { EASE, still } from '@/lib/motion'
import { useFaceFocus } from '@/lib/face-focus'
import { useSurface } from '@/lib/use-alive'
import { small as smallCopy } from '@/lib/small-picture'
import { dayjs, dayKey } from '../../../../main/dates'
import { TOOTH } from './digest-prints'
import { SKY_WORD, SkyMark, type Sky } from './sky'
import { TYPE } from './wrap-look'
import './digest-planner.css'

/**
 * The journal's days as a page of a real planner (the owner, 16 Dec, sending the small day strip beside three planner
 * pages from "ui references/calendars": the church calendar with its printed photographs and crayon rings, the March
 * planner with a poster stuck on every day, the February spread of pictures and handwriting). Black rules as wide as the
 * page, the days' names in a marker, heavy dates; a day with a picture of yours has it printed across its square in one
 * ink, a day without one has your line from it in your hand; two strokes of crayon under the date of a day with words like
 * "glad", a blue ring round one with words like "tired", a stroke of the pen through a day with nothing. Under a week,
 * the line its feeling came from, with an arrow up to its day.
 */

export type PlannerDay = { day: string; /** Written in the journal. */ written: boolean; lean: 'lifts' | 'weighs' | 'both' | 'neither' | null; sky?: Sky; line?: string | null; picture?: { src: string; title: string } | null }

/** The inks the pictures are printed in, one after another, as the church calendar's are. */
const INKS = ['#2c5fb3', '#e0592c', '#e09a17', '#2f7d5b']
const CRAYON = { under: '#e2702f', ring: '#3f6fc4' } as const
const HEAVY = "'Archivo Black', 'Helvetica Neue', sans-serif"
/** Two strokes under the date, the second back the other way, as a hand underlines what it wants to find again. */
const UNDER = 'M10 33C17 31 27 32 36 30M34 35.5C26 35 18 36 13 38'
const RING = 'M35 11C26 3 8 8 4 18C1 29 14 35 26 31C38 27 41 14 31 8C25 5 17 7 12 11'
const LEANS = { lifts: 'words like “glad”', weighs: 'words like “tired”', both: 'some of both' } as const
/** Its words, cut at a word. */
const clip = (text: string, most: number): string => (text.length <= most ? text : `${text.slice(0, most).replace(/[\s.,;:]+\S*$/, '').replace(/[.,;:]+$/, '')}…`)

/** A day's first sentence, where it is short enough to stand whole on one line across two of a month's squares. */
const brief = (text?: string | null): string | null => { const first = text?.trim().split(/(?<=[.!?])\s/)[0] ?? ''; return first && first.length <= 32 ? first : null }

/** One crayon stroke, drawn along its line once the page is down. */
function Stroke({ d, ink, at, wide = 2.6, box = '0 0 40 40' }: { d: string; ink: string; at?: number; wide?: number; box?: string }): React.JSX.Element {
  return (
    <svg aria-hidden viewBox={box} className="block size-full overflow-visible" style={{ filter: 'url(#wp-crayon)' }}>
      <motion.path d={d} fill="none" stroke={ink} strokeWidth={wide} strokeLinecap="round" strokeLinejoin="round"
        initial={at === undefined || still() ? false : { pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 1 }} transition={{ pathLength: { duration: 0.45, ease: EASE, delay: at ?? 0 }, opacity: { duration: 0.05, delay: at ?? 0 } }} />
    </svg>
  )
}
const Lean = ({ lean, at, ink }: { lean: keyof typeof LEANS; at?: number; /** Over a printed picture: dark, since a crayon of the print's own colour is lost on it. */ ink?: string }): React.JSX.Element => <>
  {lean !== 'weighs' && <span className="absolute inset-0"><Stroke d={UNDER} ink={ink ?? CRAYON.under} wide={3.8} at={at} /></span>}
  {lean !== 'lifts' && <span className="absolute inset-0"><Stroke d={RING} ink={ink ?? CRAYON.ring} at={at === undefined ? undefined : at + 0.2} /></span>}
</>

/** A picture printed across a square in one ink, as the church calendar's are: its darks the ink, its lights a pale tint of that ink, never bare white. */
function Printed({ src, title, ink, aspect }: { src: string; title: string; ink: string; aspect: number }): React.JSX.Element {
  const focus = useFaceFocus(src, aspect)
  return (
    <span data-planner-picture className="mf-planner-print" style={{ '--ink': ink } as CSSProperties}>
      <img src={smallCopy(src)} alt={title} title={title} draggable={false} decoding="async" style={{ objectPosition: focus }} />
      <span aria-hidden style={{ background: 'var(--ink)', mixBlendMode: 'screen' }} />
      <span aria-hidden style={{ background: 'var(--tint)', mixBlendMode: 'multiply' }} />
      <span aria-hidden style={{ backgroundImage: TOOTH, backgroundSize: '120px', opacity: 0.5 }} />
      <span aria-hidden className="mf-planner-clear" />
    </span>
  )
}

/**
 * Where the line and the rest lie under a week, in days from Monday: the line begins under its own day, its arrow going
 * up into it, and the rest takes the wider side; late in the week it stands left of its day, the arrow at its right.
 */
const footOf = (col: number): { note: [number, number]; beside: [number, number]; flip?: boolean } =>
  col < 0 ? { note: [0, 3.8], beside: [4.1, 7] } : col <= 2 ? { note: [col, col + 3], beside: [col + 3.2, 7] } : col <= 4 ? { note: [col, 7], beside: [0, col - 0.2] } : { note: [col - 2.8, col + 1], beside: [0, col - 3], flip: true }
const span = ([from, to]: [number, number]): CSSProperties => ({ '--span': `${Math.round(from * 10) + 1} / ${Math.round(to * 10) + 1}` }) as CSSProperties

export function Planner({ period, from, days: read, at, note, beside }: {
  period: 'week' | 'month'; from: string; days: PlannerDay[]; at?: number
  /** The line set under the page in the person's hand, the day it is from and what it is ("“glad”, once"). */
  note?: { text: string; day: string; said: string } | null
  /** What else the journal says, right of the line. */
  beside?: ReactNode
}): React.JSX.Element {
  const today = dayKey()
  const week = period === 'week'
  const lead = week ? 0 : (dayjs(from).day() + 6) % 7
  const cells: (PlannerDay | null)[] = [...Array.from({ length: lead }, () => null), ...read]
  while (cells.length % 7) cells.push(null)
  const empty = (one: PlannerDay): boolean => one.day < today && !one.written && !one.picture
  const inkOf = new Map(read.filter((one) => one.picture).map((one, i) => [one.day, INKS[i % INKS.length]]))
  const leans = (Object.keys(LEANS) as (keyof typeof LEANS)[]).filter((lean) => read.some((one) => one.lean === lean))
  const col = note && week ? dayjs(note.day).diff(dayjs(from), 'day') : -1
  const foot = footOf(col)
  const dark = useSurface() === 'dark'
  // A month's handwriting: at most two notes a week, each whole and large, written on across the square beside it, as a
  // person writes on a planner; the other days keep their date and their mark. A line cut to "about the…" in every
  // square told nobody anything (the owner, 16 Dec: "60% happy ... the rest just does not FEEL right").
  const noted = new Set<number>()
  if (!week) for (let row = 0; row < cells.length; row += 7) {
    const fits = [0, 1, 2, 3, 4, 5].map((c) => row + c).filter((i) => {
      const [one, next] = [cells[i], cells[i + 1]]
      return !!brief(one?.line) && one!.written && !one!.picture && one!.day !== note?.day && !next?.picture
    }).sort((x, y) => Number(!!cells[y]!.lean && cells[y]!.lean !== 'neither') - Number(!!cells[x]!.lean && cells[x]!.lean !== 'neither') || x - y)
    let put = 0
    for (const i of fits) if (put < 2 && ![i - 1, i, i + 1].some((near) => noted.has(near))) (noted.add(i), put++)
  }
  const later = (by: number): number | undefined => (at === undefined ? undefined : at + by)
  const key = (kind: string, mark: ReactNode, words: string): React.JSX.Element => <span key={kind} data-day-key={kind} className="inline-flex items-center gap-[0.45em] whitespace-nowrap"><span aria-hidden className="relative grid size-[1.25em] shrink-0 place-items-center">{mark}</span>{words}</span>
  return (
    <div data-wrap-moods data-planner={period} data-dark={dark ? '' : undefined} className="mf-planner">
      <svg aria-hidden width="0" height="0" className="absolute">
        {/* Wax on paper: the stroke wanders a little and skips where the paper's tooth dips. */}
        <filter id="wp-crayon" x="-20%" y="-20%" width="140%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="4" result="wander" />
          <feDisplacementMap in="SourceGraphic" in2="wander" scale="2.4" xChannelSelector="R" yChannelSelector="G" result="drawn" />
          <feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="2" seed="9" />
          <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -7 4.6" result="tooth" />
          <feComposite in="drawn" in2="tooth" operator="in" />
        </filter>
      </svg>
      <div aria-hidden className="mf-planner-names">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((one, i) => <span key={one} style={{ rotate: `${[-2, 1.2, -0.8, 1.6, -1.4, 0.8, -1][i]}deg` }}>{one}</span>)}
      </div>
      <div data-series-days className="mf-planner-grid" style={{ gridTemplateRows: `repeat(${cells.length / 7}, minmax(${week ? 8.4 : 3.1}em, 1fr))` }}>
        {cells.map((one, i) => {
          if (!one) return <span key={i} />
          const { day, lean, sky, picture } = one
          const when = day > today ? 'ahead' : day === today ? 'today' : undefined
          const step = later(0.1 + (week ? (i % 7) * 0.09 : i * 0.02))
          // The line under the page is said there, with its arrow up to here, so its square does not say it again.
          const line = week ? (!picture && one.written && note?.day !== day ? one.line : null) : noted.has(i) ? brief(one.line) : null
          return (
            <span key={day} data-day={day} data-mood-day={day} data-mood-lean={lean && lean !== 'neither' ? lean : undefined} data-held={one.written || picture ? '' : undefined} data-printed={picture ? '' : undefined} data-day-when={when}>
              {picture && <motion.span className="absolute inset-0" initial={step === undefined || still() ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.45, ease: EASE, delay: step ?? 0 }}><Printed {...picture} ink={inkOf.get(day)!} aspect={week ? 0.62 : 1.6} /></motion.span>}
              {empty(one) && <span aria-hidden className="absolute inset-[14%]"><svg viewBox="0 0 100 100" preserveAspectRatio="none" className="size-full overflow-visible"><path d="M2 97C30 70 64 34 98 4" fill="none" stroke="var(--wp-ink)" strokeOpacity="0.42" strokeWidth="1.6" strokeLinecap="round" vectorEffect="non-scaling-stroke" /></svg></span>}
              <span data-day-date className="mf-planner-date tabular-nums" style={{ fontFamily: HEAVY }}>{dayjs(day).date()}</span>
              {lean && lean !== 'neither' && <span aria-hidden title={LEANS[lean]} className="mf-planner-lean"><Lean lean={lean} ink={picture ? '#1d120a' : undefined} at={step === undefined ? undefined : step + 0.4} /></span>}
              {sky && <span data-wrap-sky={sky} title={SKY_WORD[sky]} className="mf-planner-sky"><SkyMark sky={sky} ink="currentColor" className="size-[1.05em]" /></span>}
              {line && <span data-planner-line className="mf-planner-line" style={{ fontFamily: TYPE.hand }}>{week ? clip(line, 72) : line}</span>}
            </span>
          )
        })}
      </div>
      <div className="mf-planner-foot">
        {note && <div data-wrap-journal-insight data-flip={foot.flip ? '' : undefined} data-arrowed={col >= 0 ? '' : undefined} className="relative min-w-0" style={span(foot.note)}>
          {/* The arrow out of the line and up into the square of the day it was written. */}
          {col >= 0 && <span aria-hidden data-planner-arrow className="mf-planner-arrow"><Stroke at={later(0.9)} ink="var(--wp-ink)" wide={2} box="0 0 60 60" d="M56 44C38 54 12 46 15 8M6 18L15 6L25 16" /></span>}
          <p data-wrap-hand className="m-0 text-balance" style={{ fontFamily: TYPE.hand, fontSize: '1.7em', lineHeight: 1.12, color: 'var(--wp-ink)' }}>{note.text}</p>
          <p className="m-0 mt-[0.25em]" style={{ fontFamily: TYPE.serif, fontSize: '0.82em', color: 'var(--wp-quiet)' }}>{dayjs(note.day).format('D MMMM')} · {note.said}</p>
        </div>}
        <div className="min-w-0" style={span(note ? foot.beside : [0, 7])}>
          {beside}
          <div data-series-days-key className="mf-planner-key">
            {leans.map((lean) => key(lean, <span className="relative block size-full"><Lean lean={lean} /></span>, LEANS[lean]))}
            {read.some(empty) && key('bare', <svg viewBox="0 0 20 20" className="size-full"><path d="M3 17L17 3" stroke="var(--wp-ink)" strokeOpacity="0.5" strokeWidth="1.6" strokeLinecap="round" /></svg>, 'not written')}
          </div>
        </div>
      </div>
    </div>
  )
}
