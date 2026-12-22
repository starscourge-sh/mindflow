import dayjs from 'dayjs'
import { lengthAsked, lengthFirst } from './length-words.ts'
import type { Repeat } from './event-repeat'
import { dateReader, possessive, stampSpans } from './task-words.ts'

/**
 * An event read out of one line of words, the way Google Calendar's quick
 * add and Fantastical read them: "lunch with Sam fri 1-2pm @Cafe" is lunch
 * with Sam, on Friday from 1 to 2, at Cafe, with Sam. Shared: the side panel
 * reads it as you type to show what it understood, and makes the event from
 * it. Written with plain imports so node's test runner loads it on its own.
 */
type ReadEvent = {
  title: string
  /** When it starts and ends; null when the words name no day (the slot clicked fills it in). */
  start: string | null
  end: string | null
  /** Whether the words said how long ("1-2pm", "for 2h"), not the hour it is given when they do not. */
  ends: boolean
  allDay: boolean
  place: string | null
  people: string[]
  repeat: Repeat | null
}

const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
// "every …" as task-words.ts reads it (written out here so node's test runner loads this file on its own).
const DAY = '(?:mon(?!th)|tue|wed|thu|fri|sat|sun)[a-z]*'
const RECURRENCE = new RegExp(`\\bevery\\s+(day|weekday|week|month|year|(?:\\d+|other)\\s+(?:days?|weeks?|months?)|(?:last|other)\\s+${DAY}|${DAY}(?:\\s*(?:,|and|&)\\s*${DAY})*)\\b`, 'i')
/** "for 1h30", "for 45 min", "for an hour": where it is said, and how long. "for 4 people" says none. */
function lasts(text: string): { index: number; size: number; minutes: number } | null {
  for (const at of text.matchAll(/\bfor\s+/gi)) {
    const rest = text.slice(at.index + at[0].length)
    const read = /^\d/.test(rest) ? lengthFirst(rest) : lengthAsked(rest)
    if (read && read.minutes >= 1) return { index: at.index, size: at[0].length + read.size, minutes: Math.round(read.minutes) }
  }
  return null
}
const ALL_DAY = /\ball[ -]day\b/i
const PLACE = /(?:^|\s)@\s*(\S.*)$/
/** "with Sam", "with Sam and Jo", "with Ann, Bo & Cy": names start with a capital, or are names you already have. */
const WITH = /\bwith\s+(\S+(?:\s*(?:,|and|&)\s*\S+)*)/i

/** The repeat said as "every …" (what follows the word), as a rule; null when the words say none. "last friday" is monthly, on the last one. */
export function repeatOf(unit: string): Repeat | null {
  const word = unit.toLowerCase().trim()
  if (/^last\s+/.test(word)) return { freq: 'monthly', by: 'nth', nth: -1 }
  const named = [...word.matchAll(/(mon|tue|wed|thu|fri|sat|sun)/g)].map((m) => DAYS.indexOf(m[1]))
  const n = /^other/.test(word) ? 2 : Number(/\d+/.exec(word)?.[0] ?? 1)
  if (/^(?:other\s+)?(?:mon(?!th)|tue|wed|thu|fri|sat|sun)/.test(word) && named.length) return { freq: 'weekly', ...(n > 1 && { every: n }), days: named }
  if (word === 'weekday') return { freq: 'weekly', days: [1, 2, 3, 4, 5] }
  if (/day/.test(word)) return { freq: 'daily', every: n }
  if (/week/.test(word)) return { freq: 'weekly', every: n }
  if (/month/.test(word)) return { freq: 'monthly', every: n }
  if (/year/.test(word)) return { freq: 'yearly' }
  return null
}

/** The words with one span taken out, the space around it closed up. */
const without = (text: string, from: number, length: number): string => `${text.slice(0, from)} ${text.slice(from + length)}`.replace(/\s+/g, ' ').trim()

export function readEvent(words: string, now = new Date(), known: string[] = []): ReadEvent {
  let text = words.replace(/\s+/g, ' ').trim()
  // Where: everything after an @, once the date is out of it.
  let repeat: Repeat | null = null
  const every = RECURRENCE.exec(text)
  if (every) (repeat = repeatOf(every[1])), (text = without(text, every.index, every[0].length))
  let minutes: number | null = null
  const length = lasts(text)
  if (length) (minutes = length.minutes), (text = without(text, length.index, length.size))
  let allDay = false
  const whole = ALL_DAY.exec(text)
  if (whole) (allDay = true), (text = without(text, whole.index, whole[0].length))
  let start: Date | null = null
  let end: Date | null = null
  let ends = minutes !== null
  // "now" alone is how people talk, never when an event is (task-words.ts reads it the same way).
  // A place in a recording ("[0:03]") is no time of day either.
  const stamps = stampSpans(text)
  const found = dateReader().parse(text, now, { forwardDate: true }).find((one) => !/^(?:right )?now$/i.test(one.text.trim())
    && !stamps.some((stamp) => one.index < stamp.to && one.index + one.text.length > stamp.from) && !possessive(text, one.index + one.text.length))
  if (found) {
    start = found.start.date()
    end = found.end?.date() ?? null
    if (end) ends = true
    if (!found.start.isCertain('hour')) allDay = true
    text = without(text, found.index, found.text.length)
  }
  let place: string | null = null
  const at = PLACE.exec(text)
  if (at) (place = at[1].trim() || null), (text = text.slice(0, at.index).trim())
  // Who: names after "with", kept in the title too ("Lunch with Sam").
  const people: string[] = []
  const said = WITH.exec(text)
  if (said) {
    for (const raw of said[1].split(/\s*(?:,|\band\b|&)\s*/i)) {
      const name = raw.replace(/[^\p{L}\p{M}'-]/gu, '')
      const kept = known.find((one) => one.toLowerCase() === name.toLowerCase() || one.split(' ')[0].toLowerCase() === name.toLowerCase())
      if (kept) people.push(kept)
      else if (/^\p{Lu}/u.test(name)) people.push(name)
      else break
    }
  }
  const title = text.replace(/\s+/g, ' ').trim()
  if (start && allDay) {
    start = dayjs(start).startOf('day').toDate()
    end = null
  } else if (start && !end) end = dayjs(start).add(minutes ?? 60, 'minute').toDate()
  else if (start && end && end <= start) end = dayjs(end).add(1, 'day').toDate()
  return {
    title: title ? title[0].toUpperCase() + title.slice(1) : '',
    start: start?.toISOString() ?? null,
    end: end?.toISOString() ?? null,
    ends: !!end && ends,
    allDay,
    place,
    people: [...new Set(people)],
    repeat
  }
}
