import { clip } from './clip'
import type { DatabaseSync } from 'node:sqlite'
import { withoutStickers } from './first-pictures'
import { occlusionOf } from './occlusion'
import { cardWords } from './card-words'
import { LEECH_AT, isLeech, thingsIn } from './study'
import { tagsIn } from './tag-words'
import { EXAMPLE_TAG } from './name'
import { dayKey, dayjs, daysApart, daysFromToday, startOfDay } from './dates'
import { ADDED_NOTE, sinceFresh } from './counts'

/**
 * The card browser's cards (haligtree.ts `cards:all`), as rows of a list. No Electron in it: the whole list is read on
 * the reading thread (reader-jobs.ts `cards`), and main reads again only the few cards written since.
 */

export type CardRead = { id: string; prompt: string; title: string | null; body: string | null; state: string | null; dueAt: string | null; createdAt: string; suspended: number; medium: string | null; passage: string | null; deck: string | null; lineOf: string | null; fields: string | null }
/** A card the card browser lists: one that asks, in sight, and not replaced by a newer one. */
const CARD_WHERE = "coalesce(prompt, '') != '' and archived_at is null and binned_at is null and superseded_by is null"
export const CARD_READ = `select id, prompt, title, body, state, due_at as dueAt, created_at as createdAt, suspended, medium, passage, deck, line_of as lineOf, fields from nuggets
      where ${CARD_WHERE}`

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
export const cardOfRow = (row: CardRead, known: boolean, seconds: number | null, lapses: number) => {
  // The first picture on the card, for its face in the grid.
  const picture = /!\[[^\]]*\]\(([^)\s]+)\)|"src":"([^"]+)"/.exec(`${row.prompt} ${withoutStickers(row.body ?? '')}`)
  // Where it was made: a page of a PDF, a line of a note, a shared deck, or typed.
  const made = row.deck ? 'deck' : /haligtree:\/\/pdf|"pdf"/.test(row.body ?? '') || /^p\. ?\d/.test(row.passage ?? '') ? 'pdf' : row.lineOf ? 'line' : 'typed'
  // As words: a snip's picture and its "Title, p. N" link read as what they are, never as Markdown.
  const answer = cardWords(row.body ?? 'null')
  const pictured = /!\[[^\]]*\]\(|"type":"image"/.test(row.body ?? '')
  const card = row.state ? (JSON.parse(row.state) as { difficulty?: number; reps?: number; state?: number }) : null
  return {
    id: row.id, prompt: row.prompt, title: row.title ?? '', answer: clip(`${pictured ? 'Picture · ' : ''}${answer.replace(/\s+/g, ' ').trim()}`.replace(/ · $/, ''), 240),
    tags: tagsIn(`${row.title ?? ''} ${row.prompt} ${answer}`), dueAt: row.dueAt, createdAt: row.createdAt, paused: !!row.suspended,
    // How hard it has been, 1 to 10 (FSRS's difficulty); a card never reviewed has none yet.
    difficulty: card?.difficulty ?? null, reviews: card?.reps ?? 0,
    // Where it stands, in the words Anki users know: new, still being learnt (or relearnt after a miss), or learnt.
    stage: !card ? 'new' : card.state === 1 || card.state === 3 ? 'learning' : 'learnt',
    known, things: thingsIn(answer), seconds,
    lapses, leech: lapses >= LEECH_AT,
    // The book or video it came from, and where in it ("p. 3", "12:40").
    source: row.deck || row.medium || '', at: row.deck ? '' : row.passage ?? '', made, picture: picture ? picture[1] ?? picture[2] : null,
    // A card made by covering a picture: its picture and covers, so the list and the grid show it as Study does.
    occlusion: occlusionOf(row.fields)
  }
}
export type CardListed = ReturnType<typeof cardOfRow>

/** Your own cards: made here or brought from your notes, not a shared deck's. Said so the deck's index finds them. */
export const OWN_CARD = "(deck is null or deck = '')"
/** How many of your own cards there are. */
export const ownCount = (db: DatabaseSync): number => (db.prepare(`select count(*) n from nuggets where ${CARD_WHERE} and ${OWN_CARD}`).get() as { n: number }).n

/**
 * Every card, read whole: 30,000 cards and 100,000 reviews took about 500 ms, too long for main. `own`: only your own
 * cards (a shared deck's left out), and only their reviews read.
 */
export function everyCard(db: DatabaseSync, own = false): CardListed[] {
  const reading = cardsRead(db, own)
  let step = reading.next()
  while (!step.done) step = reading.next()
  return step.value
}

