import type { DatabaseSync } from 'node:sqlite'
import { cardWords } from './card-words.ts'
import { tagsIn } from './tag-words.ts'

export type DeckNamed = { kind: 'deck' | 'none' | 'gone'; name: string }

/** The one deck a card stands in: a shared deck by its top name, one of yours by the deck you made for it, or else by its first tag. A deleted card is `gone`. */
export function deckNamer(db: DatabaseSync): (item: string) => DeckNamed {
  const made = new Set((db.prepare('select tag from tag_meta where deck = 1').all() as { tag: string }[]).map((one) => one.tag))
  const cardRow = db.prepare('select deck, title, prompt, case when deck is null then body end as body from nuggets where id = ? and binned_at is null')
  return (item) => {
    const card = cardRow.get(item) as { deck: string | null; title: string | null; prompt: string | null; body: string | null } | undefined
    if (!card) return { kind: 'gone', name: '' }
    if (card.deck) return { kind: 'deck', name: card.deck.split('::')[0] }
    const tags = tagsIn(`${card.title ?? ''} ${card.prompt ?? ''} ${cardWords(card.body ?? 'null')}`)
    const name = tags.find((tag) => made.has(tag)) ?? tags[0]
    return name ? { kind: 'deck', name } : { kind: 'none', name: '' }
  }
}
