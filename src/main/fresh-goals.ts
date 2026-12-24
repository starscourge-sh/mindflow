import type { DatabaseSync } from 'node:sqlite'
import { randomUUID } from 'node:crypto'
import { LIGHT } from './light-subtask.ts'
import { personKey } from './names.ts'

/** What Start fresh put away, each with where it was (start-fresh.ts). */
export const AWAY = 'fresh_away'

/** The goals Start fresh puts on ice: open, with a day counting down, in sight. */
export const GOALS = "tier = 'goal' and goal_at is not null and closed_at is null and binned_at is null and archived_at is null"

const read = (db: DatabaseSync, key: string): unknown => {
  try {
    const row = db.prepare('select value from settings where key = ?').get(key) as { value: string } | undefined
    return row ? JSON.parse(row.value) : null
  } catch {
    return null
  }
}

/**
 * Once, for a book that ran Start fresh before it put goals on ice (18 Dec 2026): every goal it would have put there (made
 * before the fresh moment, still open with a day, never put away by Start fresh) goes on ice at `now`, as if that Start
 * fresh had done it, and is written to fresh_away so Goals' “On ice” brings it back the same way, its day moved out by the
 * days from `now`, the moment it left sight. The owner's book still showed "Full electric package: 1,800 USD, 378 days
 * left" under "Needs you now" after starting fresh (18 Dec). Nothing is deleted. The setting 'freshGoals' marks it done
 * for that fresh moment, so a goal the person takes off ice is never put back. Gives back how many went on ice.
 */
export function iceGoalsLeft(db: DatabaseSync, now: string): number {
  const at = (read(db, 'startFresh') as { at?: unknown } | null)?.at
  if (typeof at !== 'string' || read(db, 'freshGoals') === at) return 0
  db.exec(`create table if not exists ${AWAY} (kind text not null, id text not null, was text not null, at text not null, back_at text, primary key (kind, id))`)
  const ids = (db.prepare(`select id from nuggets where ${GOALS} and created_at < ? and id not in (select id from ${AWAY} where kind = 'goal')`).all(at) as { id: string }[]).map((one) => one.id)
  const own = !db.isTransaction
  if (own) db.exec('begin')
  try {
    for (const id of ids) {
      db.prepare(`insert or replace into ${AWAY} (kind, id, was, at) values ('goal', ?, '{}', ?)`).run(id, now)
      db.prepare("update nuggets set closed_at = ?, closed_how = 'on ice' where id = ?").run(now, id)
    }
    db.prepare("insert or replace into settings (key, value) values ('freshGoals', ?)").run(JSON.stringify(at))
    if (own) db.exec('commit')
  } catch (error) {
    if (own) db.exec('rollback')
    throw error
  }
  return ids.length
}

/**
 * Start fresh's tasks and projects (start-fresh.ts), inside its transaction. Every open task goes on hold where it stands,
 * in its own project and group; only tasks in no project (open ones, and done ones) go into one archived "From before",
 * their light subtasks with them. Then every project is archived, its tasks with it, so the Archive shows each project
 * honestly with its own tasks and bringing it back brings them back in it. Each is written to fresh_away. The owner's
 * book lost 86 open tasks out of nine projects into "From before" and showed the projects as "Nothing yet" (18 Dec:
 * "these projects are not honestly empty"). `before`: the "From before" an earlier Start fresh made, if still there.
 * Gives back how many were put away and the "From before" used (null when nothing needed one).
 */
