import { quietly, sayNow, toast } from '@/components/haligtree/ui'
import { chime } from './sound'
import { call, useLive, type Item } from './haligtree'
import { landing, type Landing } from './landing'
import type { PlanActs, Was } from '../../../main/goal-plan'
import { dayKey, dayMonth, dayjs, howLong, noon, plural, weekdayName } from '../../../main/dates'
import { readTask } from '../../../main/task-words'
import { daysMoved, doneKey, mondayOf, plusDays, ruleOn, type Did, type GoalPlan, type Practice } from '../../../main/plan-days'

/**
 * A goal's plan in the windows: read once for every page that shows it, changed through `plan`, each change with its
 * Undo. What the days mean is worked out in main's plan-days.ts, the same rules there and here.
 */
export * from '../../../main/plan-days'

type Plans = Record<string, GoalPlan>
const withIn = (all: Plans, goal: string, how: (one: GoalPlan) => GoalPlan): Plans => (all[goal] ? { ...all, [goal]: how(all[goal]) } : all)
const NONE: Plans = {}
const readPlans = (): Promise<Plans> => call('goals:plan')
/** Every goal's plan, by the goal's id. */
export const usePlans = (): Record<string, GoalPlan> => useLive(readPlans, NONE)

const NO_DIDS: Did[] = []
/** What was done of every practice between two days, by practice and day (`doneKey`). */
export function useDids(from: string, to: string): Map<string, Did> {
  const all = useLive(() => call<Did[]>('goals:did', from, to), NO_DIDS, [from, to], undefined, 'goals:did')
  return new Map(all.map((one) => [doneKey(one.id, one.day), one]))
}

type Args<K extends keyof PlanActs> = PlanActs[K] extends (goal: string, ...rest: infer R) => unknown ? R : never
type Gives<K extends keyof PlanActs> = ReturnType<PlanActs[K]>
const putBack = (was: Was | undefined): void => void (was?.length && call('goal:plan:undo', was))

/**
 * One change to a goal's plan (goal-plan.ts `planActs`), its Undo offered at once and run only when the change is in.
 * `said`: its notice; none, and it is taken back by ⌘Z alone, for a change that shows where it was made.
 * `lands`: how it looks where it is let go, until the book says so (landing.ts).
 */
export function plan<K extends keyof PlanActs>(goal: string, act: K, args: Args<K>, said?: string, lands: Landing[] = []): Promise<Gives<K> | undefined> {
  const saving = landing(lands, () => call<{ made: Gives<K>; was: Was } | null>('goal:plan', goal, act, ...args))
  const undo = (): void => void saving.then((done) => putBack(done?.was))
  if (said) sayNow(saving, said, undo)
  else quietly(undo)
  return saving.then((done) => done?.made)
}
/** One session of a practice put on another day of its week: that week alone is different, and the rest go on as they were. */
export const moveSession = (goal: string, id: string, from: string, to: string, said: string): Promise<unknown> =>
  plan(goal, 'moveSession', [id, from, to], said, [
    [readPlans, (all: Plans) => withIn(all, goal, (one) => ({ ...one, practices: one.practices.map((p) => (p.id === id ? { ...p, odd: { ...p.odd, [mondayOf(from)]: { days: daysMoved(p, from, to), min: ruleOn(p, from).min } } } : p)) }))],
    ['goals:did', (all: Did[]) => all.map((one) => (one.id === id && one.day === from ? { ...one, day: to } : one))]
  ])
/** The name the Goals page's own list of goals goes by, for a move to land in it (landing.ts). */
export const GOALS = 'goals'
/** A checkpoint, or a goal's whole line, moved along the year: its open checkpoints, and the goal's own days with them. */
export const moveDays = (goal: string, { from, to, points }: { from?: string; to?: string; points: { id: string; day: string }[] }, said: string): Promise<unknown> => {
  const day = new Map(points.map((one) => [one.id, one.day]))
  return plan(goal, 'setGoal', [{ from, to, points }], said, [
    [readPlans, (all: Plans) => withIn(all, goal, (one) => ({ ...one, checkpoints: one.checkpoints.map((point) => ({ ...point, day: day.get(point.id) ?? point.day })) }))],
    ...(from || to ? [[GOALS, (all: Item[]) => all.map((one) => (one.id === goal ? { ...one, goalAt: to ?? one.goalAt, goalFrom: from ?? one.goalFrom } : one))] as Landing] : [])
  ])
}
/** A step given its day. */
export const moveStep = (goal: string, id: string, day: string, said: string): Promise<unknown> =>
  plan(goal, 'whenStep', [id, { day }], said, [[readPlans, (all: Plans) => withIn(all, goal, (one) => ({ ...one, steps: one.steps.map((step) => (step.id === id ? { ...step, day } : step)) }))]])
