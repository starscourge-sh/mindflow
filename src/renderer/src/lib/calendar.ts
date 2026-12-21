import { guarded, refuse, toast } from '@/components/haligtree/ui'
import { chime } from './sound'
import { atOn, makeTask, repeatAlone, standsIn, timeAlone, kidsSaid, topsOf } from './tasks'
import { landing, useLive, haligtree, whenInLine, type Task } from './haligtree'
import { dayjs, dayKey } from '../../../main/dates'

/** A task or note hidden until a later day, and that day. */
export type Back = Awaited<ReturnType<typeof haligtree.snoozedBack>>[number]
/** What a day holds: planned for it, due by it, getting ready from it, and coming back on it. */
export type OnDay = { planned: Task[]; due: Task[]; ready: Task[]; back: Back[] }

const empty = (): OnDay => ({ planned: [], due: [], ready: [], back: [] })

/**
 * Every open task and returning note by the day it falls on: planned on its
 * date, due on its due-by day (once, when that is the same day it is planned
 * for), getting ready on its due-by day less the lead, back on its snooze day.
 * A subtask on the same day as its task rides on its task (`topsOf`): it is not a second thing that day holds.
 */
export function byDay(tasks: Task[], back: Back[]): Map<string, OnDay> {
  const days = new Map<string, OnDay>()
  const at = (day: string): OnDay => days.get(day) ?? (days.set(day, empty()), days.get(day)!)
  // As every list has them: a light subtask only under its task, none under one done or dropped; Maybe's kept in sight here.
  const stands = standsIn(tasks, { held: true })
  for (const task of tasks) {
    if (task.status !== 'open' || !stands(task)) continue
    const planned = task.dueAt ? dayKey(task.dueAt) : null
    if (planned) at(planned).planned.push(task)
    if (task.deadline && dayKey(task.deadline) !== planned) at(dayKey(task.deadline)).due.push(task)
    if (task.deadline && task.getReady) at(dayKey(dayjs(task.deadline).subtract(task.getReady, 'day'))).ready.push(task)
  }
  for (const held of days.values()) for (const part of ['planned', 'due', 'ready'] as const) held[part] = topsOf(held[part])
  for (const one of back) at(one.day).back.push(one)
  return days
}

/** A planned task moved to another day at the time it had (nine with none), said with an Undo. */
export function moveToDay(task: Pick<Task, 'id' | 'dueAt' | 'allDay' | 'planFor' | 'deadline'>, day: string, which: 'planned' | 'due' = 'planned'): void {
  const from = which === 'due' ? task.deadline : task.dueAt
  if (from && dayKey(from) === day) return chime('stay')
  const time = from ? dayjs(from) : dayjs().hour(9).minute(0)
  const to = dayjs(day).hour(time.hour()).minute(time.minute()).startOf('minute').toISOString()
  if (which === 'due') {
    const was = task.deadline
    void haligtree.saveTask(task.id, { deadline: to }).then(() => (chime('tap'), toast(`Due by ${whenInLine(to)}`, () => void haligtree.saveTask(task.id, { deadline: was }))))
    return
  }
  const was = { due: task.dueAt, plan: task.planFor }
  void haligtree.saveTask(task.id, { due: to }).then((before) => {
    chime('tap')
    toast(kidsSaid(`Moved to ${whenInLine(to, !task.dueAt || !!task.allDay)}`, before), guarded([{ type: 'task', id: task.id }], () => void haligtree.saveTask(task.id, { ...was, ...(before === true ? {} : before) })))
  })
}

