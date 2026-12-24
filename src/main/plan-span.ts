import dayjs from 'dayjs'
import { lastDay, plusDays, ruleOn, mondayOf, sessionsOn, type Did, type GoalPlan, type PlanGoal, type Session } from './plan-days.ts'

/**
 * What may be moved by hand on Goals' Week and Year, and which words fit beside each other there. Pure, on calendar days,
 * as plan-days.ts is, so the tests run it as it is (test/plan-span.test.ts).
 */

/** Whole days from one day to another. */
export const daysTo = (from: string, to: string): number => dayjs(to).hour(12).diff(dayjs(from).hour(12), 'day')
const later = (a: string, b: string): string => (a > b ? a : b)
const sooner = (a: string, b: string): string => (a < b ? a : b)

/** The day a goal begins: the one it was given, else the one it was made on. */
export const beginsOn = (goal: PlanGoal): string => goal.goalFrom ?? dayjs(goal.createdAt).format('YYYY-MM-DD')
/** The day a goal's line ends: the day it was reached, else its last day; null while nobody has said when. */
export const endsOn = (goal: PlanGoal, plan: GoalPlan): string | null => (goal.closedAt ? dayjs(goal.closedAt).format('YYYY-MM-DD') : lastDay(goal, plan))

/** Why a session cannot be done on another day of its week, or null when it can. */
export function moveStops(goal: PlanGoal, plan: GoalPlan, one: Session, to: string, did: Map<string, Did>, today: string): 'there' | 'ahead' | 'outside' | null {
  const { practice } = one
  if (sessionsOn(goal, plan, to, did, today).some((other) => other.practice.id === practice.id)) return 'there'
  if (one.did && to > today) return 'ahead'
  // Its week as it would be: a day before its goal began, or after it is over, asks for nothing.
  const day = dayjs(to).hour(12).day()
  const moved = { ...plan, practices: [{ ...practice, odd: { ...practice.odd, [mondayOf(to)]: { days: [day], min: ruleOn(practice, to).min } } }] }
  return sessionsOn(goal, moved, to, new Map(), today).length ? null : 'outside'
}

type Move = { points: { id: string; day: string }[]; from?: string; to?: string }

/**
 * A checkpoint carried to another day: it stays after the dated one before it and before the dated one after it, never
 * on a day gone by. The goal's own day goes with its last checkpoint when they were the same day. `edge`: the last day
 * on show.
 */
export function moveMark(goal: PlanGoal, plan: GoalPlan, id: string, to: string, today: string, edge: string): Move | null {
  const at = plan.checkpoints.findIndex((one) => one.id === id)
  const one = plan.checkpoints[at]
  if (!one?.day || one.reached) return null
  const dayOf = (point: GoalPlan['checkpoints'][number]): string | null => point.reached ?? point.day
  const before = plan.checkpoints.slice(0, at).flatMap((point) => dayOf(point) ?? []).at(-1) ?? beginsOn(goal)
  const after = plan.checkpoints.slice(at + 1).flatMap((point) => dayOf(point) ?? [])[0]
  const ends = !after && goal.goalAt === one.day
  const last = after ? plusDays(after, -1) : ends || !goal.goalAt ? later(edge, one.day) : later(goal.goalAt, one.day)
  // The floor wins where the two leave no room: a late one between close neighbours comes to today at the soonest.
  const day = later(later(today, plusDays(before, 1)), sooner(last, to))
  return { points: [{ id, day }], ...(ends ? { to: day } : {}) }
}

/**
 * A goal's whole line carried `by` days: every dated checkpoint not reached yet and the goal's own day, and its first day
 * too while it has only just begun or not yet. Nothing goes to a day gone by, nor past the last day on show.
 */
export function moveLine(goal: PlanGoal, plan: GoalPlan, by: number, today: string, edge: string): Move | null {
  const open = plan.checkpoints.flatMap((one) => (!one.reached && one.day ? [{ id: one.id, day: one.day }] : []))
  const days = [...open.map((one) => one.day), ...(goal.goalAt ? [goal.goalAt] : [])].sort()
  if (goal.closedAt || !days.length) return null
  const n = Math.max(Math.min(0, daysTo(days[0], today)), Math.min(Math.max(0, daysTo(days.at(-1)!, edge)), by))
  const begun = beginsOn(goal)
  return {
    points: open.map((one) => ({ id: one.id, day: plusDays(one.day, n) })),
    ...(goal.goalAt ? { to: plusDays(goal.goalAt, n) } : {}),
    ...(begun >= plusDays(today, -8) ? { from: plusDays(begun, n) } : {})
  }
}

/**
 * Which names under a line are said, and how far each is pushed to stay inside it: the first of `first` always, then each
 * that leaves 8 px to those already said. `at` and `wide` in px, along a line `room` px long.
 */
export function namesFit(names: { at: number; wide: number }[], room: number, first: number[]): { shift: number; said: boolean }[] {
  const boxes = names.map(({ at, wide }) => { const left = Math.max(-4, Math.min(room + 4 - wide, at - wide / 2)); return { left, right: left + wide, shift: left - at } })
  const said: number[] = []
  for (const i of new Set([...first.filter((n) => n >= 0 && n < names.length), ...names.keys()]))
    if (said.every((n) => boxes[n].right + 8 < boxes[i].left || boxes[n].left - 8 > boxes[i].right)) said.push(i)
  return boxes.map(({ shift }, i) => ({ shift, said: said.includes(i) }))
}
