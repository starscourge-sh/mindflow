import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'

import { TaskSite } from './task-site'
import { chime } from '@/lib/sound'
import { keySaid } from '@/lib/keys'
import { byKeys, EASE, shift } from '@/lib/motion'
import { loud } from '@/lib/loud'
import { useLive, haligtree, type Finished, type Task } from '@/lib/haligtree'
import { dayKey, num } from '../../../../main/dates'
import { APP_NAME } from '../../../../main/name'
import { clock, useMinute } from '@/lib/clock'
import { doneOnToday, isLate, kidCounts, onToday, taskName, todayInOrder, topCount, useEvery, useKidFolds } from '@/lib/tasks'
import { frogOn } from '@/lib/day-plan'
import { Check } from '@/components/ui/icons'
import { Tags, Tip } from './ui'
import { Struck, Tick } from './marks'
import type { Moment } from './celebrate'
import { GRACE } from './sticky-note'
import { tickRing, tickSaid } from './task-input'
import { ThreeMark, useTodayHeard } from './day-list'
import { Branches } from './branches'
import { KidsFold } from './kids-fold'
import { stickyMenu } from './row-menu'
import { TaskRename, TouchedDot, openUnlessRenamed, pressSaid, pressTask, taskMenu, useTaskNaming, useTaskNow } from './tasks-view'
import { SessionDot, SpentTip, useTaskTime } from './task-time'

/*
 * Today's tasks as they stand over the desktop, for the two places that draw them: open out of the strip at the
 * screen's edge in a goal's look (today-card.tsx), and kept on screen as a yellow sticky (today-sticky.tsx). What is on
 * the list, its order, its ticks and its rows are all here, once; each place adds only its own paper and head.
 */

/** Today opened in Haligtree; with ⌥ held, its card comes off the desktop as it does. */
export const openToday = (event: React.MouseEvent): void => window.api.openSticky('view', 'today', 'Today', event.altKey)
const openTask = (task: Task): void => (chime('open'), window.api.openSticky('task', task.id, task.title, false))
/**
 * An open task's name: a click opens it in Haligtree; a double-click makes it a field where it stands, as on Tasks
 * (tasks-view.tsx useTaskNaming, TaskRename; the owner, 12 Dec: "if i double click on the titles i should be able to
 * rename in place"). The first click of the two still opens it, as one click does.
 */
function StickyTaskName({ task, alone, time, tick, taskNow }: { task: Task; /** Drawn without the task it is a subtask of. */ alone: boolean; time: ReturnType<typeof useTaskTime>; tick: (task: Task) => void; taskNow: ReturnType<typeof useTaskNow> }): React.JSX.Element {
  const { naming, done, pressed } = useTaskNaming(task.id)
  if (naming) return <TaskRename task={task} onDone={done} />
  return (
    <SpentTip task={task} time={time} first={alone && task.stepOfTitle ? `Part of ${taskName(task.stepOfTitle).text}` : undefined}>
    <button type="button" data-task-title data-sticky-task={task.id} onClick={(event) => (event.detail === 1 && pressed(), openUnlessRenamed(event, () => openTask(task)))}
      onContextMenu={(event) => (event.preventDefault(), void stickyMenu(taskMenu(task, { open: () => openTask(task), complete: () => tick(task), now: taskNow }), { x: event.clientX, y: event.clientY }))}
      className="relative min-w-0 text-left leading-snug text-foreground decoration-foreground/30 underline-offset-2 after:absolute after:-inset-y-1 after:inset-x-0 hover:underline">
      {taskName(task.title).text}
    </button>
    </SpentTip>
  )
}

/** A task ticked here: kept in its place, struck through, with what to put back if it is unticked. */
type Ticked = { task: Task; was?: Finished; pen?: boolean }

