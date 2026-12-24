import type { DailyGem } from './daily-gem.ts'
import dayjs from 'dayjs'
import { daysBetween, daysLeft, leftSaid, wayThrough } from './goal-days.ts'
import { num } from './dates.ts'

/**
 * A goal at a glance: what its ring in the notch reads, and what is said beside its name (notch.tsx).
 * The ring, the name's pill and the card read one number, so all three are worked out here, once, from the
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
  // Days, however far off, written as the card's large number writes them (goals-view.tsx NeedBody): the ring
  // and the card say one number. Weeks on the ring beside days on the card would be two.
  return { number: num(left), unit: '', said: leftSaid(left), gone, pressing, needsYou }
}

/**
 * The goals past the notch's three rings, as their one ring says them: "+2". Nothing when there are none.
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

/**
 * What a card's ring in the notch and the name beside it read, said by the card itself as its words change
 * (goal-beacon.tsx, today-sticky.tsx, sticky-note.tsx), so the ring and the card never disagree. The mark: a ring of
 * how much is gone (a goal's time, Today's ticks) in its colour with the number in its middle, or a note's paper as a dot.
 */
export type RingWords = {
  /** Its name. */
  words: string
  /** In the ring's middle: a goal's days left, Today's open tasks. */
  number?: string
  /** Under the number, small, where it is not days left: "past". */
  unit?: string
  /** Beside the name, in the quieter ink: "12 days left", "6 open · 1 done". */
  said?: string
  ring?: { gone: number; ink: string }
  /** A note's paper, where there is no ring. */
  dot?: string
  /** Its last week or past its day: the ring in this colour. */
  warm?: string
  /** One still dot on the rim: no log for a week. */
  needs?: boolean
  /** What keeps the day it was last seen (a goal's id), so its number rolls once a day; none, it never rolls. */
  seenAs?: string
}
/** One ring in the notch: its card's key and words; `more`: how many cards the last one stands for, past the notch's six. */
export type NotchRing = { key: string; words: RingWords; more?: number; /** Today's gem, waiting: its tiny stamp in place of a ring. `coming`: still on its way here, its room made. */ gem?: DailyGem; coming?: boolean }
/** What main tells the notch's page: its edge, its rings in order, the goal open in it, the screen's ends, whether an app fills the screen, and the session timer: on it, or carried over it now and room made for it. */
export type NotchState = { side: 'left' | 'right'; rings: NotchRing[]; open: string | null; room: [number, number]; fills: boolean; timer: 'here' | 'near' | null }
