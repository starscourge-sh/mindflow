import type { DatabaseSync } from 'node:sqlite'

/**
 * What ⌘K remembers of what you pick in it (Raycast's and Alfred's way): each pick of a note, gem, page, task or action,
 * with the words typed before it. Read two ways:
 *   `used`: how much each thing is picked, every pick counting less as it ages (half as much after 14 days), so what you
 *           reach for this week leads, and last month's habit fades;
 *   `learned`: what was picked after typing these words (or longer words starting with them), so "ke" brings back the
 *           thing you went to after "ke" before.
 * Kept in the book (one per book), read by main for the actions and by the reading thread for the notes it finds.
 */

export type Pick = { key: string; typed: string; at: string }
export type Frecency = { used: Record<string, number>; learned: (typed: string) => Record<string, number> }

/** How many days until a pick counts half. */
const HALF_LIFE_DAYS = 14
/** Picks older than this count for nothing, and are let go. */
const KEEP_DAYS = 120
const DAY = 86_400_000

export const typedKey = (typed: string): string => typed.trim().toLowerCase().replace(/\s+/g, ' ')

/** Laid down with the book. */
export function makePicks(db: DatabaseSync): void {
  db.exec('create table if not exists picks (key text not null, typed text not null default \'\', at text not null)')
  db.exec('create index if not exists picks_by_key on picks(key)')
  // Forget on deletion: each opening lets go of the picks of things deleted for good since (emptied from the Bin, or
  // gone some other way). One in the Bin is only out of sight: search never finds it, and its picks wait for it.
  const gone = (types: string[], table: string): string =>
    `delete from picks where substr(key, 1, instr(key, ':') - 1) in (${types.map((one) => `'${one}'`).join(', ')}) and substr(key, instr(key, ':') + 1) not in (select id from ${table})`
  // A page's picks, kept before every note was one kind (18 Dec), are its note's now: the same id.
  db.exec("update picks set key = 'capture:' || substr(key, 9) where key like 'article:%'")
  // A gem's and a question's picks are their note's since kept things (19 Dec, kept-things.ts rekeyed them).
  for (const [types, table] of [[['capture'], 'captures'], [['goal'], 'nuggets'], [['task'], 'tasks'], [['event'], 'events']] as const)
    try {
      db.exec(gone([...types], table))
    } catch {
      // A table not laid down yet in a brand new book: nothing to forget.
    }
}

/** A pick: counted, and picks too old to count let go. */
export function addPick(db: DatabaseSync, key: string, typed: string): void {
  db.prepare('insert into picks (key, typed, at) values (?, ?, ?)').run(key, typedKey(typed), new Date().toISOString())
  db.prepare('delete from picks where at < ?').run(new Date(Date.now() - KEEP_DAYS * DAY).toISOString())
}

export function readPicks(db: DatabaseSync): Pick[] {
  try {
    return db.prepare('select key, typed, at from picks order by at desc limit 5000').all() as Pick[]
  } catch {
    // A book opened before ⌘K remembered picks, read by a thread that cannot lay the table down.
    return []
  }
}

/** The picks, weighed. */
export function frecency(picks: Pick[], now = Date.now()): Frecency {
  const weigh = (one: Pick): number => 0.5 ** (Math.max(0, now - Date.parse(one.at)) / DAY / HALF_LIFE_DAYS)
  const used: Record<string, number> = {}
  for (const one of picks) used[one.key] = (used[one.key] ?? 0) + weigh(one)
  const learned = (typed: string): Record<string, number> => {
    const words = typedKey(typed)
    const out: Record<string, number> = {}
    if (!words) return out
    for (const one of picks)
      if (one.typed === words || (words.length >= 2 && one.typed.startsWith(words))) out[one.key] = (out[one.key] ?? 0) + weigh(one)
    return out
  }
  return { used, learned }
}
