import { useMemo, useSyncExternalStore } from 'react'
import { askFolder } from './folders'
import { chime, binSound, type Cue } from './sound'
import { unquoted } from '../../../main/clip'
import { binned, seeTheBin } from './to-bin'
import { binFlight } from './fly-home'
import { expectBack } from './room'
import { askTaskLinks, call, markIn, splitTags, taskSaid, haligtree, useLive, type Made, type Task, type TaskPatch, type TaskWas } from './haligtree'
import { flying } from './capture-links'
import { ask, guarded, refuse, toast } from '@/components/haligtree/ui'
import { PRIORITY_NAMES, bucketOf, monthKey, readTask, readySaid } from '../../../main/task-words'
import { ago, dated, dayjs, dayKey, daysSince, num, spelled, startOfDay, whenInLine, plural } from '../../../main/dates'
import { tasksSaid, type ListTask } from '../../../main/day-lines'
import { openSort } from './sort-out'
import { quoted } from '../../../main/clip'
import { withoutAddresses } from '../../../main/task-links'

/**
 * Each priority its own colour from the theme, as Todoist's: Urgent red, High orange, Medium blue, Low grey (they were
 * all one orange in the box, its chip and the marks). The marks' shapes still tell them apart without colour: a
 * square with "!", then three, two and one bars. The one table for every list, chip, Calendar tick and lit word.
 */
export const PRIORITY_TINT: Record<number, 'red' | 'orange' | 'blue' | 'gray'> = { 1: 'red', 2: 'orange', 3: 'blue', 4: 'gray' }
/** The level a priority's words say: "!!!" or "p1" is Urgent, "!" or "p3" Medium (main/task-words.ts reads them so). */
export const levelSaid = (words: string): number => (words.trim().startsWith('!') ? 4 - words.trim().length : Number(words.trim()[1]))

/**
 * Everything that becomes a task: words typed, a capture, several captures,
 * a gem to study, a line picked out of a note.
 */
type TaskSource =
  | { text: string; today?: boolean; origin?: string; /** Words read as a date or a priority kept as plain words (task-input.tsx, the chip's × or ⌫). */ plain?: { from: number; to: number }[] }
  | { capture: string; /** Words in its first line kept as plain text, not read as a date or a priority. */ plain?: { from: number; to: number; text: string }[]
      /** One task however many lines it has; otherwise a list makes a task a line. */ whole?: boolean }
  | { captures: string[]; text: string }
  | { item: string; text: string; /** Where the note's own name sits in the words, read as words and never as a date. */ plain?: { from: number; to: number } }

/**
 * The one way anything is made a task: the same sound, the same words when
 * it joined one already there, and the same undo, from every place that
 * offers it. `said` is what the notice says, worked out from the new task
 * when it depends on where it landed. Gives back what was made, or null.
 */
export async function makeTask(
  from: TaskSource,
  said: string | ((made: Made) => string | Promise<string>) = 'Now a task',
  { onUndo, quiet = false, box, into }: { onUndo?: () => void; /** Made without a word: something else on screen already shows it. */ quiet?: boolean
    /** Sent from quick capture, whose send sound answered it: one sound, not two. 'away': the box went as it sent, so the
     * main window says it as well, with its own Undo, as a list made from the box is. */
    box?: 'here' | 'away'
    /** ">haligtree": made in that project, as a task typed with the mark is (haligtree.ts addTask): one task, one notice
     * ("Added to your tasks in haligtree"), one Undo, never made and then moved with a sound and a notice of its own. */
    into?: { id: string; name: string } | null } = {}
): Promise<Made | null> {
  const [got, links] =
    'capture' in from ? [await flying(from.capture, 'task', () => haligtree.toTask(from.capture, from.plain, from.whole)), [from.capture]]
    : 'captures' in from ? [await haligtree.taskFrom(from.captures, from.text), from.captures]
    : 'item' in from ? [await haligtree.study(from.item, from.text, from.plain), [from.item]]
    : [await haligtree.addTask(from.text, from.origin, from.today, from.plain), from.origin ? [from.origin] : []]
  // A capture that already took an exit (promoted, resolved, let go) keeps it.
  if (got === 'not-open' || (!got && 'captures' in from)) {
    refuse(got === 'not-open' ? 'Only a capture still in the Inbox can become a task' : 'None of those is still in the Inbox, so there is nothing to make a task from')
    return null
  }
  // A page of mixed lines (links, sayings among the to-dos): nothing made,
  // the page opened in "Sort this out" so each line is picked, never one task of it all.
  if (got && 'mixed' in got) {
    openSort(got.mixed, 'capture' in from ? from.capture : null)
    return null
  }
  const made = got
  // Made from a capture or a note: one named by a link has its page asked too.
  if (made) void askTaskLinks()
  if (!made) {
    if ('capture' in from) refuse('That capture no longer exists, so it cannot become a task')
    return null
  }
  // Typed into an add field: at the top of its part in your own order, unless Tasks' "New tasks go" says the bottom.
  if ('text' in from && !made.existed && !made.also?.length) await toTop(made.id)
  if (into && !made.existed) {
    await call('projects:file', [made.id, ...(made.also ?? []).filter((one) => !one.existed).map((one) => one.id)], into.id)
    made.filed = into
  }
  // Only what this took out of the Inbox goes back there on undo.
  const reopen = made.resolved ?? []
  if (quiet) return made
  // A list: a task a line, one notice and one Undo for every one.
  const all = [made, ...(made.also ?? [])]
  const joined = all.filter((one) => one.existed).length
  if (!box) chime(madeCue(all))
  const words = made.said ? `Made ${made.said}${joinedSaid(joined)}` : taskSaid(made, typeof said === 'function' ? await said(made) : said)
  toast(words, () => void Promise.all(all.map((one) => haligtree.unmakeTask(one.id, one.existed, links, reopen))).then(() => onUndo?.()), 'success',
    made.also?.length ? undefined : { label: 'Open', key: 'O', run: () => window.api.openInHome('task', made.id) }, made.also?.length ? undefined : { type: 'task', id: made.id })
  if (box === 'away') window.api.sayInHome({ text: words, undo: all.map((one) => ({ id: one.id, existed: one.existed, links, reopen })), open: made.also?.length ? null : made.id } satisfies Said)
  return made
}
/**
 * A task just typed, put first in your own order (the user, 26 Nov: "feels more natural if new ones go to the top"):
 * before every other task, whether placed by hand or never placed (read as 1e6 + its number, `yourOrder`). The list
 * draws it there with the add glide. Off ("At the bottom"), it keeps no place and so comes last, as before.
 */
async function toTop(id: string): Promise<void> {
  const [settings, tasks] = await Promise.all([haligtree.settings(), haligtree.tasks()])
  if (settings.newTasksTop === false) return
  const first = Math.min(0, ...tasks.filter((one) => one.id !== id && one.sortOrder != null).map((one) => one.sortOrder!))
  await haligtree.saveTask(id, { sortOrder: first - 1 })
}

/** The one sound for tasks made, from every place: many ring; one knocks, or says no when it joined one already there. */
const madeCue = (all: { existed: boolean }[]): Cue => (all.length > 1 ? 'promote' : all[0]?.existed ? 'nope' : 'noted')
/** ". 2 were already on your list, so they joined those tasks", or nothing. */
const joinedSaid = (joined: number): string =>
  joined ? `. ${plural(joined, 'was already on your list, so it joined that task', 'were already on your list, so they joined those tasks')}` : ''

/**
 * A written list made tasks: each top line a task, the lines indented under
 * it its steps, a ticked line done, a #tag in a line that line's own. A line
 * named like an open task joins it rather than making it twice. One notice
 * for the lot, and its Undo takes every one back. Gives back what was made.
 *
 * The notice says where they went: a list of fourteen with one dated shows
 * one in Today, so it says the rest have no date and wait in Later, with
 * “Show them”. `away`: the box is going as it makes them, so
 * the main window says it as well, with its own Undo.
 */