export function putTasksAway(db: DatabaseSync, at: string, before: string | null): { away: number; project: string | null } {
  // A record not yet brought back is kept: held twice in a minute, the owner's second Start fresh wrote "From before"
  // over where 67 tasks had been, so bringing one back sent it nowhere (18 Dec).
  const record = db.prepare(`insert into ${AWAY} (kind, id, was, at) values (?, ?, ?, ?)
    on conflict (kind, id) do update set was = excluded.was, at = excluded.at, back_at = null where ${AWAY}.back_at is not null`)
  const open = db.prepare(`select id, project_id as project, task_group as 'group', held_at as held from tasks where status = 'open' and not ${LIGHT}`).all() as { id: string; project: string | null; group: string | null; held: string | null }[]
  const doneLoose = (db.prepare(`select id from tasks where status = 'done' and project_id is null and not ${LIGHT}`).all() as { id: string }[]).map((one) => one.id)
  const loose = open.filter((one) => !one.project)
  let project = before && db.prepare("select 1 from note_groups where id = ? and list = 'projects'").get(before) ? before : null
  if ((loose.length || doneLoose.length) && !project) {
    project = randomUUID()
    db.prepare("insert into note_groups (id, list, name, parent_id, folder, starred, created_at, archived_at) values (?, 'projects', 'From before', null, 1, 0, ?, ?)").run(project, at, at)
    const end = db.prepare("select max(position) as at from note_order where list = 'projects'").get() as { at: number | null }
    db.prepare("insert or replace into note_order (list, id, position) values ('projects', ?, ?)").run('g:' + project, (end.at ?? -1) + 1)
  }
  let away = 0
  for (const one of open) {
    record.run('task', one.id, JSON.stringify({ project: one.project, group: one.group, held: one.held }), at)
    if (one.project) db.prepare('update tasks set held_at = coalesce(held_at, ?) where id = ?').run(at, one.id)
    else db.prepare('update tasks set project_id = ?, task_group = null, held_at = coalesce(held_at, ?) where id = ?').run(project, at, one.id)
    away++
  }
  for (const id of doneLoose) {
    record.run('task', id, JSON.stringify({ project: null, group: null, held: null }), at)
    db.prepare('update tasks set project_id = ? where id = ?').run(project, id)
    away++
  }
  // Every task's light subtasks go with it, open or done, into the project it now stands in. A light subtask may keep no
  // project of its own (light-subtask.ts: it is its task's); left so, those of a task in a project (the example book's
  // “Get ready for the Frankenstein book club”, in Book club) stayed in no project when it was archived, so All's
  // “Done 2” listed the two ticked ones after Start fresh (19 Dec). Their group goes too: they sit under their task.
  db.prepare(`update tasks set project_id = (select p.project_id from tasks p where p.id = tasks.step_of), task_group = null
    where project_id is null and ${LIGHT} and (select p.project_id from tasks p where p.id = tasks.step_of) is not null`).run()
  // Every project, its tasks in it: archived where it stands, under Projects' “Archived”; nothing is deleted. A task
  // brought back brings its project back with it (start-fresh.ts broughtBack).
  for (const one of db.prepare("select id from note_groups where list = 'projects' and archived_at is null").all() as { id: string }[]) {
    record.run('project', one.id, '{}', at)
    db.prepare('update note_groups set archived_at = ? where id = ?').run(at, one.id)
    away++
  }
  return { away, project }
}

/**
 * Once, for a book that ran Start fresh before it archived projects (18 Dec 2026): every project made before that fresh
 * moment and still in sight goes to Projects' “Archived”, its tasks with it, written to fresh_away so a task brought back
 * brings its project back. The owner's book still listed nine projects, "work" with "3 in Maybe" and 11 done, after
 * starting fresh. The setting 'freshProjects' marks it done for that fresh moment, so a project the person brings back
 * is never put away again. Gives back how many went.
 */
