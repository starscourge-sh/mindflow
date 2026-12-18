import { existsSync, mkdirSync } from 'fs'
import { join } from 'path'
import type { DatabaseSync } from 'node:sqlite'

/**
 * One kind of note (18 Dec 2026): Writing's pages, the `nuggets` rows with tier 'article', move into `captures`, the one
 * note table. Gems, questions, goals and cards stay in `nuggets`. Ids stay the same, so versions, glosses, task links
 * and every bare-id link already point at the right note; a link written `article:<id>` loses its prefix.
 *
 * Once a book, counted in the file (user_version 8). A copy of the book is made first and must succeed; then one
 * transaction, checked by its counts before it commits: anything off and the book is left exactly as it was. No
 * Electron in here, so a test runs it on a book of its own (test/one-note.test.ts); one-note-start.ts runs it at start.
 */

export const ONE_NOTE_VERSION = 8

/** What the move did, kept as the setting `oneNote`: the renderer moves its saved tabs and editor keys by `ids`. */
export interface OneNote {
  at: string
  ids: string[]
  backup: string | null
}

export type OneNoteResult = { moved: true; done: OneNote } | { moved: false; why: string }

/** Columns a page carries over into a note, by the note's column name (a page's own name where they differ). */
const KEPT = ['pinned_at', 'remind_at', 'attribution', 'medium', 'page_url', 'archived_at', 'archived_was', 'fields', 'aliases',
  'kind_was', 'folder_id', 'origins', 'written_from', 'group_id', 'group_order', 'source_at', 'revisions', 'starred_at', 'last_visited_at', 'binned_was']
/** A page's columns read into its note in other ways (named here so the check below knows them). */
const READ = ['id', 'tier', 'title', 'kind', 'body', 'created_at', 'updated_at', 'source', 'private', 'surfacing_weight',
  'capture_id', 'binned_at', 'unsorted']

/** Columns a note needs to hold everything a page had. */
const NEW_COLUMNS = ['group_id text', 'group_order real', 'source_at text', 'revisions integer not null default 0', 'starred_at text', 'last_visited_at text', 'origins text', 'written_from text']

/** Every place a note's words are kept, where a link to a page may be written. */
const WORDS: [table: string, column: string][] = [
  ['captures', 'body'], ['captures', 'original_body'], ['nuggets', 'body'], ['versions', 'body'],
  ['day_pages', 'body'], ['period_pages', 'body'], ['tasks', 'notes'], ['future_notes', 'body']
]
/** A link or embed to a page, as the editor writes it (and as a script that spaced its JSON did), and as Markdown. */
const LINKS: [from: string, to: string][] = [['"id":"article:', '"id":"'], ['"id": "article:', '"id": "'], ['[[@article:', '[[@']]

const count = (db: DatabaseSync, sql: string): number => Number((db.prepare(sql).get() as { n: number | bigint }).n)
const columnsOf = (db: DatabaseSync, table: string): Map<string, string | null> =>
  new Map((db.prepare(`select name, dflt_value as dflt from pragma_table_info('${table}')`).all() as { name: string; dflt: string | null }[]).map((one) => [one.name, one.dflt]))

/** Today on this Mac's calendar, as a backup's name has it: 2026-12-18. */
const today = (): string => new Date().toLocaleDateString('sv')

/**
 * The move. `backupDir` is the folder the copy goes in (null: no copy, for a test); `versionTriggers` makes the
 * version triggers again once it is done (version-rule.ts). Safe to run every start: a book already moved does nothing.
 */
