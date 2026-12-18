import { app, ipcMain } from 'electron'
import { randomUUID } from 'crypto'
import { copyFile, mkdir, rm } from 'fs/promises'
import { existsSync } from 'fs'
import { join } from 'path'
import type { DatabaseSync } from 'node:sqlite'

import { atomically, changed, database, setting } from './captures'
import { backupDir } from './backup'
import { copyBook } from './books'
import { dayKey } from './dates'
import { assetsDir } from './pictures'
import { pdfsToFind } from './find-files'
import { subtree } from './archive'
import { LIGHT } from './light-subtask'
import { freshSince } from './counts'
import { AWAY, GOALS, archiveProjectsLeft, iceGoalsLeft, putRowsAway, putRowsLeft, rowsToPutAway } from './fresh-goals'

/**
 * Start fresh (22 Nov 2026): the person's book put away, nothing of theirs deleted, so they bring back only what they
 * choose. Run only when they hold its button in Settings; never at start.
 *
 * Archived (each written to fresh_away too), so it lives only on the Archive page until brought back from there (archive.ts):
 *   every page, gem, card and deck archived (`archived_at`, which every list, Feed, Home, hint, search and Review reader leaves out);
 *   the notes filed in folders archived; the Inbox left as it is;
 *   every folder whose things are now all archived, archived where it stands (never moved);
 *   every open task on hold (`held_at`, which Tasks leaves out) in one archived project "From before";
 *   every open goal with a day put on ice (`closed_how = 'on ice'`, as its own “Put on ice” does), so none still needs
 *   you; Goals' “On ice” brings each back, its day moved out by the days it was away (the owner, 18 Dec: two goals still
 *   under "Needs you now" and in the Month's "Keep or drop" after Start fresh). A someday goal has nothing counting down
 *   and stays on its life list.
 *   every project archived, under Projects' “Archived”, its done tasks with it; done tasks in no project into "From before";
 *   a routine's practice is no longer offered while its task is on hold (practices.ts);
 * Put away whole (each row written to fresh_away with all it held, then taken out of its table, as nothing reads them
 * archived; fresh-goals.ts putRowsAway): the Journal (day pages, its questions' answers, habits ticked, moods, places and
 * skies picked, week, month and year pages, week paragraphs, letters to the future), every Calendar event made here and
 * its notes' links, milestones, study sets, reading collections, and the page of every person or source with nothing
 * left in sight. Kept, as it comes from outside: Apple Calendar's events (never stored), the weather fetched, web pages
 * saved for reading, looked-up meanings. Kept as settings: tag colours, properties, the look.
 * From then on every count, insight and digest reads from this moment (counts.ts `sinceFresh`).
 * Deleted for good (test material): everything made from PDFs (highlights, ribbons, reading progress, the gems made
 * from highlights, the PDFs added with no note and their files), and every stat. A note holding a PDF is kept, and so is
 * its PDF: the person keeps every capture.
 * A whole copy of the book (and of each PDF file deleted) is made first, and nothing happens if it fails.
 */

export { AWAY }
const now = (): string => new Date().toISOString()

/** Laid down by folders.ts on every start: Writing's rows read it. */
export const freshTable = (db: DatabaseSync): void =>
  db.exec(`create table if not exists ${AWAY} (kind text not null, id text not null, was text not null, at text not null, back_at text, primary key (kind, id))`)