export async function makeListTasks(list: ListTask[], { today = false, onUndo, away = false, plain, into }: { today?: boolean; onUndo?: () => void; away?: boolean; plain?: { text: string; plain: { from: number; to: number }[] }[]
  /** ">haligtree": every new one made in that project, said and sounded as one move there, never made and then moved. */
  into?: { id: string; name: string } | null } = {}): Promise<Made[]> {
  const made: Made[] = []
  for (const [index, line] of list.entries()) {
    // The words the box kept plain in this line, if the box read it as this line ("camping:" made "camping").
    const kept = plain?.[index] && plain[index].text.startsWith(line.text) ? plain[index].plain.filter((one) => one.to <= line.text.length) : undefined
    const one = await haligtree.addTask(line.text, undefined, today, kept)
    made.push(one)
    if (one.existed) continue
    // Done before its steps are given, so those left unticked close with it (main's `lightKids`).
    if (line.done) await haligtree.saveTask(one.id, { status: 'done' })
    if (line.steps.length) await haligtree.saveTask(one.id, { subtasks: line.steps })
  }
  const joined = made.filter((one) => one.existed).length
  const fresh = new Set(made.filter((one) => !one.existed).map((one) => one.id))
  if (into && fresh.size) await call('projects:file', [...fresh], into.id)
  const undated = (await haligtree.tasks()).filter((task) => fresh.has(task.id) && task.status === 'open' && !task.waitingOn && !task.recurrence && placed(task) === null && !bucket(task)).length
  // One action, one sound: where they went, when a place was named (the owner, 18 Dec: "why are there two sounds").
  chime(into && fresh.size ? 'gather' : madeCue(made))
  const said: Said = { text: `Made ${tasksSaid(list)}${into && fresh.size ? ` in ${into.name}` : ''}${joinedSaid(joined)}${undatedSaid(undated, fresh.size)}`, undo: made.map((one) => ({ id: one.id, existed: one.existed })), open: undated ? 'later' : made.length === 1 ? made[0].id : null }
  // Said in the box too, where its Undo also puts the list back in the box.
  if (away) window.api.sayInHome(said)
  say(said, onUndo)
  return made
}
/** ". 13 with no date are in Later", or nothing: Upcoming holds only tasks with a day to come since 8 Nov (37cf1e769). */
const undatedSaid = (undated: number, of: number): string =>
  !undated ? '' : undated === of ? (of === 1 ? '. It has no date, so it is in Later' : '. None has a date, so all are in Later')
    : `. ${num(undated)} with no date ${undated === 1 ? 'is' : 'are'} in Later`

/** A list's notice, sent as data so another window can say it: its words, what Undo takes back, and what “Show them” or “Open” opens. */
export type Said = { text: string; undo: { id: string; existed: boolean; /** The notes it came from: unlinked, and back in the Inbox. */ links?: string[]; reopen?: string[] }[]; open: 'later' | string | null
  /** Things kept in a folder from quick capture (lib/folders.ts keepIn): its Undo puts them back where they were. */
  unfile?: unknown[]
  /** Tasks moved into a project from quick capture (lib/projects.ts moveToProject): its Undo puts each back. */
  moved?: unknown[] }
function say(said: Said, onUndo?: () => void): void {
  if (said.unfile) return void toast(said.text, () => void window.api.haligtree('folders:unfile', said.unfile).then(() => chime('separate')))
  if (said.moved) return void toast(said.text, () => void window.api.haligtree('projects:unfile', said.moved).then(() => chime('separate')))
  toast(said.text,
    () => void Promise.all(said.undo.map((one) => haligtree.unmakeTask(one.id, one.existed, one.links ?? [], one.reopen ?? []))).then(() => onUndo?.()),
    'success',
    said.open === 'later' ? { label: 'Show them', key: 'S', run: () => window.api.openInHome('view', 'later') }
      : said.open ? { label: 'Open', key: 'O', run: () => window.api.openInHome('task', said.open!) } : undefined)
}
// Said here when quick capture made them as it went.
if (new URLSearchParams(location.search).get('view') === 'home') window.api.onSay?.((said) => say(said as Said))

/**
 * Several captures made one task: its name asked, offered the first one's
 * title to start from. Each capture is linked from it and leaves the inbox.
 */
export async function oneTask(ids: string[], first = ''): Promise<Made | null> {
  const text = await ask(`One task from these ${num(ids.length)}. What is it?`, 'e.g. sort out the freight rules by Thursday', { initial: first, action: 'Make the task' })
  if (!text) return null
  return makeTask({ captures: ids, text }, `One task, from ${num(ids.length)} captures`)
}

/** A note picked in a list, for "Make tasks": a capture, or a gem or piece of writing. */
export type TaskNote = { id: string; title: string; private?: boolean } & ({ capture: true; open: boolean } | { capture?: false })

/**
 * Several picked notes, a task each, made the way one is ("Make it a task" on
 * a capture, "Plan to study it" on a gem) and linked to its note the same way. A
 * note that is a task already, or a capture already out of the Inbox, is left
 * as it is and the notice says so. One undo takes back every task this made.
 * Gives back how many were made.
 */
export async function makeTasks(notes: TaskNote[]): Promise<number> {
  if (!notes.length) return 0
  // A task already open for a note, made from it before: that note is skipped.
  const tasked = new Set((await haligtree.tasks()).filter((task) => task.status === 'open' && task.fromId).map((task) => task.fromId!))
  const already = notes.filter((note) => tasked.has(note.id))
  // A note filed out of the Inbox makes its task too, and stays where it is (main's toTask); only one already a task is left.
  const closed: TaskNote[] = []
  const todo = notes.filter((note) => !already.includes(note) && !closed.includes(note))
  // Why some were left: "Skipped 2, already tasks", or both reasons counted.
  const reason = (n: number, why: 'task' | 'out'): string => (why === 'task' ? `already ${n === 1 ? 'a task' : 'tasks'}` : 'out of the Inbox')
  const left = already.length + closed.length
  const skipped = !left ? '' : already.length && closed.length
    ? `Skipped ${num(left)}: ${num(already.length)} ${reason(already.length, 'task')}, ${num(closed.length)} ${reason(closed.length, 'out')}`
    : `Skipped ${num(left)}, ${reason(left, already.length ? 'task' : 'out')}`
  if (!todo.length) {
    refuse(notes.length === 1 ? (already.length ? 'That one is a task already' : 'Only a capture still in the Inbox can become a task')
      : already.length && closed.length ? `Nothing to make. ${skipped}` : `Nothing to make: all ${num(left)} are ${already.length ? 'tasks already' : 'out of the Inbox'}`)
    return 0
  }
  // The first few fly to Today, as one does on its own; a long run just lands.
  // A page of mixed lines is not made one task: it is left, and the notice offers to sort it.
  const mixed: { id: string; text: string }[] = []
  const made = (await Promise.all(todo.map(async (note, at) => {
    const work = (): Promise<Made | null | 'not-open' | { mixed: string }> => (note.capture ? haligtree.toTask(note.id) : haligtree.study(note.id, `Study ${quoted(unquoted(note.title), 80)}`, { from: 7, to: 7 + unquoted(note.title).length }))
    const got = note.capture && note.open && at < 6 ? await flying(note.id, 'task', work) : await work()
    if (got && got !== 'not-open' && 'mixed' in got) return void mixed.push({ id: note.id, text: got.mixed })
    return got && got !== 'not-open' ? { made: got, note: note.id } : null
  }))).filter((one): one is { made: Made; note: string } => !!one)
  // Just one, a page of mixed lines: opened to sort, as "Make it a task" does with it alone.
  if (!made.length && mixed.length === 1 && notes.length === 1) return void openSort(mixed[0].text, mixed[0].id), 0
  const sort = mixed.length ? { label: 'Sort this out', key: 'S', run: () => openSort(mixed[0].text, mixed[0].id) } : undefined
  const unsorted = mixed.length ? `${plural(mixed.length, 'is a page of mixed lines, left to sort', 'are pages of mixed lines, left to sort')}` : ''
  if (!made.length) {
    refuse(unsorted ? `None of those could become a task: ${unsorted}` : 'None of those could become a task')
    return 0
  }
  // A note written as a list made a task a line: every task counted, and one Undo for all.
  const all = made.flatMap(({ made, note }) => [made, ...(made.also ?? [])].map((one) => ({ one, note, reopen: made.resolved ?? [] })))
  // Only counts in the notice, never a note's words, so a private one stays private.
  const joined = all.filter(({ one }) => one.existed).length
  const steps = made.reduce((sum, { made }) => sum + (made.steps ?? 0), 0)
  const lead = made.length === 1 && made[0].made.said ? `Made ${made[0].made.said}${joinedSaid(joined)}`
    : all.length === 1 ? taskSaid(made[0].made, 'Now a task')
    : `${num(all.length)} tasks made${steps ? `, ${plural(steps, 'subtask')}` : ''}${joined ? ` (${num(joined)} joined ${joined === 1 ? 'one' : 'ones'} with the same name)` : ''}`
  chime(madeCue(all.map(({ one }) => one)))
  const tail = [skipped, unsorted && unsorted[0].toUpperCase() + unsorted.slice(1)].filter(Boolean).join('. ')
  toast(tail ? `${lead}. ${tail}` : lead,
    () => void Promise.all(all.map(({ one, note, reopen }) => haligtree.unmakeTask(one.id, one.existed, [note], reopen))),
    'success',
    sort ?? (all.length === 1 ? { label: 'Open', key: 'O', run: () => window.api.openInHome('task', made[0].made.id) } : undefined))
  return all.length
}

