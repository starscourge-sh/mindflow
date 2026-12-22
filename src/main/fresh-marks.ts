import type { DatabaseSync } from 'node:sqlite'
import { AWAY } from './fresh-goals.ts'

/**
 * Highlights put away by Start fresh and brought back from the Archive, whole (the owner, 22 Dec: "archive them"; they
 * were deleted for good before, with the passages kept from them). A highlight has no archived state of its own: its
 * whole row waits in fresh_away, as the Journal's do (fresh-goals.ts), so no reader, Feed, search or count meets it, and
 * goes back as it was: its colour, note, words and place in the book. The passage kept from one is a note, archived as
 * every note is (start-fresh.ts); brought back, it brings its highlight with it (archive.ts).
 */
const KIND = 'highlight'
const OF = `from ${AWAY} a where a.kind = '${KIND}' and a.back_at is null`
const GEM = "json_extract(a.was, '$.gem_id')"
/** One whose passage was deleted for good since goes with it, as a highlight in a book does (the trigger in pdf-highlights.ts). */
const WAITING = `${OF} and (${GEM} is null or exists (select 1 from captures c where c.id = ${GEM}))`

type Row = Record<string, string | number | null>
/** The highlights waiting in one book or article: how many, and how many of them a passage was kept from. */
export type WaitingMarks = { src: string; n: number; kept: number; at: string }

const has = (db: DatabaseSync): boolean => !!db.prepare("select 1 from sqlite_master where type = 'table' and name = 'pdf_highlights'").get()

function putAway(db: DatabaseSync, row: Row, at: string): void {
  db.prepare(`insert or replace into ${AWAY} (kind, id, was, at, back_at) values ('${KIND}', ?, ?, ?, null)`).run(row.id, JSON.stringify(row), at)
  db.prepare('delete from pdf_highlights where id = ?').run(row.id)
}

/** Every highlight, in books and articles alike, put away. Inside Start fresh's transaction. Gives back how many. */
export function putMarksAway(db: DatabaseSync, at: string): number {
  const rows = has(db) ? (db.prepare('select * from pdf_highlights').all() as Row[]) : []
  for (const row of rows) putAway(db, row, at)
  return rows.length
}

/** The highlights of one passage, or of one book, back where they were. Gives back their ids, for Undo. */
export function marksBack(db: DatabaseSync, of: { passage: string } | { src: string }, now: string): string[] {
  const rows = db.prepare(`select a.id, a.was ${WAITING} and ${'passage' in of ? GEM : "json_extract(a.was, '$.src')"} = ?`).all('passage' in of ? of.passage : of.src) as { id: string; was: string }[]
  for (const one of rows) {
    const row = JSON.parse(one.was) as Row
    const names = Object.keys(row)
    db.prepare(`insert or ignore into pdf_highlights (${names.map((name) => `"${name}"`).join(', ')}) values (${names.map(() => '?').join(', ')})`).run(...names.map((name) => row[name]))
    db.prepare(`update ${AWAY} set back_at = ? where kind = '${KIND}' and id = ?`).run(now, one.id)
  }
  return rows.map((one) => one.id)
}

/** Undo of `marksBack`: a highlight put away again, from the same Start fresh. */
export function markAwayAgain(db: DatabaseSync, id: string): void {
  const row = db.prepare('select * from pdf_highlights where id = ?').get(id) as Row | undefined
  const record = db.prepare(`select at from ${AWAY} where kind = '${KIND}' and id = ?`).get(id) as { at: string } | undefined
  if (row && record) putAway(db, row, record.at)
}

/** What waits, book by book, for the Archive page. */
export const marksWaiting = (db: DatabaseSync): WaitingMarks[] =>
  db.prepare(`select json_extract(a.was, '$.src') as src, count(*) as n, count(${GEM}) as kept, max(a.at) as at ${WAITING} group by 1`).all() as WaitingMarks[]

/** The archived passages kept from a book's waiting highlights: they come back with them. */
export const passagesWaiting = (db: DatabaseSync, src: string): string[] =>
  (db.prepare(`select c.id from captures c where c.archived_at is not null and c.status != 'discarded' and c.id in (select ${GEM} ${OF} and json_extract(a.was, '$.src') = ?)`).all(src) as { id: string }[]).map((one) => one.id)

/** Every book or article with a highlight, in sight or put away: its file is kept, or the highlight would come back to nothing. */
export const markedBooks = (db: DatabaseSync): string[] =>
  (db.prepare(`${has(db) ? 'select src from pdf_highlights union ' : ''}select json_extract(a.was, '$.src') as src ${WAITING}`).all() as { src: string }[]).map((one) => one.src)
