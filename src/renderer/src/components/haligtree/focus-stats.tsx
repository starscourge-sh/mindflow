import { Fragment, useState, type ReactNode } from 'react'
import { useReading } from '@/lib/reads-in'

import { call, unloaded, useLive, haligtree, when } from '@/lib/haligtree'
import { chime } from '@/lib/sound'
import { cn } from '@/lib/cn'
import { streaks, type FocusStats, type Outcome, type TaskFocus } from '../../../../main/focus-numbers'
import { dated, dayjs, hourWords, howLong, num, plural } from '../../../../main/dates'
import { moment, short } from '@/lib/clock'
import { Chips } from './display'
import { ActivityHeatmap } from './activity-heatmap'
import { Fades, Island, Rolling, Tags, Tip } from './ui'
import { RowMenu } from './row-menu'
import { taskMenu, useTaskNow } from './tasks-view'
import { DOT_IN_MARGIN, SessionDot, useTaskTime } from './task-time'
import { taskName } from '@/lib/tasks'
import type { Task } from '@/lib/haligtree'
import { N, Section } from './stats-view'
import { TONES } from './mono-card'
import { quoted } from '../../../../main/clip'
import { SiteIcon, bySite, sentAwaySince, siteSaid, timesSaid, type SentAway } from './site-block-field'

/**
 * How focus sessions went, in two places: on a task's panel (how many, how
 * long, the last one, how they ended, a small row of bars) and in Stats (time
 * a day or a week, the streak, the usual length, the best time of day, how
 * sessions end, breaks, and where the time went). Worked out in
 * main/focus-numbers.ts; read here as it changes.
 */

/** Time, said the way a person says it: 25 min, 11 h 20 min, 2,300 h; a session cut short is "Under a minute", never "0 min". */
export const timeSaid = (minutes: number): string => (Math.round(minutes) < 1 ? 'Under a minute' : howLong(minutes))

/** One colour a way a session can end: the theme's own accent, a paler one, and the page's line colour. */
/**
 * Every focus chart in the one ink of the app's charts (mono-card): full, and two lighter tones that still pass 3:1
 * on the card, so a part reads by its tone and its name in the key, never by a colour alone.
 */
const INK = 'var(--foreground)'
const INK_MID = `color-mix(in oklab, var(--foreground) ${TONES[1] * 100}%, transparent)`
const INK_LOW = `color-mix(in oklab, var(--foreground) ${TONES[2] * 100}%, transparent)`
/** What is not data (a day with none): faint. */
const INK_NONE = 'color-mix(in oklab, var(--foreground) 10%, transparent)'
const TINT: Record<Outcome, string> = { finished: INK, early: INK_MID, abandoned: INK_LOW }
// “Finished”, never “ran its full length”: said beside a task's time 34 min past its plan, it read as a contradiction (the owner, 13 Dec).
const SAID: Record<Outcome, string> = { finished: 'finished', early: 'ended early', abandoned: 'abandoned' }

/**
 * A row of bars, bottom-aligned, each with its own tip; an empty one keeps a
 * stub so the day is still there. `peak` labels the tallest bar with how much
 * it stands for, so the heights read without pointing at each one; with
 * `every`, each bar that has any wears its own (a short row: weeks, months).
 */
export function Bars({ values, tips, tint, className, highlight, peak, every, ends }: { values: number[]; tips: string[]; tint?: (index: number) => string; className?: string; highlight?: number; peak?: (value: number) => string; every?: boolean; ends?: [string, string] }): React.JSX.Element {
  const max = Math.max(1, ...values)
  const top = values.indexOf(Math.max(...values))
  const at = ((top + 0.5) / Math.max(1, values.length)) * 100
  return (
    <div className={cn('relative', peak && values[top] > 0 && 'pt-5')}>
    {peak && !every && values[top] > 0 && (
      <span data-focus-peak className="pointer-events-none absolute top-0 text-xs font-medium whitespace-nowrap text-foreground tabular-nums"
        style={{ left: `${at}%`, transform: `translateX(${at < 12 ? '-10%' : at > 88 ? '-90%' : '-50%'})` }}><Fades by={`${top} ${values[top]}`}>{peak(values[top])}</Fades></span>
    )}
    <div data-focus-bars data-chart="focus-bars" className={cn('flex items-end gap-[0.1765rem]', className)}>
      {values.map((value, index) => (
        <Tip key={index} label={tips[index]}>
          {/* Full height, scaled from the foot: a change grows on the compositor, not by laying the row out again each frame. */}
          {/* A pill of the ink, round at both ends, at most 10 px wide so a short row never turns into blocks; a day with none keeps a faint stub. */}
          <div className="relative flex h-full flex-1 items-end justify-center">
            {every && peak && value > 0 && (
              <span data-bar-label className="pointer-events-none absolute left-1/2 -translate-x-1/2 text-xs font-medium whitespace-nowrap text-foreground tabular-nums"
                style={{ bottom: `calc(max(6px, ${(value / max) * 100}%) + 4px)` }}><Fades>{peak(value)}</Fades></span>
            )}
            <div {...(value ? { 'data-mark': '' } : {})}
              className="w-full max-w-2.5 rounded-none transition-[height] duration-240"
              style={{
                height: value ? `max(6px, ${(value / max) * 100}%)` : '2px',
                background: value ? (tint?.(index) ?? INK) : INK_NONE,
                opacity: highlight === undefined || highlight === index || !value ? 1 : 0.72
              }}
            />
          </div>
        </Tip>
      ))}
    </div>
    {/* Which bar is which, under them: the first and the last named, as a chart's axis is (the owner, 14 Dec: five bars
        with nothing under them could not be read). */}
    {ends && (
      <div data-bars-axis className="mt-1 flex justify-between gap-2 text-xs text-muted-foreground tabular-nums">
        <Fades className="truncate">{ends[0]}</Fades>
        <Fades className="shrink-0">{ends[1]}</Fades>
      </div>
    )}
    </div>
  )
}

