import { ipcMain } from 'electron'
import { randomUUID } from 'crypto'
import { EventEmitter } from 'events'

import { atomically, changed, database, keptNote, rememberedNote } from './captures'
import { ask } from './reader'

/**
 * Groups in a kept list, the way a browser gathers tabs: a named run of
 * notes or gems that folds away under one row. A group belongs to one
 * list (`writing`, `nugget` for Gems, or `goal`, the names your own order is
 * kept under), and each note in one says which, and where in it, on its own
 * row: Writing's in a note's `group_id`, Gems' in its `gem_group_id` (a gem is
 * a note, kept things, 19 Dec, so it may stand in one group of each), and
 * goals' in `nuggets`.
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

/** Writing's list: its notes are captures. 'article', its name until every note became one kind (18 Dec), is read as it. */
export const WRITING = 'writing'
const listName = (list: string): string => (list === 'article' ? WRITING : list)
/**
 * The three places a group's notes may be kept: the table, the columns naming its group and its place in it, how it
 * says a note is still in use (not in the Bin), when a row was made, and what a window opens it as.
 */
const PLACES = [
  { list: WRITING, table: 'captures', group: 'group_id', order: 'group_order', alive: "status != 'discarded'", made: 'captured_at', type: "'capture'" },
  { list: 'nugget', table: 'captures', group: 'gem_group_id', order: 'gem_group_order', alive: "status != 'discarded'", made: 'captured_at', type: "'capture'" },
  { list: 'goal', table: 'nuggets', group: 'group_id', order: 'group_order', alive: 'binned_at is null', made: 'created_at', type: 'tier' }
] as const
type Place = (typeof PLACES)[number]
/** Where a list's notes say their group: Writing's and Gems' in notes, any other (goals) in `nuggets`. */
const placeOf = (list: string): Place => PLACES.find((one) => one.list === listName(list)) ?? PLACES[2]
/** `sql` for one place: `{t}` its table, `{g}` and `{o}` its group and order columns, `{alive}`, `{made}`, `{type}`. */
const fill = (sql: string, place: Place): string =>
  sql.replaceAll('{t}', place.table).replaceAll('{g}', place.group).replaceAll('{o}', place.order).replaceAll('{alive}', place.alive).replaceAll('{made}', place.made).replaceAll('{type}', place.type)
/** Every place's rows answering `sql`, together: a group's id is in one place's column only. */
const fromBoth = <T>(sql: string, ...args: (string | number | null)[]): T[] =>
  PLACES.flatMap((place) => database().prepare(fill(sql, place)).all(...args) as T[])
/** The same change made in every place: written by a group's id, it touches only that group's own column. */
const inBoth = (sql: string, ...args: (string | number | null)[]): void => {
  for (const place of PLACES) database().prepare(fill(sql, place)).run(...args)
}
/** The place a group's notes are in, read from the group's own list. */
const placeOfGroup = (id: string): Place => placeOf((database().prepare('select list from note_groups where id = ?').get(id) as { list: string } | undefined)?.list ?? WRITING)

