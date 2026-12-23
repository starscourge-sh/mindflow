import { num } from '../../../main/dates.ts'
import { TAG_PART, isTagWord } from '../../../main/tag-words.ts'
import { forgives } from './slash-rank.ts'

/**
 * What is typed for a tag, read one way everywhere one is asked for (components/haligtree/tag-picker.tsx: a note's Tags
 * row, a task's, Tidy, the card forms, several rows picked, the "#" list in the words), and the tags offered for it.
 * Pure: test/tag-picks.test.ts reaches it directly.
 */

/** Text as one tag: no "#", lower case, spaces as dashes, only what a tag may hold. */
export const asTag = (text: string): string =>
  Array.from(text.replace(/#/g, '').trimStart().toLowerCase().replace(/\s+/g, '-').replace(new RegExp(`(?!${TAG_PART}).`, 'gsu'), '')).slice(0, 40).join('')

/** Why `text` cannot be kept as it is, in plain words; null when it can. */
export const tagProblem = (text: string): string | null => {
  const raw = text.replace(/#/g, '').trim()
  if (!raw) return null
  const tag = asTag(raw)
  if (!tag) return 'Letters, numbers, emoji, - and _ only'
  if (!isTagWord(tag)) return 'A tag starts with a letter or an emoji'
  if (tag !== raw.toLowerCase().replace(/\s+/g, '-')) return 'Letters, numbers, emoji, - and _ only'
  return null
}

/** Several at once, as in the words: "#rome, food tri" is rome and food, with "tri" still being typed. */
export function readTyped(typed: string): { before: string[]; word: string } {
  const parts = typed.split(/[\s,]+/).map((one) => asTag(one).replace(/-+$/, ''))
  const word = parts.pop() ?? ''
  return { before: [...new Set(parts.filter(isTagWord))], word }
}

type Held = { count: number; /** Tasks waiting in Maybe. */ maybe?: number; /** Done, or dealt with. */ later?: number }
/**
 * What a tag holds, said the same wherever a tag is listed: how many are live; with none, what waits in Maybe; with
 * none of those, what is done. Never a bare 0 over a tag still in use.
 */
export const tagHolds = ({ count, maybe = 0, later = 0 }: Held): string =>
  count || !(maybe || later) ? num(count) : maybe ? `${num(maybe)} in Maybe` : `${num(later)} done`

type Known = Held & { tag: string; color?: string | null; last?: string | null }
/** A row of the picker: a tag in use, or (`make`) the one typed, not used yet. */
export type TagPick = { tag: string; island: 'Used lately' | 'All tags'; /** What it holds (`tagHolds`). */ holds?: string; color?: string | null; make?: boolean }

/** How many “Used lately” names, as the folder picker does. */
const RECENT = 3

/**
 * The rows for `word`, tags already on it (`on`) left out. Nothing typed: the last few written, then the rest, the most
 * used first. Typed: that very tag, those starting with it, then those holding it or a slip of the keys away. A new tag
 * leads when nothing starts with it, so ↵ never swaps "port" for "sport"; else it is the last row, as a new folder is.
 */
export function tagPicks(all: readonly Known[], word: string, on: readonly string[] = [], most = 100): TagPick[] {
  const used = all.filter((one) => !on.includes(one.tag)).sort((a, b) => Number(b.tag === word) - Number(a.tag === word) || b.count - a.count)
  const row = (one: Known, island: TagPick['island'] = 'All tags'): TagPick => ({ tag: one.tag, island, holds: tagHolds(one), color: one.color })
  if (!word) {
    const lately = used.filter((one) => one.last).sort((a, b) => b.last!.localeCompare(a.last!)).slice(0, RECENT)
    return [...lately.map((one) => row(one, 'Used lately')), ...used.filter((one) => !lately.includes(one)).map((one) => row(one))].slice(0, most)
  }
  const starts = used.filter((one) => one.tag.startsWith(word))
  const near = used.filter((one) => !one.tag.startsWith(word) && (one.tag.includes(word) || (word.length >= 4 && forgives(word, one.tag.replace(/[-_/]/g, ' ')))))
  const fresh: TagPick[] = isTagWord(word) && !on.includes(word) && !all.some((one) => one.tag === word) ? [{ tag: word, island: 'All tags', make: true }] : []
  const found = [...starts, ...near].slice(0, most).map((one) => row(one))
  return starts.length ? [...found, ...fresh] : [...fresh, ...found]
}