/**
 * The captures selected in the list on screen now, for ⌘K's "Make one task":
 * the palette asks with `haligtree:one-task`, and the list with them answers.
 * `inbox`: those of them still in the Inbox, which a way out takes (⌘K asks with `haligtree:exit-picked` and the
 * exit's status). `lit`: the capture the keys are on with none open, whose ways out ⌘K offers as for an open one.
 */
export const picked = { ids: [] as string[], inbox: [] as string[], lit: null as { id: string; kind: string; status: string } | null }

/**
 * A task's name as every list and card shows it: the words without their
 * #tags, and the tags apart, drawn after it as the chips Upcoming has (ui.tsx
 * Tags). A title that is only a tag keeps it as its words.
 */
export function taskName(title: string): { text: string; tags: string[] } {
  const { text, tags } = splitTags(title)
  // Never a raw address in a name: it is drawn as a chip beside it, the page's name (task-site.tsx `linksOf`).
  return text ? { text: withoutAddresses(text), tags } : { text: withoutAddresses(title), tags: [] }
}

/**
 * Any row's name, as every list shows it: its words without their #tags, the
 * tags apart, whatever its kind (a question titled "what is BC #work" reads
 * "what is BC", as its page does). A name that is only a tag keeps it.
 */
export const itemName = (_type: string, title: string): { text: string; tags: string[] } => taskName(title)

/**
 * On Today: open, not waiting on someone, and set or due by today or before
 * (late ones count). The one rule the sidebar, the Today list, the desktop
 * Today sticky, Today's brief and Close the day all count by.
 */
export const onToday = (task: Pick<Task, 'status' | 'waitingOn' | 'dueAt' | 'deadline'> & Later): boolean =>
  task.status === 'open' && !task.waitingOn && (placed(task) ?? Infinity) < startOfDay(1)

/**
 * What was ticked on a day (its page's `done`, main's notes:day), less a task opened again since. A routine ticked stands
 * open for its next day and still counts. The one count for "N done today" on Tasks and "What got done" in Close the day:
 * Tasks counted from when a task was completed and took in subtasks made already ticked, and Close the day left every
 * routine out, so one evening said "8 done today" there and "Five done" here (week walk, 22 Dec).
 */
export const gotDone = <Row extends { id: string }>(day: { done: Row[] } | null | undefined, tasks: Pick<Task, 'id' | 'status' | 'recurrence'>[]): Row[] => {
  const byId = new Map(tasks.map((task) => [task.id, task]))
  return (day?.done ?? []).filter(({ id }) => byId.get(id)?.status !== 'open' || !!byId.get(id)?.recurrence)
}

/**
 * Done today, from Today: what "N done" counts beside it.
 */
export const doneOnToday = (task: Pick<Task, 'id' | 'status' | 'completedAt' | 'dueAt' | 'deadline'>): boolean =>
  task.status === 'done' && !!task.completedAt && dayKey(task.completedAt) === dayKey() && (placed(task) ?? Infinity) < startOfDay(1)

/**
 * The day a task shows on: when it is scheduled, or the day it is due by if
 * that is sooner, so a deadline never hides behind a later plan.
 */
export function placed(task: Pick<Task, 'dueAt' | 'deadline'> & Later): number | null {
  const days = [task.dueAt, task.deadline].filter((one): one is string => !!one).map((one) => new Date(one).getTime())
  // A task over days that is running is for today, never late: it began on an earlier day and ends today or later.
  if (task.dueAt && running(task) && days[0] < startOfDay()) days[0] = startOfDay()
  // Back from hiding: on the day it comes back, whatever its dates say.
  if (task.snoozedUntil === dayKey()) days.push(startOfDay())
  // Getting ready: from that day on, unless it has a day of its own to be done on.
  const ready = readyDay(task)
  if (ready !== null && !task.dueAt) days.push(ready)
  return days.length ? Math.min(...days) : null
}

/**
 * New: a task taken in the last two days, whatever list its date put it in, newest first. Where a task just made is found
 * (the owner, 19 Dec: "i had looked endlessly for a task i needed"), now that tasks never wait in the Inbox: All's “New”
 * and quick capture's Tasks › New list by it.
 */
export const isNewTask = (task: Pick<Task, 'createdAt'>): boolean => Date.now() - Date.parse(task.createdAt) < 2 * 864e5
/** Newest first, as New lists them. */
export const newestFirst = (a: Pick<Task, 'createdAt'>, b: Pick<Task, 'createdAt'>): number => b.createdAt.localeCompare(a.createdAt)

/** The day a task shows on, as a number to compare: never (Infinity) for one with no day. */
export const dayOn = (task: Pick<Task, 'dueAt' | 'deadline'> & Later): number => placed(task) ?? Infinity

/** Tasks' tabs: each open task lives in one of these four; All holds them all but Maybe. */
export type TaskTab = 'today' | 'upcoming' | 'later' | 'routines'

/**
 * The one tab an open task lives in, so each says what it holds: a routine in Routines; with a day today or before
 * (late ones too) in Today; with a day to come in Upcoming; with no day at all (someday, a month, or none named) in Later.
 */
export const homeOf = (task: Task): TaskTab =>
  task.recurrence ? 'routines' : dayOn(task) < startOfDay(1) ? 'today' : dayOn(task) < Infinity ? 'upcoming' : 'later'

/**
 * Whether an open task is on a Tasks tab: its home tab (waiting ones too, under its "Waiting on someone"), a routine
 * due today on Today as well, and on All everything but Maybe, which is put away on purpose. Tasks' tabs and quick
 * capture's Tasks tab both list and count by it.
 */
export const onTab = (tab: TaskTab | 'alltasks', task: Task): boolean =>
  tab === 'alltasks' ? bucket(task) !== 'someday' : homeOf(task) === tab || (tab === 'today' && !!task.recurrence && !task.waitingOn && dayOn(task) < startOfDay(1))

/** A list's "No date": no day, and on no later list. */
export const noDate = (task: Task): boolean => dayOn(task) === Infinity && !bucket(task)

/**
 * Whether a task may stand in a task list as a row and count in its "to go": not held in Maybe, not a light subtask
 * (drawn only under its task, never counted as a task), and not under a task already done or dropped (the one-time
 * move of 2 Dec left a finished task's unticked steps open; they are its past, not work to do). `every`: all the
 * tasks read, done and dropped too, to know each subtask's task.
 */
export function standsIn(every: Task[], { held = false }: { /** Maybe's held ones stand too: the Calendar keeps them in sight. */ held?: boolean } = {}): (task: Task) => boolean {
  const closed = new Set(every.filter((one) => one.status === 'done' || one.status === 'dropped').map((one) => one.id))
  return (task) => !task.light && (held || !task.heldAt) && !(task.stepOf && closed.has(task.stepOf))
}

/**
 * Whether a finished task stands as a row of its own in Done, and counts there: not a light subtask, and not one under a
 * task still open or in Maybe, which shows it struck under itself. "This week 2" stood over one row (22 Dec). `every`:
 * all the tasks read; one in Maybe is read apart and known by its name alone, and one deleted for good has none.
 */
export function doneIn(every: Task[]): (task: Task) => boolean {
  const status = new Map(every.map((one) => [one.id, one.status]))
  const under = (task: Task): boolean => !!task.stepOf && (status.get(task.stepOf) ?? (task.stepOfTitle ? 'open' : 'gone')) === 'open'
  return (task) => task.status === 'done' && !!task.completedAt && !task.light && !under(task)
}

/**
 * What Today has still to go, the one count the sidebar's Tasks, Tasks › Today's "to go", quick capture's Tasks tab and
 * its Today chip, Home's brief and the Journal all say: on Today (late or set for today, not waiting on someone) and
 * standing in a list (standsIn). A full subtask counts, folded under its task or not; a light one never does. The
 * sidebar said 15 beside Today's "16 to go" (item 113): the page counted a task waiting on someone, the sidebar a
 * subtask under a task already done. `every`: all the tasks read, done and dropped too.
 */
export function onTodayIn(every: Task[]): (task: Task) => boolean {
  const stands = standsIn(every)
  return (task) => onToday(task) && stands(task)
}

/**
 * A task's name as it is being typed on its page, before it is saved (it saves on ↵ or leaving the field, read once for a
 * day or priority in it): the one source every row drawn of the task reads its name from meanwhile, so the row under
 * its task in Today's three changes with each key, as the page's tab does (the owner, 12 Dec: "why isnt the list item
 * reflecting the change in name?"). Rows ask for their own task alone, so a key wakes only the rows of that task.
 */
const typedNames = new Map<string, string>()
const typedHear = new Map<string, Set<() => void>>()
export const typeName = (id: string, text: string | null): void => {
  if ((typedNames.get(id) ?? null) === text) return
  if (text === null) typedNames.delete(id)
  else typedNames.set(id, text)
  typedHear.get(id)?.forEach((tell) => tell())
}
export const useTypedName = (id: string): string | null => useSyncExternalStore((tell) => {
  const all = typedHear.get(id) ?? new Set()
  typedHear.set(id, all.add(tell))
  return () => void (all.delete(tell), all.size || typedHear.delete(id))
}, () => typedNames.get(id) ?? null)

