import { slips } from '../../../main/near.ts'

/** What the `/` menu needs of an item to find it. */
export interface Findable {
  title: string
  group: string
  hint?: string
  keywords?: string[]
}

/** Lower case, and a curly apostrophe the same as the straight one a person types: `year's` finds Your year’s digest. */
const plain = (text: string): string => text.toLowerCase().replace(/[’‘]/g, "'")
const words = (text: string): string[] => plain(text).split(/\s+/).filter(Boolean)
/** A text's words, and the parts of a joined one: To-do is found by `to-do` and by `do`. */
const parts = (text: string): string[] => words(text).flatMap((word) => [word, ...word.split('-').filter(Boolean)])

/** Every word typed starts some word here, in any order: `row above` finds Insert row above. */
const startsWords = (typed: string[], text: string): boolean => {
  const own = parts(text)
  return typed.every((word) => own.some((that) => that.startsWith(word)))
}

/** Two words one slip of the keys apart (main/near.ts `slips`, the rule every search shares): `dicate` is `dictate`. Short words must match exactly. */
const near = (a: string, b: string): boolean => a.length >= 4 && slips(a, b) <= 1
/** Every word typed is one slip from some word here, or starts it. */
const nearWords = (typed: string[], text: string): boolean => {
  const own = parts(text)
  return typed.every((word) => own.some((that) => that.startsWith(word) || near(word, that) || (word.length >= 5 && near(word, that.slice(0, word.length)))))
}

/**
 * How well an item answers what was typed after `/`, lower first, or null when
 * it does not. Only the starts of words count, so `hr` is not found in "Three".
 */
export function rank(item: Findable, query: string): number | null {
  const term = plain(query.trim()).replace(/\s+/g, ' ')
  if (!term) return 0
  const typed = words(term)
  const title = plain(item.title)
  if (title === term) return 0
  // A name that starts with what was typed, the more of it typed the better: `tab` is Table before Table of contents.
  if (title.startsWith(term)) return 1 + (1 - term.length / title.length) / 2
  if (startsWords(typed, title)) return 2
  // A keyword typed whole, after the names: `hr` is the divider, and `note` is "Link to a note" before Callout.
  if (item.keywords?.some((word) => word === term)) return 3
  if (item.keywords?.some((word) => startsWords(typed, word))) return 4
  if (item.hint && (plain(item.hint).startsWith(term) || startsWords(typed, item.hint))) return 5
  if (startsWords(typed, item.group)) return 6
  // The words found across the name and its keywords together: `embed a note` is "Sync a note here" (its old name), its
  // keyword embed and the name's a note.
  if (startsWords(typed, [item.title, ...(item.keywords ?? [])].join(' '))) return 6.5
  // A slip of the keys still finds it, after everything spelt right.
  if ([item.title, ...(item.keywords ?? [])].some((text) => nearWords(typed, text))) return 7
  return null
}

/** The items that answer, best first, keeping the menu's own order between equals. */
export function findItems<T extends Findable>(items: T[], query: string): T[] {
  return items
    .map((item, at) => ({ item, at, score: rank(item, query) }))
    .filter((found): found is { item: T; at: number; score: number } => found.score !== null)
    .sort((a, b) => a.score - b.score || a.at - b.at)
    .map(({ item }) => item)
}

/** Whether every word typed starts one of this text's words: “memo” names a memo, “ze” does not name “customize”. */
export const names = (query: string, text: string): boolean => startsWords(words(query), text)

/** Whether every word typed stands in this text as it was typed. */
export const spelt = (query: string, text: string): boolean => {
  const own = plain(text)
  return words(query).every((word) => own.includes(word))
}

/**
 * Whether what was typed finds this text, forgiving one slip a word: every word
 * typed is inside it, or starts or is one slip from one of its words. The test
 * every search by name shares (⌘K's actions, Settings, the note pickers).
 */
export const forgives = (query: string, text: string): boolean => spelt(query, text) || nearWords(words(query), text)
