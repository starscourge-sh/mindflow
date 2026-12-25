import type { DatabaseSync } from 'node:sqlite'
import { noteTags } from './book-tags.ts'
import { middle } from './book-cards.ts'
import { clip } from './clip.ts'
import { ADDED_NOTE, FOCUSED, overCounted, sessionMs, sinceFresh } from './counts.ts'
import { dayjs, dayKey } from './dates.ts'
import { deckNamer, type DeckNamed } from './deck-of.ts'
import { bookNamer } from './find-files.ts'
import { focusSpan, type BreakRow, type FocusRow, type FocusSpan } from './focus-numbers.ts'
import { OWN_NOTE } from './kinds.ts'
import { LEARN_TAG } from './name.ts'
import { siteSaid } from './site-hosts.ts'

/**
 * How things change over three months, a year or everything, for Stats (stats-view.tsx): each measure by week or by month,
 * beside the same length of time before. Every measure is counted by the digest's own definitions (counts.ts, report.ts), so
 * a week's bar here is the number that week's digest says. Read on the reading thread, a pause between its parts; no
 * Electron in it, so a test reads a book of its own.
 */

export const REACHES = ['3', '12', 'all'] as const
export type Reach = (typeof REACHES)[number]
/**
 * - `words`, `added`, `older`, `gems`, `cards`, `pages`, `tasks`, `points` (checkpoints): counted. `focus`, `goals`: minutes.
 * - `sorted` (of the notes that came into the Inbox then, those out of it now), `right` (of the answers), `intime` (of the
 *   one-off tasks with a day done then): a part, of a whole.
 * - `wait`: the days added up, of the notes first used then: their average.
 */
export const MEASURES = ['words', 'added', 'sorted', 'older', 'wait', 'gems', 'cards', 'right', 'pages', 'focus', 'tasks', 'intime', 'goals', 'points'] as const
export type Measure = (typeof MEASURES)[number]
/** A count, and for a part or an average what it is of. */
export type Sum = { n: number; of?: number }
export type Over = {
  reach: Reach
  from: string
  till: string
  /** Each week from its Monday, or each month: the first begins on the reach's first day. */
  cols: { from: string; to: string; /** Its digest. */ id: string }[]
  /** What is set beside what: the reach and the same length before it; for everything, the last year and the first. Null while the book is too young. */
  beside: { now: Days; was: Days } | null
  /** `since`: the first day this was counted, when that is after the span set beside began: nothing is compared then. */
  of: Record<Measure, { by: Sum[]; all: Sum; now: Sum; was: Sum | null; since: string }>
  /** New notes by the hour they were added. */
  hours: { weekdays: number[]; weekend: number[] }
}
type Days = { from: string; till: string }

/**
 * The time each goal got, as SQL (`day`, `toward`, `minutes`; the span's two ends are given twice): focus on its tasks, on a
 * task under one of them and on its practice; and a practice ticked with no timer on it that day, at the length it is
 * meant to be.
 */
const GOAL_TIME = `select date(s.started_at, 'localtime') as day, coalesce(case when t.status != 'dropped' then coalesce(t.goal_id, (select up.goal_id from tasks up where up.id = t.step_of and up.status != 'dropped')) end,
    (select p.goal_id from practices r join tasks p on p.id = r.task_id and p.status != 'dropped' where r.id = s.practice_id)) as toward, ${sessionMs('s.')} / 60000.0 as minutes
  ${FOCUSED} and s.started_at >= ? and s.started_at <= ? and toward is not null
  union all select date(d.done_at, 'localtime'), t.goal_id, p.target_min from task_done d join tasks t on t.id = d.task_id and t.goal_id is not null and t.status != 'dropped' join practices p on p.task_id = t.id
  where d.done_at >= ? and d.done_at <= ? and not exists (select 1 from sessions s where (s.practice_id = p.id or s.task_id = t.id) and s.ended_at is not null and s.abandoned_at is null
    and date(s.started_at, 'localtime') = date(d.done_at, 'localtime'))`

