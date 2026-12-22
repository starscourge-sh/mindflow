import { useEffect, useRef, useState } from 'react'
import { dayjs, dayKey } from '../../../../main/dates'
import { setSpan, spanOf, spanSaid, spanWords, taskName, touchToday, touchedDays } from '@/lib/tasks'
import { AnimatePresence, motion } from 'motion/react'
import { still } from '@/lib/motion'
import { opens } from '@/lib/room'
import { chime } from '@/lib/sound'
import { detent } from '@/lib/haptics'
import { mayCarry } from '@/lib/own-press'
import type { Task } from '@/lib/haligtree'
import { Tip } from './ui'

/**
 * Tasks that run over days (item 307), felt at a glance: a strip of days, today's column lit with a fine line down it,
 * each running task a fine rule from its first day to its last with a dot at each end, its name under it, as the Garden
 * Maintenance wall chart draws its work (ui references 3ffb79382d1b…jpg); the today line from Beamline's timeline
 * (211e61179aae…jpg), in the one accent. A day it was touched on is a filled dot on its rule, so the rule fills with the
 * days you showed up. Today shows this week; Upcoming four weeks. Nothing running: nothing drawn (the zero rule). It
 * comes and goes in a glide: its last running task put in the Bin, the strip went at once and the whole list under it
 * jumped up 94px in a frame, and came back down as hard on ⌘Z (gestures, Today, 19 Dec). It folds in the time and on
 * the curve a list row's place folds in (lib/room.ts), so the rows under it move as one.
 *
 * Stretched and moved by hand, as a calendar's bar is (the owner, 3 Dec: "a premium ... way of just dragging and
 * expanding to increase / snap to length duration or shorten"): the rule thickens under the pointer; either end is a
 * grip (↔) that stretches or shortens it, the rule itself moves it whole, each snapping a day at a time with a soft tick
 * and saying where it runs as it goes; let go and it is kept, with Undo (lib/tasks.ts setSpan). On keys, the end's ← →
 * still move its last day. Today's dot on a running rule is the touch; the name opens the task.
 */
