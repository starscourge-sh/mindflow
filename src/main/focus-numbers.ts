import { daysInARow } from './study.ts'
import dayjs from 'dayjs'

/**
 * How focus sessions went, worked out from the sessions table: for one task
 * (its panel) and for a span's (Stats). Day.js alone, so the tests can
 * run it as it is. A session counts on the local day it started; its time is
 * from start to end less its pauses. An abandoned one is counted as such and
 * in no total of time.
 */

export type FocusRow = {
  id: string
  taskId: string
  title: string
  startedAt: string
  endedAt: string
  pausedMs: number
  plannedMs: number | null
  abandonedAt: string | null
  /** The minutes past its end you counted (counts.ts sessionMs); a draft is 0. */
  overMs?: number
  /** When those minutes ended; null for a draft, or none. */
  overTo?: string | null
}
/** A break taken between sessions: a "Break" timer, or a pomodoro set's break. */
export type BreakRow = { at: string; ms: number }

/** Ran its full length (or had none set), stopped before its time, or abandoned. */
export type Outcome = 'finished' | 'early' | 'abandoned'

export type TaskFocus = {
  /** Sessions kept, abandoned ones not among them. */
  sessions: number
  minutes: number
  lastAt: string | null
  finished: number
  early: number
  abandoned: number
  /** The last few, oldest first: when, how long, how it ended. */
  recent: { at: string; minutes: number; outcome: Outcome }[]
}

/** The sessions of a span, for Stats: how many, how long, how they ended, when they were, and what each was on. */
export type FocusSpan = {
  /** Kept, the abandoned ones not among them. */
  sessions: number
  average: number
  longest: number
  /** The most days in a row with one. */
  run: number
  outcomes: { finished: number; early: number; abandoned: number }
  pauses: { sessions: number; minutes: number }
  breaks: { n: number; minutes: number }
  /** Focus minutes by the hour a session started in, 0 to 23. */
  hours: number[]
  /** What it was on, the most time first: `first` and `last` are the minutes of its first and its latest session. */
  on: { taskId: string; title: string; minutes: number; sessions: number; first: number; last: number }[]
}

/** A finished session may stop a minute short of its length and still count as run. */
const GRACE = 60_000

const focusedMs = (row: Pick<FocusRow, 'startedAt' | 'endedAt' | 'pausedMs' | 'overMs'>): number =>
  Math.max(0, new Date(row.endedAt).getTime() - new Date(row.startedAt).getTime() - (row.pausedMs || 0)) + (row.overMs || 0)

export const outcomeOf = (row: FocusRow): Outcome =>
  row.abandonedAt ? 'abandoned' : row.plannedMs && focusedMs(row) < row.plannedMs - GRACE ? 'early' : 'finished'

const minutes = (ms: number): number => Math.round(ms / 60000)
const dayKey = (at: dayjs.ConfigType): string => dayjs(at).format('YYYY-MM-DD')

export function taskFocus(rows: FocusRow[]): TaskFocus {
  const sorted = [...rows].sort((a, b) => a.startedAt.localeCompare(b.startedAt))
  const kept = sorted.filter((row) => !row.abandonedAt)
  const count = (outcome: Outcome): number => sorted.filter((row) => outcomeOf(row) === outcome).length
  return {
    sessions: kept.length,
    minutes: minutes(kept.reduce((sum, row) => sum + focusedMs(row), 0)),
    lastAt: sorted.length ? sorted[sorted.length - 1].overTo ?? sorted[sorted.length - 1].endedAt : null,
    finished: count('finished'),
    early: count('early'),
    abandoned: count('abandoned'),
    recent: sorted.slice(-14).map((row) => ({ at: row.startedAt, minutes: minutes(focusedMs(row)), outcome: outcomeOf(row) }))
  }
}

/**
 * Days in a row from a set of day keys: the run reaching today (or yesterday,
 * today not yet worked) and the longest. Counted as everywhere else in the app
 * (study.ts): a week in a row banks a rest day, a day off spends one instead
 * of ending the run, and a day the Mac was away neither counts nor breaks it.
 */
export function streaks(days: Set<string>, today = dayKey(new Date()), away: Set<string> = new Set()): { now: number; best: number } {
  const { run, best } = daysInARow([...days].filter((day) => day <= today), today, away)
  return { now: run, best }
}

/** `rows`: the sessions of the span, in the order they started; `breaks`: its breaks; `away`: days the Mac was away. */
export function focusSpan(rows: FocusRow[], breaks: BreakRow[] = [], away: Set<string> = new Set()): FocusSpan {
  const kept = rows.filter((row) => !row.abandonedAt)
  const lengths = kept.map(focusedMs)
  const hours = Array<number>(24).fill(0)
  const on = new Map<string, { taskId: string; title: string; ms: number; sessions: number; first: number; last: number }>()
  for (const [n, row] of kept.entries()) {
    const ms = lengths[n]
    hours[dayjs(row.startedAt).hour()] += ms / 60_000
    // A session on no task is told by the words it was started with.
    const key = row.taskId || ` ${row.title}`
    const was = on.get(key) ?? on.set(key, { taskId: row.taskId, title: row.title, ms: 0, sessions: 0, first: minutes(ms), last: 0 }).get(key)!
    Object.assign(was, { ms: was.ms + ms, sessions: was.sessions + 1, last: minutes(ms) })
  }
  const paused = rows.filter((row) => (row.pausedMs || 0) >= 30_000)
  const rested = breaks.filter((one) => one.ms >= 30_000)
  const count = (outcome: Outcome): number => rows.filter((row) => outcomeOf(row) === outcome).length
  return {
    sessions: kept.length,
    average: kept.length ? minutes(lengths.reduce((sum, ms) => sum + ms, 0) / kept.length) : 0,
    longest: minutes(Math.max(0, ...lengths)),
    run: streaks(new Set(kept.map((row) => dayKey(row.startedAt))), dayKey(kept.at(-1)?.startedAt ?? new Date()), away).best,
    outcomes: { finished: count('finished'), early: count('early'), abandoned: count('abandoned') },
    pauses: { sessions: paused.length, minutes: minutes(paused.reduce((sum, row) => sum + row.pausedMs, 0)) },
    breaks: { n: rested.length, minutes: minutes(rested.reduce((sum, one) => sum + one.ms, 0)) },
    hours: hours.map((n) => Math.round(n)),
    on: [...on.values()].sort((a, b) => b.ms - a.ms).map(({ ms, ...one }) => ({ ...one, minutes: minutes(ms) }))
  }
}
