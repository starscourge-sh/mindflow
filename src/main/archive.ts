import { app, ipcMain } from 'electron'
import { mkdir } from 'fs/promises'
import { join } from 'path'
import type { DatabaseSync } from 'node:sqlite'

import { LABEL, atomically, changed, database, setting } from './captures'
import { backupDir } from './backup'
import { copyBook } from './books'
import { dayKey } from './dates'
import { personKey } from './names'

/**
 * The one Archive (24 Nov 2026). Anything archived (a page, gem, card, note, or a folder with all it holds) is out of
 * sight everywhere but the Archive page, and comes back only from there. A folder archived takes every folder and
 * thing inside it with it, so each reader needs only the thing's own `archived_at`.
 *
 * Every change gives back what each row was (`Was`), so Undo puts exactly those rows back (`restore`).
 */

const AWAY = 'fresh_away'
const now = (): string => new Date().toISOString()
const TITLE = "gem_name(title, body)"

export type Table = 'nuggets' | 'captures' | 'note_groups'
/** One row as it was before a change: put back whole by `restore`. */
export type Was = { t: Table; id: string; archived_at: string | null; archived_was?: string | null; pinned_at?: string | null; remind_at?: string | null; away?: string | null }

export type Thing = { table: 'nuggets' | 'captures'; id: string; type: 'page' | 'gem' | 'question' | 'card' | 'note'; kind: string | null; title: string; at: string; folder: string | null; deck: string | null
  /** Put away on its own by an Inbox run: the folder of Archive it rests in ("Older captures"). */
  rest: string | null }
export type ArchiveFolder = { id: string; name: string; parent: string | null; archived: boolean; icon: string | null; color: string | null; at: string | null }
/** A person or work every one of whose notes is archived: off Sources, here with them (the owner, 13 Dec). */
export type ArchivePerson = { field: 'attribution' | 'medium'; name: string; things: { table: 'nuggets' | 'captures'; id: string }[] }
export type ArchiveList = { folders: ArchiveFolder[]; things: Thing[]; people: ArchivePerson[] }
export type Item = { kind: 'thing'; table: 'nuggets' | 'captures'; id: string } | { kind: 'folder'; id: string } | { kind: 'deck'; name: string } | { kind: 'person'; field: 'attribution' | 'medium'; name: string }

const has = (db: DatabaseSync, table: string): boolean => !!db.prepare("select 1 from sqlite_master where type = 'table' and name = ?").get(table)

/** A folder and every folder inside it, at any depth. */
export const subtree = (db: DatabaseSync, id: string): string[] =>
  (db.prepare("with recursive t(id) as (select ? union select g.id from note_groups g join t on g.parent_id = t.id where g.list = 'folders') select id from t").all(id) as { id: string }[]).map((one) => one.id)

const awayKind = (t: Table): string => (t === 'nuggets' ? 'nugget' : t === 'captures' ? 'capture' : 'folder')

function snapshot(db: DatabaseSync, t: Table, id: string): Was | null {
  const row = (t === 'note_groups'
    ? db.prepare('select archived_at from note_groups where id = ?').get(id)
    : db.prepare(`select archived_at, archived_was, pinned_at, remind_at from ${t} where id = ?`).get(id)) as Omit<Was, 't' | 'id'> | undefined
  if (!row) return null
  const away = has(db, AWAY) ? (db.prepare(`select back_at from ${AWAY} where kind = ? and id = ?`).get(awayKind(t), id) as { back_at: string | null } | undefined) : undefined
  return { t, id, ...row, ...(away ? { away: away.back_at } : {}) }
}

/** Out of sight: a thing's pin and reminder kept for when it comes back. Nothing if it is archived already. */
function archiveRow(db: DatabaseSync, t: Table, id: string, at: string, done: Was[]): void {
  const was = snapshot(db, t, id)
  if (!was || was.archived_at) return
  done.push(was)
  if (t === 'note_groups') db.prepare('update note_groups set archived_at = ? where id = ?').run(at, id)
  else db.prepare(`update ${t} set archived_at = ?, archived_was = json_object('pinned_at', pinned_at, 'remind_at', remind_at), pinned_at = null, remind_at = null where id = ?`).run(at, id)
}

/** Back in sight, its pin and reminder as they were; Start fresh's record of it marked brought back. */
function unarchiveRow(db: DatabaseSync, t: Table, id: string, at: string, done: Was[]): void {
  const was = snapshot(db, t, id)
  if (!was || !was.archived_at) return
  done.push(was)
  if (t === 'note_groups') db.prepare('update note_groups set archived_at = null where id = ?').run(id)
  else {
    const kept = JSON.parse(was.archived_was ?? 'null') as { pinned_at?: string | null; remind_at?: string | null } | null
    db.prepare(`update ${t} set archived_at = null, archived_was = null, pinned_at = coalesce(pinned_at, ?), remind_at = coalesce(remind_at, ?) where id = ?`).run(kept?.pinned_at ?? null, kept?.remind_at ?? null, id)
  }
  if (was.away === null || typeof was.away === 'string') db.prepare(`update ${AWAY} set back_at = ? where kind = ? and id = ?`).run(at, awayKind(t), id)
}