/**
 * A subtask its task's count counts, and so one its fold shows: open or done, light or full, in Maybe or not, wherever its
 * own day puts it; never one in the Bin. The count and the fold read this one rule: the count said "1/1" for a done
 * subtask while the fold drew open ones only, so pressing it opened nothing (the owner, 12 Dec: "says it has a sub item,
 * but when i click it there is no collapse"), and "1/2" over three, one of them in Maybe (22 Dec).
 */
export const countedKid = <T extends Pick<Task, 'stepOf' | 'status'>>(task: T): task is T & { stepOf: string } => !!task.stepOf && task.status !== 'dropped'

/**
 * A task list's subtasks drawn right under their task, indented on the tree line (Branches), wherever their task
 * stands in the list's parts. `open(task, kids)`: whether its subtasks show; shut, the task is a plain row and its count
 * is the fold. Opened, every subtask its count counts (`countedKid`) stands under it in their own order (`yourOrder`):
 * a done one struck where it was ticked (it never fades out to come back struck, the owner, 7 Dec: "when i tick sub
 * item, it disappears then pops back in"), and one whose own day is on another list too. Those not in the parts given
 * (light ones, done ones, ones on another list) are `guests`: drawn here, never counted in this list's numbers. The one
 * nesting Tasks' tabs, quick capture's Tasks tab and the desktop Today draw by. Rows that stand under a task are
 * `nested`, last or not. One level deep: a subtask of a subtask stays where it is.
 */
export function nestSubtasks(parts: Task[][], every: Task[], open: (task: Task, kids: Task[]) => boolean): { parts: Task[][]; nested: Map<string, 'mid' | 'last'>; parents: Set<string>; guests: Set<string> } {
  const nested = new Map<string, 'mid' | 'last'>()
  const parents = new Set<string>()
  const guests = new Set<string>()
  const all = parts.flatMap((list) => list)
  const ids = new Set(all.map((task) => task.id))
  const top = new Map(all.map((task) => [task.id, task]))
  const under = (task: Task): boolean => !!task.stepOf && task.stepOf !== task.id && ids.has(task.stepOf) && !top.get(task.stepOf)?.stepOf
  const kids = [...all.filter(under), ...every.filter((task) => !ids.has(task.id) && countedKid(task) && under(task))].sort(yourOrder)
  if (!kids.length) return { parts, nested, parents, guests }
  return {
    nested,
    parents,
    guests,
    parts: parts.map((list) => list.filter((task) => !under(task)).flatMap((task) => {
      const mine = kids.filter((one) => one.stepOf === task.id)
      if (!mine.length || !open(task, mine)) return [task]
      parents.add(task.id)
      mine.forEach((kid, k) => (nested.set(kid.id, k === mine.length - 1 ? 'last' : 'mid'), !ids.has(kid.id) && guests.add(kid.id)))
      return [task, ...mine]
    }))
  }
}

const NONE_HELD: Task[] = []
/** The tasks in Maybe, which `haligtree.tasks` leaves out: read once, for every list that asks. */
export const useHeld = (): Task[] => useLive(() => call<Task[]>('tasks:held'), NONE_HELD, [], undefined, 'tasks-held')
/**
 * Some tasks and those in Maybe with them: what a task's subtasks are counted and drawn from, in every list. Asked for
 * in Tasks alone, a task with one of its three subtasks in Maybe said 1/3 there and 1/2 on Home, the Calendar, the
 * Matrix, the week, the month, a project's board and the Today note (22 Dec).
 */
export function useEvery(tasks: Task[]): Task[] {
  const held = useHeld()
  return useMemo(() => (held.length ? [...tasks, ...held] : tasks), [tasks, held])
}
/** Each task's subtasks counted, for a page that draws no tree of them: its cards, its month. */
export function useKidCounts(tasks: Task[]): ReturnType<typeof kidCounts> {
  const every = useEvery(tasks)
  return useMemo(() => kidCounts(every), [every])
}
/** Each task's subtasks counted once, done and all, light and full: the ones its fold shows (`countedKid`). `every` is `useEvery`'s. */
export function kidCounts(every: Task[]): Map<string, { done: number; all: number }> {
  const out = new Map<string, { done: number; all: number }>()
  for (const one of every) if (countedKid(one)) {
    const at = out.get(one.stepOf) ?? { done: 0, all: 0 }
    out.set(one.stepOf, { done: at.done + (one.status === 'done' ? 1 : 0), all: at.all + 1 })
  }
  return out
}

/**
 * Of some tasks standing together where a tree has no room (a month's day, the Calendar's all-day row), those with a line
 * of their own: a subtask beside its own task rides on its task's line, counted there, as on a project's board.
 */
export const topsOf = <T extends Pick<Task, 'id' | 'stepOf'>>(list: T[]): T[] => {
  const ids = new Set(list.map((task) => task.id))
  return list.filter((task) => !(task.stepOf && ids.has(task.stepOf)))
}

/** One row of a list that draws its tasks as a tree (`treeRows`). */
export type TreeRow = {
  task: Task
  /** The task it is drawn under. */
  under: Task | null
  /** A task not in this list itself (its own day is another), drawn as a quiet line over its subtasks that are. */
  lent: boolean
  /** Its subtasks are drawn under it. */
  open: boolean
  /** Its subtasks, for the count that folds them; none on a subtask or a lent line. */
  kids: { done: number; all: number }
}
/**
 * A list of some of the tasks (one day of the Week's page, a day to come, Home's "Next up") as the tree Tasks draws:
 * subtasks under their task, folded until its count is pressed (`nestSubtasks`). A subtask here whose task is on another
 * day hangs under that task's name all the same, as a quiet line (the owner, 20 Dec: "should also respect hierarchy and
 * subtask relationships"), with only this list's own subtasks under it.
 */
export function treeRows(list: Task[], every: Task[], open: (task: Task) => boolean = kidsOpen): TreeRow[] {
  const ids = new Set(list.map((task) => task.id))
  const byId = new Map(every.map((task) => [task.id, task]))
  const lent = new Set<string>()
  const whole = list.flatMap((task) => {
    const up = task.stepOf && !ids.has(task.stepOf) ? byId.get(task.stepOf) : undefined
    if (!up || up.stepOf || lent.has(up.id)) return [task]
    lent.add(up.id)
    return [up, task]
  })
  const laid = nestSubtasks([whole], every, (task) => lent.has(task.id) || open(task))
  const counts = kidCounts(every)
  return laid.parts[0].filter((task) => !(laid.guests.has(task.id) && lent.has(task.stepOf ?? ''))).map((task) => {
    const under = laid.nested.has(task.id) ? byId.get(task.stepOf ?? '') ?? null : null
    return { task, under, lent: lent.has(task.id), open: laid.parents.has(task.id), kids: (!under && !lent.has(task.id) && counts.get(task.id)) || { done: 0, all: 0 } }
  })
}

/** Set for today, whatever deadline has passed: moved to today, it is on today's list. A task that runs over days is set for each of them. */
export const dueToday = (task: Pick<Task, 'dueAt'> & Later): boolean => {
  const at = task.dueAt ? new Date(task.dueAt).getTime() : NaN
  return (at >= startOfDay() && at < startOfDay(1)) || running(task)
}

/**
 * A task that runs over days (item 307): from its due day to `spanEnd`. Its days as keys ("2026-12-02"), which day of
 * them today is, and whether it is running today. One reading for the strip, the row's "Day 2 of 5" and Today's list.
 */
export type Spanning = Pick<Task, 'dueAt'> & Partial<Pick<Task, 'spanEnd' | 'touched' | 'status'>>
export const spanOf = (task: Spanning): { first: string; last: string; days: number } | null => {
  if (!task.dueAt || !task.spanEnd) return null
  const first = dayKey(task.dueAt)
  if (task.spanEnd <= first) return null
  return { first, last: task.spanEnd, days: dayjs(task.spanEnd).diff(dayjs(first), 'day') + 1 }
}
export const running = (task: Spanning, day = dayKey()): boolean => {
  const span = spanOf(task)
  return !!span && span.first <= day && day <= span.last
}
/** The day a task is late after: a task over days, its last day; else its day; else its deadline's day; none, never late. */
export const lateDay = (task: Spanning & Pick<Task, 'deadline'>): string | null =>
  spanOf(task)?.last ?? (task.dueAt ? dayKey(task.dueAt) : task.deadline ? dayKey(task.deadline) : null)
