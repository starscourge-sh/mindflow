import { useLive } from '@/lib/haligtree'
import { useReading } from '@/lib/reads-in'
import { chime } from '@/lib/sound'
import { Fold } from './stats-section'
import { daysFromToday, plural } from '../../../../main/dates'
import { ShowMore, useShowMore } from './show-more'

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
    <Fold title="Steps toward your goals">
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
    </Fold>
  )
}