/**
 * The same, read a part at a time with a breath between (`breathe`): on the reading thread a short ask (Home's, Decks')
 * is answered between two parts, where it waited for all 30,000 cards to be made, 0.7 to 2 s, after an import.
 */
export async function everyCardInParts(db: DatabaseSync, own: boolean, breathe: () => Promise<void>): Promise<CardListed[]> {
  const reading = cardsRead(db, own)
  let step = reading.next()
  while (!step.done) {
    await breathe()
    step = reading.next()
  }
  return step.value
}

/**
 * A query's rows a part at a time, a pause (`yield`) after every `size` rows: a read of 30,000 cards or 90,000 reviews in
 * one go held the reading thread 100 to 500 ms after an import, and Home's pictures waited behind it.
 */
function* rowsInParts<Row>(db: DatabaseSync, sql: string, each: (row: Row) => void, size = 2000): Generator<void, void> {
  let n = 0
  for (const row of db.prepare(sql).iterate() as Iterable<Row>) {
    each(row)
    if (++n % size === 0) yield
  }
}

/** Every card, as parts: a few thousand rows read, or a thousand cards made, a pause (`yield`) between two. */
function* cardsRead(db: DatabaseSync, own: boolean): Generator<void, CardListed[]> {
  const theirs = own ? `item_id in (select id from nuggets where ${OWN_CARD})` : '1'
  // Known (remembered across 15 days or more) and the seconds a card takes, each review counted as 60 at most.
  const known = new Set<string>()
  yield* rowsInParts<{ id: string }>(db, `select distinct item_id as id from (select item_id, grade, julianday(reviewed_at) - julianday(lag(reviewed_at) over (partition by item_id order by reviewed_at)) gap from review_log where ${theirs}) where grade > 1 and gap >= 15`, (row) => known.add(row.id))
  yield
  const pace = new Map<string, number>()
  yield* rowsInParts<{ id: string; ms: number; n: number }>(db, `select item_id as id, avg(min(ms, 60000)) ms, count(ms) n from review_log where ms is not null and ${theirs} group by item_id`, (row) => {
    if (row.n >= 2) pace.set(row.id, Math.round(row.ms / 1000))
  })
  yield
  // Forgotten after being learnt: each Again on a card seen before.
  const lapses = new Map<string, number>()
  yield* rowsInParts<{ id: string; n: number }>(db, `select item_id as id, count(*) n from review_log where grade = 1 and first = 0 and ${theirs} group by item_id`, (row) => lapses.set(row.id, row.n))
  yield
  const out: CardListed[] = []
  yield* rowsInParts<CardRead>(db, own ? `${CARD_READ} and ${OWN_CARD}` : CARD_READ, (row) => out.push(cardOfRow(row, known.has(row.id), pace.get(row.id) ?? null, lapses.get(row.id) ?? 0)), 1000)
  return out
}

/** A card Review's end counts: one that asks, kept, and not the example book's own. */
export const ASKED_CARD = `coalesce(prompt, '') != '' and coalesce(body, '') not like '%#${EXAMPLE_TAG}"' and archived_at is null and binned_at is null`

/**
 * Each card's proof, read whole: the first time it was remembered across 15 days or more (haligtree.ts `review:grown`).
 * Read on the reading thread: 100,000 reviews took about 100 ms.
 */
export function everyProof(db: DatabaseSync): { id: string; at: string }[] {
  return db.prepare(`select item_id as id, min(reviewed_at) at from (select item_id, reviewed_at, grade, julianday(reviewed_at) - julianday(lag(reviewed_at) over (partition by item_id order by reviewed_at)) gap from review_log)
    where grade > 1 and gap >= 15 and item_id in (select id from nuggets where ${ASKED_CARD}) group by item_id`).all() as { id: string; at: string }[]
}

/** How many cards were remembered on each day before `today`, by your own calendar: 100,000 reviews took about 140 ms. */
export function rememberedByDay(db: DatabaseSync, today: string): { day: string; n: number }[] {
  return db.prepare("select date(reviewed_at, 'localtime') day, count(distinct case when first = 0 and grade > 1 then item_id end) n from review_log where reviewed_at < ? group by day").all(today) as { day: string; n: number }[]
}

/**
 * Review's year and the Stats page's Remembering (haligtree.ts `study:stats`), read on the reading thread: every review
 * the book holds is gone through, 500 ms on a 90,000-review book. Main adds today's due count and the run of days.
 * Read a part at a time with a breath between (`breathe`): Home's and Decks' short asks (the notes' pictures, the
 * decks) are answered between two parts, where they waited for the whole of it after an import and as a study session
 * was left (Home came 1.5 s after it was asked).
 */
