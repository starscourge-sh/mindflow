import { useEffect, useState } from 'react'
import { CalendarArrowUp, Circle, Ellipsis, Sun, Sunrise } from 'lucide-react'
import { chime } from '@/lib/sound'
import { haligtree, type Item, type Task, type TaskPatch, type TaskWas } from '@/lib/haligtree'
import { hoursSaid } from '@/lib/day-plan'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import type { RowItem } from './row-menu'
import { DatePicker } from './date-picker'
import { quietly, toast } from './ui'
import { askTag } from '@/lib/ask-tag'
import { BUCKETS, isLate, lateDay, planKey, readySaid, spanOf, spanPatch, spanWords, taskName, kidsSaid } from '@/lib/tasks'
import { PRIORITY_NAMES } from '../../../../main/task-words'
import { dayjs, dayKey, num } from '../../../../main/dates'
import { quoted } from '../../../../main/clip'

/**
 * Late tasks, all moved at once: the "N late" on the Calendar and Today, and
 * a late day's right click. Today, Tomorrow, Next week, a day picked, or
 * spread over the next three days, each keeping the time it had. One Undo
 * (and ⌘Z) puts every one back where it was.
 */

/** The late ones, by the one rule (lib/tasks.ts isLate): a task over days once its last day is gone, never one in Maybe. */
export const lateOnes = (tasks: Task[], today = dayKey()): Task[] => tasks.filter((task) => isLate(task, today))

export type Where = 'today' | 'tomorrow' | 'week' | 'spread' | { day: string }
const SAID: Record<Exclude<Where, { day: string }>, string> = { today: 'today', tomorrow: 'tomorrow', week: 'next week', spread: 'the next 3 days' }

/** The day one of them lands on: the nth of the list, for a spread. */
const dayFor = (where: Where, nth: number): dayjs.Dayjs =>
  typeof where === 'object' ? dayjs(where.day) : dayjs().startOf('day').add(where === 'today' ? 0 : where === 'tomorrow' ? 1 : where === 'week' ? 7 : nth % 3, 'day')

/** `noun`: how the notice names them, one and many. */
async function rescheduleAll(list: Task[], where: Where, noun: [string, string] = ['the late task', 'late tasks']): Promise<void> {
  if (!list.length) return chime('nope')
  const was = list.map((task) => ({ id: task.id, due: task.dueAt, plan: task.planFor }))
  const before = await Promise.all(list.map((task, nth) => {
    const time = dayjs(task.dueAt)
    const day = dayFor(where, nth)
    // One with no day yet (only a deadline, say) has no time to keep: it lands in the morning, as an all-day one does.
    const due = (task.allDay || !task.dueAt ? day.hour(9).minute(0) : day.hour(time.hour()).minute(time.minute())).startOf('minute').toISOString()
    return haligtree.saveTask(task.id, { due }) as Promise<TaskWas | true>
  }))
  chime('move')
  const said = typeof where === 'object' ? dayjs(where.day).format('dddd D MMMM') : SAID[where]
  toast(kidsSaid(`Moved ${list.length === 1 ? noun[0] : `${num(list.length)} ${noun[1]}`} to ${said}`, ...before), () =>
    void haligtree.saveTasks(was.map((one, at) => ({ id: one.id, patch: { due: one.due, plan: one.plan, ...(before[at] === true ? {} : before[at]) } }))).then(() => chime('undo')))
}

/** The late tasks the Calendar's pill lists by name; past this, the rest are counted. */
const LISTED = 8

/** "Pick a date…" asked from a right click: the "N late" button opens its calendar. */
const PICK = 'haligtree:late-pick'

/**
 * The days a task can be moved to, as one row of chips with their words, as a task's own menu draws its date
 * (tasks-view.tsx `quick`): choices of one kind sit in one row, never a submenu of one line each (the owner, 20 Dec).
 */
export const dayChips = (to: (where: Where) => () => void, pick: () => void): RowItem => ({ name: 'Its date', swatches: [
  { label: 'Today', word: 'Today', color: '', icon: <Sun className="size-4" style={{ color: 'var(--tt-color-text-green)' }} />, on: false, closes: true, run: to('today') },
  { label: 'Tomorrow', word: 'Tomorrow', color: '', icon: <Sunrise className="size-4" style={{ color: 'var(--tt-color-text-orange)' }} />, on: false, closes: true, run: to('tomorrow') },
  { label: 'Next week', word: 'Next week', color: '', icon: <CalendarArrowUp className="size-4" style={{ color: 'var(--tt-color-text-purple)' }} />, on: false, closes: true, run: to('week') },
  { label: 'Pick a date…', word: 'More…', color: '', icon: <Ellipsis className="size-4 text-muted-foreground" />, on: false, closes: true, run: pick }
] })

