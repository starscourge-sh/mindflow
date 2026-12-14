import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { TaskLink } from './task-site'
import { Plus } from 'lucide-react'
import { AnimatePresence, PresenceContext, motion } from 'motion/react'
import { EASE, byKeys, shift } from '@/lib/motion'

import { chime } from '@/lib/sound'
import { call, unloaded, useLive, haligtree, type Task } from '@/lib/haligtree'
import { exampleTasks } from '@/lib/examples'
import { Example } from './example'
import { BUCKETS, bucket, countedKid, makeListTasks, makeTask, nestSubtasks, noDate, onTab, standsIn, taskName, todayInOrder, topCount } from '@/lib/tasks'
import { readLines, tasksOf } from '../../../../main/day-lines'
import { Count, Empty, Kbd, Tags, typing, useListKeys, Strip, VirtualList } from './ui'
import { Orb } from './orb'
import { Chips, Display, arrange, useView } from './display'
import { TaskPriority, TaskRename, TaskWhen, landed, useTickOff, moveTo, taskFacets, taskMenu, useTaskNaming, useTaskNow } from './tasks-view'
import { DOT_IN_LINE, SessionDot, TaskSpent, useTaskTime, type TaskTime } from './task-time'
import { frogOn } from '@/lib/day-plan'
import { TaskInput, keptIn, setPriority, tickRing, tickSaid, useKept } from './task-input'
import { RowMenu } from './row-menu'
import { Tip } from '@/components/haligtree/ui'
import { Rest } from './scenery'
import { GlossButton, GlossLine } from './gloss-line'
import { num } from '../../../../main/dates'
import { useHere } from '@/lib/split'
import { readAhead } from '@/lib/early-read'
import { PICKED_ROW, useTaskPick } from './task-pick'
import { Check, ListTodo as ListChecks } from '@/components/ui/icons'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { Branches } from './branches'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { ThreeMark, useTodayHeard } from './day-list'

/** The task lists' sorts: by when each was made, either way; your own order is the list's as it stands. */
const TASK_SORTS: Record<string, (a: Task, b: Task) => number> = {
  newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
  oldest: (a, b) => a.createdAt.localeCompare(b.createdAt)
}
type Scope = 'today' | 'upcoming' | 'routines' | keyof typeof BUCKETS | 'backlog' | 'waiting' | 'new'
/** How far back "New" reaches: a task taken in the last two days, whatever list its date put it in. */
const NEW_MS = 2 * 864e5
const EMPTY: Record<Scope, { title: string; text: string }> = {
  today: { title: 'Nothing due today', text: 'A clear day. Anything with a date lands here on the day, and anything late stays on top until it is done.' },
  upcoming: { title: 'Nothing coming up', text: 'Put a day in the words, “friday” or “in 3 days”, and it waits here until then.' },
  routines: { title: 'No routines', text: '“bins every week” comes back each week on the same day. “every! 3 days” counts from when you last did it.' },
  month: { title: 'Nothing this month', text: 'Say “this month” in the words for something with no day yet that should still happen soon.' },
  year: { title: 'Nothing this year', text: '“this year” or “next month” keeps a task here, without a day, until you give it one.' },
  next: { title: 'Nothing next year', text: '“next year” keeps a task here, without a day, until the year comes round.' },
  someday: { title: 'Nothing for someday', text: '“learn Spanish someday”: the things you might do, kept where they do not nag.' },
  backlog: { title: 'Nothing without a date', text: 'A task with no date goes here, out of the way until you give it one.' },
  waiting: { title: 'Waiting on no one', text: 'Fill in “Waiting on…” on a task’s page and it comes here, with a day to chase them.' },
  new: { title: 'Nothing new', text: 'A task taken in the last two days waits here, newest first, whatever day it is for: open it to add to it or put it right.' }
}
// A task shows on the day it is scheduled, or the day it is due by if that is sooner.
// Today, Upcoming and No date hold what Tasks' Today, Upcoming and All's "No date" hold, by the same rules (lib/tasks.ts
// onTab), waiting ones too, so each chip's number is the one that page shows (the owner, 3 Dec: "why do i see more tasks
// only from the quick capture?"). `tip`: what its number counts.
const SCOPES: Record<Scope, { label: string; test: (task: Task) => boolean; tip?: string }> = {
  // Not one waiting on someone: Tasks' Today lists those apart and leaves them out of its "to go" (tasks-view.tsx `live`).
  today: { label: 'Today', test: (task) => !task.waitingOn && onTab('today', task), tip: 'Late or set for today, as Tasks’ Today counts them' },
  upcoming: { label: 'Upcoming', test: (task) => onTab('upcoming', task), tip: 'Set for a day to come, as Tasks’ Upcoming counts them' },
  // Next to Upcoming, in sight: a list made from the box is mostly here.
  backlog: { label: 'No date', test: (task) => onTab('alltasks', task) && noDate(task), tip: 'No day and on no later list, as “No date” in Tasks’ All counts them' },
  routines: { label: 'Routines', test: (task) => !!task.recurrence },
  month: { label: BUCKETS.month, test: (task) => !task.waitingOn && bucket(task) === 'month' },
  year: { label: BUCKETS.year, test: (task) => !task.waitingOn && bucket(task) === 'year' },
  next: { label: BUCKETS.next, test: (task) => !task.waitingOn && bucket(task) === 'next' },
  // Maybe is a hold (main: "someday is maybe"), not a later list: the held tasks, read with the rest below.
  someday: { label: BUCKETS.someday, test: (task) => !task.waitingOn && !!task.heldAt },
  waiting: { label: 'Waiting', test: (task) => !!task.waitingOn },
  // As a note just taken is on top of the Inbox: a task just taken, wherever its date sent it (note 7ce1ac77).
  new: { label: 'New', test: (task) => Date.now() - Date.parse(task.createdAt) < NEW_MS }
}
/**
 * A task from a typed line, for the list in front: said where it went when that is not this list (a later day, a
 * later list, or a routine). Taken back, `onUndo` has the words again. Quick capture's glance line adds through it
 * too (box-glance.tsx), so a task typed there is read, placed and said the same.
 */
