import { ipcMain } from 'electron'
import { randomUUID } from 'crypto'
import { EventEmitter } from 'events'

import { atomically, changed, database } from './captures'
import { ask } from './reader'

/**
 * Groups in a kept list, the way a browser gathers tabs: a named run of
 * gems or articles that folds away under one row. A group belongs to one
 * list (`nugget` or `article`, the names your own order is kept under), and
 * each note in one says which, and where in it, on its own row.
 *
 * Where a group sits among the rest is your own order's: `g:` and its id is a
 * place in note_order like any note's, with its notes right after it, so a
 * list in your own order but drawn flat (grouped by kind, say) keeps them
 * together.
 *
 * Every channel here starts `haligtree:`, so the preload passes it through.
 */

/** Said after you name a group (not the app): qa/groups.mjs has its stand-in name arrive just after, the late answer that raced it (understand.ts). */
export const groupNamed = new EventEmitter()

export type Group = { id: string; name: string; icon: string | null; color: string | null; folded: number; members: string[]; parent: string | null; folder: number }
/** A list as it should be: its top level in order (notes and `g:` groups), and each group's notes in order. */
export type Layout = { top: string[]; groups: Record<string, string[]>; make?: { id: string; name: string; folder?: boolean }; revive?: { id: string; name: string; icon: string | null; color: string | null; folded: number; folder?: number }[] }

const now = (): string => new Date().toISOString()
const KEY = 'g:'

/** Folders gone, in the order given, each only if it holds no note and no folder (a bring-in's Undo: index.ts bringLinked). */
export function dropEmptyGroups(ids: string[]): void {
  const db = database()
  atomically(() => {
    for (const id of ids) {
      if (db.prepare('select 1 from nuggets where group_id = ? or folder_id = ? limit 1').get(id, id) || db.prepare('select 1 from note_groups where parent_id = ? limit 1').get(id)) continue
      db.prepare('delete from note_order where id = ?').run(KEY + id)
      db.prepare('delete from note_groups where id = ?').run(id)
    }
  })
}

/**
 * Writing's and Gems' groups (panels of notes, not folders) that hold fewer than two notes come apart: a lone note
 * stays loose where it was, and an empty group goes. `ids`: only these (what a move or the Bin just touched, or, once
 * a book, what the folders' move touched: folders.ts `tidyMovedGroups`); none: every one. Each is kept in
 * group_gone with its notes, so the Undo that brings a note back (`reviveGroups`) brings its group back too. Gives
 * back the ids that went.
 */
export function dissolveSmallGroups(ids?: (string | null | undefined)[]): string[] {
  const db = database()
  const wanted = ids ? [...new Set(ids.filter((one): one is string => !!one))] : null
  if (wanted && !wanted.length) return []
  const rows = db.prepare(`select id, list, name, icon, color, folded, created_at as made, parent_id as parent from note_groups
    where folder = 0 and list in ('article', 'nugget')${wanted ? ` and id in (${wanted.map(() => '?').join(', ')})` : ''}`).all(...(wanted ?? [])) as { id: string; parent: string | null; list: string }[]
  const gone: string[] = []
  atomically(() => {
    for (const row of rows) {
      if (db.prepare('select 1 from note_groups where parent_id = ? limit 1').get(row.id)) continue
      const notes = db.prepare('select id, group_order as "order" from nuggets where group_id = ? and binned_at is null order by group_order').all(row.id) as { id: string; order: number | null }[]
      if (notes.length >= 2) continue
      db.prepare('insert or replace into group_gone (id, was, notes) values (?, ?, ?)').run(row.id, JSON.stringify(row), JSON.stringify(notes))
      // Its lone note goes into whatever held the group (a group in a group), or loose in the list.
      db.prepare('update nuggets set group_id = ?, group_order = null where group_id = ? and binned_at is null').run(row.parent, row.id)
      db.prepare('delete from note_order where list = ? and id = ?').run(row.list, KEY + row.id)
      db.prepare('delete from note_groups where id = ?').run(row.id)
      gone.push(row.id)
    }
  })
  if (gone.length) changed()
  return gone
}

