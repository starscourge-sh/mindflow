import { useReading } from '@/lib/reads-in'

import { call, useLive, haligtree, when } from '@/lib/haligtree'
import { cn } from '@/lib/cn'
import { streaks, type Outcome, type TaskFocus } from '../../../../main/focus-numbers'
import { dayjs, howLong, num, plural } from '../../../../main/dates'
import { moment, short } from '@/lib/clock'
import { ActivityHeatmap } from './activity-heatmap'
import { Fades, Island, Rolling, Tip } from './ui'
import { useTaskTime } from './task-time'
import { taskName } from '@/lib/tasks'
import { Fold, N } from './stats-section'
import { TONES } from './mono-card'
import { quoted } from '../../../../main/clip'

/** How a task's focus sessions went, on its panel: how many, how long, the last one, how they ended and a small row of bars (main/focus-numbers.ts). */

/** Time, said the way a person says it: 25 min, 11 h 20 min, 2,300 h; a session cut short is "Under a minute", never "0 min". */
export const timeSaid = (minutes: number): string => (Math.round(minutes) < 1 ? 'Under a minute' : howLong(minutes))

/** One colour a way a session can end: the theme's own accent, a paler one, and the page's line colour. */
/**
 * Every focus chart in the one ink of the app's charts (mono-card): full, and two lighter tones that still pass 3:1
 * on the card, so a part reads by its tone and its name in the key, never by a colour alone.
 */
export const INK = 'var(--foreground)'
const INK_MID = `color-mix(in oklab, var(--foreground) ${TONES[1] * 100}%, transparent)`
export const INK_LOW = `color-mix(in oklab, var(--foreground) ${TONES[2] * 100}%, transparent)`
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

type KeptUp = { routines: number; doneWeek: number; best: { title: string; run: number } | null; read30: number; readAll: number }

/**
 * Stats' "Routines and runs": what is done again and again besides focus, each led by
 * its number. Routines this week and the longest run going, reviews on days
 * in a row, and what was read from the queue. Shown once any of it has begun.
 */
export function KeptUpSection(): React.JSX.Element | null {
  const kept = useKeptUp()
  const days = useLive(haligtree.daysInARow, null as { run: number; banked: number; rested: number } | null, [], ['item'])
  const reviewRun = days?.run ?? 0
  useReading(!kept || !days)
  if (!kept || (!kept.routines && !kept.readAll && reviewRun < 2)) return null
  return (
    <Fold title="Routines and runs" big={kept.routines ? { value: kept.doneWeek, label: `${kept.doneWeek === 1 ? 'routine' : 'routines'} done in the last 7 days` } : undefined}>
      <p data-kept-up>
        {kept.routines ? (
          <>
            You keep <N>{plural(kept.routines, 'routine', 'routines')}</N>
            {kept.best ? <>; {quoted(taskName(kept.best.title).text, 80)} is on a run of <N>{plural(kept.best.run, 'day', 'days')}</N>.</> : '.'}{' '}
          </>
        ) : ''}
        {/* The day off a run went on over is said: "39 days in a row" stood by "6 of the last 7 days". */}
        {reviewRun >= 2 ? <>You have answered cards <N>{plural(reviewRun, 'day', 'days')}</N> in a row{days?.rested ? <>, with <N>{plural(days.rested, 'rest day')}</N> between them</> : ''}. </> : ''}
        {kept.readAll ? <>From your reading queue you read <N>{plural(kept.read30, 'thing')}</N> in the last 30 days, <N>{num(kept.readAll)}</N> in all.</> : ''}
      </p>
    </Fold>
  )
}

/** One read for the routines and the reading queue both. */
const useKeptUp = (): KeptUp | null => useLive(() => call<KeptUp>('kept-up:stats'), null as KeptUp | null)