/** A year in whole weeks, so a weekday is set beside the same weekday. */
const YEAR = 364
const day = (at: string, by: number): string => dayKey(dayjs(at).add(by, 'day'))

export function overTime(db: DatabaseSync, breathe: () => Promise<void>): (reach: Reach, today: string) => Promise<Over> {
  type Row = { day: string; n: number; of?: number }
  const all = <T>(sql: string, ...args: string[]): T[] => db.prepare(sql).all(...args) as T[]
  const first = (sql: string, ...args: string[]): string | null => (db.prepare(sql).get(...args) as { day: string | null } | undefined)?.day ?? null

  return async (reach, today) => {
    const floor = sinceFresh(db, '0000-00-00')
    const fresh = sinceFresh(db, '')
    // The book's first day: its first note or first words, whichever came first.
    const began = [first(`select date(min(captured_at), 'localtime') as day from captures where captured_at >= ? and ${ADDED_NOTE}`, fresh), first('select min(day) as day from word_days where day >= ?', floor),
      first("select date(min(done_at), 'localtime') as day from task_done where done_at >= ?", fresh), first("select date(min(reviewed_at), 'localtime') as day from review_log where reviewed_at >= ?", fresh)]
      .filter((one) => one !== null).sort()[0] ?? today
    const wanted = reach === '3' ? dayKey(dayjs(today).startOf('week').subtract(12, 'week')) : reach === '12' ? dayKey(dayjs(today).startOf('month').subtract(11, 'month')) : began
    const from = wanted < began ? began : wanted
    const length = dayjs(today).diff(dayjs(from), 'day') + 1
    const beside = reach === 'all'
      ? day(began, 2 * YEAR - 1) <= today ? { now: { from: day(today, 1 - YEAR), till: today }, was: { from: began, till: day(began, YEAR - 1) } } : null
      : day(from, -length) >= began ? { now: { from, till: today }, was: { from: day(from, -length), till: day(from, -1) } } : null

    const unit = reach === '3' || length < 92 ? 'week' : 'month'
    const cols: Over['cols'] = []
    for (let at = dayjs(from).startOf(unit); dayKey(at) <= today; at = at.add(1, unit)) {
      const start = dayKey(at)
      cols.push({ from: start < from ? from : start, to: dayKey(at.endOf(unit)), id: unit === 'week' ? `week:${start}` : `month:${start.slice(0, 7)}` })
    }

    const begins = beside && beside.was.from < from ? beside.was.from : from
    const time = (days: Days): [string, string] => [sinceFresh(db, dayjs(days.from).startOf('day').toISOString()), dayjs(days.till).endOf('day').toISOString()]
    const range = time({ from: begins, till: today })
    const days: [string, string] = [begins > floor ? begins : floor, today]
    const sum = (rows: Row[], span: Days): Sum => {
      let [n, of] = [0, 0]
      for (const one of rows) if (one.day >= span.from && one.day <= span.till) { n += one.n; of += one.of ?? 0 }
      return rows.some((one) => one.of !== undefined) ? { n, of } : { n }
    }
    const told = (rows: Row[], since: string | null = began): Over['of'][Measure] => {
      const start = since ?? today
      return {
        by: cols.map((col) => sum(rows, { from: col.from, till: col.to })), all: sum(rows, { from, till: today }), since: start,
        now: sum(rows, beside?.now ?? { from, till: today }), was: beside && start <= beside.was.from ? sum(rows, beside.was) : null
      }
    }

    const notes = all<{ day: string; hour: number }>(`select date(captured_at, 'localtime') as day, cast(strftime('%H', captured_at, 'localtime') as integer) as hour from captures where captured_at >= ? and captured_at <= ? and ${ADDED_NOTE}`, ...range)
    const hours = { weekdays: Array<number>(24).fill(0), weekend: Array<number>(24).fill(0) }
    for (const one of notes) if (one.day >= from) hours[[0, 6].includes(dayjs(one.day).day()) ? 'weekend' : 'weekdays'][one.hour]++
    const added = notes.map((one) => ({ day: one.day, n: 1 }))
    const words = all<Row>('select day, sum(words) as n from word_days where day >= ? and day <= ? group by day', ...days)
    await breathe()
    // Written straight into Writing, a note never came into the Inbox: `exited_at` is kept only for one that did.
    const sorted = all<Row>(`select date(captured_at, 'localtime') as day, sum(status != 'open') as n, count(*) as "of" from captures
      where captured_at >= ? and captured_at <= ? and archived_at is null and not (imported_at is not null and source != 'Meeting') and (status = 'open' or exited_at is not null) group by 1`, ...range)
    const older = all<Row>(`select o.day, count(*) as n from note_open_days o join captures c on c.id = o.id
      where o.day >= ? and o.day <= ? and o.day > date(c.captured_at, 'localtime') and c.status != 'discarded' and c.archived_at is null group by o.day`, ...days)
    const wait = all<Row>("select date(first_used_at, 'localtime') as day, sum(max(0, julianday(first_used_at) - julianday(captured_at))) as n, count(*) as \"of\" from captures where first_used_at >= ? and first_used_at <= ? and archived_at is null group by 1", ...range)
    const gems = all<Row>("select date(remembered_at, 'localtime') as day, count(*) as n from captures where remembered_at >= ? and remembered_at <= ? and status != 'discarded' and archived_at is null group by 1", ...range)
    await breathe()

    // Three months at a time: a long history of answers in one read held the reading thread (report.ts).
    const right: Row[] = []
    for (let at = dayjs(begins); dayKey(at) <= today; at = at.add(3, 'month')) {
      const end = dayKey(at.add(3, 'month').subtract(1, 'day'))
      right.push(...all<Row>("select date(reviewed_at, 'localtime') as day, sum(grade > 1) as n, count(*) as \"of\" from review_log where reviewed_at >= ? and reviewed_at <= ? group by 1", ...time({ from: dayKey(at), till: end < today ? end : today })))
      await breathe()
    }
    const pages = all<Row>('select day, count(*) as n from pdf_pages where day >= ? and day <= ? group by day', ...days)

    const tasks = all<Row>("select date(d.done_at, 'localtime') as day, count(*) as n from task_done d left join tasks t on t.id = d.task_id where d.done_at >= ? and d.done_at <= ? and coalesce(t.status, '') != 'dropped' group by 1", ...range)
    const intime = all<{ at: string; due: string }>("select completed_at as at, due_at as due from tasks where status = 'done' and completed_at >= ? and completed_at <= ? and due_at is not null and recurrence is null", ...range)
      .map((one) => ({ day: dayKey(one.at), n: dayKey(one.at) <= dayKey(one.due) ? 1 : 0, of: 1 }))
    const focus = all<Row>(`select date(s.started_at, 'localtime') as day, sum(${sessionMs('s.')}) / 60000.0 as n ${FOCUSED} and s.started_at >= ? and s.started_at <= ? group by 1`, ...range)
    await breathe()
    const goals = all<Row>(`select day, sum(minutes) as n from (${GOAL_TIME}) group by day`, ...range, ...range)
    const points = all<Row>("select date(c.reached_at, 'localtime') as day, count(*) as n from checkpoints c join nuggets g on g.id = c.goal_id and g.binned_at is null where c.reached_at >= ? and c.reached_at <= ? group by 1", ...range)

    return {
      reach, from, till: today, cols, beside, hours,
      of: {
        words: told(words, first('select min(day) as day from word_days where day >= ?', floor)), added: told(added), sorted: told(sorted),
        older: told(older, first('select min(day) as day from note_open_days where day >= ?', floor)), wait: told(wait), gems: told(gems),
        cards: told(right.map((one) => ({ day: one.day, n: one.of! }))), right: told(right), pages: told(pages, first('select min(day) as day from pdf_pages where day >= ?', floor)),
        focus: told(focus), tasks: told(tasks), intime: told(intime), goals: told(goals), points: told(points)
      }
    }
  }
}

