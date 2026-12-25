import type { DatabaseSync } from 'node:sqlite'
import { weekHours, sourceOf, SOURCE_ROW, type SourceRow } from './book-charts.ts'
import { noteTags } from './book-tags.ts'
import { cardWords } from './card-words.ts'
import { clip } from './clip.ts'
import { ADDED_NOTE, FOCUSED, freshSince, sessionMs, sinceFresh } from './counts.ts'
import { siteSaid } from './site-hosts.ts'
import { dayjs, dayKey } from './dates.ts'
import { bookNamer } from './find-files.ts'
import { goalsInSpan } from './goal-work.ts'
import { LEARN_TAG } from './name.ts'
import { personKey } from './names.ts'
import { CURIOUS, CURIOUS_LEAST, REPORT_KINDS, type BackRest, type BackTo, type Came, type CameFrom, type CameKind, type Counted, type CuriousKey, type Named, type Report, type ReportKind } from './report-shape.ts'
import { spanBefore, spanOf, type Period } from './span-before.ts'
import { aboutYou, counted, feelingsIn, journalDays, linksIn, linksOf, parse, stillKnew, wordKey } from './span-words.ts'
import { tagsIn } from './tag-words.ts'
import { writtenBetween } from './word-count.ts'

/**
 * The plain report of a week, a month or a year, counted from the book (report-shape.ts says what each part holds). Each
 * number has the one meaning it has everywhere: notes, gems, tasks and focus by counts.ts, words by word-count.ts, the
 * Journal's days, feelings and links by span-words.ts, where a note came from by book-charts.ts, goals by goal-work.ts.
 * Nothing is saved for it: a report opened again is counted again. Read on the reading thread (reader-jobs.ts), with a
 * pause between its parts; no Electron in it, so a test reads a book of its own.
 */

/** “Your usual”: the middle one of this many spans before; a year's is the year before. */
const PAST: Record<Period, number> = { week: 12, month: 6, year: 1 }
/** How many of a list are named; the rest are one count. */
const LISTED = 5
const NEWEST = 6
/** The hour that leads is named from this many notes up. */
const HOUR_FROM = 8

type Days = { from: string; till: string }
type Note = SourceRow & { at: string; day: string; hour: number; marked: string | null; gemDay: string | null; status: string; sorted: string | null; private: number; mine: number }
/** A number for each day, by its key. */
type Tally = Map<string, number>

const within = (day: string, { from, till }: Days): boolean => day >= from && day <= till
const plus = <K>(map: Map<K, number>, key: K, n = 1): void => void map.set(key, (map.get(key) ?? 0) + n)
const summed = (list: Iterable<number>): number => [...list].reduce((sum, n) => sum + n, 0)
const sumIn = (days: Tally, span: Days): number => summed([...days].flatMap(([day, n]) => (within(day, span) ? [n] : [])))
/** Whole numbers that add up to the whole of their sum: each is what the running sum gained, rounded. */
const whole = (parts: number[]): number[] => {
  let [sum, said] = [0, 0]
  return parts.map((n) => { sum += n; const now = Math.round(sum) - said; said += now; return now })
}
const kindOf = (kind: string): ReportKind => (REPORT_KINDS as readonly string[]).includes(kind) ? (kind as ReportKind) : 'note'

/** The report's columns: each day of a week, 1 to 7, 8 to 14, 15 to 21 and 22 to the end of a month, each month of a year. */
function columns(period: Period, from: string, to: string): Report['cols'] {
  const day = (n: number): string => dayKey(dayjs(from).add(n, 'day'))
  if (period === 'week') return Array.from({ length: 7 }, (_, n) => ({ from: day(n), to: day(n) }))
  if (period === 'month') return [0, 7, 14, 21].map((n) => ({ from: day(n), to: n === 21 ? to : day(n + 6) }))
  return Array.from({ length: 12 }, (_, n) => dayjs(from).add(n, 'month')).map((month) => ({ from: dayKey(month), to: dayKey(month.endOf('month')) }))
}