/** The same moves in a right-click menu, for a day that holds late ones: their days as one row of chips, in its island. */
export function lateItems(list: Task[]): RowItem[] {
  if (!list.length) return []
  // A day's menu moves that day's late ones only: every late task at once is the page's "N late · Reschedule all…".
  return [{ island: `Reschedule this day's ${num(list.length)} late`, rows: [
    dayChips((where) => () => void rescheduleAll(list, where), () => void window.dispatchEvent(new CustomEvent(PICK, { detail: list.map((task) => task.id) }))),
    { label: 'Spread over the next 3 days', run: () => void rescheduleAll(list, 'spread') }
  ] }]
}

/**
 * Every late one moved at once. Under Today's "Overdue" heading, "Reschedule
 * all…" in orange. Beside the Calendar's title, a calm pill that only counts
 * ("3 late"): its menu holds "Reschedule all" and the late tasks themselves,
 * each a click from its day. Nothing when none are late.
 */
export function LateMenu({ tasks, className = '', pill = false, onTask }: { tasks: Task[]; className?: string; /** A quiet pill beside a page's title (the Calendar), counting only; its menu does the rest. */ pill?: boolean; /** A late task picked from the pill's menu. */ onTask?: (task: Task) => void }): React.JSX.Element | null {
  const late = lateOnes(tasks)
  // The calendar for "Pick a date…", opened afresh each time it is asked for; and which ones it moves.
  const [picking, setPicking] = useState<{ n: number; ids: string[] | null } | null>(null)
  useEffect(() => {
    const ask = (event: Event): void => setPicking((was) => ({ n: (was?.n ?? 0) + 1, ids: (event as CustomEvent<string[]>).detail }))
    window.addEventListener(PICK, ask)
    return () => window.removeEventListener(PICK, ask)
  }, [])
  if (!late.length && !picking) return null
  const pick = (): void => setPicking((was) => ({ n: (was?.n ?? 0) + 1, ids: null }))
  const moves = (
    <>
      <DropdownMenuItem data-late-to="today" onSelect={() => void rescheduleAll(late, 'today')}>Today</DropdownMenuItem>
      <DropdownMenuItem data-late-to="tomorrow" onSelect={() => void rescheduleAll(late, 'tomorrow')}>Tomorrow</DropdownMenuItem>
      <DropdownMenuItem data-late-to="week" onSelect={() => void rescheduleAll(late, 'week')}>Next week</DropdownMenuItem>
      <DropdownMenuItem data-late-to="pick" onSelect={pick}>Pick a date…</DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem data-late-to="spread" onSelect={() => void rescheduleAll(late, 'spread')}>Spread over the next 3 days</DropdownMenuItem>
    </>
  )
  return (
    <span data-late className={`relative inline-flex items-center ${className}`}>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          {pill ? (
            // Not a second button beside the title: quiet words with a small dot, a fill only when pointed at or open.
            <Button variant="ghost" size="sm" data-late-all data-late-pill aria-label={`${num(late.length)} late: see them and reschedule`}
              className="h-7 shrink-0 gap-1.5 rounded-md px-1.5 text-control font-medium text-foreground tabular-nums hover:bg-accent/60 data-[state=open]:bg-accent">
              <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-[var(--tt-color-text-orange)]" />
              {num(late.length)} late
            </Button>
          ) : (
            <Button variant="ghost" size="sm" data-late-all aria-label={`${num(late.length)} late: reschedule all`}
              className="gap-1.5 font-semibold text-[var(--tt-color-text-orange)] hover:text-[var(--tt-color-text-orange)]">
              {/* Under the "Overdue" heading the count is already said: the button only says what it does. */}
              <span className="font-medium">Reschedule all…</span>
            </Button>
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent align={pill ? 'start' : 'end'} className="max-w-80 text-control">
          {pill ? (
            <>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger data-late-reschedule>Reschedule all…</DropdownMenuSubTrigger>
                <DropdownMenuSubContent className="text-control">{moves}</DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuSeparator />
              <DropdownMenuLabel className="text-meta font-medium text-muted-foreground">Late</DropdownMenuLabel>
              {late.slice(0, LISTED).map((task) => (
                <DropdownMenuItem key={task.id} data-late-task={task.id} onSelect={() => onTask?.(task)}>
                  <Circle aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
                  <span dir="auto" className="min-w-0 flex-1 truncate">{taskName(task.title).text || task.title}</span>
                  <span className="shrink-0 pl-3 text-meta text-muted-foreground tabular-nums">{dayjs(lateDay(task)).format('D MMM')}</span>
                </DropdownMenuItem>
              ))}
              {late.length > LISTED && <DropdownMenuLabel className="text-meta font-normal text-muted-foreground">and {num(late.length - LISTED)} more, on Today</DropdownMenuLabel>}
            </>
          ) : moves}
        </DropdownMenuContent>
      </DropdownMenu>
      {picking && (
        <DatePicker key={picking.n} chip startOpen value={null} tip="Reschedule them to"
          onChange={(iso) => {
            const ids = picking.ids
            setPicking(null)
            if (iso) void rescheduleAll(ids ? late.filter((task) => ids.includes(task.id)) : late, { day: dayKey(iso) })
          }}>
          <span aria-hidden className="absolute right-0 bottom-0 block size-0" />
        </DatePicker>
      )}
    </span>
  )
}

/** "Pick a date…" for several picked tasks: the calendar opens where the menu was. */
const PICK_MANY = 'haligtree:pick-days'
let lastMenuAt = { x: 0, y: 0 }
addEventListener('contextmenu', (event) => void (lastMenuAt = { x: event.clientX, y: event.clientY }), true)

/** The open ones among these tasks, read fresh, so each undo puts back what it was just now. */
const openOnes = async (ids: string[]): Promise<Task[]> =>
  (await Promise.all(ids.map((id) => haligtree.task(id)))).filter((task) => !!task && task.status === 'open') as Task[]

/** Which tasks: ids are read fresh, the open ones only; tasks in hand (a chip on a row, a task's own page) are taken as they stand. */
type Which<K extends keyof Task> = string[] | Pick<Task, 'id' | K>[]
const those = async (which: Which<never>): Promise<Task[]> => (typeof which[0] === 'string' ? openOnes(which as string[]) : which as Task[])
/** "the task", "7 tasks". */
const tasksSaid = (k: number): string => (k === 1 ? 'the task' : `${num(k)} tasks`)
/** What a change says: its own words for one task, and how many for several ("Repeats every week: 7 tasks"). */
const forSome = (said: string, k: number): string => (k === 1 ? said : `${said}: ${tasksSaid(k)}`)

/** Each one changed, one sound and one notice for the lot, and an Undo (⌘Z) that puts each back as it was. With '' said, the change shows on its row: no notice, ⌘Z alone. */
async function together<T>(which: Which<never>, work: (task: Task) => Promise<T>, undo: (task: Task, was: T) => unknown, said: (n: number, tasks: Task[]) => string, cue: Parameters<typeof chime>[0]): Promise<void> {
  const tasks = await those(which)
  if (!tasks.length) return chime('nope')
  const was = await Promise.all(tasks.map(work))
  chime(cue)
  const back = (): void => void Promise.all(tasks.map((task, at) => undo(task, was[at]))).then(() => chime('undo'))
  const words = said(tasks.length, tasks)
  if (words) toast(words, back)
  else quietly(back)
}
/** The same, for a plain field: nothing to do when every one of them holds it already. */
async function hold<K extends 'recurrence' | 'estimate' | 'goal' | 'getReady'>(which: Which<K>, field: K, value: Task[K] | null, said: (n: number, tasks: Task[]) => string, cue: Parameters<typeof chime>[0]): Promise<void> {
  const tasks = await those(which)
  if (tasks.every((task) => (task[field] ?? null) === value)) return chime('nope')
  return together(tasks, (task) => haligtree.saveTask(task.id, { [field]: value } as TaskPatch), (task) => haligtree.saveTask(task.id, { [field]: task[field] ?? null } as TaskPatch), said, cue)
}
const putBack = (task: Task, before: TaskWas | true): Promise<unknown> =>
  haligtree.saveTask(task.id, { ...(task.dueAt ? { due: task.dueAt } : { due: null, plan: task.planFor }), ...(before === true ? {} : before) })

/**
 * What can be done to several picked tasks at once: each acts on every open one with one sound, one notice and one
 * ⌘Z. A task's own menu (tasks-view.tsx `taskMenu`, for one task or several), a mixed pick's menu (task-about.tsx
 * `manyTaskItems`) and a row's own chips all call these, so a day, a length or a tag is the same move wherever it is asked.
 */
export const forMany = {
  to: async (ids: string[], where: Where): Promise<void> => rescheduleAll(await openOnes(ids), where, ['the task', 'tasks']),
  /** "Pick a date…": the calendar opens where the right click was (`PickDays`). */
  pick: (ids: string[]): void => void window.dispatchEvent(new CustomEvent(PICK_MANY, { detail: { ids, ...lastMenuAt } })),
  clearDate: (ids: string[]): Promise<void> => together(ids, (task) => haligtree.saveTask(task.id, { due: null }), putBack, (k) => `Cleared the date of ${k === 1 ? 'the task' : `${num(k)} tasks`}`, 'off'),
  priority: (ids: string[], level: number): Promise<void> =>
    together(ids, (task) => haligtree.saveTask(task.id, { priority: level }).then(() => task.priority), (task, was) => haligtree.saveTask(task.id, { priority: was }), (k) => `${PRIORITY_NAMES[level]}: ${k === 1 ? 'the task' : `${num(k)} tasks`}`, level ? 'on' : 'off'),
  tag: async (ids: string[]): Promise<void> => {
    const tag = await askTag(ids.length === 1 ? 'Tag it.' : `Tag these ${num(ids.length)}.`)
    if (!tag) return
    await together(ids, async (task) => (taskName(task.title).tags.includes(tag) ? null : (await haligtree.saveTask(task.id, { title: `${task.title.trimEnd()} #${tag}` }), task.title)),
      (task, was) => was !== null && haligtree.saveTask(task.id, { title: was }), (k) => `Tagged ${k === 1 ? 'the task' : `${num(k)} tasks`} with #${tag}`, 'tag')
  },
  later: (ids: string[], which: keyof typeof BUCKETS): Promise<void> =>
    together(ids, (task) => haligtree.saveTask(task.id, { plan: planKey(which) }), putBack, (k) => `Moved ${tasksSaid(k)} to ${BUCKETS[which]}`, 'later'),
  /** How long each takes in one go; null takes it off. One task's shows on its row: no notice. */
  length: (which: Which<'estimate'>, minutes: number | null): Promise<void> => hold(which, 'estimate', minutes, (k) => (k === 1 ? '' : forSome(minutes ? `Each takes ${hoursSaid(minutes)}` : 'No length', k)), minutes ? 'tap' : 'off'),
  /** Spread over so many days, each from its own day (today when it has none); null: one day again, for those that ran over days. */
  days: async (ids: string[], days: number | null): Promise<void> => {
    const start = (task: Task): string => (task.dueAt ? dayKey(task.dueAt) : dayKey())
    const last = (task: Task): string | null => (days === null ? null : dayKey(dayjs(start(task)).add(days - 1, 'day').toDate()))
    const tasks = (await openOnes(ids)).filter((task) => (days === null ? !!spanOf(task) : true))
    return together(tasks, (task) => haligtree.saveTask(task.id, spanPatch(task, last(task)).to), (task) => haligtree.saveTask(task.id, spanPatch(task, last(task)).back),
      (k) => (days === null ? forSome('One day again', k) : k === 1 ? `Runs ${spanWords(start(tasks[0]), last(tasks[0])!)}` : forSome(`Spread over ${days} days`, k)), 'move')
  },
  repeat: (which: Which<'recurrence'>, rule: string | null): Promise<void> => hold(which, 'recurrence', rule, (k) => forSome(rule ? `Repeats ${rule}` : 'No longer repeats', k), rule ? 'tap' : 'off'),
  ready: (which: Which<'getReady'>, days: number | null): Promise<void> => hold(which, 'getReady', days, (k) => forSome(days ? `Get ready ${readySaid(days)} it is due` : 'No get-ready day', k), days ? 'tap' : 'off'),
  /** A step on this goal, or on none. */
  goal: (which: Which<'goal'>, goal: Pick<Item, 'id' | 'title'> | null): Promise<void> => hold(which, 'goal', goal?.id ?? null, (k) => forSome(goal ? `A step on ${quoted(goal.title, 48)}` : 'No longer a step on a goal', k), 'tap')
}

/** Where "Pick a date…" for several lands: the calendar, at the spot the right click was. Drawn once in each window. */
export function PickDays(): React.JSX.Element | null {
  const [asked, setAsked] = useState<{ n: number; ids: string[]; x: number; y: number } | null>(null)
  useEffect(() => {
    const onAsk = (event: Event): void => {
      const { ids, x, y } = (event as CustomEvent<{ ids: string[]; x: number; y: number }>).detail
      setAsked((was) => ({ n: (was?.n ?? 0) + 1, ids, x, y }))
    }
    window.addEventListener(PICK_MANY, onAsk)
    return () => window.removeEventListener(PICK_MANY, onAsk)
  }, [])
  if (!asked) return null
  return (
    <span className="fixed z-50" style={{ left: asked.x, top: asked.y }}>
      <DatePicker key={asked.n} chip startOpen value={null} tip="Reschedule them to"
        onChange={(iso) => {
          setAsked(null)
          if (iso) void openOnes(asked.ids).then((tasks) => rescheduleAll(tasks, { day: dayKey(iso) }, ['the task', 'tasks']))
        }}>
        <span aria-hidden className="block size-0" />
      </DatePicker>
    </span>
  )
}
