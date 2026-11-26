import { app, ipcMain } from 'electron'
import { randomUUID } from 'crypto'
import { mkdir } from 'fs/promises'
import { join } from 'path'

import { atomically, changed, database, setting } from './captures'
import { backupDir } from './backup'
import { copyBook } from './books'
import { dayKey } from './dates'
import { freshTable } from './start-fresh'
import { archiveFolders, bringBack } from './archive'
import { dissolveSmallGroups, reviveGroups } from './groups'

/**
 * Folders: one tree for the whole book, where a thing lives, of any kind (a page, a gem, a note from the Inbox, a
 * task). A folder is a row of note_groups with list 'folders'; a thing's place is its own `folder_id`. Groups (the ⌘G
 * panels) stay in Writing and Gems, in `nuggets.group_id`, so one thing can be in one folder and one group at once.
 *
 * Filing a note from the Inbox takes it out: its status becomes 'filed', and taking it out of the folder puts it back
 * to 'open', in the Inbox again. Every count that reads 'open' stays true.
 */

export const LIST = 'folders'
/** How deep folders go: a folder and five levels inside it. */
export const FOLDER_DEPTH = 6

/** What a thing is, as the windows open it. */
export type Kind = 'article' | 'nugget' | 'question' | 'capture' | 'task'
export type Thing = { type: Kind; id: string }
/** Where a thing was, for Undo to put it back. */
export type Was = Thing & { folder: string | null; status?: string; /** A note's group, left as it moved to another place. */ group?: string | null; order?: number | null }
export type Folder = {
  id: string; name: string; icon: string | null; color: string | null; parent: string | null; starred: number; archived: number
  /** What it holds itself, by kind, out of the Bin and in sight; and how many of its things are archived. */
  pages: number; gems: number; notes: number; tasks: number; hidden: number
  /** How much and how lately things were kept in it: each keep counts 1, less as it ages (a week old: a half). */
  used: number
  /** When anything in it last changed, for the foot of its menu ("Edited 2d ago"); null when it holds nothing. */
  edited: string | null
  /** Its front: a cover picture's address, and its words (a page's own stored shape), or null for none. */
  cover: string | null
  front: string | null
}

const now = (): string => new Date().toISOString()

/** The table each kind lives in. */
const tableOf = (type: Kind): 'nuggets' | 'captures' | 'tasks' => (type === 'capture' ? 'captures' : type === 'task' ? 'tasks' : 'nuggets')

/** Laid down on every start, found already there after the first. */
export function folderColumns(): void {
  const db = database()
  const column = (table: string, definition: string): void => {
    try {
      db.exec(`alter table ${table} add column ${definition}`)
    } catch {
      // Already there.
    }
  }
  for (const table of ['nuggets', 'captures', 'tasks']) {
    column(table, 'folder_id text')
    db.exec(`create index if not exists ${table}_by_folder on ${table}(folder_id)`)
  }
  column('note_groups', 'starred integer not null default 0')
  // An imported page's file time when it was last brought, so bringing it again knows a changed one (captures.ts `importNote`).
  column('nuggets', 'source_at text')
  column('note_groups', 'archived_at text')
  // A folder's front, over its list, as a Notion page has one: a cover picture, and a few words with link cards.
  column('note_groups', 'cover text')
  column('note_groups', 'front text')
  // Each change the one-time move made, so it can be undone: a thing's old group and order, a folder's old list and
  // parent (and its whole row, when it was merged into another of the same name), the lists' old order.
  db.exec('create table if not exists folder_move (thing text not null, what text not null, was text not null)')
  // Each time something is kept in a folder by a person (a keep, not an import or an Undo): the picker's frecency.
  db.exec('create table if not exists folder_use (folder_id text not null, at text not null)')
  db.exec('create index if not exists folder_use_by_folder on folder_use(folder_id)')
  freshTable(db)
}