/** The legend of how sessions end: a mark, the words, the count. */
function Ends({ counts, className }: { counts: Record<Outcome, number>; className?: string }): React.JSX.Element {
  return (
    <p className={cn('flex flex-wrap gap-x-4 gap-y-1', className)}>
      {(['finished', 'early', 'abandoned'] as const).filter((one) => counts[one]).map((one) => (
        <span key={one} className="inline-flex items-center gap-1.5 text-foreground">
          <span className="size-2.5 shrink-0 rounded-[2px]" style={{ background: TINT[one] }} />
          <strong className="font-semibold tabular-nums"><Rolling text={counts[one]} /></strong> {one === 'finished' ? 'finished' : SAID[one]}
        </span>
      ))}
    </p>
  )
}

/**
 * A task's time against its plan, as one bar: the planned part, and past its end the time over in a stronger colour
 * (orange, as its row's time turns once it is over), each part named under it once. Short of the plan, the time fills
 * the plan's track and the rest is said as left.
 */
function PlanBar({ minutes, estimate }: { minutes: number; estimate: number }): React.JSX.Element {
  const over = minutes > estimate
  const whole = Math.max(minutes, estimate)
  const plan = (estimate / whole) * 100
  const done = (Math.min(minutes, estimate) / whole) * 100
  const orange = 'var(--tt-color-text-orange)'
  return (
    <div data-plan-bar data-over={over || undefined} className="space-y-1 pt-1">
      <div className="flex h-2 overflow-hidden rounded-full" style={{ background: INK_NONE }}>
        <div data-mark="" className="h-full" style={{ width: `${done}%`, background: over ? INK_MID : INK }} />
        {over && <div data-mark="" data-plan-over className="h-full" style={{ width: `${100 - plan}%`, background: orange }} />}
      </div>
      <div className="flex gap-2 text-xs tabular-nums">
        {over ? (
          <>
            <span className="min-w-fit shrink text-right text-muted-foreground" style={{ width: `${plan}%` }}>{timeSaid(estimate)} planned</span>
            <span className="ml-auto shrink-0 font-medium" style={{ color: orange }}>{timeSaid(minutes - estimate)} over</span>
          </>
        ) : (
          <span className="ml-auto text-muted-foreground">{minutes === estimate ? `Right on the ${timeSaid(estimate)} planned` : `${timeSaid(estimate - minutes)} left of ${timeSaid(estimate)}`}</span>
        )}
      </div>
    </div>
  )
}

/**
 * On a task's panel, under Sessions: what its sessions came to. Nothing until
 * the first one ends; the first says so plainly; from the second, the bars.
 */