/** The stats tables cleared, each with what a person would call it. Missing ones (an older book) are passed by. */
const STATS: { table: string; what: [string, string]; where?: string }[] = [
  { table: 'review_log', what: ['review in your history', 'reviews in your history'] },
  { table: 'sessions', what: ['focus session', 'focus sessions'], where: 'ended_at is not null' },
  { table: 'focus_breaks', what: ['focus break', 'focus breaks'] },
  { table: 'session_log', what: ['line of focus history', 'lines of focus history'] },
  { table: 'session_blocks', what: ['site kept off in a session', 'sites kept off in sessions'] },
  { table: 'word_days', what: ['day of words written', 'days of words written'] },
  { table: 'task_done', what: ['task finished, as counted', 'tasks finished, as counted'] },
  { table: 'feed_days', what: ['day of the Feed', 'days of the Feed'] },
  { table: 'feed_reacts', what: ['like in the Feed', 'likes in the Feed'] },
  { table: 'feed_reads', what: ['post read in the Feed', 'posts read in the Feed'] },
  { table: 'feed_polls', what: ['poll answered', 'polls answered'] },
  { table: 'feed_quiz', what: ['quiz answered', 'quizzes answered'] },
  { table: 'feed_restacks', what: ['restack', 'restacks'] },
  { table: 'feed_insights', what: ['insight card', 'insight cards'] },
  { table: 'hint_events', what: ['hint shown', 'hints shown'] },
  { table: 'reading_queue', what: ['thing in the reading queue', 'things in the reading queue'] },
  { table: 'note_opens', what: ['note in “Opened lately”', 'notes in “Opened lately”'] },
  { table: 'note_open_days', what: ['day a note was opened, as counted', 'days notes were opened, as counted'] },
  { table: 'usage_counts', what: ['usage count', 'usage counts'] },
  { table: 'folder_use', what: ['folder pick remembered', 'folder picks remembered'] },
  // ⌘K's remembered picks (picks.ts): what you open most and lately leads ⌘K before typing; a fresh start forgets it too (the owner, 3 Dec).
  { table: 'picks', what: ['⌘K pick remembered', '⌘K picks remembered'] },
  { table: 'article_reads', what: ['article read, as counted', 'articles read, as counted'] },
  { table: 'media_opened', what: ['file opened, as counted', 'files opened, as counted'] },
  { table: 'media_place', what: ['place kept in a video', 'places kept in videos'] },
  { table: 'picture_looks', what: ['picture looked at, as counted', 'pictures looked at, as counted'] },
  { table: 'recall_scores', what: ['recall score', 'recall scores'] },
  // Each time the app was opened, and each day a book was read: Stats counted them from the book's first day, so a
  // fresh start still said "opened 40+ times" (the owner, 1 Dec). Where you are in a book (pdf_reading) is kept.
  { table: 'app_opens', what: ['time the app was opened', 'times the app was opened'] },
  { table: 'pdf_days', what: ['day of reading, as counted', 'days of reading, as counted'] }
]

const has = (db: DatabaseSync, table: string): boolean => !!db.prepare("select 1 from sqlite_master where type = 'table' and name = ?").get(table)
const count = (db: DatabaseSync, sql: string, ...args: string[]): number => (db.prepare(sql).get(...args) as { n: number | null }).n ?? 0

const PDF_SRC = /^(haligtree|mindflow):\/\/assets\//
/** What the PDFs come to: the ones added with no note, deleted with their files; the ones a note holds, kept with it. */
function pdfPlan(db: DatabaseSync): { gone: string[]; stay: number } {
  const all = new Set(pdfsToFind(db).map((one) => one.id.slice(0, one.id.indexOf('|'))))
  const added = new Set(has(db, 'media_added') ? (db.prepare('select src from media_added where binned_at is null').all() as { src: string }[]).map((one) => one.src) : [])
  // In a note's words as well as added: kept, the note holds it.
  const held = new Set<string>()
  for (const row of db.prepare(`select body from captures where status != 'discarded' and body like '%"attachment"%' and body like '%.pdf%'
    union all select body from nuggets where binned_at is null and body like '%"attachment"%' and body like '%.pdf%'`).all() as { body: string | null }[])
    for (const src of [...all]) if (row.body?.includes(src)) held.add(src)
  const gone = [...all].filter((src) => added.has(src) && !held.has(src))
  return { gone, stay: all.size - gone.length }
}


/** The gems made from a PDF's highlights: deleted with them. */
const HIGHLIGHT_GEMS = "select gem_id from pdf_highlights where gem_id is not null and src like '%.pdf'"

export type Line = { key: string; n: number; words: string }
export type Plan = { away: Line[]; gone: Line[]; stay: number; backup: string; done: { at: string; backup: string } | null }

const line = (key: string, n: number, one: string, many: string, after: string): Line => ({ key, n, words: `${n === 1 ? one : many} ${after}` })

/** A note kept in Writing (its top or a folder) and not yet put away: what Start fresh archives; the Inbox stays. */
const KEPT = "status != 'discarded' and archived_at is null and (status = 'filed' or folder_id is not null)"

