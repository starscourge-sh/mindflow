import { useEffect, useSyncExternalStore } from 'react'
import type { CardArt } from '../../../main/book-art'
import { deckAndUp } from '../../../main/deck-up'
import type { Print } from '@/components/haligtree/print'
import { call } from './haligtree'
import { lookOf } from './pictures'

/**
 * Which picture a study card wears, and where. Which, the first there is: the picture on the card itself, in its own
 * colours; on the answer's side, the picture of the note it came from; one of its deck's pictures, engraved in the ink of
 * its words; a pattern drawn from the deck's name. “Choose picture…” overrules it, for a card or for a deck. Where: a
 * picture about 1.7 times as wide as it is tall, or wider, across the top; any other on the right.
 */

let art: CardArt | null = null
let read = 0
let asking = false
/** Asked for while a read was under way, which may have looked before the change: read once more after it. */
let andAgain = false
const hearing = new Set<() => void>()
/** The decks' and notes' pictures read (again): asked for once the page is drawn, never on the way to a first card. */
export function artAgain(): void {
  if (asking) return void (andAgain = true)
  asking = true
  andAgain = false
  void call<CardArt>('cards:art').then((found) => {
    if (JSON.stringify(found) !== JSON.stringify(art)) art = found
    read = Date.now()
    hearing.forEach((one) => one())
  }, () => undefined).finally(() => {
    asking = false
    if (andAgain) artAgain()
  })
}
/** Read again when cards are come back to after this long, so a deck's new picture is found without asking at each grade. */
const FRESH = 60_000
/** What there is to choose from; null until it is known, and a card's picture is then left blank, never a wrong one. */
export function useCardArt(): CardArt | null {
  useEffect(() => {
    if (art && Date.now() - read < FRESH) return
    const soon = requestIdleCallback(artAgain, { timeout: 400 })
    return () => cancelIdleCallback(soon)
  }, [])
  return useSyncExternalStore((told) => (hearing.add(told), () => void hearing.delete(told)), () => art)
}

/** What a card's picture is chosen by. */
export type Worn = { id: string; tags: string[]; /** The shared deck it came in, by its own name. */ shared?: string | null; /** Its own picture. */ picture?: string | null; source?: string | null }

/** The name a card's pattern is drawn from: its deck's, else its book's. */
export const patternOf = ({ tags, shared, source }: Worn): { name: string } => ({ name: shared || tags[0] || source || 'Haligtree' })

/** The print on each side of a card that shows no picture of its own there; null until known. */
export function printsOf(card: Worn, from: CardArt | null): { front: Print | null; back: Print | null } {
  if (!from) return { front: null, back: null }
  const pattern = patternOf(card)
  const own = from.cards[card.id]
  if (own) {
    const one = own === '~' ? pattern : { src: own }
    return { front: one, back: one }
  }
  const decks = (card.shared ? [card.shared] : card.tags).flatMap(deckAndUp)
  const chosen = [...card.tags.flatMap(deckAndUp), ...decks].map((one) => from.chosen[one]).find(Boolean)
  const src = chosen ?? decks.map((one) => from.decks[one]).find(Boolean)
  // The card's own picture, when it is its answer, is never engraved on its question.
  const front: Print = src && src !== '~' && src !== card.picture ? { src, or: chosen ? undefined : pattern.name } : pattern
  const note = from.notes[card.id]
  return { front, back: note && !from.chosen[card.tags[0]] ? { src: note, or: pattern.name } : front }
}

/** Whether a picture lies across the top of its card. One not measured yet stands on the right, as most do. */
export const WIDE = 1.7
export function lies(src: string): boolean {
  const look = lookOf(src.replace(/^mindflow:/, 'haligtree:'))
  return !!look && look[0] / look[1] >= WIDE
}
