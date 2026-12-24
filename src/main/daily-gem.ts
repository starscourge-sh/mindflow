import type { DatabaseSync } from 'node:sqlite'
import { cardWords, quotedAndOwn, unfinished } from './card-words.ts'
import { dayKey, dayjs } from './dates.ts'
import { lookOf, type StampKind } from './gem-look.ts'
import { GEM_NOTE, QUESTION_NOTE, ownTitle, termOf } from './kept-things.ts'
import { STORED_PICTURE } from './media-words.ts'
import { lastShown } from './shown-days.ts'
import { withoutTags } from './tag-words.ts'

/**
 * The daily gem: one thing you kept, brought back a day, on a stamp at the screen's corner. Which one, and what is printed
 * on it. A read of the book and nothing else (no Electron in it); index.ts says when it comes up and where it stands.
 *
 * The gem not seen for longest, never one that came in the last week, and one that would look like another of the last week
 * waits its turn. About every other day it is a question you wrote, its answer covered. Cards due stay in Review: this
 * grades nothing.
 */
export type DailyGem = {
  id: string
  kind: StampKind
  /** The note's own name, for its menu and what a screen reader says. */
  note: string
  /** Which one it was, of every gem you made (or of every question you asked, for one never marked to remember). */
  nth: number
  asked: boolean
  /** The moment it was made. */
  made: string
  /** On how many days it came back to you before today. */
  seen: number
  /** The large words (a title, a short thought, the term, the question), and the smaller ones under them. */
  words: string
  text: string
  /** Where it came from: a folder, or a tag. */
  from: string
  who: string
  work: string
  /** How a term is said, or the place a passage is from (“Page 42”). */
  say: string
  part: string
  shots: { src: string; alt: string }[]
}

/** What main asks of the gem's window: come up in the corner (or open, `from` its place in the strip), or go, and how. */
export type GemAsk =
  | { do: 'come'; gem: DailyGem; at: 'corner' | 'open'; from?: { x: number; y: number } | null }
  /** Not now; no longer a gem; a press elsewhere; its note opened from the menu; off the screen at once. */
  | { do: 'later' | 'stop' | 'left' | 'close' | 'away' }

/** Days before the same gem, or one that looks the same, may come again. */
const REST = 7

/** A row a day: the gem that came, whether it was a question, and whether it still waits at the screen's edge. */
export const makeDailyGems = (db: DatabaseSync): void =>
  db.exec('create table if not exists daily_gems (day text primary key, id text not null, look text not null, question integer not null, waits integer not null default 1)')

type Row = {
  id: string; kind: string; title: string; body: string | null; fields: string | null; who: string | null; medium: string | null; passage: string | null
  gem: string | null; made: string; answer: string | null; prompt: string | null; prompted: string | null; folder: string | null
}
/** What may come back: kept to remember, or a question you asked; never private, put away, replaced, a task or unfinished. */
const FROM = `from captures where (${GEM_NOTE} or (${QUESTION_NOTE})) and status != 'promoted' and private = 0 and archived_at is null and superseded_by is null and kind != 'todo'`
const CARD = (column: string): string => `(select ${column} from nuggets k where k.tier = 'card' and k.capture_id = captures.id and k.line_of is null and k.private = 0 order by k.created_at limit 1)`
const SELECT = `select id, kind, title, body, fields, attribution as who, medium, passage, remembered_at as gem, coalesce(remembered_at, captured_at) as made, answer,
  ${CARD('prompt')} as prompt, ${CARD('body')} as prompted, (select name from note_groups f where f.id = captures.folder_id) as folder ${FROM}`

