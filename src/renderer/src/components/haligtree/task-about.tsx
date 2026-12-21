import type { Task } from '@/lib/haligtree'
import { hoursSaid } from '@/lib/day-plan'
import { BUCKETS, READY_LEADS, readySaid, spanOf } from '@/lib/tasks'
import { PRIORITY_NAMES } from '../../../../main/task-words'
import { plural } from '../../../../main/dates'
import { dayChips, forMany, type Where } from './late-tasks'
import { goalMenuItem } from './task-goal'
import { PriorityRing } from './task-input'
import type { RowItem } from './row-menu'

/**
 * What a task's menu says about it (how long it takes, how often it repeats, getting ready, its goal), written once: for
 * one task, for several picked, and for the tasks among a mixed pick. Several had a list of their own that left these
 * out, so seven subtasks could be given a day together and never a length (the owner, 20 Dec: "id like a short cut to
 * bulk"). Each line acts on every task it is given, with one notice and one ⌘Z (late-tasks.tsx `forMany`).
 */

/** The tasks a menu speaks for. Among mixed things only their ids are known: then no line says what they hold now. */
export type About = Pick<Task, 'id'> & Partial<Pick<Task, 'estimate' | 'recurrence' | 'goal' | 'dueAt' | 'spanEnd' | 'getReady' | 'deadline'>>

/** What they all hold alike; undefined when they differ, or it is not known. */
const alike = <T,>(all: About[], read: (one: About) => T | undefined): T | undefined => {
  const first = read(all[0])
  return all.every((one) => read(one) === first) ? first : undefined
}

/** The repeats a task can be given from its menu or its repeat mark, in the words Haligtree reads when typed. */
const REPEATS = ['every day', 'every weekday', 'every week', 'every month', 'every year']
/** "every week" said as a choice: "Every week". */
export const sayRepeat = (rule: string): string => rule.replace(/^every!?\s*/i, 'Every ')
/** The repeat choices, with the task's own first when it is one of its own making ("every 3 days"). */
export const repeatChoices = (all: About[], after: () => void = () => undefined): { label: string; on?: boolean; run: () => void }[] => {
  const now = alike(all, (one) => one.recurrence ?? null)
  const give = (rule: string | null) => (): void => void forMany.repeat(all.map((one) => one.id), rule).then(after)
  return [
    ...(now && !REPEATS.includes(now) ? [{ label: sayRepeat(now), on: true, run: give(now) }] : []),
    ...REPEATS.map((rule) => ({ label: sayRepeat(rule), on: now === rule, run: give(rule) })),
    ...(all.some((one) => one.recurrence !== null) ? [{ label: 'Stop repeating', run: give(null) }] : [])
  ]
}

/** The lengths a task can be given from its menu, as the day page offers them. */
const MENU_LENGTHS = [15, 30, 45, 60, 90, 120]
/** Work spread over days, from the same menu: from each task's day (today when it has none) for this many. A week is said as one. */
const MENU_DAYS = [2, 3, 7]
const daysSaid = (days: number): string => (days === 7 ? 'A week' : `${days} days`)

/**
 * "How long it takes": a span over days says its days ("11 days", as the Today strip's "Day 1 of 11" counts them), with
 * its time a day after it when it has one; else the time it takes in one go. The two never read as one claim (the owner,
 * 5 Dec: "asking 'how long' when it maybe a multi day task").
 */
const lengthMenu = (all: About[], after: () => void): RowItem => {
  const ids = all.map((one) => one.id)
  const spans = all.map((one) => (one.dueAt === undefined ? undefined : spanOf({ dueAt: one.dueAt, spanEnd: one.spanEnd ?? null })?.days ?? null))
  const days = spans.every((one) => one === spans[0]) ? spans[0] : undefined
  const minutes = alike(all, (one) => one.estimate)
  const name = all.length === 1 ? 'How long it takes' : 'How long each takes'
  const long = (length: number | null) => (): void => void forMany.length(ids, length).then(after)
  const over = (count: number | null) => (): void => void forMany.days(ids, count).then(after)
  // Its days are said once, on the Date line ("Date: 6 to 7 Dec"): here only the time it takes on each of them.
  return { label: minutes ? `${name}: ~${hoursSaid(minutes)}${days ? ' a day' : ''}` : name, items: [
    { heading: days ? 'Each day' : 'In one go' },
    ...MENU_LENGTHS.map((length) => ({ label: hoursSaid(length), run: long(length) })),
    ...(all.some((one) => one.estimate !== null) ? [{ label: 'No length', run: long(null) }] : []),
    { heading: 'Spread over days' },
    ...MENU_DAYS.filter((count) => count !== days).map((count) => ({ label: daysSaid(count), run: over(count) })),
    ...(spans.some((one) => one !== null) ? [{ label: 'One day only', run: over(null) }] : [])
  ] }
}