/** A thing in a list: `name` is null for a private one, empty for one with no words. */
type Thing = { id: string; name: string | null }
/** What stands behind the measures of a span, each list whole, the most first. */
export type Lists = {
  /** Words by the note they are in; the Journal's pages together (`id` null), and the notes since deleted. */
  wrote: { rows: (Thing & { n: number })[]; journal: number; gone: number }
  tags: { name: string; n: number }[]
  /** Notes started in Writing then, two weeks old or more, and never changed after their first day; of how many. */
  untouched: { rows: (Thing & { day: string })[]; of: number }
  decks: (DeckNamed & { n: number; right: number })[]
  /** Cards answered “Again” twice or more. */
  forgot: (Thing & { n: number })[]
  books: { src: string; kind: 'pdf' | 'book'; name: string; n: number }[]
  /** How the sessions of the timer went, and what each was on: `id` empty for one on no task. */
  sessions: Omit<FocusSpan, 'on'>
  focus: (Thing & { minutes: number; sessions: number; first: number; last: number })[]
  sites: { site: string; n: number }[]
  /** The days the middle one of the span's one-off tasks waited, from being made to being done; and of its notes sorted, in the Inbox. Of how many. */
  waited: Record<'tasks' | 'inbox', { days: number | null; of: number }>
  /** What stands in the Inbox now, and stood a week ago. */
  inbox: { now: number; weekAgo: number }
  /** One-off tasks done then with a time given and a session on them, in minutes. */
  took: (Thing & { given: number; took: number })[]
  /** One-off tasks done after their day, by how many days. */
  late: (Thing & { days: number })[]
  /** Open tasks whose day was changed, or passed, twice or more. As it is now, whatever the span. */
  moved: (Thing & { changed: number; carried: number })[]
  goals: (Thing & { minutes: number })[]
  ended: (Thing & { how: string; day: string })[]
}