export function TaskFocusNumbers({ taskId, estimate }: { taskId: string; estimate?: number | null }): React.JSX.Element | null {
  const focus = useLive(() => call<TaskFocus>('focus:task', taskId), null as TaskFocus | null, [taskId])
  // The number its row says in every list, the whole minutes of a session running on it among them (task-time.tsx):
  // a row and its page never say two times.
  const spent = useTaskTime().of(taskId)
  if (!focus || !focus.recent.length) return null
  const minutes = spent?.minutes ?? focus.minutes
  const sessions = spent?.sessions ?? focus.sessions
  const ran = focus.finished + focus.early + focus.abandoned
  const first = focus.recent.length === 1
  return (
    <Island compact title="Focus so far">
      <div data-task-focus className="space-y-2 px-2 py-2">
        {/* The time once, large, with its count of sessions; the plan as a bar under it, not a sentence saying the time
            again; the first session's day in one line (the owner, 13 Dec: "looks like just text vomit"). From the second
            session on, the bars simply appear. */}
        <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span className="text-2xl leading-none font-semibold tracking-tight text-foreground tabular-nums"><Rolling text={!minutes && sessions ? 'Under a minute' : timeSaid(minutes)} /></span>
          <span className="whitespace-nowrap text-control text-muted-foreground">{sessions ? plural(sessions, 'session', 'sessions') : 'kept so far'}</span>
        </p>
        {!!estimate && <PlanBar minutes={minutes} estimate={estimate} />}
        {first ? (
          <p data-focus-last className="text-control leading-snug text-foreground">{when(focus.lastAt!, false)}</p>
        ) : (
          <>
            <Bars
              className="h-10"
              values={focus.recent.map((one) => Math.max(1, one.minutes))}
              tips={focus.recent.map((one) => `${timeSaid(one.minutes)}, ${SAID[one.outcome]} · ${moment(one.at)}`)}
              tint={(index) => TINT[focus.recent[index].outcome]}
              peak={timeSaid}
              ends={[short(focus.recent[0].at, false), short(focus.recent[focus.recent.length - 1].at, false)]}
            />
            <p className="text-control leading-snug text-foreground">
              <strong className="font-semibold">Last session</strong> {when(focus.lastAt!, false)}
            </p>
            <Ends counts={{ finished: focus.finished, early: focus.early, abandoned: focus.abandoned }} className="text-control" />
            <p className="text-xs text-muted-foreground">One bar a session{ran > focus.recent.length && `, the last ${num(focus.recent.length)} of ${num(ran)}`}.</p>
          </>
        )}
      </div>
    </Island>
  )
}

/** A number set large over its words, three to a row. */
function Tile({ value, label, note }: { value: ReactNode; label: string; note?: ReactNode }): React.JSX.Element {
  return (
    <div className="min-w-0 rounded-lg bg-accent/40 px-3 py-2.5">
      <p className="text-[1.375rem] leading-tight font-semibold tracking-tight text-foreground tabular-nums">{value}</p>
      <p className="text-sm text-foreground">{label}</p>
      {note && <p className="mt-0.5 text-xs leading-snug">{note}</p>}
    </div>
  )
}

/** An hour said as a person says it (main/dates.ts hourWords). */
export const hourSaid = hourWords

/**
 * Stats' focus sections: the time, a day or a week at a glance; how sessions
 * end and when you work best; where the time went. With none yet, one
 * section that says what will be here and how to start.
 */
