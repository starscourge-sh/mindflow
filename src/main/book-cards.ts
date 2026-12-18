import type { DatabaseSync } from 'node:sqlite'
import { withoutStickers } from './first-pictures'
import { occlusionOf } from './occlusion'
import { cardWords } from './card-words'
import { LEECH_AT, thingsIn } from './study'
import { tagsIn } from './tag-words'
import { EXAMPLE_TAG } from './name'

/**
 * The card browser's cards (haligtree.ts `cards:all`), as rows of a list. No Electron in it: the whole list is read on
 * the reading thread (reader-jobs.ts `cards`), and main reads again only the few cards written since.
 */

export type CardRead = { id: string; prompt: string; title: string | null; body: string | null; state: string | null; dueAt: string | null; createdAt: string; suspended: number; medium: string | null; passage: string | null; deck: string | null; lineOf: string | null; fields: string | null }
export const CARD_READ = `select id, prompt, title, body, state, due_at as dueAt, created_at as createdAt, suspended, medium, passage, deck, line_of as lineOf, fields from nuggets
      where coalesce(prompt, '') != '' and archived_at is null and binned_at is null and superseded_by is null`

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
    id: row.id, prompt: row.prompt, title: row.title ?? '', answer: `${pictured ? 'Picture · ' : ''}${answer.replace(/\s+/g, ' ').trim()}`.replace(/ · $/, '').slice(0, 240),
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

/** Every card, read whole: 30,000 cards and 100,000 reviews took about 500 ms, too long for main. */
export function everyCard(db: DatabaseSync): CardListed[] {
  // Known (remembered across 15 days or more) and the seconds a card takes, each review counted as 60 at most.
  const known = new Set((db.prepare(`select distinct item_id as id from (select item_id, grade, julianday(reviewed_at) - julianday(lag(reviewed_at) over (partition by item_id order by reviewed_at)) gap from review_log) where grade > 1 and gap >= 15`).all() as { id: string }[]).map((row) => row.id))
  const pace = new Map((db.prepare('select item_id as id, avg(min(ms, 60000)) ms, count(ms) n from review_log where ms is not null group by item_id').all() as { id: string; ms: number; n: number }[]).filter((row) => row.n >= 2).map((row) => [row.id, Math.round(row.ms / 1000)]))
  // Forgotten after being learnt: each Again on a card seen before.
  const lapses = new Map((db.prepare('select item_id as id, count(*) n from review_log where grade = 1 and first = 0 group by item_id').all() as { id: string; n: number }[]).map((row) => [row.id, row.n]))
  return (db.prepare(CARD_READ).all() as CardRead[]).map((row) => cardOfRow(row, known.has(row.id), pace.get(row.id) ?? null, lapses.get(row.id) ?? 0))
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
