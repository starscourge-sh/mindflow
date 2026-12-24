import type { DatabaseSync } from 'node:sqlite'
import { dayKey, dayjs } from './dates.ts'
import { OWN_NOTE } from './kinds.ts'

/**
 * The one place a span of the book is counted (work list 303, owner 1 Dec: "150 vs 19", "623 vs 45", the year page
 * counting all time). Stats, Home and Close the week read their numbers from here, and the digest (report.ts) counts by the
 * same definitions, so a thing is counted one way everywhere. Each definition is said once:
 * - a capture: a note you added here in the span, of any kind, on the day you added it (`ADDED_NOTE`): not one in the Bin or
 *   put away (archived: by you, by Start fresh or as an old capture), not one an import brought in, and not a task, nor a
 *   note that became one;
 * - a gem: a note marked to remember (`captures.remembered_at`, kept-things.ts) in the span, not in the Bin or put away,
 *   a saved word among them, as Gems and the digest count it; it is a note too, so it is never added to the notes;
 * - a page: a note kept in Writing (`captures.status = 'filed'`) caught in the span and not put away, never a passage or a quote
 *   (a line kept out of a note, PDF or page: Passages, not Writing); it is a capture too, so `pages` is a part of
 *   `captures`, never added to it;
 * - a card reviewed: one review in the span; review days: days with at least one;
 * - a task done: done in the span and not dropped since.
 */
/**
 * The moment of the last “Start fresh…” (start-fresh.ts keeps it as the setting `startFresh.at`), or '' when the book
 * never started fresh. Start fresh promises every stat is gone, so nothing made or done before it counts anywhere: every
 * count, insight and digest reads its span through `sinceFresh` (the owner, 18 Dec, after starting fresh: "ive just started
 * afresh...?", with the Month still saying "48 notes", the Year "226 captures"). What was kept (the Inbox, Journal days)
 * is still there to read and write; it only stops feeding the numbers.
 */
export const freshSince = (db: DatabaseSync): string => {
  try {
    const row = db.prepare("select value from settings where key = 'startFresh'").get() as { value: string } | undefined
    const at = row ? (JSON.parse(row.value) as { at?: unknown } | null)?.at : null
    return typeof at === 'string' ? at : ''
  } catch {
    return ''
  }
}
/** A span's start, never before the fresh moment: an ISO time, or a day ('YYYY-MM-DD', floored to the fresh moment's day). */
export const sinceFresh = (db: DatabaseSync, from: string): string => {
  const fresh = freshSince(db)
  const floor = fresh && from.length === 10 ? dayKey(fresh) : fresh
  return floor > from ? floor : from
}

/**
 * A note you added here, as SQL on `captures`: the one meaning of "notes you added" (or "caught") in Stats, the digest,
 * Home, Close the week and the Journal's pages. An import marks what it brings (`imported_at`); a recording kept from a
 * meeting bears the mark too and is yours.
 */
const BROUGHT_IN = "(captures.imported_at is not null and captures.source != 'Meeting')"
export const ADDED_NOTE = `(captures.status != 'discarded' and captures.archived_at is null and not ${BROUGHT_IN} and captures.kind != 'todo'
  and not (captures.status = 'resolved' and exists (select 1 from tasks where tasks.origin_capture_id = captures.id)))`

/** A task done, as SQL on `task_done`: each time one was ticked, a repeating task's every time, unless it was dropped since. */
const TICKED = "task_id not in (select id from tasks where status = 'dropped')"

export type SpanName = 'today' | 'week' | 'month' | 'year'
export type Counts = { captures: number; gems: number; pages: number; reviews: number; reviewDays: number; tasksDone: number }

/** A web address standing for a work or a voice (youtube.com, docs.aws.amazon.com, claude.ai). */
export const SITE = /\b[a-z0-9-]+\.(?:com|org|net|io|co|dev|app|tv|me|ai)\b|^[\w.-]+\.[a-z]{2,}$/i

/** A span's bounds, as ISO times: today, this week (from Monday), this calendar month, this calendar year. */
export const spanBounds = (name: SpanName, now = dayjs()): { from: string; to: string } => {
  const unit = name === 'today' ? 'day' : name
  return { from: now.startOf(unit).toISOString(), to: now.endOf(unit).toISOString() }
}

