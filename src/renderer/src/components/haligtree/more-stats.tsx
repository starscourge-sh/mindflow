import { useLive } from '@/lib/haligtree'
import { useReading } from '@/lib/reads-in'
import { chime } from '@/lib/sound'
import { taskName } from '@/lib/tasks'
import { Fact, N, Section } from './stats-view'
import { daysFromToday, num, plural } from '../../../../main/dates'
import { ShowMore, useShowMore } from './show-more'

type TaskStats = { done: number; dated: number; onTime: number; late: number; waitedDays: number | null; moved: { id: string; title: string; reschedules: number; rollovers: number }[] }

const daysSaid = (days: number): string => (days < 1 ? 'under a day' : days < 1.5 ? 'a day' : `${num(Math.round(days))} days`)

/**
 * Tasks, from what each one keeps (main/stats-more.ts): its day, when it was done and made, how often its day was
 * changed and how many days it was carried past it. Done on time or late (on time: done on its day or before), how
 * long done ones waited from being made, and the open ones moved most.
 */
export function TaskTimingSection(): React.JSX.Element | null {
  const stats = useLive(() => window.api.haligtree('stats:tasks') as Promise<TaskStats>, null as TaskStats | null)
  useReading(!stats)
  // Nothing done this month and nothing moved: left out, never a card of zeros (work list 311).
  if (!stats || (!stats.done && !stats.moved.length)) return null
  return (
    // The month's tasks done lead; how many were on time is said in the sentence, never a large "1 of 1" over seven done.
    <Section title="Tasks, on time or late" big={stats.done ? { value: num(stats.done), label: stats.done === 1 ? 'task done this month' : 'tasks done this month' } : undefined}>
      {/* Figures first, as the other cards: on time and late each a row of its own, then one quiet line on how fast. */}
      {stats.dated > 0 && <Fact label={stats.dated === 1 ? 'Done on its day or before' : 'Done on their day or before'} value={`${num(stats.onTime)} of ${num(stats.dated)}`} note={`Of the ${plural(stats.dated, 'task')} done this month that had a day`} />}
      {stats.late > 0 && <Fact label="Done after their day" value={num(stats.late)} />}
      {/* One plain claim, never "under a day or less" (work list 303). "Half" only of four or more: of three it named one
          task's wait as if it were a pattern. */}
      {stats.waitedDays !== null && stats.done >= 4 && <p data-tasks-timing>{stats.waitedDays < 1 ? <>Half were done the same day they were written down.</> : <>Half were done within <N>{daysSaid(stats.waitedDays)}</N> of being written down.</>}</p>}
      {stats.moved.length > 0 && (
        <div data-tasks-moved>
          <p className="mb-1 font-semibold text-foreground">Moved most</p>
          <p className="mb-1 text-meta text-(--mf-muted-strong)">Open tasks whose day you changed, or that were carried past their day, twice or more.</p>
          <ul className="flex flex-col">
            {stats.moved.map((one) => (
              <li key={one.id}>
                <button type="button" onClick={() => (chime('open'), window.api.openInHome('task', one.id))} className="flex w-full cursor-pointer flex-col items-start rounded-md px-2 py-1.5 text-left transition-colors hover:bg-accent/60">
                  <span className="max-w-full truncate text-foreground">{taskName(one.title).text || one.title}</span>
                  <span className="text-meta text-muted-foreground">{[one.reschedules && `its day changed ${one.reschedules === 1 ? 'once' : `${num(one.reschedules)} times`}`, one.rollovers && `carried over ${plural(one.rollovers, 'day')}`].filter(Boolean).join(' · ')}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Section>
  )
}

type Captured = { waiting: number; old: number; sorted: number; waitedDays: number | null }
/** Captures left unsorted, and how long the sorted ones waited (main/stats-more.ts: from caught to leaving the Inbox). */
export function UnsortedSection(): React.JSX.Element | null {
  const stats = useLive(() => window.api.haligtree('stats:captures') as Promise<Captured>, null as Captured | null)
  useReading(!stats)
  if (!stats || (!stats.waiting && !stats.sorted)) return null
  return (
    // What got sorted leads; what waits is said once, plainly, with no age on it: an unread count shown as a debt is
    // what the audience page warns of ("a special anxiety reserved for unread lists of unread things", 2 Dec).
    <Section title="Sorting the Inbox" big={stats.sorted ? { value: num(stats.sorted), label: stats.sorted === 1 ? 'capture dealt with this month' : 'captures dealt with this month' } : undefined}>
      {/* Figures first: how fast they left as one quiet line, what waits as a figure of its own. */}
      {(stats.sorted >= 4 || (stats.sorted === 1 && stats.waitedDays !== null)) && <p data-unsorted>
        {/* "Half" only of four or more ("half of 3 within 134 days" read as nonsense); one is said as itself. */}
        {stats.sorted >= 4 ? <>Half of them left the Inbox {(stats.waitedDays ?? 0) < 1 ? <>the day they were caught</> : <>within <N>{daysSaid(stats.waitedDays ?? 0)}</N> of being caught</>}.</>
          : <>It left the Inbox {(stats.waitedDays ?? 0) < 1 ? 'the day it was caught' : <><N>{daysSaid(stats.waitedDays ?? 0)}</N> after it was caught</>}.</>}
      </p>}
      {stats.waiting > 0 && <Fact label="In the Inbox for when you want them" value={num(stats.waiting)} />}
      <p className="text-meta text-(--mf-muted-strong)">Dealt with: made a gem, a page, a task or a question, resolved, or moved to the Bin. Archived ones are not counted as waiting.</p>
    </Section>
  )
}

type Remembering = { cards: number; heldDays: number | null; missed: { id: string; name: string; lapses: number }[] }
/** Cards forgotten most, and how long cards are held, from each card's own memory (its lapses and stability). */
export function ForgottenSection(): React.JSX.Element | null {
  const stats = useLive(() => window.api.haligtree('stats:remembering') as Promise<Remembering>, null as Remembering | null)
  useReading(!stats)
  if (!stats || !stats.cards) return null
  return (
    <Section title="Cards you keep forgetting" big={stats.heldDays !== null && stats.heldDays >= 1 ? { value: daysSaid(stats.heldDays), label: stats.cards >= 4 ? 'or longer, for half your cards' : stats.cards === 1 ? 'for your one card' : 'about, for your cards' } : undefined}>
      {/* "Half" only of four or more, as Sorting the Inbox says it: "half" of one card read as nonsense. */}
      <p data-held>{stats.cards === 1
        ? (stats.heldDays ?? 0) < 1
          ? <>Your one card reviewed at least once is not yet held for a day before the chance of remembering it falls to 9 in 10.</>
          : <>Your one card reviewed at least once is held for <N>{daysSaid(stats.heldDays ?? 0)}</N> before the chance of remembering it falls to 9 in 10.</>
        : (stats.heldDays ?? 0) < 1
          ? <>Of your <N>{plural(stats.cards, 'card')}</N> reviewed at least once, {stats.cards >= 4 ? 'half are' : 'they are mostly'} not yet held for a day before the chance of remembering one falls to 9 in 10.</>
          : <>Of your <N>{plural(stats.cards, 'card')}</N> reviewed at least once, {stats.cards >= 4 ? 'half are' : 'they are about'} held for <N>{daysSaid(stats.heldDays ?? 0)}</N>{stats.cards >= 4 ? ' or longer' : ''} before the chance of remembering one falls to 9 in 10.</>}</p>
      {stats.missed.length ? (
        <ul data-missed className="flex flex-col">
          {stats.missed.map((one) => (
            <li key={one.id}>
              <button type="button" onClick={() => (chime('open'), window.api.openInHome('card', one.id))} className="flex w-full cursor-pointer flex-col items-start rounded-md px-2 py-1.5 text-left transition-colors hover:bg-accent/60">
                <span className="max-w-full truncate text-foreground">{one.name}</span>
                <span className="text-meta text-muted-foreground">forgotten {num(one.lapses)} times after you had learnt it</span>
              </button>
            </li>
          ))}
        </ul>
      ) : <p>No card has been forgotten twice after you learnt it.</p>}
    </Section>
  )
}

type Untouched = { all: number; untouched: number; pages: { id: string; title: string; at: string }[] }
/** Pages started and never changed again after their first day, two weeks on. */
export function UntouchedSection(): React.JSX.Element | null {
  const stats = useLive(() => window.api.haligtree('stats:untouched') as Promise<Untouched>, null as Untouched | null)
  useReading(!stats)
  if (!stats || !stats.untouched) return null
  return (
    <Section title="Pages left untouched" big={{ value: `${num(stats.untouched)} of ${num(stats.all)}`, label: 'pages two weeks old or more' }}>
      {/* One page said as one ("Your one page ... was"), never "Of your 1 page ... were" (work list 303). */}
      <p data-untouched>{stats.all === 1
        ? <>Your one page two weeks old or more was never changed after the day it was started.</>
        : <>Of your <N>{plural(stats.all, 'page')}</N> two weeks old or more, <N>{num(stats.untouched)}</N> {stats.untouched === 1 ? 'was' : 'were'} never changed after the day {stats.untouched === 1 ? 'it was' : 'they were'} started.</>}</p>
      {stats.pages.length > 0 && (
        <ul className="flex flex-col">
          {stats.pages.map((one) => (
            <li key={one.id}>
              <button type="button" onClick={() => (chime('open'), window.api.openInHome('capture', one.id))} className="flex w-full cursor-pointer rounded-md px-2 py-1.5 text-left transition-colors hover:bg-accent/60">
                <span className="max-w-full truncate text-foreground">{one.title || 'New note'}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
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
