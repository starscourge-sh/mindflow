import type { DatabaseSync } from 'node:sqlite'
import { bookName } from './clean-title.ts'
import { ADDED_NOTE, FOCUSED, SITE, freshSince, sessionMs, sinceFresh, spanBounds, workOf } from './counts.ts'
import { dated, dayKey, dayjs } from './dates.ts'
import { bookNamer } from './find-files.ts'
import { LINK_ADDRESS } from './link-facts.ts'
import { personKey } from './names.ts'
import { siteAt, siteSaid } from './site-hosts.ts'
import { readWithoutTags } from './tag-words.ts'

/**
 * What a month's or a year's week by the hour (week-chart.tsx), Gems' “Where your gems came from” and the Year page's “Where
 * your notes went” are drawn from. Each counts by the one meaning its thing has everywhere (counts.ts), never a measure of its own. Read
 * on the reading thread (reader-jobs.ts), since a big book is thousands of rows; no Electron in it.
 */

// --- the week, hour by hour

/** One thing counted over the week's 168 hours, Monday's midnight first (`day * 24 + hour`): notes, minutes, or notes. */
export type HoursOf = {
  now: number[]
  /** The same in the span before, over as many days as this one has had; null when the book does not hold all of those. */
  before: number[] | null
  /** The first day there is any of it, when that is after the span's first day. */
  since: string | null
}
export type WeekHours = Record<'added' | 'focus' | 'opened' | 'journal', HoursOf>
/** Two days ("2026-12-01"), both counted. */
export type Days = { from: string; to: string }
type Put = (at: Date, n: number) => void

/** A month's or a year's hours (any span's), and the same days of the one before it, as its digest compares (span-before.ts). */
export function weekHours(db: DatabaseSync, span: Days, prior: Days): WeekHours {
  const bounds = ({ from, to }: Days): [string, string] => [sinceFresh(db, dayjs(from).startOf('day').toISOString()), dayjs(to).endOf('day').toISOString()]
  const fresh = freshSince(db)
  const hours = (first: string, fill: (from: string, to: string, put: Put) => void): HoursOf => {
    const began = (db.prepare(first).get(fresh) as { at: string | null }).at
    const day = began && dayKey(began)
    const read = (days: Days): number[] => {
      const out = Array<number>(168).fill(0)
      fill(...bounds(days), (at, n) => void (out[((at.getDay() + 6) % 7) * 24 + at.getHours()] += n))
      return out
    }
    return { now: read(span), before: day && day <= prior.from ? read(prior) : null, since: day && day > span.from ? day : null }
  }
  const rows = <T>(sql: string, from: string, to: string): T[] => db.prepare(sql).all(from, to) as T[]
  const SESSIONS = `${FOCUSED} and s.started_at >= ?`
  // A note from an earlier day, opened and left open ten seconds, once a day (lib/notes.ts STAYS).
  const OPENED = `from note_open_days o join captures on captures.id = o.id where date(captures.captured_at, 'localtime') < o.day and captures.status != 'discarded' and captures.archived_at is null and o.at >= ?`
  return {
    added: hours(`select min(captured_at) as at from captures where ${ADDED_NOTE} and captured_at >= ?`, (from, to, put) => {
      for (const { at } of rows<{ at: string }>(`select captured_at as at from captures where ${ADDED_NOTE} and captured_at >= ? and captured_at <= ?`, from, to)) put(new Date(at), 1)
    }),
    // A session's time lies in the hours it ran through, each its share: counted whole in the hour it began, one from
    // 9:50 to 11:30 left ten o'clock empty.
    focus: hours(`select min(s.started_at) as at ${SESSIONS}`, (from, to, put) => {
      for (const row of rows<{ start: string; end: string; ms: number }>(`select s.started_at as start, s.ended_at as end, ${sessionMs('s.')} as ms ${SESSIONS} and s.started_at <= ?`, from, to)) {
        const [begins, ends] = [Date.parse(row.start), Date.parse(row.end)]
        if (!(ends > begins)) { put(new Date(begins), row.ms / 60000); continue }
        for (let at = begins; at < ends;) {
          const next = Math.min(ends, Math.max(at + 1, new Date(at).setMinutes(60, 0, 0)))
          put(new Date(at), (row.ms / 60000) * ((next - at) / (ends - begins)))
          at = next
        }
      }
    }),
    opened: hours(`select min(o.at) as at ${OPENED}`, (from, to, put) => {
      for (const { at } of rows<{ at: string }>(`select o.at as at ${OPENED} and o.at <= ?`, from, to)) put(new Date(at), 1)
    }),
    // Each hour written in is one, however much was written (word-count.ts), kept by the day and hour on the clock then.
    journal: hours("select min(day) as at from journal_hours where day >= coalesce(date(?, 'localtime'), '')", (from, to, put) => {
      for (const { day, hour } of rows<{ day: string; hour: number }>("select day, hour from journal_hours where day >= date(?, 'localtime') and day <= date(?, 'localtime')", from, to)) put(dayjs(day).hour(hour).toDate(), 1)
    })
  }
}