/** What is on Today's card now, and what a tick on it does. */
export type TodayList = {
  /** False until the tasks are first read: nothing is said to be empty before then. */
  loaded: boolean
  today: string
  rows: Task[]
  order: ReturnType<typeof todayInOrder>
  counts: ReturnType<typeof kidCounts>
  /** The day's own tasks, light subtasks and guests aside: what is counted. */
  todos: Task[]
  finished: number
  left: number
  /** How many late ones wait on Tasks, off this list. */
  late: number
  allDone: boolean
  all: Task[]
  ticked: Record<string, Ticked>
  struck: (task: Task) => boolean
  tick: (task: Task) => void
  fold: (id: string) => void
  time: ReturnType<typeof useTaskTime>
  taskNow: ReturnType<typeof useTaskNow>
  /** The celebration for the list all done, while it plays. */
  cheer: Moment | null
  cheered: () => void
}
export function useTodayList(): TodayList {
  const tasks = useLive(haligtree.tasks, undefined as Task[] | undefined)
  // The frog and how a task's time coming is told: Today's order reads both, as Tasks › Today does.
  const settings = useLive(haligtree.settings, null as Awaited<ReturnType<typeof haligtree.settings>> | null)
  // Drawn again when Today's sort or its three change in the main window.
  useTodayHeard()
  // Subtasks folded open or shut, as they are on every list (lib/tasks.ts useKidFolds).
  const [, setKidFolds] = useKidFolds()
  // A session running and the frog, for each task's right-click menu.
  const taskNow = useTaskNow()
  // The time on these tasks and the session running on one (task-time.tsx).
  const time = useTaskTime()
  // Looked at again each minute, so midnight turns the day over.
  const now = useMinute()
  const [ticked, setTicked] = useState<Record<string, Ticked>>({})
  // ⌘W takes it off the desktop: the window has no close of its own.
  useEffect(() => {
    const key = (event: KeyboardEvent): void => {
      if (!event.metaKey || keySaid(event).toLowerCase() !== 'w') return
      event.preventDefault()
      chime('unstick')
      window.api.takeDownSticky('Today')
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [])

  // What is on Today, by the rule the sidebar and Today's brief count by, and
  // those of them done today; a tick here keeps its row even once a routine
  // has moved on to its next day.
  const today = dayKey(now)
  const all = useEvery(tasks ?? [])
  // Only what is for today: late ones are not mixed in, but counted on one quiet line under the list that opens them.
  // Late by the one rule (lib/tasks.ts isLate): a task over days once its last day is gone, never one in Maybe.
  const doneToday = all.filter((task) => doneOnToday(task))
  const byId = new Map(doneToday.map((task) => [task.id, task]))
  // A tick made today, that is: one from yesterday fades with the rest.
  for (const [id, one] of Object.entries(ticked)) if (!byId.has(id) && dayKey(one.was?.doneAt ?? now) === today) byId.set(id, one.task)
  // In Tasks › Today's order (lib/tasks.ts todayInOrder): its three first, then its own sort, each subtask under its task
  // (the owner, 3 Dec: "why does the 2 list disagree"; this list ran by priority, a subtask loose, the three nowhere).
  const frog = frogOn(settings, today)
  const order = todayInOrder(all, { frog, notify: settings?.notify, top: topCount(settings), kept: [...byId.values()] })
  // Late ones stay counted on their own line (above). One of the day's three, or the frog, stays though late: it is one of the day's own. A subtask goes with its task.
  const mine = (task: Task): boolean => !isLate(task, today) || order.three.includes(task.id) || task.id === frog
  const shownTop = new Set(order.tasks.filter((task) => !order.nested.has(task.id) && mine(task)).map((task) => task.id))
  const rows = order.tasks.filter((task) => (order.nested.has(task.id) ? shownTop.has(task.stepOf ?? '') : shownTop.has(task.id)))
  const lateOnes = all.filter(onToday).filter((task) => isLate(task, today) && !rows.some((one) => one.id === task.id))
  // Counted as Tasks counts: a light subtask is a step of its task, never a task of its own.
  // A subtask drawn under its task from another day, or done before today (`guests`), is not one of today's either.
  const todos = rows.filter((task) => !task.light && !order.guests.has(task.id))
  // Every task here with subtasks, for the fold beside its name.
  const counts = kidCounts(all)
  const fold = (id: string): void => (chime(order.parents.has(id) ? 'fold' : 'slide'), setKidFolds((was) => new Map(was).set(id, !order.parents.has(id))))
  const struck = (task: Task): boolean => !!ticked[task.id] || task.status === 'done'
  const finished = todos.filter(struck).length

  const forget = (id: string): void => setTicked((one) => Object.fromEntries(Object.entries(one).filter(([key]) => key !== id)))
  const tick = (task: Task): void => {
    const was = ticked[task.id]?.was
    // Still saving the tick: nothing to put back yet.
    if (ticked[task.id] && !was && task.status !== 'done') return
    if (was || task.status === 'done') {
      chime('off')
      forget(task.id)
      void (was ? haligtree.undoneTask(task.id, was) : haligtree.saveTask(task.id, { status: 'open' }))
      return
    }
    // One task ticked gets the tick's sound and its own stroke, nothing more:
    // the card is kept for the list all done (All done, below).
    chime('done')
    const pen = !byKeys()
    setTicked((one) => ({ ...one, [task.id]: { task, pen } }))
    void haligtree.doneTask(task.id).then((was) => setTicked((one) => ({ ...one, [task.id]: { task, was, pen } })))
  }

  // From some left to none left, held a moment so an untick straight after takes it back unseen.
  const allDone = todos.length > 0 && finished === todos.length
  const wasDone = useRef<boolean | undefined>(undefined)
  const [cheer, setCheer] = useState<Moment | null>(null)
  const loaded = tasks !== undefined
  useEffect(() => {
    if (!loaded) return
    const before = wasDone.current
    wasDone.current = allDone
    if (before !== false || !allDone) return
    const timer = setTimeout(() => void haligtree.stickyDone('today').then((moment) => moment && setCheer(moment)), GRACE)
    return () => clearTimeout(timer)
  }, [allDone, loaded])

  return { loaded, today, rows, order, counts, todos, finished, left: todos.length - finished, late: lateOnes.length, allDone, all, ticked, struck, tick, fold, time, taskNow, cheer, cheered: () => setCheer(null) }
}

/** Its rows: each task tickable where it is, its subtasks hung off it, a tick struck through by hand and kept in its place. */
export function TodayRows({ list }: { list: TodayList }): React.JSX.Element {
  const { loaded, today, rows, order, counts, todos, all, ticked, struck, tick, fold, time, taskNow } = list
  return (
    <>
      {loaded && !todos.length && <p className="my-1 text-muted-foreground">Nothing due today. A task you give today’s date shows up here.</p>}
      {/* A task's subtasks hang off its tick on the tree line, as on Tasks (Branches). */}
      <Branches kids>
      <ul>
        <AnimatePresence initial={false}>
          {rows.map((task) => {
            const done = struck(task)
            const late = isLate(task, today)
            const pen = !!ticked[task.id]?.pen
            const rank = order.three.indexOf(task.id) + 1
            const kids = (!order.nested.has(task.id) && counts.get(task.id)) || { done: 0, all: 0 }
            return (
              <motion.li key={task.id} layout="position" data-sticky-row={task.id} data-private={task.private ? '' : undefined} data-twig-id={order.parents.has(task.id) ? task.id : undefined} data-twig-of={order.nested.has(task.id) ? task.stepOf ?? undefined : undefined}
                className={`relative flex items-start gap-2 py-1 ${order.nested.has(task.id) ? 'ml-5' : ''}`}
                initial={{ opacity: 0, transform: shift('translateY(-4px)') }} animate={{ opacity: 1, transform: shift('translateY(0px)') }} exit={{ opacity: 0, transition: { duration: 0.15, ease: EASE } }}>
                {/* A focus session running on it: the dot in the middle of the card's side room, level with the tick. */}
                <SessionDot id={task.id} time={time} className="absolute top-1 right-full mr-[0.2rem] flex h-[calc(0.4em+0.875rem)] w-1.5 items-center" />
                {/* One of the day's three wears its number under its circle, as on Tasks and the Journal (TaskLine). */}
                <span className="flex shrink-0 flex-col items-center">
                <Tip label={done ? 'Not done after all' : pressSaid(task)}>
                <button type="button" data-task-tick data-twig-anchor="" data-priority={task.priority || undefined} role="checkbox" aria-checked={done} aria-label={tickSaid(taskName(task.title).text, done ? 0 : task.priority)} onClick={() => pressTask(task, tick, tick)}
                  className="relative after:absolute after:-inset-[5px] after:rounded-full mt-[0.2em] grid size-3.5 shrink-0 place-items-center rounded-full border-[1.5px] transition-[background-color,border-color,scale] duration-150 ease-in-out outline-none active:scale-90 focus-visible:ring-2 focus-visible:ring-ring/40"
                  style={{
                    borderColor: 'color-mix(in oklab, var(--muted-foreground) 70%, transparent)',
                    ...tickRing(task.priority),
                    ...(done ? { borderColor: 'var(--tt-color-text-green)', background: 'var(--tt-color-text-green)' } : {})
                  }}>
                  <Check className={`mf-unmarked size-2 text-white transition-[opacity,scale] duration-150 ease-in-out ${done ? 'scale-100 opacity-100' : 'scale-50 opacity-0'}`} strokeWidth={3} />
                  {done && <Tick seed={task.id} draw={pen} className="size-2.5 text-white" />}
                  <TouchedDot task={task} going={done} />
                </button>
                </Tip>
                {rank > 0 && <ThreeMark n={rank} done={done} className="mt-0.5 text-[0.6875rem] leading-none" />}
                </span>
                {/* Done, on one line: a pen line is drawn across one line of words. */}
                {/* Its words open it in Haligtree, its day, notes and steps all there. */}
                {done ? (
                  <span data-task-title className="mf-hand-struck min-w-0 flex-1 truncate leading-snug text-muted-foreground line-through decoration-foreground/40 transition-colors">
                    <Struck seed={task.id} draw={pen}>{taskName(task.title).text}</Struck>
                  </span>
                ) : (
                  <span className="flex min-w-0 flex-1 items-start gap-2">
                  {/* Right-clicked, the menu a task has on every list, drawn by the Mac: ours would not fit the sticky. The sticky's own menu stays on the rest of it. */}
                  {/* The time spent on it: said in its name's tip, the row having no small line. */}
                  {task.link && <span className="flex pt-[0.2rem]"><TaskSite task={task} /></span>}
                  <StickyTaskName task={task} alone={!order.nested.has(task.id)} time={time} tick={tick} taskNow={taskNow} />
                  {/* The tag right after the words, as every list has it. */}
                  <span className="flex min-w-0 max-w-[40%] shrink-0 pt-0.5"><Tags tags={taskName(task.title).tags.filter((one) => !order.nested.has(task.id) || !taskName(all.find((up) => up.id === task.stepOf)?.title ?? '').tags.includes(one))} alone /></span>
                  {kids.all > 0 && <KidsFold small id={task.id} kids={kids} open={order.parents.has(task.id)} onTurn={() => fold(task.id)} />}
                  </span>
                )}
                {!done && (late || (task.dueAt && !task.allDay)) && (
                  <span {...loud(late ? 'late' : undefined, `shrink-0 pt-px tabular-nums ${late ? '' : 'text-xs text-muted-foreground'}`)}>
                    {late ? 'Late' : clock(task.dueAt!)}
                  </span>
                )}
              </motion.li>
            )
          })}
        </AnimatePresence>
      </ul>
      </Branches>
    </>
  )
}

/** How many are late, on one line that opens Today where they stand; nothing when none is. */
export function TodayLate({ list, className = '' }: { list: TodayList; className?: string }): React.JSX.Element | null {
  if (!list.loaded || !list.late) return null
  return (
    <Tip label={`Open Today in ${APP_NAME}, where the late ones are`}>
      <button type="button" data-sticky-late onClick={(event) => (chime('open'), openToday(event))}
        className={`inline-flex cursor-pointer items-center gap-1.5 text-control font-semibold text-[color-mix(in_oklab,var(--tt-color-text-red)_78%,var(--foreground))] underline-offset-2 hover:underline ${className}`}>
        <span aria-hidden className="size-2 shrink-0 rounded-full bg-(--tt-color-text-red)" />
        {num(list.late)} late
      </button>
    </Tip>
  )
}