export function overLists(db: DatabaseSync, breathe: () => Promise<void>): (from: string, till: string, away?: string[]) => Promise<Lists> {
  const all = <T>(sql: string, ...args: string[]): T[] => db.prepare(sql).all(...args) as T[]
  type Read = { id: string; name: string | null; private: number }
  const thing = <T extends Read>({ private: hidden, name, ...rest }: T): Omit<T, 'private' | 'name'> & { name: string | null } => ({ ...rest, name: hidden ? null : clip((name ?? '').replace(/\s+/g, ' ').trim(), 160) })

  return async (asked, till, away = []) => {
    const floor = sinceFresh(db, '0000-00-00')
    const from = asked < floor ? floor : asked
    const range: [string, string] = [sinceFresh(db, dayjs(from).startOf('day').toISOString()), dayjs(till).endOf('day').toISOString()]

    const words = all<Read & { kind: string; n: number; there: number }>(`select w.id, w.kind, sum(w.words) as n, c.id is not null as there, label(c.title, c.body) as name, coalesce(c.private, 0) as private
      from word_days w left join captures c on w.kind = 'capture' and c.id = w.id and c.status != 'discarded' and c.archived_at is null where w.day >= ? and w.day <= ? group by w.kind, w.id order by n desc`, from, till)
    const wordsIn = (its: typeof words): number => its.reduce((sum, one) => sum + one.n, 0)
    const wrote = {
      rows: words.filter((one) => one.there).map(({ kind: _kind, there: _there, ...one }) => thing(one)),
      journal: wordsIn(words.filter((one) => one.kind !== 'capture')), gone: wordsIn(words.filter((one) => one.kind === 'capture' && !one.there))
    }
    await breathe()

    const alias = new Map(all<{ tag: string; stands: string }>('select tag, alias_of as stands from tag_meta where alias_of is not null').map((one) => [one.tag, one.stands]))
    const by = new Map<string, number>()
    const part = db.prepare(`select captures.rowid as seq, title, body, fields from captures where captures.rowid > ? and captured_at >= ? and captured_at <= ? and private = 0 and ${ADDED_NOTE} order by captures.rowid limit 40`)
    for (let at = 0; ;) {
      const rows = part.all(at, ...range) as { seq: number; title: string | null; body: string | null; fields: string | null }[]
      if (!rows.length) break
      for (const row of rows) for (const tag of new Set(noteTags(row.title, row.body, row.fields).map((one) => alias.get(one) ?? one))) if (tag !== LEARN_TAG) by.set(tag, (by.get(tag) ?? 0) + 1)
      at = rows[rows.length - 1].seq
      await breathe()
    }

    const old = dayjs(till).subtract(14, 'day').endOf('day').toISOString()
    const pages = `from captures where status = 'filed' and ${OWN_NOTE} and ${ADDED_NOTE} and captured_at >= ? and captured_at <= ?`
    const untouched = all<Read & { day: string }>(`select id, label(title, body) as name, private, date(captured_at, 'localtime') as day ${pages} and date(coalesce(edited_at, captured_at), 'localtime') = date(captured_at, 'localtime') order by captured_at desc`, range[0], old)
    const of = (db.prepare(`select count(*) as n ${pages}`).get(range[0], old) as { n: number }).n
    await breathe()

    const deckOf = deckNamer(db)
    const decks = new Map<string, Lists['decks'][number]>()
    for (const [n, one] of all<{ item: string; n: number; right: number }>('select item_id as item, count(*) as n, sum(grade > 1) as "right" from review_log where reviewed_at >= ? and reviewed_at <= ? group by 1', ...range).entries()) {
      const deck = deckOf(one.item)
      const key = `${deck.kind} ${deck.name}`
      const row = decks.get(key) ?? decks.set(key, { ...deck, n: 0, right: 0 }).get(key)!
      row.n += one.n
      row.right += one.right
      if (n % 500 === 499) await breathe()
    }
    const forgot = all<Read & { n: number }>(`select g.id, coalesce(nullif(g.prompt, ''), g.title) as name, g.private, count(*) as n from review_log l join nuggets g on g.id = l.item_id and g.binned_at is null
      where l.grade = 1 and l.reviewed_at >= ? and l.reviewed_at <= ? group by g.id having n >= 2 order by n desc, g.id`, ...range)
    await breathe()

    const nameOf = bookNamer(db)
    const books = all<{ src: string; n: number }>('select src, count(*) as n from pdf_pages where day >= ? and day <= ? group by src order by n desc, src', from, till)
      .map((one) => ({ ...one, kind: /\.epub$/i.test(one.src) ? 'book' as const : 'pdf' as const, name: nameOf(one.src) }))
    const spent = `sum(${sessionMs('s.')}) / 60000.0`
    const ran = all<FocusRow & { private: number }>(`select s.id, coalesce(t.id, '') as taskId, coalesce(t.title, s.goal, '') as title, coalesce(t.private, 0) as private, s.started_at as startedAt, s.ended_at as endedAt, coalesce(s.paused_ms, 0) as pausedMs,
      s.planned_ms as plannedMs, s.abandoned_at as abandonedAt, ${overCounted('s.')} as overMs from sessions s left join tasks t on t.id = s.task_id
      where (t.id is not null or s.kind = 'focus') and s.ended_at is not null and s.started_at >= ? and s.started_at <= ? order by s.started_at`, ...range)
    const { on, ...sessions } = focusSpan(ran, all<BreakRow>('select at, ms from focus_breaks where at >= ? and at <= ?', ...range), new Set(away))
    const hidden = new Set(ran.filter((one) => one.private).map((one) => one.taskId))
    const tries = new Map<string, number>()
    for (const { site, n } of all<{ site: string; n: number }>('select b.site, sum(b.count) as n from session_blocks b join sessions s on s.id = b.session_id where s.started_at >= ? and s.started_at <= ? group by b.site', ...range)) tries.set(siteSaid(site), (tries.get(siteSaid(site)) ?? 0) + n)
    await breathe()

    const ONCE = "t.status = 'done' and t.recurrence is null and t.completed_at >= ? and t.completed_at <= ?"
    const took = all<Read & { given: number; took: number }>(`select t.id, t.title as name, t.private, t.estimate as given, ${spent} as took from tasks t join sessions s on s.task_id = t.id and s.ended_at is not null and s.abandoned_at is null
      where ${ONCE} and t.estimate is not null group by t.id having took >= 1 order by took desc`, ...range)
    const late = all<Read & { at: string; due: string }>(`select t.id, t.title as name, t.private, t.completed_at as at, t.due_at as due from tasks t where ${ONCE} and t.due_at is not null`, ...range)
      .map(({ at, due, ...one }) => ({ ...one, days: dayjs(dayKey(at)).diff(dayjs(dayKey(due)), 'day') })).filter((one) => one.days > 0).sort((a, b) => b.days - a.days)
    const moved = all<Read & { changed: number; carried: number }>(`select id, title as name, private, reschedules as changed, rollovers as carried from tasks where status = 'open' and held_at is null
      and (project_id is null or project_id not in (select id from note_groups where list = 'projects' and archived_at is not null)) and reschedules + rollovers >= 2 order by reschedules + rollovers desc, created_at`)

    const waits = (sql: string): Lists['waited']['tasks'] => { const days = all<{ days: number }>(sql, ...range).map((one) => one.days).filter((n) => n >= 0); return { days: middle(days), of: days.length } }
    const waited = {
      tasks: waits(`select julianday(t.completed_at) - julianday(t.created_at) as days from tasks t where ${ONCE}`),
      inbox: waits("select julianday(exited_at) - julianday(captured_at) as days from captures where exited_at >= ? and exited_at <= ? and status != 'open' and archived_at is null")
    }
    const ago = dayjs(till).subtract(7, 'day').endOf('day').toISOString()
    const inbox = db.prepare(`select coalesce(sum(status = 'open'), 0) as now, coalesce(sum(captured_at < ?1 and (status = 'open' or exited_at >= ?1)), 0) as weekAgo from captures where archived_at is null`).get(ago) as Lists['inbox']
    await breathe()

    const goals = all<Read & { minutes: number }>(`select g.id, g.title as name, g.private, sum(w.minutes) as minutes from (${GOAL_TIME}) w join nuggets g on g.id = w.toward and g.binned_at is null group by g.id order by minutes desc`, ...range, ...range)
    const ended = all<Read & { how: string; day: string }>("select id, title as name, private, closed_how as how, date(closed_at, 'localtime') as day from nuggets where tier = 'goal' and archived_at is null and binned_at is null and closed_how is not null and closed_at >= ? and closed_at <= ? order by closed_at desc", ...range)

    return {
      wrote, tags: [...by].map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)), untouched: { rows: untouched.map(thing), of },
      decks: [...decks.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)), forgot: forgot.map(thing), books,
      sessions, waited, inbox, sites: [...tries].map(([site, n]) => ({ site, n })).sort((a, b) => b.n - a.n || a.site.localeCompare(b.site)),
      focus: on.map(({ taskId, title, ...one }) => thing({ ...one, id: taskId, name: title, private: Number(hidden.has(taskId)) })),
      took: took.map(thing), late: late.map(thing), moved: moved.map(thing), goals: goals.map(thing), ended: ended.map(thing)
    }
  }
}