/** The archived folders a thing (or folder) sits in, brought back so it shows where it came from. */
function ancestorsBack(db: DatabaseSync, folder: string | null, at: string, done: Was[]): void {
  const seen = new Set<string>()
  let id = folder
  while (id && !seen.has(id)) {
    seen.add(id)
    unarchiveRow(db, 'note_groups', id, at, done)
    id = (db.prepare('select parent_id as parent from note_groups where id = ?').get(id) as { parent: string | null } | undefined)?.parent ?? null
  }
}

/** Folders archived, each with every folder and thing inside it. Gives back what changed, for Undo. */
export function archiveFolders(ids: string[], at = now()): Was[] {
  const db = database()
  const done: Was[] = []
  atomically(() => {
    for (const id of ids) {
      const inside = subtree(db, id)
      const marks = inside.map(() => '?').join(', ')
      for (const one of inside) archiveRow(db, 'note_groups', one, at, done)
      for (const one of db.prepare(`select id from nuggets where folder_id in (${marks}) and archived_at is null and binned_at is null`).all(...inside) as { id: string }[]) archiveRow(db, 'nuggets', one.id, at, done)
      for (const one of db.prepare(`select id from captures where folder_id in (${marks}) and archived_at is null and status != 'discarded'`).all(...inside) as { id: string }[]) archiveRow(db, 'captures', one.id, at, done)
    }
  })
  changed()
  return done
}

/**
 * Back from the Archive, each where it came from: a thing in its folder (any archived folder round it back too); a
 * folder with every folder and thing inside it; a deck with all its cards. Gives back what changed, for Undo.
 */
export function bringBack(items: Item[]): Was[] {
  const db = database()
  const at = now()
  const done: Was[] = []
  atomically(() => {
    const thing = (table: 'nuggets' | 'captures', id: string): void => {
      unarchiveRow(db, table, id, at, done)
      ancestorsBack(db, (db.prepare(`select folder_id as folder from ${table} where id = ?`).get(id) as { folder: string | null } | undefined)?.folder ?? null, at, done)
    }
    for (const item of items) {
      if (item.kind === 'thing') thing(item.table, item.id)
      else if (item.kind === 'person') {
        for (const one of archivedPeople(db).find((who) => who.field === item.field && personKey(who.name) === personKey(item.name))?.things ?? []) thing(one.table, one.id)
      }
      else if (item.kind === 'deck') {
        for (const one of db.prepare("select id from nuggets where (deck = ? or deck like ? || '::%') and archived_at is not null and binned_at is null").all(item.name, item.name) as { id: string }[]) thing('nuggets', one.id)
      } else {
        const inside = subtree(db, item.id)
        const marks = inside.map(() => '?').join(', ')
        for (const one of inside) unarchiveRow(db, 'note_groups', one, at, done)
        for (const one of db.prepare(`select id from nuggets where folder_id in (${marks}) and archived_at is not null and binned_at is null`).all(...inside) as { id: string }[]) unarchiveRow(db, 'nuggets', one.id, at, done)
        for (const one of db.prepare(`select id from captures where folder_id in (${marks}) and archived_at is not null and status != 'discarded'`).all(...inside) as { id: string }[]) unarchiveRow(db, 'captures', one.id, at, done)
        ancestorsBack(db, (db.prepare('select parent_id as parent from note_groups where id = ?').get(item.id) as { parent: string | null } | undefined)?.parent ?? null, at, done)
      }
    }
  })
  changed()
  return done
}

/** Undo: each row exactly as it was before the change that gave back `was`. */
export function restore(was: Was[]): void {
  const db = database()
  atomically(() => {
    for (const one of [...was].reverse()) {
      if (one.t === 'note_groups') db.prepare('update note_groups set archived_at = ? where id = ?').run(one.archived_at, one.id)
      else db.prepare(`update ${one.t} set archived_at = ?, archived_was = ?, pinned_at = ?, remind_at = ? where id = ?`).run(one.archived_at, one.archived_was ?? null, one.pinned_at ?? null, one.remind_at ?? null, one.id)
      if (one.away !== undefined) db.prepare(`update ${AWAY} set back_at = ? where kind = ? and id = ?`).run(one.away, awayKind(one.t), one.id)
    }
  })
  changed()
}

