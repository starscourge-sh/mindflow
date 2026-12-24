import dayjs from 'dayjs'
import { dayKey } from './dates.ts'

/**
 * A goal's plan, worked out day by day, the same in the main process and in the windows: its checkpoints, the steps under
 * them, and its practices (what is done for it every week). “The goal says why, the practice says when, the task says
 * what.” Pure, on calendar days ("2027-07-09"), so the tests run it as it is (test/plan-days.test.ts).
 */

/** A result on the way to a goal. Its day is optional; reached, it keeps the day it was. */
export type Checkpoint = { id: string; name: string; day: string | null; reached: string | null; /** The newest log about it that says or shows something. */ log?: GoalLog }
/**
 * A step under a checkpoint, or a task of the goal's own (`checkpoint` null): a task's row either way. With no day it is a
 * plain tick, listed only here (light-subtask.ts); with one it is a task in Today as well.
 */
export type PlanStep = {
  id: string
  checkpoint: string | null
  title: string
  private: boolean
  day: string | null
  /** The day it was ticked. */
  done: string | null
  /** The practice it is done in (that practice's task), '' for none on purpose, null when nobody said. */
  session: string | null
  /** A repeating task that is no practice: it is never over. */
  repeats: boolean
}
/** Which days, 0 for Sunday, and how long each time. */
export type Rule = { days: number[]; min: number }
/** What is done for a goal every week: a repeating task with “Practise it” on. `id` is that task's. */
export type Practice = Rule & {
  id: string
  practice: string
  name: string
  /** "HH:MM": asked for then, and on the Calendar. Null: any time, it waits in Today. */
  at: string | null
  /** One week that is different, by its Monday. */
  odd: Record<string, Rule>
  /** What it was before it was changed, each until its last day, so a week gone by is not judged by today's rule. */
  was: (Rule & { to: string })[]
  /** Kept going after its goal is reached. */
  goes: boolean
  /** The day it was made: nothing was missed before it. */
  since: string
  /** Its last day, when it is not asked for any more, and why: stopped here, its own last day gone, or its task in Maybe. */
  until: string | null
  over: 'stopped' | 'finished' | 'maybe' | null
}
/** One of a goal's own logs, as a list shows it: its words, and its first picture. */
export type GoalLog = { id: string; at: string; words: string; picture: string | null }
/** `last`: the newest log. */
export type GoalPlan = { checkpoints: Checkpoint[]; steps: PlanStep[]; practices: Practice[]; last?: GoalLog }
/** What was done of a practice on a day: ticked, and the minutes its timer counted (0 when it never ran). */
export type Did = { id: string; day: string; ticked: boolean; min: number }

/** What of a goal decides which days are its own. */
export type PlanGoal = { id: string; goalAt: string | null; goalFrom: string | null; createdAt: string; closedAt: string | null; closedHow: string | null }

// Days counted straight off the calendar, no clock in it: a year of forty goals asks for the day of the week 60,000 times.
const at = (day: string): number => Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)))
/** Which day of the week, 0 for Sunday. */
const weekday = (day: string): number => new Date(at(day)).getUTCDay()

export const plusDays = (day: string, n: number): string => new Date(at(day) + n * 86_400_000).toISOString().slice(0, 10)
/** The Monday of a day's week. */
export const mondayOf = (day: string): string => plusDays(day, -((weekday(day) + 6) % 7))
/** The seven days of a week, from its Monday. */
export const weekDays = (monday: string): string[] => Array.from({ length: 7 }, (_, n) => plusDays(monday, n))

export const NO_PLAN: GoalPlan = { checkpoints: [], steps: [], practices: [] }

/** The first checkpoint not reached, in the goal's own order, with a day or without. */
export const nextOf = (plan: GoalPlan): Checkpoint | undefined => plan.checkpoints.find((one) => !one.reached)
/** What a goal counts down to: its next checkpoint, where that has a day, else its own day; and the day that stretch began. */
export function aimOf(goal: PlanGoal, plan: GoalPlan): { day: string | null; from: string; point: Checkpoint | null } {
  const next = nextOf(plan)
  const point = next?.day ? next : null
  const began = goal.goalFrom ?? dayKey(goal.createdAt)
  const last = point && plan.checkpoints.flatMap((one) => one.reached ?? []).sort().at(-1)
  return { day: point ? point.day : goal.goalAt, from: last && last > began && last < point!.day! ? last : began, point }
}
export const isLate = (one: Checkpoint, today: string): boolean => !one.reached && !!one.day && one.day < today
/**
 * A goal for some day: no day of its own, and nothing planned for it either. One with a practice or a dated checkpoint is
 * under way, whether or not anybody knows when it will be done.
 */
export const isSomeday = (goal: { goalAt: string | null }, plan: GoalPlan): boolean => !goal.goalAt && !practisedIn(plan).length && !plan.checkpoints.some((one) => !one.reached && one.day)
/** Every checkpoint reached: time to ask whether the goal is too. Never said for it: one checkpoint is not the whole road. */
export const allReached = (plan: GoalPlan): boolean => plan.checkpoints.length > 0 && plan.checkpoints.every((one) => one.reached)

/** A practice as it is on a day: that week's own days if it is different, else the rule of that time. */
export const ruleOn = (practice: Practice, day: string): Rule & { moved: boolean } => {
  const odd = practice.odd[mondayOf(day)]
  if (odd) return { ...odd, moved: true }
  const then = practice.was.filter((one) => one.to >= day).sort((a, b) => a.to.localeCompare(b.to))[0] ?? practice
  return { days: then.days, min: then.min, moved: false }
}

