import { ipcMain } from 'electron'
import { randomUUID } from 'crypto'

import { atomically, changed, database, noteTable } from './captures'
import { FOLDER_DEPTH, LIST, offerArchive } from './folders'

/**
 * Notes brought in from another app (Apple Notes, an Obsidian vault) land in
 * Folders, a folder for each folder they were in, kept there (filed) like any
 * note filed by hand. A gem brought in is "not yet sorted" (`nuggets.unsorted`)
 * until it is kept, tagged, moved or put in the Bin; a note is not yet sorted
 * while it is in the Inbox.
 */

/** Where every import of a kind lands, at the top of Folders: one folder named after where things came from. */
export type ImportKind = 'Obsidian' | 'Notion' | 'Markdown' | 'Apple Notes' | 'Anki' | 'Files'

/**
 * Put these imported things into Folders, in one folder named after where they came from ("Obsidian", "Notion",
 * "Apple Notes", "Anki", "Markdown", "Files"), and inside it the source's own folders at their own paths, as deep as
 * folders go (deeper ones come into the last level, named by the rest of their path, "Acme / 2024"). A second import
 * of the same kind goes into the same folder: a folder of that name already in the same place takes them in. A path
 * of [] is the kind's folder itself, for things at the source's top. `ids` and `captures` are notes or gems, either:
 * a note leaves the Inbox for its folder, as filing one by hand does (folders.ts `fileThings`).
 */
/** `made`: given, the folders it had to make are added to it, outermost first. */
export function fileIntoGroups(folders: { path: string[]; ids: string[]; captures?: string[] }[], made?: string[], source: ImportKind = 'Markdown'): { name: string; count: number }[] {
  const { named, puts } = foldersFor(folders, made, source)
  atomically(() => {
    for (const put of puts) fileSome(put, put.ids, put.captures)
  })
  changed()
  return named
}

/** Things put in their folder, a write for all of them: one by one, 30,000 cards took 30,000 writes. */
function fileSome(put: { folder: string }, ids: readonly string[], captures: readonly string[]): void {
  const db = database()
  if (ids.length) db.prepare('update nuggets set folder_id = ? where id in (select value from json_each(?))').run(put.folder, JSON.stringify(ids))
  // `ids` and `captures` are notes or gems, either (one-note): each is in one table, so both are set.
  const notes = [...ids, ...captures]
  if (notes.length)
    db.prepare(`update captures set folder_id = ?, status = case when status = 'open' then 'filed' else status end where id in (select value from json_each(?))`).run(put.folder, JSON.stringify(notes))
}

/**
 * The folder for a path under a kind's own folder ("Anki", then "Biology › Cells"), found, or made with the folders
 * above it, as `fileIntoGroups` files them; each path asked once. Asked as a deck's first card is written, an Anki
 * import puts every card in its folder as it writes it (anki-apkg.ts), where filing 30,000 cards after held the app seconds.
 */
export function folderFinder(source: ImportKind, made?: string[]): (path: string[]) => string {
  const db = database()
  const find = db.prepare(`select id from note_groups where list = '${LIST}' and name = ? and coalesce(parent_id, '') = ? order by created_at limit 1`)
  const make = db.prepare(`insert into note_groups (id, list, name, parent_id, folder, starred, created_at) values (?, '${LIST}', ?, ?, 1, ?, ?)`)
  const end = db.prepare(`select max(position) as at from note_order where list = '${LIST}'`)
  const order = db.prepare(`insert or replace into note_order (list, id, position) values ('${LIST}', ?, ?)`)
  const found = new Map<string, string>()
  // The kind's own folder takes one level before the source's folders start.
  const room = FOLDER_DEPTH - 1
  return (path) => {
    const inner = path.length > room ? [...path.slice(0, room - 1), path.slice(room - 1).join(' / ')] : path
    const key = JSON.stringify(inner)
    const known = found.get(key)
    if (known) return known
    let id: string | null = null
    for (const [at, name] of [source, ...inner].entries()) {
      const parent: string | null = id
      id = (find.get(name, parent ?? '') as { id: string } | undefined)?.id ?? null
      if (!id) {
        make.run((id = randomUUID()), name, parent, at === 0 ? 1 : 0, new Date().toISOString())
        // A source's "Archive" (Obsidian boards make one): offered once to be archived instead (folders.ts `offers`).
        if (at > 0 && /^archived?$/i.test(name.trim())) offerArchive(id)
        order.run('g:' + id, ((end.get() as { at: number | null }).at ?? -1) + 1)
        made?.push(id)
      }
    }
    found.set(key, id!)
    return id!
  }
}

/** What each path names, as the import's notice says it ("Anki › Biology › Cells"). */
const folderNamed = (source: ImportKind, path: string[]): string => {
  const room = FOLDER_DEPTH - 1
  const inner = path.length > room ? [...path.slice(0, room - 1), path.slice(room - 1).join(' / ')] : path
  return [source, ...inner].join(' › ')
}