export const addTyped = (text: string, scope: Scope, onUndo: () => void, plain?: { from: number; to: number }[]): void =>
  void makeTask({ text, today: scope === 'today', plain }, async (made) => {
    const task = await haligtree.task(made.id)
    return task && SCOPES[scope].test(task) ? 'Task added' : landed(made, scope)
  }, { onUndo })
/** A pasted list is a task a line, its indented lines their steps; one Undo for all. One line is left to the field. */
export const pasteTasks = (event: React.ClipboardEvent, scope: Scope): void => {
  const list = tasksOf(readLines(event.clipboardData.getData('text/plain')))
  if (list.length < 2 && !list[0]?.steps.length) return
  event.preventDefault()
  void makeListTasks(list, { today: scope === 'today' })
}
/** The lists as chips, and the rest in the "More" menu beside them. */
const NEAR: Scope[] = ['today', 'upcoming', 'backlog', 'new']
const LATER: Scope[] = ['routines', 'month', 'year', 'next', 'someday', 'waiting']

/**
 * Today, sized for the prompt: what is due or late, a line to add one, and the
 * circle to tick it off. A task opens here in the prompt, notes and all, so
 * nothing about it needs the main window. The keys: j and k move, Enter opens,
 * e completes, t, m and w move it to today, tomorrow or next week, 1 to 4
 * give it a priority and 0 none, a adds.
 */