/** What Start fresh would do to this book now, each kind with its real count. */
export function freshPlan(): Plan {
  const db = database()
  freshTable(db)
  const live = 'binned_at is null and superseded_by is null and archived_at is null'
  const pdf = pdfPlan(db)
  const highlightGems = has(db, 'pdf_highlights') ? count(db, `select count(*) as n from nuggets where id in (${HIGHLIGHT_GEMS})`) : 0
  const away = [
    line('folders', count(db, "select count(*) as n from note_groups where list = 'folders' and archived_at is null"), 'folder', 'folders', 'archived where they are, with what they hold'),
    // Every note kept in Writing: those at its top here, those in a folder on their own line below.
    line('pages', count(db, `select count(*) as n from captures where ${KEPT} and folder_id is null`), 'page', 'pages', 'archived'),
    line('gems', count(db, `select count(*) as n from nuggets where ${live} and tier in ('nugget', 'question')`), 'gem', 'gems', 'archived'),
    line('cards', count(db, `select count(*) as n from nuggets where ${live} and tier in ('card', 'deck')`), 'card', 'cards', 'archived, decks with them'),
    line('notes', count(db, `select count(*) as n from captures where ${KEPT} and folder_id is not null`), 'note filed in a folder', 'notes filed in folders', 'archived'),
    line('tasks', count(db, `select count(*) as n from tasks where status = 'open' and not ${LIGHT}`), 'open task', 'open tasks', 'moved into “From before”, in Maybe'),
    line('goals', count(db, `select count(*) as n from nuggets where ${GOALS}`), 'goal', 'goals', 'put on ice, in Goals’ “On ice”'),
    line('rows', rowsToPutAway(db), 'Journal page, event, milestone or other thing made here', 'Journal pages, events, milestones and other things made here', 'put away')
  ].filter((one) => one.n > 0)
  const gone = [
    line('highlights', has(db, 'pdf_highlights') ? count(db, 'select count(*) as n from pdf_highlights') : 0, 'highlight', 'highlights', 'deleted'),
    line('highlightGems', highlightGems, 'gem made from a PDF highlight', 'gems made from PDF highlights', 'deleted'),
    line('pdfs', pdf.gone.length, 'PDF added to Books with no note', 'PDFs added to Books with no note', 'deleted, with its file'),
    line('ribbons', has(db, 'ribbons') ? count(db, 'select count(*) as n from ribbons') : 0, 'ribbon', 'ribbons', 'deleted'),
    line('reading', has(db, 'pdf_reading') ? count(db, 'select count(*) as n from pdf_reading') : 0, 'book’s reading progress', 'books’ reading progress', 'deleted'),
    line('schedules', count(db, 'select count(*) as n from nuggets where state is not null or due_at is not null'), 'card schedule', 'card schedules', 'started over'),
    ...STATS.filter((one) => has(db, one.table)).map((one) => line(one.table, count(db, `select count(*) as n from ${one.table}${one.where ? ` where ${one.where}` : ''}`), one.what[0], one.what[1], 'deleted'))
  ].filter((one) => one.n > 0)
  const said = setting<{ at?: string; backup?: string } | null>('startFresh', null)
  return { away, gone, stay: pdf.stay, backup: join(backupDir(), `before start fresh ${dayKey()}`), done: said?.at && said.backup ? { at: said.at, backup: said.backup } : null }
}

export type Result = { done: false; why: string } | { done: true; away: number; gone: number; backup: string }

