import type { ReactNode } from 'react'
import { useLive } from '@/lib/haligtree'
import { useReading } from '@/lib/reads-in'
import { chime } from '@/lib/sound'
import { taskName } from '@/lib/tasks'
import { INK, INK_LOW, timeSaid } from './focus-stats'
import { Fact, N, Section } from './stats-view'
import { useStudied } from './study-stats'
import { daysFromToday, num, plural } from '../../../../main/dates'
import { ShowMore, useShowMore } from './show-more'

type TaskStats = { done: number; dated: number; onTime: number; late: number; waitedDays: number | null; estimates: { n: number; given: number; took: number }; moved: { id: string; title: string; reschedules: number; rollovers: number }[] }

const daysSaid = (days: number): string => (days < 1 ? 'under a day' : days < 1.5 ? 'a day' : `${num(Math.round(days))} days`)

/** Things a section names, each opened with a press: its name, and what is said of it under it. */
function Named({ type, list, ...props }: { type: 'task' | 'card' | 'capture'; list: { id: string; name: string; private?: number; said?: ReactNode }[] }): React.JSX.Element {
  return (
    <ul className="flex flex-col" {...props}>
      {list.map((one) => (
        <li key={one.id} data-private={one.private ? '' : undefined}>
          <button type="button" onClick={() => (chime('open'), window.api.openInHome(type, one.id))} className="flex w-full cursor-pointer flex-col items-start rounded-md px-2 py-1.5 text-left transition-colors hover:bg-accent/60">
            <span className={`max-w-full truncate text-foreground private-text`}>{one.name}</span>
            {one.said && <span className="text-meta text-muted-foreground">{one.said}</span>}
          </button>
        </li>
      ))}
    </ul>
  )
}

/**
 * Tasks, from what each one keeps (main/stats-more.ts): its day, when it was done and made, the time it was given, how often
 * its day was changed and how many days it was carried past it. Done on time or late (on time: done on its day or before), how
 * long done ones waited from being made, the time they were given beside the time they took, and the open ones moved most.
 */
export function TaskTimingSection({ focusTools }: { /** The focus timer is on, so a task's time is measured. */ focusTools: boolean }): React.JSX.Element | null {
  const stats = useLive(() => window.api.haligtree('stats:tasks') as Promise<TaskStats>, null as TaskStats | null)
  useReading(!stats)
  // Nothing done lately and nothing moved: left out, never a card of zeros (work list 311).
  if (!stats || (!stats.done && !stats.moved.length)) return null
  const { n, given, took } = stats.estimates
  return (
    // What is left out is said on the number itself: "7 finished in the last 30 days" stood under "14 since Monday".
    // The tasks done lead; how many were on time is said in the sentence, never a large "1 of 1" over seven done.
    <Section title="Tasks, on time or late" big={stats.done ? { value: num(stats.done), label: `${stats.done === 1 ? 'task' : 'tasks'} finished in the last 30 days, repeating ones left out` } : undefined}>
      {/* Figures first, as the other cards: on time and late each a row of its own, then one quiet line on how fast. */}
      {stats.dated > 0 && <Fact label={stats.dated === 1 ? 'Done on its day or before' : 'Done on their day or before'} value={`${num(stats.onTime)} of ${num(stats.dated)}`} note={`Of the ${plural(stats.dated, 'task')} that had a day`} />}
      {stats.late > 0 && <Fact label="Done after their day" value={num(stats.late)} />}
      {focusTools && n > 0 && <Fact label="Time you gave them" value={timeSaid(given)} note={`For the ${plural(n, 'task')} you gave a time and worked on in focus sessions`} />}
      {focusTools && n > 0 && <Fact label="Time they took" value={timeSaid(took)} />}
      {/* One plain claim, never "under a day or less" (work list 303). "Half" only of four or more: of three it named one
          task's wait as if it were a pattern. */}
      {stats.waitedDays !== null && stats.done >= 4 && <p data-tasks-timing>{stats.waitedDays < 1 ? <>Half were done the same day they were written down.</> : <>Half were done within <N>{daysSaid(stats.waitedDays)}</N> of being written down.</>}</p>}
      {stats.moved.length > 0 && (
        <div data-tasks-moved>
          <p className="mb-1 font-semibold text-foreground">Moved most</p>
          <p className="mb-1 text-meta text-(--mf-muted-strong)">Open tasks whose day you changed, or that were carried past their day, twice or more.</p>
          <Named type="task" list={stats.moved.map((one) => ({
            id: one.id, name: taskName(one.title).text || one.title,
            said: [one.reschedules && `its day changed ${one.reschedules === 1 ? 'once' : `${num(one.reschedules)} times`}`, one.rollovers && `carried over ${plural(one.rollovers, 'day')}`].filter(Boolean).join(', ')
          }))} />
        </div>
      )}
    </Section>
  )
}

