import type { DatabaseSync } from 'node:sqlite'
import { dayjs } from './dates'

/**
 * The one place a span of the book is counted (work list 303, owner 1 Dec: "150 vs 19", "623 vs 45", the year page
 * counting all time). Stats, the digest, Home and Close the week read their numbers from here, so a thing is counted
 * one way everywhere. Each definition is said once:
 * - a capture: caught in the span and not put away (archived: by you, by Start fresh or as an old capture);
 * - the Inbox: a capture still open and not put away, now (a span does not change what waits today);
 * - a gem: a kept gem (`nuggets.tier = 'nugget'`) made in the span, not in the Bin or put away; a term (a word kept
 *   with its meaning) is counted apart, as `terms`, never as a gem;
 * - a page and a question: made in the span, not in the Bin or put away;
 * - a card reviewed: one review in the span; review days: days with at least one;
 * - a task done: done in the span and not dropped since;
 * - focus: sessions begun in the span, ended and not abandoned, their minutes less their pauses, plus the minutes past
 *   their end once counted (`sessionMs`);
 * - people and sources: who a capture of the span quotes (`attribution`) and where it is from (`medium`), private ones
 *   never named: new (first named in the span), returning (named before it too), and the most quoted.
 */
export type SpanName = 'today' | 'week' | 'month' | 'year'
export type Named = { name: string; n: number; /** People and sources: the first time the span named them (the digest's timeline). */ first?: string }
export type Counts = {
  from: string; to: string
  captures: number
  kinds: Named[]
  /** Captures by local hour, 24 counts. */
  hours: number[]
  /** Where the span's captures went: open (still in the Inbox), a gem, resolved, the Bin, Writing, a question, filed in a folder. */
  went: Record<string, number>
  inbox: number
  gems: number; terms: number; pages: number; questions: number
  reviews: number; recalled: number; reviewDays: number
  tasksDone: number
  focusMinutes: number; sessions: number
  people: { all: number; fresh: Named[]; returning: Named[]; most: Named[] }
  sources: { all: number; fresh: Named[]; returning: Named[]; most: Named[] }
}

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
/** Each name once, however it is spelt in case; the first spelling met is the one shown. */
const named = (rows: { name: string | null }[], shape: (name: string) => string = (name) => name): Map<string, number> => {
  const out = new Map<string, number>()
  const spelt = new Map<string, string>()
  for (const row of rows) {
    const name = shape((row.name ?? '').trim())
    if (!name) continue
    const key = name.toLowerCase()
    if (!spelt.has(key)) spelt.set(key, name)
    const shown = spelt.get(key)!
    out.set(shown, (out.get(shown) ?? 0) + 1)
  }
  return out
}
const sorted = (map: Map<string, number>, keep: (name: string) => boolean, limit = Infinity): Named[] =>
  [...map].filter(([name]) => keep(name)).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, limit).map(([name, n]) => ({ name, n }))

/**
 * A kept session's time, in milliseconds, as SQL on the sessions table (`s` its alias with the dot, or nothing): from
 * its start to its end less its pauses, plus the minutes past its end once you counted them (overrun.ts). A draft
 * counts for nothing until it is counted. The one way a session's time is added up: Stats, the digest, a task's time.
 */
export const sessionMs = (s = ''): string =>
  `(max(0, cast(round((julianday(${s}ended_at) - julianday(${s}started_at)) * 86400000) as integer) - coalesce(${s}paused_ms, 0)) + ${overCounted(s)})`
/** The part of `sessionMs` past a session's end: its overrun once counted, else 0. */
export const overCounted = (s = ''): string => `(case when ${s}over_state = 'counted' then coalesce(${s}over_ms, 0) else 0 end)`

/**
 * How many notes a book holds, the one count its reader card's stamps read (Settings, and the shelf's card of another
 * book): what waits in the Inbox and the rest of the captures, plus every page in Writing, gem and question. A capture
 * kept as one of those is counted once, as what it became. Captures alone said "A hundred notes, 1 of 100" in a book of
 * a thought and three Writing pages (13 Dec long run).
 */
export const NOTES_IN_BOOK = `select (select count(*) from captures where status not in ('discarded', 'promoted'))
  + (select count(*) from nuggets where binned_at is null and archived_at is null and tier in ('nugget', 'article', 'question')) as n`

