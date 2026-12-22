import { useMemo, useState } from 'react'
import { CAPTURE_TYPES } from '../capture-kinds/capture-kind-picker'
import type { CaptureMeta } from '../capture-list'
import { shownName, unloaded, useLive, haligtree, when, whenInLine, type Settings, type Task } from '@/lib/haligtree'
import { BUCKETS, bucket, placed, spanSaid, taskName } from '@/lib/tasks'
import { chime } from '@/lib/sound'
import { num, startOfDay, plural } from '../../../../main/dates'
import { TaskDate, TaskLength, TaskPriority, dayTone, notDone, taskMenu, type TaskNow } from './tasks-view'
import { tickRing, tickSaid } from './task-input'
import { SessionDot, TaskSpentWords, type TaskTime } from './task-time'
import type { Choice } from './display'
import type { Entry } from './note-list'
import type { RowItem } from './row-menu'
import { Count, Rolling, Tip, toast, quietly } from './ui'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { deadlineLoud, deadlineSaid, loudOf } from '@/lib/loud'
import { clipMiddle, quoted } from '../../../../main/clip'
import { Check, ListTodo as Checked, ChevronDown as Down, Link as Linked } from '@/components/ui/icons'

/**
 * Everything (the page at G L): every capture and every task in one list, a
 * filter over it to choose what shows. A task rides in the captures' list as
 * a row of its own kind, `task`, so the kind chips, the tag and date filters,
 * the sorts and the groups all take it as they take a note.
 */
export type Row = CaptureMeta & { task?: Task }

/** The kind a task goes by in the chips, the Display menu, its rows, search, Recent and the sidebar: one mark, one green. */
export const TASK_KIND = { id: 'task', label: 'Task', icon: Checked, tint: 'var(--tt-color-text-green)' } satisfies Choice

/** A task as a row of the list: its words, when it was made, and done or not. */
export const taskRow = (task: Task): Row => ({
  id: task.id, number: task.number, title: task.title, label: task.title, kind: 'task',
  status: task.status, source: '', private: 0, pinnedAt: null, remindAt: null,
  capturedAt: task.createdAt, editedAt: task.completedAt, attribution: null, device: null, elapsedMs: null,
  weather: null, medium: null, closedAt: task.completedAt, archivedAt: null, importedAt: null, task
} as unknown as Row)

/** Which tasks show: the ones still to do, the done ones, or both. */
export type TaskState = 'open' | 'done' | 'all'
const STATES: Choice[] = [
  { id: 'open', label: 'Open', tip: 'Tasks not done yet' },
  { id: 'done', label: 'Done', tip: 'Tasks you have ticked off' },
  { id: 'all', label: 'Both', tip: 'Tasks to do and done' }
]
export const showsTask = (state: TaskState) => (task: Task): boolean =>
  task.status !== 'dropped' && (state === 'all' || (state === 'done' ? task.status === 'done' : task.status === 'open'))

/** A choice kept in this browser, as every list keeps its Display: how you look, not data. */
function useKept<T extends string>(key: string, read: (kept: string | null) => T): [T, (next: T) => void] {
  const [state, setState] = useState<T>(() => {
    try {
      return read(localStorage.getItem(key))
    } catch {
      return read(null)
    }
  })
  return [state, (next) => {
    setState(next)
    try {
      localStorage.setItem(key, next)
    } catch {
      // Not kept, but still applied.
    }
  }]
}

/** Open, Done or Both, kept. */
export const useTaskState = (): [TaskState, (state: TaskState) => void] =>
  useKept<TaskState>('view:everything:tasks', (kept) => (kept === 'done' || kept === 'all' ? kept : 'open'))

/**
 * Notes made into tasks: hidden at first, since the task stands for them and
 * the same thing twice in a row reads as a mistake; one chip shows them again.
 */