const shift = (day: string, by: number): string => dayjs(day).add(by, 'day').format('YYYY-MM-DD')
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
  // The rule in hand: its task, what is held (an end, or the rule whole), the day it was taken at, and where it now runs.
  const [dragging, setDragging] = useState<{ id: string; hold: 'start' | 'end' | 'move'; from: string; was: { first: string; last: string }; first: string; last: string } | null>(null)
  // Let go, the rule stays where it was dropped until the saved days come back: drawn from the old days for that
  // moment, it glided back to its first place and then on to the new one (the owner, 5 Dec: "it first flashes back to
  // its original position And THEN moved"). Kept only while the task still holds the days it had before the drag.
  const [landing, setLanding] = useState<{ id: string; first: string; last: string; was: { first: string; last: string } } | null>(null)
  const landed = (task: Task): typeof landing => {
    const span = spanOf(task)
    return landing?.id === task.id && span?.first === landing.was.first && span.last === landing.was.last ? landing : null
  }
  const waiting = landing ? tasks.find((task) => task.id === landing.id) : undefined
  useEffect(() => {
    if (landing && (!waiting || !landed(waiting))) setLanding(null)
  })
  const shown = running.slice(0, most)
  const more = running.length - shown.length
  const at = (day: string): number => days.indexOf(day)
  // A day's middle, as a share of the strip's width.
  const middle = (index: number): string => `${((index + 0.5) / days.length) * 100}%`
  /** How far along the strip a rule's words start, 0 to 1. */
  const lean = (index: number, openStart: boolean): number => (openStart ? 0 : (index + 0.5) / days.length)
  const dayUnder = (x: number): string => {
    const box = strip.current!.getBoundingClientRect()
    const index = Math.max(0, Math.min(days.length - 1, Math.floor(((x - box.left) / box.width) * days.length)))
    return days[index]
  }
  const glide = still() ? '' : 'transition-[left,width] duration-200 ease-in-out'
  /** Taking hold of a rule by an end or whole: it follows the pointer a day at a time, a tick each day, kept on letting go. */
  const grab = (task: Task, span: { first: string; last: string }, hold: 'start' | 'end' | 'move'): React.HTMLAttributes<HTMLElement> => ({
    onPointerDown: (event) => {
      if (!mayCarry(event.currentTarget, event.target as Node)) return
      event.stopPropagation()
      event.currentTarget.setPointerCapture(event.pointerId)
      chime('lift')
      setDragging({ id: task.id, hold, from: dayUnder(event.clientX), was: { first: span.first, last: span.last }, first: span.first, last: span.last })
    },
    onPointerMove: (event) => {
      if (dragging?.id !== task.id || dragging.hold !== hold) return
      const by = dayjs(dayUnder(event.clientX)).diff(dayjs(dragging.from), 'day')
      const { first: was, last } = dragging.was
      const next = hold === 'move' ? { first: shift(was, by), last: shift(last, by) }
        : hold === 'end' ? { first: was, last: shift(last, by) <= was ? shift(was, 1) : shift(last, by) }
          : { first: shift(was, by) >= last ? shift(last, -1) : shift(was, by), last }
      if (next.first === dragging.first && next.last === dragging.last) return
      // A day passed: a soft tick to hear and, on a Force Touch trackpad, one to feel.
      chime('tap')
      detent()
      setDragging({ ...dragging, ...next })
    },
    onPointerUp: () => {
      if (dragging?.id !== task.id) return
      const { first: begin, last, was } = dragging
      setDragging(null)
      if (begin === was.first && last === was.last) return
      setLanding({ id: task.id, first: begin, last, was })
      setSpan(task, last, begin === was.first ? undefined : begin)
    },
    onPointerCancel: () => setDragging(null)
  })
  return (
    <AnimatePresence initial={false}>
    {running.length > 0 && (
    <motion.div key="span-strip" {...opens('1rem')}>
    <section data-span-strip={weeks === 1 ? 'week' : 'weeks'} aria-label={weeks === 1 ? 'This week' : 'The weeks ahead'} className="@container/strip list-words select-none">
      <div ref={strip} className="relative">
        {/* The days: ruled columns, today's lit, its fine line down through every rule. */}
        <div aria-hidden className="pointer-events-none absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
          {days.map((day) => (
            <span key={day} className={`border-l border-border/60 first:border-l-0 ${day === today ? 'bg-(--tt-brand-color-400)/6' : ''}`} />
          ))}
        </div>
        {at(today) >= 0 && <span aria-hidden data-span-today className={`pointer-events-none absolute bottom-0 w-px -translate-x-1/2 bg-(--tt-brand-color-400) top-10 ${weeks === 1 ? '@[19rem]/strip:top-5' : ''}`} style={{ left: middle(at(today)) }} />}
        {/* Several weeks: each week named over its seven columns, the days under it by number alone. In a narrow list by
            its first day alone, "28 Dec": four of them read "Week o..." there. */}
        {weeks > 1 && (
          <div className="relative grid" style={{ gridTemplateColumns: `repeat(${weeks}, minmax(0, 1fr))` }}>
            {Array.from({ length: weeks }, (_, n) => (
              <span key={n} className="truncate pl-1.5 text-xs font-medium leading-5 text-foreground">
                <span className="hidden @[34rem]/strip:inline">{n === 0 ? 'This week' : 'Week of '}</span><span className={n === 0 ? '@[34rem]/strip:hidden' : ''}>{monday.add(n * 7, 'day').format('D MMM')}</span>
              </span>
            ))}
          </div>
        )}
        <div className="relative grid" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
          {days.map((day) => {
            const date = dayjs(day)
            const lit = day === today
            // Four weeks in a narrow list (beside an open task): a column is some 11px, and "2122232425" ran together. There
            // only today keeps its number (beside Monday's own, "21" ran into "22"); the week's name says its first day.
            const quiet = weeks > 1 && !lit ? 'invisible @[34rem]/strip:visible' : ''
            // One week in a narrow list: every day's name stands over its number. Side by side where only some of them fit,
            // "Mon 21" broke onto two lines and "Sat 26" ran into "Sun 27" (22 Dec).
            return (
              <span key={day} data-span-day={day} className={`pb-2 text-center text-[0.6471rem] tabular-nums leading-5 ${quiet} ${lit ? 'font-semibold text-(--tt-brand-color-400)' : 'text-muted-foreground'}`}>
                {weeks === 1 && <span className="block @[19rem]/strip:inline">{date.format('ddd')} </span>}{date.format('D')}
              </span>
            )
          })}
        </div>
        {/* Each bar's place opens and shuts as the strip's own does: one more bar beside the first moved the list under it
            45px in a frame. Its room holds the gap to the next one too, so the last closes to nothing. */}
        <ul className="relative flex flex-col pb-0.5">
          <AnimatePresence initial={false}>
          {shown.map(({ task, span }) => {
            const held = dragging?.id === task.id ? dragging : null
            const place = held ?? landed(task)
            const end = place ? place.last : span.last
            const begin = place ? place.first : span.first
            const from = Math.max(0, at(begin) < 0 ? 0 : at(begin))
            const to = at(end) < 0 ? days.length - 1 : at(end)
            const openStart = begin < first
            const openEnd = end > last
            const left = openStart ? '0%' : middle(from)
            const width = `calc(${openEnd ? '100%' : middle(to)} - ${left})`
            const touched = touchedDays(task)
            const said = spanSaid(task)
            const name = taskName(task.title).text || task.title
            return (
              <motion.li key={task.id} {...opens('0rem', '2.625rem')} data-span-task={task.id} data-span-first={begin} data-span-last={end} className="group/rule relative">
                {/* The rule, its dots: an end dot at each end in view, a filled dot on each day it was touched. Under the
                    pointer it thickens into a bar to take hold of, and moves whole when dragged. */}
                <span aria-hidden className={`absolute top-1.5 h-px -translate-y-1/2 rounded-full bg-foreground/70 transition-[height,background-color] duration-150 group-hover/rule:h-[5px] group-hover/rule:bg-foreground/35 ${held ? 'h-[5px] bg-foreground/35' : ''} ${glide}`} style={{ left, width }} />
                <span data-span-move={task.id} className={`absolute top-1.5 h-4 -translate-y-1/2 touch-none ${held?.hold === 'move' ? 'cursor-grabbing' : 'cursor-grab'}`} style={{ left: `calc(${left} + 8px)`, width: `calc(${width} - 16px)` }}
                  {...grab(task, span, 'move')} />
                {!openStart && (
                  <span data-span-start={task.id} aria-hidden className={`absolute top-1.5 flex size-5 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize touch-none items-center justify-center ${glide}`} style={{ left }} {...grab(task, span, 'start')}>
                    <span className="size-[0.4118rem] rounded-full bg-foreground transition-transform duration-150 group-hover/rule:scale-[1.45]" />
                  </span>
                )}
                {days.map((day, index) => {
                  if (day < span.first || day > end || day === span.first || day === end) return null
                  return touched.includes(day) ? <span key={day} aria-hidden data-span-touched={day} className="absolute top-1.5 size-[0.2941rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-(--tt-color-text-green)" style={{ left: middle(index) }} /> : null
                })}
                {/* Today's dot on a running rule: press it to say you touched it today. */}
                {said && at(today) >= 0 && today !== end && (
                  <Tip label={touched.includes(today) ? 'Touched today: press to take it back' : 'Touched it today'}>
                    <button type="button" data-span-touch={task.id} aria-pressed={touched.includes(today)} aria-label={`Touched ${name} today`}
                      onClick={() => touchToday(task)}
                      style={{ left: middle(at(today)) }}
                      className="absolute top-1.5 flex size-4 shrink-0 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full">
                      <span className={`size-[0.5294rem] rounded-full border-[1.5px] border-(--tt-color-text-green) transition-colors duration-150 ${touched.includes(today) ? 'bg-(--tt-color-text-green)' : 'bg-background'}`} />
                    </button>
                  </Tip>
                )}
                {!openEnd && (
                  <Tip label={`Runs to ${dayjs(end).format('dddd D MMM')}: drag to change its last day`}>
                    <button type="button" data-span-end={task.id} aria-label={`${name}: last day ${dayjs(end).format('dddd D MMM')}`}
                      style={{ left: middle(to) }}
                      className={`absolute top-1.5 flex size-5 -translate-x-1/2 -translate-y-1/2 touch-none items-center justify-center rounded-full cursor-ew-resize ${dragging?.id === task.id ? '' : glide}`}
                      {...grab(task, span, 'end')}
                      onKeyDown={(event) => {
                        // On keys: ← and → move its last day, a day at a time.
                        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
                        event.preventDefault()
                        setSpan(task, dayjs(span.last).add(event.key === 'ArrowRight' ? 1 : -1, 'day').format('YYYY-MM-DD'))
                      }}>
                      <span className="size-[0.4118rem] rounded-full bg-foreground transition-transform duration-150 group-hover/rule:scale-[1.45]" />
                    </button>
                  </Tip>
                )}
                {/* Its name under the rule, from where it starts in view, and how far through it is. */}
                {/* Near the strip's right end the words lean back over the days before it, by the square of how far along it
                    starts, so they never run off the edge ("Day 1 of" on a Sunday, the owner, 6 Dec) and a rule that starts
                    early keeps its words at its start. Width at most 1/(1 + x) of the strip: with that lean it always fits.
                    As wide as its words (w-max), never the room left of its start: placed near the right end, a box sized
                    to what was left there cut "meetups" to "m." before the lean pulled it back (the owner, 20 Dec). */}
                <button type="button" data-span-name={task.id} onClick={() => (chime('open'), onPick(task.id))}
                  className={`absolute top-3 flex w-max min-w-0 cursor-pointer items-baseline gap-2 text-left text-[0.7647rem] leading-5 ${still() ? '' : 'transition-[left,transform] duration-200 ease-in-out'}`}
                  style={{ left: openStart ? '0%' : `calc(${middle(from)} - 3px)`, transform: `translateX(-${lean(from, openStart) ** 2 * 100}%)`, maxWidth: `${100 / (1 + lean(from, openStart))}%` }}>
                  {/* Under way, so its name shimmers as the app's own waits do (the owner, 4 Dec: "add the text shimmer/thinking
                      animation to the labels of the tasks here"); still with Motion off or Reduce motion. */}
                  <span data-text={name} className="private-text mf-shimmer truncate hover:underline hover:decoration-foreground/30 hover:underline-offset-2">{name}</span>
                  <span data-span-said className="shrink-0 text-xs text-muted-foreground tabular-nums">
                    {held ? `Runs ${spanWords(begin, end)} · ${dayjs(end).diff(dayjs(begin), 'day') + 1} days`
                      : said ?? (span.first > today ? `from ${dayjs(span.first).format('ddd D')}` : `${span.days} days`)}
                  </span>
                </button>
              </motion.li>
            )
          })}
          </AnimatePresence>
        </ul>
        <AnimatePresence initial={false}>
        {more > 0 && <motion.p key="more" {...opens()} data-span-more className="pb-1 text-xs text-muted-foreground">and {more} more running {weeks === 1 ? 'this week' : 'in these weeks'}</motion.p>}
        </AnimatePresence>
      </div>
    </section>
    </motion.div>
    )}
    </AnimatePresence>
  )
}