/** Start fresh, as the person held its button: the copy first, then one transaction, then the PDFs' files. */
export async function startFresh(copy: (to: string) => Promise<void> = (to) => copyBook(join(app.getPath('userData'), 'haligtree.db'), to)): Promise<Result> {
  const db = database()
  freshTable(db)
  const plan = pdfPlan(db)
  const store = assetsDir()
  const fileOf = (src: string): string => src.replace(PDF_SRC, '')
  const covers = has(db, 'pdf_covers') ? new Map((db.prepare('select src, file from pdf_covers').all() as { src: string; file: string }[]).map((one) => [one.src, one.file])) : new Map<string, string>()
  // The copy: the whole book, and every PDF file about to go, in one folder named for the day.
  let backup = join(backupDir(), `before start fresh ${dayKey()}`)
  if (existsSync(backup)) backup += ` ${new Date().toTimeString().slice(0, 5).replace(':', '.')}`
  try {
    await mkdir(join(backup, 'files'), { recursive: true })
    await copy(join(backup, 'haligtree.db'))
    for (const src of plan.gone) for (const file of [fileOf(src), covers.get(src)]) if (file && existsSync(join(store, file))) await copyFile(join(store, file), join(backup, 'files', file))
  } catch (error) {
    const code = (error as NodeJS.ErrnoException | undefined)?.code ?? ''
    return { done: false, why: code === 'ENOSPC' ? 'The copy failed: the disk is full' : code === 'EACCES' || code === 'EPERM' || code === 'EROFS' ? 'The copy failed: its folder can’t be written to' : `The copy failed: ${(error as Error)?.message ?? 'unknown'}` }
  }
  const at = now()
  let away = 0
  let gone = 0
  atomically(() => {
    const record = db.prepare(`insert or replace into ${AWAY} (kind, id, was, at) values (?, ?, ?, ?)`)
    const said = setting<{ project?: string } | null>('startFresh', null)
    const place = (list: string, id: string): void => {
      const end = db.prepare('select max(position) as at from note_order where list = ?').get(list) as { at: number | null }
      db.prepare('insert or replace into note_order (list, id, position) values (?, ?, ?)').run(list, 'g:' + id, (end.at ?? -1) + 1)
    }
    // Deleted first, so nothing about to go is put away: the gems made from PDF highlights.
    const dropped = has(db, 'pdf_highlights') ? (db.prepare(`select id from nuggets where id in (${HIGHLIGHT_GEMS})`).all() as { id: string }[]).map((one) => one.id) : []
    for (const id of dropped) (db.prepare('delete from nuggets where id = ?').run(id), db.prepare('delete from versions where item_id = ?').run(id))
    gone += dropped.length
    // Every gem, question, card and deck: archived where it is, its pin and reminder kept for when it comes back.
    // Earlier wordings (superseded) too, so nothing of the old book is left in sight anywhere; the pass lists
    // only the current ones.
    const things = db.prepare("select id, folder_id as folder, tier from nuggets where binned_at is null and archived_at is null and tier != 'goal'").all() as { id: string; folder: string | null; tier: string }[]
    const archive = (table: string): ReturnType<DatabaseSync['prepare']> =>
      db.prepare(`update ${table} set archived_at = ?, archived_was = json_object('pinned_at', pinned_at, 'remind_at', remind_at), pinned_at = null, remind_at = null where id = ?`)
    const putGem = archive('nuggets')
    for (const one of things) {
      record.run('nugget', one.id, JSON.stringify({ folder: one.folder }), at)
      putGem.run(at, one.id)
      away++
    }
    const putNote = archive('captures')
    // Every note kept in Writing, at its top or in a folder; the Inbox is left as it is.
    for (const one of db.prepare(`select id from captures where ${KEPT}`).all() as { id: string }[]) {
      record.run('capture', one.id, '{}', at)
      putNote.run(at, one.id)
      away++
    }
    // Every folder whose things are now all archived (none in sight at any depth): archived where it stands, the same moment.
    for (const one of db.prepare("select id from note_groups where list = 'folders' and archived_at is null").all() as { id: string }[]) {
      if (liveInside(db, one.id)) continue
      record.run('folder', one.id, JSON.stringify({ archived: null }), at)
      db.prepare('update note_groups set archived_at = ? where id = ?').run(at, one.id)
      away++
    }
    // Every open task: on hold, in "From before" (archived), where it was kept for when it comes back.
    const open = db.prepare(`select id, project_id as project, task_group as 'group', held_at as held from tasks where status = 'open' and not ${LIGHT}`).all() as { id: string; project: string | null; group: string | null; held: string | null }[]
    // Finished tasks in no project, too: they stood in Tasks' “All” › Done after Start fresh. Into "From before", done.
    const doneLoose = (db.prepare(`select id from tasks where status = 'done' and project_id is null and not ${LIGHT}`).all() as { id: string }[]).map((one) => one.id)
    let project = said?.project && db.prepare("select 1 from note_groups where id = ? and list = 'projects'").get(said.project) ? said.project : null
    if ((open.length || doneLoose.length) && !project) {
      project = randomUUID()
      db.prepare("insert into note_groups (id, list, name, parent_id, folder, starred, created_at, archived_at) values (?, 'projects', 'From before', null, 1, 0, ?, ?)").run(project, at, at)
      place('projects', project)
    }
    // Each task's light subtasks go with it, read before any task moves, while they still match their task's project:
    // left in the old project they stood there as open tasks of their own (as projects.ts moves them on a move). One in
    // no project of its own (a light subtask may have none) goes too: it stays its task's, never left behind.
    const lightsOf = db.prepare(`select id from tasks where tasks.step_of = ? and ${LIGHT}`)
    const lights = new Map(open.map((one) => [one.id, (lightsOf.all(one.id) as { id: string }[]).map((kid) => kid.id)]))
    for (const one of open) {
      record.run('task', one.id, JSON.stringify({ project: one.project, group: one.group, held: one.held }), at)
      db.prepare('update tasks set project_id = ?, task_group = null, held_at = coalesce(held_at, ?) where id = ?').run(project, at, one.id)
      for (const kid of lights.get(one.id) ?? []) db.prepare('update tasks set project_id = ?, task_group = null where id = ?').run(project, kid)
      away++
    }
    for (const id of doneLoose) {
      record.run('task', id, JSON.stringify({ project: null, group: null, held: null }), at)
      db.prepare('update tasks set project_id = ? where id = ?').run(project, id)
      away++
    }
    // Every project, done tasks and all: archived where it stands, under Projects' “Archived” (the owner, 18 Dec, "work"
    // still showing "3 in Maybe" and 11 done, and eight more projects: "why do i have to keep complaining about your
    // start afresh not going all the way"). A task brought back brings its project back with it (broughtBack).
    for (const one of db.prepare("select id from note_groups where list = 'projects' and archived_at is null").all() as { id: string }[]) {
      record.run('project', one.id, '{}', at)
      db.prepare('update note_groups set archived_at = ? where id = ?').run(at, one.id)
      away++
    }
    // Every open goal with a day: on ice from this moment, as its own “Put on ice” leaves it (haligtree.ts goal:close).
    for (const one of db.prepare(`select id from nuggets where ${GOALS}`).all() as { id: string }[]) {
      record.run('goal', one.id, '{}', at)
      db.prepare("update nuggets set closed_at = ?, closed_how = 'on ice' where id = ?").run(at, one.id)
      away++
    }
    // Everything else the person made with no archived state of its own: the Journal (day pages, answers, habits, moods,
    // places, skies picked, week, month and year pages, week paragraphs, letters to the future), the Calendar's events and
    // milestones, study sets, reading collections, and the People and Sources pages of names with nothing left in sight.
    // Each row written whole to fresh_away and taken out of its table (fresh-goals.ts putRowsAway).
    away += putRowsAway(db, at)
    // Deleted for good: what PDFs made, and every stat.
    const wipe = (table: string, where = ''): void => void (has(db, table) && (gone += Number(db.prepare(`delete from ${table}${where ? ` where ${where}` : ''}`).run().changes)))
    for (const table of ['pdf_highlights', 'ribbons', 'pdf_reading', 'pdf_days']) wipe(table)
    for (const src of plan.gone) {
      for (const table of ['pdf_covers', 'pdf_titles', 'media_added', 'pdf_downloads', 'media_how', 'reading_kept', 'reading_collection_books']) if (has(db, table)) db.prepare(`delete from ${table} where src = ?`).run(src)
      gone++
    }
    for (const one of STATS) wipe(one.table, one.where)
    gone += Number(db.prepare('update nuggets set state = null, due_at = null, edited_since_review = 0 where state is not null or due_at is not null').run().changes)
    db.prepare("insert or replace into settings (key, value) values ('startFresh', ?)").run(JSON.stringify({ at, backup, project }))
  })
  // The files last, once the book no longer names them: a copy of each is in the backup folder.
  for (const src of plan.gone) for (const file of [fileOf(src), covers.get(src)]) if (file) await rm(join(store, file), { force: true }).catch(() => undefined)
  changed()
  return { done: true, away, gone, backup }
}