/** The days a practice is asked for in a week, one session of it put on another day. */
export const daysMoved = (practice: Practice, from: string, to: string): number[] => [...ruleOn(practice, from).days.filter((day) => day !== weekday(from)), weekday(to)]

/** The last day a goal's work is asked for: its own day or its last checkpoint's, whichever is later. None for a goal with no day. */
export const lastDay = (goal: PlanGoal, plan: GoalPlan): string | null =>
  goal.goalAt && [goal.goalAt, ...plan.checkpoints.map((one) => one.reached ?? one.day ?? '')].sort().pop()!

const dayOf = (iso: string): string => dayjs(iso).format('YYYY-MM-DD')
/**
 * Whether a practice is asked for on a day: from the day it was made, until its goal's last day (and on through today
 * while the goal is open past it), and never while its goal rests (on ice) or has ended. One kept going goes on.
 */
const runs = (goal: PlanGoal, plan: GoalPlan, practice: Practice, day: string, today: string): boolean => {
  if (day < practice.since || day < (goal.goalFrom ?? dayOf(goal.createdAt)) || (practice.until && day > practice.until)) return false
  if (practice.goes) return true
  if (goal.closedAt) return day <= dayOf(goal.closedAt)
  const last = lastDay(goal, plan)
  return last === null || day <= last || day <= today
}

/** One time of a practice on a day. `extra`: done on a day that was not one of its own. */
export type Session = { goal: string; practice: Practice; day: string; min: number; moved: boolean; extra: boolean; did?: Did }
export const doneKey = (id: string, day: string): string => `${id}/${day}`

/** A goal's sessions on a day: the ones asked for, and the ones done though nobody asked. */
export function sessionsOn(goal: PlanGoal, plan: GoalPlan, day: string, did: Map<string, Did>, today: string): Session[] {
  return plan.practices.flatMap((practice) => {
    const rule = ruleOn(practice, day)
    const done = did.get(doneKey(practice.id, day))
    const asked = rule.days.includes(weekday(day)) && runs(goal, plan, practice, day, today)
    return asked || done ? [{ goal: goal.id, practice, day, min: rule.min, moved: rule.moved, extra: !asked, did: done }] : []
  })
}
/** A session is done when it was ticked, or when its timer ran as long as was asked for. */
export const isDone = (one: Session): boolean => !!one.did && (one.did.ticked || one.did.min >= one.min)
/** What a session came to: what its timer counted when it ran, else the time planned once it is ticked. */
export const spent = (one: Session): number => (one.did ? one.did.min || (one.did.ticked ? one.min : 0) : 0)

/** The practices a goal has now: not one stopped, finished or in Maybe, whose days gone by are still its own. */
export const practisedIn = (plan: GoalPlan): Practice[] => plan.practices.filter((one) => !one.over)
/** Minutes a week its practices ask for, as they are now, or in one week if that is given. */
export const weekMinutes = (plan: GoalPlan, monday?: string): number =>
  practisedIn(plan).reduce((sum, one) => {
    const rule = (monday && one.odd[monday]) || one
    return sum + rule.min * rule.days.length
  }, 0)
/** Minutes a week asks for of a goal, day by day: none of a day before it began or after it is over. */
export const minutesIn = (goal: PlanGoal, plan: GoalPlan, monday: string, today: string): number =>
  weekDays(monday).reduce((sum, day) => sum + plan.practices.reduce((n, one) => {
    const rule = ruleOn(one, day)
    return n + (rule.days.includes(weekday(day)) && runs(goal, plan, one, day, today) ? rule.min : 0)
  }, 0), 0)

/** Whether a step is done in a practice: the one it was given, or the only one its goal has when nobody said. */
export const doneIn = (plan: GoalPlan, step: PlanStep, practice: string): boolean =>
  !!step.checkpoint && !step.day && (step.session === practice || (step.session === null && practisedIn(plan).length === 1 && practisedIn(plan)[0].id === practice))
/** The step a session leads to: the one ticked that day, else its first still open, under a checkpoint not reached yet. */
export function stepFor(plan: GoalPlan, practice: string, day: string, today: string): PlanStep | undefined {
  const mine = plan.checkpoints.flatMap((point) => plan.steps.filter((one) => one.checkpoint === point.id && doneIn(plan, one, practice)).map((step) => ({ step, over: !!point.reached })))
  return mine.filter((one) => one.step.done === day).at(-1)?.step ?? (day >= today ? mine.find((one) => !one.step.done && !one.over)?.step : undefined)
}
/** A goal's steps and tasks that stand on a day: those with that day, and today every one whose day went by undone. */
export const datedOn = (plan: GoalPlan, day: string, today: string): PlanStep[] =>
  plan.steps.filter((one) => one.day && (one.day === day || (day === today && one.day < today && !one.done)))

/**
 * Where a checkpoint goes among a goal's: one with a day before the first unreached one of a later day; one without at
 * the end, until it is moved. The ids in their new order.
 */
export function placed(points: Checkpoint[], one: Checkpoint): string[] {
  const rest = points.filter((other) => other.id !== one.id)
  const before = one.day ? rest.findIndex((other) => !other.reached && other.day && other.day > one.day!) : -1
  const ids = rest.map((other) => other.id)
  ids.splice(before < 0 ? ids.length : before, 0, one.id)
  return ids
}

/** The next day a practice is on, from a day (that day too), its different weeks told. Null when it has none in ten weeks. */
export function nextSession(practice: Rule & { odd: Record<string, Rule> }, from: string): string | null {
  for (let n = 0; n < 70; n++) {
    const day = plusDays(from, n)
    if ((practice.odd[mondayOf(day)] ?? practice).days.includes(weekday(day))) return day
  }
  return null
}
