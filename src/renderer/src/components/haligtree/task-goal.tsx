import { useEffect, useState } from 'react'
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Check, ChevronDown, X } from '@/components/ui/icons'
import { cn } from '@/lib/cn'
import { haligtree, useLive, type Item, type Task } from '@/lib/haligtree'
import { taskName } from '@/lib/tasks'
import { warmLater } from '@/lib/warm'
import { GoalMark } from './goals-view'
import { Island, Tip } from './ui'
import { forMany } from './late-tasks'
import { MenuIsland } from './menu-island'
import type { RowItem } from './row-menu'

/**
 * A task as a step toward a goal (its `goal`): the open task's "Goal" row, the task menu's "Part of a goal", and the Week
 * digest's "Part of:" all pick from the same goals, in the same order, from the same menu (the owner, 6 Dec: "when
 * creating a task we can associate it with a larger goal and thus task updates are also goal logs").
 */

/** A goal set on a month's or a year's digest last card ("Set at the end of November's digest"). */
const fromDigest = (goal: Pick<Item, 'why'>): boolean => /^Set at the end of .*digest$/.test(goal.why ?? '')

/**
 * The goals a task can be a step on: not reached, given up or on ice (none of them settled), nor archived. Those set on a
 * month's or year's digest come first, nearest day first, so a week's task finds its month's goal, and a month's goal its
 * year's, at the top: then the rest by their day, someday goals last.
 */
export function goalsUnderWay(all: Item[]): Item[] {
  const by = (a: Item, b: Item): number => (a.goalAt ?? '9999').localeCompare(b.goalAt ?? '9999') || a.createdAt.localeCompare(b.createdAt)
  const open = all.filter((one) => !one.closedAt && !one.archivedAt)
  return [...open.filter(fromDigest).sort(by), ...open.filter((one) => !fromDigest(one)).sort(by)]
}

/** The goals under way, read live: for a picker drawn now. */
export const useGoalsUnderWay = (): Item[] => goalsUnderWay(useLive(() => haligtree.items('goal'), [] as Item[], [], ['item'], 'goals-under-way'))

// The same, kept for a menu built outside React (taskMenu): read once on first use and again on every change to items.
let known: Item[] = []
let watching = false
const knownGoals = (): Item[] => {
  if (!watching) {
    watching = true
    const read = (): void => void haligtree.items('goal').then((all) => void (known = goalsUnderWay(all)), () => undefined)
    read()
    window.api.captures.onChange(read, ['item'])
  }
  return known
}
// Read before the first menu opens: read by it, that one had no “Part of a goal”.
warmLater(() => void knownGoals(), { timeout: 1500 })

/** The task menu's line, for one task or several (`now`: the goal they are all a step on; undefined when they differ or it is not known). "No goal" takes it off. */
export function goalMenuItem(now: string | null | undefined, pick: (goal: Item | null) => void): RowItem {
  const goals = knownGoals()
  if (!goals.length && !now) return false
  const tick = (on: boolean): React.ReactNode => (on ? <Check aria-hidden className="size-3.5" /> : undefined)
  return {
    label: 'Part of a goal',
    items: [
      { label: 'No goal', run: () => pick(null), trail: tick(now === null) },
      'separator',
      ...goals.map((goal) => ({ label: goal.title, run: () => pick(goal), trail: tick(now === goal.id) }))
    ]
  }
}

/**
 * The goals as a menu's list, in one labelled island, the current one ticked: drawn under any trigger (the task's Goal
 * row, the Week digest's "Part of:").
 */
export function GoalMenu({ goals, value, onPick, children, className, align = 'start', tag }: { goals: Item[]; value: string | null; onPick: (goal: Item | null) => void; children: React.ReactElement; className?: string; align?: 'start' | 'end'; /** Its `data-` name, for the keys that must leave it be (the digest's). */ tag?: string }): React.JSX.Element {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
      <DropdownMenuContent data-goal-menu {...(tag ? { [`data-${tag}`]: '' } : {})} align={align} className={cn('w-72', className)}>
        <DropdownMenuRadioGroup value={value ?? ''} onValueChange={(id) => onPick(goals.find((one) => one.id === id) ?? null)}>
          <MenuIsland title="Part of a goal">
            <DropdownMenuRadioItem value=""><span className="truncate">No goal</span></DropdownMenuRadioItem>
            {goals.map((one) => (
              <DropdownMenuRadioItem key={one.id} value={one.id} data-goal-pick={one.id}>
                <span className="flex min-w-0 items-center gap-2"><GoalMark item={one} /><span className="truncate">{one.title}</span></span>
              </DropdownMenuRadioItem>
            ))}
          </MenuIsland>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** The open task's "Goal": the goal it is a step on, picked from the goals under way; its × takes it off, as Project's does. */
export function TaskGoal({ task }: { task: Pick<Task, 'id' | 'goal' | 'title'> }): React.JSX.Element | null {
  const goals = useGoalsUnderWay()
  // The one it is on may be settled since: still named here, never in the list.
  const [settled, setSettled] = useState<Item | null>(null)
  useEffect(() => {
    if (!task.goal || goals.some((one) => one.id === task.goal)) return setSettled(null)
    let live = true
    void haligtree.items('goal').then((all) => live && setSettled(all.find((one) => one.id === task.goal) ?? null))
    return () => void (live = false)
  }, [task.goal, goals])
  const goal = goals.find((one) => one.id === task.goal) ?? settled
  // Nothing to pick and nothing picked: no row (a book with no goals is not asked about them).
  if (!goals.length && !goal) return null
  return (
    <Island compact title="Goal">
      <div data-task-goal={goal?.id ?? ''} className="flex items-center">
        <div className="min-w-0 flex-1">
          <GoalMenu goals={goals} value={task.goal ?? null} onPick={(picked) => void forMany.goal([task], picked)}>
            <button type="button" data-task-goal-pick aria-label={`${goal ? `Part of a goal: ${goal.title}` : 'No goal'}. ${taskName(task.title).text}`}
              className="flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-accent hover:text-foreground data-[state=open]:bg-accent">
              {goal ? <GoalMark item={goal} className="size-3.5 shrink-0" /> : <span aria-hidden className="size-3.5 shrink-0 rounded-full border border-dashed border-muted-foreground/60" />}
              <span className={cn('min-w-0 flex-1 truncate', !goal && 'text-muted-foreground')}>{goal ? goal.title : 'No goal'}</span>
              <ChevronDown aria-hidden className="size-3.5 shrink-0 opacity-60" />
            </button>
          </GoalMenu>
        </div>
        {goal && (
          <Tip label="No longer a step on it">
            <button type="button" data-task-goal-out aria-label="No longer a step on a goal" onClick={() => void forMany.goal([task], null)}
              className="mr-1 flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md hover:bg-accent hover:text-foreground"><X className="size-3.5" /></button>
          </Tip>
        )}
      </div>
    </Island>
  )
}