export function oneNote(db: DatabaseSync, { backupDir, versionTriggers, now = () => new Date().toISOString() }:
  { backupDir: string | null; versionTriggers: (db: DatabaseSync) => void; now?: () => string }): OneNoteResult {
  const version = Number((db.prepare('pragma user_version').get() as { user_version: number }).user_version)
  if (version >= ONE_NOTE_VERSION) return { moved: false, why: 'already one kind of note' }

  const pages = count(db, "select count(*) as n from nuggets where tier = 'article'")

  // 1. The copy first: if it cannot be made, nothing is touched, and the next start tries again.
  let backup: string | null = null
  if (pages && backupDir) {
    try {
      mkdirSync(backupDir, { recursive: true })
      const base = `haligtree-before-one-note-${today()}`
      backup = join(backupDir, `${base}.db`)
      for (let n = 2; existsSync(backup) && n < 100; n++) backup = join(backupDir, `${base}-${n}.db`)
      db.prepare('vacuum into ?').run(backup)
    } catch (error) {
      const code = (error as NodeJS.ErrnoException | undefined)?.code ?? ''
      return { moved: false, why: code === 'ENOSPC' ? 'The backup failed: the disk is full' : `The backup failed: ${(error as Error)?.message ?? 'unknown'}` }
    }
  }

  const nugget = columnsOf(db, 'nuggets')
  const tables = new Set((db.prepare("select name from sqlite_master where type = 'table'").all() as { name: string }[]).map((one) => one.name))
  const at = now()
  // 2. One transaction.
  db.exec('begin')
  try {
    // A note holds all a page could: added whether or not there are pages, so every book has the same columns.
    const had = columnsOf(db, 'captures')
    for (const definition of NEW_COLUMNS) if (!had.has(definition.split(' ')[0])) db.exec(`alter table captures add column ${definition}`)
    const note = columnsOf(db, 'captures')

    // 3. Without these, deleting the pages from `nuggets` would delete every version of them, and the rewrite below would
    // save a version of every note it touches. Made again after (versionTriggers); a rollback brings them back too.
    for (const trigger of ['nuggets_versions_gone', 'captures_versions', 'nuggets_versions', 'day_pages_versions']) db.exec(`drop trigger if exists ${trigger}`)

    const before = {
      captures: count(db, 'select count(*) as n from captures'),
      nuggets: count(db, 'select count(*) as n from nuggets'),
      versions: count(db, 'select count(*) as n from versions')
    }

    // 5. A page with something in a column a note has no place for is never moved: the whole move rolls back and says which.
    const unplaced: string[] = []
    for (const [name, dflt] of nugget) {
      if (KEPT.includes(name) || READ.includes(name)) continue
      const empty = `"${name}" is null or "${name}" = ''${dflt !== null ? ` or "${name}" = ${dflt}` : ''}`
      const n = count(db, `select count(*) as n from nuggets where tier = 'article' and not (${empty})`)
      if (n) unplaced.push(`${name} (${n})`)
    }
    if (unplaced.length) throw new Error(`Pages hold words in columns a note has no place for: ${unplaced.join(', ')}`)

    // 4. Each page becomes a note: numbered after the last note, oldest first; in the Bin, in the Inbox (an import not yet
    // sorted), or kept in Writing.
    const from = (name: string, otherwise = 'null'): string => (nugget.has(name) ? `"${name}"` : otherwise)
    const unsorted = nugget.has('unsorted') ? 'unsorted = 1' : '0'
    const binned = nugget.has('binned_at') ? 'binned_at is not null' : '0'
    const kept = KEPT.filter((name) => note.has(name))
    const into = ['id', 'number', 'title', 'kind', 'status', 'body', 'captured_at', 'source', 'named', 'imported_at', 'edited_at', 'private',
      'surfacing_weight', 'origin_id', 'exited_at', ...kept]
    const values = ['id', `(select coalesce(max(number), 0) from captures) + row_number() over (order by created_at, id)`, "coalesce(title, '')", 'kind',
      `case when ${binned} then 'discarded' when ${unsorted} and ${from('folder_id')} is null then 'open' else 'filed' end`,
      'body', 'created_at', `coalesce(${from('source')}, '')`, '1', `case when coalesce(${from('source')}, '') != '' then created_at end`,
      from('updated_at'), `coalesce(${from('private')}, 0)`, `coalesce(${from('surfacing_weight')}, 1)`, from('capture_id'),
      `case when ${binned} then ${from('binned_at')} end`, ...kept.map((name) => from(name))]
    const ids = (db.prepare("select id from nuggets where tier = 'article' order by created_at, id").all() as { id: string }[]).map((one) => one.id)
    db.exec(`insert into captures (${into.join(', ')}) select ${values.join(', ')} from nuggets where tier = 'article'`)

    // 6. Links and embeds to a page are links to a note now: the bare id.
    for (const [table, column] of WORDS) {
      if (!tables.has(table) || !columnsOf(db, table).has(column)) continue
      const rewritten = LINKS.reduce((text, [a, b]) => `replace(${text}, '${a}', '${b}')`, `"${column}"`)
      db.exec(`update "${table}" set "${column}" = ${rewritten} where instr("${column}", 'article:') > 0`)
    }
    // A card's words worked out from a note, kept only to save working them out again: gone, made again when asked.
    if (tables.has('card_tries')) db.exec(`delete from card_tries where ${LINKS.map(([a]) => `instr(body, '${a}') > 0`).join(' or ')}`)
    // Where a page was named by its type: the note's type now.
    const retype = (table: string, column: string): void => {
      if (tables.has(table) && columnsOf(db, table).has(column)) db.exec(`update "${table}" set "${column}" = 'capture' where "${column}" = 'article'`)
    }
    retype('note_opens', 'type')
    retype('reading_queue', 'item_type')
    retype('project_board_notes', 'type')
    if (tables.has('feed_reacts')) {
      db.exec("update or ignore feed_reacts set key = 'capture:' || substr(key, 9) where key like 'article:%'")
      db.exec("delete from feed_reacts where key like 'article:%'")
    }
    // Start fresh's record of what it archived, and the words written each day, name a page as a gem: a note now.
    const moved = "id in (select id from nuggets where tier = 'article')"
    if (tables.has('fresh_away')) {
      db.exec(`update or ignore fresh_away set kind = 'capture' where kind = 'nugget' and ${moved}`)
      db.exec(`delete from fresh_away where kind = 'nugget' and ${moved}`)
    }
    if (tables.has('word_days')) db.exec(`update word_days set kind = 'capture' where kind = 'nugget' and ${moved}`)
    // The Feed's shown cards each day, a JSON list of keys (a pair's keys inside its own JSON): a page's key is a note's.
    if (tables.has('feed_days')) db.exec(`update feed_days set keys = replace(keys, '"article:', '"capture:') where instr(keys, '"article:') > 0`)
    // Writing's own order and its groups (the ⌘G panels): the list is 'writing'. An old folder the 19 Nov move has not
    // moved yet keeps its list, for that move (folders.ts `moveFolders`) to find.
    if (tables.has('note_order')) {
      db.exec("update or ignore note_order set list = 'writing' where list = 'article'")
      db.exec("delete from note_order where list = 'article'")
    }
    if (tables.has('note_groups'))
      db.exec(`update note_groups set list = 'writing' where list = 'article'${columnsOf(db, 'note_groups').has('folder') ? ' and folder = 0' : ''}`)
    // The 19 Nov move's record names pages as pages: it can no longer be undone.
    const folderMove = db.prepare("select value from settings where key = 'folderMove'").get() as { value: string } | undefined
    if (folderMove) {
      let said: Record<string, unknown> = {}
      try { said = JSON.parse(folderMove.value) as Record<string, unknown> } catch { /* Unreadable: made again with the mark alone. */ }
      if (said.at && !said.undone) db.prepare("update settings set value = ? where key = 'folderMove'").run(JSON.stringify({ ...said, undone: at }))
    }

    // 7. The pages leave `nuggets`.
    db.exec("delete from nuggets where tier = 'article'")

    // 8. Everything counted: a note for every page, no gem lost, no version lost or made.
    const after = {
      captures: count(db, 'select count(*) as n from captures'),
      nuggets: count(db, 'select count(*) as n from nuggets'),
      versions: count(db, 'select count(*) as n from versions')
    }
    if (after.captures !== before.captures + pages || after.nuggets !== before.nuggets - pages || after.versions !== before.versions)
      throw new Error(`The counts did not add up: notes ${before.captures} + ${pages} = ${after.captures}, gems ${before.nuggets} - ${pages} = ${after.nuggets}, versions ${before.versions} = ${after.versions}`)
    // 9. Said, and counted in the file.
    const done: OneNote = { at, ids, backup }
    db.prepare("insert or replace into settings (key, value) values ('oneNote', ?)").run(JSON.stringify(done))
    db.exec(`pragma user_version = ${ONE_NOTE_VERSION}`)
    db.exec('commit')
    return { moved: true, done }
  } catch (error) {
    db.exec('rollback')
    return { moved: false, why: (error as Error)?.message ?? String(error) }
  } finally {
    // 10. The version triggers, as every start makes them.
    versionTriggers(db)
  }
}