const flat = (words: string): string => withoutTags(words).split('\n').map((line) => line.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n').trim()
const field = (fields: string | null, key: string): string => {
  try { return String((JSON.parse(fields ?? 'null') as Record<string, unknown> | null)?.[key] ?? '').trim() } catch { return '' }
}
/** The pictures standing in a note, in order, each once. */
function shotsIn(body: string | null): { src: string; alt: string }[] {
  const out = new Map<string, string>()
  const walk = (node: { attrs?: Record<string, unknown>; content?: unknown[] } | null): void => {
    if (!node || typeof node !== 'object') return
    const src = STORED_PICTURE.exec(String(node.attrs?.src ?? ''))?.[0]
    if (src && !out.has(src)) out.set(src, String(node.attrs?.alt ?? '').trim())
    for (const kid of node.content ?? []) walk(kid as typeof node)
  }
  try { walk(JSON.parse(body ?? 'null')) } catch { /* plain words hold no picture */ }
  return [...out].map(([src, alt]) => ({ src, alt }))
}
/** A note's name, and its words without it: the first line is the name of a note with no title of its own. */
function named(row: Row): { name: string; rest: string } {
  const lines = flat(cardWords(row.body ?? '')).split('\n').filter(Boolean)
  const title = flat(ownTitle(row.title, row.body))
  if (title) return { name: title, rest: lines.join('\n') }
  return { name: lines[0] ?? '', rest: lines.slice(1).join('\n') }
}

/** Words lifted from a book end on a line that links back to it (“Walden, p. 85”): the words without it, and the place it names. */
function placed(text: string, passage: string | null): { text: string; where: string } {
  const lines = text.split('\n')
  const link = lines.length > 1 ? /(?:^|, )(p\. ?\S+|chapter [^,]+|\d{1,2}(?::\d\d){1,2})$/i.exec(lines.at(-1)!) : null
  const where = (/^p\. ?\S+$/.exec(passage?.trim() ?? '')?.[0] ?? link?.[1] ?? '').replace(/^p\. ?/, 'Page ')
  return { text: link ? lines.slice(0, -1).join('\n') : text, where }
}

type Said = Pick<DailyGem, 'kind' | 'note' | 'words' | 'text' | 'who' | 'work' | 'say' | 'part' | 'shots'>
/** What is printed for a gem, or null for one with nothing to print (a question never answered, a note of no words). */
function saidOf(row: Row): Said | null {
  const { name, rest } = named(row)
  const shots = shotsIn(row.body)
  const base: Said = { kind: 'own', note: name, words: '', text: '', who: row.who?.trim() ?? '', work: row.medium?.trim() ?? '', say: '', part: '', shots: [] }
  // Its own question: a question note, or a gem with a card asked in your own words. Always asked, so it always looks the same.
  const ask = row.kind === 'question' ? name : /^What does “.*” mean\?$/s.test(row.prompt ?? '') || ['', name, 'What is this?'].includes(flat(row.prompt ?? '')) ? '' : flat(row.prompt ?? '')
  const answer = row.kind === 'question' ? flat(row.answer ?? '') || rest : flat(cardWords(row.prompted ?? '')) || rest
  if (ask && answer) return { ...base, kind: 'question', words: ask, text: answer }
  if (row.kind === 'question') return null
  if (row.kind === 'word') {
    const { term, meaning } = termOf(row.body, row.fields)
    const text = flat(meaning) || rest
    if (term && text) return { ...base, kind: 'word', note: term, words: flat(term), text, say: field(row.fields, 'phonetic'), part: field(row.fields, 'part') }
  }
  if (row.kind === 'quote') {
    const { text, where } = placed(flat(quotedAndOwn(row.body ?? '').quoted) || name, row.passage)
    return text ? { ...base, kind: 'quote', note: name || text, words: text, work: [base.work, base.work && where].filter(Boolean).join(', ') } : null
  }
  if (row.kind === 'passage') {
    const { text, where } = placed(flat(cardWords(row.body ?? '')), row.passage)
    return text ? { ...base, kind: 'passage', words: base.work || flat(ownTitle(row.title, row.body)), text, say: where } : null
  }
  // A picture with a few words to it is the picture; words with pictures among them are your words.
  if (shots.length && (name + rest).length < 160) return { ...base, kind: 'picture', note: name || 'A picture', words: name, text: rest, shots: shots.slice(0, 1) }
  return name ? { ...base, words: name, text: rest, shots: shots.slice(0, 3) } : null
}

/** Whether a gem may still be shown: not deleted, made private or put away since it was picked. */
export const stillGem = (db: DatabaseSync, id: string): boolean => !!db.prepare(`select 1 ${FROM} and id = ?`).get(id)

const nthOf = (db: DatabaseSync, row: Row): number =>
  (db.prepare(row.gem ? 'select count(*) as n from captures where remembered_at is not null and (remembered_at < ? or (remembered_at = ? and id <= ?))'
    : "select count(*) as n from captures where kind = 'question' and remembered_at is null and (captured_at < ? or (captured_at = ? and id <= ?))").get(row.made, row.made, row.id) as { n: number }).n

/** Everything printed on one gem's stamp, read now. Null once it is no gem. */
export function gemSaid(db: DatabaseSync, id: string, today = dayKey()): DailyGem | null {
  const row = db.prepare(`${SELECT} and id = ?`).get(id) as Row | undefined
  const said = row && saidOf(row)
  if (!row || !said) return null
  // A day it was shown or opened after the day it was made, before today: a day counts once.
  const madeOn = dayKey(row.made)
  const seen = (db.prepare(`select count(*) as n from (select day from shown_days where id = ? and day > ? and day < ? union select day from note_open_days where id = ? and day > ? and day < ?)`)
    .get(id, madeOn, today, id, madeOn, today) as { n: number }).n
  const tag = /(?:^|\s)#([\p{L}][\p{L}\p{N}_-]*)/u.exec(cardWords(row.body ?? ''))?.[1]
  return { id, ...said, nth: nthOf(db, row), asked: !row.gem, made: row.made, seen, from: row.folder ?? tag ?? '' }
}

/**
 * Today's gem: the one given already, or one picked now and kept as today's. Null with nothing to bring back today.
 * `idsOf`: the notes a day's Feed key stands for (book-feed.ts), for the days before showings were kept.
 */
export function dailyGem(db: DatabaseSync, today = dayKey(), idsOf: (key: string) => string[] = () => []): DailyGem | null {
  const given = db.prepare('select id from daily_gems where day = ?').get(today) as { id: string } | undefined
  if (given) return gemSaid(db, given.id, today)
  const week = db.prepare('select id, look from daily_gems where day > ? and day < ?').all(dayKey(dayjs(today).subtract(REST, 'day')), today) as { id: string; look: string }[]
  const rested = new Set(week.map((one) => one.id))
  const worn = new Set(week.map((one) => one.look))
  // Made before today: with one gem, it comes the morning after.
  const all = (db.prepare(SELECT).all() as Row[]).filter((row) => dayKey(row.made) < today && !rested.has(row.id))
  const seen = lastShown(db, today, idsOf)
  for (const { id, day } of db.prepare('select id, max(day) as day from note_open_days where day < ? group by id').all(today) as { id: string; day: string }[]) if (day > (seen.get(id) ?? '')) seen.set(id, day)
  all.sort((a, b) => (seen.get(a.id) ?? '').localeCompare(seen.get(b.id) ?? '') || a.made.localeCompare(b.made) || a.id.localeCompare(b.id))
  const last = db.prepare('select question from daily_gems where day < ? order by day desc limit 1').get(today) as { question: number } | undefined
  // The first that fits, and the first of each lesser fit on the way: another kind than its turn, a look seen this week.
  let best: { row: Row; said: Said; look: string; miss: number } | null = null
  for (const row of all) {
    const said = unfinished(row.body) ? null : saidOf(row)
    if (!said) continue
    const look = lookOf(said.kind, row.id, said.shots[0]?.src)
    const miss = (last && (said.kind === 'question') === !!last.question ? 1 : 0) + (worn.has(look) ? 2 : 0)
    if (!best || miss < best.miss) best = { row, said, look, miss }
    if (!best.miss) break
  }
  if (!best) return null
  db.prepare('insert into daily_gems (day, id, look, question) values (?, ?, ?, ?)').run(today, best.row.id, best.look, best.said.kind === 'question' ? 1 : 0)
  return gemSaid(db, best.row.id, today)
}

/** Today's row as it stands: whether it came, and whether it still waits at the edge. */
export const dailyState = (db: DatabaseSync, today = dayKey()): { id: string; waits: boolean } | null => {
  const row = db.prepare('select id, waits from daily_gems where day = ?').get(today) as { id: string; waits: number } | undefined
  return row ? { id: row.id, waits: !!row.waits } : null
}
export const dailyWaits = (db: DatabaseSync, waits: boolean, today = dayKey()): void => void db.prepare('update daily_gems set waits = ? where day = ?').run(waits ? 1 : 0, today)

/** A gem's mark as it was, to put back: its moment, its mode, and its card where it had one never reviewed. */
export type Stopped = { at: string; mode: string | null; card: Record<string, string | number | null> | null }
/**
 * “Stop remembering” from the stamp: the mark comes off, and a card never reviewed goes with it. Nothing you wrote is
 * touched. What it was is given back, and put back exactly: made again by “Remember”, it would be a new gem of today.
 */
export function stopGem(db: DatabaseSync, id: string): Stopped | null {
  const was = db.prepare(`select remembered_at as at, mode from captures where id = ? and ${GEM_NOTE}`).get(id) as { at: string; mode: string | null } | undefined
  if (!was) return null
  const card = db.prepare("select * from nuggets where tier = 'card' and capture_id = ? and line_of is null and state is null limit 1").get(id) as Stopped['card'] | undefined
  if (card) db.prepare('delete from nuggets where id = ?').run(card.id)
  db.prepare('update captures set remembered_at = null, mode = null where id = ?').run(id)
  return { ...was, card: card ?? null }
}
export function unstopGem(db: DatabaseSync, id: string, was: Stopped): void {
  db.prepare('update captures set remembered_at = ?, mode = ? where id = ? and remembered_at is null').run(was.at, was.mode, id)
  if (!was.card) return
  const names = Object.keys(was.card)
  db.prepare(`insert or ignore into nuggets (${names.join(', ')}) values (${names.map(() => '?').join(', ')})`).run(...Object.values(was.card))
}