/** A folder still holds something in sight, at any depth: a page, gem or note not archived. */
const liveInside = (db: DatabaseSync, id: string): boolean => {
  const inside = subtree(db, id)
  const marks = inside.map(() => '?').join(', ')
  return !!db.prepare(`select 1 from nuggets where folder_id in (${marks}) and archived_at is null and binned_at is null and superseded_by is null
    union all select 1 from captures where folder_id in (${marks}) and archived_at is null and status != 'discarded' limit 1`).get(...inside, ...inside)
}

/** Brought back some other way ("Unarchive" on a page or gem, a task off hold, a goal off ice): its record says so; a task goes back to its project. */
export function broughtBack(table: 'nuggets' | 'captures' | 'tasks' | 'goal', id: string): void {
  const db = database()
  freshTable(db)
  const kind = table === 'nuggets' ? 'nugget' : table === 'captures' ? 'capture' : table === 'tasks' ? 'task' : 'goal'
  const row = db.prepare(`select was from ${AWAY} where kind = ? and id = ? and back_at is null`).get(kind, id) as { was: string } | undefined
  if (!row) return
  const was = JSON.parse(row.was) as { project?: string | null; group?: string | null }
  // Only while it is still where Start fresh put it ("From before", archived): a task the person has since filed in a
  // project of their own keeps it. Brought back from Maybe, a task filed in "haligtree" a week after Start fresh was put
  // back in no project and vanished from the page it was carried on (the owner, 30 Nov, task 245).
  if (table === 'tasks') {
    // Its light subtasks still in "From before" with it come back with it, read before it moves.
    const kids = (db.prepare(`select id from tasks where step_of = ? and project_id = (select project_id from tasks where id = ?)
      and project_id in (select id from note_groups where list = 'projects' and archived_at is not null) and ${LIGHT}`).all(id, id) as { id: string }[]).map((one) => one.id)
    const moved = db.prepare(`update tasks set project_id = ?, task_group = ? where id = ?
      and project_id in (select id from note_groups where list = 'projects' and archived_at is not null)`).run(was.project ?? null, was.group ?? null, id).changes
    if (moved) for (const kid of kids) db.prepare('update tasks set project_id = ? where id = ?').run(was.project ?? null, kid)
    // Back into a project Start fresh archived: the project comes back too, or the task went into it and out of sight.
    if (moved && was.project && db.prepare(`update note_groups set archived_at = null where id = ? and id in (select id from ${AWAY} where kind = 'project' and back_at is null)`).run(was.project).changes)
      db.prepare(`update ${AWAY} set back_at = ? where kind = 'project' and id = ?`).run(now(), was.project)
  }
  db.prepare(`update ${AWAY} set back_at = ? where kind = ? and id = ?`).run(now(), kind, id)
}