export function FocusSections(): React.JSX.Element | null {
  const focus = useLive(() => call<FocusStats>('focus:stats'), null as FocusStats | null)
  const [span, setSpan] = useState<'days' | 'weeks'>('days')
  // Where the focus went: each task opens, and right-clicks with its own menu, as in every list.
  const tasks = useLive(haligtree.tasks, [] as Task[])
  const taskNow = useTaskNow()
  // The session running on a task, for its dot in the lists of tasks here (each row says its own time already).
  const taskTime = useTaskTime()
  // Stats is drawn once every section's read is in (lib/reads-in.tsx), never a section popping in between two others.
  useReading(!focus || unloaded(tasks))
  if (!focus) return null
  const openTask = (id: string): void => (chime('open'), window.api.openInHome('task', id))
  const ran = focus.outcomes.finished + focus.outcomes.early + focus.outcomes.abandoned

  if (!focus.total.sessions && !ran)
    return (
      <Section title="Focus">
        <p data-focus-empty className="text-foreground">
          <strong className="font-semibold">No focus sessions yet.</strong> Open a task and choose “Start a focus session”. From the first one, this shows how long you focus each day, your streak, and when you work best.
        </p>
      </Section>
    )

  const days = span === 'days'
  const values = days ? focus.days.map((one) => one.minutes) : focus.weeks.map((one) => one.minutes)
  const tips = days
    ? focus.days.map((one, index) => `${index === 27 ? 'Today' : dated(one.day, 'ddd D MMM')} · ${one.minutes ? `${timeSaid(one.minutes)}, ${plural(one.sessions, 'session', 'sessions')}` : 'no focus'}`)
    : focus.weeks.map((one, index) => `${index === 11 ? 'This week' : `Week of ${dated(one.start)}`} · ${one.minutes ? timeSaid(one.minutes) : 'no focus'}`)
  const change = focus.weekBefore ? Math.round(((focus.week - focus.weekBefore) / focus.weekBefore) * 100) : null
  const finishedShare = ran ? Math.round((focus.outcomes.finished / ran) * 100) : 0
  const peak = Math.max(1, ...focus.hours)
  const first = focus.total.sessions <= 1

  return (
    <>
      {/* At the foot of the Month page: the four weeks its chart draws, never a week's figure over a month's page. */}
      <Section title="Focus" big={{ value: timeSaid(focus.days.reduce((sum, one) => sum + one.minutes, 0)), label: 'of focus in the last four weeks' }}>
        <div data-focus-chart>
          <div className="mb-2 flex items-center justify-between gap-3">
            <Fades className="text-sm text-foreground">{days ? 'Each day, the last four weeks' : 'Each week, the last twelve'}</Fades>
            <Chips options={[{ id: 'days', label: 'Days' }, { id: 'weeks', label: 'Weeks' }]} on={(id) => id === span} pick={(id) => (chime('tap'), setSpan(id as 'days' | 'weeks'))} className="" />
          </div>
          <Bars className="h-24" values={values} tips={tips} highlight={values.length - 1} peak={timeSaid} />
          <div className="mt-1.5 flex justify-between text-xs tabular-nums">
            <Fades>{days ? dated(focus.days[0].day) : dated(focus.weeks[0].start)}</Fades>
            <Fades>{days ? 'Today' : 'This week'}</Fades>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-2 @[40rem]/page:grid-cols-3">
          {/* A run of none is left out (work list 311); the best time of day is its own section below, not a tile here too. */}
          {focus.streak.now > 0 && <Tile value={<Rolling text={plural(focus.streak.now, 'day', 'days')} />} label="in a row, so far" note={focus.streak.best > 1 ? <>Longest run: <N>{plural(focus.streak.best, 'day', 'days')}</N></> : undefined} />}
          <Tile value={<Rolling text={timeSaid(focus.average)} />} label="a session, on average" note={focus.longest > focus.average ? <>Longest: <N>{timeSaid(focus.longest)}</N></> : undefined} />
        </div>
        <p>
          {first ? (
            <><strong className="font-semibold text-foreground">Your first session is in.</strong> From the next one, this compares each day and week with the one before.</>
          ) : (
            <>
              {focus.today ? <>Today so far, <N>{timeSaid(focus.today)}</N>. </> : ''}The last seven days came to <N>{timeSaid(focus.week)}</N>, the seven before them to <N>{timeSaid(focus.weekBefore)}</N>
              {change === null || change === 0 ? '.' : <>, so this week is {change > 0 ? 'up' : 'down'} <N>{`${Math.abs(change)}%`}</N>.</>}{' '}
              <N>{timeSaid(focus.total.minutes)}</N> in <N>{plural(focus.total.sessions, 'session', 'sessions')}</N> since {dayjs(focus.total.since).format('D MMMM YYYY')}.
            </>
          )}
        </p>
      </Section>

      {ran > 0 && (
        <Section title="How sessions end" big={{ value: `${finishedShare}%`, label: 'ran their full length' }}>
          <div data-focus-ends data-chart="focus-ends" className="flex h-2.5 gap-[2px] overflow-hidden rounded-none">
            {(['finished', 'early', 'abandoned'] as const).filter((one) => focus.outcomes[one]).map((one) => (
              <div key={one} data-mark style={{ width: `${(focus.outcomes[one] / ran) * 100}%`, background: TINT[one] }} />
            ))}
          </div>
          <Ends counts={focus.outcomes} />
          <p>
            Of <N>{plural(ran, 'session', 'sessions')}</N> in the last 12 weeks, <N>{focus.outcomes.finished}</N> ran as long as you planned.
            {focus.outcomes.early ? <> <N>{focus.outcomes.early}</N> ended early, which still counts as focus.</> : ''}
            {focus.outcomes.abandoned ? <> <N>{focus.outcomes.abandoned}</N> {focus.outcomes.abandoned === 1 ? 'was' : 'were'} abandoned and count in no total.</> : ''}
          </p>
          {(focus.breaks.n > 0 || focus.pauses.sessions > 0) && <p>
            {focus.breaks.n ? <>You took <N>{plural(focus.breaks.n, 'break', 'breaks')}</N>, <N>{timeSaid(focus.breaks.minutes)}</N> in all. </> : null}
            {focus.pauses.sessions ? <>You paused <N>{plural(focus.pauses.sessions, 'session', 'sessions')}</N>, for <N>{timeSaid(focus.pauses.minutes)}</N>.</> : null}
          </p>}
        </Section>
      )}

      <SitesKeptOff />

      {focus.sessions >= 3 && focus.best && (
        <Section title="When you focus" big={{ value: `Around ${hourSaid(focus.best.hour)}`, label: 'when most of your focus falls, the last 12 weeks' }}>
          <div>
            <Bars className="h-14" values={focus.hours} tips={focus.hours.map((n, hour) => `${hourSaid(hour)} · ${n ? timeSaid(n) : 'none'}`)} highlight={focus.hours.indexOf(peak)} peak={timeSaid} />
            <div className="mt-1.5 flex justify-between text-xs">{/* The hours as "When you capture" names them, never a clock's 00 and 23. */}{[0, 6, 12, 18, 23].map((hour) => <span key={hour}>{hourSaid(hour)}</span>)}</div>
          </div>
        </Section>
      )}

      {focus.top.length > 0 && (
        <Section title="Where your focus went" big={{ value: timeSaid(focus.top[0].minutes), label: `on ${quoted(taskName(focus.top[0].title).text, 80)}` }}>
          <div data-focus-top className="space-y-2.5">
            {focus.top.map((one) => {
              const task = tasks.find((t) => t.id === one.taskId)
              return (
              <RowMenu key={one.taskId} items={!task ? [] : taskMenu(task, { open: () => openTask(task.id), now: taskNow })}>
              <div className="relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 text-sm">
                <SessionDot id={one.taskId} time={taskTime} className={`${DOT_IN_MARGIN} top-0 h-6`} />
                <button type="button" onClick={() => openTask(one.taskId)} className="flex min-h-6 min-w-0 items-center gap-1.5 text-left text-foreground hover:underline decoration-foreground/30 underline-offset-2">
                  <span dir="auto" className="truncate">{taskName(one.title).text}</span>
                  <Tags tags={taskName(one.title).tags} />
                </button>
                <span className="text-right tabular-nums text-foreground"><strong className="font-semibold">{timeSaid(one.minutes)}</strong> · {plural(one.sessions, 'session', 'sessions')}</span>
                <span className="col-span-2 h-1.5">
                  <span data-mark className="block h-full min-w-1.5 rounded-none" style={{ width: `${Math.max(2, (one.minutes / focus.top[0].minutes) * 100)}%`, background: INK }} />
                </span>
              </div>
              </RowMenu>
              )
            })}
          </div>
          <p>Your tasks with the most focus in the last 12 weeks.</p>
        </Section>
      )}

      {/* Left out when it would list the same tasks as "Where your focus went" (work list 303: the same three tasks twice). */}
      {focus.taskTimes.tasks.length > 0 && focus.taskTimes.tasks.some((one) => !focus.top.some((top) => top.taskId === one.taskId)) && (() => {
        const most = Math.max(focus.taskTimes.average, ...focus.taskTimes.tasks.map((one) => one.minutes))
        const grew = focus.taskTimes.tasks.filter((one) => one.grew).length
        return (
          <Section title="How long each task took" big={{ value: timeSaid(focus.taskTimes.average), label: 'a task, on average' }}>
            {/* One bar a task, the average a line down them all; a task whose sessions got longer says so in words beside it. */}
            <div data-task-times className="relative space-y-2.5">
              {focus.taskTimes.tasks.map((one) => (
                <div key={one.taskId} data-task-time={one.taskId} className="relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 text-sm">
                  <SessionDot id={one.taskId} time={taskTime} className={`${DOT_IN_MARGIN} top-0 h-6`} />
                  <button type="button" onClick={() => openTask(one.taskId)} className="flex min-h-6 min-w-0 items-center gap-1.5 text-left text-foreground hover:underline decoration-foreground/30 underline-offset-2">
                    <span dir="auto" className="truncate">{taskName(one.title).text}</span>
                  </button>
                  <span className="text-right tabular-nums text-foreground">
                    <strong className="font-semibold">{timeSaid(one.minutes)}</strong>
                    {one.grew && <span data-grew className="ml-2 font-medium text-foreground">Grew: {timeSaid(one.first)} to {timeSaid(one.last)} a session</span>}
                  </span>
                  <span className="relative col-span-2 h-2">
                    <span data-mark className="block h-full min-w-2 rounded-none" style={{ width: `${Math.max(2, (one.minutes / most) * 100)}%`, background: one.minutes > focus.taskTimes.average ? INK : INK_LOW }} />
                    <span aria-hidden className="absolute -top-1 -bottom-1 w-0.5 rounded-none bg-foreground/70" style={{ left: `${(focus.taskTimes.average / most) * 100}%` }} />
                  </span>
                </div>
              ))}
            </div>
            {/* Said by where a bar ends and by its tone: past the average in the full ink, under it lighter. */}
            <p className="text-foreground">The line is the average: a bar past it took longer, and is drawn deeper{grew ? `; ${plural(grew, 'task', 'tasks')} grew, each session longer than the first` : ''}.</p>
          </Section>
        )
      })()}
    </>
  )
}

