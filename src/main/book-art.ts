import type { DatabaseSync } from 'node:sqlite'
import { cardWords } from './card-words'
import { deckAndUp } from './deck-up'
import { firstPicture } from './first-pictures'
import { STORED_PICTURE } from './media-words'
import { tagsIn } from './tag-words'

/**
 * The pictures study cards are printed with (lib/card-art.ts picks by them): for each deck one of its own cards'
 * pictures, for each card the first picture of the note it was made from, and any the person chose. Read on the reading
 * thread, once as cards are first shown and again after something changes. No Electron in it.
 *
 * A picture with parts covered is never one of them: engraved on another card, it would show what is hidden there. Nor
 * is a private note's.
 */
export type CardArt = {
  /** A deck's picture, by its tag, or by a shared deck's name ("Biology::Cells"): each deck and all it is inside. */
  decks: Record<string, string>
  /** The picture of the note a card came from, by the card. */
  notes: Record<string, string>
  /** Chosen by hand ("Choose picture…"): by the card, and by the deck's tag. A stored picture's address, or `~` for the deck's pattern. */
  cards: Record<string, string>
  chosen: Record<string, string>
}

type Row = { id: string; prompt: string; title: string | null; body: string | null; deck: string | null }
const LIVE = 'archived_at is null and binned_at is null and superseded_by is null'
const HELD = "like '%://assets/%'"

export function cardArt(db: DatabaseSync): CardArt {
  const decks: Record<string, string> = {}
  for (const row of db.prepare(`select id, prompt, title, body, deck from nuggets where coalesce(prompt, '') != '' and ${LIVE} and private = 0 and (prompt ${HELD} or body ${HELD}) and coalesce(fields, '') not like '%"occlusion"%' order by created_at, rowid`).iterate() as Iterable<Row>) {
    const src = STORED_PICTURE.exec(row.prompt)?.[0] ?? firstPicture(row.body ?? '')
    if (!src) continue
    const names = row.deck ? [row.deck] : tagsIn(`${row.title ?? ''} ${row.prompt} ${cardWords(row.body ?? 'null')}`)
    for (const one of names.flatMap(deckAndUp)) decks[one] ??= src
  }
  const notes: Record<string, string> = {}
  const read = new Map<string, string>()
  for (const row of db.prepare(`select n.id, n.capture_id as note, c.body from nuggets n join captures c on c.id = n.capture_id where coalesce(n.prompt, '') != '' and n.${LIVE.replaceAll(' and ', ' and n.')} and c.private = 0 and c.body ${HELD}`).iterate() as Iterable<{ id: string; note: string; body: string }>) {
    const src = read.get(row.note) ?? firstPicture(row.body) ?? ''
    read.set(row.note, src)
    if (src) notes[row.id] = src
  }
  const cards = Object.fromEntries((db.prepare(`select id, json_extract(fields, '$.art') as art from nuggets where fields like '%"art":"%'`).all() as { id: string; art: string | null }[]).filter((row) => row.art).map((row) => [row.id, row.art!]))
  const chosen = Object.fromEntries((db.prepare('select tag, art from tag_meta where art is not null').all() as { tag: string; art: string }[]).map((row) => [row.tag, row.art]))
  return { decks, notes, cards, chosen }
}

/** Every picture on a deck's cards (and the decks' inside it), once each, to choose from; covered ones left out. */
export function deckPictures(db: DatabaseSync, name: string, shared: boolean): string[] {
  const rows = db.prepare(`select prompt, title, body, deck from nuggets where coalesce(prompt, '') != '' and ${LIVE} and (prompt ${HELD} or body ${HELD}) and coalesce(fields, '') not like '%"occlusion"%' ${shared ? "and (deck = ?1 or deck like ?1 || '::%')" : 'and ?1 is not null'} order by created_at, rowid`).all(name) as Row[]
  const found = new Set<string>()
  for (const row of rows) {
    if (!shared && !tagsIn(`${row.title ?? ''} ${row.prompt} ${cardWords(row.body ?? 'null')}`).some((one) => one === name || one.startsWith(`${name}-`))) continue
    const src = STORED_PICTURE.exec(row.prompt)?.[0] ?? firstPicture(row.body ?? '')
    if (src) found.add(src)
  }
  return [...found]
}