/**
 * Once, for a book that ran Start fresh before it archived in place (24 Nov 2026): the folder "From Obsidian" it made
 * is undone. Each folder in it goes back where it was (the top of Writing: Start fresh only ever moved top-level
 * folders) and is archived if all it holds is archived; loose things it filed there go back to the top, still
 * archived; then the empty "From Obsidian" goes. A copy of the book is made first, and every change is written to
 * the setting 'freshRepair' so it can be undone by hand. Nothing is deleted but the empty folder's own row.
 */
export async function repairFresh(copy: (to: string) => Promise<void> = (to) => copyBook(join(app.getPath('userData'), 'haligtree.db'), to)): Promise<{ done: boolean; why?: string; backup?: string }> {
  const db = database()
  freshTable(db)
  const said = setting<{ at?: string; backup?: string; folder?: string; project?: string } | null>('startFresh', null)
  const folder = said?.folder
  if (!folder || !db.prepare("select 1 from note_groups where id = ? and list = 'folders'").get(folder)) return { done: false, why: 'nothing to repair' }
  const dir = join(backupDir(), 'database')
  const backup = join(dir, `haligtree-before-archive-${dayKey()}.db`)
  try {
    await mkdir(dir, { recursive: true })
    await copy(backup)
  } catch (error) {
    return { done: false, why: `The copy failed: ${(error as Error)?.message ?? 'unknown'}` }
  }
  const at = said?.at ?? now()
  atomically(() => {
    // Read again inside the transaction: another window could have repaired it while the copy ran.
    if (!db.prepare('select 1 from note_groups where id = ?').get(folder)) return
    const moved: { what: string; id: string; was: unknown }[] = []
    // Its folders: each back to its old parent (Start fresh wrote it in fresh_away; else the top), archived once all it holds is.
    for (const one of db.prepare('select id from note_groups where parent_id = ?').all(folder) as { id: string }[]) {
      const record = db.prepare(`select was from ${AWAY} where kind = 'folder' and id = ?`).get(one.id) as { was: string } | undefined
      const parent = (JSON.parse(record?.was ?? '{}') as { parent?: string | null }).parent ?? null
      const to = parent && parent !== folder && db.prepare('select 1 from note_groups where id = ?').get(parent) ? parent : null
      moved.push({ what: 'folder', id: one.id, was: { parent: folder } })
      db.prepare('update note_groups set parent_id = ? where id = ?').run(to, one.id)
      // Each folder in it, at any depth, archived where every thing it holds is.
      for (const inner of subtree(db, one.id)) {
        if (liveInside(db, inner)) continue
        const before = db.prepare('select archived_at from note_groups where id = ?').get(inner) as { archived_at: string | null }
        if (before.archived_at) continue
        moved.push({ what: 'archived', id: inner, was: { archived_at: null } })
        db.prepare('update note_groups set archived_at = ? where id = ?').run(at, inner)
      }
      db.prepare(`update ${AWAY} set was = ? where kind = 'folder' and id = ?`).run(JSON.stringify({ archived: null }), one.id)
    }
    // Loose things it filed there (and anything put in it since): back to the top, archived or not as they are.
    for (const table of ['nuggets', 'captures', 'tasks'] as const)
      for (const one of db.prepare(`select id from ${table} where folder_id = ?`).all(folder) as { id: string }[]) {
        moved.push({ what: table, id: one.id, was: { folder } })
        db.prepare(`update ${table} set folder_id = null where id = ?`).run(one.id)
      }
    // The empty "From Obsidian", gone; its row kept in the record.
    moved.push({ what: 'from-obsidian', id: folder, was: db.prepare('select * from note_groups where id = ?').get(folder) })
    db.prepare('delete from note_groups where id = ?').run(folder)
    db.prepare("delete from note_order where id = ?").run('g:' + folder)
    db.prepare("insert or replace into settings (key, value) values ('freshRepair', ?)").run(JSON.stringify({ at: now(), backup, moved }))
    db.prepare("insert or replace into settings (key, value) values ('startFresh', ?)").run(JSON.stringify({ at: said?.at, backup: said?.backup, project: said?.project }))
  })
  changed()
  return { done: true, backup }
}