type Captured = { waiting: number; weekAgo: number; sorted: number; sortedWeek: number; waitedDays: number | null }
/** The Inbox: what left it lately and how long that had waited, and what waits in it now (main/stats-more.ts). */
export function UnsortedSection(): React.JSX.Element | null {
  const stats = useLive(() => window.api.haligtree('stats:captures') as Promise<Captured>, null as Captured | null)
  useReading(!stats)
  if (!stats || (!stats.waiting && !stats.sorted)) return null
  return (
    // What got sorted leads; what waits is said once, plainly, with no age on it: an unread count shown as a debt is
    // what the audience page warns of ("a special anxiety reserved for unread lists of unread things", 2 Dec).
    <Section title="Sorting the Inbox" big={stats.sorted ? { value: num(stats.sorted), label: `${stats.sorted === 1 ? 'note' : 'notes'} sorted in the last 30 days` } : undefined}>
      {/* Figures first: how fast they left as one quiet line, what waits as a figure of its own. */}
      {(stats.sorted >= 4 || (stats.sorted === 1 && stats.waitedDays !== null)) && <p data-unsorted>
        {/* "Half" only of four or more ("half of 3 within 134 days" read as nonsense); one is said as itself. */}
        {stats.sorted >= 4 ? <>Half of them left the Inbox {(stats.waitedDays ?? 0) < 1 ? <>the day they came in</> : <>within <N>{daysSaid(stats.waitedDays ?? 0)}</N> of coming in</>}.</>
          : <>It left the Inbox {(stats.waitedDays ?? 0) < 1 ? 'the day it came in' : <><N>{daysSaid(stats.waitedDays ?? 0)}</N> after it came in</>}.</>}
      </p>}
      {stats.sortedWeek > 0 && stats.sortedWeek < stats.sorted && <Fact label="Sorted since Monday" value={num(stats.sortedWeek)} />}
      {stats.waiting > 0 && <Fact label="In the Inbox for when you want them" value={num(stats.waiting)} note={stats.weekAgo ? `${num(stats.weekAgo)} a week ago` : undefined} />}
      <p className="text-meta text-(--mf-muted-strong)">Sorted: filed in Writing, made a gem, a task or a question, resolved, or moved to the Bin. Archived ones are not counted.</p>
    </Section>
  )
}

type Tagged = { tag: string; sorted: number; waiting: number }[]
/** The tags most notes carry (main/book-tags.ts), each with how many of its notes have left the Inbox and how many wait in it. */
export function TagSection(): React.JSX.Element | null {
  const tags = useLive(() => window.api.haligtree('stats:tags') as Promise<Tagged>, null as Tagged | null)
  useReading(!tags)
  if (!tags?.length) return null
  const all = (one: Tagged[number]): number => one.sorted + one.waiting
  const top = Math.max(...tags.map(all))
  return (
    <Section title="The tags you use most" big={{ value: `#${tags[0].tag}`, label: `on ${plural(all(tags[0]), 'note')}` }}>
      <div data-tag-split data-chart="tag-split" className="space-y-2.5">
        {tags.map((one) => (
          <div key={one.tag} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 text-sm">
            <span className="truncate font-medium text-foreground">#{one.tag}</span>
            <span className="text-right text-foreground tabular-nums"><strong className="font-semibold">{plural(all(one), 'note')}</strong>{one.waiting > 0 && `, ${num(one.waiting)} in the Inbox`}</span>
            <span className="col-span-2 flex h-1.5 gap-[2px] overflow-hidden rounded-none" style={{ width: `${Math.max(4, (all(one) / top) * 100)}%` }}>
              {one.sorted > 0 && <span data-mark className="h-full" style={{ flex: one.sorted, background: INK }} />}
              {one.waiting > 0 && <span data-mark className="h-full" style={{ flex: one.waiting, background: INK_LOW }} />}
            </span>
          </div>
        ))}
      </div>
      {/* Said only where both shades are on show to tell apart; each row says its own count either way. */}
      {tags.some((one) => one.waiting) && tags.some((one) => one.sorted) && <p>The faint part of a bar still waits in your Inbox.</p>}
    </Section>
  )
}

