import type { DatabaseSync } from 'node:sqlite'
import { readKept, stillBase, textOf, wordsOf, type SavedWords } from './kept-words.ts'

/**
 * One save of words, for every editor that is not a note's (a note's is captures.ts `saveOne` and haligtree.ts
 * `item:save`, which ask the same question in their own write): a day's page, a week's or a month's, a task's
 * description. (docs/adr/0007-every-save-says-what-it-last-saw.md)
 *
 * Every save says the words it was made from. They are written only while those are still what is stored: anything
 * written since (the same page open in the other window or pane, a merge, an undo) is never written over. The editor
 * is answered with what is there now, and folds its own words in or keeps them in the page's history
 * (lib/same-words.ts). A save that does not say what it last saw is refused outright: no editor writes blind.
 *
 * Main's database calls are synchronous, so the look and the write here are one step: nothing lands between them.
 */

/** Where one kind of writing is kept: its table, the column naming its row, the column holding its words. */
export type Place = { table: string; key: string; column: string }

/** Every kind of writing an editor saves, by the name an editor gives it (lib/same-words.ts `WordsTable`). */
export const PLACES = {
  captures: { table: 'captures', key: 'id', column: 'body' },
  nuggets: { table: 'nuggets', key: 'id', column: 'body' },
  day: { table: 'day_pages', key: 'day', column: 'body' },
  period: { table: 'period_pages', key: 'period', column: 'body' },
  tasks: { table: 'tasks', key: 'id', column: 'notes' }
} as const satisfies Record<string, Place>
export type PlaceName = keyof typeof PLACES

/** A place named by an editor, or captures for a name that is none of them. */
export const placeOf = (name: unknown): Place => PLACES[(Object.hasOwn(PLACES, String(name)) ? name : 'captures') as PlaceName]

/**
 * The row of `versions` a kind of writing keeps its history under: a note's own id; a day's page `day:` and its
 * date, a week's or month's `period:` and its name, a task's description `task:` and its id.
 */
export const versionKey = (name: unknown, id: string): string =>
  name === 'day' ? `day:${id.replace(/^day:/, '')}` : name === 'period' ? `period:${id.replace(/^period:/, '')}` : name === 'tasks' ? `task:${id.replace(/^task:/, '')}` : id

/** The answer to a save: written, or refused because the words moved on, with what is there now. */
export type WordsAnswer = { saved: true } | { conflict: true; body: unknown }

/** Whether what is stored at `id` is still `base`: asked of the database first, where the words lie, then exactly. */
export function stillThere(db: DatabaseSync, place: Place, id: string, base: Uint8Array | string): boolean {
  const row = db.prepare(`select ${place.column} is cast(? as text) as same, ${place.column} as body from ${place.table} where ${place.key} = ?`).get(base, id) as { same: number; body: string | null } | undefined
  return !!row?.same || stillBase(row?.body ?? null, base)
}

/**
 * Write `patch`'s words (`body` and `base`, or an editor's bytes `words` and `wordsBase`) to `id` in `place` through
 * `write`, which is handed the words as kept (JSON text) and does the caller's own write (a page emptied goes, a
 * description is set). A `base` of null is "nothing there yet". Without a base, it throws.
 */
export function saveWords(db: DatabaseSync, place: Place, id: string, patch: SavedWords, write: (text: string) => void): WordsAnswer {
  const { kept, base } = wordsOf(patch, false)
  if (kept === null) return { saved: true }
  if (base === null) throw new Error(`A save of ${place.table} words must say what it last saw (a base)`)
  if (!stillThere(db, place, id, base)) {
    const row = db.prepare(`select ${place.column} as body from ${place.table} where ${place.key} = ?`).get(id) as { body: string | null } | undefined
    return { conflict: true, body: readKept(row?.body ?? null) }
  }
  write(textOf(kept))
  return { saved: true }
}