export const useMadeShown = (): [boolean, (on: boolean) => void] => {
  const [kept, keep] = useKept<'shown' | 'hidden'>('view:everything:made', (one) => (one === 'shown' ? 'shown' : 'hidden'))
  return [kept === 'shown', (on) => keep(on ? 'shown' : 'hidden')]
}

/** The words of the box that brings captures made into tasks back into the list. */
const MADE_SAID = 'Also show captures already made into tasks'

/**
 * A box to tick under the kind chips, worded as what it does to the list:
 * captures you already made into tasks, hidden for their tasks, shown again.
 * Not a chip, so it never reads as one more kind.
 */
export function MadeChip({ on, hidden, onChange }: { on: boolean; hidden: number; onChange: (on: boolean) => void }): React.JSX.Element {
  const tip = on
    ? 'Each shows beside the task it became. Untick to hide them again'
    : `${plural(hidden, 'capture is', 'captures are')} hidden, since the task shows instead`
  return (
    <span data-made-chip className="flex min-w-0 items-center">
      <Tip label={tip}>
        <button type="button" aria-pressed={on} onClick={() => (chime(on ? 'off' : 'on'), onChange(!on))}
          className="group/made flex min-h-6 items-center gap-2 text-left rounded-md py-0.5 pr-1.5 text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 aria-pressed:text-foreground">
          <span className={`flex size-3.5 shrink-0 items-center justify-center rounded-[4px] border transition-colors ${on ? 'border-[var(--tt-brand-color-400)] bg-[var(--tt-brand-color-400)] mf-on-accent' : 'border-input group-hover/made:border-foreground/40'}`}>
            {on && <Check className="size-2.5" />}
          </span>
          {MADE_SAID}
          {!on && hidden > 0 && <Count n={hidden} className="rounded bg-accent px-1 text-(--mf-muted-strong)" />}
        </button>
      </Tip>
    </span>
  )
}

/**
 * The box that brings tasks and notes hidden until a later day back into
 * every list, as the one above does for captures made into tasks. Only there
 * while something is hidden, or while it is ticked.
 */
export function SnoozedChip(): React.JSX.Element | null {
  const hidden = useLive(haligtree.snoozed, [] as string[]).length
  const on = !!useLive(haligtree.settings, null as Settings | null)?.showSnoozed
  if (!on && !hidden) return null
  return (
    <span data-snoozed-chip className="flex min-w-0 items-center">
      <Tip label={on ? 'Each says the day it comes back. Untick to hide them again' : `${num(hidden)} hidden until a later day`}>
        <button type="button" aria-pressed={on} onClick={() => (chime(on ? 'off' : 'on'), void haligtree.setSettings({ showSnoozed: !on }))}
          className="group/made flex min-h-6 items-center gap-2 text-left rounded-md py-0.5 pr-1.5 text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 aria-pressed:text-foreground">
          <span className={`flex size-3.5 shrink-0 items-center justify-center rounded-[4px] border transition-colors ${on ? 'border-[var(--tt-brand-color-400)] bg-[var(--tt-brand-color-400)] text-[var(--on-brand,white)]' : 'border-input group-hover/made:border-foreground/40'}`}>
            {on && <Check className="size-2.5" />}
          </span>
          {SNOOZED_SAID}
          {!on && hidden > 0 && <Count n={hidden} className="rounded bg-accent px-1 text-(--mf-muted-strong)" />}
        </button>
      </Tip>
    </span>
  )
}
/** The words of that box. */
const SNOOZED_SAID = 'Also show what is hidden until a later day'

