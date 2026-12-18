import type { DatabaseSync } from 'node:sqlite'

/**
 * One level of a shared deck under its top: a deck holding cards, or a deck above ones that do. AnKing keeps every
 * card in its deepest decks (AnKingMed::Step1::Cardio::Pharmacology), so Step1 and Step1::Cardio hold none of their
 * own: each still gets a row, counting everything under it, so the Decks page draws the tree and not 384 flat rows.
 */
export type Topic = { deck: string; label: string; cards: number; held: number; due: number; fresh: number }
export type Shelf = { name: string; cover: string | null; sample: string; pictures: number; cards: number; fresh: number; due: number; held: number; shown: boolean; topics: Topic[] }

type Own = { deck: string; cards: number; held: number; fresh: number; due: number; shown: number }
const PICTURE = /!\[[^\]]*\]\(((?:haligtree|mindflow):\/\/assets\/[^)\s]+)\)/

/**
 * Every shared deck on its shelf, in the order it came in: its cover (its first picture), how many cards are new, due
 * and held, and every level under its top, each counted over all the decks beneath it. Counted by SQLite by deck,
 * never card by card: 30,000 cards in 411 decks is three grouped reads.
 */
export function decksList(db: DatabaseSync, at: string): Shelf[] {
  const live = 'deck is not null and binned_at is null and archived_at is null'
  // A held card counts only as held; one paused counts as neither new nor due (as Review asks them).
  const own = db.prepare(`select deck, count(*) cards, coalesce(sum(held != 0), 0) held,
      coalesce(sum(held = 0 and suspended = 0 and coalesce(state, '') = ''), 0) fresh,
      coalesce(sum(held = 0 and suspended = 0 and coalesce(state, '') != '' and due_at is not null and due_at <= ?), 0) due,
      max(tier != 'deck') shown, min(created_at) first, min(rowid) firstRow
    from nuggets where ${live} group by deck order by first, firstRow`).all(at) as Own[]
  const shelves = new Map<string, Shelf>()
  const topics = new Map<string, Topic>()
  const topOf = (deck: string): string => deck.split('::')[0].trim()
  for (const row of own) {
    const parts = row.deck.split('::')
    const top = parts[0].trim()
    const shelf = shelves.get(top) ?? { name: top, cover: null, sample: '', pictures: 0, cards: 0, fresh: 0, due: 0, held: 0, shown: false, topics: [] }
    shelves.set(top, shelf)
    shelf.cards += row.cards
    shelf.held += row.held
    shelf.fresh += row.fresh
    shelf.due += row.due
    if (row.shown) shelf.shown = true
    // Cards kept in the top deck itself: a row of their own, as before. Every other deck adds itself to each level
    // above it, down to itself, each level named as the deck stores it so studying a level takes everything under it.
    const levels = parts.length === 1 ? [row.deck] : parts.slice(1).map((_, at) => parts.slice(0, at + 2).join('::'))
    for (const deck of levels) {
      let topic = topics.get(deck)
      if (!topic) {
        const label = parts.length === 1 ? top : deck.split('::').pop()!.trim() || top
        topics.set(deck, (topic = { deck, label, cards: 0, held: 0, due: 0, fresh: 0 }))
        shelf.topics.push(topic)
      }
      topic.cards += row.cards
      topic.held += row.held
      topic.fresh += row.fresh
      topic.due += row.due
    }
  }
  // Pictures: only the cards that hold one are read, in the order they came in; a shelf's first is its cover.
  for (const row of db.prepare(`select deck, prompt from nuggets where ${live} and prompt like '%://assets/%' order by created_at, rowid`).all() as { deck: string; prompt: string }[]) {
    const shelf = shelves.get(topOf(row.deck))
    const picture = PICTURE.exec(row.prompt)?.[1] ?? null
    if (!shelf || !picture) continue
    shelf.cover ??= picture
    shelf.pictures += 1
  }
  // A deck with no pictures shows its first question as its cover, as a card would ask it: each deck's first worded
  // question, the earliest deck's first.
  for (const row of db.prepare(`select deck, prompt, min(created_at) first from nuggets where ${live} and trim(coalesce(prompt, '')) != '' and prompt not glob '![[]*](*)' group by deck order by first`).all() as { deck: string; prompt: string }[]) {
    const shelf = shelves.get(topOf(row.deck))
    if (shelf && !shelf.sample) shelf.sample = row.prompt.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\s+/g, ' ').trim().slice(0, 80)
  }
  return [...shelves.values()]
}
