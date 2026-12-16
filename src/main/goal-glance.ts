import dayjs from 'dayjs'
import { daysBetween, daysLeft, leftSaid, wayThrough } from './goal-days.ts'
import { num } from './dates.ts'

/**
 * A goal at a glance: what its disc at the screen's edge reads, and what its pill says beside the name (desk-pill.tsx).
 * One object in three sizes (disc, pill, card) reads one number, so all three are worked out here, once, from the
 * goal's own days (goal-days.ts) and never from each other. Pure, so each state is tested on its own
 * (test/goal-glance.test.ts).
 */
export type Glance = {
  /** In the middle of the ring: the days left ("12", "215", "1,204"), exactly as its card's large number says them; "Today"; the days past; or nothing for a goal with no day. */
  number: string
  /** Under the number, small, only where the number is not days left: "past". */
  unit: '' | 'past'
  /** The same in words, for the pill: "12 days left", "Today", "3 days past", "No day set". */
  said: string
  /** How much of its time is gone, 0 to 1: the ring. A goal with no day has no ring to fill. */
  gone: number
  /** Its last week, its day, or past it: drawn warm. */
  pressing: boolean
  /** Open, its day still to come, and no log for a week or more (a week from the day it was set, with none yet): one still dot on the rim. */
  needsYou: boolean
}

/** A goal as far as its glance needs it. */
type GlanceGoal = { goalAt: string | null; goalFrom?: string | null; createdAt: string; lastLog?: string | null }

/** The days without a log its page already counts as too long (settings' goalNudges: "no log for a week"). */
export const QUIET_DAYS = 7

/** The calendar day a moment fell on, by the local clock, as goal-days.ts counts them. */
const day = (at: string): string => dayjs(at).format('YYYY-MM-DD')

export function glanceOf(goal: GlanceGoal, today: string, at = new Date()): Glance {
  if (!goal.goalAt) return { number: '', unit: '', said: 'No day set', gone: 0, pressing: false, needsYou: false }
  const left = daysLeft(goal.goalAt, today)
  const from = goal.goalFrom ?? day(goal.createdAt)
  const gone = left <= 0 ? 1 : wayThrough(from, goal.goalAt, at)
  const quiet = daysBetween(day(goal.lastLog ?? goal.createdAt), today)
  const needsYou = left >= 0 && quiet >= QUIET_DAYS
  const pressing = left <= 7
  if (left < 0) return { number: num(-left), unit: 'past', said: leftSaid(left), gone, pressing, needsYou }
  if (left === 0) return { number: 'Today', unit: '', said: leftSaid(0), gone, pressing, needsYou }
  // Days, however far off, written as the card's large number writes them (goals-view.tsx NeedBody): the disc, the
  // pill and the card are one object and say one number. Weeks on the disc beside days on the card would be two.
  return { number: num(left), unit: '', said: leftSaid(left), gone, pressing, needsYou }
}

/**
 * The goals past the stack's three discs, as their one disc says them: "+2". Nothing when there are none.
 */
export const moreSaid = (count: number): string => (count > 0 ? `+${num(count)}` : '')

/**
 * A name set in a pill: whole on one line where it fits, else on two, and past two lines cut after a whole word with
 * an ellipsis, never mid-word. `fits(text)` says whether a line of words fits the pill's width (the page measures;
 * the tests count letters). A single word longer than a line is the one thing broken inside itself.
 */
export function nameLines(name: string, fits: (text: string) => boolean): string[] {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (!words.length) return ['']
  const lines: string[] = []
  let line = ''
  let at = 0
  for (; at < words.length; at++) {
    const next = line ? `${line} ${words[at]}` : words[at]
    if (fits(next) || !line) {
      line = next
      continue
    }
    lines.push(line)
    line = words[at]
    if (lines.length === 2) break
  }
  if (lines.length < 2) return [...lines, line]
  // A third line was wanted: the second ends after a whole word, with the ellipsis, as long as that still fits.
  const second = lines[1].split(' ')
  while (second.length > 1 && !fits(`${second.join(' ')}…`)) second.pop()
  return [lines[0], `${second.join(' ')}…`]
}

/** One place the pointer was, on the screen, and when (ms). */
export type Trail = { x: number; y: number; t: number }
/** Slower than this (points a second) over its last tenth of a second, a pointer has slowed. */
export const SLOW = 480
/** How far back the pointer's speed is read, ms. */
export const SPEED_OVER = 100
/** Less than this far (points) in that time is a pointer lying still, whatever events say. */
export const MOVED = 2

/**
 * Whether a pointer in the stack's room brings the pills out: it has slowed (under SLOW over the last tenth of a
 * second) and is either on a disc or moving toward the discs' column (`toward`: 1 when they lie to its right, -1 to
 * its left, 0 when it is level with them and so already on the column). A pointer flung to the screen's edge for a
 * scroll bar arrives fast, so it brings nothing out; lying still it has not moved, so nothing comes out by
 * itself under a pointer that has just closed a card; and a move along the edge (up or down a scroll bar) is not a
 * move toward the discs.
 */
export function comesOut(trail: Trail[], onDisc: boolean, toward: -1 | 0 | 1): boolean {
  const last = trail.at(-1)
  if (!last) return false
  const first = trail.find((one) => last.t - one.t <= SPEED_OVER)
  // One place alone says nothing of speed: a pointer just arrived is not yet known to have slowed.
  if (!first || first === last || last.t <= first.t) return false
  const moved = Math.hypot(last.x - first.x, last.y - first.y)
  // It has to have really moved: a card folding away under a pointer that lies still makes the page send that same
  // place again, which is no hand coming near (25 Nov: a card opened by itself under the pointer that closed it).
  if (moved < MOVED) return false
  const speed = (moved / (last.t - first.t)) * 1000
  if (speed >= SLOW) return false
  if (onDisc) return true
  const dx = last.x - first.x
  return toward !== 0 && Math.sign(dx) === toward && Math.abs(dx) >= 1
}