/** The cards you answered “Again” most, a first look aside: from four times on, Review keeps them under “Struggling” (main/study.ts). */
export function ForgottenSection(): React.JSX.Element | null {
  const again = useStudied()?.again
  if (!again?.most.length) return null
  return (
    <Section title="Cards you keep forgetting" big={again.struggling ? { value: num(again.struggling), label: `${again.struggling === 1 ? 'card' : 'cards'} answered “Again” four times or more` } : undefined}>
      <Named data-missed type="card" list={again.most.map((one) => ({ id: one.id, name: one.name, private: one.private, said: `answered “Again” ${one.misses === 2 ? 'twice' : `${num(one.misses)} times`}` }))} />
      {again.struggling > 0 && <p>{again.struggling === 1 ? 'It is' : 'They are'} under “Struggling” in Review, where you can reword {again.struggling === 1 ? 'it, split it or set it' : 'one, split it or set it'} aside.</p>}
    </Section>
  )
}

type Untouched = { all: number; untouched: number; pages: { id: string; title: string; private: number }[] }
/** Notes started in Writing and never changed again after their first day, two weeks on. */
export function UntouchedSection(): React.JSX.Element | null {
  const stats = useLive(() => window.api.haligtree('stats:untouched') as Promise<Untouched>, null as Untouched | null)
  useReading(!stats)
  if (!stats || !stats.untouched) return null
  return (
    <Section title="Notes you never went back to" big={{ value: `${num(stats.untouched)} of ${num(stats.all)}`, label: `${stats.all === 1 ? 'note' : 'notes'} in Writing, two weeks old or more` }}>
      <p data-untouched>{stats.untouched === 1 ? 'It was' : 'They were'} not changed after the day {stats.untouched === 1 ? 'it was' : 'they were'} started.</p>
      <Named type="capture" list={stats.pages.map((one) => ({ id: one.id, name: one.title || 'New note', private: one.private }))} />
    </Section>
  )
}

type GoalSteps = { id: string; title: string; day: string | null; weeks: number[] }[]
/** Each open goal's steps (its logs, and its tasks' and habits' work) in each of the last four weeks, and the weeks left to its day. */
export function GoalStepsSection(): React.JSX.Element | null {
  const goals = useLive(() => window.api.haligtree('stats:goals') as Promise<GoalSteps>, null as GoalSteps | null)
  useReading(!goals)
  // Only goals with a step in the last four weeks: a goal of four zeros is left out (work list 311).
  const stepped = (goals ?? []).filter((one) => one.weeks.some((n) => n > 0))
  const open = useShowMore(stepped, 8)
  if (!stepped.length) return null
  const weeksLeft = (day: string | null): string => {
    if (!day) return 'no day set'
    const n = Math.floor(daysFromToday(day) / 7)
    return n < 0 ? 'its day has passed' : n === 0 ? 'its day is this week' : `${plural(n, 'week')} to its day`
  }
  return (
    <Section title="Steps toward your goals">
      <p data-goal-rule className="text-meta text-(--mf-muted-strong)">A step is a log on the goal, or something done on a task or habit that is part of it. A goal does not say how many steps it needs, so each is set beside the weeks left to its day, not against a number made up for it.</p>
      <ul data-goal-steps className="flex flex-col gap-1">
        {open.shown.map((one) => (
          <li key={one.id}>
            <button type="button" onClick={() => (chime('open'), window.api.openInHome('goal', one.id))} className="flex w-full cursor-pointer flex-col items-start rounded-md px-2 py-1.5 text-left transition-colors hover:bg-accent/60">
              <span className="max-w-full truncate text-foreground">{one.title}</span>
              {/* Four marks, one a week, oldest first: a week with none is a faint stub, never a printed 0. */}
              <span className="flex w-full items-center gap-3 text-meta text-muted-foreground">
                <span data-goal-weeks aria-label={`${plural(one.weeks.reduce((sum, n) => sum + n, 0), 'step')} in the last four weeks`} className="flex h-4 items-end gap-[0.1765rem]">
                  {one.weeks.map((n, at) => <span key={at} data-mark className="w-1.5 rounded-none bg-foreground" style={{ height: n ? `${Math.max(30, (n / Math.max(...one.weeks)) * 100)}%` : 2, opacity: n ? 1 : 0.2 }} />)}
                </span>
                <span>{plural(one.weeks.reduce((sum, n) => sum + n, 0), 'step')} in four weeks · {weeksLeft(one.day)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <ShowMore total={stepped.length} shown={open.shown.length} few={8} onMore={open.onMore} onFewer={open.onFewer} />
    </Section>
  )
}
