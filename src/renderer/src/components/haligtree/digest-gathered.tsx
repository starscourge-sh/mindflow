import { useEffect, useState } from 'react'
import { haligtree } from '@/lib/haligtree'
import { useBookBegan } from '@/lib/books'
import { dayjs, dayKey } from '../../../../main/dates'
import { TYPE } from './wrap-look'
import { Art, DAY_SMALL, DayMark, paintingFor } from './wrap-series'
import { issueOf } from '@/lib/share-card'

/**
 * A long span opens on the shorter ones it gathers, drawn as the calendar pages the owner keeps as references
 * (Studio/ui references/calendars: a paper page, hairline cells, big numbers, pictures set across the cells, ink rings,
 * small months in the margin). The month is its own page with each week you kept laid across its row in that week's
 * painting; the year is a planner of twelve small months, each under its month's painting, every day you wrote ringed in
 * ink. Days before the book began stay faint, never missing, so a new book's first month reads true (the 18 Dec board,
 * "Day one").
 */
type Seen = { kept: Set<string>; began: string | null }
function useSeen(): Seen | null {
  const began = useBookBegan()
  const [kept, setKept] = useState<Set<string> | null>(null)
  useEffect(() => {
    let live = true
    void haligtree.settings().then((settings) => live && setKept(new Set(settings.wrapsSeen ?? [])))
    return () => void (live = false)
  }, [])
  // Both read before anything is drawn, so no day turns faint after it showed.
  return kept && began !== undefined ? { kept, began } : null
}

const LABEL = { fontFamily: TYPE.label, fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase' } as const
const INK = 'var(--wp-red)'
// Faint, yet still read at 3 to 1 on the paper in either look: at 28% a day out of the month was 1.75 to 1.
const faint = 'color-mix(in srgb, var(--wp-ink) 62%, transparent)'
const rule = 'color-mix(in srgb, var(--wp-ink) 22%, transparent)'
/** A ring drawn by hand round a day: never quite round, never quite level. */
const ring = (day: string): React.CSSProperties => ({ borderRadius: '48% 52% 46% 54% / 55% 47% 53% 45%', boxShadow: `inset 0 0 0 1.4px ${INK}`, rotate: `${(day.charCodeAt(9) % 7) - 3}deg` })

const daysOf = (month: ReturnType<typeof dayjs>): (string | null)[] => {
  const first = month.startOf('month')
  const cells: (string | null)[] = Array.from({ length: (first.day() + 6) % 7 }, () => null)
  for (let d = first; d.isSame(first, 'month'); d = d.add(1, 'day')) cells.push(dayKey(d))
  return cells
}

/** A small month for the margin, as a desk calendar prints the one before and after. */
function Small({ month }: { month: ReturnType<typeof dayjs> }): React.JSX.Element {
  return (
    <div>
      <p className="m-0 mb-[0.4em]" style={{ ...LABEL, fontSize: '0.66em', color: 'var(--wp-quiet)' }}>{month.format('MMMM')}</p>
      <div className="grid grid-cols-7 gap-x-[0.25em] gap-y-[0.1em] text-center tabular-nums" style={{ fontFamily: TYPE.label, fontSize: '0.66em', color: 'var(--wp-quiet)' }}>
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((one, i) => <span key={i}>{one}</span>)}
        {daysOf(month).map((day, i) => <span key={day ?? `_${i}`}>{day ? dayjs(day).date() : ''}</span>)}
      </div>
    </div>
  )
}

