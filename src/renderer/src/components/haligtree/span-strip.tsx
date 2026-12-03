import { useRef, useState } from 'react'
import { dayjs, dayKey } from '../../../../main/dates'
import { setSpan, spanOf, spanSaid, taskName, touchToday, touchedDays } from '@/lib/tasks'
import { still } from '@/lib/motion'
import { chime } from '@/lib/sound'
import type { Task } from '@/lib/haligtree'
import { Tip } from './ui'

/**
 * Tasks that run over days (item 307), felt at a glance: a strip of days, today's column lit with a fine line down it,
 * each running task a fine rule from its first day to its last with a dot at each end, its name under it, as the Garden
 * Maintenance wall chart draws its work (ui references 3ffb79382d1b…jpg); the today line from Beamline's timeline
 * (211e61179aae…jpg), in the one accent. A day it was touched on is a filled dot on its rule, so the rule fills with the
 * days you showed up. Today shows this week; Upcoming four weeks. Nothing running: nothing drawn (the zero rule).
 *
 * The end dot drags to a new last day (with Undo, lib/tasks.ts setSpan); today's dot on a running rule is the touch;
 * the name opens the task.
 */
export function SpanStrip({ tasks, weeks = 1, onPick, most = 5 }: { tasks: Task[]; weeks?: number; onPick: (id: string) => void; /** Rows drawn before "and N more". */ most?: number }): React.JSX.Element | null {
  const today = dayKey()
  const monday = dayjs(today).subtract((dayjs(today).day() + 6) % 7, 'day')
  const days = Array.from({ length: weeks * 7 }, (_, n) => monday.add(n, 'day').format('YYYY-MM-DD'))
  const [first, last] = [days[0], days[days.length - 1]]
  const running = tasks
    .filter((task) => task.status === 'open')
    .map((task) => ({ task, span: spanOf(task) }))
    .filter((one): one is { task: Task; span: NonNullable<ReturnType<typeof spanOf>> } => !!one.span && one.span.first <= last && one.span.last >= first)
    .sort((a, b) => a.span.first.localeCompare(b.span.first) || a.span.last.localeCompare(b.span.last))
  const strip = useRef<HTMLDivElement>(null)
  // The rule being stretched: its task and the last day it reaches under the pointer.
  const [dragging, setDragging] = useState<{ id: string; last: string } | null>(null)
  if (!running.length) return null
  const shown = running.slice(0, most)
  const more = running.length - shown.length
  const at = (day: string): number => days.indexOf(day)
  // A day's middle, as a share of the strip's width.
  const middle = (index: number): string => `${((index + 0.5) / days.length) * 100}%`
  const dayUnder = (x: number): string => {
    const box = strip.current!.getBoundingClientRect()
    const index = Math.max(0, Math.min(days.length - 1, Math.floor(((x - box.left) / box.width) * days.length)))
    return days[index]
  }
  const glide = still() ? '' : 'transition-[left,width] duration-200 ease-in-out'
  return (
    <section data-span-strip={weeks === 1 ? 'week' : 'weeks'} aria-label={weeks === 1 ? 'This week' : 'The weeks ahead'} className="list-words mt-4 select-none">
      <div ref={strip} className="relative">
        {/* The days: ruled columns, today's lit, its fine line down through every rule. */}
        <div aria-hidden className="pointer-events-none absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
          {days.map((day) => (
            <span key={day} className={`border-l border-border/60 first:border-l-0 ${day === today ? 'bg-(--tt-brand-color-400)/6' : ''}`} />
          ))}
        </div>
        {at(today) >= 0 && <span aria-hidden data-span-today className="pointer-events-none absolute top-5 bottom-0 w-px -translate-x-1/2 bg-(--tt-brand-color-400)" style={{ left: middle(at(today)) }} />}
        {/* Several weeks: each week named over its seven columns, the days under it by number alone. */}
        {weeks > 1 && (
          <div className="relative grid" style={{ gridTemplateColumns: `repeat(${weeks}, minmax(0, 1fr))` }}>
            {Array.from({ length: weeks }, (_, n) => (
              <span key={n} className="truncate pl-1.5 text-xs font-medium leading-5 text-foreground">{n === 0 ? 'This week' : `Week of ${monday.add(n * 7, 'day').format('D MMM')}`}</span>
            ))}
          </div>
        )}
        <div className="relative grid" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
          {days.map((day) => {
            const date = dayjs(day)
            const lit = day === today
            return (
              <span key={day} data-span-day={day} className={`pb-2 text-center text-[11px] tabular-nums leading-5 ${lit ? 'font-semibold text-(--tt-brand-color-400)' : 'text-muted-foreground'}`}>
                {weeks === 1 ? `${date.format('ddd')} ${date.format('D')}` : date.format('D')}
              </span>
            )
          })}
        </div>
        <ul className="relative flex flex-col gap-1.5 pb-2">
          {shown.map(({ task, span }) => {
            const end = dragging?.id === task.id ? dragging.last : span.last
            const from = Math.max(0, at(span.first) < 0 ? 0 : at(span.first))
            const to = at(end) < 0 ? days.length - 1 : at(end)
            const openStart = span.first < first
            const openEnd = end > last
            const left = openStart ? '0%' : middle(from)
            const width = `calc(${openEnd ? '100%' : middle(to)} - ${left})`
            const touched = touchedDays(task)
            const said = spanSaid(task)
            const name = taskName(task.title).text || task.title
            return (
              <li key={task.id} data-span-task={task.id} data-span-first={span.first} data-span-last={end} className="relative h-9">
                {/* The rule, its dots: an end dot at each end in view, a filled dot on each day it was touched. */}
                <span aria-hidden className={`absolute top-1.5 h-px bg-foreground/70 ${glide}`} style={{ left, width }} />
                {!openStart && <span aria-hidden className={`absolute top-1.5 size-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground ${glide}`} style={{ left }} />}
                {days.map((day, index) => {
                  if (day < span.first || day > end || day === span.first || day === end) return null
                  return touched.includes(day) ? <span key={day} aria-hidden data-span-touched={day} className="absolute top-1.5 size-[5px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-(--tt-color-text-green)" style={{ left: middle(index) }} /> : null
                })}
                {/* Today's dot on a running rule: press it to say you touched it today. */}
                {said && at(today) >= 0 && today !== end && (
                  <Tip label={touched.includes(today) ? 'Touched today: press to take it back' : 'Touched it today'}>
                    <button type="button" data-span-touch={task.id} aria-pressed={touched.includes(today)} aria-label={`Touched ${name} today`}
                      onClick={() => touchToday(task)}
                      style={{ left: middle(at(today)) }}
                      className="absolute top-1.5 flex size-4 shrink-0 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full">
                      <span className={`size-[9px] rounded-full border-[1.5px] border-(--tt-color-text-green) transition-colors duration-150 ${touched.includes(today) ? 'bg-(--tt-color-text-green)' : 'bg-background'}`} />
                    </button>
                  </Tip>
                )}
                {!openEnd && (
                  <Tip label={`Runs to ${dayjs(end).format('dddd D MMM')}: drag to change its last day`}>
                    <button type="button" data-span-end={task.id} aria-label={`${name}: last day ${dayjs(end).format('dddd D MMM')}`}
                      style={{ left: middle(to) }}
                      className={`absolute top-1.5 flex size-5 -translate-x-1/2 -translate-y-1/2 touch-none items-center justify-center rounded-full ${dragging?.id === task.id ? 'cursor-grabbing' : 'cursor-pointer'} ${dragging?.id === task.id ? '' : glide}`}
                      onPointerDown={(event) => {
                        event.currentTarget.setPointerCapture(event.pointerId)
                        chime('lift')
                        setDragging({ id: task.id, last: span.last })
                      }}
                      onPointerMove={(event) => {
                        if (dragging?.id !== task.id) return
                        const day = dayUnder(event.clientX)
                        const next = day <= span.first ? dayjs(span.first).add(1, 'day').format('YYYY-MM-DD') : day
                        if (next !== dragging.last) setDragging({ id: task.id, last: next })
                      }}
                      onPointerUp={() => {
                        if (dragging?.id !== task.id) return
                        const next = dragging.last
                        setDragging(null)
                        if (next !== span.last) setSpan(task, next)
                      }}
                      onPointerCancel={() => setDragging(null)}
                      onKeyDown={(event) => {
                        // On keys: ← and → move its last day, a day at a time.
                        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
                        event.preventDefault()
                        setSpan(task, dayjs(span.last).add(event.key === 'ArrowRight' ? 1 : -1, 'day').format('YYYY-MM-DD'))
                      }}>
                      <span className="size-[7px] rounded-full bg-foreground transition-transform duration-150 group-hover:scale-125" />
                    </button>
                  </Tip>
                )}
                {/* Its name under the rule, from where it starts in view, and how far through it is. */}
                <button type="button" data-span-name={task.id} onClick={() => (chime('open'), onPick(task.id))}
                  className={`absolute top-3 flex max-w-full min-w-0 cursor-pointer items-baseline gap-2 text-left text-[13px] leading-5 ${glide}`}
                  style={{ left: openStart ? '0%' : `calc(${middle(from)} - 3px)`, maxWidth: `calc(100% - ${openStart ? '0%' : middle(from)})` }}>
                  <span className="private-text truncate text-foreground hover:underline hover:decoration-foreground/30 hover:underline-offset-2">{name}</span>
                  <span data-span-said className="shrink-0 text-xs text-muted-foreground tabular-nums">
                    {said ?? (span.first > today ? `from ${dayjs(span.first).format('ddd D')}` : `${span.days} days`)}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
        {more > 0 && <p data-span-more className="pb-1 text-xs text-muted-foreground">and {more} more running {weeks === 1 ? 'this week' : 'in these weeks'}</p>}
      </div>
    </section>
  )
}