/** The folders things go in, found or made (one write), and what goes in each. */
function foldersFor(folders: { path: string[]; ids: string[]; captures?: string[] }[], made: string[] | undefined, source: ImportKind): {
  named: { name: string; count: number }[]
  puts: { folder: string; ids: string[]; captures: string[] }[]
} {
  const named: { name: string; count: number }[] = []
  const puts: { folder: string; ids: string[]; captures: string[] }[] = []
  atomically(() => {
    const folderOf = folderFinder(source, made)
    for (const one of folders) {
      const captures = one.captures ?? []
      if (!one.ids.length && !captures.length) continue
      puts.push({ folder: folderOf(one.path), ids: one.ids, captures })
      named.push({ name: folderNamed(source, one.path), count: one.ids.length + captures.length })
    }
  })
  return { named, puts }
}

/** The folder a kind of import lands in ("Obsidian"), for its closing card to open. */
export function importFolder(source: ImportKind): { id: string; name: string } | null {
  const db = database()
  const row = db.prepare(`select id, name from note_groups where list = '${LIST}' and parent_id is null and name = ? order by created_at limit 1`).get(source) as { id: string; name: string } | undefined
  return row ?? null
}

/**
 * Where an import's notes went, in one line: the group, or how many groups,
 * and any lone note that stayed in the list outside them ("1 on its own"),
 * so the count adds up to what came in.
 */
/** `unsorted`: how many of them are marked not yet sorted (pages and gems are; notes filed from the Inbox are not). */
export function filedSaid(groups: { name: string; count: number }[], made: number, unsorted = made): string {
  if (!made) return ''
  const grouped = groups.reduce((sum, one) => sum + one.count, 0)
  const loose = made - grouped
  const they = made === 1 ? 'It is' : 'They are'
  const where = groups.length === 1 ? `“${groups[0].name}”` : `${groups.length.toLocaleString()} folders under “${groups[0].name.split(' › ')[0]}”, one for each of its folders`
  // Said only of the ones it is true of: every one, some ("12 of them"), or none.
  const marked = unsorted >= made ? ', marked not yet sorted' : unsorted > 0 ? `, ${unsorted.toLocaleString()} of them marked not yet sorted` : ''
  if (!groups.length) return `${they} in Writing${marked}.`
  // Pages in Writing and the odd quote or word in Gems: said by where they are kept, true of both.
  if (loose <= 0) return `${they} kept in ${where}${marked}.`
  return `${grouped.toLocaleString()} ${grouped === 1 ? 'is' : 'are'} kept in ${where}, ${loose.toLocaleString()} in no folder${marked}.`
}

export function registerNoteImports(): void {
  const db = database()
  // Kept, or put back to sort again by Undo: a gem's mark, or a note's place (kept in Writing, or in the Inbox again
  // when it is in no folder; one in a folder stays kept there).
  ipcMain.handle('haligtree:imports:sorted', (_event, ids: unknown, sorted: unknown) => {
    const list = Array.isArray(ids) ? ids.map(String) : []
    const set = db.prepare('update nuggets set unsorted = ? where id = ?')
    const keep = db.prepare(sorted ? "update captures set status = 'filed' where id = ? and status = 'open'" : "update captures set status = 'open', group_id = null, group_order = null where id = ? and status = 'filed' and folder_id is null")
    atomically(() => list.forEach((id) => (set.run(sorted ? 0 : 1, id), keep.run(id))))
    changed()
    return true
  })
  // Moved, which sorts it: into another of Writing's groups, or out of every group (null).
  // What it was comes back, for Undo to put it where it was, not yet sorted again.
  // `unsorted` for a gem; `status` for a note (captures), its place in or out of the Inbox.
  type Was = { id: string; group: string | null; order: number | null; unsorted: number; status?: string }
  ipcMain.handle('haligtree:imports:move', (_event, id: unknown, group: unknown) => {
    const table = noteTable(String(id))
    if (!table) return null
    const was = db.prepare(`select id, group_id as "group", group_order as "order", ${table === 'nuggets' ? 'unsorted' : "0 as unsorted, status"} from ${table} where id = ?`).get(String(id)) as Was
    const into = typeof group === 'string' ? group : null
    const end = into ? ((db.prepare(`select max(group_order) as at from ${table} where group_id = ?`).get(into) as { at: number | null }).at ?? -1) + 1 : null
    db.prepare(`update ${table} set group_id = ?, group_order = ?${table === 'nuggets' ? ', unsorted = 0' : ", status = case when status = 'open' then 'filed' else status end"} where id = ?`).run(into, end, was.id)
    changed()
    return was
  })
  ipcMain.handle('haligtree:imports:unmove', (_event, was: Was) => {
    if (was.status !== undefined) db.prepare('update captures set group_id = ?, group_order = ?, status = ? where id = ?').run(was.group, was.order, was.status, was.id)
    else db.prepare('update nuggets set group_id = ?, group_order = ?, unsorted = ? where id = ?').run(was.group, was.order, was.unsorted, was.id)
    changed()
    return true
  })
}