/** Every folder, in the tree's own order, each with what it holds counted by kind. */
export function listFolders(): Folder[] {
  const db = database()
  const rows = db.prepare(`select g.id, g.name, g.icon, g.color, g.parent_id as parent, g.starred, g.archived_at is not null as archived, g.cover, g.front,
      coalesce(o.position, 1e12) as at, g.created_at as made from note_groups g left join note_order o on o.list = '${LIST}' and o.id = 'g:' || g.id
      where g.list = '${LIST}' order by at, made`).all() as (Omit<Folder, 'pages' | 'gems' | 'notes' | 'tasks' | 'hidden'> & { at: number; made: string })[]
  const counts = new Map<string, { pages: number; gems: number; notes: number; tasks: number; hidden: number }>()
  const tally = (id: string): { pages: number; gems: number; notes: number; tasks: number; hidden: number } => {
    let one = counts.get(id)
    if (!one) counts.set(id, (one = { pages: 0, gems: 0, notes: 0, tasks: 0, hidden: 0 }))
    return one
  }
  for (const row of db.prepare(`select folder_id as id, tier, archived_at is not null as archived, count(*) as n from nuggets
      where folder_id is not null and tier != 'deck' and binned_at is null and superseded_by is null group by 1, 2, 3`).all() as { id: string; tier: string; archived: number; n: number }[]) {
    const one = tally(row.id)
    if (row.archived) one.hidden += row.n
    else if (row.tier === 'article') one.pages += row.n
    else one.gems += row.n
  }
  for (const row of db.prepare(`select folder_id as id, archived_at is not null as archived, count(*) as n from captures
      where folder_id is not null and status != 'discarded' group by 1, 2`).all() as { id: string; archived: number; n: number }[]) {
    const one = tally(row.id)
    if (row.archived) one.hidden += row.n
    else one.notes += row.n
  }
  for (const row of db.prepare("select folder_id as id, count(*) as n from tasks where folder_id is not null and status != 'dropped' group by 1").all() as { id: string; n: number }[])
    tally(row.id).tasks += row.n
  const used = new Map((db.prepare("select folder_id as id, sum(1.0 / (1 + (julianday('now') - julianday(at)) / 7.0)) as score from folder_use group by 1").all() as { id: string; score: number }[]).map((one) => [one.id, one.score]))
  const edited = new Map<string, string>()
  for (const one of db.prepare(`select folder_id as id, max(coalesce(updated_at, created_at)) as at from nuggets where folder_id is not null group by 1
      union all select folder_id, max(coalesce(edited_at, captured_at)) from captures where folder_id is not null group by 1
      union all select folder_id, max(coalesce(completed_at, created_at)) from tasks where folder_id is not null group by 1`).all() as { id: string; at: string }[])
    if (!edited.has(one.id) || edited.get(one.id)! < one.at) edited.set(one.id, one.at)
  return rows.map(({ at: _at, made: _made, ...row }) => ({ ...row, ...(counts.get(row.id) ?? { pages: 0, gems: 0, notes: 0, tasks: 0, hidden: 0 }), used: used.get(row.id) ?? 0, edited: edited.get(row.id) ?? null }))
}

/** What a folder holds itself (not its folders'), newest first: archived ones too, said so, for "Show archived". */
export function folderItems(id: string): { type: Kind; id: string; title: string; at: string; archived: number }[] {
  const db = database()
  // Writing's top level: the pages and gems in no folder, loose beside its folders, a view, not a folder.
  if (id === 'unfiled')
    return db.prepare(`select case when tier = 'article' then 'article' else 'nugget' end as type, id, coalesce(nullif(nullif(trim(title), 'Untitled'), ''), label('', body)) as title, coalesce(updated_at, created_at) as at, 0 as archived
      from nuggets where folder_id is null and tier in ('article', 'nugget') and binned_at is null and archived_at is null and superseded_by is null
      order by coalesce(updated_at, created_at) desc`).all() as { type: Kind; id: string; title: string; at: string; archived: number }[]
  const kept = db.prepare(`select case when tier = 'article' then 'article' when tier = 'question' then 'question' else 'nugget' end as type, id,
      coalesce(nullif(nullif(trim(title), 'Untitled'), ''), label('', body)) as title, coalesce(updated_at, created_at) as at, created_at as made, kind, attribution, medium, archived_at is not null as archived from nuggets
      where folder_id = ? and tier != 'deck' and binned_at is null and superseded_by is null`).all(id)
  const notes = db.prepare(`select 'capture' as type, id, coalesce(nullif(nullif(trim(title), 'Untitled'), ''), label('', body)) as title, coalesce(edited_at, captured_at) as at, captured_at as made, archived_at is not null as archived from captures
      where folder_id = ? and status != 'discarded'`).all(id)
  const tasks = db.prepare(`select 'task' as type, id, title, coalesce(completed_at, created_at) as at, 0 as archived from tasks
      where folder_id = ? and status != 'dropped'`).all(id)
  return ([...kept, ...notes, ...tasks] as { type: Kind; id: string; title: string; at: string; archived: number }[]).sort((a, b) => (a.at < b.at ? 1 : -1))
}