/**
 * Late, the one rule every "late" and "Overdue" reads (the Calendar's "N late" and its days, Tasks' "Reschedule all…",
 * Home's greeting, the Today sticky): open, its day gone, and not in Maybe. A task held there (`heldAt`, as Start fresh
 * holds every open one in "From before") is quiet: after a fresh start the Calendar still said "23 late" of the old
 * book's tasks (the owner, 18 Dec: "ive just started afresh...?").
 */
export const isLate = (task: Spanning & Pick<Task, 'deadline' | 'heldAt'>, today = dayKey()): boolean => {
  const day = task.status === 'open' && !task.heldAt ? lateDay(task) : null
  return !!day && day < today
}
/**
 * A task's days said one way wherever they show (its row before it starts, its menu's Date line, its page's Scheduled
 * picker, the strip's tip): "6 to 7 Dec", "30 Nov to 2 Dec" (the owner, 6 Dec: "something feels off here", where the
 * row, the menu and the page each said it differently).
 */
export const spanWords = (first: string | Date, last: string | Date): string => {
  const [from, to] = [dayjs(first), dayjs(last)]
  return from.month() === to.month() && from.year() === to.year() ? `${from.format('D')} to ${to.format('D MMM')}` : `${from.format('D MMM')} to ${to.format('D MMM')}`
}
/** "Day 2 of 5" on a running task's row, or null on any other day or task. */
export const spanSaid = (task: Spanning, day = dayKey()): string | null => {
  const span = spanOf(task)
  if (!span || !running(task, day)) return null
  return `Day ${dayjs(day).diff(dayjs(span.first), 'day') + 1} of ${span.days}`
}
/** The days a running task was touched on. */
export const touchedDays = (task: Spanning): string[] => {
  try {
    const days = JSON.parse(task.touched ?? '[]') as unknown
    return Array.isArray(days) ? days.filter((one): one is string => typeof one === 'string') : []
  } catch {
    return []
  }
}
/** Its circle, or E, touches the day instead of finishing it: a task that runs over days, before its last one. */
export const touches = (task: Spanning & Pick<Task, 'status'>): boolean => task.status === 'open' && running(task) && dayKey() < (task.spanEnd ?? '')
/** What that press says it will do. */
export const TOUCH_SAID = 'Touched it today: a dot on its day. Done is for its last day'
/** Touched today already, while it runs: its circle wears the green dot. */
export const touchedNow = (task: Spanning & Pick<Task, 'status'>): boolean => task.status === 'open' && running(task) && touchedDays(task).includes(dayKey())
/**
 * Touched today, or not: the light tick of a task that runs over days, a dot on its bar for the day. Done stays done
 * for the whole task (its menu's “Done”, or the tick on its last day). Sound and Undo as every tick has.
 */
export function touchToday(task: Pick<Task, 'id'> & Spanning, then?: () => void): void {
  const today = dayKey()
  const was = task.touched ?? null
  const days = touchedDays(task)
  const on = !days.includes(today)
  const next = on ? [...days, today].sort() : days.filter((one) => one !== today)
  chime(on ? 'tick' : 'off')
  void haligtree.saveTask(task.id, { touched: JSON.stringify(next) }).then(() => {
    then?.()
    const said = spanSaid(task)
    toast(on ? `Touched today${said ? `, ${said.toLowerCase()}` : ''}` : 'Not touched today', () => void haligtree.saveTask(task.id, { touched: was }).then(() => then?.()))
  })
}
/**
 * A move said once, with the subtasks it carried along: "Moved to tomorrow, with 1 subtask". `was` is what each save of
 * the move gave back (main moves them with their task, whatever way the task was moved); Undo puts them back too.
 */
export const kidsSaid = (said: string, ...was: (Pick<TaskWas, 'kids'> | true | undefined)[]): string => {
  const n = was.reduce((sum: number, one) => sum + (one && one !== true ? (one.kids?.length ?? 0) : 0), 0)
  return n ? `${said}, with ${plural(n, 'subtask')}` : said
}
/**
 * A task's day as it stands, for the Undo of anything that moves it: its day with its time (or all day), else its later
 * list. The time is always said: a 15:00 task sent to Maybe and undone came back with no time, main taking a day given
 * to a task with none, and no word on its time, as all day (`saveTaskOne`; found 22 Dec).
 */
export const dayWas = (task: Pick<Task, 'dueAt' | 'allDay' | 'planFor'>): TaskPatch =>
  task.dueAt ? { due: task.dueAt, allDay: task.allDay } : { due: null, plan: task.planFor ?? null }
/**
 * The Undo of a task sent to Maybe or a later list, or its day cleared: its day as it was, and in Maybe or out of it as
 * it was. A task with no day, sent to Maybe, stayed there after Undo: only a day given took it out (found 22 Dec).
 */
export const putDayBack = async (task: Pick<Task, 'id' | 'dueAt' | 'allDay' | 'planFor'> & { heldAt?: string | null }, more: TaskPatch = {}): Promise<void> => {
  if (!task.heldAt) await call('task:back', task.id)
  await haligtree.saveTask(task.id, { ...dayWas(task), ...more })
  if (task.heldAt) await call('task:hold', task.id, task.heldAt)
}
/**
 * A task given a day, or none, wherever that is done: a picker, T M W on its row, a drop on a day, a list picked over.
 * Saved, said and undoable the one way. A day with no time is all day for a task that had none: main decides that
 * (`saveTaskOne`), and the words here say the same. Undone, the reschedule it counted and its reminder go back too.
 */
export const giveDay = (task: Pick<Task, 'id' | 'dueAt' | 'allDay' | 'planFor'> & { heldAt?: string | null }, due: string | null, timed = false): Promise<void> => {
  return haligtree.saveTask(task.id, { due, ...(timed ? { allDay: 0 } : {}) }).then((before) => {
    toast(due ? kidsSaid(`Moved to ${whenInLine(due, !timed && (!task.dueAt || !!task.allDay))}`, before) : 'No date now',
      guarded([{ type: 'task', id: task.id }], () => void putDayBack(task, before === true ? {} : before)))
  })
}
/** What a task saves to run to `last` (null: one day again), from `first` or its own day (today when it has none), and what puts it back. */
export function spanPatch(task: Pick<Task, 'dueAt'> & Partial<Pick<Task, 'allDay' | 'planFor'>> & Spanning, last: string | null, first?: string): { to: TaskPatch; back: TaskPatch } {
  const due = first || !task.dueAt ? dayjs(first ?? dayKey()).hour(9).startOf('hour').toISOString() : undefined
  return {
    to: { spanEnd: last, ...(due ? { due, allDay: 1 } : {}) },
    back: { spanEnd: task.spanEnd ?? null, ...(due ? { due: task.dueAt ?? null, allDay: task.allDay ?? 1, ...(!task.dueAt && task.planFor ? { plan: task.planFor } : {}) } : {}) }
  }
}
/** Its last day moved (the strip's bar end dragged, or picked): with Undo. `first` moves its start too. */
export function setSpan(task: Pick<Task, 'id' | 'dueAt' | 'allDay'> & Spanning, last: string | null, first?: string, then?: () => void): void {
  const start = first ?? (task.dueAt ? dayKey(task.dueAt) : dayKey())
  if (last !== null && last <= start) return chime('nope')
  if ((task.spanEnd ?? null) === last && (!first || (task.dueAt && dayKey(task.dueAt) === first))) return
  const { to, back } = spanPatch(task, last, first)
  chime('move')
  void haligtree.saveTask(task.id, to).then(() => {
    then?.()
    toast(last ? `Runs ${spanWords(start, last)}` : 'One day again', () => void haligtree.saveTask(task.id, back).then(() => then?.()))
  })
}
/** Left behind on an earlier day: not set for today, and on a day or past a deadline before it. */
export const fromBefore = (task: Pick<Task, 'dueAt' | 'deadline'> & Later): boolean => !dueToday(task) && (placed(task) ?? Infinity) < startOfDay()

/** What hiding a task and getting ready for it add to where it shows. */
type Later = Partial<Pick<Task, 'snoozedUntil' | 'getReady' | 'spanEnd'>>

export { readySaid }
/** The leads a task can be given, in days. */
export const READY_LEADS = [3, 7, 14]

/** The day getting ready starts, as a number to compare: its due-by day less the lead; null without both. */
const readyDay = (task: Pick<Task, 'deadline'> & Later): number | null =>
  task.deadline && task.getReady ? dayjs(task.deadline).startOf('day').subtract(task.getReady, 'day').valueOf() : null
/** Getting ready now: past the day it starts, before the day it is due by, and still open. */
export const gettingReady = (task: Pick<Task, 'deadline' | 'status'> & Later): boolean =>
  task.status === 'open' && (readyDay(task) ?? Infinity) <= Date.now() && new Date(task.deadline!).getTime() >= startOfDay()

/**
 * The days a task or note can be hidden until: tomorrow, next week (its
 * Monday), next month (its first Monday), as "2026-11-02".
 */