/** Folders gone, in the order given, each only if it holds no note and no folder (a bring-in's Undo: index.ts bringLinked). */
export function dropEmptyGroups(ids: string[]): void {
  const db = database()
  atomically(() => {
    for (const id of ids) {
      if (fromBoth('select 1 from {t} where {g} = ? or folder_id = ? limit 1', id, id).length || db.prepare('select 1 from note_groups where parent_id = ? limit 1').get(id)) continue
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
    where folder = 0 and list in ('${WRITING}', 'nugget')${wanted ? ` and id in (${wanted.map(() => '?').join(', ')})` : ''}`).all(...(wanted ?? [])) as { id: string; parent: string | null; list: string }[]
  const gone: string[] = []
  atomically(() => {
    for (const row of rows) {
      if (db.prepare('select 1 from note_groups where parent_id = ? limit 1').get(row.id)) continue
      const place = placeOf(row.list)
      const notes = db.prepare(fill('select id, {o} as "order" from {t} where {g} = ? and {alive} order by {o}', place)).all(row.id) as { id: string; order: number | null }[]
      if (notes.length >= 2) continue
      db.prepare('insert or replace into group_gone (id, was, notes) values (?, ?, ?)').run(row.id, JSON.stringify(row), JSON.stringify(notes))
      // Its lone note goes into whatever held the group (a group in a group), or loose in the list.
      db.prepare(fill('update {t} set {g} = ?, {o} = null where {g} = ? and {alive}', place)).run(row.parent, row.id)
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
  const asked = [...new Set(fromBoth<{ id: string }>(`select distinct {g} as id from {t} where id in (${noteIds.map(() => '?').join(', ')}) and {g} is not null`, ...noteIds).map((one) => one.id))].map((id) => ({ id }))
  let back = false
  atomically(() => {
    for (const { id } of asked) {
      if (db.prepare('select 1 from note_groups where id = ?').get(id)) continue
      const kept = db.prepare('select was, notes from group_gone where id = ?').get(id) as { was: string; notes: string } | undefined
      if (!kept) continue
      const was = JSON.parse(kept.was) as { id: string; list: string; name: string; icon: string | null; color: string | null; folded: number; made: string; parent: string | null }
      db.prepare('insert or replace into note_groups (id, list, name, icon, color, folded, created_at, parent_id, folder) values (?, ?, ?, ?, ?, ?, ?, ?, 0)')
        .run(was.id, was.list, was.name, was.icon, was.color, was.folded, was.made, was.parent)
      const place = placeOf(was.list)
      for (const one of JSON.parse(kept.notes) as { id: string; order: number | null }[])
        db.prepare(fill("update {t} set {g} = ?, {o} = ? where id = ? and coalesce({g}, '') = coalesce(?, '')", place)).run(id, one.order, one.id, was.parent)
      // Back where its first note stands in the list's own order.
      const first = db.prepare(fill('select min(o.position) as at from note_order o join {t} n on n.id = o.id where o.list = ? and n.{g} = ?', place)).get(was.list, id) as { at: number | null }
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
  return [...new Set(fromBoth<{ id: string }>(`select distinct {g} as id from {t} where id in (${noteIds.map(() => '?').join(', ')}) and {g} is not null`, ...noteIds).map((one) => one.id))]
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
    fromBoth<{ id: string; order: number | null; made: string }>('select id, {o} as "order", {made} as made from {t} where {g} = ?', id)
      .sort((a, b) => (a.order ?? -Infinity) - (b.order ?? -Infinity) || (a.made < b.made ? -1 : a.made > b.made ? 1 : 0)).map((row) => row.id)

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
    (db.prepare('select id, name, icon, color, folded, parent_id as parent, folder from note_groups where list = ? order by created_at').all(listName(list)) as Omit<Group, 'members'>[])
      .map((group) => ({ ...group, members: members(group.id) })))

  // A whole list's shape at once: what a drag, a new group or a step with the keys leaves.
  handle('groups:arrange', (asked: string, layout: Layout) => {
    const list = listName(asked)
    const place = placeOf(list)
    atomically(() => {
      if (layout.make) db.prepare('insert into note_groups (id, list, name, folder, created_at) values (?, ?, ?, ?, ?)').run(layout.make.id, list, layout.make.name, layout.make.folder ? 1 : 0, now())
      // An Undo of what took a group apart brings it back as it was.
      for (const one of layout.revive ?? [])
        db.prepare('insert or ignore into note_groups (id, list, name, icon, color, folded, folder, created_at) values (?, ?, ?, ?, ?, ?, ?, ?)').run(one.id, list, one.name, one.icon, one.color, one.folded, one.folder ?? 1, now())
      const placed = new Set<string>()
      const put = db.prepare(fill('update {t} set {g} = ?, {o} = ? where id = ?', place))
      // A note of the Inbox's moved out of the group it came in (or into another) in Writing has a place now: kept in
      // Writing. (Gems' and goals' groups say nothing of where a note is kept.)
      const moved = place.list === WRITING
        ? db.prepare("update captures set status = 'filed' where id = ? and status = 'open' and coalesce(group_id, '') != coalesce(?, '')")
        : { run: (_id: string, _group: string | null): void => undefined }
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
      inBoth('update {t} set {g} = ?, {o} = null where {g} = ?', group.parent as string | null, id)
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
      const notes = fromBoth<{ type: string; id: string; order: number | null }>('select {type} as type, id, {o} as "order" from {t} where {g} = ? and {alive}', at)
        .sort((a, b) => (a.order ?? -Infinity) - (b.order ?? -Infinity)).map(({ type, id }) => ({ type, id }))
      return { notes: [...notes, ...subs.flatMap((one) => one.notes)], groups: [...subs.flatMap((one) => one.groups), at] }
    }
    return gather(id)
  })
  handle('groups:restore', (was: { group: Record<string, string | number | null>; ids: string[]; subs?: string[]; position?: number | null }) => {
    const { id, list, name, icon, color, folded, createdAt, parent, folder } = was.group
    atomically(() => {
      db.prepare('insert or replace into note_groups (id, list, name, icon, color, folded, created_at, parent_id, folder) values (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(id, list, name, icon, color, folded, createdAt, parent ?? null, folder ?? 1)
      // Into its own list's column: a gem may stand in a group of Writing's and one of Gems' at once.
      const place = placeOf(String(list))
      was.ids.forEach((one, at) => db.prepare(fill('update {t} set {g} = ?, {o} = ? where id = ?', place)).run(String(id), at, one))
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
  handle('groups:clone', (asked: string, ids: string[]) => {
    const list = listName(asked)
    const place = placeOf(list)
    const table = place.table
    // A copy is a note of its own: its own id and number, made now, not pinned or reminded, not where anything came from.
    // Just after its own in this list's group (a gem copied on Gems keeps its place in Writing as it is).
    const own = table === 'captures'
      ? ['id', 'number', place.order, 'captured_at', 'edited_at', 'original_body', 'exited_at', 'first_used_at', 'surfaced_at', 'pinned_at', 'remind_at', 'origin_id', 'imported_at', 'last_visited_at']
      : ['id', place.order, 'created_at', 'updated_at', 'pinned_at', 'remind_at', 'capture_id']
    const columns = (db.prepare(`pragma table_info(${table})`).all() as { name: string }[]).map((one) => one.name).filter((name) => !own.includes(name))
    const made: string[] = []
    atomically(() => {
      const clone = table === 'captures'
        ? db.prepare(`insert into captures (id, number, ${place.order}, captured_at, ${columns.join(', ')})
          select ?, (select coalesce(max(number), 0) + 1 from captures), ${place.order} + 0.5, ?, ${columns.join(', ')} from captures where id = ?`)
        : db.prepare(`insert into nuggets (id, ${place.order}, created_at, updated_at, ${columns.join(', ')})
          select ?, ${place.order} + 0.5, ?, ?, ${columns.join(', ')} from nuggets where id = ?`)
      const order = (db.prepare('select id from note_order where list = ? order by position').all(list) as { id: string }[]).map((row) => row.id)
      for (const one of ids) {
        const fresh = randomUUID()
        if (table === 'captures') clone.run(fresh, now(), one)
        else clone.run(fresh, now(), now(), one)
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
      for (const one of ids) (inBoth('delete from {t} where id = ?', one), db.prepare('delete from note_order where id = ?').run(one))
      db.exec(`delete from note_groups where folder = 0 and not exists (select 1 from nuggets where nuggets.group_id = note_groups.id)
        and not exists (select 1 from captures where captures.group_id = note_groups.id or captures.gem_group_id = note_groups.id)`)
    })
    changed()
    return true
  })

  // An empty group, a folder made from the sidebar: in `parent`, or at the top level.
  handle('groups:make', (list: string, name: string, parent: string | null = null, folder = true) => {
    const id = randomUUID()
    db.prepare('insert into note_groups (id, list, name, parent_id, folder, created_at) values (?, ?, ?, ?, ?, ?)').run(id, listName(list), name, parent, folder ? 1 : 0, now())
    changed()
    return id
  })
  // Gone for good, a folder: what it held stays where it was, in the group that held it.
  handle('groups:delete', (id: string) => {
    const group = db.prepare('select parent_id as parent from note_groups where id = ?').get(id) as { parent: string | null } | undefined
    if (!group) return false
    atomically(() => {
      inBoth('update {t} set {g} = ? where {g} = ?', group.parent, id)
      db.prepare('update note_groups set parent_id = ? where parent_id = ?').run(group.parent, id)
      db.prepare('delete from note_order where id = ?').run(KEY + id)
      db.prepare('delete from note_groups where id = ?').run(id)
    })
    changed()
    return true
  })
  // Notes put in a group (or none, null) at its end, each, in `list`'s groups (Writing's when not said; a gem may stand
  // in one of Writing's and one of Gems' at once, so taken out of a group, the list says which); gives back where they
  // were, for Undo to put them there again.
  handle('groups:place', (moves: { id: string; group: string | null; order?: number | null }[], list: string = WRITING) => {
    const at = (move: { group: string | null }): Place => (move.group ? placeOfGroup(move.group) : placeOf(list))
    const was = moves.map((move) => db.prepare(fill('select id, {g} as "group", {o} as "order" from {t} where id = ?', at(move))).get(move.id) as { id: string; group: string | null; order: number | null } | undefined)
    atomically(() => {
      for (const move of moves) {
        const place = at(move)
        const end = move.group ? ((db.prepare(fill('select max({o}) as at from {t} where {g} = ?', place)).get(move.group) as { at: number | null }).at ?? -1) : null
        db.prepare(fill('update {t} set {g} = ?, {o} = ? where id = ?', place)).run(move.group, move.order !== undefined ? (move.order ?? null) : move.group ? (end ?? -1) + 1 : null, move.id)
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

  // A new note at the end of the group, of the list's own kind: in one of Writing's folders or Writing's list, a note
  // kept there; in Gems', a note marked to remember; in a goal group, a goal.
  handle('groups:note', (id: string) => {
    const group = db.prepare('select list from note_groups where id = ?').get(id) as { list: string } | undefined
    if (!group) return null
    const list = listName(group.list)
    // A folder (every folder is Writing's): a note in it, as "New page" makes one there.
    if (list === 'folders') {
      const { id: fresh } = keptNote({ folder: id })
      changed()
      return fresh
    }
    const place = placeOf(list)
    const last = (db.prepare(fill('select max({o}) as at from {t} where {g} = ?', place)).get(id) as { at: number | null }).at ?? -1
    let fresh = ''
    atomically(() => {
      if (place.list === WRITING) fresh = keptNote({ group: id, groupOrder: last + 1 }).id
      else if (place.list === 'nugget') {
        fresh = rememberedNote({ body: null }).id
        db.prepare('update captures set gem_group_id = ?, gem_group_order = ? where id = ?').run(id, last + 1, fresh)
      } else {
        // A new goal in a goal group is a someday one until it is given a day.
        fresh = randomUUID()
        db.prepare("insert into nuggets (id, tier, kind, title, body, created_at, updated_at, group_id, group_order) values (?, 'goal', 'note', '', 'null', ?, ?, ?, ?)").run(fresh, now(), now(), id, last + 1)
      }
      const end = db.prepare(fill('select max(position) as at from note_order where list = ? and id in (select id from {t} where {g} = ?)', place)).get(list, id) as { at: number | null }
      if (end.at !== null) db.prepare('insert or replace into note_order (list, id, position) values (?, ?, ?)').run(list, fresh, end.at + 0.5)
    })
    changed()
    return fresh
  })
}