/** A new folder, in `parent` or at the top, at the end of what holds it. Made by a person, it starts starred. */
export function makeFolder(name: string, parent: string | null = null, starred = true): string {
  const db = database()
  const id = randomUUID()
  atomically(() => {
    db.prepare(`insert into note_groups (id, list, name, parent_id, folder, starred, created_at) values (?, '${LIST}', ?, ?, 1, ?, ?)`).run(id, name.trim() || 'New folder', parent, starred ? 1 : 0, now())
    const end = db.prepare(`select max(position) as at from note_order where list = '${LIST}'`).get() as { at: number | null }
    db.prepare(`insert or replace into note_order (list, id, position) values ('${LIST}', ?, ?)`).run('g:' + id, (end.at ?? -1) + 1)
  })
  changed()
  return id
}

/** Things put in a folder (null: in none), each; gives back where each was, for Undo (`unfile`). */
export function fileThings(things: Thing[], folder: string | null): Was[] {
  const db = database()
  const was: Was[] = []
  // A note moved to another place leaves its group (a panel stands in one place), unless every note of the group goes
  // with it; a group left with fewer than two notes then comes apart (groups.ts), and Undo (`unfile`) brings it back.
  const going = new Set(things.map((one) => one.id))
  const left = new Set<string>()
  atomically(() => {
    for (const thing of things) {
      // Tasks live in projects (projects.ts), never in folders: one is only ever taken out of a folder, never put in.
      if (thing.type === 'task' && folder) continue
      const table = tableOf(thing.type)
      const row = db.prepare(`select folder_id as folder${table === 'captures' ? ', status' : ''} from ${table} where id = ?`).get(thing.id) as { folder: string | null; status?: string } | undefined
      if (!row) continue
      was.push({ ...thing, folder: row.folder, ...(row.status !== undefined ? { status: row.status } : {}) })
      db.prepare(`update ${table} set folder_id = ? where id = ?`).run(folder, thing.id)
      // Out of the Inbox once it has a place; back in it when it has none.
      if (table === 'captures') db.prepare(`update captures set status = ? where id = ? and status = ?`).run(folder ? 'filed' : 'open', thing.id, folder ? 'open' : 'filed')
      // An imported page moved into a folder is sorted: it has a place now.
      if (table === 'nuggets' && folder) db.prepare('update nuggets set unsorted = 0 where id = ?').run(thing.id)
      if (table !== 'nuggets' || row.folder === folder) continue
      const grouped = db.prepare('select group_id as "group", group_order as "order" from nuggets where id = ?').get(thing.id) as { group: string | null; order: number | null }
      if (!grouped.group) continue
      const rest = db.prepare('select id from nuggets where group_id = ? and binned_at is null').all(grouped.group) as { id: string }[]
      if (rest.every((one) => going.has(one.id))) continue
      Object.assign(was[was.length - 1], grouped)
      db.prepare('update nuggets set group_id = null, group_order = null where id = ?').run(thing.id)
      left.add(grouped.group)
    }
  })
  dissolveSmallGroups([...left])
  changed()
  return was
}

/** Each thing back where it was. */
export function unfile(was: Was[]): void {
  const db = database()
  atomically(() => {
    for (const one of was) {
      const table = tableOf(one.type)
      db.prepare(`update ${table} set folder_id = ? where id = ?`).run(one.folder, one.id)
      if (table === 'captures' && one.status) db.prepare('update captures set status = ? where id = ?').run(one.status, one.id)
      if (one.group) db.prepare('update nuggets set group_id = ?, group_order = ? where id = ?').run(one.group, one.order ?? null, one.id)
    }
  })
  reviveGroups(was.filter((one) => one.group).map((one) => one.id))
  changed()
}