// --- where gems came from, and where notes went

/** This month, this year, all years: each part's count in each. */
export const KEPT_SPANS = ['month', 'year', 'all'] as const
export type KeptSpan = (typeof KEPT_SPANS)[number]
/** What a gem was kept from; 'none' says nothing of it was recorded. */
export type FromKind = 'pdf' | 'book' | 'own' | 'web' | 'person' | 'film' | 'none'
/** Where a note is today. */
export type WentKind = 'gem' | 'writing' | 'question' | 'task' | 'word' | 'inbox' | 'done' | 'bin'
/**
 * One part of the ring. `id` is its path ("pdf/haligtree://assets/…"), which `kept:words` is asked with; `kids` open it,
 * and one with `words` opens onto its gems. `by`: who wrote it, when its gems say so. `file`, `page` and `note`: what “Open” opens.
 */
export type KeptPart = {
  id: string; name: string; n: number[]; by?: string; words?: true; kids?: KeptPart[]
  file?: { src: string; name: string }
  page?: { field: 'attribution' | 'medium'; name: string }
  note?: string
}
export type KeptFlow = { gems: KeptPart[]; notes: KeptPart[] }
/** A part's newest gems in their own words, each with where in its source it stands; `all` counts those it could show (never a private one). */
export type KeptWords = { all: number; gems: { id: string; words: string; place: string }[] }

