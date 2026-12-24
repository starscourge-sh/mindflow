/**
 * What runs at once: one thing you focus on (a session on a task or a bare one, or a set of rounds, or the break after
 * either), and beside it one plain timer ("10m tea"). Starting another of the same sort ends the one running; the other
 * sort carries on. The pill shows one of the two, `onTop`.
 */

import type { DatabaseSync } from 'node:sqlite'
import { withoutTags } from './tag-words.ts'

/** A plain timer, as SQL on the sessions table: no task, not a bare session, no break and no rounds. */
export const PLAIN = "(task_id = '' and coalesce(kind, '') = '' and rounds is null)"
/** Rounds, or a break: what you focus on, and nothing kept of it once it goes. */
export const PASSING = "(task_id = '' and (kind = 'break' or rounds is not null))"

/**
 * When a session with a length is due to end: its start, plus the time it
 * spent paused, plus its planned length. Null for one with no length.
 */
export function dueAt(startedAt: string, pausedMs: number, plannedMs: number): number
export function dueAt(startedAt: string, pausedMs: number, plannedMs: number | null): number | null
export function dueAt(startedAt: string, pausedMs: number, plannedMs: number | null): number | null {
  return plannedMs ? new Date(startedAt).getTime() + pausedMs + plannedMs : null
}

export type Running = { startedAt: string; plannedMs: number | null; pausedMs: number; pausedAt: string | null }

/**
 * Of what is running, the one to show: the one something happened to last, a start or its time running out. So a timer
 * started over a session shows, and the session comes back the moment its own time is up. Only what is shown can ring:
 * always the newest start, a timer under a session (or a session under a timer) ran out in silence. `nextEnd`: when the
 * one underneath is due, for the pill to ask again then.
 */
export function onTop<T extends Running>(rows: T[], at: number): (T & { nextEnd: number | null }) | null {
  const due = (one: T): number | null => (one.pausedAt ? null : dueAt(one.startedAt, one.pausedMs, one.plannedMs))
  const happened = (one: T): number => {
    const end = due(one)
    return end !== null && end <= at ? end : Date.parse(one.startedAt)
  }
  const [top, ...under] = [...rows].sort((a, b) => happened(b) - happened(a))
  if (!top) return null
  const ends = under.map(due).filter((end): end is number => end !== null && end > at)
  return { ...top, nextEnd: ends.length ? Math.min(...ends) : null }
}

/**
 * A task renamed: its sessions that wore its name wear the new one. A session keeps what it was for (“Working on”, yours
 * to change as it starts), which is the task's name unless you wrote another; left as it stood, one session had two names
 * once its task was renamed, the old one in Stats and the day's line, the new one in the timer and “Go again” (24 Dec).
 */
export function sessionsRenamed(db: DatabaseSync, task: string, was: string, is: string): void {
  const plainly = (name: string): string => withoutTags(name).replace(/\s+/g, ' ').trim()
  const [from, to] = [plainly(was) || was.trim(), plainly(is) || is.trim()]
  if (from === to) return
  const set = db.prepare('update sessions set goal = ? where task_id = ? and goal = ?')
  for (const { goal } of db.prepare('select distinct goal from sessions where task_id = ? and goal is not null').all(task) as { goal: string }[])
    if (plainly(goal) === from) set.run(to, task, goal)
}

/** Every session running, as a pill shows one: with its task's name, and any `more` columns this book is known to have. */
export const allRunning = (more = ''): string => `select s.id, s.task_id as taskId, coalesce(s.goal, t.title, case s.kind when 'focus' then 'Focus' else 'Timer' end) as goal, s.started_at as startedAt, s.planned_ms as plannedMs,
  s.paused_ms as pausedMs, s.paused_at as pausedAt, s.rounds, s.kind, s.extended_ms as extendedMs${more} from sessions s left join tasks t on t.id = s.task_id
  where s.ended_at is null and (t.id is not null or s.task_id = '')`