/** What each task was made from, and what each capture became: one read for the whole list. */
/** `binned`: notes made only into tasks now in the Bin. */
export type Sources = { from: Map<string, string[]>; became: Map<string, string[]>; binned: Set<string>; /** Read at least once: before then, nothing is known to be made into a task. */ ready: boolean }
export function useSources(on: boolean): Sources {
  // Kept by name, so Everything opened again starts knowing which captures became tasks.
  const pairs = useLive(() => (on ? haligtree.taskSources() : Promise.resolve([])), [] as { task: string; capture: string; binned: number }[], [on], undefined, 'task-sources')
  return useMemo(() => {
    const from = new Map<string, string[]>()
    const became = new Map<string, string[]>()
    const inBin = new Set<string>()
    for (const { task, capture, binned } of pairs) {
      if (binned) {
        inBin.add(capture)
        continue
      }
      ;(from.get(task) ?? from.set(task, []).get(task)!).push(capture)
      ;(became.get(capture) ?? became.set(capture, []).get(capture)!).push(task)
    }
    // Made into tasks that are all in the Bin now: gone there with them.
    const binned = new Set([...inBin].filter((capture) => !became.has(capture)))
    return { from, became, binned, ready: !unloaded(pairs) }
  }, [pairs])
}

/** The words of the cue: where a task came from, or what a note became. */
export const fromSaid = (n: number): string => (n === 1 ? 'from a capture' : `from ${num(n)} captures`)
export const becameSaid = (n: number): string => (n === 1 ? 'became a task' : `became ${num(n)} tasks`)

/**
 * A quiet "this came from that" in a row's line: a task made from captures,
 * or a capture made into tasks. One opens it at a click; several list
 * themselves in a small menu, each opening at a click. Inside the row's own
 * button, so every press stops here and never opens the row as well.
 */