/** The rows a change gave back, for a change made another way (off ice) whose Undo brings the plan back too. */
export const undoPlan = (was: Was): Promise<unknown> => call('goal:plan:undo', was)
/** A someday goal's practices in the week again, as it is given a day. The rows for that change's own Undo. */
export const takeUp = (goal: string): Promise<Was | undefined> => call<{ was: Was } | null>('goal:plan', goal, 'takeUp').then((done) => done?.was)

/** A checkpoint reached, or not after all. Its notice stays as long as its celebration waits (celebrate.ts). */
export function reach(goal: string, point: { id: string; name: string }, on: boolean, last = false): void {
  const saving = call<{ was: Was } | null>('goal:plan', goal, 'reach', point.id, on)
  chime(on ? 'done' : 'undo')
  toast(on ? (last ? 'Every checkpoint is reached' : `“${point.name}” is reached`) : `“${point.name}” is not reached`,
    () => void saving.then((done) => putBack(done?.was)), 'success')
}

/* --- How a plan is said. ------------------------------------------------------------------------------------------- */

/** The week as it is read, Monday first, by the numbers a rule keeps (0 is Sunday). */
export const WEEK = [1, 2, 3, 4, 5, 6, 0]
export const dayLong = weekdayName
/** "Tuesday", of a day. */
export const weekdayOf = (day: string): string => noon(day).format('dddd')
const short = (days: number[]): string => WEEK.filter((n) => days.includes(n)).map((n) => dayLong(n).slice(0, 3)).join(', ')
/** "Every day", "Monday to Friday", "On Wednesdays", "Tue, Thu". */
export const daysSaid = (days: number[]): string => days.length === 7 ? 'Every day' : short(days) === 'Mon, Tue, Wed, Thu, Fri' ? 'Monday to Friday'
  : days.length === 1 ? `On ${dayLong(days[0])}s` : short(days)
/** "45 min", "1 h 30 min". */
export const mins = howLong

/** "13 to 19 July", "30 March to 5 April". */
export const spanSaid = (from: string, to: string): string => {
  const [a, b] = [noon(from), noon(to)]
  return `${a.isSame(b, 'month') ? a.date() : a.format('D MMMM')} to ${b.format('D MMMM')}`
}
export const weekSaid = (monday: string): string => spanSaid(monday, plusDays(monday, 6))
/** A day counted from another: "today", "in 5 days", "in 3 weeks", "in 5 years", "2 days late". */
export function inDays(day: string, from: string): string {
  const n = noon(day).startOf('day').diff(noon(from).startOf('day'), 'day')
  return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n < 0 ? `${plural(-n, 'day')} late` : n < 14 ? `in ${n} days` : n < 70 ? `in ${Math.round(n / 7)} weeks` : n < 1096 ? `in ${Math.round(n / 30.4)} months` : `in ${Math.round(n / 365.25)} years`
}
/** A day by its name while it is near: "Today", "Tomorrow", "Friday", then "Friday 9 July"; one gone by, how late. */
export function dayNear(day: string, today: string): string {
  if (day < today) return inDays(day, today)
  const n = noon(day).startOf('day').diff(noon(today).startOf('day'), 'day')
  return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : noon(day).format(n < 7 ? 'dddd' : 'dddd D MMMM')
}
export const dm = (day: string): string => dayMonth(`${day}T12:00`)
export const dayFull = (day: string): string => noon(day).format(noon(day).year() === dayjs().year() ? 'D MMMM' : 'D MMMM YYYY')

/** What one different week asks for, beside the usual: "Easy run on Mon, Wed; no Long run". */
export function oddSaid(plan: GoalPlan, monday: string): string {
  return plan.practices.flatMap((one) => {
    const odd = one.odd[monday]
    if (!odd || one.over) return []
    const usual = ruleOn({ ...one, odd: {} } as Practice, monday)
    if (!odd.days.length) return [`no ${one.name}`]
    const on = odd.days.join() === usual.days.join() ? '' : ` on ${odd.days.length === 1 ? dayLong(odd.days[0]) : short(odd.days)}`
    return [`${one.name}${on}${odd.min === usual.min ? '' : `${on ? ', ' : ' for '}${howLong(odd.min)}`}`]
  }).join('; ')
}
/** The different weeks still ahead, this one too. */
export const oddWeeks = (plan: GoalPlan, today: string): string[] =>
  [...new Set(plan.practices.filter((one) => !one.over).flatMap((one) => Object.keys(one.odd)))].filter((week) => week >= mondayOf(today) && oddSaid(plan, week)).sort()

/**
 * A name typed with its day at the end ("hey jude 21 aug", "book the hall by friday"), read as a task's words are. A
 * checkpoint and a step are never done again and again: “every week” in one stays its words (`plain`).
 */
export function named(text: string): { name: string; day: string | null; plain: { from: number; to: number }[] } {
  const plain = readTask(text).spans.filter((one) => one.kind === 'repeat').map(({ from, to }) => ({ from, to }))
  const read = readTask(text, new Date(), plain)
  return { name: read.title.trim() || text.trim(), day: read.due ?? read.deadline ? dayKey((read.due ?? read.deadline)!) : null, plain }
}