/** A thing brought back some other way ("Unarchive" on its page): the archived folders round it come back too. */
export function foldersBackFor(table: 'nuggets' | 'captures', id: string): void {
  const db = database()
  const folder = (db.prepare(`select folder_id as folder from ${table} where id = ?`).get(id) as { folder: string | null } | undefined)?.folder ?? null
  ancestorsBack(db, folder, now(), [])
}

/**
 * The people and works whose notes are all archived, read as Sources reads a person's notes (sources.ts `everything`:
 * no tasks, no cards, a kept-from note counted as its gem), so one leaves Sources exactly when it shows here. Each with
 * its archived notes, the name spelt as most of them spell it.
 */
export function archivedPeople(db: DatabaseSync = database()): ArchivePerson[] {
  const out: ArchivePerson[] = []
  for (const field of ['attribution', 'medium'] as const) {
    const named = `coalesce(trim(${field}), '') != ''`
    const notes = (away: boolean): { table: 'nuggets' | 'captures'; id: string; name: string }[] => [
      ...(db.prepare(`select 'captures' as "table", id, ${field} as name from captures where status != 'discarded' and archived_at is ${away ? 'not null' : 'null'}
          and kind not in ('task', 'todo') and id not in (select capture_id from nuggets where capture_id is not null) and ${named}`).all() as { table: 'captures'; id: string; name: string }[]),
      ...(db.prepare(`select 'nuggets' as "table", id, ${field} as name from nuggets where tier != 'card' and binned_at is null and archived_at is ${away ? 'not null' : 'null'}
          ${away ? "and superseded_by is null and tier != 'goal'" : ''} and ${named}`).all() as { table: 'nuggets'; id: string; name: string }[])
    ]
    const live = new Set(notes(false).map((one) => personKey(one.name)))
    const byKey = new Map<string, { table: 'nuggets' | 'captures'; id: string; name: string }[]>()
    for (const one of notes(true)) {
      const key = personKey(one.name)
      // "Unattributed" is a state, not a person (lib/sources.ts UNATTRIBUTED): Sources keeps it as one quiet line.
      if (key && key !== 'unattributed' && !live.has(key)) (byKey.get(key) ?? byKey.set(key, []).get(key)!).push(one)
    }
    for (const list of byKey.values()) {
      const counts = new Map<string, number>()
      for (const one of list) counts.set(one.name.trim(), (counts.get(one.name.trim()) ?? 0) + 1)
      const name = [...counts].sort((a, b) => b[1] - a[1])[0][0]
      out.push({ field, name, things: list.map(({ table, id }) => ({ table, id })) })
    }
  }
  return out.sort((a, b) => a.name.localeCompare(b.name))
}

/** Everything archived, with the folders it came from (archived or not) and the folders round those, for the Archive page. */
export function archiveList(): ArchiveList {
  const db = database()
  const things = [
    ...(db.prepare(`select 'nuggets' as "table", id, case when tier = 'article' then 'page' when tier = 'question' then 'question' when tier in ('card', 'deck') then 'card' else 'gem' end as type,
        kind, ${TITLE} as title, archived_at as at, folder_id as folder, nullif(trim(deck), '') as deck, null as rest
        from nuggets where archived_at is not null and binned_at is null and superseded_by is null and tier != 'goal'`).all() as Thing[]),
    ...(db.prepare(`select 'captures' as "table", id, 'note' as type, kind, ${LABEL} as title, archived_at as at, folder_id as folder, null as deck,
        ${has(db, 'put_away') ? '(select p.folder from put_away p where p.id = captures.id)' : 'null'} as rest
        from captures where archived_at is not null and status != 'discarded'
          and not exists (select 1 from nuggets n where n.capture_id = captures.id and n.archived_at = captures.archived_at)`).all() as Thing[])
  ].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0))
  const all = db.prepare("select id, name, parent_id as parent, archived_at is not null as archived, icon, color, archived_at as at from note_groups where list = 'folders'").all() as (Omit<ArchiveFolder, 'archived'> & { archived: number })[]
  const byId = new Map(all.map((one) => [one.id, one]))
  // Each folder that is archived or holds something archived, and every folder above it, so the tree reads from the top.
  const wanted = new Set<string>()
  const climb = (id: string | null): void => {
    const seen = new Set<string>()
    while (id && byId.has(id) && !seen.has(id)) (seen.add(id), wanted.add(id), (id = byId.get(id)!.parent))
  }
  for (const one of all) if (one.archived) climb(one.id)
  for (const one of things) if (one.folder && !(one.type === 'card' && one.deck)) climb(one.folder)
  return {
    folders: all.filter((one) => wanted.has(one.id)).map((one) => ({ ...one, archived: !!one.archived })),
    things: things.map((one) => ({ ...one, title: one.title || 'Untitled', folder: one.folder && byId.has(one.folder) ? one.folder : null })),
    people: archivedPeople(db)
  }
}