/** Groups that came apart (`dissolveSmallGroups`) back as they were, with their notes, now one of theirs is back: the Undo of a Bin or a move. */
export function reviveGroups(noteIds: string[]): void {
  const db = database()
  if (!noteIds.length) return
  const asked = db.prepare(`select distinct group_id as id from nuggets where id in (${noteIds.map(() => '?').join(', ')}) and group_id is not null`).all(...noteIds) as { id: string }[]
  let back = false
  atomically(() => {
    for (const { id } of asked) {
      if (db.prepare('select 1 from note_groups where id = ?').get(id)) continue
      const kept = db.prepare('select was, notes from group_gone where id = ?').get(id) as { was: string; notes: string } | undefined
      if (!kept) continue
      const was = JSON.parse(kept.was) as { id: string; list: string; name: string; icon: string | null; color: string | null; folded: number; made: string; parent: string | null }
      db.prepare('insert or replace into note_groups (id, list, name, icon, color, folded, created_at, parent_id, folder) values (?, ?, ?, ?, ?, ?, ?, ?, 0)')
        .run(was.id, was.list, was.name, was.icon, was.color, was.folded, was.made, was.parent)
      for (const one of JSON.parse(kept.notes) as { id: string; order: number | null }[])
        db.prepare('update nuggets set group_id = ?, group_order = ? where id = ? and coalesce(group_id, \'\') = coalesce(?, \'\')').run(id, one.order, one.id, was.parent)
      // Back where its first note stands in the list's own order.
      const first = db.prepare('select min(o.position) as at from note_order o join nuggets n on n.id = o.id where o.list = ? and n.group_id = ?').get(was.list, id) as { at: number | null }
      if (first.at !== null) db.prepare('insert or replace into note_order (list, id, position) values (?, ?, ?)').run(was.list, KEY + id, first.at - 0.5)
      db.prepare('delete from group_gone where id = ?').run(id)
      back = true
    }
  })
  if (back) changed()
}

/** The groups these notes are in, read before they move or go to the Bin. */
export function groupsOf(noteIds: string[]): string[] {
  if (!noteIds.length) return []
  return (database().prepare(`select distinct group_id as id from nuggets where id in (${noteIds.map(() => '?').join(', ')}) and group_id is not null`).all(...noteIds) as { id: string }[]).map((one) => one.id)
}