export function archiveProjectsLeft(db: DatabaseSync, now: string): number {
  const at = (read(db, 'startFresh') as { at?: unknown } | null)?.at
  if (typeof at !== 'string' || read(db, 'freshProjects') === at) return 0
  db.exec(`create table if not exists ${AWAY} (kind text not null, id text not null, was text not null, at text not null, back_at text, primary key (kind, id))`)
  const ids = (db.prepare("select id from note_groups where list = 'projects' and archived_at is null and created_at < ?").all(at) as { id: string }[]).map((one) => one.id)
  // Tasks finished before it in no project go into its "From before" (archived), done, as Start fresh now puts them.
  const before = (read(db, 'startFresh') as { project?: unknown } | null)?.project
  const into = typeof before === 'string' && db.prepare("select 1 from note_groups where id = ? and list = 'projects'").get(before) ? before : null
  const done = into ? (db.prepare(`select id from tasks where status = 'done' and project_id is null and not ${LIGHT} and completed_at < ?`).all(at) as { id: string }[]).map((one) => one.id) : []
  const own = !db.isTransaction
  if (own) db.exec('begin')
  try {
    for (const id of ids) {
      db.prepare(`insert or replace into ${AWAY} (kind, id, was, at) values ('project', ?, '{}', ?)`).run(id, now)
      db.prepare('update note_groups set archived_at = ? where id = ?').run(now, id)
    }
    for (const id of done) {
      db.prepare(`insert or replace into ${AWAY} (kind, id, was, at) values ('task', ?, ?, ?)`).run(id, JSON.stringify({ project: null, group: null, held: null }), now)
      db.prepare('update tasks set project_id = ? where id = ?').run(into, id)
    }
    db.prepare("insert or replace into settings (key, value) values ('freshProjects', ?)").run(JSON.stringify(at))
    if (own) db.exec('commit')
  } catch (error) {
    if (own) db.exec('rollback')
    throw error
  }
  return ids.length
}

/**
 * What the person made that has no archived or held state of its own (the owner, 18 Dec, asked whether Start fresh should
 * put away the Journal, Calendar events, Routines and People: "dude, everthing ... unless it comes from outside e.g apple
 * calendar"). Each row is put away whole: written to fresh_away (kind: its table, id: its key and the moment, was: the
 * row itself) and taken out of its table, so every reader leaves it out with no change of its own and a page written
 * later on the same day never meets it. Bringing one back is putting `was` back. `made`: when the row was made or last
 * written, for the one-time pass. Apple Calendar's events are never stored (mac-calendar.ts reads them live), so every
 * row of `events` was made in Haligtree.
 */
/** A day with no time, read as its last moment: a Journal answer written on the fresh day itself, after it, stays. */
const DAY = "day || 'T99'"
const ROWS: { table: string; key: string; made: string }[] = [
  { table: 'day_pages', key: 'day', made: 'updated_at' },
  { table: 'journal', key: "day || '|' || question", made: DAY },
  { table: 'day_moods', key: 'day', made: 'at' },
  { table: 'day_place', key: 'day', made: 'at' },
  { table: 'day_weather', key: 'day', made: 'at' },
  { table: 'period_pages', key: 'period', made: 'updated_at' },
  { table: 'week_paragraphs', key: 'monday', made: 'at' },
  { table: 'week_paragraphs_kept', key: 'monday', made: "monday || 'T99'" },
  { table: 'future_notes', key: 'id', made: 'written_at' },
  { table: 'milestones', key: 'id', made: 'created_at' },
  { table: 'events', key: 'id', made: 'created_at' },
  { table: 'event_notes', key: "event_key || '|' || capture_id", made: 'created_at' },
  { table: 'study_sets', key: 'name', made: 'made_at' },
  { table: 'reading_collections', key: 'id', made: 'created_at' },
  { table: 'reading_collection_books', key: "collection_id || '|' || src", made: "(select created_at from reading_collections c where c.id = collection_id)" }
]

/** How many such rows Start fresh would put away now, for its plan. */
export const rowsToPutAway = (db: DatabaseSync): number =>
  ROWS.reduce((n, one) => n + (db.prepare("select 1 from sqlite_master where type = 'table' and name = ?").get(one.table) ? (db.prepare(`select count(*) as n from ${one.table}`).get() as { n: number }).n : 0), 0)

/**
 * Put away, as above, every such row (`before`: only those made before it, for the one-time pass), and the People and
 * Sources pages of names with nothing left in sight (a person with a note in the Inbox keeps theirs: the Inbox is kept).
 * Run inside the caller's transaction. Gives back how many rows went.
 */