/**
 * A gem and the note it was kept from go away and come back as one (27 Nov 2026). Keeping a note as a gem leaves the
 * note behind, marked 'promoted', and every reader of notes (hints, Feed, Home, search, Map, similar notes, Wrapped)
 * shows it unless its own `archived_at` says otherwise. So the database itself moves the note with its gem: whenever a
 * gem's `archived_at` is set (archived, binned, Start fresh, a folder archived, an Undo) its kept-from note is archived
 * at the same moment, unless another current gem still holds it; when that gem comes back (Bring back, out of the
 * bin, an Undo) the note archived with it comes back too, its pin and reminder as they were. One place, every writer.
 */
const SHADOW = `
  create trigger if not exists gem_note_away after update of archived_at on nuggets
    when new.capture_id is not null and old.archived_at is null and new.archived_at is not null
  begin
    update captures set archived_at = new.archived_at, archived_was = json_object('pinned_at', pinned_at, 'remind_at', remind_at), pinned_at = null, remind_at = null
      where id = new.capture_id and status = 'promoted' and archived_at is null
        and not exists (select 1 from nuggets o where o.capture_id = new.capture_id and o.id != new.id and o.archived_at is null and o.superseded_by is null);
  end;
  create trigger if not exists gem_note_back after update of archived_at on nuggets
    when new.capture_id is not null and old.archived_at is not null and new.archived_at is null
  begin
    update captures set archived_at = null, archived_was = null,
        pinned_at = coalesce(pinned_at, json_extract(archived_was, '$.pinned_at')), remind_at = coalesce(remind_at, json_extract(archived_was, '$.remind_at'))
      where id = new.capture_id and status = 'promoted' and archived_at = old.archived_at;
  end;`

/** The kept-from notes still in sight though every gem made from them is archived or binned. */
const STRANDED = `select c.id, (select n.archived_at from nuggets n where n.capture_id = c.id order by n.superseded_by is null desc, n.archived_at desc limit 1) as at
  from captures c where c.status = 'promoted' and c.archived_at is null
    and exists (select 1 from nuggets n where n.capture_id = c.id)
    and not exists (select 1 from nuggets n where n.capture_id = c.id and n.archived_at is null and n.superseded_by is null)`

/**
 * Once, for a book whose gems were archived before their notes went with them (Start fresh on 22 Nov archived 607 gems
 * and left every note they were kept from in sight, so the hint kept showing them): each such note archived at its
 * gem's moment, so "Bring back" on the gem brings it too. A copy of the book is made first; the ids changed are written
 * to the setting 'gemNoteRepair' so it can be undone by hand.
 */
export async function repairGemNotes(copy: (to: string) => Promise<void> = (to) => copyBook(join(app.getPath('userData'), 'haligtree.db'), to)): Promise<{ done: boolean; why?: string; backup?: string; moved?: number }> {
  const db = database()
  if (setting<unknown>('gemNoteRepair', null)) return { done: false, why: 'repaired already' }
  if (!(db.prepare(STRANDED).all() as unknown[]).length) {
    db.prepare("insert or replace into settings (key, value) values ('gemNoteRepair', ?)").run(JSON.stringify({ at: now(), moved: [] }))
    return { done: false, why: 'nothing to repair' }
  }
  const backup = join(backupDir(), 'database', `haligtree-before-gem-notes-${dayKey()}.db`)
  try {
    await mkdir(join(backupDir(), 'database'), { recursive: true })
    await copy(backup)
  } catch (error) {
    return { done: false, why: `The copy failed: ${(error as Error)?.message ?? 'unknown'}` }
  }
  let moved = 0
  atomically(() => {
    const rows = db.prepare(STRANDED).all() as { id: string; at: string }[]
    const put = db.prepare("update captures set archived_at = ?, archived_was = json_object('pinned_at', pinned_at, 'remind_at', remind_at), pinned_at = null, remind_at = null where id = ? and archived_at is null")
    for (const one of rows) put.run(one.at, one.id)
    moved = rows.length
    db.prepare("insert or replace into settings (key, value) values ('gemNoteRepair', ?)").run(JSON.stringify({ at: now(), backup, moved: rows.map((one) => one.id) }))
  })
  changed()
  return { done: true, backup, moved }
}

export function registerArchive(): void {
  database().exec(SHADOW)
  void repairGemNotes().catch((error) => console.error('[haligtree] gem notes repair:', error))
  const handle = (channel: string, run: (...args: never[]) => unknown): void =>
    void ipcMain.handle(`haligtree:${channel}`, (_event, ...args) => run(...(args as never[])))
  handle('archive:list', () => archiveList())
  handle('archive:back', (items: Item[]) => bringBack(items))
  handle('archive:folders', (ids: string[]) => archiveFolders(ids))
  handle('archive:restore', (was: Was[]) => restore(was))
}
