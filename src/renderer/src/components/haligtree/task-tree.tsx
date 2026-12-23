import { useEffect, useMemo, useRef } from 'react'
import type { Task } from '@/lib/haligtree'
import { chime } from '@/lib/sound'
import { taskName, treeRows, useEvery, useKidFolds, type TreeRow } from '@/lib/tasks'
import type { Run } from '@/lib/picked-run'
import { useHere } from '@/lib/split'
import { Branches } from './branches'
import { KidsFold, useKidsTurn } from './kids-fold'
import { PICKED } from './row-shape'
import { RowMenu, type RowItem } from './row-menu'
import { TaskLine, taskKeys, useTickOff } from './tasks-view'
import type { TaskTime } from './task-time'
import { VirtualList, typing } from './ui'

/** These tasks as the rows their tree draws now, folded as they are everywhere (lib/tasks.ts treeRows). */
export function useTaskRows(list: Task[], tasks: Task[]): TreeRow[] {
  const [folds] = useKidFolds()
  const every = useEvery(tasks)
  return useMemo(() => treeRows(list, every, (task) => folds.get(task.id) ?? false), [list, every, folds])
}

/** What a tree row says of its place, for the lines Branches draws and the glide its fold makes. */
export const twigs = (row: TreeRow): Record<string, string | undefined> => ({
  'data-twig-id': row.open ? row.task.id : undefined,
  'data-twig-of': row.under?.id,
  'data-subtask-of': row.under?.id
})

/**
 * The task a subtask belongs to, where that task is on another day: its name alone, quiet, over the subtasks that are
 * here. Pressed, it opens; on a sheet that opens nothing (Close the day) it is the name and no more.
 */
export function ParentLine({ task, onOpen, className = '' }: { task: Task; onOpen?: () => void; className?: string }): React.JSX.Element {
  const name = <span className="private-text min-w-0 truncate">{taskName(task.title).text}</span>
  if (!onOpen) return <span data-parent-line={task.id} data-private={task.private ? '' : undefined} className="flex min-w-0 text-muted-foreground">{name}</span>
  return (
    <button type="button" data-parent-line={task.id} data-private={task.private ? '' : undefined} onClick={onOpen}
      className={`flex w-full min-w-0 cursor-pointer items-center gap-3 rounded-md text-left text-muted-foreground transition-colors hover:text-foreground ${className}`}>
      {/* A dot in the circle's column, where the tree line starts: this one is not here to be ticked. */}
      <span aria-hidden data-twig-anchor="" className="grid size-[1.0588rem] shrink-0 place-items-center"><span className="size-1.5 shrink-0 rounded-full bg-current opacity-60" /></span>
      {name}
    </button>
  )
}

/**
 * Some of the tasks (a day of the week, a day to come) as Tasks lists them: Tasks' own row (TaskLine), each subtask
 * under its task on the tree line, folded at its count, the fold gliding.
 */
export function TaskTree({ rows, every, time, onOpen, menu, click, picked, run, page = false, cursor, keepsDone = false, arrives = false, said }: {
  rows: TreeRow[]
  every: Task[]
  time: TaskTime
  onOpen?: (type: string, id: string) => void
  /** A row's right-click menu. */
  menu: (task: Task) => RowItem[]
  /** A click that picked the row rather than opening it. */
  click?: (event: React.MouseEvent, task: Task) => boolean
  picked?: (task: Task) => boolean
  run?: (task: Task) => Run | undefined
  /** On a page's own edges, as Tasks' list is, and only the rows in view drawn, however many there are. */
  page?: boolean
  /** The task the page's keyboard is on: its row is lit, and answers Tasks' keys (`taskKeys`). */
  cursor?: string
  /** Done ones are listed here too, so one ticked stays, struck. */
  keepsDone?: boolean
  /** Its rows come in one after another as it is unfolded, as Tasks' Maybe does. */
  arrives?: boolean
  /** Tags the page says already (a tag's own page): on no row. */
  said?: string[]
}): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  const turn = useKidsTurn(box)
  const { ticking, press } = useTickOff(260, every)
  const open = (task: Task): void => void (onOpen && (chime('open'), onOpen('task', task.id)))
  // Split, only the pane in front answers keys.
  const here = useHere()
  const lit = cursor ? rows.find((row) => !row.lent && row.task.id === cursor)?.task : undefined
  const now = useRef({ here, lit, press })
  now.current = { here, lit, press }
  useEffect(() => {
    if (!cursor) return
    const onKey = (event: KeyboardEvent): void => {
      const { here, lit, press } = now.current
      if (lit && here() && !typing() && !event.defaultPrevented) taskKeys(event, lit, press)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [cursor])
  // Only as it unfolds: a row scrolled to later is simply there.
  const unfolded = useRef(performance.now())
  const comes = arrives && performance.now() - unfolded.current < 600
  const edge = page ? 'list-ink' : '-mx-2 px-2'
  const draw = (row: TreeRow, at: number): React.JSX.Element => {
    const { task, under } = row
    // Under a task of this list it stays when ticked, struck, as on Tasks, and goes with that task; else it goes.
    const goes = !keepsDone && ticking(under && !rows.some((one) => one.lent && one.task.id === under.id) ? under.id : task.id)
    const motion = goes ? 'mf-tick-leave' : comes ? 'mf-arrive' : ''
    const late = comes && !goes && at > 0 ? { animationDelay: `${Math.min(at, 8) * 30}ms` } : undefined
    return row.lent ? <div {...twigs(row)} className={motion} style={late}><ParentLine task={task} onOpen={() => open(task)} className={`pt-2 pb-1 ${page ? edge : `${edge} w-[calc(100%+1rem)]`}`} /></div> : (
      <RowMenu items={() => menu(task)}>
        <div data-task-row data-id={task.id} {...twigs(row)} data-done-today={task.status === 'done' ? '' : undefined} data-set-aside={page && task.heldAt ? '' : undefined} data-run={run?.(task)} data-cursor={task.id === cursor || undefined}
          className={`group group/item relative flex items-start gap-3 rounded-md py-2 transition-colors hover:bg-accent/40 ${edge} ${under ? (page ? 'ml-7' : 'ml-5') : ''} ${picked?.(task) ? PICKED : task.id === cursor ? 'bg-accent/40' : ''} ${motion}`} style={late}>
          <TaskLine task={task} time={time} under={!!under} going={ticking(task.id)} picked={picked?.(task)}
            // Its task's project and tags are said once, on its task.
            project={!!under && under.projectId === task.projectId} shared={under ? [...taskName(under.title).tags, ...(said ?? [])] : said}
            onTick={() => press(task)}
            onRow={(event) => click?.(event, task) || open(task)}
            more={row.kids.all > 0}
            extra={row.kids.all > 0 && <KidsFold id={task.id} kids={row.kids} open={row.open} onTurn={() => turn(task.id, !row.open)} />} />
        </div>
      </RowMenu>
    )
  }
  return (
    <div ref={box}>
      <Branches kids>
        {page
          ? <VirtualList items={rows} keyOf={(row) => row.task.id} estimate={80} cursor={lit ? rows.findIndex((row) => row.task.id === cursor) : undefined} className="list-edge">{draw}</VirtualList>
          : rows.map((row, at) => <div key={row.task.id} data-index="">{draw(row, at)}</div>)}
      </Branches>
    </div>
  )
}