/**
 * The sites focus sessions sent away (site-block.ts keeps how often, per
 * session): the last eight weeks or six months as bars, each wearing its
 * count, then this week's or this month's sites ranked, each with its own
 * picture and its count, and one line saying it. Nothing until a session
 * first sends one away; a period with none says so.
 */
function SitesKeptOff(): React.JSX.Element | null {
  // Months first: this sits at the foot of the Month page; Weeks is a press away.
  const [span, setSpan] = useState<'weeks' | 'months'>('months')
  // From the earlier of eight weeks and six months back, so the switch reads nothing more.
  const since = dayjs().startOf('month').subtract(5, 'month').startOf('week').subtract(1, 'week')
  const rows = useLive(() => sentAwaySince(since.toISOString()), null as SentAway[] | null, [since.format('YYYY-MM-DD')])
  useReading(!rows)
  if (!rows?.length) return null
  const weeks = span === 'weeks'
  const unit = weeks ? 'week' : 'month'
  const count = weeks ? 8 : 6
  const periods = Array.from({ length: count }, (_, i) => dayjs().startOf(unit).subtract(count - 1 - i, unit))
  const sums = periods.map((start) => bySite(rows, start.toISOString(), start.add(1, unit).toISOString()))
  const totals = sums.map((sites) => sites.reduce((n, one) => n + one.count, 0))
  const now = sums[count - 1]
  const [total, before] = [totals[count - 1], totals[count - 2]]
  const name = `this ${unit}`
  const label = (i: number): string => (i === count - 1 ? `This ${unit}` : weeks ? `Week of ${dated(periods[i])}` : periods[i].format('MMMM YYYY'))
  const most = Math.max(1, ...now.map((one) => one.count))
  return (
    <Section title="Sites it kept you off" big={{ value: num(total), label: `${total === 1 ? 'time' : 'times'} a site was sent away ${name}` }}>
      <div data-sites-chart data-chart="sites">
        <div className="mb-2 flex items-center justify-between gap-3">
          <Fades className="text-sm text-foreground">{weeks ? 'Each week, the last eight' : 'Each month, the last six'}</Fades>
          <Chips options={[{ id: 'weeks', label: 'Weeks' }, { id: 'months', label: 'Months' }]} on={(id) => id === span} pick={(id) => (chime('tap'), setSpan(id as 'weeks' | 'months'))} className="" />
        </div>
        <Bars className="h-16" values={totals} tips={totals.map((n, i) => `${label(i)} · ${n ? sums[i].map((one) => `${siteSaid(one.site)} ${timesSaid(one.count)}`).join(', ') : 'none sent away'}`)} highlight={count - 1} peak={num} every />
        <div className="mt-1.5 flex justify-between text-xs tabular-nums">
          <Fades>{weeks ? `Week of ${dated(periods[0])}` : periods[0].format('MMMM')}</Fades>
          <Fades>{`This ${unit}`}</Fades>
        </div>
      </div>
      {now.length > 0 && (
        <div data-sites-ranked className="space-y-2">
          {now.slice(0, 5).map((one) => (
            <div key={one.site} data-site-row={one.site} className="flex items-center gap-3 text-sm">
              <SiteIcon site={one.site} size={16} />
              <span className="w-40 min-w-0 truncate text-foreground">{siteSaid(one.site)}</span>
              <span className="h-1.5 flex-1"><span data-mark className="block h-full min-w-1.5 rounded-none" style={{ width: `${(one.count / most) * 100}%`, background: INK }} /></span>
              <span className="min-w-16 shrink-0 text-right font-semibold text-foreground tabular-nums"><Fades>{timesSaid(one.count)}</Fades></span>
            </div>
          ))}
        </div>
      )}
      <p data-sites-said className="text-foreground"><Fades>
        {now.length
          ? <>{weeks ? 'This week' : 'This month'} it kept you off {now.slice(0, 3).map((one, i, all) => <span key={one.site}><strong className="font-semibold">{siteSaid(one.site)}</strong> {timesSaid(one.count)}{i < all.length - 2 ? ', ' : i === all.length - 2 ? ' and ' : ''}</span>)}{now.length > 3 ? `, and ${plural(now.length - 3, 'more site', 'more sites')}` : ''}.</>
          : <>Nothing was sent away {name}.</>}
        {' '}{before ? <>The {unit} before, <N>{plural(before, 'time', 'times')}</N>.</> : `None the ${unit} before.`}
      </Fades></p>
    </Section>
  )
}