export function TodayPanel({ onOpen, open, glance = false }: { onOpen: (id: string) => void; open?: string; /** Under quick capture's one line (box-glance.tsx): today's list alone, the rows as they are here; the pill's own line adds, so no chips and no line of its own. */ glance?: boolean }): React.JSX.Element {
  const live = useLive(haligtree.tasks, [] as Task[])
  // Maybe's tasks are held, so the task list leaves them out: read apart, as Tasks reads them (tasks-view.tsx `allHeld`).
  const held = useLive(() => call<Task[]>('tasks:held'), [] as Task[], [], undefined, 'tasks-held')
  const real = useMemo(() => (held.length ? [...live, ...held] : live), [live, held])
  // No open tasks yet: each list shows a few made-up ones, dimmed and out of reach.
  // Never in the glance, which shows only what is there: its one line says what the tab is for instead.
  const example = !glance && !unloaded(live) && !real.some((task) => task.status === 'open')
  const examples = useMemo(exampleTasks, [])
  const tasks = example ? examples : real
  const [draft, setDraft] = useState('')
  const kept = useKept()
  const { ticking, tickOff: tick } = useTickOff(260, real)
  // The row a thought is being written under, without opening the task.
  const [glossing, setGlossing] = useState<string | null>(null)
  // Every task list, not only today's: the same cuts as the main window.
  const [scope, setScope] = useState<Scope>('today')
  // Narrowed as in the main window: marked, tag, where it came from.
  // Newest first to start: what was caught last is on top. Your own order is a choice in Display.
  // The glance has no Display of its own, so a narrowing chosen in the side panel never hides today's tasks there.
  const [view, setView] = useView(glance ? 'glance:today' : 'prompt:tasks', { sort: 'newest', group: 'none' })
  const facets = taskFacets(tasks)
  // Today, Upcoming and Routines keep their own order (the first three, the days); the sort is for the lists with no day.
  // Those keep their order whatever is picked, so Display offers them no order to pick.
  const dayOrdered = ['today', 'upcoming', 'routines', 'new'].includes(scope)
  const [[, narrowed]] = arrange(tasks, view, facets, dayOrdered ? {} : TASK_SORTS)
  // As Tasks lists them (lib/tasks.ts standsIn): a light subtask only under its task, none under a task done or dropped.
  const stands = useMemo(() => standsIn(real, { held: true }), [real])
  // A held task is in Maybe alone, never counted in another list.
  const listed = narrowed.filter((task) => task.status === 'open' && (example || stands(task)) && (scope === 'someday') === !!task.heldAt && SCOPES[scope].test(task))
  // Today's frog and how a task's time coming is told, for Today's order.
  const settings = useLive(haligtree.settings, null as Awaited<ReturnType<typeof haligtree.settings>> | null)
  const frog = frogOn(settings)
  // Drawn again when Today's sort or its three change on Tasks.
  useTodayHeard()
  // Today, here and in the glance, in Tasks › Today's own order (lib/tasks.ts todayInOrder): the frog, the day's three,
  // what is late, then today's in the page's sort; those waiting on someone at the foot, as Tasks has them. One order
  // for Today everywhere (the owner, 3 Dec: "why does the 2 list disagree").
  const todayOrder = scope === 'today' && !example ? todayInOrder(real, { frog, notify: settings?.notify, top: topCount(settings) }) : null
  const place = new Map(todayOrder?.tasks.map((task, at) => [task.id, at]))
  // New is newest first always: the one just taken on top, as in the Inbox.
  const ordered = scope === 'new' ? [...listed].sort(TASK_SORTS.newest) : todayOrder ? [...listed].sort((a, b) => (place.get(a.id) ?? Infinity) - (place.get(b.id) ?? Infinity)) : listed
  // Subtasks under their task on the tree line, folding at its count, as on Tasks (lib/tasks.ts nestSubtasks): left
  // alone, full ones hang open and light ones stay tucked under the count.
  const [kidFolds, setKidFolds] = useState<ReadonlyMap<string, boolean>>(new Map())
  const { parts: [due], nested, parents } = nestSubtasks([ordered], real, (task) => kidFolds.get(task.id) ?? true)
  // Each task's subtasks counted once a draw, light and full, done and all: the ones its fold shows (lib/tasks.ts countedKid).
  const kidCounts = useMemo(() => {
    const out = new Map<string, { done: number; all: number }>()
    for (const one of real) if (countedKid(one)) {
      const at = out.get(one.stepOf) ?? { done: 0, all: 0 }
      out.set(one.stepOf, { done: at.done + (one.status === 'done' ? 1 : 0), all: at.all + 1 })
    }
    return out
  }, [real])
  const foldKids = (id: string): void => (chime(parents.has(id) ? 'fold' : 'slide'), setKidFolds((all) => new Map(all).set(id, !parents.has(id))))

  const add = useRef<HTMLInputElement>(null)
  const [cursor] = useListKeys(example ? 0 : due.length, { onOpen: (index) => onOpen(due[index].id), opened: due.findIndex((task) => task.id === open), onExtend: (from, to) => several.extend(due[from]?.id, due[to].id) })
  // The main window's wording, time kept and undo and all.
  const move = moveTo
  // Today's first task (`frog`, above), so the menu can offer it or take it back.
  const now = useTaskNow()
  // The time on these tasks and the session running on one: one read for the list (task-time.tsx).
  const time = useTaskTime()
  // Split, only the pane in front answers keys.
  const here = useHere()
  // Several at once, as on the Tasks pages: x, ⇧-click, ⌘A, ⌫ to the Bin, Esc to let go.
  const several = useTaskPick(example ? [] : due, cursor, { here, off: example })
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (!here()) return
      if (typing() || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      if (event.key === 'a') {
        event.preventDefault()
        // In the glance the line that adds is the pill's own.
        return (add.current ?? document.querySelector<HTMLInputElement>('[data-list-line] input'))?.focus()
      }
      const task = example ? undefined : due[cursor]
      if (!task) return
      const days = { t: 0, m: 1, w: 7 }[event.key]
      if (/^[0-4]$/.test(event.key)) setPriority(task, Number(event.key))
      // ; a thought on the row, into the task's log; with the task open, its log takes the key.
      else if (event.key === ';' && !open) (event.preventDefault(), chime('tap'), setGlossing(task.id))
      else if (event.key === 'e') tick(task)
      else if (days !== undefined) move(task, days)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })


  // What a row does, read when it is used: each row is drawn again only when
  // its own task or marks change, so opening one redraws two rows, not all of
  // them (a long No date list took a fifth of a second to draw over on a click).
  const act = useRef<RowActs>(null as unknown as RowActs)
  act.current = { onOpen, tick, move, frog, now, several, gloss: setGlossing, endGloss: () => setGlossing(null), foldKids }
  // Today's three, numbered as on Today's page: a column for the numbers only when one of them is here.
  const three = todayOrder?.three ?? []
  const ranked = due.some((task) => three.includes(task.id))

  // How many open tasks a list holds, counted from yours only, as the Display narrows them: an example never adds to a number.
  // Subtasks drawn under their task count as Tasks counts them: a full one is a task to do, a light one is not.
  const count = (id: Scope): number => narrowed.filter((task) => real.includes(task) && task.status === 'open' && stands(task) && (id === 'someday') === !!task.heldAt && SCOPES[id].test(task)).length

  // Drawn once the tasks are read: before, the list chips showed "Upcoming", then "Upcoming 9", and moved along.
  // The glance has room of its own to fill meanwhile: the app's one loader, only once the wait can be seen.
  if (unloaded(real) || !settings) return <div className="flex flex-col gap-1 text-sm">{glance && <div className="mf-after-a-beat px-2 py-1.5"><Orb label="Reading today’s tasks" /></div>}</div>
  return (
    <div className="flex flex-col gap-1 text-sm">
      {/* Each list with how many it holds, so a task sent to the backlog is seen landing there. */}
      {!glance && <>
      <Strip className="flex h-8 items-center gap-1 px-1">
      <Chips
        // The three lists used most as chips, the rest under "More": every chip
        // whole in the panel, never a list cut off behind the view button.
        // New goes without a number: what it holds is said by its rows, newest first, and four counts did not fit the box's panel.
        options={NEAR.map((id) => ({ id, label: count(id) && id !== 'new' ? `${SCOPES[id].label} ${num(count(id))}` : SCOPES[id].label, tip: id !== 'new' && count(id) ? `${num(count(id))} to go: ${SCOPES[id].tip ?? ''}`.replace(/: $/, '') : undefined }))}
        on={(id) => id === scope}
        pick={(id) => setScope(id as Scope)}
        sideways
        className="min-w-0 shrink"
      />
      <DropdownMenu modal={false} onOpenChange={(open) => open && chime('open')}>
        <DropdownMenuTrigger asChild>
          <button type="button" data-later-lists aria-pressed={LATER.includes(scope)}
            className={`flex h-7 shrink-0 items-center gap-1 rounded-md px-2 text-xs whitespace-nowrap transition-colors ${LATER.includes(scope) ? 'bg-accent text-foreground' : 'text-muted-foreground hover:text-foreground'}`}>
            {LATER.includes(scope) ? `${SCOPES[scope].label}${count(scope) ? ` ${num(count(scope))}` : ''}` : 'More'}
            <ChevronDown className="size-3" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="text-control">
          {LATER.map((id) => (
            <DropdownMenuItem key={id} onSelect={() => (chime('tap'), setScope(id))} className={id === scope ? 'font-semibold' : ''}>
              <span className="flex-1">{SCOPES[id].label}</span>
              {count(id) > 0 && <Count n={count(id)} className="text-xs text-muted-foreground" />}
              {id === scope && <Check className="size-3.5" />}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <span className="ml-auto shrink-0"><Display compact view={view} onChange={setView} facets={facets} items={tasks} sorts={dayOrdered ? [] : [{ id: 'newest', label: 'Newest', reverse: { id: 'oldest', label: 'Oldest' } }, { id: 'manual', label: 'Your order' }]} /></span>
      </Strip>
      <form
        className="list-box mb-2 flex items-center gap-2 rounded-md border py-1.5 pr-2 focus-within:border-foreground/25"
        onPasteCapture={(event) => pasteTasks(event, scope)}
        onSubmit={(event) => {
          event.preventDefault()
          if (!draft.trim()) return
          const text = draft
          const plain = keptIn(kept.list, text)
          setDraft('')
          kept.set([])
          // Taken back, the words are in the field again, ahead of anything typed since.
          addTyped(text, scope, () => {
            setDraft((now) => (now.trim() ? `${text} ${now}` : text))
            requestAnimationFrame(() => (add.current?.focus(), add.current?.setSelectionRange(text.length, text.length)))
          }, plain)
        }}
      >
        <Plus className="list-plus size-4 text-muted-foreground" />
        <TaskInput
          inputRef={add}
          onKeyDown={(event) => event.key === 'Escape' && (event.preventDefault(), event.currentTarget.blur())}
          value={draft}
          onChange={setDraft}
          kept={kept}
          // Short enough that the lesson TaskInput adds (" · >project to file it") fits whole in the box's side panel;
          // it was cut to ">project to fi…" there (3 Dec pass).
          placeholder="New task, date in the words"
        />
      </form>
      </>}
      {several.bar && (
        <div data-picked-bar className="-mt-1 mb-1 flex flex-wrap items-center gap-1 px-1 [&>span]:flex-wrap">
          <span className="mr-1 text-sm font-medium whitespace-nowrap text-foreground tabular-nums">{num(several.chosen.length)} selected</span>
          {several.bar}
        </div>
      )}
      <Example on={example && due.length > 0} compact tryIt="type a task in the line above with the day in the words, like ‘call Mum Friday 6pm’.">
      {(() => {
        // A long list draws only the rows in sight, without the slide away: 400 tasks with no date, each drawn and
        // watched for its place, took over a second to answer a click that opened one (qa/open-speed-big.mjs).
        // Out of the page's own going, as the Bin's long list is: a row scrolled out mid-exit never says it has gone.
        const long = due.length > DRAWN_WHOLE
        const row = (task: Task, index: number): React.JSX.Element => (
          <TaskRow key={task.id} task={task} act={act} scope={scope} rank={ranked ? three.indexOf(task.id) + 1 : undefined}
            twig={nested.has(task.id) ? task.stepOf ?? undefined : undefined} twigTitle={nested.has(task.id) ? real.find((one) => one.id === task.stepOf)?.title : undefined} trunk={parents.has(task.id)} kidsDone={task.stepOf ? 0 : kidCounts.get(task.id)?.done ?? 0} kidsAll={task.stepOf ? 0 : kidCounts.get(task.id)?.all ?? 0}
            open={task.id === open} cursor={index === cursor} picked={several.chosen.includes(task.id)} picking={several.chosen.length}
            ticking={ticking(task.id)} glossing={glossing === task.id} frog={frog} focus={now.focus} long={long} time={time} />
        )
        // A task's subtasks hang off its tick on one trunk, drawn as every tree in the app is (Branches), as on Tasks.
        return <Branches kids>{long ? (
          <PresenceContext.Provider value={null}>
            <VirtualList items={due} keyOf={(task) => task.id} cursor={cursor} estimate={44} rowClass="pb-1">{row}</VirtualList>
          </PresenceContext.Provider>
        ) : (
          <AnimatePresence initial={false}>{due.map(row)}</AnimatePresence>
        )}</Branches>
      })()}
      </Example>
      {!due.length && !unloaded(tasks) && (glance ? (
        // One line under the pill: what the tab is for, and the one thing to do.
        <p data-glance-empty className="px-2 py-1.5 text-body text-foreground/85"><span className="font-semibold text-foreground">{EMPTY.today.title}.</span> Type a task on the line above and <Kbd>↵</Kbd> adds it for today.</p>
      ) : (
        <Rest compact seed="today" off={scope !== 'today'}><Empty compact title={EMPTY[scope].title}>{EMPTY[scope].text}</Empty></Rest>
      ))}
    </div>
  )
}

/** How many tasks the panel draws whole, each sliding away as it is done; past this it draws only those in sight. */
const DRAWN_WHOLE = 80

type RowActs = {
  onOpen: (id: string) => void
  tick: (task: Task) => void
  move: typeof moveTo
  frog: ReturnType<typeof frogOn>
  now: ReturnType<typeof useTaskNow>
  several: ReturnType<typeof useTaskPick>
  gloss: (id: string) => void
  endGloss: () => void
  /** A task's subtasks folded open or shut, at its count. */
  foldKids: (id: string) => void
}

/**
 * One task's row. Drawn again only when what it shows changes: its task, its
 * marks (open, cursor, picked, ticking), how many are picked (its menu), the
 * frog or a focus session (its menu too).
 */
const TaskRow = memo(function TaskRow({ task, act, rank, open, cursor, picked, picking, ticking, glossing, long, time, twig, twigTitle, trunk, kidsDone = 0, kidsAll = 0 }: {
  task: Task
  /** Drawn under its task, on the tree line: that task's id. */
  twig?: string
  /** That task's name: the tags it wears are not said again on each subtask (the owner, 13 Dec: "dev" on each of six). */
  twigTitle?: string
  /** Its subtasks hang under it now. */
  trunk?: boolean
  /** Its subtasks, light and full, done and all: the count that is their fold, as on Tasks. */
  kidsDone?: number
  kidsAll?: number
  /** The time on the list's tasks and the session running on one: the same thing until a read or the minute changes it. */
  time: TaskTime
  /** In a long list drawn only where it shows: no gliding to a new place, which measured every row on each change. */
  long?: boolean
  /** Its number among today's three (0 for none), with a column kept for it when the list has any. */
  rank?: number
  act: React.RefObject<RowActs>
  scope: Scope
  open: boolean
  cursor: boolean
  picked: boolean
  picking: number
  ticking: boolean
  glossing: boolean
  frog: unknown
  focus: unknown
}): React.JSX.Element {
  void picking
  const later = bucket(task)
  // A done subtask stands struck under its opened task, as on Tasks; its tick puts it back to do.
  const done = task.status === 'done'
  const { several, move, frog, now, gloss } = act.current
  // Double-clicked, its name is a field where it stands, as on Tasks (tasks-view.tsx useTaskNaming, TaskRename): the
  // owner, 12 Dec: "if i double click on the titles i should be able to rename in place". The row is no button then.
  const { naming, done: named, pressed } = useTaskNaming(task.id)
  const RowBox = (naming ? 'div' : 'button') as 'button'
  return (
    <motion.div
      layout={long ? false : 'position'}
      initial={long ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      // Done by a key, it simply goes; by a click it slides off the way a tick sends it.
      variants={{ gone: () => (byKeys() ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, transform: shift('translateX(16px)'), transition: { duration: 0.16, ease: EASE } }) }}
      exit="gone"
      data-twig-of={twig}
      data-twig-id={trunk ? task.id : undefined}
      className={`group group/item relative flex flex-wrap items-start gap-2 rounded-md px-2 py-1.5 pr-8 hover:bg-accent/50 ${twig ? 'ml-6' : ''} ${picked ? PICKED_ROW : open ? "bg-accent" : cursor ? "bg-accent/50" : ""} ${ticking && !twig ? 'mf-tick-leave' : ''}`}
    >
      {/* A focus session running on it: the dot stands in the number's column while it runs, as in Tasks, and nothing in the row moves. */}
      {rank !== undefined && <span data-rank-column className="mt-px flex w-2.5 shrink-0 justify-center">{time.running?.taskId === task.id ? <SessionDot id={task.id} time={time} className="relative flex h-[1.125rem] items-center" /> : rank > 0 && <ThreeMark n={rank} />}</span>}
      <Tip label={done ? 'Not done after all' : tickSaid('Complete', task.priority)}>
      <button
        type="button"
        data-task-tick
        data-twig-anchor=""
        data-priority={task.priority || undefined}
        role="checkbox"
        aria-checked={done}
        aria-label={tickSaid(taskName(task.title).text, done ? 0 : task.priority)}
        onClick={() => (done ? void haligtree.saveTask(task.id, { status: 'open' }).then(() => chime('unshelve')) : act.current.tick(task))}
        // The tick shows only over the circle itself: the row opens the
        // task, and a tick there read as if a click would complete it.
        className="group/tick relative after:absolute after:-inset-1 after:rounded-full mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border-[1.5px] transition-colors"
        // Ringed in its priority's colour, as on every list; a late or today's day says so in the small line.
        style={{ borderColor: 'var(--muted-foreground)', ...tickRing(task.priority), ...(ticking || done ? { borderColor: 'var(--tt-color-text-green)', background: 'var(--tt-color-text-green)' } : {}) }}
      >
        <Check className={`size-2.5 transition-opacity ${ticking || done ? 'opacity-100' : 'opacity-0 group-hover/tick:opacity-60'}`} />
      </button>
      </Tip>
      {/* The row opens the task where its notes and sessions are. */}
      <RowMenu items={() => several.menu(task) ?? [
        ...taskMenu(task, { open: () => act.current.onOpen(task.id), complete: () => act.current.tick(task), move, frog, now, thought: () => act.current.gloss(task.id) }),
        ...several.rowItems(task.id)
      ]}>
      <RowBox type={naming ? undefined : 'button'} data-row data-id={task.id} data-open={open || undefined} data-cursor={cursor || undefined} data-picked={picked || undefined} className={`min-w-0 flex-1 text-left ${open ? 'font-medium' : ''}`}
        // Read while the pointer rests on it: the click then opens it on its words in the same frame. The second click
        // of a double one opens nothing again: the first has opened it, as a single click does.
        onPointerEnter={() => readAhead('task', [task.id])} onClick={naming ? undefined : (event: React.MouseEvent) => (event.detail > 1 ? undefined : act.current.several.click(event, task.id) || (pressed(), act.current.onOpen(task.id)))}>
        <p className="flex items-center gap-1.5">
          {naming
            ? <TaskRename task={task} onDone={named} />
            : <span data-task-title className="truncate"><span className={ticking ? 'mf-strike' : done ? 'text-muted-foreground line-through decoration-foreground/40' : undefined}>{taskName(task.title).text}</span></span>}
          <Tags tags={taskName(task.title).tags.filter((one) => !twigTitle || !taskName(twigTitle).tags.includes(one))} />
        </p>
        <p data-task-meta className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
          {/* A list with no number column has no room beside the tick (8px): there the dot leads the small line. */}
          {rank === undefined && <SessionDot id={task.id} time={time} className={DOT_IN_LINE} />}
          <TaskPriority task={task} />
          <TaskWhen task={task} />
          {later && !task.dueAt && <span>{BUCKETS[later]}</span>}
          {/* Its linked page, as the chip the add bar showed (task-site.tsx). */}
          <TaskLink task={task} />
          <TaskSpent task={task} time={time} />
          {kidsAll > 0 && (
            // Its subtasks fold open and shut on the tree line under it: the count is the fold, its chevron turning, as on Tasks.
            <Tip label={`${num(kidsDone)} of ${num(kidsAll)} subtasks done. ${trunk ? 'Fold them' : 'Show them'}`}>
              <span role="button" tabIndex={-1} data-kids-fold={task.id} aria-expanded={!!trunk} aria-label={trunk ? 'Fold its subtasks' : 'Show its subtasks'}
                onClick={(event) => (event.stopPropagation(), act.current.foldKids(task.id))}
                className="-mx-1 flex cursor-pointer items-center gap-1 rounded px-1 tabular-nums hover:bg-accent hover:text-foreground">
                <ListChecks className="size-3" />{num(kidsDone)}/{num(kidsAll)}
                <ChevronRight aria-hidden className={`size-3 transition-transform duration-150 motion-reduce:transition-none ${trunk ? 'rotate-90' : ''}`} />
              </span>
            </Tip>
          )}
        </p>
      </RowBox>
      </RowMenu>
      {/* A thought without opening it: on hover, top right, or ; on the row. */}
      <GlossButton onClick={() => gloss(task.id)} />
      {glossing && <GlossLine id={task.id} open onDone={act.current.endGloss} placeholder="A thought on it, kept with its logs" className="basis-full pl-6" />}
    </motion.div>
  )
})
