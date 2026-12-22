/**
 * A length of time as people write it: "40", "90 min", "1h", "1h30", "1h 30m", "1.5 hours", "1:30", "an hour and a
 * half", "2 pomodoros", "45s". The one reader for every box that asks how long (a timer, a focus session, ⌘K's “I have…”,
 * a task's or an event's length): each takes off its own first word and asks here. Five readers of their own each knew
 * some of the forms, so ⌘K heard "I have 20" and not "I have 1 hour", and quick capture heard "timer 1h30m" and not
 * "timer 1h30", "timer 1:30" or "timer 90" (22 Dec). Nothing else is imported, so the smallest window can read it.
 */

/** One pomodoro: 25 minutes, so "~2p" or "3 pomodoros" is a length like any other. */
const POMODORO = 25
const N = String.raw`(\d+(?:\.\d+)?)`
// Hours, then minutes, then seconds, any of them left out. Minutes need no unit straight after the hour ("1h30"), or
// when nothing follows them ("1h 30"): "1h 5 essays" is an hour for five essays.
const UNITS = new RegExp(String.raw`^(?:${N}\s*h(?:rs?|ours?)?(?![a-z])(?:(\d{1,2})(?![\w.:])|\s+(\d{1,2})\.?$)?)?(?:\s*(?:and\s+)?${N}\s*m(?:ins?|inutes?)?(?![a-z]))?(?:\s*(?:and\s+)?${N}\s*s(?:ecs?|econds?)?(?![a-z]))?`, 'i')
const ROUNDS = new RegExp(String.raw`^${N}\s*(?:pomodoros?|poms?|p)(?![a-z])`, 'i')
const WORDS = /^(?:(half an hour|(?:a )?half hour)|(?:an?|one) hour( and a half)?)(?![\w-])/i
const CLOCK = /^(\d{1,2}):([0-5]\d)(?![\w:]|\s*[ap]m\b)/i
const BARE = /^\d{1,3}\.?$/

export type LengthRead = { minutes: number; /** How many of the characters say it. */ size: number }

/** The length these words begin with, said with its unit ("25m tea", "1h30 essay"), or null. */
export function lengthFirst(words: string): LengthRead | null {
  const unit = UNITS.exec(words)
  if (unit?.[0]) return { minutes: Number(unit[1] ?? 0) * 60 + Number(unit[2] ?? unit[3] ?? unit[4] ?? 0) + Number(unit[5] ?? 0) / 60, size: unit[0].length }
  const rounds = ROUNDS.exec(words)
  return rounds && { minutes: Number(rounds[1]) * POMODORO, size: rounds[0].length }
}

/**
 * The length these words begin with where a length was asked for ("timer …", "I have …"): "1:30" is an hour and a half
 * there, "an hour" is one, and a number with nothing after it is minutes. Anywhere else those are a time of day, part of
 * a sentence and a number.
 */
export function lengthAsked(words: string): LengthRead | null {
  const clock = CLOCK.exec(words)
  if (clock) return { minutes: Number(clock[1]) * 60 + Number(clock[2]), size: clock[0].length }
  const said = WORDS.exec(words)
  if (said) return { minutes: said[1] ? 30 : said[2] ? 90 : 60, size: said[0].length }
  return BARE.test(words) ? { minutes: Number.parseInt(words, 10), size: words.length } : lengthFirst(words)
}

/** Words that are a length and nothing more, in minutes ("45s" is 0.75), or null. */
export function minutesRead(words: string): number | null {
  const said = words.trim().replace(/\s+/g, ' ').replace(/(?<=\w)\.$/, '')
  const read = lengthAsked(said)
  return read && read.size === said.length ? read.minutes : null
}