/**
 * The one-time move (19 Nov 2026): Writing's and Gems' folders become Folders, everything kept. A copy of the book is
 * made first and must succeed; then one transaction, every change written to folder_move. Two top-level folders of
 * the same name (Writing's Obsidian and Gems' Obsidian) become one. A group that sat in a folder moves to the top of
 * its list, its notes still in that folder. Says what it did, or why it did nothing.
 */
export async function moveFolders(copy: (to: string) => Promise<void> = (to) => copyBook(join(app.getPath('userData'), 'haligtree.db'), to)):
  Promise<{ moved: false; why: string } | { moved: true; folders: number; things: number; backup: string }> {
  const db = database()
  type Row = { id: string; list: string; name: string; parent: string | null; icon: string | null; color: string | null; folded: number; made: string; folder: number }
  const all = () => db.prepare('select id, list, name, parent_id as parent, icon, color, folded, created_at as made, folder from note_groups').all() as Row[]
  // Only Writing's and Gems' old folders: a project (Tasks, also kept as a folder-shaped group) is never one of them. Taken
  // for one, every project became a folder at the next start, its tasks with it (the user, 23 Nov: "No projects yet").
  const oldOne = (one: { folder: unknown; list: string }): boolean => !!one.folder && (one.list === 'article' || one.list === 'nugget')
  if (!all().some(oldOne)) return { moved: false, why: 'nothing to move' }
  // Put back by the person ("Put the old folders back"): left so until they ask for the move again.
  if (setting<{ undone?: string } | null>('folderMove', null)?.undone) return { moved: false, why: 'nothing to move' }
  const dir = join(backupDir(), 'database')
  const backup = join(dir, `haligtree-before-folders-${dayKey()}.db`)
  try {
    await mkdir(dir, { recursive: true })
    await copy(backup)
  } catch (error) {
    const code = (error as NodeJS.ErrnoException | undefined)?.code ?? ''
    return { moved: false, why: code === 'ENOSPC' ? 'The backup failed: the disk is full' : code === 'EACCES' || code === 'EPERM' || code === 'EROFS' ? 'The backup failed: its folder can’t be written to' : `The backup failed: ${(error as Error)?.message ?? 'unknown'}` }
  }
  let folders = 0
  let things = 0
  atomically(() => {
    const rows = all()
    // Read again inside the transaction: another start could have moved them while the copy ran.
    const old = rows.filter(oldOne)
    if (!old.length) return
    const byId = new Map(rows.map((one) => [one.id, one]))
    const isOldFolder = (id: string | null): boolean => !!id && !!byId.get(id) && oldOne(byId.get(id)!)
    const record = db.prepare('insert into folder_move (thing, what, was) values (?, ?, ?)')
    // The old order of Writing's and Gems' lists, whole: the move drops the folders' keys from them.
    const orders = db.prepare("select list, id, position from note_order where list in ('article', 'nugget')").all()
    record.run('order', 'order', JSON.stringify(orders))
    // Each folder's place in the sidebar as it was: Writing's first, then Gems', each in its list's order.
    const position = new Map((orders as { list: string; id: string; position: number }[]).map((one) => [`${one.list}:${one.id}`, one.position]))
    old.sort((a, b) => (a.list === b.list ? (position.get(`${a.list}:g:${a.id}`) ?? 1e12) - (position.get(`${b.list}:g:${b.id}`) ?? 1e12) || (a.made < b.made ? -1 : 1) : a.list === 'article' ? -1 : 1))
    // Merged by name at the top level: the first of a name is kept, the others' contents go into it.
    const into = new Map<string, string>()
    const kept = new Map<string, string>()
    for (const one of old) {
      if (one.parent && isOldFolder(one.parent)) continue
      const name = one.name.trim().toLowerCase()
      const first = kept.get(name)
      if (first) into.set(one.id, first)
      else kept.set(name, one.id)
    }
    const target = (id: string): string => into.get(id) ?? id
    let at = (db.prepare(`select max(position) as at from note_order where list = '${LIST}'`).get() as { at: number | null }).at ?? -1
    for (const one of old) {
      record.run('g:' + one.id, 'folder', JSON.stringify(one))
      if (into.has(one.id)) {
        db.prepare('update note_groups set parent_id = ? where parent_id = ?').run(into.get(one.id)!, one.id)
        db.prepare('delete from note_groups where id = ?').run(one.id)
        continue
      }
      // The user's own folders: starred, so the sidebar shows them as it did.
      db.prepare(`update note_groups set list = '${LIST}', starred = case when parent_id is null then 1 else starred end where id = ?`).run(one.id)
      db.prepare(`insert or replace into note_order (list, id, position) values ('${LIST}', ?, ?)`).run('g:' + one.id, ++at)
      folders++
    }
    // The nearest folder a group sits in, through groups inside groups.
    const folderAbove = (id: string | null): string | null => {
      for (let at = id, steps = 0; at && steps < 12; at = byId.get(at)?.parent ?? null, steps++) if (isOldFolder(at)) return target(at)
      return null
    }
    const note = db.prepare("select id, group_id as 'group', group_order as 'order', folder_id as folder from nuggets where group_id = ?")
    const put = db.prepare('update nuggets set folder_id = ?, group_id = ?, group_order = ? where id = ?')
    for (const group of rows.filter((one) => one.list !== LIST)) {
      const home = folderAbove(group.id)
      if (!home) continue
      const isFolder = isOldFolder(group.id)
      for (const one of note.all(group.id) as { id: string; group: string | null; order: number | null; folder: string | null }[]) {
        record.run(one.id, 'note', JSON.stringify(one))
        // A note right in a folder leaves its group column; one in a group keeps its group, and is filed in the folder.
        isFolder ? put.run(home, null, null, one.id) : put.run(home, one.group, one.order, one.id)
        things++
      }
      // A group right inside a folder goes to the top of its list.
      if (!isFolder && isOldFolder(group.parent)) {
        record.run('g:' + group.id, 'group', JSON.stringify({ parent: group.parent }))
        db.prepare('update note_groups set parent_id = null where id = ?').run(group.id)
      }
    }
    db.prepare(`delete from note_order where list in ('article', 'nugget') and id in (${old.map(() => '?').join(', ')})`).run(...old.map((one) => 'g:' + one.id))
    db.prepare("insert or replace into settings (key, value) values ('folderMove', ?)").run(JSON.stringify({ at: now(), folders, things, backup, told: false }))
  })
  changed()
  return { moved: true, folders, things, backup }
}