/**
 * A routine's own numbers, over its History on the task's panel: how many
 * times it was done, the run of days (for a daily one), and the last four
 * weeks as a row of squares, a filled one for each day it was done.
 */
/** Weeks (or months) in a row with at least one tick, the one going and the longest: a habit kept on its days. */
const runsOf = (days: Set<string>, unit: 'week' | 'month'): { now: number; best: number } => {
  const keys = new Set([...days].map((day) => dayjs(day).startOf(unit).format('YYYY-MM-DD')))
  let best = 0
  for (const key of keys) {
    if (keys.has(dayjs(key).subtract(1, unit).startOf(unit).format('YYYY-MM-DD'))) continue
    let run = 1
    while (keys.has(dayjs(key).add(run, unit).startOf(unit).format('YYYY-MM-DD'))) run++
    best = Math.max(best, run)
  }
  // The run going: this week (or month) counts once ticked, and an untouched one still in progress does not break it.
  const at = (back: number): string => dayjs().subtract(back, unit).startOf(unit).format('YYYY-MM-DD')
  let now = 0
  for (let back = keys.has(at(0)) ? 0 : 1; keys.has(at(back)); back++) now++
  return { now, best }
}

/**
 * A repeating task's record, kept as a habit is (the owner, 20 Dec, "fix and implement": "a habit's streak barely shows";
 * the last four weeks were a row of 28 squares): how often, the run going in the rule's own unit (days for a daily task,
 * weeks for one on named days or weekly, months for a monthly one), and every day you did it as the year's grid of days
 * goals, Review and Writing use (ActivityHeatmap), not a second chart.
 */