export function snoozeDays(): { label: string; day: string }[] {
  // Worked out once a day: every row's menu asks, on every draw of a list.
  const today = new Date().toDateString()
  if (daysFor.today === today) return daysFor.days
  const month = dayjs().add(1, 'month').startOf('month')
  daysFor = { today, key: dayKey(), days: [
    { label: 'Tomorrow', day: dayKey(dayjs().add(1, 'day')) },
    { label: 'Next week', day: dayKey(dayjs().startOf('week').add(1, 'week')) },
    { label: 'Next month', day: dayKey(month.add((8 - month.day()) % 7, 'day')) }
  ] }
  return daysFor.days
}
let daysFor = { today: '', key: '', days: [] as { label: string; day: string }[] }
/** Today as "2026-11-02", read once a day for the same reason. */
const todayKey = (): string => (snoozeDays(), daysFor.key)
/** Still hidden: a day still to come. */
export const snoozed = (one: { snoozedUntil?: string | null }): boolean => !!one.snoozedUntil && one.snoozedUntil > todayKey()
/** "Fri 22 Oct", and "Fri 22 Oct 2027" once it is another year: a letter to future you is hidden a year. */
const hiddenDay = (day: string): string => dated(dayjs(day), 'ddd D MMM')
/**
 * A note back today from hiding: "Back today", or, hidden weeks or more after it
 * was written (a letter to future you, "@1y"), when: "You wrote this a year ago".
 * Counted from the day it was written, so a letter back that morning is a year, not 11 months.
 */
export const backSaid = (one: { capturedAt: string }): string =>
  daysSince(one.capturedAt) >= 14 ? `You wrote this ${ago(dayjs(one.capturedAt).startOf('day')).replace(/^1 (\w+) ago$/, 'a $1 ago')}` : 'Back today'

/**
 * Hidden until a day, or shown now (null), for a task or a note: said with
 * an Undo (⌘Z) that puts back the day it had.
 */
export function snooze(kind: 'task' | 'capture', one: { id: string; snoozedUntil?: string | null }, day: string | null): void {
  const was = one.snoozedUntil ?? null
  const save = (to: string | null): Promise<unknown> => (kind === 'task' ? haligtree.saveTask(one.id, { snoozedUntil: to }) : haligtree.snoozeCapture(one.id, to))
  void save(day).then(() => {
    chime(day ? 'away' : 'back')
    toast(day ? `Hidden until ${hiddenDay(day)}` : 'Showing again now', () => void save(was))
  })
}

/** The lines a task's or a note's menu offers for hiding it until a day. `pick` opens it to choose any day. */
export const snoozeItems = (kind: 'task' | 'capture', one: { id: string; snoozedUntil?: string | null }, pick: () => void) => ({
  label: snoozed(one) ? `Hidden until ${hiddenDay(one.snoozedUntil!)}` : 'Hide until…',
  items: [
    ...snoozeDays().map(({ label, day }) => ({ label, run: () => snooze(kind, one, day) })),
    { label: 'Pick a day…', run: pick },
    ...(snoozed(one) ? ['separator' as const, { label: 'Show now', run: () => snooze(kind, one, null) }] : [])
  ]
})

/**
 * Which later list a task is in: This month, This year, Next year, Someday, or none once
 * it is scheduled. One with a due-by date shows on that day as well, so a
 * deadline never hides in Someday.
 */
export const bucket = (task: Pick<Task, 'planFor' | 'dueAt'>): ReturnType<typeof bucketOf> => (task.dueAt ? null : bucketOf(task.planFor))

/** The later lists, by what each is called. */
export const BUCKETS = { month: 'This month', year: 'This year', next: 'Next year', someday: 'Maybe' } as const

/** A month or a year key for now, for putting a task in a later list. */
export function planKey(which: keyof typeof BUCKETS): string {
  const now = dayjs()
  return which === 'someday' ? 'someday' : which === 'year' ? String(now.year()) : which === 'next' ? String(now.year() + 1) : monthKey(now.toDate())
}

/** A repeat that names its own days ("every monday", "every weekday", "every last friday"): words with one keep them. */
const ownDays = (rule: string | null): boolean => !!rule && /\b(?:mon(?!th)|tue|wed|thu|fri|sat|sun)|weekday|\blast\b/i.test(rule)

/**
 * Words whose only when is a time ("call the dentist 10am", "at 3"): typed
 * on a day (a calendar day's panel, its New task box), they are for that day
 * at that time, not today. A repeat that names no day goes with them ("every
 * week 9am" typed on Friday starts on Friday at 9).
 */
export function timeAlone(words: string): boolean {
  const read = readTask(words, new Date())
  const span = read.spans.find((one) => one.kind === 'date')
  return !!span && !ownDays(read.recurrence) && /^(at\s+)?(\d{1,2}([:.]\d{2})?\s*(am|pm)?|noon|midday|midnight)$/i.test(words.slice(span.from, span.to).trim())
}

/** Words whose only when is a repeat that names no day ("water the plants every week"): typed on a day, the series starts on it, never today. */
export function repeatAlone(words: string): boolean {
  const read = readTask(words, new Date())
  return !!read.recurrence && !ownDays(read.recurrence) && !read.spans.some((one) => one.kind === 'date' || one.kind === 'deadline')
}
/** The hour and minute of `iso`, on `day`. */
export const atOn = (iso: string, day: string): string => dayjs(day).hour(dayjs(iso).hour()).minute(dayjs(iso).minute()).startOf('minute').toISOString()

/**
 * A task's new name, read as quick capture reads words: a day, a time, a
 * length, a priority or a "by friday" written into it is taken out of the
 * name and set on the task. One way for every place a name is typed (a
 * Today line, a line on tomorrow's list, the task's page). `on`: the day
 * the line is for, when it is not today. Gives back what it set, in words, and how to take it
 * back, or null when the words were only a name and are kept as typed.
 */
export async function renameTask(task: Pick<Task, 'id' | 'title' | 'priority' | 'estimate' | 'dueAt' | 'allDay' | 'deadline' | 'deadlineTimed' | 'recurrence' | 'repeatUntil' | 'planFor'> & Partial<Pick<Task, 'spanEnd'>>, words: string, plain: { from: number; to: number }[] = [], on?: string): Promise<{ said: string; undo: () => void } | null> {
  if (!words || words === task.title) return null
  // ">admin" written into it: moved to that project, its mark out of the name, as in every line a task is typed in.
  const mark = await markIn(words, plain)
  if (mark) {
    const { projects } = await import('./projects')
    const was = await projects.file([task.id], mark.filed.id)
    const rest = await renameTask(task, mark.words.trim() || task.title, mark.plain ?? [], on)
    return {
      said: `${rest ? `${rest.said}, in` : 'Moved to'} ${mark.filed.name}`,
      undo: () => void projects.unfile(was).then(() => (rest ? rest.undo() : void haligtree.saveTask(task.id, { title: task.title })))
    }
  }
  const read = readTask(words, new Date(), plain)
  // A line for a later day (tomorrow's list): a time with no day of its own is on that day, as a line made there is, and
  // so is a repeat that names no day ("every week"): it starts there, never today.
  if (on && read.due && !ownDays(read.recurrence) && dayKey(read.due) < on) read.due = dayjs(on).hour(dayjs(read.due).hour()).minute(dayjs(read.due).minute()).startOf('minute').toISOString()
  if (!(read.priority || read.estimate || read.due || read.deadline || read.recurrence || read.plan) || !read.title.trim()) return void (await haligtree.saveTask(task.id, { title: words })), null
  const was = { spanEnd: task.spanEnd ?? null, title: task.title, priority: task.priority ?? 0, estimate: task.estimate ?? null, due: task.dueAt ?? null, allDay: task.allDay ?? 0, deadline: task.deadline ?? null, deadlineTimed: task.deadlineTimed ? 1 : 0, recurrence: task.recurrence ?? null, until: task.repeatUntil ?? null, plan: task.planFor ?? null }
  await haligtree.saveTask(task.id, {
    title: read.title.trim(),
    ...(read.priority ? { priority: read.priority } : {}),
    ...(read.estimate ? { estimate: read.estimate } : {}),
    ...(read.due ? { due: read.due, allDay: read.allDay ? 1 : 0, spanEnd: read.spanEnd } : {}),
    ...(read.deadline ? { deadline: read.deadline, deadlineTimed: read.deadlineTimed ? 1 : 0 } : {}),
    ...(read.recurrence ? { recurrence: read.recurrence, until: read.until } : {}),
    ...(read.plan && !read.due ? { plan: read.plan } : {})
  })
  const said = [read.due && (read.spanEnd ? `Runs ${dayjs(read.due).format('ddd D MMM')} to ${dayjs(read.spanEnd).format('ddd D MMM')}` : `Moved to ${whenInLine(read.due, read.allDay)}`), read.deadline && `due by ${whenInLine(read.deadline, !read.deadlineTimed)}`, read.recurrence && `repeats ${read.recurrence.replace(/^every!?\s*/i, 'every ')}`, read.plan && !read.due && `moved to ${BUCKETS[bucketOf(read.plan) ?? 'someday']}`, read.priority && `${PRIORITY_NAMES[read.priority]} priority`, read.estimate && `${read.estimate} minutes`].filter(Boolean).join(', ')
  return { said: said.charAt(0).toUpperCase() + said.slice(1), undo: () => void haligtree.saveTask(task.id, was) }
}

