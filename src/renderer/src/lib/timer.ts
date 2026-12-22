import { howLong } from '../../../main/dates.ts'
import { lengthAsked, lengthFirst, minutesRead } from '../../../main/length-words.ts'
/**
 * A timer said in plain words in the box: "5m tea", "timer 25m", "start 25m email", "25 min
 * pasta", "set a timer for 1h 30m", "timer tea 10 minutes". Null for anything
 * else, so a note that merely starts with a length ("5 minutes of reading a
 * day is enough") stays a note: without the word "timer", the length comes
 * first and the name after it is a few words at most.
 */
/** The words that ask for a timer outright: "timer", "set a timer for", and Raycast's "start" and "focus" ("start 25m email", "focus 20m on the inbox"). */
const ASKED = /^(?:(?:set\s+a\s+)?timer|start|focus)\b(?:\s+(?:a\s+)?(?:timer|session))?(?:\s+(?:for|on))?\s*/i
/** The line asks for a timer outright, so it is one whatever else the box would read it as (a task, with focus tools off). */
export const timerAsked = (text: string): boolean => ASKED.test(text.trim()) && timerFrom(text) !== null

export function timerFrom(text: string): { ms: number; goal: string; spans: { from: number; to: number }[] } | null {
  const line = text.trim()
  if (!line || line.includes('\n') || line.length > 60) return null
  const asked = ASKED.exec(line)
  const rest = asked ? line.slice(asked[0].length) : line
  const skip = asked ? asked[0].length : 0
  // The words that say it is a timer, by where they sit in the trimmed line.
  const spans = asked ? [{ from: 0, to: asked[0].trimEnd().length }] : []
  // Asked for outright, "timer 90" and "timer 1:30" are lengths too; after "start" alone a bare number is not ("start 3").
  // Not asked for, "2p stamps" is pence, never fifty minutes.
  let length = asked ? (/^start\s*$/i.test(asked[0]) ? lengthFirst(rest) : lengthAsked(rest)) : /^[\d.]+\s*p/i.test(rest) ? null : lengthFirst(rest)
  let goal = ''
  if (length) {
    goal = rest.slice(length.size)
    spans.push({ from: skip, to: skip + length.size })
  } else if (asked) {
    // "timer tea 10 minutes": the length can come last when "timer" said it is one.
    const at = [...rest.matchAll(/(?<![\w.:])\d/g)].map((one) => one.index).find((from) => lengthFirst(rest.slice(from)))
    if (at === undefined) return null
    length = lengthFirst(rest.slice(at))!
    goal = rest.slice(0, at)
    spans.push({ from: skip + at, to: skip + at + length.size })
  } else return null
  goal = goal.replace(/^\s*(?:for|of|on|-|:)\s+/i, '').replace(/^[-:]\s*/, '').trim()
  // Not said "timer": a short name only, and nothing that reads like a sentence.
  if (!asked && (goal.split(/\s+/).length > 4 || /[.!?,;]/.test(goal))) return null
  const ms = Math.round(length.minutes * 60_000)
  if (ms < 1000 || ms > 24 * 3600000) return null
  // "timer for 10m": one span, when the length follows the word straight on.
  const joined = spans.length === 2 && spans[1].from <= spans[0].to + 1 ? [{ from: 0, to: spans[1].to }] : spans
  return { ms, goal: goal || 'Timer', spans: joined }
}

/** Between a minute and eight hours, the longest sitting ⌘K's “Start focus” and “I have…” take. */
const aSitting = (minutes: number | null): number | null => (minutes && minutes >= 1 && minutes <= 480 ? Math.round(minutes) : null)
/** The minutes typed at ⌘K's “Start focus…”: “40”, “focus 1h30”, “1:30”. */
export const focusHeard = (typed: string): number | null => aSitting(minutesRead(typed.trim().replace(/^(?:start\s+)?focus\s*(?:for\s+)?/i, '')))
/**
 * Words typed in ⌘K that ask what fits the time there is: “i have 20”, “i have 1 hour”, “20 min”, “I’ve got 45 minutes”.
 * A number with no unit is left to search unless “I have” asked, which it more likely means.
 */