/**
 * A source is the work, never a place in it: "Hamlet, Act 4, Scene 7" and "Hamlet, Act 1" are both "Hamlet", and the
 * two lines from "Lives of the Painters, Life of Leonardo" and "..., Life of Giotto" are one source (work list 310).
 */
export const workOf = (where: string): string => where.split(/,\s+|\s+[-:]\s+/)[0].trim()

/**
 * A kept session's time, in milliseconds, as SQL on the sessions table (`s` its alias with the dot, or nothing): from
 * its start to its end less its pauses, plus the minutes past its end once you counted them (overrun.ts). A draft
 * counts for nothing until it is counted. The one way a session's time is added up: Stats, the digest, a task's time.
 */
export const sessionMs = (s = ''): string =>
  `(max(0, cast(round((julianday(${s}ended_at) - julianday(${s}started_at)) * 86400000) as integer) - coalesce(${s}paused_ms, 0)) + ${overCounted(s)})`
/**
 * The focus sessions that count, as SQL's from and where: ended, not given up, and on a task that is still there or on
 * none (a bare session, a practice's). The one list for Stats, the digest, the report and the charts: the Year page added
 * up the sessions of tasks since deleted, and the digest of the same year did not.
 */
export const FOCUSED = "from sessions s left join tasks t on t.id = s.task_id where (t.id is not null or s.kind = 'focus') and s.ended_at is not null and s.abandoned_at is null"
/** The part of `sessionMs` past a session's end: its overrun once counted, else 0. */
export const overCounted = (s = ''): string => `(case when ${s}over_state = 'counted' then coalesce(${s}over_ms, 0) else 0 end)`

/**
 * How many notes a book holds, the one count its reader card's stamps read (Settings, and the shelf's card of another
 * book): every note, in the Inbox or kept in Writing, its gems, passages and questions among them, each counted once:
 * a gem is a note marked to remember, never a second thing (kept things, 19 Dec). Captures alone said "A hundred notes, 1 of 100" in a book of
 * a thought and three Writing pages (13 Dec long run). Archived ones are out of the count on both sides: captures kept
 * counting them, so after “Start fresh…” archived 172 things the stamp still said "140 of 1,000" (13 Dec sheets).
 */
export const NOTES_IN_BOOK = "select count(*) as n from captures where status not in ('discarded', 'promoted') and archived_at is null"

export function countSpan(db: DatabaseSync, asked: string, to: string): Counts {
  // Nothing from before “Start fresh…” counts.
  const from = sinceFresh(db, asked)
  const count = (sql: string): number => Number((db.prepare(sql).get(from, to) as { n: number }).n)
  const added = `select count(*) n from captures where captured_at >= ? and captured_at <= ? and ${ADDED_NOTE}`
  const review = db.prepare("select count(*) n, count(distinct date(reviewed_at, 'localtime')) days from review_log where reviewed_at >= ? and reviewed_at <= ?").get(from, to) as { n: number; days: number }
  return {
    captures: count(added),
    pages: count(`${added} and status = 'filed' and ${OWN_NOTE}`),
    // By when each was marked, not when its note was made.
    gems: count("select count(*) n from captures where remembered_at >= ? and remembered_at <= ? and status != 'discarded' and archived_at is null"),
    reviews: review.n, reviewDays: review.days,
    tasksDone: count(`select count(*) n from task_done where done_at >= ? and done_at <= ? and ${TICKED}`)
  }
}

/**
 * When each note you added and each task you did was, in a stretch of days (`from` and `to` as days, `to` not in it):
 * what “About you” on the Week and the Month tells its patterns from, so its “of your 44 notes” is the number the days'
 * squares and Stats say. It counted for itself, and said a note more than they did: one made into a task was in it, and
 * a task you do every day was not.
 */
export function whenDone(db: DatabaseSync, from: string, to: string): { notes: string[]; tasks: string[] } {
  const span = [sinceFresh(db, dayjs(from).startOf('day').toISOString()), dayjs(to).startOf('day').toISOString()]
  const at = (sql: string): string[] => (db.prepare(sql).all(...span) as { at: string }[]).map((one) => one.at)
  return {
    notes: at(`select captured_at as at from captures where captured_at >= ? and captured_at < ? and ${ADDED_NOTE} order by at`),
    tasks: at(`select done_at as at from task_done where done_at >= ? and done_at < ? and ${TICKED} order by at`)
  }
}