export function RoutineNumbers({ done, recurrence }: { done: { at: string }[]; recurrence: string | null }): React.JSX.Element | null {
  if (!done.length) return null
  const amount: Record<string, number> = {}
  for (const one of done) {
    const day = dayjs(one.at).format('YYYY-MM-DD')
    amount[day] = (amount[day] ?? 0) + 1
  }
  const days = new Set(Object.keys(amount))
  const rule = recurrence ?? ''
  // Months before named days ("every month" starts like Monday); a weekday task counts in weeks, since its weekend gap
  // would break a count of days; "every 2 weeks" or "every 3 days" has no run of its own unit to count.
  const unit: 'day' | 'week' | 'month' | null = /\bevery!?\s*(month|last\s)\b/i.test(rule) ? 'month'
    : /\bevery!?\s*day\b|\bdaily\b/i.test(rule) ? 'day'
    : /\bevery!?\s*(weekday|week|(mon|tue|wed|thu|fri|sat|sun)[a-z]*)\b/i.test(rule) ? 'week' : null
  const run = unit === 'day' ? streaks(days, dayjs().format('YYYY-MM-DD')) : unit ? runsOf(days, unit) : null
  const month = done.filter((one) => dayjs(one.at).isAfter(dayjs().subtract(30, 'day'))).length
  const each: [string, string] = unit === 'week' ? ['week', 'weeks'] : unit === 'month' ? ['month', 'months'] : ['day', 'days']
  return (
    <Island compact title="Done so far">
      <div data-routine-numbers className="space-y-2 px-2 py-2">
        <p className="flex items-baseline gap-2">
          <span className="text-2xl leading-none font-semibold tracking-tight text-foreground tabular-nums"><Rolling text={done.length === 1 ? 'Once' : `${num(done.length)} times`} /></span>
          <span className="text-control text-muted-foreground">{month && month !== done.length ? `${num(month)} in the last 30 days` : ''}</span>
        </p>
        {run && run.best > 1 && (
          <p data-routine-run className="text-control leading-snug text-foreground">
            {run.now > 1 ? <><strong className="font-semibold">{num(run.now)} {each[1]} in a row</strong>{run.best > run.now ? `, the longest run ${num(run.best)}` : ''}</> : `The longest run: ${num(run.best)} ${each[1]} in a row`}
          </p>
        )}
        {recurrence && <div data-routine-days><ActivityHeatmap amount={amount} unit={['time', 'times']} label="Days you did it" /></div>}
      </div>
    </Island>
  )
}

type KeptUp = { goals: { made: number; missed: number; letGo: number; open: number }; tags: { tag: string; dealt: number; waiting: number }[]; routines: number; doneWeek: number; best: { title: string; run: number } | null; read30: number; readAll: number }

/**
 * Stats' "Kept up": what is done again and again besides focus, each led by
 * its number. Routines this week and the longest run going, reviews on days
 * in a row, and what was read from the queue. Shown once any of it has begun.
 */