/** What a source's own page says it is ("Film", "Podcast"): something you watched or heard, never a book. */
const WATCHED = /\b(film|movie|documentary|show|series|tv|television|anime|episode|video|podcast|song|album|music|opera|game)s?\b/i
/** A link into a PDF or an EPUB kept in the book, as a passage's words hold it (pdf-reader.tsx pdfLink, epubLink). */
const FILE_LINK = /((?:haligtree|mindflow):\/\/assets\/[^#?)\s"\\]+\.(?:pdf|epub))#([^)\s"\\]*)/i

type Row = {
  id: string; kind: string; status: string; at: string; marked: string | null; who: string | null; medium: string | null; private: number; url: string | null; pageName: string | null
  origin: string | null; folder: string | null; closed: string | null; place: string | null; body: string | null; mine: number; task: number; hidden: number
}
/** A part being counted: its kids by key, who its gems name, and the gems themselves for the last step. */
type Tally = Omit<KeptPart, 'kids'> & { kids: Map<string, Tally>; who: Map<string, number>; gems: { row: Row; place: string }[] }

/** What a note was kept from, as `sourceOf` reads it. */
export type Source = { kind: FromKind; key: string; name: string; place: string; more?: Omit<Partial<KeptPart>, 'kids'> }
/** What `sourceOf` reads of a note: `who` its attribution, `url` its page, `origin` the note it was lifted from, `body` only when it links into a file. */
export type SourceRow = Pick<Row, 'id' | 'kind' | 'who' | 'medium' | 'url' | 'pageName' | 'origin' | 'place' | 'body'>
/** Those columns, as SQL on `captures`. */
export const SOURCE_ROW = `id, kind, attribution as who, medium, coalesce(nullif(page_url, ''), ${LINK_ADDRESS}) as url, window_title as pageName, origin_id as origin,
      case when json_valid(fields) then json_extract(fields, '$.location') end as place,
      case when instr(body, '.pdf#') > 0 or instr(body, '.epub#') > 0 then body end as body`
/**
 * What each note was kept from, only as it was recorded: its mark in a PDF or an EPUB, the web page it was lifted from,
 * the work it names, the person it names, the note of yours it was lifted from. Nothing is guessed. The one answer for
 * “Where your gems came from” and the report's “Where your new notes came from”.
 */
export function sourceOf(db: DatabaseSync): (row: SourceRow) => Source {
  const marks = new Map((db.prepare("select gem_id as id, src, page from pdf_highlights where gem_id is not null").all() as { id: string; src: string; page: number }[]).map((one) => [one.id, one]))
  const what = new Map((db.prepare("select name, what from source_pages where field = 'medium' and what != ''").all() as { name: string; what: string }[]).map((one) => [personKey(workOf(one.name).replace(/\s*\(\d{4}\)$/, '')), one.what]))
  const titles = new Map((db.prepare('select src, title from pdf_titles').all() as { src: string; title: string }[]).map((one) => [one.src, one.title]))
  const namer = bookNamer(db)
  const names = new Map((db.prepare(`select id, label(title, body) as name from captures where private = 0 and id in (select origin_id from captures where origin_id is not null)`).all() as { id: string; name: string }[]).map((one) => [one.id, one.name]))
  return (row) => {
    const lifted = ['passage', 'quote', 'link'].includes(row.kind)
    const link = lifted && row.body ? FILE_LINK.exec(row.body) : null
    const mark = marks.get(row.id)
    const src = mark?.src ?? link?.[1]
    if (src) {
      const hash = new URLSearchParams(link?.[2].replace(/&amp;/g, '&') ?? '')
      const [file, page] = [hash.get('name') ?? '', mark?.page || Number(hash.get('page'))]
      return { kind: /\.epub$/i.test(src) ? 'book' : 'pdf', key: src, name: file ? bookName(src, file, titles.get(src)) : namer(src), place: page ? `Page ${page}` : '', more: { file: { src, name: file } } }
    }
    const medium = row.medium?.trim() ?? ''
    const who = row.who?.trim() ?? ''
    const site = (lifted && row.url && siteAt(row.url)) || (medium && SITE.test(medium) ? siteSaid(SITE.exec(medium)![0]) : '')
    if (site) return { kind: 'web', key: site, name: site, place: row.pageName?.replace(/^\(\d+\+?\)\s+/, '').trim() ?? '' }
    if (medium) {
      // “Self-Reliance (1841)” is Self-Reliance: a year is not in its name.
      const work = workOf(medium).replace(/\s*\(\d{4}\)$/, '') || medium
      return { kind: WATCHED.test(what.get(personKey(work)) ?? '') ? 'film' : 'book', key: personKey(work), name: work, more: { page: { field: 'medium', name: medium } },
        place: row.place ? (/^\d+$/.test(row.place) ? `Page ${row.place}` : row.place) : medium.slice(work.length).replace(/^[\s,:-]+/, '').replace(/^\((\d{4})\)$/, '$1') }
    }
    if (who && who !== 'Unattributed') return { kind: 'person', key: personKey(who), name: who, place: '', more: { page: { field: 'attribution', name: who } } }
    if (row.origin && names.has(row.origin)) return { kind: 'own', key: row.origin, name: names.get(row.origin) || 'A note of yours', place: '', more: { note: row.origin } }
    return lifted || row.kind === 'word' ? { kind: 'none', key: '', name: '', place: '' } : { kind: 'own', key: 'whole', name: 'Whole notes', place: '' }
  }
}

export function bookCharts(db: DatabaseSync, glance: (body: string) => string): {
  week: (span: Days, prior: Days) => WeekHours
  kept: (stamp: number) => KeptFlow
  /** A part's newest gems in a span, in their own words. */
  words: (stamp: number, id: string, span: KeptSpan, many: number) => KeptWords
} {
  const readFlow = (): { flow: KeptFlow; parts: Map<string, Tally> } => {
    const fresh = freshSince(db)
    const froms = [sinceFresh(db, spanBounds('month').from), sinceFresh(db, spanBounds('year').from), fresh]
    const parts = new Map<string, Tally>()
    const part = (among: Map<string, Tally>, up: string, key: string, name: string, more: Omit<Partial<KeptPart>, 'kids'> = {}): Tally => {
      const had = among.get(key)
      if (had) return had
      const made: Tally = { id: up ? `${up}/${key}` : key, name, n: [0, 0, 0], kids: new Map(), who: new Map(), gems: [], ...more }
      among.set(key, made)
      parts.set(made.id, made)
      return made
    }
    const count = (at: string, ...path: Tally[]): void => froms.forEach((from, i) => at >= from && path.forEach((one) => (one.n[i] += 1)))

    const from = sourceOf(db)
    const KINDS: Record<FromKind, string> = { pdf: 'PDFs', book: 'Books', own: 'Your own words', web: 'Web pages', person: 'People', film: 'Films and songs', none: 'No source kept' }
    const kept = (row: Row, at: string, among: Map<string, Tally>, up: string, over: Tally[]): void => {
      const source = from(row)
      const kind = part(among, up, source.kind, KINDS[source.kind])
      // A private gem is counted and never named: its source can say as much as its words.
      const one = !source.key ? kind : row.private ? part(kind.kids, kind.id, 'private', 'Private notes') : part(kind.kids, kind.id, source.key, source.name, source.more)
      if (!row.private) one.gems.push({ row, place: source.place })
      // Two lines of one work name two places in it: no one page of Sources is all of it.
      if (one.page && source.more?.page?.name !== one.page.name) one.page = undefined
      const who = row.who?.trim()
      if (who && !row.private && source.kind !== 'person') one.who.set(who, (one.who.get(who) ?? 0) + 1)
      count(at, ...over, kind, ...(one === kind ? [] : [one]))
    }

    const gems = new Map<string, Tally>()
    const notes = new Map<string, Tally>()
    // Every note caught, by where it is today: the base “everything caught” has (counts.ts `went`: the Bin and what became
    // a task in it, an import and what was put away out), each in one place. A gem, by when it was marked, as counted there.
    const rows = db.prepare(`select ${SOURCE_ROW}, status, captured_at as at, remembered_at as marked, private, folder_id as folder, closed_at as closed,
      imported_at is null or source = 'Meeting' as mine,
      kind = 'todo' or (status = 'resolved' and exists (select 1 from tasks where tasks.origin_capture_id = captures.id)) as task
      from captures where archived_at is null`).all() as Row[]
    const WENT: Record<WentKind, string> = { gem: 'Gems', writing: 'Writing', question: 'Questions', word: 'Saved words', task: 'Turned into tasks', inbox: 'Still in the Inbox', done: 'Done with', bin: 'In the Bin' }
    for (const row of rows) {
      // Every gem the Gems page lists, a saved word among them; on the Year page saved words are their own part, as they are counted there.
      const listed = !!row.marked && row.status !== 'discarded'
      const gem = listed && row.kind !== 'word'
      if (listed) kept(row, row.marked!, gems, '', [])
      if (!row.mine) continue
      const place: WentKind = row.status === 'discarded' ? 'bin' : row.task ? 'task' : row.kind === 'word' ? 'word' : gem ? 'gem' : row.kind === 'question' ? 'question'
        : row.status === 'open' ? 'inbox' : row.status === 'filed' ? 'writing' : 'done'
      const at = part(notes, 'went', place, WENT[place])
      if (place === 'gem') kept(row, row.at, at.kids, at.id, [at])
      else if (place === 'writing') count(row.at, at, row.folder ? part(at.kids, at.id, 'in', 'In folders') : part(at.kids, at.id, 'loose', 'In no folder'))
      else if (place === 'question') count(row.at, at, row.closed ? part(at.kids, at.id, 'answered', 'Answered') : part(at.kids, at.id, 'open', 'Still open'))
      else count(row.at, at)
    }
    const drawn = (among: Map<string, Tally>): KeptPart[] => [...among.values()].filter((one) => one.n[2]).sort((a, b) => b.n[2] - a.n[2] || a.name.localeCompare(b.name)).map(({ kids, who, gems: held, ...one }) => {
      const inside = drawn(kids)
      const by = [...who].sort((a, b) => b[1] - a[1])[0]?.[0]
      return { ...one, ...(by ? { by } : {}), ...(inside.length ? { kids: inside } : held.length ? { words: true as const } : {}) }
    })
    return { flow: { gems: drawn(gems), notes: drawn(notes) }, parts }
  }
  // Kept until the book changes, or the day does (this month and this year move on with it).
  let read: { key: string; value: ReturnType<typeof readFlow> } | null = null
  const flow = (stamp: number): ReturnType<typeof readFlow> => {
    const key = `${stamp}:${dayKey()}`
    if (read?.key !== key) read = { key, value: readFlow() }
    return read.value
  }
  return {
    week: (span, prior) => weekHours(db, span, prior),
    kept: (stamp) => flow(stamp).flow,
    words: (stamp, id, span, many) => {
      const since = span === 'all' ? freshSince(db) : sinceFresh(db, spanBounds(span).from)
      const went = id.startsWith('went/')
      const body = db.prepare('select body from captures where id = ?')
      const held = (flow(stamp).parts.get(id)?.gems ?? []).filter(({ row }) => (went ? row.at : row.marked!) >= since).sort((a, b) => b.row.marked!.localeCompare(a.row.marked!))
      return { all: held.length, gems: held.slice(0, many).map(({ row, place }) => {
        const lines = glance((body.get(row.id) as { body: string | null } | undefined)?.body ?? 'null').split('\n').map((line) => line.trim()).filter(Boolean)
        // A passage's last line is the link back to where it was kept, which its place says.
        if (row.body && lines.length > 1 && !lines.at(-1)!.endsWith('…')) lines.pop()
        return { id: row.id, words: readWithoutTags(lines.join('\n')).replace(/\s+/g, ' ').trim(), place: place || dated(row.marked!, 'D MMMM YYYY') }
      }) }
    }
  }
}