export function MadeCue({ kin, said, way, onOpen }: { kin: { id: string; title: string }[]; said: string; way: 'from' | 'became'; onOpen: (id: string) => void }): React.JSX.Element {
  const stop = (event: React.SyntheticEvent): void => event.stopPropagation()
  const lead = way === 'from' ? 'Made from' : 'Became'
  const named = (title: string): string => quoted(shownName(title), 60, clipMiddle)
  const face = (click?: () => void): React.JSX.Element => (
    <span role="button" tabIndex={0} data-made-cue={way} data-made-n={kin.length}
      onPointerDown={stop} onMouseDown={stop} onDoubleClick={stop}
      onClick={(event) => (stop(event), click?.())}
      // Reached by Tab and pressed by Enter or Space, as a button is; the row's own keys never see it.
      onKeyDown={(event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return
        stop(event)
        // With several, the menu opens on its own keys.
        if (click) (event.preventDefault(), click())
      }}
      className="-my-1 inline-flex items-center gap-1 rounded-sm py-1 whitespace-nowrap text-muted-foreground decoration-muted-foreground/50 underline-offset-2 transition-colors hover:text-foreground hover:underline data-[state=open]:text-foreground">
      <Linked className="size-3 shrink-0" />{said}
    </span>
  )
  if (kin.length === 1) return <Tip label={`${lead} ${named(kin[0].title)}. Click to open it`}>{face(() => onOpen(kin[0].id))}</Tip>
  return (
    <DropdownMenu modal={false}>
      <Tip label={`${lead} ${kin.slice(0, 3).map((one) => named(one.title)).join(', ')}${kin.length > 3 ? ` and ${num(kin.length - 3)} more` : ''}`}>
        <DropdownMenuTrigger asChild>{face()}</DropdownMenuTrigger>
      </Tip>
      <DropdownMenuContent align="start" className="w-auto max-w-[min(20rem,calc(100vw-24px))]" onClick={stop} onPointerDown={stop} onDoubleClick={stop} onContextMenu={stop}>
        <DropdownMenuLabel>{lead}</DropdownMenuLabel>
        {kin.map((one) => (
          <DropdownMenuItem key={one.id} data-made-pick={one.id} onSelect={() => onOpen(one.id)}>
            {/* Cut in the middle: titles made from one source often differ only at the end. */}
            <span className="block max-w-[18rem] min-w-0 truncate">{clipMiddle(one.title, Math.max(12, 38 - (one.title.match(/\p{Extended_Pictographic}/gu)?.length ?? 0))) || 'New note'}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/**
 * Open, Done or Both, inside the Task chip itself, after its name: "Task ·
 * Open ⌄". It belongs to tasks, so it sits on them, and it goes when tasks
 * are not on show. A click opens the three, the one chosen ticked.
 */
export function TaskStateMenu({ state, onState }: { state: TaskState; onState: (state: TaskState) => void }): React.JSX.Element {
  const now = STATES.find((one) => one.id === state)!
  return (
    <DropdownMenu modal={false}>
      <Tip label="Which tasks show: open, done or both">
        <DropdownMenuTrigger asChild>
          <button type="button" data-task-state={state} aria-label={`Which tasks: ${now.label}`}
            className="mf-hit relative flex h-full items-center gap-0.5 rounded-full pr-2 pl-1 text-foreground/85 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 data-[state=open]:text-foreground data-[state=open]:[&>svg]:rotate-180">
            <span aria-hidden className="text-muted-foreground">·</span>
            <span className="pl-0.5 font-medium"><Rolling text={now.label} /></span>
            {/* Turned by its button's rule, never by group-data-[state=open]: Tailwind writes that as
                :is([data-state=open] *), and Chromium then restyles everything inside any element whose data-state
                changes, which is every menu's trigger (the reader's whole article: three seconds). */}
            <Down className="size-3 text-muted-foreground transition-transform duration-150" />
          </button>
        </DropdownMenuTrigger>
      </Tip>
      <DropdownMenuContent align="start" className="min-w-52">
        <DropdownMenuLabel>Which tasks show</DropdownMenuLabel>
        {STATES.map((one) => (
          <DropdownMenuItem key={one.id} role="menuitemradio" aria-checked={one.id === state} data-task-state-pick={one.id}
            onSelect={() => (chime('tap'), onState(one.id as TaskState))} className="items-start gap-2 text-control">
            <Check className={`mt-0.5 size-3.5 shrink-0 ${one.id === state ? '' : 'invisible'}`} />
            <span className="flex flex-col">
              <span>{one.label}</span>
              <span className="text-xs text-muted-foreground">{one.tip}</span>
            </span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/**
 * The circle a task is ticked with, the same as Today's; a done one filled, a click opens it again. Ticked, it leaves in
 * Tasks' one motion (useTickOff, main.css .mf-tick-leave on its row): filled and struck, held, then faded as its room
 * closes, saved after; with Motion off it simply goes.
 */
function TaskTick({ task, tick }: { task: Task; tick: Tick }): React.JSX.Element {
  const done = task.status === 'done'
  const going = tick.ticking(task.id)
  return (
    <Tip label={done ? 'Not done after all: back on your list' : `${tickSaid('Mark it done', task.priority)}  E`}>
      <button type="button" data-task-tick data-priority={task.priority || undefined} aria-label={done ? 'Not done' : tickSaid('Complete', task.priority)}
        onClick={(event) => {
          event.stopPropagation()
          if (done) return notDone(task)
          tick.tickOff(task)
        }}
        className="group/tick relative flex size-[1.0588rem] shrink-0 after:absolute after:-inset-[3px] after:rounded-full items-center justify-center rounded-full border-[1.5px] border-muted-foreground/60 transition-colors hover:bg-accent"
        style={going || done ? { background: 'var(--tt-color-text-green)', borderColor: 'var(--tt-color-text-green)' } : tickRing(task.priority)}>
        <Check className={`size-3 transition-opacity ${going || done ? 'text-background opacity-100' : 'opacity-0 group-hover/tick:opacity-60'}`} />
      </button>
    </Tip>
  )
}

/** The list's one ticking-off (useTickOff in tasks-view.tsx), shared by its task rows and its E key. */
export type Tick = { ticking: (id: string) => boolean; tickOff: (task: Task) => void }

/** A task as the list draws it: its tick, its words and tags, when, its priority and its subtasks counted, and its usual menu. */
export function taskEntry(task: Task, { open, now, done, time, tick, kids = [] }: { open: () => void; now: TaskNow; done?: () => void; tick: Tick; /** Its subtasks, light and full (item 286), for its count. */ kids?: Task[]; /** The time on the list's tasks and the session running on one (task-time.tsx). */ time?: TaskTime }): Entry {
  const { text, tags } = taskName(task.title)
  const later = bucket(task)
  const finished = task.status === 'done'
  return {
    id: task.id,
    type: 'task',
    title: text || task.title,
    tags,
    icon: TASK_KIND.icon,
    tint: TASK_KIND.tint,
    leaving: !finished && tick.ticking(task.id),
    // A focus session running on it: the dot beside its tick, in the room the row keeps for a note's picture
    // (none in the compact list, whose room is the tick's own width).
    lead: <><TaskTick task={task} tick={tick} />{time && <SessionDot id={task.id} time={time} className="absolute inset-y-0 right-0 flex w-3 items-center justify-center [.size-4>&]:hidden" />}</>,
    // When it is to be done, in Today's colours; a done one says when it was.
    // Late said in words as well as red: a colour alone is a code to learn.
    // A task that runs over days says how far through, in today's colour, never late while it runs (item 307).
    age: finished ? (task.completedAt ? `Done ${whenInLine(task.completedAt)}` : 'Done') : spanSaid(task) ?? (task.dueAt ? `${loudOf(task.dueAt) === 'late' ? 'Late · ' : ''}${when(task.dueAt, !!task.allDay)}` : undefined),
    ageTint: finished ? undefined : spanSaid(task) ? dayTone(new Date().toISOString()) : dayTone(task.dueAt),
    ageLoud: finished ? undefined : spanSaid(task) ? 'today' : loudOf(task.dueAt),
    ageEdit: finished || !task.dueAt ? undefined : (age) => <TaskDate task={task} tip={loudOf(task.dueAt) === 'late' ? 'Late: the day you meant to do it has passed' : 'When you mean to do it'} className="shrink-0">{age}</TaskDate>,
    alert: !finished && task.deadline ? { text: deadlineSaid(task.deadline, !task.deadlineTimed), kind: deadlineLoud(task.deadline)! } : undefined,
    sub: (() => {
      const said = finished ? '' : [
        later && BUCKETS[later],
        !task.dueAt && !task.deadline && !later && 'No date',
        task.recurrence && `Repeats ${task.recurrence}`,
        task.waitingOn && `Waiting on ${task.waitingOn}`,
        kids.length > 0 && `${num(kids.filter((one) => one.status === 'done').length)}/${num(kids.length)} subtasks`
      ].filter(Boolean).join(' · ')
      // The time spent on it, last in its small line; a done one says its final time.
      const spent = time?.of(task.id) ? <TaskSpentWords task={task} time={time} lead={said ? ' · ' : ''} /> : null
      return said || spent ? <>{said}{spent}</> : undefined
    })(),
    marks: (
      <>
        <TaskPriority task={task} />
        {/* Its length once it has one: the faint “+ time” is Tasks' own rows' (main.css shows it nowhere else), and unseen here
            it still took 60px, so every task's name was cut short beside empty room. The task's own page sets it. */}
        {!!task.estimate && <TaskLength task={task} />}
      </>
    ),
    dim: finished,
    // Struck as it leaves, as Tasks strikes it.
    done: finished || tick.ticking(task.id),
    menu: taskMenu(task, { open, now, complete: done ?? (() => tick.tickOff(task)) }) as RowItem[]
  }
}

/**
 * Tasks alone, grouped as Today and Upcoming group them: what is late, today,
 * the days ahead, the later lists, what has no date, and what is done.
 */
export function taskGroups(rows: Row[]): [string, Row[]][] {
  const open = rows.filter((one) => one.task?.status === 'open')
  const day = (one: Row): number => placed(one.task!) ?? Infinity
  const byDay = (a: Row, b: Row): number => day(a) - day(b) || (a.task!.priority || 5) - (b.task!.priority || 5)
  const later = (one: Row): boolean => !!bucket(one.task!) && !one.task!.deadline
  return ([
    ['Overdue', open.filter((one) => day(one) < startOfDay()).sort(byDay)],
    ['Today', open.filter((one) => day(one) >= startOfDay() && day(one) < startOfDay(1)).sort(byDay)],
    ['Upcoming', open.filter((one) => day(one) >= startOfDay(1) && day(one) < Infinity).sort(byDay)],
    ['Later', open.filter((one) => day(one) === Infinity && later(one))],
    // Caught as a task in the box but not on a list yet: no date either.
    ['No date', [...open.filter((one) => day(one) === Infinity && !later(one)), ...rows.filter((one) => !one.task && one.kind === 'todo')]],
    ['Done', rows.filter((one) => one.task?.status === 'done').sort((a, b) => (b.task!.completedAt ?? '').localeCompare(a.task!.completedAt ?? ''))]
  ] as [string, Row[]][]).filter(([, list]) => list.length)
}

/** What a kind is called, many of it: for the empty page of a filter. */
const many = (id: string): string => (id === 'task' ? 'tasks' : (CAPTURE_TYPES.find((type) => type.id === id)?.many ?? 'Notes').toLowerCase())

/** The empty page for what the filter chose: what it would hold, and how to get some. */
export function emptyFor(kinds: string[], state: TaskState, filtered: boolean, made = 0): { title: string; body: string } {
  const onlyTasks = kinds.length === 1 && kinds[0] === 'task'
  // All that is left are notes made into tasks, hidden for their tasks: say so, and how to see them.
  if (made && !onlyTasks) return { title: 'Nothing else here', body: `${plural(made, 'capture you made into a task is', 'captures you made into tasks are')} hidden, since the task shows instead. Tick ${quoted(MADE_SAID, 80)} above to see ${made === 1 ? 'it' : 'them'}.` }
  if (onlyTasks && state === 'done') return { title: 'Nothing done yet', body: 'Tick a task off, here or on Today, and it shows here with the day you did it.' }
  if (onlyTasks && state === 'open') return { title: 'Nothing to do', body: 'Every task is done. Choose “Done” on the “Task” chip above to see them, or add one in Today or Upcoming.' }
  if (onlyTasks) return { title: 'No tasks yet', body: 'Add one in Today or Upcoming, or press ⌘. anywhere and write it with a day: “call the dentist Friday”.' }
  if (filtered) return { title: 'Nothing matches', body: 'The other filters hide everything here. Clear them in Display (F), or choose another kind above.' }
  if (kinds.length) {
    const names = kinds.map(many)
    const said = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} or ${names.at(-1)}`
    return { title: `No ${said} yet`, body: `${kinds.includes('task') ? 'Add a task in Today or Upcoming. ' : ''}Press ⌘. in any app to catch a thought; change its kind in quick capture. Click a chosen kind above to show the rest again.` }
  }
  return { title: 'Nothing here yet', body: 'Press ⌘. in any app to catch a thought, or add a task in Today. Everything you keep shows here.' }
}

/** Done, many at once: one notice, one sound and one Undo for the lot. */
export async function doneTasks(tasks: Task[]): Promise<void> {
  if (!tasks.length) return
  const was = await haligtree.doneTasks(tasks.map((task) => task.id))
  chime('done')
  const undo = (): void => void haligtree.undoneTasks(tasks.map((task, at) => ({ id: task.id, was: was[at] })))
  // One tick shows itself; many at once are counted, with the way back.
  if (tasks.length === 1) quietly(undo)
  else toast(`${num(tasks.length)} done`, undo)
}