export function countSpan(db: DatabaseSync, from: string, to: string): Counts {
  const one = (sql: string, ...args: (string | number)[]): number => Number((db.prepare(sql).get(...args) as { n: number | null } | undefined)?.n ?? 0)
  const all = <T>(sql: string, ...args: (string | number)[]): T[] => db.prepare(sql).all(...args) as T[]
  const inSpan = 'captured_at >= ? and captured_at <= ? and archived_at is null'
  const kinds = all<Named>(`select kind as name, count(*) n from captures where ${inSpan} group by kind order by n desc`, from, to)
  const hours = Array.from({ length: 24 }, () => 0)
  for (const row of all<{ hour: number; n: number }>(`select cast(strftime('%H', captured_at, 'localtime') as integer) hour, count(*) n from captures where ${inSpan} group by hour`, from, to)) hours[row.hour] = row.n
  // Where each went, by what it became: a capture kept behind a page in Writing, or inside a question, counted there.
  const went = Object.fromEntries(all<{ status: string; n: number }>(`select case when status != 'promoted' then status
      when kind = 'word' then 'term'
      when exists (select 1 from nuggets a where a.capture_id = captures.id and a.tier = 'article') then 'writing'
      when exists (select 1 from nuggets q where q.capture_id = captures.id and q.tier = 'question') then 'question'
      else status end as status, count(*) n from captures where ${inSpan} group by 1`, from, to).map((row) => [row.status, row.n]))
  const kept = (tier: string, extra = ''): number =>
    one(`select count(*) n from nuggets where tier = ? ${extra} and created_at >= ? and created_at <= ? and binned_at is null and archived_at is null`, tier, from, to)
  const review = db.prepare(`select count(*) n, coalesce(sum(grade > 1), 0) recalled, count(distinct date(reviewed_at, 'localtime')) days
    from review_log where reviewed_at >= ? and reviewed_at <= ?`).get(from, to) as { n: number; recalled: number; days: number }
  const focus = db.prepare(`select count(*) n, coalesce(sum(${sessionMs()}), 0) / 60000.0 minutes
    from sessions where ended_at is not null and abandoned_at is null and started_at >= ? and started_at <= ?`).get(from, to) as { n: number; minutes: number }
  // People and sources: in the span, and before it, so new and returning can be told apart. Private ones never named.
  const rows = (column: 'attribution' | 'medium', when: string): { name: string | null; at: string }[] =>
    // A link's medium is the website it came from, never a work you read or a person you met (the 3 Dec run on the
    // owner's book: Kino, Wikipedia and Layoffsandhires listed as "who you met").
    all<{ name: string | null; at: string }>(`select ${column} as name, captured_at as at from captures where private = 0 and status != 'discarded' and archived_at is null${column === 'medium' ? " and kind != 'link'" : ''} and ${when}`, from, ...(when.includes('<=') ? [to] : []))
  const met = (column: 'attribution' | 'medium'): Counts['people'] => {
    const shape = column === 'medium' ? workOf : (name: string): string => name
    const span = rows(column, 'captured_at >= ? and captured_at <= ?')
    const now = named(span, shape)
    const before = new Set([...named(rows(column, 'captured_at < ?'), shape).keys()].map((name) => name.toLowerCase()))
    // When each was first named in the span, for the digest's timeline of who came.
    const first = new Map<string, string>()
    for (const row of span) {
      const key = shape((row.name ?? '').trim()).toLowerCase()
      if (key && (!first.has(key) || row.at < first.get(key)!)) first.set(key, row.at)
    }
    const dated = (list: Named[]): Named[] => list.map((one) => ({ ...one, first: first.get(one.name.toLowerCase()) }))
    return {
      all: now.size,
      fresh: dated(sorted(now, (name) => !before.has(name.toLowerCase()))),
      returning: dated(sorted(now, (name) => before.has(name.toLowerCase()))),
      most: dated(sorted(now, () => true, 3))
    }
  }
  return {
    from, to,
    captures: kinds.reduce((sum, row) => sum + row.n, 0),
    kinds, hours, went,
    inbox: one("select count(*) n from captures where status = 'open' and archived_at is null"),
    gems: kept('nugget', "and kind != 'word'"),
    terms: one(`select count(*) n from captures where kind = 'word' and ${inSpan}`, from, to),
    pages: kept('article'),
    questions: kept('question'),
    reviews: review.n, recalled: review.recalled, reviewDays: review.days,
    tasksDone: one("select count(*) n from task_done where done_at >= ? and done_at <= ? and task_id not in (select id from tasks where status = 'dropped')", from, to),
    focusMinutes: Math.round(focus.minutes), sessions: focus.n,
    people: met('attribution'),
    sources: met('medium')
  }
}
