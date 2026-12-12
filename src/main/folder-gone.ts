import type { DatabaseSync } from 'node:sqlite'

/**
 * A folder deleted while what it holds stays: everything in it moves up a level, and Undo puts back the folder and
 * every one of its things as they stood. Every row that names the folder is counted, of every kind (pages, gems,
 * decks, notes, tasks, calendars) and in every state (archived, in the Bin, replaced by a newer copy), so a thing
 * in the Bin that is restored after the Undo goes back into the folder too. The folder comes back whole: the same
 * id, its own row as it was (icon, colour, cover, star, archived, the folder it sat in) and its place in the list.
 */
export type FolderGone = {
  /** The folder's own row, every column. */
  row: Record<string, unknown>
  /** Its place among the folders (note_order), when it had one. */
  position: number | null
  /** Each table's rows that were in it; a note's status too, as filing changes it. */
  held: { table: (typeof TABLES)[number]; id: string; status?: string }[]
  /** Folders that were inside it. */
  subs: string[]
}

const TABLES = ['nuggets', 'captures', 'tasks', 'calendars'] as const
const LIST = 'folders'

const has = (db: DatabaseSync, table: string): boolean => !!db.prepare("select 1 from sqlite_master where type = 'table' and name = ?").get(table)

/** Takes the folder away (one write: the caller holds it in `atomically`); what it held moves up into the folder that held it (or to the top). Null when there was no such folder. */
export function removeFolder(db: DatabaseSync, id: string): FolderGone | null {
  const row = db.prepare('select * from note_groups where id = ? and list = ?').get(id, LIST) as Record<string, unknown> | undefined
  if (!row) return null
  const parent = (row.parent_id as string | null) ?? null
  const position = (db.prepare('select position from note_order where list = ? and id = ?').get(LIST, 'g:' + id) as { position: number } | undefined)?.position ?? null
  const held: FolderGone['held'] = []
  for (const table of TABLES) {
    if (!has(db, table)) continue
    const rows = db.prepare(`select id${table === 'captures' ? ', status' : ''} from ${table} where folder_id = ?`).all(id) as { id: string; status?: string }[]
    for (const one of rows) held.push({ table, id: one.id, ...(one.status !== undefined ? { status: one.status } : {}) })
  }
  const subs = (db.prepare('select id from note_groups where parent_id = ?').all(id) as { id: string }[]).map((one) => one.id)
  for (const table of TABLES) if (has(db, table)) db.prepare(`update ${table} set folder_id = ? where folder_id = ?`).run(parent, id)
  // Out of every folder, a filed note is in the Inbox again; only the ones this folder held.
  if (!parent) for (const one of held) if (one.table === 'captures' && one.status === 'filed') db.prepare("update captures set status = 'open' where id = ? and status = 'filed'").run(one.id)
  db.prepare('update note_groups set parent_id = ? where parent_id = ?').run(parent, id)
  db.prepare('delete from note_groups where id = ?').run(id)
  return { row, position, held, subs }
}

/** The Undo of `removeFolder`: the folder as it was, in its place, and each thing it held back in it, as it stood. */
export function restoreFolder(db: DatabaseSync, was: FolderGone): boolean {
  const id = was.row.id as string
  const columns = Object.keys(was.row)
  db.prepare(`insert or replace into note_groups (${columns.join(', ')}) values (${columns.map(() => '?').join(', ')})`).run(...(columns.map((name) => was.row[name]) as never[]))
  if (was.position !== null && !db.prepare('select 1 from note_order where list = ? and id = ?').get(LIST, 'g:' + id))
    db.prepare('insert into note_order (list, id, position) values (?, ?, ?)').run(LIST, 'g:' + id, was.position)
  for (const sub of was.subs) db.prepare('update note_groups set parent_id = ? where id = ?').run(id, sub)
  for (const one of was.held) {
    if (!has(db, one.table)) continue
    db.prepare(`update ${one.table} set folder_id = ? where id = ?`).run(id, one.id)
    // A note is put back to where it stood, unless it moved on since (into the Bin, out to a gem): only the status
    // the deletion itself gave it is taken back.
    if (one.table === 'captures' && one.status === 'filed') db.prepare("update captures set status = 'filed' where id = ? and status = 'open'").run(one.id)
  }
  return true
}
