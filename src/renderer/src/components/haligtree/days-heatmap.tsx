import { useLayoutEffect, useRef, useState } from 'react'

import { Tip } from '@/components/haligtree/ui'
import { dayjs, num } from '../../../../main/dates'
import { inkShade } from './mono-card'

/**
 * Days as a grid, oldest first and ending today: a column a week, a cell a
 * day. Lit on the days in `opened` (the days you opened Haligtree, twelve weeks
 * of them); or, given `amount`, each day shaded by how much it holds (words
 * written), in four steps of the one ink every chart uses (mono-card's INK_STEPS), and named in its tip with `unit`. Shared by Stats
 * and Home, so they never draw it differently.
 */
export function DaysHeatmap({ opened = [], amount, unit = ['word', 'words'], weeks = 12, className = '' }: { opened?: Iterable<string>; amount?: Record<string, number>; unit?: [string, string]; weeks?: number; className?: string }): React.JSX.Element {
  // Half a year and more is named on its axes; twelve weeks (Stats' glance) stays a bare strip.
  const labelled = weeks >= 26
  // A labelled year shows as many whole weeks as its line has room for, the newest last, as Review's year of study does:
  // cut at the edge instead, the oldest week's month name was cut with it ("Jun" read "Iun" at 560 wide).
  const box = useRef<HTMLDivElement>(null)
  const [room, setRoom] = useState(0)
  useLayoutEffect(() => {
    // The line it stands on, less the weekdays' column and its gap: measured on the parent, which keeps its width
    // whatever the year inside it shows.
    const line = box.current?.parentElement
    if (!labelled || !line) return
    const measure = (): void => setRoom(line.clientWidth - (box.current?.firstElementChild?.getBoundingClientRect().width ?? 0) - 6)
    const watch = new ResizeObserver(measure)
    watch.observe(line)
    measure()
    return () => watch.disconnect()
  }, [labelled])
  // A cell is 10px and the gap 3px, in px as the months' columns under it are: in rem, a larger text size made each
  // cell wider than the room was measured for, and the oldest month's name was cut at the edge ("ar" for "Mar").
  const shown = labelled && room > 0 ? Math.max(8, Math.min(weeks, Math.floor((room + 3) / 13))) : weeks
  const lit = new Set(opened)
  const length = shown * 7
  const days = Array.from({ length }, (_, index) => dayjs().subtract(length - 1 - index, 'day').format('YYYY-MM-DD'))
  // Four steps, each a quarter of the busiest day, so one long day never washes the rest out to nothing.
  const most = amount ? Math.max(1, ...Object.values(amount)) : 1
  const step = (n: number): number => (n <= 0 ? 0 : Math.min(4, Math.ceil((n / most) * 4)))
  const grid = (
    <div data-days-heatmap className={`grid w-fit grid-flow-col grid-rows-7 gap-[3px] ${labelled ? '' : className}`}>
      {days.map((day) => {
        const n = amount?.[day] ?? 0
        const on = amount ? n > 0 : lit.has(day)
        const label = amount ? `${dayjs(day).format('ddd D MMM')}: ${n ? `${num(n)} ${n === 1 ? unit[0] : unit[1]}` : 'none'}` : `${dayjs(day).format('ddd D MMM')}${on ? ': opened' : ''}`
        return (
          <Tip key={day} label={label}>
            <div data-on={on || undefined} data-day={day} data-amount={amount ? n : undefined} {...(on ? { 'data-mark': '' } : {})} className="size-[10px] rounded-[2px]"
              style={{ background: inkShade(on ? (amount ? step(n) : 4) : 0) }} />
          </Tip>
        )
      })}
    </div>
  )
  if (!labelled) return grid
  // A year reads as Review's year of study does (study-stats.tsx): the weekdays down its side and the months under it,
  // in the same quiet type, so the two year charts are one chart. Rows are named by the weekday each really holds (the
  // grid starts a year back on whatever day that was).
  const rows = days.slice(0, 7).map((day) => ['Mon', 'Wed', 'Fri'].find((name) => dayjs(day).format('ddd') === name) ?? '')
  const months = Array.from({ length: shown }, (_, week) => {
    const first = dayjs(days[week * 7])
    // The first column is named only when its month has room before the next; a month begun in the last two weeks
    // has none either: its name would be cut at the edge.
    if (week === 0) return dayjs(days[21]).month() === first.month() ? first.format('MMM') : ''
    if (week > shown - 3) return ''
    return first.month() !== dayjs(days[week * 7 - 7]).month() ? first.format('MMM') : ''
  })
  return (
    // The weekdays stay in view; in a narrow window it is the oldest weeks that go past the left edge, never the names.
    <div ref={box} data-days-year data-weeks={shown} className={`grid max-w-full grid-cols-[auto_minmax(0,auto)] gap-x-1.5 text-[11px] leading-none text-muted-foreground ${className}`}>
      <div aria-hidden className="grid grid-rows-7 gap-[3px] self-start">{rows.map((name, at) => <span key={at} className="flex h-[10px] items-center">{name}</span>)}</div>
      <div className="flex min-w-0 justify-end overflow-hidden">
        <div className="grid shrink-0 gap-y-1">
          {grid}
          <div aria-hidden data-year-months className="grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${shown}, 10px)` }}>{months.map((name, week) => <span key={week} className="overflow-visible whitespace-nowrap">{name}</span>)}</div>
        </div>
      </div>
    </div>
  )
}