/**
 * Once a book, after the move: the groups it lifted out of a folder, or whose notes it filed, come apart if they now
 * hold fewer than two notes. Never run again for that move (the setting `groupsTidied` keeps the move's time), and
 * never on a group the move left alone.
 */
export function tidyMovedGroups(): string[] {
  const db = database()
  const move = setting<{ at?: string } | null>('folderMove', null)?.at
  if (!move || setting<string | null>('groupsTidied', null) === move) return []
  const touched = new Set<string>()
  for (const row of db.prepare("select thing, what, was from folder_move where what in ('group', 'note')").all() as { thing: string; what: string; was: string }[]) {
    if (row.what === 'group') touched.add(row.thing.slice(2))
    else {
      try {
        const group = (JSON.parse(row.was) as { group?: string | null }).group
        if (group) touched.add(group)
      } catch {
        // An unreadable record: that group is left as it is.
      }
    }
  }
  const gone = dissolveSmallGroups([...touched])
  db.prepare("insert or replace into settings (key, value) values ('groupsTidied', ?)").run(JSON.stringify(move))
  return gone
}

/** The move undone, everything back as it was before, from folder_move. */
export function unmoveFolders(): boolean {
  const db = database()
  const rows = db.prepare('select thing, what, was from folder_move order by rowid desc').all() as { thing: string; what: string; was: string }[]
  if (!rows.length) return false
  atomically(() => {
    for (const row of rows) {
      const was = JSON.parse(row.was)
      if (row.what === 'note') db.prepare('update nuggets set folder_id = ?, group_id = ?, group_order = ? where id = ?').run(was.folder, was.group, was.order, was.id)
      else if (row.what === 'group') db.prepare('update note_groups set parent_id = ? where id = ?').run(was.parent, row.thing.slice(2))
      else if (row.what === 'folder')
        db.prepare('insert or replace into note_groups (id, list, name, icon, color, folded, created_at, parent_id, folder, starred) values (?, ?, ?, ?, ?, ?, ?, ?, 1, 0)')
          .run(was.id, was.list, was.name, was.icon, was.color, was.folded, was.made, was.parent)
      else if (row.what === 'order') {
        db.exec("delete from note_order where list in ('article', 'nugget')")
        const add = db.prepare('insert or ignore into note_order (list, id, position) values (?, ?, ?)')
        for (const one of was as { list: string; id: string; position: number }[]) add.run(one.list, one.id, one.position)
      }
    }
    for (const row of rows) if (row.what === 'folder') db.prepare(`delete from note_order where list = '${LIST}' and id = ?`).run(row.thing)
    db.exec('delete from folder_move')
    db.prepare("insert or replace into settings (key, value) values ('folderMove', ?)").run(JSON.stringify({ undone: now() }))
  })
  changed()
  return true
}

