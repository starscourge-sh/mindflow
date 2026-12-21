import { useMemo } from 'react'
import { useLive, haligtree, type Task } from '@/lib/haligtree'
import { standsIn } from '@/lib/tasks'
import { chime } from '@/lib/sound'
import { dayjs, dayKey } from '../../../../main/dates'
import { taskMenu, useTaskNow } from './tasks-view'
import { SectionHead } from './ui'
import { MeetingItems } from './meeting-items'
import { useTaskTime, type TaskTime } from './task-time'
import { TaskTree, useTaskRows } from './task-tree'

/** The day a task is meant for, or due by: the one it shows under. */
const dayFor = (task: Task): string | null => (task.dueAt ? dayKey(task.dueAt) : task.deadline ? dayKey(task.deadline) : null)

/**
 * The week's tasks, under the week's writing: what is open with a day in the
 * week, a heading a day, each ticked where it is or opened by its name. The
 * Week page's other half, as today's tasks are the Day page's.
 */
export function WeekTasks({ monday, onOpen }: { monday: string; onOpen?: (type: string, id: string) => void }): React.JSX.Element {
  const tasks = useLive(haligtree.tasks, [] as Task[])
  // The time on the week's tasks and the session running on one (task-time.tsx).
  const time = useTaskTime()
  const byDay = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, at) => dayjs(monday).add(at, 'day').format('YYYY-MM-DD'))
    // As every list has them (lib/tasks.ts standsIn): a light subtask only under its task, none under one done or dropped.
    const stands = standsIn(tasks)
    const open = tasks.filter((task) => task.status === 'open' && stands(task))
    return days.map((day) => [day, open.filter((task) => dayFor(task) === day)] as const).filter(([, list]) => list.length)
  }, [tasks, monday])
  return (
    <section data-week-tasks className="mt-8">
      <SectionHead chip="Tasks" title="This week’s tasks" className="mb-2" />
      {!byDay.length && (
        <p className="text-body text-muted-foreground">
          Nothing planned for this week yet.{' '}
          <button type="button" onClick={() => (chime('open'), onOpen?.('view', 'upcoming'))} className="text-foreground underline decoration-foreground/25 underline-offset-4 hover:decoration-foreground/60">Plan it in Tasks</button>
        </p>
      )}
      {byDay.map(([day, list]) => <WeekDay key={day} day={day} list={list} tasks={tasks} time={time} onOpen={onOpen} />)}
      {/* The week's meetings' action items still open. */}
      <MeetingItems since={dayjs(monday).startOf('day').toISOString()} onOpen={(type, id) => onOpen?.(type, id)} className="mt-6" />
    </section>
  )
}

/** One day of it: its name, and its tasks as Tasks lists them, subtasks under their task (task-tree.tsx). */
function WeekDay({ day, list, tasks, time, onOpen }: { day: string; list: Task[]; tasks: Task[]; time: TaskTime; onOpen?: (type: string, id: string) => void }): React.JSX.Element {
  const rows = useTaskRows(list, tasks)
  const now = useTaskNow()
  return (
    <div data-week-day={day} className="mt-3">
      <p className="text-meta font-medium text-muted-foreground">{dayjs(day).format('dddd D MMMM')}</p>
      <TaskTree rows={rows} every={tasks} time={time} onOpen={onOpen}
        menu={(task) => taskMenu(task, { open: onOpen && (() => (chime('open'), onOpen('task', task.id))), now })} />
    </div>
  )
}