/**
 * Closed without doing: it is in the Bin, so its row crumples and flies
 * to the Bin as everything moved there does, and it can be taken back. One way for every list and page, so it always reads the same.
 */
export function closeTask(id: string, then?: () => void): void {
  const land = binFlight(id)
  void haligtree.saveTask(id, { status: 'dropped' }).then(() => {
    land?.()
    // A page that had it open moves on to the next itself; otherwise, as asked.
    if (binned([id])) then?.()
    binSound()
    // Said where it went: the Bin, one key away, as every move there says it.
    toast('Closed without doing: it is in the Bin', () => void (expectBack([id]), haligtree.restore('task', id)).then(() => window.dispatchEvent(new CustomEvent('haligtree:came-back', { detail: [id] }))), 'success', seeTheBin)
  })
}

/**
 * Today counted one way everywhere: the sidebar, the Today list, the sticky
 * and today's page all lead with what is left to do, and say what is done
 * beside it.
 */
export function todaySaid(left: number, done: number): string {
  if (!left) return done ? 'All done' : 'Nothing to do'
  return done ? `${num(left)} open · ${num(done)} done` : `${num(left)} open`
}

/** Tasks turned back into notes: each back in the Inbox, one notice and one Undo for the lot. */
export async function taskToNote(ids: string[], then?: () => void): Promise<void> {
  const kept = await haligtree.taskToNote(ids)
  if (!kept.length) return refuse(ids.length === 1 ? 'That task no longer exists' : 'None of those tasks exists any more')
  // Gone from the list it was open in: that page moves on to the next, as after a move to the Bin.
  if (binned(ids)) then?.()
  chime('away')
  toast(kept.length === 1 ? 'Back in your Inbox as a note' : `${num(kept.length)} back in your Inbox as notes`, () => void haligtree.unnoteTasks(kept).then(() => window.dispatchEvent(new CustomEvent('haligtree:came-back', { detail: ids }))), 'success',
    { label: 'Open the Inbox', key: 'I', run: () => window.api.openInHome('view', 'inbox') })
}

/**
 * A task that was never a to-do (a film to watch, a book to read) into a folder of yours: made a note again, then the
 * one folder picker asks where (the owner, 30 Nov: a reading list "still needs a separate folder to live in").
 */
export async function taskToFolder(ids: string[], then?: () => void): Promise<void> {
  const kept = (await haligtree.taskToNote(ids)) as { made: string | null; reopened: string[] }[]
  if (!kept.length) return refuse(ids.length === 1 ? 'That task no longer exists' : 'None of those tasks exists any more')
  if (binned(ids)) then?.()
  chime('away')
  askFolder(kept.flatMap((one) => (one.made ? [one.made] : one.reopened)).map((id) => ({ type: 'capture' as const, id })))
}

/** Its right-click line, beside “Turn back into a note”. */
export const toFolderItem = (ids: string[], then?: () => void): { label: string; hint: string; run: () => void } => ({
  label: ids.length === 1 ? 'Move to a folder…' : `Move ${num(ids.length)} to a folder…`,
  hint: 'A note in a folder of yours, out of your tasks',
  run: () => void taskToFolder(ids, then)
})

/** The right-click line for it, said for one or for several. */
export const toNoteItem = (ids: string[], then?: () => void): { label: string; hint: string; run: () => void } => ({
  label: ids.length === 1 ? 'Turn back into a note' : `Turn ${num(ids.length)} back into notes`,
  hint: 'Out of your tasks, back in your Inbox',
  run: () => void taskToNote(ids, then)
})

/**
 * Your order, the one the list and the written-out day share: where you put it, then the order it was made in. Two
 * tasks given the same place (each list numbers its own rows) fall back to the order they were made in, never to the
 * order they were read in: that put done ones first, so a task ticked in "Your order" jumped above its twin (the owner,
 * 7 Dec: "if its 'my order' why is the ticked task moving up").
 */
export const yourOrder = (a: Pick<Task, 'sortOrder' | 'number'>, b: Pick<Task, 'sortOrder' | 'number'>): number =>
  (a.sortOrder ?? 1e6 + a.number) - (b.sortOrder ?? 1e6 + b.number) || a.number - b.number

/** Tasks' orders by the id Sort and View saves: the one table Tasks' lists, and Today wherever it is listed, sort by. */
export const TASK_ORDERS: Record<string, (a: Task, b: Task) => number> = {
  name: (a, b) => a.title.localeCompare(b.title, undefined, { numeric: true }),
  priority: (a, b) => (a.priority || 5) - (b.priority || 5) || dayOn(a) - dayOn(b) || yourOrder(a, b),
  due: (a, b) => (a.dueAt ?? '9').localeCompare(b.dueAt ?? '9'),
  deadline: (a, b) => (a.deadline ?? '9').localeCompare(b.deadline ?? '9'),
  // The most pressing first, and among the same priority, the soonest day; no day last.
  prioritydue: (a, b) => (a.priority || 5) - (b.priority || 5) || dayOn(a) - dayOn(b) || yourOrder(a, b),
  // Your order alone, the one Today keeps: priority never reorders it behind your back.
  manual: yourOrder,
  added: (a, b) => b.createdAt.localeCompare(a.createdAt)
}

/** Waiting on another task still open: it stands at the foot of the day lists, under "Waiting on another task". */
export const waitsOnTask = (task: Pick<Task, 'status' | 'blockedBy' | 'blockedByStatus'>): boolean => task.status === 'open' && !!task.blockedBy && task.blockedByStatus === 'open'

const threeKey = (): string => `three:${dayKey()}`
/** How many the day's top tasks are: 1 to 5, three unless Settings says (the owner, 9 Dec: "i might want a top 5"). */
export const topCount = (settings: { topTasks?: number } | null | undefined): number => Math.min(5, Math.max(1, Math.round(settings?.topTasks ?? 3)))
/** The day's top tasks in words: "three", "five" (dates.ts spelled, the one list of number words). */
export const topWord = (n: number): string => spelled(n)
/** Their heading: "Today's three", "Today's five"; one is "Today's one thing". */
export const topName = (n: number): string => (n === 1 ? 'Today’s one thing' : `Today’s ${topWord(n)}`)
/** The same inside a sentence: "One of today’s five". */
export const topSaid = (n: number): string => `t${topName(n).slice(1)}`
/**
 * Today's three, kept for the day: the first three in Today's order the first time the day is looked at, and the same
 * three after. One ticked off stays one of them (its number with it); nothing moves up to take its place, so the three
 * can be finished (the user, 24 Nov: "they are just replaced by new top three, which makes the list endless"). One moved
 * off today (to tomorrow, on hold) or dragged out leaves its slot empty; dragging a task onto a slot fills it, or swaps
 * it in for the one there (`saveThree`). From the open tasks for today in order (`open`) and every task (to know which
 * were ticked today).
 */