export function KeptUpSection(): React.JSX.Element | null {
  const kept = useKeptUp()
  const days = useLive(haligtree.daysInARow, null as { run: number; banked: number } | null, [], ['item'])
  const reviewRun = days?.run ?? 0
  useReading(!kept || !days)
  if (!kept || (!kept.routines && !kept.readAll && reviewRun < 2)) return null
  return (
    <Section title="Kept up" big={kept.routines ? { value: kept.doneWeek, label: `${kept.doneWeek === 1 ? 'routine' : 'routines'} done in the last 7 days` } : undefined}>
      <p data-kept-up>
        {kept.routines ? (
          <>
            You keep <N>{plural(kept.routines, 'routine', 'routines')}</N>
            {kept.best ? <>; {quoted(taskName(kept.best.title).text, 80)} is on a run of <N>{plural(kept.best.run, 'day', 'days')}</N>.</> : '.'}{' '}
          </>
        ) : ''}
        {reviewRun >= 2 ? <>You have reviewed <N>{plural(reviewRun, 'day', 'days')}</N> in a row. </> : ''}
        {kept.readAll ? <>From your reading queue you read <N>{plural(kept.read30, 'thing')}</N> in the last 30 days, <N>{num(kept.readAll)}</N> in all.</> : ''}
      </p>
    </Section>
  )
}

/** One read for the goal and tag sections both. */
const useKeptUp = (): KeptUp | null => useLive(() => call<KeptUp>('kept-up:stats'), null as KeptUp | null)

/** How goals have ended: made it, missed, let go, with those still under way. */
export function GoalSection(): React.JSX.Element | null {
  const kept = useKeptUp()
  useReading(!kept)
  if (!kept) return null
  const { made, missed, letGo, open } = kept.goals
  const ended = made + missed + letGo
  if (!ended && !open) return null
  const parts = [
    { n: made, label: 'made it', tint: INK },
    { n: missed, label: 'missed', tint: INK_MID },
    { n: letGo, label: 'given up', tint: INK_LOW }
  ]
  return (
    <Section title="Goals" big={ended ? { value: made, label: `made it, of ${plural(ended, 'goal', 'goals')} ended` } : { value: open, label: open === 1 ? 'goal under way' : 'goals under way' }}>
      {ended > 0 && (
        <div data-goal-tally data-chart="goal-tally" className="flex h-2.5 gap-[2px] overflow-hidden rounded-none">
          {parts.filter((one) => one.n).map((one) => <div key={one.label} data-mark style={{ width: `${(one.n / ended) * 100}%`, background: one.tint }} />)}
        </div>
      )}
      <p>
        {ended ? (
          <>{parts.filter((one) => one.n).map((one, index, all) => <span key={one.label}><N>{one.n}</N> {one.label}{index < all.length - 2 ? ', ' : index === all.length - 2 ? ' and ' : '. '}</span>)}</>
        ) : 'None has ended yet. '}
        {open ? <><N>{plural(open, 'goal is', 'goals are')}</N> still under way.</> : ''} Missing one says as much as making it: what you aim at, and how far.
      </p>
    </Section>
  )
}

/** Each tag's captures: how many are dealt with, how many still wait in the Inbox. */
export function TagSection(): React.JSX.Element | null {
  const kept = useKeptUp()
  if (!kept?.tags.length) return null
  const top = Math.max(...kept.tags.map((one) => one.dealt + one.waiting))
  const most = [...kept.tags].sort((a, b) => b.waiting - a.waiting)[0]
  return (
    <Section title="By tag" big={{ value: `#${kept.tags[0].tag}`, label: 'your most used tag' }}>
      <div data-tag-split data-chart="tag-split" className="space-y-2.5">
        {kept.tags.map((one) => (
          <div key={one.tag} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 text-sm">
            <span className="truncate font-medium text-foreground">#{one.tag}</span>
            <span className="text-right text-foreground tabular-nums">{[one.dealt > 0 && <><strong key="d" className="font-semibold">{num(one.dealt)}</strong> dealt with</>, one.waiting > 0 && <><strong key="w" className="font-semibold">{num(one.waiting)}</strong> waiting</>].filter(Boolean).map((part, at) => <Fragment key={at}>{at > 0 && ' · '}{part}</Fragment>)}</span>
            <span className="col-span-2 flex h-1.5 gap-[2px] overflow-hidden rounded-none" style={{ width: `${Math.max(4, ((one.dealt + one.waiting) / top) * 100)}%` }}>
              {one.dealt > 0 && <span data-mark className="h-full" style={{ flex: one.dealt, background: INK }} />}
              {one.waiting > 0 && <span data-mark className="h-full" style={{ flex: one.waiting, background: INK_LOW }} />}
            </span>
          </div>
        ))}
      </div>
      <p>
        Captures carrying each of your most used tags, dealt with (the full bar) or still waiting in your Inbox (the faint part).
        {most.waiting ? <> Most are waiting under <N>#{most.tag}</N>.</> : ''}
      </p>
    </Section>
  )
}
