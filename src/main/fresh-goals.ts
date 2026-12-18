import type { DatabaseSync } from 'node:sqlite'
import { LIGHT } from './light-subtask.ts'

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