export function bookReport(db: DatabaseSync, breathe: () => Promise<void>): (id: string, today: string) => Promise<Omit<Report, 'pictures'>> {
  const all = <T>(sql: string, ...args: (string | number)[]): T[] => db.prepare(sql).all(...args) as T[]
  const tally = (sql: string, ...args: string[]): Tally => new Map(all<{ day: string; n: number }>(sql, ...args).map((row) => [row.day, row.n]))
  const firstDay = (sql: string, ...args: string[]): string | null => (db.prepare(sql).get(...args) as { day: string | null } | undefined)?.day ?? null

  /** Every note of the book, in the Bin or put away left out: light, no words but those that link into a file. A part at a time. */
  const everyNote = async (): Promise<Note[]> => {
    const notes: Note[] = []
    const part = db.prepare(`select captures.rowid as seq, ${SOURCE_ROW}, captured_at as at, date(captured_at, 'localtime') as day, cast(strftime('%H', captured_at, 'localtime') as integer) as hour,
      remembered_at as marked, date(remembered_at, 'localtime') as gemDay, status, exited_at as sorted, private, ${ADDED_NOTE} as mine
      from captures where captures.rowid > ? and status != 'discarded' and archived_at is null order by captures.rowid limit 500`)
    for (let at = 0; ;) {
      const rows = part.all(at) as (Note & { seq: number })[]
      if (!rows.length) return notes
      notes.push(...rows)
      at = rows[rows.length - 1].seq
      await breathe()
    }
  }

  return async (id, today) => {
    const { period, from, to } = spanOf(id)
    const till = today < to ? (today < from ? from : today) : to
    const span: Days = { from, till }
    const prior = spanBefore(period, from, to, today)
    const cols = columns(period, from, to)
    const past = Array.from({ length: PAST[period] }, (_, n) => spanBefore(period, from, to, today, n + 1))
    // All of it is read from the first day of the spans it is compared with, and never from before “Start fresh…”.
    const floor = sinceFresh(db, '0000-00-00')
    const begins = [past[past.length - 1].from, floor].sort()[1]
    const time = (days: Days): [string, string] => [sinceFresh(db, dayjs(days.from).startOf('day').toISOString()), dayjs(days.till).endOf('day').toISOString()]
    const range = time({ from: begins, till })
    const [since, until] = time(span)
    const day0 = [from, floor].sort()[1]

    const count = (days: Tally, began?: string | null): Counted => {
      const by = cols.map((col) => sumIn(days, { from: col.from, till: col.to }))
      return { by, n: summed(by), before: sumIn(days, prior), ...(began && began > prior.from ? { since: began } : {}) }
    }
    const byDay = (list: string[]): Tally => { const days: Tally = new Map(); for (const day of list) plus(days, day); return days }

    // --- the notes, and where each came from
    const fresh = freshSince(db)
    const notes = (await everyNote()).filter((one) => one.at <= until)
    const mine = notes.filter((one) => one.mine && one.at >= fresh)
    const added = mine.filter((one) => within(one.day, span))
    const source = sourceOf(db)
    /** `key` is empty for one with nothing outside the book to name. */
    const cameOf = (row: Note): { kind: CameKind; key: string; name: string } => {
      const one = source(row)
      if (one.kind === 'own') return one.key === 'whole' ? { kind: 'you', key: '', name: '' } : { kind: 'older', key: '', name: one.name }
      if (one.kind === 'none') return { kind: 'none', key: '', name: '' }
      return { kind: one.kind, key: `${one.kind}:${one.key}`, name: one.name }
    }
    const came = new Map(notes.map((one) => [one.id, cameOf(one)]))
    /** The day something was first saved from each source. */
    const met = new Map<string, string>()
    for (const one of notes) {
      const { key } = came.get(one.id)!
      if (key && one.at >= fresh && one.day < (met.get(key) ?? '9999')) met.set(key, one.day)
    }
    await breathe()
    const cameFrom = (list: Note[]): CameFrom => {
      const rows = new Map<string, Came>()
      for (const one of list) {
        const { kind, key, name } = came.get(one.id)!
        const hidden = !!key && !!one.private
        const at = hidden ? 'private' : key || kind
        const row = rows.get(at) ?? { kind: hidden ? 'private' : kind, name: hidden || kind === 'older' ? '' : name, n: 0, fresh: !hidden && !!key && met.get(key)! >= from }
        rows.set(at, { ...row, n: row.n + 1 })
      }
      const of = (...kinds: CameKind[]): Came[] => kinds.flatMap((kind) => [...rows.values()].filter((one) => one.kind === kind))
      const outside = of('pdf', 'book', 'film', 'web', 'person').sort((a, b) => b.n - a.n || a.name.localeCompare(b.name))
      const more = outside.slice(LISTED)
      return {
        rows: [...of('you', 'older'), ...outside.slice(0, LISTED), ...of('private', 'none')],
        rest: more.length ? { sources: more.length, fresh: more.filter((one) => one.fresh).length, n: summed(more.map((one) => one.n)) } : null
      }
    }
    /** The outside sources your notes of some days came from, and those of them met then for the first time. */
    const sourcesOf = (days: Days): { n: number; fresh: number } => {
      const its = new Set(mine.flatMap((one) => (within(one.day, days) && came.get(one.id)!.key) || []))
      return { n: its.size, fresh: [...its].filter((key) => met.get(key)! >= days.from).length }
    }

    const label = db.prepare('select label(title, body) as name from captures where id = ?')
    const labelOf = (id: string): string => clip((label.get(id) as { name: string | null } | undefined)?.name?.replace(/\s+/g, ' ').trim() ?? '', 160)
    const byId = new Map(notes.map((one) => [one.id, one]))
    const named = (one: Note): Named => {
      const from = came.get(one.id)!
      return { id: one.id, name: one.private ? null : labelOf(one.id), added: one.day, from: one.private && from.key ? { kind: 'private', name: '' } : { kind: from.kind, name: one.private ? '' : from.name } }
    }

    // --- gone back to: once a note a day, on a day after it was added (a gem: after it became one)
    type Went = { id: string; day: string }
    const opens = all<Went>('select id, day from note_open_days where day >= ? and day <= ?', begins, till)
    const older = opens.filter((one) => byId.has(one.id) && byId.get(one.id)!.day < one.day)
    const shown = all<Went>('select id, day from shown_days where day >= ? and day <= ?', begins, till).filter((one) => byId.has(one.id) && byId.get(one.id)!.day < one.day)
    const gems = notes.filter((one) => one.marked && one.marked >= fresh)
    const gemsTo = [...new Map([
      ...opens,
      ...all<Went>("select n.capture_id as id, date(l.reviewed_at, 'localtime') as day from review_log l join nuggets n on n.id = l.item_id where n.capture_id is not null and l.reviewed_at >= ? and l.reviewed_at <= ?", ...range),
      ...all<Went>("select item_id as id, date(created_at, 'localtime') as day from glosses where author = 'user' and created_at >= ? and created_at <= ?", ...range),
      ...all<Went>("select substr(key, instr(key, ':') + 1) as id, day from feed_reacts where reaction = 'like' and day >= ? and day <= ?", begins, till)
    ].map((one) => [`${one.day} ${one.id}`, one])).values()].filter((one) => { const gem = byId.get(one.id); return !!gem?.gemDay && gem.gemDay < one.day })
    const wentTo = (list: Went[]): { wentTo: BackTo[]; wentRest: BackRest; ids: Set<string> } => {
      const days = new Map<string, number>()
      for (const one of list) if (within(one.day, span)) plus(days, one.id)
      const rows = [...days].sort((a, b) => b[1] - a[1] || byId.get(b[0])!.at.localeCompare(byId.get(a[0])!.at))
      const more = rows.slice(LISTED)
      return { wentTo: rows.slice(0, LISTED).map(([id, n]) => ({ ...named(byId.get(id)!), days: n })), wentRest: more.length ? { notes: more.length, days: summed(more.map(([, n]) => n)) } : null, ids: new Set(days.keys()) }
    }
    const { ids: openedNow, ...olderTo } = wentTo(older)
    const { ids: _back, ...gemTo } = wentTo(gemsTo)
    const beganOpens = firstDay('select min(day) as day from note_open_days where day >= ?', floor)
    const everOpened = new Set(all<Went>("select o.id, o.day from note_open_days o join captures c on c.id = o.id where o.day > date(c.captured_at, 'localtime')").map((one) => one.id))
    // All you have, as counts.ts `NOTES_IN_BOOK` counts them.
    const olderKinds = REPORT_KINDS.map((kind) => {
      const its = notes.filter((one) => one.status !== 'promoted' && kindOf(one.kind) === kind)
      return { kind, opened: older.filter((one) => within(one.day, span) && kindOf(byId.get(one.id)!.kind) === kind).length, all: its.length, never: its.filter((one) => !everOpened.has(one.id)).length }
    })
    await breathe()

    // --- the words
    const wrote = tally('select day, sum(words) as n from word_days where day >= ? and day <= ? group by day', begins, till)
    const beganWords = firstDay('select min(day) as day from word_days where day >= ?', floor)
    const words = count(wrote, beganWords)
    // Of the days the app counted words on: a year that began before it did is not 361 days you could have written on.
    const wroteSince = beganWords && beganWords > from ? beganWords : null
    const written = writtenBetween(db, day0, till)
    const pages = written.filter((one) => one.kind !== 'capture')
    const typedOpen = written.filter((one) => !one.private && one.typed.trim())
    const used = counted(typedOpen.flatMap((one) => one.typed.split(' '))).filter((one) => one.n >= 2).slice(0, 12)
    const keys = used.map((one) => wordKey(one.word))
    const ties = used.map(() => used.map(() => 0))
    for (const one of typedOpen) {
      const has = new Set(one.typed.split(' ').map(wordKey))
      keys.forEach((a, i) => keys.forEach((b, j) => { if (i !== j && has.has(a) && has.has(b)) ties[i][j]++ }))
    }
    const beganTyped = firstDay("select min(day) as day from word_days where typed != '' and day >= ?", floor)
    await breathe()

    // --- the Journal
    const diary = journalDays(db, begins, till)
    const entries = diary.filter((one) => within(one.day, span))
    const about = aboutYou(db, from, till)
    const moodOn = parse((db.prepare("select value from settings where key = 'dayMood'").get() as { value: string } | undefined)?.value ?? null) !== false
    const wroteOn = new Set(diary.map((one) => one.day))
    // A day's mood is read from its page: one whose page has gone says nothing, unless you set it yourself.
    const moods = !moodOn ? [] : all<{ day: string; mood: number; own: number }>('select day, coalesce(own, mood) as mood, own is not null as own from day_moods where coalesce(own, mood) is not null and day >= ? and day <= ?', begins, till).filter((one) => one.own || wroteOn.has(one.day))
    const mean = (days: Days): number | null => { const its = moods.filter((one) => within(one.day, days)); return its.length ? summed(its.map((one) => one.mood)) / its.length : null }
    const feltDays = moods.filter((one) => within(one.day, span)).length
    const journal: Report['journal'] = !entries.length && !feltDays ? null : {
      days: entries.length,
      felt: feltDays ? { by: cols.map((col) => mean({ from: col.from, till: col.to })), mean: mean(span)!, before: mean(prior), of: feltDays } : null,
      feelings: feelingsIn(entries).slice(0, 4),
      returning: about?.returning ?? [],
      lastYear: about?.lastYear ?? null
    }
    // The Journal is one row of what you wrote, its pages of days, weeks and months together.
    const wroteIn = [
      ...(pages.length ? [{ id: null, journal: true, name: null, begun: null, days: entries.length, words: summed(pages.map((one) => one.words)) }] : []),
      ...written.filter((one) => one.kind === 'capture').map((one) => ({ id: one.id, journal: false, name: one.private ? null : '', begun: byId.get(one.id)?.day ?? null, days: 0, words: one.words }))
    ].sort((a, b) => b.words - a.words)
    const otherNotes = wroteIn.slice(LISTED)
    const on: Report['on'] = {
      rows: wroteIn.slice(0, LISTED).map((one) => ({ ...one, name: one.name === '' ? labelOf(one.id!) : one.name })),
      rest: otherNotes.length ? { notes: otherNotes.length, words: summed(otherNotes.map((one) => one.words)) } : null,
      gone: words.n - summed(wroteIn.map((one) => one.words))
    }
    await breathe()

    // --- tags and links, from the words of the notes added in any of the spans
    const alias = new Map(all<{ tag: string; stands: string }>('select tag, alias_of as stands from tag_meta where alias_of is not null').map((one) => [one.tag, one.stands]))
    const wordsOfNote = db.prepare('select title, body, fields from captures where id = ?')
    const read = new Map<string, { tags: string[]; to: string[] }>()
    const wanted = mine.filter((one) => one.day >= begins)
    for (let n = 0; n < wanted.length; n++) {
      const row = wordsOfNote.get(wanted[n].id) as { title: string | null; body: string | null; fields: string | null } | undefined
      if (row) read.set(wanted[n].id, { tags: [...new Set(noteTags(row.title, row.body, row.fields).map((tag) => alias.get(tag) ?? tag))].filter((tag) => tag !== LEARN_TAG), to: linksIn(parse(row.body)) })
      if (n % 20 === 19) await breathe()
    }
    /** The tags and links among some notes. A private one's are never read in, as in the digest. */
    const linked = (list: Note[]): { tags: { name: string; ids: string[] }[]; links: ReturnType<typeof linksOf> } => {
      const open = list.filter((one) => !one.private)
      const by = new Map<string, string[]>()
      for (const one of open) for (const tag of read.get(one.id)?.tags ?? []) (by.get(tag) ?? by.set(tag, []).get(tag)!).push(one.id)
      const tags = [...by].map(([name, ids]) => ({ name, ids })).sort((a, b) => b.ids.length - a.ids.length || a.name.localeCompare(b.name))
      return { tags, links: linksOf(open.map((one) => ({ id: one.id, name: '', to: read.get(one.id)?.to ?? [] })), tags) }
    }
    const web = linked(added)

    // --- people quoted
    const quotes = mine.filter((one) => one.kind === 'quote').sort((a, b) => a.at.localeCompare(b.at))
    const said = (one: Note): string => (one.private || /^unattributed$/i.test(one.who?.trim() ?? '') ? '' : one.who?.trim() ?? '')
    const people = new Map<string, { name: string; n: number; fresh: boolean }>()
    for (const one of quotes) {
      const key = personKey(said(one))
      if (!key) continue
      const now = within(one.day, span) ? 1 : 0
      const was = people.get(key)
      people.set(key, { name: now || !was ? said(one) : was.name, n: (was?.n ?? 0) + now, fresh: was ? was.fresh : !!now })
    }
    const quoted = [...people.values()].filter((one) => one.n).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name))
    const others = quoted.slice(LISTED)

    // --- pages, and the books they are in
    const pagesRead = tally('select day, count(*) as n from pdf_pages where day >= ? and day <= ? group by day', begins, till)
    const nameOfBook = bookNamer(db)
    const books: Report['books'] = all<{ src: string; n: number; reached: number; pages: number | null; finished: string | null }>(`select p.src, sum(p.day >= ?1) as n, max(p.page) as reached, r.pages as pages,
        max(case when p.page = r.pages then p.day end) as finished
      from pdf_pages p left join pdf_reading r on r.src = p.src where p.day <= ?2 group by p.src having n > 0 order by n desc, p.src`, day0, till)
      .map((one) => ({ ...one, kind: /\.epub$/i.test(one.src) ? 'book' : 'pdf', name: nameOfBook(one.src) }))
    await breathe()

    // --- cards, deck by deck
    type Answers = { item: string; day: string; n: number; knew: number }
    // A month at a time: every answer of the spans in one read held the reading thread 0.6 s on 90,000 of them, and Review
    // opened behind it (25 Dec).
    const answers: Answers[] = []
    for (let day = dayjs(begins); dayKey(day) <= till; day = day.add(1, 'month')) {
      const end = dayKey(day.add(1, 'month').subtract(1, 'day'))
      answers.push(...all<Answers>("select item_id as item, date(reviewed_at, 'localtime') as day, count(*) as n, sum(grade > 1) as knew from review_log where reviewed_at >= ? and reviewed_at <= ? group by 1, 2", ...time({ from: dayKey(day), till: end < till ? end : till })))
      await breathe()
    }
    const [cardDays, rightDays]: [Tally, Tally] = [new Map(), new Map()]
    for (const one of answers) { plus(cardDays, one.day, one.n); plus(rightDays, one.day, one.knew) }
    const made = new Set(all<{ tag: string }>('select tag from tag_meta where deck = 1').map((one) => one.tag))
    const cardRow = db.prepare('select deck, title, prompt, case when deck is null then body end as body from nuggets where id = ? and binned_at is null')
    // A card stands in one deck: a shared deck by its top name, one of yours by the deck you made for it, or else by its first tag.
    const deckOf = (item: string): { kind: 'deck' | 'none' | 'gone'; name: string } => {
      const card = cardRow.get(item) as { deck: string | null; title: string | null; prompt: string | null; body: string | null } | undefined
      if (!card) return { kind: 'gone', name: '' }
      if (card.deck) return { kind: 'deck', name: card.deck.split('::')[0] }
      const tags = tagsIn(`${card.title ?? ''} ${card.prompt ?? ''} ${cardWords(card.body ?? 'null')}`)
      const name = tags.find((tag) => made.has(tag)) ?? tags[0]
      return name ? { kind: 'deck', name } : { kind: 'none', name: '' }
    }
    const decks = new Map<string, Report['decks'][number]>()
    const deckBy = new Map<string, ReturnType<typeof deckOf>>()
    for (const [n, one] of answers.entries()) {
      const now = within(one.day, span)
      if (!now && !within(one.day, prior)) continue
      const deck = deckBy.get(one.item) ?? deckBy.set(one.item, deckOf(one.item)).get(one.item)!
      const key = `${deck.kind} ${deck.name}`
      const row = decks.get(key) ?? decks.set(key, { ...deck, n: 0, right: 0, before: { n: 0, right: 0 } }).get(key)!
      const side = now ? row : row.before
      side.n += one.n
      side.right += one.knew
      if (n % 500 === 499) await breathe()
    }
    const knew = await stillKnew(db, since, until, breathe)
    await breathe()

    // --- tasks, focus and goals
    const done = "from task_done d left join tasks t on t.id = d.task_id where d.done_at >= ? and d.done_at <= ? and coalesce(t.status, '') != 'dropped'"
    const tasks = tally(`select date(d.done_at, 'localtime') as day, count(*) as n ${done} group by 1`, ...range)
    const doneFor = new Map(all<{ goal: string | null; n: number }>(`select t.goal_id as goal, count(*) as n ${done} group by 1`, since, until).map((one) => [one.goal, one.n]))
    const focusDays = tally(`select date(s.started_at, 'localtime') as day, sum(${sessionMs('s.')}) / 60000.0 as n ${FOCUSED} and s.started_at >= ? and s.started_at <= ? group by 1`, ...range)
    const focusBy = whole(cols.map((col) => sumIn(focusDays, { from: col.from, till: col.to })))
    const focus: Counted = { by: focusBy, n: summed(focusBy), before: Math.round(sumIn(focusDays, prior)) }
    // A practice's session is on no task of its own: the goal its practice is for (goal-work.ts).
    const focusFor = new Map(all<{ goal: string | null; n: number }>(`select coalesce(case when t.status != 'dropped' then t.goal_id end,
        (select p.goal_id from practices r join tasks p on p.id = r.task_id and p.status != 'dropped' where r.id = s.practice_id)) as goal, sum(${sessionMs('s.')}) / 60000.0 as n
      ${FOCUSED} and s.started_at >= ? and s.started_at <= ? group by 1`, since, until).map((one) => [one.goal, one.n]))
    const under = goalsInSpan(db, since, until)
    const ids = new Set<string | null>(under.map((one) => one.id))
    const notUnder = (map: Map<string | null, number>): number => summed([...map].flatMap(([goal, n]) => (goal !== null && !ids.has(goal) ? [n] : [])))
    const minutes = whole([...under.map((one) => focusFor.get(one.id) ?? 0), focusFor.get(null) ?? 0, notUnder(focusFor)])
    const goals: Report['goals'] = {
      rows: under.map((one, n) => ({ id: one.id, name: one.private ? null : one.title, tasks: doneFor.get(one.id) ?? 0, minutes: minutes[n], logs: one.logs, added: one.added, reached: one.closedAt, touched: one.touched })),
      none: { tasks: doneFor.get(null) ?? 0, minutes: minutes[under.length] },
      past: { tasks: notUnder(doneFor), minutes: minutes[under.length + 1] }
    }
    // By the name a person says: the list keeps “x.com”, the page says “twitter.com”.
    const tries = new Map<string, number>()
    for (const { site, n } of all<{ site: string; n: number }>('select b.site, sum(b.count) as n from session_blocks b join sessions s on s.id = b.session_id where s.started_at >= ? and s.started_at <= ? group by b.site', since, until)) tries.set(siteSaid(site), (tries.get(siteSaid(site)) ?? 0) + n)
    const sites = [...tries].map(([site, n]) => ({ site, n })).sort((a, b) => b.n - a.n || a.site.localeCompare(b.site))
    await breathe()

    // --- the hours
    const week = Array.from({ length: 2 }, () => Array<number>(24).fill(0))
    for (const one of added) week[[0, 6].includes(dayjs(one.day).day()) ? 1 : 0][one.hour]++
    const hours = week[0].map((n, hour) => n + week[1][hour])
    const most = Math.max(...hours)
    const top = added.length >= HOUR_FROM && hours.filter((n) => n === most).length === 1 ? hours.indexOf(most) : null

    // --- your kind of curious: each count beside the middle one of the spans before
    const addedDays = byDay(mine.map((one) => one.day))
    const gemDays = byDay(gems.map((one) => one.gemDay!))
    const quoteDays = byDay(quotes.map((one) => one.day))
    const askedDays = byDay(mine.filter((one) => one.kind === 'question').map((one) => one.day))
    const nightDays = byDay(mine.filter((one) => one.hour >= 21).map((one) => one.day))
    const openDays = byDay(older.map((one) => one.day))
    const counts = (days: Days, net: ReturnType<typeof linked>): Record<CuriousKey, number> => {
      const end = dayjs(days.till).endOf('day').toISOString()
      return {
        chain: net.links.chain.n, cross: net.links.joined, tags: net.tags.filter((one) => one.ids.length >= 2).length,
        quotes: sumIn(quoteDays, days), gems: sumIn(gemDays, days), asked: sumIn(askedDays, days), night: sumIn(nightDays, days), added: sumIn(addedDays, days), fresh: sourcesOf(days).fresh,
        review: [...cardDays.keys()].filter((day) => within(day, days)).length, journal: diary.filter((one) => within(one.day, days)).length,
        words: sumIn(wrote, days), pages: sumIn(pagesRead, days), opened: sumIn(openDays, days), tasks: sumIn(tasks, days),
        // Still in the Inbox when the span ended, whatever became of it since.
        inbox: mine.filter((one) => within(one.day, days) && (one.status === 'open' || (one.sorted ?? '') > end)).length
      }
    }
    const began = [mine.reduce((day, one) => (one.day < day ? one.day : day), '9999'), beganWords ?? '9999'].sort()[0]
    const first = began >= from
    const usual = past.filter((one) => one.till >= began).map((one) => counts(one, linked(mine.filter((note) => within(note.day, one)))))
    const now = counts(span, web)
    const names = CURIOUS.map(({ key, name, what }) => {
      const before = usual.map((one) => one[key]).sort((a, b) => a - b)
      const middle = before.length ? before[Math.floor(before.length / 2)] : null
      return { key, name, what, had: now[key], usual: middle, of: before.length, times: middle ? now[key] / middle : null }
    }).sort((a, b) => (b.times ?? -1) - (a.times ?? -1))
    const lead = names.find((one) => one.times !== null && one.times > 1 && one.had >= CURIOUS_LEAST)?.key ?? null

    // --- waiting for you, as it is now
    const inbox = db.prepare("select count(*) as n, date(min(captured_at), 'localtime') as oldest from captures where status = 'open' and archived_at is null").get() as { n: number; oldest: string | null }
    const asking = all<{ id: string; private: number; day: string }>("select id, private, date(captured_at, 'localtime') as day from captures where kind = 'question' and closed_at is null and status != 'discarded' and archived_at is null order by captured_at desc")

    return {
      id, period, from, to, till, prior, first, cols,
      wrote: { on: [...wrote].filter(([day, n]) => n > 0 && within(day, span)).length, of: Math.max(0, dayjs(till).diff(dayjs(wroteSince ?? from), 'day') + 1), since: wroteSince },
      words, on, used: { words: used, ties, since: beganTyped && beganTyped > from ? beganTyped : null },
      journal,
      added: count(addedDays),
      kinds: REPORT_KINDS.map((kind) => ({ kind, ...count(byDay(mine.filter((one) => kindOf(one.kind) === kind).map((one) => one.day))) })),
      came: { ...cameFrom(added), sources: sourcesOf(span) },
      tags: { top: web.tags.slice(0, LISTED).map((one) => ({ name: one.name, n: one.ids.length })), untagged: added.filter((one) => !read.get(one.id)?.tags.length).length, pair: web.links.meeting },
      people: { rows: quoted.slice(0, LISTED), rest: others.length ? { people: others.length, n: summed(others.map((one) => one.n)) } : null, unnamed: quotes.filter((one) => within(one.day, span) && !personKey(said(one))).length },
      gems: {
        ever: gems.length > 0, made: count(gemDays), back: count(byDay(gemsTo.map((one) => one.day)), beganOpens), ...gemTo,
        from: cameFrom(gems.filter((one) => within(one.gemDay!, span))),
        newest: gems.filter((one) => within(one.gemDay!, span)).sort((a, b) => b.marked!.localeCompare(a.marked!)).slice(0, NEWEST).map((one) => ({ ...named(one), made: one.gemDay! }))
      },
      older: {
        opened: count(openDays, beganOpens), shown: count(byDay(shown.map((one) => one.day)), firstDay('select min(day) as day from shown_days where day >= ?', floor)), ...olderTo, kinds: olderKinds, different: openedNow.size
      },
      pages: count(pagesRead, firstDay('select min(day) as day from pdf_pages where day >= ?', floor)), books,
      cards: count(cardDays), right: count(rightDays), decks: [...decks.values()].sort((a, b) => b.n - a.n || b.before.n - a.before.n || a.name.localeCompare(b.name)),
      knew: knew.of ? { kept: knew.kept, of: knew.of, longest: knew.card } : null,
      tasks: count(tasks), focus, sites, goals,
      field: weekHours(db, { from, to: till }, { from: prior.from, to: prior.till }), hours: { weekdays: week[0], weekend: week[1], top },
      curious: first ? null : { lead, names },
      waiting: { inbox: inbox.n, oldest: inbox.oldest, questions: { n: asking.length, newest: asking.slice(0, 3).map((one) => ({ id: one.id, name: one.private ? null : labelOf(one.id), asked: one.day })) } }
    }
  }
}
