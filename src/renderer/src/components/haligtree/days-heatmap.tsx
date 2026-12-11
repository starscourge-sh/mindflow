import { useLayoutEffect, useRef, useState } from 'react'

import { Tip } from '@/components/haligtree/ui'
import { dayjs, num } from '../../../../main/dates'
import { inkShade } from './mono-card'

/**
 * Days as a grid, oldest first and ending today: a column a week, a cell a
 * day, the weekdays down its side and the months under it. Lit on the days in
 * `opened` (the days you opened Haligtree); or, given `amount`, each day shaded
 * by how much it holds (words written), in four steps of the one ink every
 * chart uses (mono-card's INK_STEPS), and named in its tip with `unit`.
 *
 * It begins at the first day it has anything for (twelve weeks at the least,
 * `weeks` at the most), and its squares grow to fill the line, up to 22px: a
 * year begun in November was nine months of empty squares and one dense corner,
 * and twelve weeks were 84 tiny squares in one corner of a wide card (3 Dec).
 */
export function DaysHeatmap({ opened = [], amount, unit = ['word', 'words'], weeks = 12, className = '' }: { opened?: Iterable<string>; amount?: Record<string, number>; unit?: [string, string]; weeks?: number; className?: string }): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  const [room, setRoom] = useState(0)
  useLayoutEffect(() => {
    // The line it stands on, less the weekdays' column and its gap: measured on the parent, which keeps its width
    // whatever the grid inside it shows.
    const line = box.current?.parentElement
    if (!line) return
    const measure = (): void => setRoom(line.clientWidth - (box.current?.firstElementChild?.getBoundingClientRect().width ?? 0) - 6)
    const watch = new ResizeObserver(measure)
    watch.observe(line)
    measure()
    return () => watch.disconnect()
  }, [])
  const lit = new Set(opened)
  const marked = amount ? Object.keys(amount).filter((day) => amount[day] > 0) : [...lit]
  const first = marked.length ? marked.reduce((a, b) => (a < b ? a : b)) : null
  // Weeks from the first marked day to this one, so the chart is the time there is something for.
  const lived = first ? dayjs().startOf('day').diff(dayjs(first), 'week') + 1 : 0
  const span = Math.min(weeks, Math.max(12, lived))
  // A compact dot chart (the app's rule: 7 to 9px marks, 2 to 3px apart, a small radius): a cell is 9px and the gap 3px,
  // in px as the months' columns under it are. It never stretches to fill the line; spread-out squares read as filler
  // (the owner, 3 Dec, on Stats › Writing's 22px squares). As many whole weeks as fit, the newest last.
  const cell = 9
  const shown = room > 0 ? Math.max(8, Math.min(span, Math.floor((room + 3) / (cell + 3)))) : span
  const length = shown * 7
  const days = Array.from({ length }, (_, index) => dayjs().subtract(length - 1 - index, 'day').format('YYYY-MM-DD'))
  // Four steps, each a quarter of the busiest day, so one long day never washes the rest out to nothing.
  const most = amount ? Math.max(1, ...Object.values(amount)) : 1
  const step = (n: number): number => (n <= 0 ? 0 : Math.min(4, Math.ceil((n / most) * 4)))
  const radius = 2
  const grid = (
    <div data-days-heatmap className="grid w-fit grid-flow-col gap-[0.1765rem]" style={{ gridTemplateRows: `repeat(7, ${cell}px)`, gridAutoColumns: `${cell}px` }}>
      {days.map((day) => {
        const n = amount?.[day] ?? 0
        const on = amount ? n > 0 : lit.has(day)
        const label = amount ? `${dayjs(day).format('ddd D MMM')}: ${n ? `${num(n)} ${n === 1 ? unit[0] : unit[1]}` : 'none'}` : `${dayjs(day).format('ddd D MMM')}${on ? ': opened' : ''}`
        return (
          <Tip key={day} label={label}>
            <div data-on={on || undefined} data-day={day} data-amount={amount ? n : undefined} {...(on ? { 'data-mark': '' } : {})}
              style={{ width: cell, height: cell, borderRadius: radius, background: inkShade(on ? (amount ? step(n) : 4) : 0) }} />
          </Tip>
        )
      })}
    </div>
  )
  // Read as Review's year of study reads (study-stats.tsx): the weekdays down its side and the months under it, in the
  // same quiet type. Rows are named by the weekday each really holds (the grid starts on whatever day that was).
  const rows = days.slice(0, 7).map((day) => ['Mon', 'Wed', 'Fri'].find((name) => dayjs(day).format('ddd') === name) ?? '')
  // A month's name needs about 28px before the next one or the edge, or it is cut ("Iun" for "Jun").
  const named = Math.ceil(28 / (cell + 3))
  const months = Array.from({ length: shown }, (_, week) => {
    const at = dayjs(days[week * 7])
    if (week === 0) return dayjs(days[Math.min(length - 1, named * 7)]).month() === at.month() ? at.format('MMM') : ''
    if (week > shown - named) return ''
    return at.month() !== dayjs(days[week * 7 - 7]).month() ? at.format('MMM') : ''
  })
  return (
    // The weekdays stay in view; in a narrow window it is the oldest weeks that go, never the names.
    <div ref={box} data-days-year data-weeks={shown} className={`grid w-fit max-w-full grid-cols-[auto_minmax(0,auto)] gap-x-1.5 text-[0.6471rem] leading-none text-muted-foreground ${className}`}>
      <div aria-hidden className="grid gap-[0.1765rem] self-start" style={{ gridTemplateRows: `repeat(7, ${cell}px)` }}>{rows.map((name, at) => <span key={at} className="flex items-center">{name}</span>)}</div>
      <div className="flex min-w-0 overflow-hidden">
        <div className="grid shrink-0 gap-y-1">
          {grid}
          <div aria-hidden data-year-months className="grid gap-[0.1765rem]" style={{ gridTemplateColumns: `repeat(${shown}, ${cell}px)` }}>{months.map((name, week) => <span key={week} className="overflow-visible whitespace-nowrap">{name}</span>)}</div>
        </div>
      </div>
    </div>
  )
}
