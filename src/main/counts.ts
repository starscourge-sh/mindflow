import type { DatabaseSync } from 'node:sqlite'
import { dayKey, dayjs, plural } from './dates.ts'
import { LINK_ADDRESS } from './link-facts.ts'
import { siteSaid } from './site-hosts.ts'
import { OWN_NOTE } from './kinds.ts'

/**
 * The one place a span of the book is counted (work list 303, owner 1 Dec: "150 vs 19", "623 vs 45", the year page
 * counting all time). Stats, the digest, Home and Close the week read their numbers from here, so a thing is counted
 * one way everywhere. Each definition is said once:
 * - a capture: a note you added here in the span, of any kind, on the day you added it (`ADDED_NOTE`): not one in the Bin or
 *   put away (archived: by you, by Start fresh or as an old capture), not one an import brought in, and not a task, nor a
 *   note that became one;
 * - where they went (`went`): everything caught in the span, the Bin and the notes that became tasks among it, since
 *   that is what it says; an import and what was put away left out;
 * - the Inbox: a capture still open and not put away, now (a span does not change what waits today);
 * - a gem: a note marked to remember (`captures.remembered_at`, kept-things.ts) in the span, not in the Bin or put away;
 *   it is a note too, so it is never added to the notes; a term (a word kept with its meaning) is counted apart, as
 *   `terms`, never as a gem;
 * - a page: a note kept in Writing (`captures.status = 'filed'`) caught in the span and not put away, never a passage or a quote
 *   (a line kept out of a note, PDF or page: Passages, not Writing); it is a capture too, so `pages` is a part of
 *   `captures`, never added to it;
 * - a question: a question note (`kind = 'question'`) made in the span, not in the Bin or put away;
 * - a card reviewed: one review in the span; review days: days with at least one;
 * - a task done: done in the span and not dropped since;
 * - focus: sessions begun in the span on a task still there, or on none, ended and not abandoned (`FOCUSED`), their minutes
 *   less their pauses, plus the minutes past their end once counted (`sessionMs`);
 * - people and sources: who a capture of the span quotes (`attribution`) and where it is from (`medium`), private ones
 *   never named: new (first named in the span), returning (named before it too), and the most quoted.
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

export type SpanName = 'today' | 'week' | 'month' | 'year'
export type Named = { name: string; n: number; /** People and sources: the first time the span named them (the digest's timeline). */ first?: string }
export type Counts = {
  from: string; to: string
  captures: number
  kinds: Named[]
  /** Captures by local hour, 24 counts. */
  hours: number[]
  /** Where everything caught in the span went, more than `captures` (the Bin and tasks are among it): open (still in the Inbox), a gem, resolved, the Bin, Writing ('filed'), a question ('asked'). */
  went: Record<string, number>
  inbox: number
  gems: number; terms: number; pages: number; questions: number
  reviews: number; recalled: number; reviewDays: number
  tasksDone: number
  focusMinutes: number; sessions: number
  people: { all: number; fresh: Named[]; returning: Named[]; most: Named[] }
  sources: { all: number; fresh: Named[]; returning: Named[]; most: Named[] }
  /** Where the quotes kept in the span came from (`keptFrom`): the digest and Stats say it in the same words (`keptSaid`). */
  keptFrom: KeptFrom
}