export function MonthOfWeeks({ from }: { from: string }): React.JSX.Element {
  const seen = useSeen()
  const month = dayjs(from).startOf('month')
  const today = dayKey()
  const start = month.subtract((month.day() + 6) % 7, 'day')
  const weeks = Array.from({ length: Math.ceil((month.daysInMonth() + (month.day() + 6) % 7) / 7) }, (_, i) => start.add(i, 'week'))
  return (
    <div data-wrap-month-weeks className="grid min-h-0 flex-1 grid-cols-[minmax(0,9em)_minmax(0,1fr)] gap-[1.6em]">
      <div className="flex min-w-0 flex-col gap-[1.4em]">
        <div>
          <p className="m-0 tabular-nums" style={{ fontFamily: TYPE.label, fontWeight: 300, fontSize: '4.6em', lineHeight: 0.9, color: 'var(--wp-ink)' }}>{month.format('M')}</p>
          <p className="m-0 mt-[0.2em]" style={{ fontFamily: TYPE.serif, fontStyle: 'italic', fontSize: '1em', color: 'var(--wp-ink)' }}>{month.format('MMMM YYYY')}</p>
        </div>
        <Small month={month.subtract(1, 'month')} />
        <Small month={month.add(1, 'month')} />
      </div>
      <div className="flex min-w-0 flex-col">
        <div className="grid grid-cols-7 pb-[0.4em]" style={{ ...LABEL, fontSize: '0.66em', color: 'var(--wp-quiet)' }}>
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((one) => <span key={one} className="px-[0.5em]">{one}</span>)}
        </div>
        <div className="grid min-h-0 flex-1" style={{ gridTemplateRows: `repeat(${weeks.length}, minmax(0, 1fr))` }}>
          {weeks.map((monday) => {
            const id = `week:${dayKey(monday)}`
            const kept = seen?.kept.has(id)
            const art = kept ? paintingFor(`ticket:${dayKey(monday)}`) : null
            return (
              <div key={id} data-month-week={dayKey(monday)} data-kept={kept || undefined} className="relative grid grid-cols-7">
                {Array.from({ length: 7 }, (_, d) => {
                  const day = dayKey(monday.add(d, 'day'))
                  const out = !monday.add(d, 'day').isSame(month, 'month') || (!!seen?.began && day < seen.began)
                  return (
                    // A kept week's name stands on its Sunday's line after the date, at the day's right, and goes under the
                    // date where the day is too narrow for both: set at a fixed distance from the right, it lay over a
                    // two-figure date ("Week 51" across "20", digests at 1300 px, 19 Dec).
                    <span key={day} className="relative flex flex-wrap content-start items-start justify-between gap-x-[0.4em] px-[0.5em] pt-[0.3em] tabular-nums" style={{ fontFamily: TYPE.label, fontSize: '0.66em', color: out ? faint : 'var(--wp-ink)', outline: `1px solid ${rule}`, outlineOffset: '-0.5px' }}>
                      <span className="relative inline-grid place-items-center px-[0.3em]" style={day === today ? ring(day) : undefined}>{monday.add(d, 'day').date()}</span>
                      {d === 6 && kept && <span className="relative whitespace-nowrap" style={{ ...LABEL, fontSize: '1em', color: INK }}>Week {issueOf('week', dayKey(monday))}</span>}
                      {day === seen?.began && <span className="absolute left-[0.5em] bottom-[0.3em] whitespace-nowrap" style={{ ...LABEL, fontSize: '1em', color: INK }}>The book began</span>}
                    </span>
                  )
                })}
                {art && <Art src={art.thumb} alt={art.title} className="pointer-events-none absolute inset-x-[2px] bottom-[2px] h-[50%] w-[calc(100%-4px)] object-cover" />}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

/** The year as a planner: twelve small months, each under its month's painting, every day written ringed. */
export function YearOfMonths({ from, wrote }: { from: string; wrote: string[] }): React.JSX.Element {
  const seen = useSeen()
  const on = new Set(wrote)
  const today = dayKey()
  const months = Array.from({ length: 12 }, (_, i) => dayjs(from).startOf('year').add(i, 'month'))
  return (
    <div data-wrap-year-months className="flex min-h-0 flex-1 flex-col gap-[0.9em]">
    <div className="grid min-h-0 flex-1 grid-cols-6 gap-x-[1.1em] gap-y-[1.2em]">
      {months.map((month) => {
        const key = month.format('YYYY-MM')
        // Blank paper for a month before the book began or still to come: never a painting over nothing.
        const lived = dayKey(month.endOf('month')) >= (seen?.began ?? '') && dayKey(month) <= today
        const art = lived ? paintingFor(`ticket:${dayKey(month)}`) : null
        return (
          <div key={key} data-year-month={key} className="flex min-w-0 flex-col gap-[0.35em]">
            <div className="aspect-[2.2] w-full overflow-hidden" style={{ background: art ? undefined : `color-mix(in srgb, var(--wp-ink) 5%, transparent)` }}>
              {art && <Art src={art.thumb} alt={art.title} className="size-full object-cover" />}
            </div>
            <p className="m-0" style={{ ...LABEL, fontSize: '0.66em', color: 'var(--wp-quiet)' }}>{month.format('MMMM')}</p>
            <div className="grid grid-cols-7 gap-y-[0.12em] text-center tabular-nums" style={{ fontFamily: TYPE.label, fontSize: '0.66em' }}>
              {daysOf(month).map((day, i) => {
                if (!day) return <span key={`_${i}`} />
                const before = !!seen?.began && day < seen.began
                return (
                  <span key={day} data-year-day={day} data-wrote={on.has(day) || undefined} className="mx-auto grid aspect-square w-full max-w-[1.9em] place-items-center"
                    style={{ color: before || day > today ? faint : 'var(--wp-ink)', ...(day > today ? DAY_SMALL.ahead : null), ...(on.has(day) || day === today ? ring(day) : null), ...(day === today ? { boxShadow: `inset 0 0 0 2.2px ${INK}` } : null) }}>
                    {dayjs(day).date()}
                  </span>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
    {/* Each mark said once, as drawn, on one line. */}
    <p className="m-0 flex flex-wrap items-center gap-x-[1.2em] gap-y-[0.3em] text-[0.78em]" style={{ fontFamily: TYPE.label, color: 'var(--wp-quiet)' }}>
      <DayMark kind="on" words="a day you wrote on"><span className="block size-[1.1em]" style={ring('2026-01-05')} /></DayMark>
      <DayMark kind="today" words="today"><span className="block size-[1.1em]" style={{ ...ring('2026-01-05'), boxShadow: `inset 0 0 0 2.2px ${INK}` }} /></DayMark>
      <DayMark kind="ahead" words="still to come"><span className="block size-[1.1em]" style={DAY_SMALL.ahead} /></DayMark>
    </p>
    </div>
  )
}