/** A new task for a day: made from the words, then given that day, with one Undo for both. */
export async function addForDay(text: string, day: string): Promise<boolean> {
  if (!text.trim()) return false
  const made = await makeTask({ text: text.trim() }, 'Added', { quiet: true })
  if (!made) return false
  const task = (await haligtree.tasks()).find((one) => one.id === made.id)
  if (made.existed && task) return (sameTask(task, { due: dayjs(day).hour(9).minute(0).startOf('minute').toISOString(), allDay: 1 }), true)
  // Words that named a day of their own ("call mum friday") keep it; otherwise it is for this day.
  // Only a time ("call the dentist 10am"): at that time on this day. Only a repeat that names no day ("every week"): from this day.
  const alone = !!task?.dueAt && timeAlone(text)
  const own = !!task?.dueAt && !alone && !repeatAlone(text)
  const due = alone ? atOn(task!.dueAt!, dayjs(day).format('YYYY-MM-DD')) : own ? task!.dueAt! : dayjs(day).hour(9).minute(0).startOf('minute').toISOString()
  if (!own) await haligtree.saveTask(made.id, { due })
  chime('noted')
  toast(`Added for ${whenInLine(due, alone ? false : !own || !!task!.allDay)}`, () => void haligtree.unmakeTask(made.id, made.existed, [], []), 'success', undefined, { type: 'task', id: made.id })
  return true
}

/**
 * A new task that matched one already on the list: that one keeps its day,
 * said so, with "Move it here" (and an Undo for the move) a click away.
 */
export function sameTask(task: Task, to: { due: string; allDay: number }): void {
  chime('nope')
  const where = task.dueAt ? `on ${whenInLine(task.dueAt, !!task.allDay)}` : 'with no day'
  toast(`Already a task, left ${where}`, undefined, 'info', {
    label: 'Move it here', key: 'M',
    run: () => placeTask(task, { due: to.due, allDay: to.allDay, estimate: task.estimate }, `Moved to ${whenInLine(to.due, !!to.allDay)}`)
  })
}

/** Where a task sits on the calendar: its day and time, whether it has a time, and how long it takes. */
export type Placed = { due: string | null; allDay: number; estimate: number | null }

/**
 * A task put somewhere on the calendar: a time and a length on the hour
 * grid, or a day with no time on the all-day line. Said with an Undo, which
 * ⌘Z also reaches, putting back exactly where it was.
 */
export function placeTask(task: Pick<Task, 'id' | 'dueAt' | 'allDay' | 'estimate' | 'planFor'>, to: Placed, said: string): void {
  const was = { due: task.dueAt, allDay: task.allDay, estimate: task.estimate, plan: task.planFor }
  if (was.due === to.due && was.allDay === to.allDay && was.estimate === to.estimate) return chime('stay')
  // Drawn at its new time in the frame it is set down, in every list of tasks; the book catches up behind it (haligtree.ts `landing`).
  const moved = (list: Task[] | null): Task[] | null => list && list.map((one) => (one.id === task.id ? { ...one, dueAt: to.due, allDay: to.allDay, estimate: to.estimate } : one))
  void landing([[haligtree.tasks, moved], [haligtree.tasksWithHidden, moved], ['tasks-held', moved], ['everything-tasks', moved]], () => haligtree.saveTask(task.id, to)).then((before) => {
    chime('tap')
    toast(kidsSaid(said, before), guarded([{ type: 'task', id: task.id }], () => void haligtree.saveTask(task.id, { ...was, ...(before === true ? {} : before) }).then(() => chime('undo'))))
  }, (error: unknown) => refuse(`Not moved: ${error instanceof Error ? error.message : String(error)}`))
}

// --- the day marks: days you opened Haligtree, and how much you captured (with the gaps)

/** How strong a captures mark is: 1 for one or two, 2 for three to five, 3 for six or more. */
export const caughtLevel = (n: number): 1 | 2 | 3 => (n >= 6 ? 3 : n >= 3 ? 2 : 1)

/**
 * Captures per day between two days, read only while `on`; a day gone by,
 * since the first capture ever, with nothing caught is a gap (0). Days with
 * no mark at all are missing from the map.
 */
export function useCaptureMarks(from: string, to: string, on: boolean): Map<string, number> {
  const read = useLive(() => (on ? haligtree.dayCaptures(from, to) : Promise.resolve(null)), null as { first: string | null; counts: Record<string, number> } | null, [from, to, on])
  const marks = new Map<string, number>()
  if (!on || !read) return marks
  const today = dayKey()
  for (let day = dayjs(from); dayKey(day) <= to; day = day.add(1, 'day')) {
    const key = dayKey(day)
    const n = read.counts[key] ?? 0
    if (n) marks.set(key, n)
    else if (read.first && key >= read.first && key < today) marks.set(key, 0)
  }
  return marks
}
