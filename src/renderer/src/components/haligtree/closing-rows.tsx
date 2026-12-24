import { useMemo, useRef, useState, useEffect, type ReactNode } from 'react'
import { haligtree, unloaded, when, type Task, type TaskPatch } from '@/lib/haligtree'
import { chime } from '@/lib/sound'
import { realMove } from '@/lib/real-move'
import { dayWas, treeRows, type TreeRow } from '@/lib/tasks'
import { Branches } from './branches'
import { KidsFold, useKidsTurn } from './kids-fold'
import { ParentLine, twigs, useTaskRows } from './task-tree'
import { VirtualList } from './ui'

const NONE: Task[] = []

/**
 * Some of the tasks as a sheet draws them: on the tree Tasks draws, a subtask under its task, folded at its count.
 * `asks`: one of these, not a subtask drawn beside them for its task's sake.
 */
export function useSheetRows(list: Task[], every: Task[]) {
  const rows = useTaskRows(list, every)
  const box = useRef<HTMLDivElement>(null)
  const fold = useKidsTurn(box)
  return { rows, box, asks: (task: Task): boolean => list.includes(task), turn: (row: TreeRow): void => fold(row.task.id, !row.open) }
}

/**
 * The tasks a closing sheet asks about (Close the day, Close the week), each sent somewhere from its row. What stands
 * here is as it was when the sheet opened, so the list stays put as you choose. A task sent on takes its subtasks here
 * with it, folded or not, but for one already sent somewhere of its own.
 */
export function useClosing<C extends string>(tasks: Task[], asked: (tasks: Task[]) => Task[], sent: (task: Task, choice: C) => TaskPatch) {
  const [every, setEvery] = useState<Task[] | null>(null)
  useEffect(() => void (every || unloaded(tasks) || setEvery(tasks)), [tasks, every])
  const list = useMemo(() => (every ? asked(every) : NONE), [every]) // eslint-disable-line react-hooks/exhaustive-deps
  const { rows, box, asks, turn } = useSheetRows(list, every ?? NONE)
  // Every one asked about, folded away or not, each task before its own subtasks.
  const open = useMemo(() => treeRows(list, every ?? NONE, () => true).map((row) => row.task).filter(asks), [list, every]) // eslint-disable-line react-hooks/exhaustive-deps
  const shown = rows.filter((row) => !row.lent && asks(row.task)).map((row) => row.task)
  const [chosen, setChosen] = useState<Partial<Record<string, C>>>({})
  const now = useRef(chosen)
  now.current = chosen
  const [on, setOn] = useState<string | null>(null)
  const at = Math.max(0, shown.findIndex((task) => task.id === on))
  const step = (to: number): void => setOn(shown[Math.max(0, Math.min(shown.length - 1, to))]?.id ?? null)

  /**
   * These sent there, or put back as they were (null). A task moved takes its subtasks' days along, so its subtasks are
   * saved after it, each where it was sent itself.
   */
  const put = (lot: Task[], choice: C | null): Promise<unknown> => {
    const was = now.current
    const next = { ...was, ...Object.fromEntries(lot.map((task) => [task.id, choice ?? undefined])) } as typeof was
    now.current = next
    setChosen(next)
    const moved = open.filter((task) => lot.some((one) => one.id === task.id || one.id === task.stepOf))
    return haligtree.saveTasks(moved.flatMap((task) => {
      const to = next[task.id]
      return [
        // Back to how it was first, then the new choice: changing your mind is free.
        ...(was[task.id] ? [{ id: task.id, patch: { status: 'open' as const, ...dayWas(task) } }] : []),
        ...(to ? [{ id: task.id, patch: sent(task, to) }] : [])
      ]
    }))
  }
  /** One sent somewhere, its subtasks with it: the ones sent, or none when it is there already. */
  const choose = async (task: Task, choice: C): Promise<Task[]> => {
    if (chosen[task.id] === choice) return chime('nope'), []
    const lot = [task, ...open.filter((one) => one.stepOf === task.id && chosen[one.id] === chosen[task.id])]
    await put(lot, choice)
    const next = shown.find((one, n) => n > shown.indexOf(task) && !now.current[one.id])
    if (next) setOn(next.id)
    return lot
  }
  return {
    loaded: !!every, open, rows, chosen, box, on: shown[at], asks, put, choose,
    /** The keys' step down and up the rows, and to either end. */
    down: () => step(at + 1), up: () => step(at - 1), end: (last: boolean) => step(last ? shown.length - 1 : 0),
    point: (task: Task) => setOn(task.id),
    turn: (row: TreeRow) => (setOn(row.task.id), turn(row))
  }
}

/** Those rows, drawn: the sheet's own row (`children`) for each, on the tree; a task of another day over its subtasks is its name alone. */
export function ClosingRows({ closing, row: look, parent = look, inset = 'ml-4', long, children }: {
  closing: ReturnType<typeof useSheetRows> & { on?: Task; point?: (task: Task) => void }
  /** The row's own look: its padding, gap and lit ground. */
  row: string
  /** The same for a task named over its subtasks, being on another day itself. */
  parent?: string
  /** How far in a subtask stands. */
  inset?: string
  /** In a box of its own that scrolls (sheet.css .sht-long), only those in sight drawn, however many are left. */
  long?: boolean
  children: (row: { task: Task; /** The one the keys are on. */ on: boolean; /** Why it is here with nothing to choose: done, on a day of its own, or going where its task goes. */ rides: string | null; fold: ReactNode }) => ReactNode
}): React.JSX.Element {
  const { rows, box, on, asks, point, turn } = closing
  const draw = (row: TreeRow): React.JSX.Element => {
    const { task, under, kids, lent } = row
    const own = asks(task)
    return lent ? <div {...twigs(row)} className={parent}><ParentLine task={task} /></div> : (
      <div {...twigs(row)} data-close-task={own && point ? task.id : undefined} data-close-rides={own ? undefined : task.id} data-cursor={(own && task.id === on?.id) || undefined} onMouseMove={(event) => own && realMove(event) && point?.(task)}
        className={`${look} ${under ? inset : ''}`}>
        {children({ task, on: own && task.id === on?.id, rides: own ? null : task.status === 'done' ? 'Done' : task.dueAt ? when(task.dueAt, !!task.allDay) : 'Goes with its task',
          fold: kids.all > 0 && <span className="flex shrink-0 text-control text-muted-foreground"><KidsFold id={task.id} kids={kids} open={row.open} onTurn={() => turn(row)} /></span> })}
      </div>
    )
  }
  if (long) return (
    <div ref={box} data-close-list className="sht-long sht-rows mf-more mt-1!">
      <Branches kids><VirtualList items={rows} keyOf={(row) => row.task.id} cursor={rows.findIndex((row) => row.task.id === on?.id)} estimate={38} rowClass="">{draw}</VirtualList></Branches>
    </div>
  )
  return (
    <div ref={box}>
      <Branches kids>
        <ul className="flex flex-col">{rows.map((row) => <li key={row.task.id} data-index="">{draw(row)}</li>)}</ul>
      </Branches>
    </div>
  )
}