export function keptThree(open: string[], tasks: Task[], n = 3): string[] {
  let saved: string[] = []
  let chosen = false
  // How many there were when the day's were last picked: more asked for since (Settings), the new slots are filled once.
  let pickedFor = 3
  try {
    const kept = localStorage.getItem(threeKey())
    chosen = kept !== null
    saved = JSON.parse(kept ?? '[]')
    pickedFor = Number(localStorage.getItem(`${threeKey()}:n`) ?? 3) || 3
  } catch {
    // Unreadable: picked afresh.
  }
  const byId = new Map(tasks.map((task) => [task.id, task]))
  const kept = saved.filter((id) => {
    const task = byId.get(id)
    if (!task) return false
    if (task.status === 'done') return !!task.completedAt && dayKey(task.completedAt) === dayKey()
    return open.includes(id)
  })
  // Picked for you once a day; after that the three are slots you fill: one taken out leaves its slot empty until a
  // task is put in it (the user, 26 Nov: "a designated area that only supports 3"), never filled behind your back.
  const grown = chosen && n > pickedFor
  if (!chosen || grown) for (const id of open) if (kept.length < n && !kept.includes(id)) kept.push(id)
  if (grown) try { localStorage.setItem(threeKey(), JSON.stringify(kept)); localStorage.setItem(`${threeKey()}:n`, String(n)) } catch { /* kept for this look only */ }
  // Written once, when the day's three are first picked: written on every look, two windows that see the list a little
  // differently (Tasks' search, quick capture's Today) wrote over each other back and forth until one stopped with
  // "Maximum update depth exceeded" (the user, 24 Nov). Later looks only read it.
  if (!saved.length && kept.length) try { localStorage.setItem(threeKey(), JSON.stringify(kept)); localStorage.setItem(`${threeKey()}:n`, String(n)) } catch { /* kept for this look only */ }
  // Fewer asked for since: the first ones stay, the rest go back to the list.
  return kept.slice(0, n)
}
/** The day's three chosen by hand: dragged onto them, or reordered among them. Other windows hear it (`storage`). */
export const saveThree = (ids: string[]): void => {
  try { localStorage.setItem(threeKey(), JSON.stringify(ids)) } catch { /* kept for this look only */ }
  // This window's other lists of Today (the Journal day beside Tasks) hear it as other windows do.
  window.dispatchEvent(new CustomEvent(TODAY_HEARD))
}
/** Said in this window when Today's three or its sort change; other windows hear the same as a `storage` event. */
export const TODAY_HEARD = 'haligtree:today-order'
/** Whether a stored key is one Today's order is read from: its sort, or the day's three. */
export const holdsTodayOrder = (key: string | null): boolean => key === TODAY_VIEW || !!key?.startsWith('three:')

/**
 * The day's three, from today's tasks (`base`, late ones too) in Today's order: picked from the late ones, then today's,
 * never the frog, one waiting on someone, one held, or a subtask of a task still open (it stands under its task).
 */
export function threeOf(base: Task[], every: Task[], frog: string | null, n = 3): string[] {
  const open = new Set(every.filter((one) => one.status === 'open').map((one) => one.id))
  const late = base.filter((task) => dayOn(task) < startOfDay())
  const today = base.filter((task) => dayOn(task) >= startOfDay() || running(task))
  return keptThree([...late, ...today].filter((task) => task.status === 'open' && task.id !== frog && !task.waitingOn && !task.heldAt && !(task.stepOf && open.has(task.stepOf))).map((task) => task.id), every, n)
}

/** Pull, the gentlest way to be told: a task whose time has come rises to the top of Today instead of making a noise. */
export const pulled = (task: Task, notify: string | null | undefined): boolean =>
  (task.notify ?? notify) === 'pull' &&
  ((!!task.dueAt && !task.allDay && Date.parse(task.dueAt) <= Date.now()) || (!!task.deadline && !!task.deadlineTimed && Date.parse(task.deadline) <= Date.now()))

/** Today's parts, in the order Tasks › Today draws them: the frog, the day's three, what is late, then today's. */
export type TodayParts = { frog: Task[]; three: Task[]; late: Task[]; today: Task[]; /** Waiting on another task: at the foot. */ blocked: Task[] }

/**
 * Today cut into its parts, the one cut Tasks › Today, the Journal day's "Today's tasks", the Today sticky and quick
 * capture's Today all list by (the owner, 3 Dec, the sticky beside Tasks › Today: "why does the 2 list disagree").
 * `base`: today's tasks (late ones too), already in the page's sort; `three`: the day's three (`threeOf`), drawn even
 * when ticked today; `every`: every task read, to find them.
 */
export function todayParts(base: Task[], every: Task[], { frog, three, notify }: { frog: string | null; three: string[]; notify?: string | null }): TodayParts {
  const apart = new Set([...(frog ? [frog] : []), ...three])
  const rest = base.filter((task) => !apart.has(task.id))
  const today = rest.filter((task) => dayOn(task) >= startOfDay() || running(task))
  const parts: TodayParts = {
    frog: base.filter((task) => task.id === frog),
    three: three.map((id) => every.find((task) => task.id === id && (task.status === 'open' || (!!task.completedAt && dayKey(task.completedAt) === dayKey())))).filter((task): task is Task => !!task),
    late: rest.filter((task) => dayOn(task) < startOfDay() && !running(task)),
    // A task whose time has come (Pull) first, then the rest.
    today: [...today.filter((task) => pulled(task, notify)), ...today.filter((task) => !pulled(task, notify))],
    blocked: []
  }
  // Waiting on another task: out of its part, at the foot, so blocking one never makes it seem gone.
  for (const key of ['frog', 'three', 'late', 'today'] as const) {
    parts.blocked.push(...parts[key].filter(waitsOnTask))
    parts[key] = parts[key].filter((task) => !waitsOnTask(task))
  }
  return parts
}

/** Today's page's own sort, as its Sort and View keeps it: every other place Today is listed follows it. */
export const TODAY_VIEW = 'view:tasks:today'
export const todaySort = (): string => {
  try {
    return (JSON.parse(localStorage.getItem(TODAY_VIEW) ?? '{}') as { sort?: string }).sort ?? 'manual'
  } catch {
    return 'manual'
  }
}

/**
 * Which tasks' subtasks are folded open (true) or shut (false) by hand: one answer for every list, page and window, kept
 * across restarts. Quick capture's Tasks and the Today sticky each held a copy of their own, so a task opened on Tasks
 * stood folded beside it.
 */
const KID_FOLDS = 'task-kid-folds'
type KidFolds = ReadonlyMap<string, boolean>
let kidFolds: KidFolds | null = null
const kidFoldEars = new Set<() => void>()
const kidFoldsNow = (): KidFolds => {
  if (kidFolds) return kidFolds
  try { kidFolds = new Map(Object.entries(JSON.parse(localStorage.getItem(KID_FOLDS) ?? '{}') as Record<string, boolean>)) } catch { kidFolds = new Map() }
  return kidFolds
}
// Another window folded one: read again.
const kidFoldsHeard = (event: StorageEvent): void => {
  if (event.key !== KID_FOLDS) return
  kidFolds = null
  kidFoldEars.forEach((tell) => tell())
}
const hearKidFolds = (tell: () => void): (() => void) => {
  // The first to listen reads afresh: another window may have folded one while no list here was up.
  if (!kidFoldEars.size) (kidFolds = null, window.addEventListener('storage', kidFoldsHeard))
  kidFoldEars.add(tell)
  return () => {
    kidFoldEars.delete(tell)
    if (!kidFoldEars.size) window.removeEventListener('storage', kidFoldsHeard)
  }
}
const turnKidFolds = (change: (was: KidFolds) => KidFolds): void => {
  kidFolds = change(kidFoldsNow())
  try { localStorage.setItem(KID_FOLDS, JSON.stringify(Object.fromEntries(kidFolds))) } catch { /* kept for this look only */ }
  kidFoldEars.forEach((tell) => tell())
}
export const useKidFolds = (): [KidFolds, typeof turnKidFolds] => [useSyncExternalStore(hearKidFolds, kidFoldsNow), turnKidFolds]
/** Left alone, a task's subtasks start folded under its count on every list (the owner, 21 Dec: "on every page that supports it, it should not start expanded"); opened by hand, they stay open. */
export const kidsOpen = (task: Pick<Task, 'id'>): boolean => kidFoldsNow().get(task.id) ?? false

/**
 * Today's tasks in Tasks › Today's order, for every other place that lists them: the frog, the day's three, then what
 * is late and today's in the page's own sort, then those waiting on another task; each subtask right under its task
 * (`nested`), none under a task done or dropped. On it: today's open tasks not waiting on someone, and `kept` (those
 * ticked here today, which keep their place struck).
 */
export function todayInOrder(every: Task[], { frog, notify, kept = [], sort = todaySort(), open = kidsOpen, top = 3 }: { frog: string | null; notify?: string | null; /** How many the day's top tasks are (`topCount`). */ top?: number; kept?: Task[]; sort?: string
  /** Whether a task's subtasks show under it: as folded by hand, else folded (`kidsOpen`). */ open?: (task: Task) => boolean }): { tasks: Task[]; three: string[]; nested: Map<string, 'mid' | 'last'>; parents: Set<string>; guests: Set<string> } {
  const stands = standsIn(every)
  const keep = new Set(kept.map((task) => task.id))
  const all = [...every.filter((task) => !keep.has(task.id)), ...kept]
  const base = all.filter((task) => keep.has(task.id) || (task.status === 'open' && stands(task) && !task.waitingOn && onTab('today', task) && dayOn(task) < startOfDay(1)))
    .sort(TASK_ORDERS[sort] ?? yourOrder)
  const three = threeOf(base, every, frog, top)
  const parts = todayParts(base, all, { frog, three, notify })
  // Under a task opened, every subtask its count counts, done ones struck (nestSubtasks); `guests` are not today's own.
  const laid = nestSubtasks([parts.frog, parts.three, parts.late, parts.today, parts.blocked], all, open)
  return { tasks: laid.parts.flat(), three, nested: laid.nested, parents: laid.parents, guests: laid.guests }
}