export function putRowsAway(db: DatabaseSync, at: string, before?: string): number {
  db.exec(`create table if not exists ${AWAY} (kind text not null, id text not null, was text not null, at text not null, back_at text, primary key (kind, id))`)
  const has = (table: string): boolean => !!db.prepare("select 1 from sqlite_master where type = 'table' and name = ?").get(table)
  const record = db.prepare(`insert or replace into ${AWAY} (kind, id, was, at) values (?, ?, ?, ?)`)
  let n = 0
  const away = (table: string, rows: Record<string, unknown>[]): void => {
    for (const { _row, _key, ...row } of rows) {
      record.run(table, `${String(_key)}@${at}`, JSON.stringify(row), at)
      db.prepare(`delete from ${table} where rowid = ?`).run(_row as number)
      n++
    }
  }
  // Collections first read, so their books still find when they were made.
  for (const one of [...ROWS].reverse()) {
    if (!has(one.table)) continue
    const sql = `select rowid as _row, ${one.key} as _key, * from ${one.table}${before ? ` where coalesce(${one.made}, '') < ?` : ''}`
    away(one.table, (before ? db.prepare(sql).all(before) : db.prepare(sql).all()) as Record<string, unknown>[])
  }
  if (has('source_pages')) {
    const seen = new Set<string>()
    const live = [has('captures') && "select attribution as a, medium as m from captures where status != 'discarded' and archived_at is null",
      has('nuggets') && 'select attribution, medium from nuggets where binned_at is null and archived_at is null'].filter(Boolean).join(' union all ')
    if (live) for (const one of db.prepare(live).all() as { a: string | null; m: string | null }[]) {
      if (one.a?.trim()) seen.add('attribution:' + personKey(one.a))
      if (one.m?.trim()) seen.add('medium:' + personKey(one.m))
    }
    const pages = db.prepare(`select rowid as _row, field || ':' || key as _key, * from source_pages${before ? ' where updated_at < ?' : ''}`)
    away('source_pages', ((before ? pages.all(before) : pages.all()) as Record<string, unknown>[]).filter((one) => !seen.has(String(one._key))))
  }
  // A deck made from a tag with none of its cards left in sight: Review listed "Painters leonardo" with 0 cards after Start
  // fresh. Its tag stays; only its place on Review's shelf goes, kept here to give back.
  if (has('tag_meta') && has('nuggets')) {
    const empty = db.prepare("select tag from tag_meta where deck = 1 and not exists (select 1 from nuggets where deck = tag_meta.tag and binned_at is null and archived_at is null)").all() as { tag: string }[]
    for (const { tag } of empty) {
      record.run('tag_meta.deck', `${tag}@${at}`, JSON.stringify({ tag, deck: 1 }), at)
      db.prepare('update tag_meta set deck = 0 where tag = ?').run(tag)
      n++
    }
  }
  // An exam's day, set on a tag: Home still counted “21 days to #astrophysics exam” after Start fresh (22 Dec). It holds
  // no moment it was set, so only Start fresh itself takes it, never the one-time pass.
  if (has('tag_meta') && !before) {
    for (const one of db.prepare('select tag, exam_at from tag_meta where exam_at is not null').all() as { tag: string; exam_at: string }[]) {
      record.run('tag_meta.exam_at', `${one.tag}@${at}`, JSON.stringify(one), at)
      n++
    }
    db.prepare('update tag_meta set exam_at = null').run()
  }
  return n
}

/** Where each kind of row above is put back, by its key; and the two marks a tag wears. */
const PLACES: Record<string, string> = { ...Object.fromEntries(ROWS.map((one) => [one.table, one.key])), source_pages: "field || ':' || key" }
const MARKS: Record<string, string> = { 'tag_meta.deck': 'deck = 0', 'tag_meta.exam_at': 'exam_at is null' }

/** Those still away whose place is free: a day with a page written since keeps the newer one, and the old one stays put away. */
function rowsAway(db: DatabaseSync): { kind: string; id: string; was: string; at: string }[] {
  const has = (table: string): boolean => !!db.prepare("select 1 from sqlite_master where type = 'table' and name = ?").get(table)
  if (!has(AWAY)) return []
  const from = `select a.kind, a.id, a.was, a.at from ${AWAY} a where a.back_at is null and a.kind =`
  return [
    ...Object.entries(PLACES).filter(([table]) => has(table)).map(([table, key]) => `${from} '${table}' and not exists (select 1 from ${table} where ${key} || '@' || a.at = a.id)`),
    ...(has('tag_meta') ? Object.entries(MARKS).map(([kind, free]) => `${from} '${kind}' and exists (select 1 from tag_meta where tag = json_extract(a.was, '$.tag') and ${free})`) : [])
  ].flatMap((sql) => db.prepare(sql).all() as { kind: string; id: string; was: string; at: string }[])
}