export function registerStartFresh(): void {
  freshTable(database())
  const handle = (channel: string, run: (...args: never[]) => unknown): void =>
    void ipcMain.handle(`haligtree:${channel}`, (_event, ...args) => run(...(args as never[])))
  handle('fresh:plan', () => freshPlan())
  handle('fresh:run', () => startFresh())
  // The moment counts start from (counts.ts `sinceFresh`), for the counts worked out in a window (Month's “About you”).
  handle('fresh:since', () => freshSince(database()))
  // A book that ran Start fresh before every count was on its list: what it would have cleared, from before that day, goes now.
  try {
    const db = database()
    const at = (db.prepare(`select max(at) at from ${AWAY}`).get() as { at: string | null } | undefined)?.at
    if (at) {
      if (has(db, 'app_opens')) db.prepare('delete from app_opens where opened_at < ?').run(at)
      if (has(db, 'pdf_days')) db.prepare('delete from pdf_days where day < ?').run(at.slice(0, 10))
    }
  } catch (error) { console.error('[haligtree] Start fresh counts:', error) }
  // A book that ran Start fresh before it put goals on ice: those goals put on ice now, once.
  try {
    const db = database()
    if (iceGoalsLeft(db, now())) changed()
    if (archiveProjectsLeft(db, now())) changed()
    if (putRowsLeft(db, now())) changed()
  } catch (error) { console.error('[haligtree] Start fresh goals:', error) }
  // A book that ran Start fresh before it archived in place: its "From Obsidian" undone, once, a copy made first.
  void repairFresh().catch((error) => console.error('[haligtree] Start fresh repair:', error))
}