/** A web address standing for a work or a voice (youtube.com, docs.aws.amazon.com, claude.ai). */
export const SITE = /\b[a-z0-9-]+\.(?:com|org|net|io|co|dev|app|tv|me|ai)\b|^[\w.-]+\.[a-z]{2,}$/i
/** "Meditations, Book 4, tr. George Long (1862)" read as the work "Meditations". */
export const bookOf = (medium: string | null): string | null => medium?.split(/,|\(| tr\. /)[0].trim() || null

/** Where the quotes kept in a span came from: the person most quoted, the site whose pages gave most, and the lines from works. */
export type KeptFrom = { who: { name: string; n: number } | null; site: { name: string; n: number } | null; books: number }
type KeptGem = { private: number; kind: string; attribution: string | null; medium: string | null; url: string | null }
/**
 * Where a span's kept gems came from, only from what was really kept (item 55, the owner 8 Dec: "You kept 4 quotes from
 * Sol Hyde this month", "YouTube gave you more lines than books did"): a quote counts for its person only when it names
 * one, for its site only when it keeps its page's address; nothing is guessed from a site's name. Private ones never.
 */
export function keptFrom(gems: KeptGem[]): KeptFrom {
  const open = gems.filter((one) => !one.private)
  const quotes = open.filter((one) => one.kind === 'quote')
  const tally = (names: (string | null)[]): { name: string; n: number } | null => {
    const counts = new Map<string, number>()
    for (const name of names) if (name) counts.set(name, (counts.get(name) ?? 0) + 1)
    const top = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]
    return top ? { name: top[0], n: top[1] } : null
  }
  const siteOf = (url: string | null): string | null => {
    let host = ''
    try { host = url && /^https?:\/\//.test(url) ? new URL(url).hostname.replace(/^(www|m)\./, '') : '' } catch { host = '' }
    return !host ? null : /^(youtube\.com|youtu\.be)$/.test(host) ? 'YouTube' : host === 'vimeo.com' ? 'Vimeo' : siteSaid(host)
  }
  return {
    who: tally(quotes.map((one) => (one.attribution?.trim() && !/^unattributed$/i.test(one.attribution.trim()) ? one.attribution.trim() : null))),
    site: tally(quotes.map((one) => siteOf(one.url))),
    // Lines from a work you read: a website is never one.
    books: open.filter((one) => one.medium && !SITE.test(bookOf(one.medium)!)).length
  }
}
/** The lines `keptFrom` gives, the same on the digest and on Stats: a person quoted twice or more, a site over three and over the books. */
export const keptSaid = (kept: KeptFrom, span: string): string[] => [
  kept.who && kept.who.n >= 2 ? `You kept ${plural(kept.who.n, 'quote')} from ${kept.who.name} ${span}.` : '',
  kept.site && kept.site.n >= 3 && kept.site.n > kept.books ? `${kept.site.name} gave you more lines than books did.` : ''
].filter(Boolean)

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
  // Nothing from before “Start fresh…” counts; `from` is still given back as asked, so the span keeps its own name.
  const from = sinceFresh(db, asked)
  const fresh = freshSince(db)
  const one = (sql: string, ...args: (string | number)[]): number => Number((db.prepare(sql).get(...args) as { n: number | null } | undefined)?.n ?? 0)
  const all = <T>(sql: string, ...args: (string | number)[]): T[] => db.prepare(sql).all(...args) as T[]
  const inSpan = `captured_at >= ? and captured_at <= ? and ${ADDED_NOTE}`
  const kinds = all<Named>(`select kind as name, count(*) n from captures where ${inSpan} group by kind order by n desc`, from, to)
  const hours = Array.from({ length: 24 }, () => 0)
  for (const row of all<{ hour: number; n: number }>(`select cast(strftime('%H', captured_at, 'localtime') as integer) hour, count(*) n from captures where ${inSpan} group by hour`, from, to)) hours[row.hour] = row.n
  // Where each went, by what it became: a note kept behind the Writing note made from it (an old page, its
  // `origin_id` this one) is counted there.
  const went = Object.fromEntries(all<{ status: string; n: number }>(`select case when status != 'promoted' then status
      when kind = 'word' then 'term'
      when exists (select 1 from captures a where a.origin_id = captures.id and a.status = 'filed') then 'writing'
      else status end as status, count(*) n from captures where captured_at >= ? and captured_at <= ? and archived_at is null and not ${BROUGHT_IN} group by 1`, from, to).map((row) => [row.status, row.n]))
  // Gems by when they were marked, questions by when they were asked; neither in the Bin or put away.
  const marked = (extra: string): number =>
    one(`select count(*) n from captures where remembered_at >= ? and remembered_at <= ? and status != 'discarded' and archived_at is null ${extra}`, from, to)
  const review = db.prepare(`select count(*) n, coalesce(sum(grade > 1), 0) recalled, count(distinct date(reviewed_at, 'localtime')) days
    from review_log where reviewed_at >= ? and reviewed_at <= ?`).get(from, to) as { n: number; recalled: number; days: number }
  const focus = db.prepare(`select count(*) n, coalesce(sum(${sessionMs('s.')}), 0) / 60000.0 minutes
    ${FOCUSED} and s.started_at >= ? and s.started_at <= ?`).get(from, to) as { n: number; minutes: number }
  // People and sources: in the span, and before it (back to Start fresh), so new and returning can be told apart. Private ones never named.
  const rows = (column: 'attribution' | 'medium', when: string, ...args: string[]): { name: string | null; at: string }[] =>
    // A link's medium is the website it came from, never a work you read or a person you met (the 3 Dec run on the
    // owner's book: Kino, Wikipedia and Layoffsandhires listed as "who you met").
    all<{ name: string | null; at: string }>(`select ${column} as name, captured_at as at from captures where private = 0 and status != 'discarded' and archived_at is null${column === 'medium' ? " and kind != 'link'" : ''} and ${when}`, ...args)
  const met = (column: 'attribution' | 'medium'): Counts['people'] => {
    const shape = column === 'medium' ? workOf : (name: string): string => name
    const span = rows(column, 'captured_at >= ? and captured_at <= ?', from, to)
    const now = named(span, shape)
    const before = new Set([...named(rows(column, 'captured_at < ? and captured_at >= ?', from, fresh), shape).keys()].map((name) => name.toLowerCase()))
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
    from: asked, to,
    captures: kinds.reduce((sum, row) => sum + row.n, 0),
    kinds, hours, went,
    inbox: one("select count(*) n from captures where status = 'open' and archived_at is null"),
    gems: marked("and kind != 'word'"),
    terms: one(`select count(*) n from captures where kind = 'word' and ${inSpan}`, from, to),
    pages: one(`select count(*) n from captures where status = 'filed' and ${OWN_NOTE} and ${inSpan}`, from, to),
    questions: one(`select count(*) n from captures where kind = 'question' and ${inSpan}`, from, to),
    reviews: review.n, recalled: review.recalled, reviewDays: review.days,
    tasksDone: one("select count(*) n from task_done where done_at >= ? and done_at <= ? and task_id not in (select id from tasks where status = 'dropped')", from, to),
    focusMinutes: Math.round(focus.minutes), sessions: focus.n,
    people: met('attribution'),
    sources: met('medium'),
    keptFrom: keptFrom(all<KeptGem>(`select kind, private, attribution, medium,
      coalesce(nullif(page_url, ''), ${LINK_ADDRESS}, (select page_url from captures c where c.id = captures.origin_id)) as url from captures
      where remembered_at >= ? and remembered_at <= ? and status != 'discarded' and archived_at is null and superseded_by is null`, from, to))
  }
}