/** How many wait to be brought back, and when the last of them went. */
export function rowsWaiting(db: DatabaseSync): { n: number; at: string | null } {
  const rows = rowsAway(db)
  return { n: rows.length, at: rows.reduce<string | null>((last, one) => (!last || one.at > last ? one.at : last), null) }
}

/**
 * Every one of them back where it was, whole (24 Dec: Settings said all of it waits “until you bring it back”, and nothing
 * in the app could bring the Journal, the Calendar's own events or a person's page back). Run inside the caller's
 * transaction. Gives back which came, for Undo.
 */
export function rowsBack(db: DatabaseSync, now: string): string[] {
  const back: string[] = []
  for (const one of rowsAway(db)) {
    const row = JSON.parse(one.was) as Record<string, string | number | null>
    if (one.kind === 'tag_meta.deck') db.prepare('update tag_meta set deck = 1 where tag = ?').run(row.tag)
    else if (one.kind === 'tag_meta.exam_at') db.prepare('update tag_meta set exam_at = ? where tag = ?').run(row.exam_at, row.tag)
    else {
      const names = (db.prepare(`select name from pragma_table_info('${one.kind}')`).all() as { name: string }[]).map(({ name }) => name).filter((name) => name in row)
      // Two put away for the same day, at two fresh starts: the first to come has the place, the other waits on.
      if (!db.prepare(`insert or ignore into ${one.kind} (${names.map((name) => `"${name}"`).join(', ')}) values (${names.map(() => '?').join(', ')})`).run(...names.map((name) => row[name])).changes) continue
    }
    db.prepare(`update ${AWAY} set back_at = ? where kind = ? and id = ?`).run(now, one.kind, one.id)
    back.push(`${one.kind} ${one.id}`)
  }
  return back
}

/** Undo of the above: those rows out of sight again, as they now read. */
export function rowsAgain(db: DatabaseSync, came: string[]): void {
  for (const one of came) {
    const [kind, id] = [one.slice(0, one.indexOf(' ')), one.slice(one.indexOf(' ') + 1)]
    const mine = db.prepare(`select was, at from ${AWAY} where kind = ? and id = ? and back_at is not null`).get(kind, id) as { was: string; at: string } | undefined
    if (!mine) continue
    let was = mine.was
    if (kind in MARKS) db.prepare(`update tag_meta set ${kind === 'tag_meta.deck' ? 'deck = 0' : 'exam_at = null'} where tag = ?`).run((JSON.parse(was) as { tag: string }).tag)
    else if (kind in PLACES) {
      const key = `${PLACES[kind]} || '@' || ? = ?`
      const row = db.prepare(`select * from ${kind} where ${key}`).get(mine.at, id)
      if (row) was = JSON.stringify(row)
      db.prepare(`delete from ${kind} where ${key}`).run(mine.at, id)
    } else continue
    db.prepare(`update ${AWAY} set was = ?, back_at = null where kind = ? and id = ?`).run(was, kind, id)
  }
}

/**
 * Once, for a book that ran Start fresh before it put these away (18 Dec 2026): what it would have put away, made before
 * that fresh moment, goes now, as if that Start fresh had done it. The setting 'freshRows' marks it done for that fresh
 * moment, so nothing the person writes or brings back afterwards is put away again. Gives back how many went.
 */
export function putRowsLeft(db: DatabaseSync, now: string): number {
  const at = (read(db, 'startFresh') as { at?: unknown } | null)?.at
  if (typeof at !== 'string' || read(db, 'freshRows') === at) return 0
  const own = !db.isTransaction
  if (own) db.exec('begin')
  try {
    const n = putRowsAway(db, now, at)
    db.prepare("insert or replace into settings (key, value) values ('freshRows', ?)").run(JSON.stringify(at))
    if (own) db.exec('commit')
    return n
  } catch (error) {
    if (own) db.exec('rollback')
    throw error
  }
}
