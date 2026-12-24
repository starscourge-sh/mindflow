import type { DatabaseSync } from 'node:sqlite'

import { itemIntoBin, noteBeforeBin, putBackFromBin } from './before-bin.ts'
import { removeFolder, restoreFolder, type FolderGone } from './folder-gone.ts'

/**
 * “Undo import” (the owner, 24 Dec: an import had no Undo, so a first one was sent into a trial book to be safe). The
 * last import's own list, kept in the book: every note, card and task it made, and the folders it had to make. Undone,
 * they go to the Bin, which gives any of them back as it does everything, and the folders it made go once nothing is
 * left in them. What the person has worked on since stays: its words changed, a thought written under it, a card
 * answered. “Put them back” is the same list the other way.
 */
export const importUndoTables = (db: DatabaseSync): void => db.exec(`
  create table if not exists last_import (one integer primary key check (one = 1), said text not null, undone integer not null default 0, folders text not null default '[]', gone text);
  create table if not exists last_import_made (id text primary key, kind text not null, stamp text not null, taken integer not null default 0)`)

/** How a thing stands, by what a person does to it: its last edit, the thoughts under it, the times it was answered. */
const STAMP = {
  captures: `coalesce(t.edited_at, '') || '|' || (select count(*) from glosses g where g.item_id = t.id)`,
  nuggets: `coalesce(t.updated_at, '') || '|' || (select count(*) from glosses g where g.item_id = t.id) || '|' || (select count(*) from review_log r where r.item_id = t.id)`,
  tasks: `t.title || '|' || t.status || '|' || coalesce(t.due_at, '')`
} as const
type Table = keyof typeof STAMP
const TABLES = Object.keys(STAMP) as Table[]
const BINNED = { captures: "t.status = 'discarded'", nuggets: 't.binned_at is not null', tasks: "t.status = 'dropped'" } as const

/** A binned note's source, so the same file brought in again is new, not “already here” in the Bin. */
const AWAY = 'undone:'

/** What an import made, kept as the one that can be undone; `said` is its closing card's own words, to show it again. */
export function keepImport(db: DatabaseSync, said: unknown, ids: readonly string[], folders: readonly string[]): boolean {
  if (!ids.length) return false
  db.exec('delete from last_import; delete from last_import_made')
  const list = JSON.stringify(ids)
  // A line that came in as a to-do is a task as well as its note: both go.
  db.prepare(`insert or ignore into last_import_made (id, kind, stamp) select t.id, 'tasks', ${STAMP.tasks} from tasks t where t.origin_capture_id in (select value from json_each(?))`).run(list)
  for (const table of ['captures', 'nuggets'] as const)
    db.prepare(`insert or ignore into last_import_made (id, kind, stamp) select t.id, '${table}', ${STAMP[table]} from ${table} t where t.id in (select value from json_each(?))`).run(list)
  db.prepare('insert into last_import (one, said, folders) values (1, ?, ?)').run(JSON.stringify(said), JSON.stringify(folders))
  return true
}

/** The last import as its card said it, and whether it stands undone; null when there was none. */
export function lastImport(db: DatabaseSync): { said: unknown; undone: boolean; taken: number } | null {
  const row = db.prepare('select said, undone from last_import').get() as { said: string; undone: number } | undefined
  return row ? { said: JSON.parse(row.said), undone: !!row.undone, taken: taken(db) } : null
}
/** How many of what the card counted (its notes and cards, not the task beside a to-do's note) went to the Bin. */
const taken = (db: DatabaseSync): number => (db.prepare("select count(*) as n from last_import_made where taken = 1 and kind != 'tasks'").get() as { n: number }).n

/** To the Bin (one write: the caller holds it in `atomically`). How many went, and how many were changed since and stay. */
export function undoImport(db: DatabaseSync): { gone: number; stayed: number } | null {
  const row = db.prepare('select folders from last_import where undone = 0').get() as { folders: string } | undefined
  if (!row) return null
  let stayed = 0
  for (const table of TABLES) {
    const there = db.prepare(`select t.id, m.stamp = ${STAMP[table]} as same from last_import_made m join ${table} t on t.id = m.id where m.kind = '${table}' and not ${BINNED[table]}`).all() as { id: string; same: number }[]
    const mark = db.prepare('update last_import_made set taken = 1 where id = ?')
    const away = table === 'tasks' ? null : db.prepare(`update ${table} set source = '${AWAY}' || source where id = ? and source is not null`)
    for (const one of there) {
      if (!one.same) {
        if (table !== 'tasks') stayed += 1
        continue
      }
      if (table === 'nuggets') itemIntoBin(db, one.id)
      else {
        noteBeforeBin(db, table === 'captures' ? 'capture' : 'task', one.id)
        db.prepare(table === 'captures' ? "update captures set status = 'discarded' where id = ?" : "update tasks set status = 'dropped', completed_at = null where id = ?").run(one.id)
      }
      away?.run(one.id)
      mark.run(one.id)
    }
  }
  // The folders it made, innermost first, each only once nothing outside the Bin is in it.
  const gone: FolderGone[] = []
  for (const id of (JSON.parse(row.folders) as string[]).reverse()) {
    const held = db.prepare(`select 1 from note_groups where parent_id = :id
      union all select 1 from captures t where t.folder_id = :id and not ${BINNED.captures}
      union all select 1 from nuggets t where t.folder_id = :id and not ${BINNED.nuggets}
      union all select 1 from tasks t where t.folder_id = :id and not ${BINNED.tasks}
      union all select 1 from calendars where folder_id = :id limit 1`).get({ id })
    const was = held ? null : removeFolder(db, id)
    if (was) gone.push(was)
  }
  db.prepare('update last_import set undone = 1, gone = ?').run(JSON.stringify(gone))
  return { gone: taken(db), stayed }
}

/** “Put them back”: the folders, then each thing as it stood. One deleted from the Bin for good meanwhile stays gone. */
export function redoImport(db: DatabaseSync): boolean {
  const row = db.prepare('select gone from last_import where undone = 1').get() as { gone: string | null } | undefined
  if (!row) return false
  for (const was of (JSON.parse(row.gone ?? '[]') as FolderGone[]).reverse()) restoreFolder(db, was)
  for (const one of db.prepare('select id, kind from last_import_made where taken = 1').all() as { id: string; kind: Table }[]) {
    putBackFromBin(db, one.kind === 'captures' ? 'capture' : one.kind === 'tasks' ? 'task' : 'item', one.id)
    sourceBack(db, one.id)
  }
  db.exec('update last_import_made set taken = 0; update last_import set undone = 0, gone = null')
  return true
}

/** Out of the Bin by any way: its source is its own again. */
export function sourceBack(db: DatabaseSync, id: string): void {
  for (const table of ['captures', 'nuggets'] as const)
    db.prepare(`update ${table} set source = substr(source, ${AWAY.length + 1}) where id = ? and source like '${AWAY}%'`).run(id)
}