/** A folder an import named "Archive", to be offered once: archived things, in sight nowhere, instead of a place. */
export function offerArchive(id: string): void {
  const was = setting<string[]>('archiveOffers', [])
  database().prepare("insert or replace into settings (key, value) values ('archiveOffers', ?)").run(JSON.stringify([...was, id]))
}

export function registerFolders(): void {
  const db = database()
  folderColumns()
  const handle = (channel: string, run: (...args: never[]) => unknown): void =>
    void ipcMain.handle(`haligtree:${channel}`, (_event, ...args) => run(...(args as never[])))
  handle('folders', () => listFolders())
  handle('folders:items', (id: string) => folderItems(id))
  // The Anki decks filed in a folder (an import's "Anki" folder): each deck's name and how many cards, for the folder's
  // page to list. Their cards are studied on Review's Decks shelf, never listed as gems.
  handle('folders:decks', (id: string) =>
    database().prepare("select coalesce(deck, '') as deck, count(*) as cards from nuggets where folder_id = ? and tier = 'deck' and binned_at is null group by 1 order by 1").all(id))
  handle('folders:make', (name: string, parent: string | null = null) => makeFolder(name, parent))
  handle('folders:file', (things: Thing[], folder: string | null) => {
    const was = fileThings(things, folder)
    // A keep, counted once however many it moved: the folders kept in most and most lately lead the picker.
    if (folder && was.length) db.prepare('insert into folder_use (folder_id, at) values (?, ?)').run(folder, now())
    return was
  })
  handle('folders:unfile', (was: Was[]) => unfile(was))
  // Where each of these things lives: its folder's id, for the quiet label on Writing's and Gems' rows.
  handle('folders:of', (type: 'nuggets' | 'captures' | 'tasks') =>
    Object.fromEntries((db.prepare(`select id, folder_id as folder from ${type === 'captures' ? 'captures' : type === 'tasks' ? 'tasks' : 'nuggets'} where folder_id is not null`).all() as { id: string; folder: string }[]).map((one) => [one.id, one.folder])))
  handle('folders:set', (id: string, patch: { name?: string; icon?: string | null; color?: string | null; starred?: boolean; archived?: boolean; cover?: string | null; front?: string | null }) => {
    const fields = Object.entries({
      name: patch.name?.trim() || undefined, icon: patch.icon, color: patch.color, cover: patch.cover, front: patch.front,
      starred: patch.starred === undefined ? undefined : patch.starred ? 1 : 0
    }).filter(([, value]) => value !== undefined)
    // Archived, a folder takes all it holds out of sight with it; back, all it holds comes back (archive.ts).
    if (patch.archived !== undefined) void (patch.archived ? archiveFolders([id]) : bringBack([{ kind: 'folder', id }]))
    if (!fields.length) return patch.archived !== undefined
    db.prepare(`update note_groups set ${fields.map(([key]) => `${key} = ?`).join(', ')} where id = ? and list = '${LIST}'`).run(...fields.map(([, value]) => value as string | number | null), id)
    changed()
    return true
  })
  // A folder dropped by another's edge: just before or after it, beside it in what holds that one. Gives back the
  // order and the parent it had, for Undo (`folders:arrange`).
  const writeOrder = (ids: string[]): void => {
    db.prepare(`delete from note_order where list = '${LIST}'`).run()
    const add = db.prepare(`insert into note_order (list, id, position) values ('${LIST}', ?, ?)`)
    ids.forEach((one, at) => add.run('g:' + one, at))
  }
  handle('folders:place', (id: string, target: string, after: boolean) => {
    const all = listFolders()
    const me = all.find((one) => one.id === id)
    const by = all.find((one) => one.id === target)
    if (!me || !by || id === target) return null
    for (let at: string | null = by.parent; at; at = all.find((one) => one.id === at)?.parent ?? null) if (at === id) return null
    const was = { ids: all.map((one) => one.id), parent: me.parent }
    const ids = was.ids.filter((one) => one !== id)
    ids.splice(ids.indexOf(target) + (after ? 1 : 0), 0, id)
    atomically(() => {
      writeOrder(ids)
      db.prepare('update note_groups set parent_id = ? where id = ?').run(by.parent, id)
    })
    changed()
    return was
  })
  handle('folders:arrange', (id: string, was: { ids: string[]; parent: string | null }) => {
    atomically(() => {
      writeOrder(was.ids)
      db.prepare('update note_groups set parent_id = ? where id = ?').run(was.parent, id)
    })
    changed()
    return true
  })
  // A folder put in another (null: the top), refused deeper than folders go or inside itself.
  handle('folders:nest', (id: string, parent: string | null) => {
    const folders = listFolders()
    const parentOf = new Map(folders.map((one) => [one.id, one.parent]))
    const level = (at: string | null): number => (at ? 1 + level(parentOf.get(at) ?? null) : 0)
    const height = (at: string): number => 1 + Math.max(0, ...folders.filter((one) => one.parent === at).map((one) => height(one.id)))
    for (let at = parent; at; at = parentOf.get(at) ?? null) if (at === id) return 'A folder can’t go inside itself or a folder inside it'
    if (level(parent) + height(id) > FOLDER_DEPTH) return `Folders go ${FOLDER_DEPTH} levels deep`
    db.prepare('update note_groups set parent_id = ? where id = ?').run(parent, id)
    changed()
    return true
  })
  // Gone, a folder: what it held, things and folders, moves up a level. Gives back what Undo needs.
  handle('folders:remove', (id: string) => {
    const row = db.prepare('select id, name, icon, color, parent_id as parent, starred, created_at as made from note_groups where id = ?').get(id) as Record<string, string | number | null> | undefined
    if (!row) return null
    const things = folderItems(id).map(({ type, id: one }) => ({ type, id: one }))
    const subs = (db.prepare('select id from note_groups where parent_id = ?').all(id) as { id: string }[]).map((one) => one.id)
    atomically(() => {
      for (const table of ['nuggets', 'captures', 'tasks']) db.prepare(`update ${table} set folder_id = ? where folder_id = ?`).run(row.parent, id)
      if (!row.parent) db.prepare("update captures set status = 'open' where status = 'filed' and folder_id is null").run()
      db.prepare('update note_groups set parent_id = ? where parent_id = ?').run(row.parent, id)
      db.prepare('delete from note_groups where id = ?').run(id)
    })
    changed()
    return { row, things, subs }
  })
  handle('folders:restore', (was: { row: Record<string, string | number | null>; things: Thing[]; subs: string[] }) => {
    const { id, name, icon, color, parent, starred, made } = was.row
    db.prepare(`insert or replace into note_groups (id, list, name, icon, color, parent_id, folder, starred, created_at) values (?, '${LIST}', ?, ?, ?, ?, 1, ?, ?)`).run(id, name, icon, color, parent, starred, made)
    for (const sub of was.subs) db.prepare('update note_groups set parent_id = ? where id = ?').run(id, sub)
    fileThings(was.things, id as string)
    return true
  })
  handle('folders:unmove', () => unmoveFolders())
  // For Settings > Backups: whether the move can be put back, or made again after it was.
  handle('folders:move-state', () => {
    const said = setting<{ at?: string; undone?: string } | null>('folderMove', null)
    const kept = (db.prepare('select count(*) as n from folder_move').get() as { n: number }).n
    return kept ? 'moved' : said?.undone ? 'undone' : null
  })
  handle('folders:move-again', async () => {
    db.prepare("delete from settings where key = 'folderMove'").run()
    const done = await moveFolders()
    if (done.moved) db.prepare("insert or replace into settings (key, value) values ('folderMove', ?)").run(JSON.stringify({ at: now(), folders: done.folders, things: done.things, backup: done.backup, told: true }))
    return done
  })
  // Each import's "Archive" folder still to offer, with what it holds; taken off the list once said.
  handle('folders:offers', () => {
    const ids = setting<string[]>('archiveOffers', [])
    if (!ids.length) return []
    db.prepare("insert or replace into settings (key, value) values ('archiveOffers', '[]')").run()
    return listFolders().filter((one) => ids.includes(one.id)).map((one) => ({ id: one.id, name: one.name, n: one.pages + one.gems + one.notes + one.tasks }))
  })
  // Archived instead: what it holds archived, moved up into the folder that held it, and the folder gone. Undo
  // (`folders:unarchive`) puts it all back.
  handle('folders:archive-instead', (id: string) => {
    const things = folderItems(id).filter((one) => !one.archived).map(({ type, id: one }) => ({ type, id: one }))
    atomically(() => {
      for (const one of things) if (one.type !== 'task') db.prepare(`update ${tableOf(one.type)} set archived_at = ? where id = ?`).run(now(), one.id)
    })
    const row = db.prepare('select id, name, icon, color, parent_id as parent, starred, created_at as made from note_groups where id = ?').get(id) as Record<string, string | number | null> | undefined
    if (!row) return null
    atomically(() => {
      for (const table of ['nuggets', 'captures', 'tasks']) db.prepare(`update ${table} set folder_id = ? where folder_id = ?`).run(row.parent, id)
      db.prepare('update note_groups set parent_id = ? where parent_id = ?').run(row.parent, id)
      db.prepare('delete from note_groups where id = ?').run(id)
    })
    changed()
    return { row, things, subs: [] as string[] }
  })
  handle('folders:unarchive', (was: { row: Record<string, string | number | null>; things: Thing[]; subs: string[] }) => {
    atomically(() => {
      for (const one of was.things) if (one.type !== 'task') db.prepare(`update ${tableOf(one.type)} set archived_at = null where id = ?`).run(one.id)
    })
    const { id, name, icon, color, parent, starred, made } = was.row
    db.prepare(`insert or replace into note_groups (id, list, name, icon, color, parent_id, folder, starred, created_at) values (?, '${LIST}', ?, ?, ?, ?, 1, ?, ?)`).run(id, name, icon, color, parent, starred, made)
    fileThings(was.things, id as string)
    return true
  })
  // The move's notice, said once, on the first window that asks.
  // A move that could not be made says why, there, each start until it is made.
  let failed: string | null = null
  // Asked by the first window as it opens: answered once the move (its backup copy first) has run.
  // Then, once a book, the groups the move lifted out of their folders or took notes from come apart if they hold
  // fewer than two notes (groups.ts): three that held nothing stood as empty boxes in Writing (25 Nov). Any other
  // group keeps its name and colour; after this, only a group the person's own move empties comes apart.
  const moving = moveFolders().then((done) => void (!done.moved && done.why !== 'nothing to move' && (failed = done.why)), (error) => void (failed = `The folders could not be moved: ${(error as Error)?.message}`))
    .then(() => void tidyMovedGroups())
  handle('folders:moved', async () => {
    await moving
    if (failed) return { failed }
    const said = setting<{ at?: string; folders?: number; things?: number; told?: boolean } | null>('folderMove', null)
    if (!said?.at || said.told) return null
    db.prepare("insert or replace into settings (key, value) values ('folderMove', ?)").run(JSON.stringify({ ...said, told: true }))
    return { folders: said.folders ?? 0, things: said.things ?? 0 }
  })
}
