import { useEffect, useMemo, useState } from 'react'

import { css, ramp, useWorn } from '@/lib/worn'
import { dayjs, num, plural } from '../../../../main/dates'
import { ColumnsStage, ResetView, useColumns } from './field-stage'
import { TabChips } from './tab-chips'
import { Fades } from './ui'

const WEEKS = 53
/** Its squares run a week at a time along the front, Monday's row first. */
const cellOf = (day: number): number => (day % 7) * WEEKS + Math.floor(day / 7)
const dayOf = (cell: number): number => (cell % WEEKS) * 7 + Math.floor(cell / WEEKS)
const KEPT = 'haligtree:year-seen'

/**
 * A year of review days, a square a day: seen from above as it opens, or in 3D, where the taller the column the more cards.
 * Which of the two is kept. A day pressed comes close, with its week; close, a drag or a scroll moves along the year.
 */
export function YearField({ year }: { /** YYYY-MM-DD to how many cards were reviewed. */ year: Record<string, number> }): React.JSX.Element {
  const today = dayjs().format('YYYY-MM-DD')
  return <Year key={today} today={today} year={year} />
}

function Year({ today, year }: { today: string; year: Record<string, number> }): React.JSX.Element {
  const worn = useWorn()
  const [above, setAbove] = useState(() => localStorage.getItem(KEPT) !== '3d')
  const { days, now, opens } = useMemo(() => {
    const last = dayjs(today)
    const now = (WEEKS - 1) * 7 + ((last.day() + 6) % 7)
    const days = Array.from({ length: WEEKS * 7 }, (_, i) => last.add(i - now, 'day'))
    // A month's name stands at the first Monday in it.
    return { days, now, opens: Array.from({ length: WEEKS }, (_, week) => days[week * 7].date() <= 7) }
  }, [today])
  const counts = useMemo(() => days.map((day) => year[day.format('YYYY-MM-DD')] ?? 0), [days, year])
  const columns = useColumns({
    hours: WEEKS, tall: 8, lens: 2.2, fits: true, turn: 0.3, start: [0.17, 0.64], narrow: 0.62, close: [2.2, 2.15], apart: 4, flat: above,
    marked: (week) => opens[week] && week > 0, ring: cellOf(now), skip: (cell) => dayOf(cell) > now,
    dayName: (day) => days[day].format('ddd'), hourName: (week) => days[week * 7].format(opens[week] ? 'MMM' : 'D MMM')
  })
  const { field, pick, close } = columns
  // The key: pointed at, a level leaves only its days in full colour; pressed, it stays so until pressed again.
  const [preview, setPreview] = useState<number | null>(null)
  const [pinned, setPinned] = useState<number | null>(null)
  const level = preview ?? pinned
  const hue = worn.hues[0]
  useEffect(() => field?.wear(hue, worn), [field, worn]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => field?.above(above), [field]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => field?.set(Array.from({ length: WEEKS * 7 }, (_, cell) => counts[dayOf(cell)]), 8), [field, counts])

  const most = Math.max(8, ...counts)
  // A key square stands for the days nearest its shade: none, then up to each quarter of the busiest day.
  const upTo = [0, 1, 2, 3, 4].map((step) => (step === 4 ? most : Math.floor((most * step) / 4)))
  const inLevel = (day: number, step: number): boolean => day <= now && counts[day] <= upTo[step] && (step === 0 || counts[day] > upTo[step - 1])
  useEffect(() => field?.only(level === null ? null : (cell) => inLevel(dayOf(cell), level)), [field, level, counts]) // eslint-disable-line react-hooks/exhaustive-deps
  const levelSays = (step: number): string => step === 0 ? 'no cards' : upTo[step - 1] + 1 === upTo[step] ? plural(upTo[step], 'card') : step === 4 ? `${num(upTo[3] + 1)} cards or more` : `${num(upTo[step - 1] + 1)} to ${num(upTo[step])} cards`

  const all = counts.reduce((sum, n) => sum + n, 0)
  const at = dayOf(pick.last)
  const week = counts.slice(at - (at % 7), at - (at % 7) + 7)
  const [weekAll, weekMost] = [week.reduce((sum, n) => sum + n, 0), Math.max(1, ...week)]
  const shade = ramp(hue, worn).hue
  return (
    <div data-year-field={above ? 'above' : '3d'} data-drawn={field ? counts.filter(Boolean).length : undefined} className="mf-week -mx-4 -mb-3 border-t border-border/60 text-sm text-muted-foreground" style={{ '--hi': css(hue) } as React.CSSProperties}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-2.5 pr-2 pl-4">
        <Fades>{above ? 'Each square is a day: the stronger the colour, the more cards you reviewed.' : 'Each column is a day: the taller, the more cards you reviewed.'}</Fades>
        <span className="ml-auto flex items-center gap-1">
          <ResetView of={columns} data="year" />
          <TabChips name="year-seen" data="year-seen" value={above ? 'above' : '3d'} onChange={(next) => {
            localStorage.setItem(KEPT, next)
            setAbove(next === 'above')
            field?.above(next === 'above')
          }} tabs={[{ value: 'above', label: 'From above', tint: css(hue) }, { value: '3d', label: 'In 3D', tint: css(hue) }]} />
        </span>
      </div>
      <ColumnsStage of={columns} data="year" above={above} className="mf-year-stage"
        label={`Cards you reviewed each day of the year: ${num(all)} in all. Arrow keys go from day to day, Return brings one close, Escape shows the whole year again.`}>
        <p><strong><Fades>{`${at === now ? 'Today, ' : ''}${days[at].format('dddd D MMMM')}`}</Fades></strong></p>
        <p className="mf-week-lead"><Fades by={`${at}:${counts[at]}`}>{counts[at] ? <><b>{num(counts[at])}</b> {counts[at] === 1 ? 'card' : 'cards'} reviewed</> : <span className="text-body font-semibold text-foreground">No cards reviewed</span>}</Fades></p>
        <p className="flex justify-between gap-3">That week<b><Fades>{plural(weekAll, 'card', 'cards')}</Fades></b></p>
        <div aria-hidden className="mf-week-day mf-year-week">{week.map((n, day) => <i key={day} data-me={day === at % 7 || undefined} style={{ height: `${n ? Math.max(8, (n / weekMost) * 100) : day === at % 7 ? 5 : 0}%` }} />)}</div>
      </ColumnsStage>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 pb-3 text-meta">
        <span data-year-said className="text-sm font-medium text-foreground tabular-nums">{plural(all, 'review', 'reviews')} this year</span>
        <Fades>{level !== null ? `${plural(counts.filter((_, day) => inLevel(day, level)).length, 'day')} with ${levelSays(level)}` : close ? 'Drag or scroll to move along the year' : above ? 'Press a day to see it close up' : 'Drag to turn it, press a day to see it close up'}</Fades>
        <span className="flex items-center gap-[0.1875rem]"><span className="mr-1.5">Fewer</span>
          <span role="group" aria-label="Show only the days at a level" className="flex items-center gap-[0.1875rem]">{[0, 1, 2, 3, 4].map((step) => (
            <button key={step} type="button" data-heat-level={step} aria-pressed={pinned === step} aria-label={`Only the days with ${levelSays(step)}`} className="mf-week-key mf-year-key" style={{ background: css(shade(step / 4)) }}
              onClick={() => setPinned((was) => (was === step ? null : step))} onPointerEnter={() => setPreview(step)} onPointerLeave={() => setPreview(null)} onFocus={() => setPreview(step)} onBlur={() => setPreview(null)} />
          ))}</span><span className="ml-1.5">More</span></span>
      </div>
    </div>
  )
}
