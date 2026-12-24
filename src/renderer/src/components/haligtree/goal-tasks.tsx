import { useState } from 'react'
import { chime } from '@/lib/sound'
import type { Item } from '@/lib/haligtree'
import { clock, noon, num } from '../../../../main/dates'
import { dayNear, isDone, mins, plan as change, plusDays, sessionsOn, stepFor, useDids, type PlanStep, type Session } from '@/lib/goal-plan'
import { Adder, addStep, dropStep, tickStep, type Of } from './goal-checkpoints'
import { Tick } from './goal-marks'
import { RowMenu, type RowItem } from './row-menu'

/** How many show before “Show 3 more”. */
const FEW = 5
type Line = { id: string; day: string; at: string } & ({ step: PlanStep } | { session: Session })

/**
 * What is in Tasks for a goal, beside its log: its steps with a day, its own tasks, and each practice once, on the next
 * day it is asked for (the owner, 24 Dec). What was ticked today stays here, struck, until the day is over.
 */
export function GoalTasks({ item, ...of }: Of & { item: Item }): React.JSX.Element {
  const { goal, plan, today, hidden } = of
  const did = useDids(today, today)
  const [all, setAll] = useState(false)
  const steps = plan.steps.filter((one) => (one.day || !one.checkpoint) && (!one.done || one.done === today))
  const sessions = new Map<string, Session>()
  for (let n = 0; n < 14; n++) for (const one of sessionsOn(item, plan, plusDays(today, n), did, today)) if (!sessions.has(one.practice.id)) sessions.set(one.practice.id, one)
  const lines: Line[] = [
    ...steps.map((step) => ({ id: step.id, day: step.day ?? '9', at: '', step })),
    ...[...sessions.values()].map((session) => ({ id: session.practice.id, day: session.day, at: session.practice.at ?? '~', session }))
  ].sort((a, b) => a.day.localeCompare(b.day) || a.at.localeCompare(b.at))
  const shown = all ? lines : lines.slice(0, FEW)
  const row = (line: Line): React.JSX.Element => {
    const step = 'step' in line ? line.step : null
    const session = 'session' in line ? line.session : null
    const name = step ? step.title : session!.practice.name
    const on = step ? !!step.done : isDone(session!)
    const leads = session && stepFor(plan, session.practice.id, session.day, today)
    const under = step && plan.checkpoints.find((one) => one.id === step.checkpoint)
    const tick = (): void => {
      if (step) return tickStep(step)
      chime(on ? 'back' : 'done')
      void change(goal, 'did', [session!.practice.id, session!.day, !on])
    }
    const menu: RowItem[] = [
      { label: 'Open its task', run: () => window.api.openInHome('task', line.id) },
      step && 'separator',
      step && { label: 'Move to Bin', danger: true, run: () => dropStep(step) }
    ]
    // A session still to come is ticked on its day, not before it: until then its circle only shows.
    const ahead = !!session && session.day > today
    return (
      <RowMenu key={line.id} items={menu}>
        <div role="listitem" className="g-job" data-goal-task={line.id} data-done={on || undefined}>
          <Tick on={on} name={name} onPress={ahead ? undefined : tick} />
          <button type="button" className="min-w-0 flex-1 cursor-pointer text-left" onClick={() => (chime('open'), window.api.openInHome('task', line.id))}>
            <span className={`block text-pretty ${on ? 'g-done' : ''} ${hidden || step?.private ? 'private-text' : ''}`}>{name}</span>
            <small className="block text-pretty">
              {step
                ? <><span className={step.day && step.day < today && !on ? 'g-late' : ''}>{step.day ? dayNear(step.day, today) : 'No day'}</span>{under && `, a step of “${under.name}”`}</>
                : `${dayNear(session!.day, today)}${session!.practice.at ? `, ${clock(noon(session!.day).format('YYYY-MM-DD') + `T${session!.practice.at}`)}` : ''}, ${mins(session!.min)}${leads && !leads.done ? `, for “${leads.title}”` : ''}`}
            </small>
          </button>
        </div>
      </RowMenu>
    )
  }
  return (
    <div role="list" className="g-jobs" data-goal-tasks={goal}>
      {shown.map(row)}
      {lines.length > FEW && <button type="button" data-goal-tasks-more className="g-quiet my-1.5 ml-[1.625rem]" onClick={() => (chime(all ? 'fold' : 'more'), setAll(!all))}>{all ? 'Show fewer' : `Show ${num(lines.length - FEW)} more`}</button>}
      <Adder k={`task:${goal}`} what="task" label="Add a task" dated onAdd={(words, day) => addStep(goal, null, words, day)} />
    </div>
  )
}