/** Getting ready before a due-by day: offered when every one of them has such a day. */
const readyMenu = (all: About[], after: () => void): RowItem => {
  if (!all.every((one) => !!one.deadline)) return false
  const now = alike(all, (one) => one.getReady ?? null)
  const give = (days: number | null) => (): void => void forMany.ready(all.map((one) => one.id), days).then(after)
  return { label: now ? `Get ready ${readySaid(now)}` : 'Get ready…', items: [
    ...READY_LEADS.map((days) => ({ label: readySaid(days), run: give(days) })),
    ...(all.some((one) => one.getReady) ? ['separator' as const, { label: 'No get-ready day', run: give(null) }] : [])
  ] }
}

/** The lines themselves, for open tasks: what goes with the date, then the goal, which sits with where a task belongs. */
export const aboutLines = (all: About[], after: () => void = () => undefined): { when: RowItem[]; goal: RowItem } => {
  const repeats = alike(all, (one) => one.recurrence)
  return {
    when: [
      readyMenu(all, after),
      { label: repeats ? `Repeats: ${sayRepeat(repeats).toLowerCase()}` : 'Repeat', items: repeatChoices(all, after) },
      lengthMenu(all, after)
    ],
    goal: goalMenuItem(alike(all, (one) => one.goal), (goal) => void forMany.goal(all.map((one) => one.id), goal).then(after))
  }
}

/**
 * The tasks among notes picked together (the Inbox, a mixed pick): their day, length, priority, goal and tags, each line
 * saying it is for the tasks only when `mixed`. `after` lets the picked ones go. Tasks picked on their own in a task
 * list get a task's own menu instead (task-pick.tsx).
 */
export function manyTaskItems(ids: string[], { mixed = false, after = () => undefined }: { mixed?: boolean; after?: () => void } = {}): RowItem[] {
  if (!ids.length) return []
  const n = plural(ids.length, 'task')
  const go = (run: () => unknown) => (): void => void Promise.resolve(run()).then(after)
  const to = (where: Where): (() => void) => go(() => forMany.to(ids, where))
  const about = aboutLines(ids.map((id) => ({ id })), after)
  // Two islands, each named for what is in it; with notes among them, the names say the lines are for the tasks only.
  return [
    { island: mixed ? `When, for ${n}` : 'When', rows: [
      dayChips(to, () => (after(), forMany.pick(ids))),
      { label: mixed ? `Clear the date of ${n}` : 'Clear the date', run: go(() => forMany.clearDate(ids)) },
      { label: mixed ? `Move ${n} to Later` : 'Later', items: (Object.keys(BUCKETS) as (keyof typeof BUCKETS)[]).map((which) => ({ label: BUCKETS[which], run: go(() => forMany.later(ids, which)) })) },
      ...about.when
    ] },
    { island: mixed ? `Priority, goal and tags for ${n}` : 'Priority, goal and tags', rows: [
      { name: 'Its priority', swatches: [1, 2, 3, 4, 0].map((level) => ({ label: PRIORITY_NAMES[level], word: level ? PRIORITY_NAMES[level] : 'None', color: '', icon: <PriorityRing level={level} className="size-4" />, on: false, closes: true, run: go(() => forMany.priority(ids, level)) })) },
      about.goal,
      { label: mixed ? `Add a tag to ${n}…` : 'Add a tag…', run: go(() => forMany.tag(ids)) }
    ] }
  ]
}