export function registerGroups(): void {
  const db = database()
  // Groups that came apart, kept so an Undo can bring them back (`dissolveSmallGroups`).
  db.exec('create table if not exists group_gone (id text primary key, was text not null, notes text not null)')
  const column = (name: string, definition: string): void => {
    try {
      db.exec(`alter table ${name} add column ${definition}`)
    } catch {
      // Already there.
    }
  }
  // Safe on every start, as every other change to the file is: made once,
  // then found already there.
  db.exec(`create table if not exists note_groups (
    id text primary key, list text not null, name text not null, icon text, color text,
    folded integer not null default 0, created_at text not null)`)
  column('nuggets', 'group_id text')
  // The group a group sits in: three levels at most (group-layout.ts).
  column('note_groups', 'parent_id text')
  column('nuggets', 'group_order real')
  // A folder is a place (it opens, it holds its notes alone); a group (0) is a panel of notes inside whatever list
  // it is in. Every group made before this column came is a folder, as the list has shown them since 1 Nov.
  column('note_groups', 'folder integer not null default 1')
  db.exec('create index if not exists nuggets_by_group on nuggets(group_id, group_order)')

  const handle = (channel: string, run: (...args: never[]) => unknown): void =>
    void ipcMain.handle(`haligtree:${channel}`, (_event, ...args) => run(...(args as never[])))

  const members = (id: string): string[] =>
    (db.prepare('select id from nuggets where group_id = ? order by group_order, created_at').all(id) as { id: string }[]).map((row) => row.id)

  // The order, written out whole: each group's key with its notes after it.
  const writeOrder = (list: string, top: string[], groups: Record<string, string[]>): void => {
    db.prepare('delete from note_order where list = ?').run(list)
    const add = db.prepare('insert or ignore into note_order (list, id, position) values (?, ?, ?)')
    let at = 0
    const put = (key: string, depth: number): void => {
      add.run(list, key, at++)
      if (key.startsWith(KEY) && depth < 3) for (const id of groups[key.slice(KEY.length)] ?? []) put(id, depth + 1)
    }
    for (const key of top) put(key, 0)
  }

  handle('groups', (list: string) =>
    (db.prepare('select id, name, icon, color, folded, parent_id as parent, folder from note_groups where list = ? order by created_at').all(list) as Omit<Group, 'members'>[])
      .map((group) => ({ ...group, members: members(group.id) })))

  // A whole list's shape at once: what a drag, a new group or a step with the keys leaves.
  handle('groups:arrange', (list: string, layout: Layout) => {
    atomically(() => {
      if (layout.make) db.prepare('insert into note_groups (id, list, name, folder, created_at) values (?, ?, ?, ?, ?)').run(layout.make.id, list, layout.make.name, layout.make.folder ? 1 : 0, now())
      // An Undo of what took a group apart brings it back as it was.
      for (const one of layout.revive ?? [])
        db.prepare('insert or ignore into note_groups (id, list, name, icon, color, folded, folder, created_at) values (?, ?, ?, ?, ?, ?, ?, ?)').run(one.id, list, one.name, one.icon, one.color, one.folded, one.folder ?? 1, now())
      const placed = new Set<string>()
      const put = db.prepare('update nuggets set group_id = ?, group_order = ? where id = ?')
      // An imported note moved out of the group it came in (or into another) is sorted: it has a place now.
      const moved = db.prepare("update nuggets set unsorted = 0 where id = ? and unsorted = 1 and coalesce(group_id, '') != coalesce(?, '')")
      const nest = db.prepare('update note_groups set parent_id = ? where id = ?')
      for (const [group, ids] of Object.entries(layout.groups))
        ids.forEach((id, at) => (placed.add(id), id.startsWith(KEY) ? nest.run(group, id.slice(KEY.length)) : (moved.run(id, group), put.run(group, at, id))))
      // Out of every group: whatever the layout has at its top level, a group there in none.
      for (const key of layout.top) if (key.startsWith(KEY)) nest.run(null, key.slice(KEY.length))
      else if (!placed.has(key)) (moved.run(key, null), put.run(null, null, key))
      writeOrder(list, layout.top, layout.groups)
    })
    changed()
    return true
  })

  handle('groups:set', (id: string, patch: { name?: string; icon?: string | null; color?: string | null; folded?: boolean; folder?: boolean; ifName?: string }) => {
    // A name the app offers (Apple Intelligence, late) says the name it saw: if the group has been named since, by you,
    // it is dropped here, at the moment of writing, so a slow answer never overwrites what you typed (22 Nov).
    if (patch.ifName !== undefined) {
      const now = db.prepare('select name from note_groups where id = ?').get(id) as { name: string } | undefined
      if (!now || now.name !== patch.ifName) return false
    }
    // A group made a folder, or a folder a group ("Make it a folder", 16 Nov): only where that kind can stand. A folder
    // stands at the top or in a folder, never inside a group; a folder with a folder inside it stays a folder.
    if (patch.folder !== undefined) {
      const row = db.prepare('select parent_id as parent from note_groups where id = ?').get(id) as { parent: string | null } | undefined
      if (!row) return false
      const parent = row.parent ? (db.prepare('select folder from note_groups where id = ?').get(row.parent) as { folder: number } | undefined) : null
      if (patch.folder && parent && !parent.folder) return false
      if (!patch.folder && db.prepare('select 1 from note_groups where parent_id = ? and folder = 1 limit 1').get(id)) return false
    }
    const fields = Object.entries({ name: patch.name?.trim() || undefined, icon: patch.icon, color: patch.color, folded: patch.folded === undefined ? undefined : patch.folded ? 1 : 0, folder: patch.folder === undefined ? undefined : patch.folder ? 1 : 0 })
      .filter(([, value]) => value !== undefined)
    if (!fields.length) return false
    db.prepare(`update note_groups set ${fields.map(([key]) => `${key} = ?`).join(', ')} where id = ?`).run(...fields.map(([, value]) => value as string | number | null), id)
    changed()
    if (patch.name?.trim() && patch.ifName === undefined) groupNamed.emit('named', id)
    return true
  })

  // Separate: the notes stay, where they were, and only the group goes. What
  // it was comes back, for Undo to put it together again.
  handle('groups:separate', (id: string) => {
    const group = db.prepare('select id, list, name, icon, color, folded, created_at as createdAt, parent_id as parent, folder from note_groups where id = ?').get(id) as Record<string, string | number | null> | undefined
    if (!group) return null
    const ids = members(id)
    // Its notes and its subfolders go up one level, into the folder that held it (or the list itself), as Finder's
    // "Delete folder, keep its notes" would; Undo puts them back in it.
    const subs = (db.prepare('select id from note_groups where parent_id = ?').all(id) as { id: string }[]).map((one) => one.id)
    // Its own place in the list, for Undo to put it back there, not beside its first note.
    const position = (db.prepare('select position from note_order where list = ? and id = ?').get(group.list, KEY + id) as { position: number } | undefined)?.position ?? null
    atomically(() => {
      db.prepare('update note_groups set parent_id = ? where parent_id = ?').run(group.parent, id)
      db.prepare('update nuggets set group_id = ?, group_order = null where group_id = ?').run(group.parent, id)
      db.prepare('delete from note_order where list = ? and id = ?').run(group.list, KEY + id)
      db.prepare('delete from note_groups where id = ?').run(id)
    })
    changed()
    return { group, ids, subs, position }
  })
  // A group with everything in it: its notes and subgroups' notes, and the groups themselves, innermost first.
  handle('groups:holds', (id: string) => {
    const gather = (at: string): { notes: { type: string; id: string }[]; groups: string[] } => {
      const subs = (db.prepare('select id from note_groups where parent_id = ?').all(at) as { id: string }[]).map((one) => gather(one.id))
      const notes = db.prepare('select tier as type, id from nuggets where group_id = ? and binned_at is null order by group_order').all(at) as { type: string; id: string }[]
      return { notes: [...notes, ...subs.flatMap((one) => one.notes)], groups: [...subs.flatMap((one) => one.groups), at] }
    }
    return gather(id)
  })
  handle('groups:restore', (was: { group: Record<string, string | number | null>; ids: string[]; subs?: string[]; position?: number | null }) => {
    const { id, list, name, icon, color, folded, createdAt, parent, folder } = was.group
    atomically(() => {
      db.prepare('insert or replace into note_groups (id, list, name, icon, color, folded, created_at, parent_id, folder) values (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(id, list, name, icon, color, folded, createdAt, parent ?? null, folder ?? 1)
      const put = db.prepare('update nuggets set group_id = ?, group_order = ? where id = ?')
      was.ids.forEach((one, at) => put.run(id, at, one))
      for (const sub of was.subs ?? []) db.prepare('update note_groups set parent_id = ? where id = ?').run(id, sub)
      // Back where it stood, else where its first note is.
      const first = was.position ?? (db.prepare('select position from note_order where list = ? and id = ?').get(list, was.ids[0]) as { position: number } | undefined)?.position ?? null
      if (first !== null) db.prepare('insert or replace into note_order (list, id, position) values (?, ?, ?)').run(list, KEY + id, was.position ?? first - 0.5)
    })
    changed()
    return true
  })

  // Every web address a group's notes hold (or these notes'), once each, in order: every word of every note in it is
  // read, so on the reading thread (reader-jobs.ts `links`). Each folder row asks as the page draws (its menu offers
  // "Copy all links" only when there are some), and on main a folder of 2,000 notes held the app 107 to 186 ms.
  handle('groups:links', (id: string | string[]) => ask('links', [id]))

  // Copies of these notes, each just after its own (in its group, if it has one). Undo takes them away again.
  handle('groups:clone', (list: string, ids: string[]) => {
    const columns = (db.prepare('pragma table_info(nuggets)').all() as { name: string }[]).map((one) => one.name)
      .filter((name) => !['id', 'group_order', 'created_at', 'updated_at', 'pinned_at', 'remind_at', 'capture_id'].includes(name))
    const made: string[] = []
    atomically(() => {
      const clone = db.prepare(`insert into nuggets (id, group_order, created_at, updated_at, ${columns.join(', ')})
        select ?, group_order + 0.5, ?, ?, ${columns.join(', ')} from nuggets where id = ?`)
      const order = (db.prepare('select id from note_order where list = ? order by position').all(list) as { id: string }[]).map((row) => row.id)
      for (const one of ids) {
        const fresh = randomUUID()
        clone.run(fresh, now(), now(), one)
        made.push(fresh)
        const at = order.indexOf(one)
        order.splice(at < 0 ? order.length : at + 1, 0, fresh)
      }
      db.prepare('delete from note_order where list = ?').run(list)
      const add = db.prepare('insert or ignore into note_order (list, id, position) values (?, ?, ?)')
      order.forEach((one, at) => add.run(list, one, at))
    })
    changed()
    return made
  })
  handle('groups:unclone', (ids: string[]) => {
    atomically(() => {
      for (const one of ids) (db.prepare('delete from nuggets where id = ?').run(one), db.prepare('delete from note_order where id = ?').run(one))
      db.exec('delete from note_groups where not exists (select 1 from nuggets where nuggets.group_id = note_groups.id)')
    })
    changed()
    return true
  })

  // An empty group, a folder made from the sidebar: in `parent`, or at the top level.
  handle('groups:make', (list: string, name: string, parent: string | null = null, folder = true) => {
    const id = randomUUID()
    db.prepare('insert into note_groups (id, list, name, parent_id, folder, created_at) values (?, ?, ?, ?, ?, ?)').run(id, list, name, parent, folder ? 1 : 0, now())
    changed()
    return id
  })
  // Gone for good, a folder: what it held stays where it was, in the group that held it.
  handle('groups:delete', (id: string) => {
    const group = db.prepare('select parent_id as parent from note_groups where id = ?').get(id) as { parent: string | null } | undefined
    if (!group) return false
    atomically(() => {
      db.prepare('update nuggets set group_id = ? where group_id = ?').run(group.parent, id)
      db.prepare('update note_groups set parent_id = ? where parent_id = ?').run(group.parent, id)
      db.prepare('delete from note_order where id = ?').run(KEY + id)
      db.prepare('delete from note_groups where id = ?').run(id)
    })
    changed()
    return true
  })
  // Notes put in a group (or none, null) at its end, each; gives back where they were, for Undo to put them there again.
  handle('groups:place', (moves: { id: string; group: string | null; order?: number | null }[]) => {
    const was = moves.map(({ id }) => db.prepare('select id, group_id as "group", group_order as "order" from nuggets where id = ?').get(id) as { id: string; group: string | null; order: number | null })
    atomically(() => {
      for (const move of moves) {
        const end = move.group ? (db.prepare('select max(group_order) as at from nuggets where group_id = ?').get(move.group) as { at: number | null }).at : null
        db.prepare('update nuggets set group_id = ?, group_order = ? where id = ?').run(move.group, move.order !== undefined ? move.order : move.group ? (end ?? -1) + 1 : null, move.id)
      }
    })
    changed()
    return was.filter(Boolean)
  })
  // A group's place under another (null: the top level), from the sidebar's drag.
  handle('groups:nest', (id: string, parent: string | null) => {
    db.prepare('update note_groups set parent_id = ? where id = ?').run(parent, id)
    changed()
    return true
  })

  // A new note at the end of the group, of the list's own tier.
  handle('groups:note', (id: string) => {
    const group = db.prepare('select list from note_groups where id = ?').get(id) as { list: string } | undefined
    if (!group) return null
    const fresh = randomUUID()
    const last = db.prepare('select max(group_order) as at from nuggets where group_id = ?').get(id) as { at: number | null }
    // A new goal in a goal group is a someday one until it is given a day.
    const tier = group.list === 'article' ? 'article' : group.list === 'goal' ? 'goal' : 'nugget'
    atomically(() => {
      db.prepare("insert into nuggets (id, tier, kind, title, body, created_at, updated_at, group_id, group_order) values (?, ?, 'note', ?, 'null', ?, ?, ?, ?)")
        .run(fresh, tier, tier === 'article' ? 'Untitled' : '', now(), now(), id, (last.at ?? -1) + 1)
      const end = db.prepare('select max(position) as at from note_order where list = ? and id in (select id from nuggets where group_id = ?)').get(group.list, id) as { at: number | null }
      if (end.at !== null) db.prepare('insert or replace into note_order (list, id, position) values (?, ?, ?)').run(group.list, fresh, end.at + 0.5)
    })
    changed()
    return fresh
  })
}