export function fitsHeard(typed: string): number | null {
  const said = typed.trim().toLowerCase().replace(/[’']/g, "'").replace(/\s+(?:free|(?:to )?spare|left)$/, '')
  const asked = /^(?:i\s*(?:have|'ve got|'ve|got)|have)\s+(?:about\s+|only\s+)?/.exec(said)
  const words = said.slice(asked?.[0].length ?? 0)
  return asked || /^\d[\d.]*\s*[hm]/.test(words) ? aSitting(minutesRead(words)) : null
}

/** "5 min", "1 h 30 min", "45 sec": how long a timer is, said back. */
export function lengthSaid(ms: number): string {
  const s = Math.round(ms / 1000)
  return [s >= 60 && howLong(Math.floor(s / 60)), s % 60 && `${s % 60} sec`].filter(Boolean).join(' ')
}

/**
 * Pomodoro rounds said in the box: "4x25" is four 25-minute rounds with a
 * 5-minute break between them, "4x25/5" says the break too. Every fourth
 * round is followed by a long break. The words after it name what the rounds
 * are for. Null for anything else; a round under 5 minutes is not one, so
 * "2x4 lumber" stays a note.
 *
 * `outright`: said first ("1x15 test"), or with its break ("write the intro 2x25/5"), it is rounds whatever the name's
 * words are. Further in, a name that is something to do keeps it a task ("buy 3 x 10 screws").
 */
export type Rounds = { rounds: number; workMs: number; breakMs: number; longMs: number; goal: string; outright: boolean; span: { from: number; to: number } }
const ROUNDS = /(?:^|\s)((\d{1,2})\s*[x×]\s*(\d{1,3})(?:\s*m(?:in)?)?(?:\s*\/\s*(\d{1,2})(?:\s*m(?:in)?)?)?)(?=\s|$)/i
export function roundsFrom(text: string): Rounds | null {
  const line = text.trim()
  if (!line || line.includes('\n') || line.length > 80) return null
  const said = ROUNDS.exec(line)
  if (!said) return null
  const [rounds, work, rest] = [Number(said[2]), Number(said[3]), said[4] === undefined ? 5 : Number(said[4])]
  if (rounds < 1 || rounds > 12 || work < 5 || work > 180 || rest < 1 || rest > 60) return null
  const from = said.index + said[0].length - said[1].length
  const goal = (line.slice(0, from) + line.slice(from + said[1].length)).replace(/\s+/g, ' ').replace(/^\s*(?:for|of|-|:)\s+/i, '').trim()
  return { rounds, workMs: work * 60_000, breakMs: rest * 60_000, longMs: Math.max(15, rest * 3) * 60_000, goal: goal || 'Focus', outright: from === 0 || said[4] !== undefined, span: { from, to: from + said[1].length } }
}

/** Where a set of rounds stands: which round, and whether this stretch is work or a break. */
export type RoundsAt = { rounds: number; round: number; phase: 'work' | 'break' | 'long'; workMs: number; breakMs: number; longMs: number }

/** What comes after this stretch, or null once the last one is over. A long break follows every fourth round. */
export function nextStretch(at: RoundsAt): RoundsAt | null {
  if (at.phase === 'work') {
    if (at.round % 4 === 0) return { ...at, phase: 'long' }
    return at.round >= at.rounds ? null : { ...at, phase: 'break' }
  }
  return at.round >= at.rounds ? null : { ...at, round: at.round + 1, phase: 'work' }
}

/** How long a stretch lasts. */
export const stretchMs = (at: RoundsAt): number => (at.phase === 'work' ? at.workMs : at.phase === 'long' ? at.longMs : at.breakMs)