export async function studyReadInParts(db: DatabaseSync, breathe: () => Promise<void>): Promise<StudyRead> {
  const reading = studyParts(db)
  let step = reading.next()
  while (!step.done) {
    await breathe()
    step = reading.next()
  }
  return step.value
}

/** The one in the middle, sorted; null of none. */
export const middle = (values: number[]): number | null => {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = sorted.length >> 1
  return !sorted.length ? null : sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

/** Review's year, as parts: a pause (`yield`) after each long read. */
// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
function* studyParts(db: DatabaseSync) {
  const day = (offset: number): string => new Date(startOfDay(offset)).toISOString()
  // Each review's day on your calendar, the clock's offset asked once an hour, not once a review: 100,000 reviews each
  // made a date of their own.
  const offsets = new Map<number, number>()
  const days = new Map<number, string>()
  const local = (iso: string): string => {
    const at = Date.parse(iso)
    const hour = Math.floor(at / 3600000)
    let offset = offsets.get(hour)
    if (offset === undefined) offsets.set(hour, (offset = new Date(hour * 3600000).getTimezoneOffset() * 60000))
    const n = Math.floor((at - offset) / 86400000)
    let key = days.get(n)
    if (key === undefined) days.set(n, (key = dayKey(new Date(n * 86400000 + offset + 43200000))))
    return key
  }
  // Every review's day, once: the year's counts are its last 365 days.
  const yearFrom = day(-364)
  const perDay = new Map<string, number>()
  const everDays = new Set<string>()
  for (const row of db.prepare('select reviewed_at as at from review_log').all() as { at: string }[]) {
    const key = local(row.at)
    everDays.add(key)
    if (row.at >= yearFrom) perDay.set(key, (perDay.get(key) ?? 0) + 1)
  }
  yield
  // The last 30 days, oldest first, today last.
  const month = Array.from({ length: 30 }, (_, at) => { const key = local(day(at - 29)); return { day: key, reviews: perDay.get(key) ?? 0 } })
  // Remembered: any grade but Again, on a card seen before (a first look is learning, not remembering).
  const kept = db.prepare('select count(*) as n, coalesce(sum(grade > 1), 0) as recalled from review_log where first = 0 and reviewed_at >= ?').get(day(-29)) as { n: number; recalled: number }
  // Due in each of the next 14 days, today counting what is already overdue (main puts in today's own count).
  const due = Array.from({ length: 14 }, () => 0)
  for (const row of db.prepare(`select due_at as at from nuggets where ${ASKED_CARD} and suspended = 0 and superseded_by is null and due_at is not null and due_at < ?`).all(day(14)) as { at: string }[])
    due[Math.max(0, daysFromToday(row.at))] += 1
  // Known: remembered at least once across a gap of 15 days or more, the only proof a card has moved past short-term
  // memory. Of every card. Each card's first proof, read once for the count and for the weeks it grew in.
  const knownAt = everyProof(db).map((row) => Date.parse(row.at))
  const known = knownAt.length
  yield
  const cards = (db.prepare(`select count(*) n from nuggets where ${ASKED_CARD} and superseded_by is null`).get() as { n: number }).n
  // Seconds a card, each counted as 60 at most, and the share of days since the first review (up to a year) with any.
  const pace = (db.prepare('select avg(min(ms, 60000)) ms from review_log where ms is not null and reviewed_at >= ?').get(day(-29)) as { ms: number | null }).ms
  const first = (db.prepare('select min(reviewed_at) at from review_log').get() as { at: string | null }).at
  const span = first ? Math.min(365, daysApart(first) + 1) : 0
  const reviewedDays = [...perDay.keys()].filter((key) => key >= local(day(1 - span))).length
  // Minutes spent reviewing each of the last 30 days, each review counted as 60 seconds at most.
  const spentOn = new Map<string, number>()
  for (const row of db.prepare('select reviewed_at as at, min(ms, 60000) ms from review_log where ms is not null and reviewed_at >= ?').all(day(-29)) as { at: string; ms: number }[]) spentOn.set(local(row.at), (spentOn.get(local(row.at)) ?? 0) + row.ms / 60000)
  const minutes = month.map((one) => Math.round((spentOn.get(one.day) ?? 0) * 10) / 10)
  // Every card by where it stands (new, still being learnt, learnt) and by where it came from.
  const live = db.prepare(`select state, coalesce(nullif(deck, ''), nullif(medium, ''), '') as source, created_at as at from nuggets where ${ASKED_CARD} and superseded_by is null`).all() as { state: string | null; source: string; at: string }[]
  const stages = { new: 0, learning: 0, learnt: 0 }
  const from = new Map<string, number>()
  // How long each card is held: the days until the chance of remembering it falls to 9 in 10 (its `stability`).
  const held: number[] = []
  for (const row of live) {
    const card = row.state ? (JSON.parse(row.state) as { state?: number; reps?: number; stability?: number }) : null
    if (card?.reps && Number.isFinite(card.stability)) held.push(card.stability!)
    stages[!card ? 'new' : card.state === 1 || card.state === 3 ? 'learning' : 'learnt'] += 1
    from.set(row.source, (from.get(row.source) ?? 0) + 1)
  }
  // The cards you answered “Again” most, a first look aside: from four times on, Review keeps them under “Struggling” (study.ts).
  const missed = db.prepare(`select id, coalesce(nullif(prompt, ''), title) as name, private, misses from nuggets
    join (select item_id, count(*) as misses from review_log where grade = 1 and first = 0 group by item_id having count(*) >= 2) on item_id = id
    where ${ASKED_CARD} and superseded_by is null order by misses desc, created_at`).all() as { id: string; name: string; private: number; misses: number }[]
  const again = { held: held.length, days: middle(held), most: missed.slice(0, 6), struggling: missed.filter((one) => isLeech(one.misses)).length }
  const sources = [...from].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, n]) => ({ name: name || 'Typed in', n }))
  yield
  // Twelve weeks, oldest first: known cards at the end of each week (first known on the review that proved it) beside every card made by then.
  // Each time read once and counted by halving, not every card's date read again for each week (30,000 cards: 70 ms).
  const sorted = (times: number[]): number[] => times.filter((at) => !Number.isNaN(at)).sort((a, b) => a - b)
  const before = (times: number[], end: number): number => {
    let low = 0
    let high = times.length
    while (low < high) {
      const mid = (low + high) >> 1
      if (times[mid] < end) low = mid + 1
      else high = mid
    }
    return low
  }
  const knownTimes = sorted(knownAt)
  const madeTimes = sorted(live.map((row) => Date.parse(row.at)))
  const weekEnds = Array.from({ length: 12 }, (_, at) => startOfDay((at - 11) * 7 + 1))
  const growth = weekEnds.map((end) => ({ end: dayKey(new Date(end - 1)), known: before(knownTimes, end), made: before(madeTimes, end) }))
  // The notes you added and the gems you made in each of the last six months, oldest first.
  const months = Array.from({ length: 6 }, (_, at) => dayjs().startOf('month').subtract(5 - at, 'month'))
  // Each from “Start fresh…” at the earliest (counts.ts `sinceFresh`): the old book's months count none. The six months
  // read in one pass each, not twelve counts over every card (80 ms on 30,000 cards).
  const spans = months.map((start) => ({ from: sinceFresh(db, start.toISOString()), to: start.add(1, 'month').toISOString() }))
  const inSpan = (times: string[], { from, to }: { from: string; to: string }): number => times.filter((one) => one >= from && one < to).length
  const between = (when: string, where: string): string[] => (db.prepare(`select ${when} as at from captures where ${where} and ${when} >= ? and ${when} < ?`).all(spans[0].from, spans[5].to) as { at: string }[]).map((row) => row.at)
  const notes = between('captured_at', ADDED_NOTE)
  // A gem is a note marked to remember (kept things, 19 Dec), counted in the month it was marked.
  const gems = between('remembered_at', "status != 'discarded' and archived_at is null")
  const added = {
    months: months.map((start, at) => ({ month: start.format('YYYY-MM'), notes: inSpan(notes, spans[at]), gems: inSpan(gems, spans[at]) })),
    // Last month up to this same day and hour, for this month so far to be set beside.
    before: inSpan(notes, { from: spans[4].from, to: dayjs().subtract(1, 'month').toISOString() })
  }
  // Reviews on an average day studied, as Anki's heatmap counts it (days off are in the share of days studied).
  const average = reviewedDays ? Math.round([...perDay].filter(([key]) => key >= local(day(1 - span))).reduce((sum, [, n]) => sum + n, 0) / reviewedDays) : 0
  return { average, month, year: Object.fromEntries(perDay), checked: kept.n, recalled: kept.recalled, due, known, cards, seconds: pace ? Math.round(pace / 1000) : null, days: { reviewed: reviewedDays, of: span }, minutes, stages, sources, growth, added, again, everDays: [...everDays], today: local(day(0)) }
}
export type StudyRead = ReturnType<typeof studyParts> extends Generator<unknown, infer Read> ? Read : never
