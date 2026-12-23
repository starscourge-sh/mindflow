import { ipcMain } from 'electron'
import { randomUUID } from 'crypto'

import { atomically, changed, database, setting } from './captures'

/**
 * Projects: where a task lives, as Todoist keeps them, apart from Folders (which keep notes, pages and gems). A project
 * is a row of note_groups with list 'projects', nested by parent_id, ordered in note_order under the same list; a
 * task's project is its own `project_id`. A group inside a project (a task dropped on a task, ⌘G) is a row with list
 * 'task-groups' whose parent is the project, and each task in one names it in `task_group`.
 *
 * The one-time move (22 Nov 2026): every task kept in a folder goes into a project of the folder's name, each change
 * written to project_move so "Put them back" (`unmoveProjects`) returns each task to its folder exactly.
 */

import { ARCHIVED, freeWith, holdArchived } from './held'
import { LIGHT } from './light-subtask'
import { projectBack } from './start-fresh'
import { orderNumbers } from './task-order'
import { GROUPS, LIST, PROJECT_DEPTH, SECTIONS, TOO_DEEP, type Project, type SectionWas, type TaskSection, type Was } from './project-shapes'
export * from './project-shapes'

const now = (): string => new Date().toISOString()

/** Laid down on every start, found already there after the first. */
export function projectColumns(): void {
  const db = database()
  for (const definition of ['project_id text', 'task_group text', 'task_section text']) {
    try {
      db.exec(`alter table tasks add column ${definition}`)
    } catch {
      // Already there.
    }
  }
  db.exec('create index if not exists tasks_by_project on tasks(project_id)')
  // A project's working folder (a Writing folder whose notes its page shows), and the notes of it put on its board, each
  // in a column (a section; null: "No section"). The note itself is never changed: it stays in its folder.
  // A project that gathers a tag (work list 278): the tag, bare ("health"), and when it began, so of two projects
  // gathering tags one task has, the first to claim it wins.
  for (const definition of ['linked_folder text', 'gathers text', 'gathers_at text']) {
    try {
      db.exec(`alter table note_groups add column ${definition}`)
    } catch {
      // Already there.
    }
  }
  db.exec('create table if not exists project_board_notes (project text not null, item text not null, type text not null, section text, position real not null default 0, primary key (project, item))')
  // Each task the one-time move took out of a folder: where it was, and the project it went to (made: 1 when the move made it).
  db.exec('create table if not exists project_move (task text not null, folder text, project text not null, made integer not null default 0)')
  // A project the old folder move took for a folder (folders.ts, before 23 Nov) is a project again: tasks only ever live
  // in projects, so a group that tasks belong to is one. Its folder's sidebar place goes with it.
  const taken = db.prepare(`select distinct g.id from note_groups g join tasks t on t.project_id = g.id where g.list = 'folders'`).all() as { id: string }[]
  for (const one of taken) {
    db.prepare(`update note_groups set list = '${LIST}' where id = ?`).run(one.id)
    db.prepare("delete from note_order where list = 'folders' and id = ?").run('g:' + one.id)
  }
  // Once a book: projects made deeper than one level before that rule move up. How many is kept to be said once.
  if (!setting<boolean>('projectsLifted', false)) {
    const n = liftDeepProjects()
    db.prepare("insert or replace into settings (key, value) values ('projectsLifted', 'true')").run()
    if (n) db.prepare("insert or replace into settings (key, value) values ('projectsLiftedSay', ?)").run(JSON.stringify(n))
  }
}

/**
 * Projects go one level deep (project-shapes.ts `PROJECT_DEPTH`): one made deeper before that rule moves up to sit
 * under its top project. Only its parent changes; nothing is deleted, its tasks stay in it. Each pass lifts every
 * project whose parent has a parent by one step; capped, as a tree can never be deeper than that.
 */
function liftDeepProjects(): number {
  const db = database()
  let lifted = 0
  for (let pass = 0; pass < 12; pass++) {
    const deep = db.prepare(`select c.id, p.parent_id as up from note_groups c join note_groups p on p.id = c.parent_id
        where c.list = '${LIST}' and p.list = '${LIST}' and p.parent_id is not null`).all() as { id: string; up: string }[]
    if (!deep.length) break
    atomically(() => { for (const one of deep) db.prepare('update note_groups set parent_id = ? where id = ?').run(one.up, one.id) })
    lifted += deep.length
  }
  return lifted
}

export function listProjects(): Project[] {
  const db = database()
  const rows = db.prepare(`select g.id, g.name, g.icon, g.color, g.parent_id as parent, g.starred, g.archived_at is not null as archived, g.folded, g.linked_folder as folder, g.gathers,
      coalesce(o.position, 1e12) as at, g.created_at as made from note_groups g left join note_order o on o.list = '${LIST}' and o.id = 'g:' || g.id
      where g.list = '${LIST}' order by at, made`).all() as (Omit<Project, 'open'> & { at: number; made: string })[]
  // Open, in Maybe and done, so a project with nothing to do says which it is: all done, only maybes, or nothing yet.
  // Maybe counted as its list counts it (tasks-view.tsx heldTop): a subtask under an open task of the project stands
  // under it, never a Maybe row of its own. The head said "12 in Maybe" over a list's "Maybe 8" (the owner, 18 Dec).
  // Open as the project's own page counts it: a light subtask is no task (light-subtask.ts). With them the sidebar said 3
  // where the page said "1 to go" (22 Dec).
  const counts = new Map((db.prepare(`select tasks.project_id as id, sum(tasks.status = 'open' and tasks.held_at is null and not ${LIGHT}) as open,
      sum(tasks.status = 'open' and tasks.held_at is not null and not exists (select 1 from tasks p where p.id = tasks.step_of and p.id != tasks.id and p.status = 'open' and p.project_id = tasks.project_id)) as maybe,
      sum(tasks.status = 'done') as done, sum(tasks.status = 'dropped') as dropped from tasks where tasks.project_id is not null group by 1`).all() as { id: string; open: number; maybe: number; done: number; dropped: number }[]).map((one) => [one.id, one]))
  return rows.map(({ at: _at, made: _made, ...row }) => ({ ...row, open: counts.get(row.id)?.open ?? 0, maybe: counts.get(row.id)?.maybe ?? 0, done: counts.get(row.id)?.done ?? 0, dropped: counts.get(row.id)?.dropped ?? 0 }))
}

/** A tag as the gathering keeps it: bare, lower case, no "#". */
export const bareTag = (tag: string): string => tag.trim().replace(/^#+/, '').toLowerCase()

/** The SQL that finds a task's title carrying #tag (or a tag under it, #tag/sleep), the tag a word of its own. */
const TAGGED = "(lower(' ' || title || ' ') like '% #' || ? || ' %' or lower(' ' || title || ' ') like '% #' || ? || '/%')"

/**
 * Open tasks that carry `tag`, outside `project`: what "Gather them" would move. Those in Maybe too, which stay in Maybe
 * where they go: left out, they were never said to be elsewhere (23 Dec). Not one put away with an archived project.
 */
export function taggedOutside(project: string, tag: string): string[] {
  const bare = bareTag(tag)
  if (!bare) return []
  return (database().prepare(`select id from tasks where status = 'open' and coalesce(project_id, '') != ? and coalesce(project_id, '') not in (${ARCHIVED}) and ${TAGGED}`).all(project, bare, bare) as { id: string }[]).map((one) => one.id)
}

/**
 * Every open task in no project that carries a tag some project gathers, filed into that project (the tag kept). Run
 * after every write that can make or tag a task (haligtree.ts `handle`), so each way in is covered: typed, pasted, quick
 * capture, made from a note, a tag renamed. A task in a project already stays where you put it. Of two gathering
 * projects, the one that began gathering first claims it. Says so to the windows only when something moved.
 */
export function gatherTagged(): number {
  const db = database()
  const gathering = db.prepare(`select id, gathers from note_groups where list = '${LIST}' and gathers is not null and archived_at is null order by gathers_at, created_at`).all() as { id: string; gathers: string }[]
  if (!gathering.length) return 0
  let moved = 0
  atomically(() => {
    for (const one of gathering) moved += Number(db.prepare(`update tasks set project_id = ?, task_group = null, task_section = null where project_id is null and status = 'open' and ${TAGGED}`).run(one.id, one.gathers, one.gathers).changes)
  })
  if (moved) changed()
  return moved
}

/** A new project, in `parent` or at the top, at the end of what holds it; starred, so the sidebar shows it. */
export function makeProject(name: string, parent: string | null = null): string {
  // Never deeper than one level: asked for inside a sub-project, it sits beside it, in the same top project.
  const up = parent ? (database().prepare(`select parent_id as up from note_groups where id = ? and list = '${LIST}'`).get(parent) as { up: string | null } | undefined)?.up : null
  const id = atomically(() => insertProject(name, up ?? parent))
  changed()
  return id
}

/** The row and its place, inside a transaction already open. */
function insertProject(name: string, parent: string | null, extra: { icon?: string | null; color?: string | null } = {}): string {
  const db = database()
  const id = randomUUID()
  db.prepare(`insert into note_groups (id, list, name, icon, color, parent_id, folder, starred, created_at) values (?, '${LIST}', ?, ?, ?, ?, 1, 1, ?)`).run(id, name.trim() || 'New project', extra.icon ?? null, extra.color ?? null, parent, now())
  const end = db.prepare(`select max(position) as at from note_order where list = '${LIST}'`).get() as { at: number | null }
  db.prepare(`insert or replace into note_order (list, id, position) values ('${LIST}', ?, ?)`).run('g:' + id, (end.at ?? -1) + 1)
  return id
}

/** Tasks put in a project (null: in none). Leaving a project leaves its group too. Gives back where each was. */
export function fileTasks(ids: string[], project: string | null): Was[] {
  const was = atomically(() => putTasks(ids, project))
  changed()
  return was
}

export function unfileTasks(was: Was[]): void {
  atomically(() => putBack(was))
  changed()
}

/** Inside a transaction already open. */
function putTasks(ids: string[], project: string | null): Was[] {
  const db = database()
  const was: Was[] = []
  for (const id of ids) {
    const row = db.prepare('select project_id as project, task_group as "group", task_section as section from tasks where id = ?').get(id) as { project: string | null; group: string | null; section: string | null } | undefined
    if (!row) continue
    was.push({ id, ...row })
    // Into another project: out of its group and its section, which were the old project's.
    if (row.project === project) continue
    // Its light subtasks (item 286) go with it: left in the old project they would stand there as tasks of their own.
    // Read before it moves, while they still match their task's project.
    const lights = row.project ? (db.prepare(`select id, task_group as "group", task_section as section from tasks where tasks.step_of = ? and tasks.project_id is not null and ${LIGHT}`).all(id) as { id: string; group: string | null; section: string | null }[]) : []
    db.prepare('update tasks set project_id = ?, task_group = null, task_section = null where id = ?').run(project, id)
    for (const kid of lights) {
      if (ids.includes(kid.id)) continue
      was.push({ id: kid.id, project: row.project, group: kid.group, section: kid.section })
      db.prepare('update tasks set project_id = ?, task_group = null, task_section = null where id = ?').run(project, kid.id)
    }
  }
  return was
}
function putBack(was: Was[]): void {
  const db = database()
  for (const one of was) {
    db.prepare('update tasks set project_id = ?, task_group = ? where id = ?').run(one.project, one.group, one.id)
    if (one.section !== undefined) db.prepare('update tasks set task_section = ? where id = ?').run(one.section, one.id)
  }
}

/** A project's sections, in their order. */
export function listSections(): TaskSection[] {
  return database().prepare(`select g.id, g.name, g.parent_id as project from note_groups g left join note_order o on o.list = '${SECTIONS}' and o.id = 'g:' || g.id
      where g.list = '${SECTIONS}' order by coalesce(o.position, 1e12), g.created_at`).all() as TaskSection[]
}

/** These sections of one project in this order (each section's place, kept across every project in one list). */
function orderSections(project: string, ids: string[]): void {
  const db = database()
  const others = listSections().filter((one) => one.project !== project).map((one) => one.id)
  db.prepare(`delete from note_order where list = '${SECTIONS}'`).run()
  const add = db.prepare(`insert into note_order (list, id, position) values ('${SECTIONS}', ?, ?)`)
  ;[...others, ...ids].forEach((one, at) => add.run('g:' + one, at))
}

/**
 * Tasks put in a section of their project (null: in none), each at its place in `order` (the project's tasks in the
 * order they now stand). Gives back what Undo needs.
 */
export function placeInSection(ids: string[], section: string | null, order: string[] = []): SectionWas[] {
  const db = database()
  const was: SectionWas[] = []
  atomically(() => {
    const read = db.prepare('select task_section as section, sort_order as sortOrder, status from tasks where id = ?')
    const touched = new Set([...ids, ...order])
    for (const id of touched) {
      const row = read.get(id) as { section: string | null; sortOrder: number | null; status: string } | undefined
      if (row) was.push({ id, ...row })
    }
    for (const id of ids) db.prepare('update tasks set task_section = ? where id = ?').run(section, id)
    // Only the rows out of place get a number, between their neighbours' (task-order.ts): one order for every list.
    for (const [id, number] of orderNumbers(order, new Map(was.map((one) => [one.id, one.sortOrder])))) db.prepare('update tasks set sort_order = ? where id = ?').run(number, id)
  })
  changed()
  return was
}

/**
 * The one-time move: each task kept in a folder, into a project of that folder's name (one already there of that
 * name, at the top, is used), with the folder's icon and colour; out of the folder. One transaction; each task
 * written to project_move. Done once: a setting says so, and "Put them back" leaves it undone until asked again.
 */
export function moveTasksToProjects(): { tasks: number; projects: number } | null {
  const db = database()
  if (setting<{ at?: string; undone?: string } | null>('projectMove', null)) return null
  const kept = db.prepare(`select t.id, t.folder_id as folder, g.name, g.icon, g.color from tasks t join note_groups g on g.id = t.folder_id where t.folder_id is not null`).all() as { id: string; folder: string; name: string; icon: string | null; color: string | null }[]
  let made = 0
  atomically(() => {
    const byName = new Map(listProjects().filter((one) => !one.parent).map((one) => [one.name.trim().toLowerCase(), one.id]))
    const record = db.prepare('insert into project_move (task, folder, project, made) values (?, ?, ?, ?)')
    const fresh = new Set<string>()
    for (const one of kept) {
      const name = one.name.trim().toLowerCase()
      let project = byName.get(name)
      if (!project) (project = insertProject(one.name, null, one)), byName.set(name, project), fresh.add(project), made++
      record.run(one.id, one.folder, project, fresh.has(project) ? 1 : 0)
      db.prepare('update tasks set project_id = ?, folder_id = null where id = ?').run(project, one.id)
    }
    db.prepare("insert or replace into settings (key, value) values ('projectMove', ?)").run(JSON.stringify({ at: now(), tasks: kept.length, projects: made, told: !kept.length }))
  })
  if (kept.length) changed()
  return { tasks: kept.length, projects: made }
}

/** The move undone: each task back in its folder, out of its project; the projects the move made, gone if empty. */
export function unmoveProjects(): number {
  const db = database()
  const rows = db.prepare('select task, folder, project, made from project_move').all() as { task: string; folder: string | null; project: string; made: number }[]
  if (!rows.length) return 0
  atomically(() => {
    for (const one of rows) db.prepare('update tasks set folder_id = ?, project_id = null, task_group = null where id = ? and project_id = ?').run(one.folder, one.task, one.project)
    for (const id of new Set(rows.filter((one) => one.made).map((one) => one.project)))
      if (!db.prepare('select 1 from tasks where project_id = ? limit 1').get(id) && !db.prepare('select 1 from note_groups where parent_id = ? limit 1').get(id)) {
        db.prepare('delete from note_groups where id = ?').run(id)
        db.prepare(`delete from note_order where list = '${LIST}' and id = ?`).run('g:' + id)
      }
    db.exec('delete from project_move')
    db.prepare("insert or replace into settings (key, value) values ('projectMove', ?)").run(JSON.stringify({ undone: now() }))
  })
  changed()
  return rows.length
}

export function registerProjects(): void {
  const db = database()
  projectColumns()
  const handle = (channel: string, run: (...args: never[]) => unknown): void =>
    void ipcMain.handle(`haligtree:${channel}`, (_event, ...args) => run(...(args as never[])))
  const moved = moveTasksToProjects()
  // A project archived before its tasks went on hold with it (22 Dec 2026).
  holdArchived(db)
  handle('projects', () => listProjects())
  // How many the one-time lift moved, told the first time it is asked and never again.
  handle('projects:lifted', () => {
    const n = setting<number>('projectsLiftedSay', 0)
    if (n) db.prepare("delete from settings where key = 'projectsLiftedSay'").run()
    return n
  })
  handle('projects:make', (name: string, parent: string | null = null) => makeProject(name, parent))
  handle('projects:file', (ids: string[], project: string | null) => fileTasks(ids, project))
  handle('projects:unfile', (was: Was[]) => unfileTasks(was))
  handle('projects:set', (id: string, patch: { name?: string; icon?: string | null; color?: string | null; starred?: boolean; archived?: boolean; folded?: boolean; folder?: string | null; gathers?: string | null }) => {
    const since = (db.prepare('select archived_at as at from note_groups where id = ?').get(id) as { at: string | null } | undefined)?.at ?? null
    const fields = Object.entries({
      name: patch.name?.trim() || undefined, icon: patch.icon, color: patch.color,
      starred: patch.starred === undefined ? undefined : patch.starred ? 1 : 0,
      folded: patch.folded === undefined ? undefined : patch.folded ? 1 : 0,
      archived_at: patch.archived === undefined || patch.archived === !!since ? undefined : patch.archived ? now() : null,
      // Its working folder: only ever linked, never moved; archiving the project leaves the folder and its notes as they are.
      linked_folder: patch.folder,
      gathers: patch.gathers === undefined ? undefined : patch.gathers && bareTag(patch.gathers) || null,
      gathers_at: patch.gathers === undefined ? undefined : patch.gathers ? now() : null
    }).filter(([, value]) => value !== undefined)
    if (!fields.length) return false
    db.prepare(`update note_groups set ${fields.map(([key]) => `${key} = ?`).join(', ')} where id = ? and list in ('${LIST}', '${GROUPS}', '${SECTIONS}')`).run(...fields.map(([, value]) => value as string | number | null), id)
    // Its open tasks go out of sight with it, and come back with it; what was tagged while it slept comes in then too.
    if (patch.archived) holdArchived(db)
    if (patch.archived === false && since) (freeWith(db, id, since), projectBack(id), gatherTagged())
    changed()
    return true
  })
  // Gathering a tag: what "Gather them" would move, and the move itself (its Undo is `projects:unfile`).
  handle('projects:tagged', (id: string, tag: string) => taggedOutside(id, tag).length)
  handle('projects:gather', (id: string, tag: string) => fileTasks(taggedOutside(id, tag), id))
  // Gathering begun: the tag kept on the project, and the open tasks in no project that carry it filed here at once.
  // Gives back where each was, so one Undo takes both back.
  handle('projects:gather-on', (id: string, tag: string) => {
    const bare = bareTag(tag)
    if (!bare) return []
    const was = atomically(() => {
      db.prepare(`update note_groups set gathers = ?, gathers_at = ? where id = ? and list = '${LIST}'`).run(bare, now(), id)
      // Maybe's too, as `gatherTagged` takes them at the next save: left out here, they moved later with nothing said and no Undo.
      const loose = (db.prepare(`select id from tasks where status = 'open' and project_id is null and ${TAGGED}`).all(bare, bare) as { id: string }[]).map((one) => one.id)
      return putTasks(loose, id)
    })
    changed()
    return was
  })
  const writeOrder = (ids: string[]): void => {
    db.prepare(`delete from note_order where list = '${LIST}'`).run()
    const add = db.prepare(`insert into note_order (list, id, position) values ('${LIST}', ?, ?)`)
    ids.forEach((one, at) => add.run('g:' + one, at))
  }
  // Dropped by another's edge: just before or after it, beside it in what holds that one. Gives back what Undo needs.
  handle('projects:place', (id: string, target: string, after: boolean) => {
    const all = listProjects()
    const me = all.find((one) => one.id === id)
    const by = all.find((one) => one.id === target)
    if (!me || !by || id === target) return null
    for (let at: string | null = by.parent; at; at = all.find((one) => one.id === at)?.parent ?? null) if (at === id) return null
    // Beside a sub-project is inside its project: refused for one that holds projects of its own.
    if (by.parent && all.some((one) => one.parent === id)) return TOO_DEEP
    const was = { ids: all.map((one) => one.id), parent: me.parent }
    const ids = was.ids.filter((one) => one !== id)
    ids.splice(ids.indexOf(target) + (after ? 1 : 0), 0, id)
    atomically(() => (writeOrder(ids), db.prepare('update note_groups set parent_id = ? where id = ?').run(by.parent, id)))
    changed()
    return was
  })
  handle('projects:arrange', (id: string, was: { ids: string[]; parent: string | null }) => {
    atomically(() => (writeOrder(was.ids), db.prepare('update note_groups set parent_id = ? where id = ?').run(was.parent, id)))
    changed()
    return true
  })
  // Put in another (null: the top), refused inside itself or deeper than projects go.
  handle('projects:nest', (id: string, parent: string | null) => {
    const all = listProjects()
    const parentOf = new Map(all.map((one) => [one.id, one.parent]))
    const level = (at: string | null): number => (at ? 1 + level(parentOf.get(at) ?? null) : 0)
    const height = (at: string): number => 1 + Math.max(0, ...all.filter((one) => one.parent === at).map((one) => height(one.id)))
    for (let at = parent; at; at = parentOf.get(at) ?? null) if (at === id) return 'A project can’t go inside itself'
    if (level(parent) + height(id) > PROJECT_DEPTH) return all.some((one) => one.parent === id) ? `${all.find((one) => one.id === id)?.name ?? 'It'} holds projects of its own, so it can’t go inside another` : TOO_DEEP
    db.prepare('update note_groups set parent_id = ? where id = ?').run(parent, id)
    changed()
    return true
  })
  // Deleted, a project: its tasks stay in Tasks, in the project that held it (or none); its projects move up a level.
  handle('projects:remove', (id: string) => {
    const row = db.prepare('select id, name, icon, color, parent_id as parent, starred, created_at as made from note_groups where id = ?').get(id) as Record<string, string | number | null> | undefined
    if (!row) return null
    const tasks = (db.prepare('select id from tasks where project_id = ?').all(id) as { id: string }[]).map((one) => one.id)
    const subs = (db.prepare(`select id from note_groups where parent_id = ? and list = '${LIST}'`).all(id) as { id: string }[]).map((one) => one.id)
    let was: Was[] = []
    atomically(() => {
      was = putTasks(tasks, row.parent as string | null)
      db.prepare(`update note_groups set parent_id = ? where parent_id = ? and list = '${LIST}'`).run(row.parent, id)
      db.prepare('delete from note_groups where id = ?').run(id)
    })
    changed()
    return { row, was, subs }
  })
  handle('projects:restore', (back: { row: Record<string, string | number | null>; was: Was[]; subs: string[] }) => {
    const { id, name, icon, color, parent, starred, made } = back.row
    atomically(() => {
      db.prepare(`insert or replace into note_groups (id, list, name, icon, color, parent_id, folder, starred, created_at) values (?, '${LIST}', ?, ?, ?, ?, 1, ?, ?)`).run(id, name, icon, color, parent, starred, made)
      for (const sub of back.subs) db.prepare('update note_groups set parent_id = ? where id = ?').run(id, sub)
      putBack(back.was)
    })
    changed()
    return true
  })
  // One project merged into another: its tasks (done ones too), groups, sections and sub-projects go to `into`, each
  // keeping its group and section, and it goes. Gives back what Undo needs (`projects:unmerge`).
  handle('projects:merge', (id: string, into: string) => {
    if (id === into) return null
    const row = db.prepare('select id, name, icon, color, parent_id as parent, starred, created_at as made from note_groups where id = ?').get(id) as Record<string, string | number | null> | undefined
    if (!row || !db.prepare(`select 1 from note_groups where id = ? and list = '${LIST}'`).get(into)) return null
    const tasks = (db.prepare('select id from tasks where project_id = ?').all(id) as { id: string }[]).map((one) => one.id)
    const kept = (db.prepare(`select id from note_groups where parent_id = ? and list in ('${LIST}', '${GROUPS}', '${SECTIONS}')`).all(id) as { id: string }[]).map((one) => one.id)
    atomically(() => {
      db.prepare('update tasks set project_id = ? where project_id = ?').run(into, id)
      db.prepare(`update note_groups set parent_id = ? where parent_id = ? and list in ('${LIST}', '${GROUPS}', '${SECTIONS}')`).run(into, id)
      db.prepare('delete from note_groups where id = ?').run(id)
    })
    changed()
    return { row, tasks, kept }
  })
  handle('projects:unmerge', (back: { row: Record<string, string | number | null>; tasks: string[]; kept: string[] }) => {
    const { id, name, icon, color, parent, starred, made } = back.row
    atomically(() => {
      db.prepare(`insert or replace into note_groups (id, list, name, icon, color, parent_id, folder, starred, created_at) values (?, '${LIST}', ?, ?, ?, ?, 1, ?, ?)`).run(id, name, icon, color, parent, starred, made)
      for (const task of back.tasks) db.prepare('update tasks set project_id = ? where id = ?').run(id, task)
      for (const one of back.kept) db.prepare('update note_groups set parent_id = ? where id = ?').run(id, one)
    })
    changed()
    return true
  })
  // Groups inside a project: these tasks gathered under a new one (in the project of the first), named; Undo ungroups.
  handle('projects:groups', () => db.prepare(`select id, name, parent_id as project, folded from note_groups where list = '${GROUPS}' order by created_at`).all())
  handle('projects:group', (ids: string[], name: string) => {
    const project = (db.prepare('select project_id as project from tasks where id = ?').get(ids[0]) as { project: string | null } | undefined)?.project ?? null
    const id = randomUUID()
    const was: Was[] = []
    atomically(() => {
      db.prepare(`insert into note_groups (id, list, name, parent_id, folder, created_at) values (?, '${GROUPS}', ?, ?, 0, ?)`).run(id, name.trim() || 'New group', project, now())
      for (const one of ids) {
        const row = db.prepare('select project_id as project, task_group as "group" from tasks where id = ?').get(one) as { project: string | null; group: string | null } | undefined
        if (!row) continue
        was.push({ id: one, ...row })
        db.prepare('update tasks set project_id = ?, task_group = ? where id = ?').run(project, id, one)
      }
    })
    changed()
    return { id, was }
  })
  // Into a group already there (a task dropped on a task in a group): its project too. Undo is `projects:unfile`.
  handle('projects:join', (ids: string[], group: string) => {
    const project = (db.prepare(`select parent_id as project from note_groups where id = ? and list = '${GROUPS}'`).get(group) as { project: string | null } | undefined)?.project
    if (project === undefined) return []
    const was = atomically(() => {
      const before = putTasks(ids, project)
      for (const one of ids) db.prepare('update tasks set task_group = ? where id = ?').run(group, one)
      return before
    })
    changed()
    return was
  })
  // Out of their groups (⇧⌘G); a group left with nothing in it goes. Gives back what Undo needs.
  handle('projects:ungroup', (ids: string[]) => {
    const was: Was[] = []
    const gone: Record<string, string | number | null>[] = []
    atomically(() => {
      for (const one of ids) {
        const row = db.prepare('select project_id as project, task_group as "group" from tasks where id = ? and task_group is not null').get(one) as { project: string | null; group: string } | undefined
        if (!row) continue
        was.push({ id: one, ...row })
        db.prepare('update tasks set task_group = null where id = ?').run(one)
      }
      for (const group of new Set(was.map((one) => one.group)))
        if (group && !db.prepare('select 1 from tasks where task_group = ? limit 1').get(group)) {
          gone.push(db.prepare('select id, name, parent_id as parent, created_at as made from note_groups where id = ?').get(group) as Record<string, string | number | null>)
          db.prepare('delete from note_groups where id = ?').run(group)
        }
    })
    changed()
    return { was, gone }
  })
  handle('projects:regroup', (back: { was: Was[]; gone: Record<string, string | number | null>[] }) => {
    atomically(() => {
      for (const one of back.gone) db.prepare(`insert or replace into note_groups (id, list, name, parent_id, folder, created_at) values (?, '${GROUPS}', ?, ?, 0, ?)`).run(one.id, one.name, one.parent, one.made)
      putBack(back.was)
    })
    changed()
    return true
  })
  // Sections in a project (Todoist's): made at the end of its own, named, reordered, deleted (its tasks to no section).
  handle('projects:sections', () => listSections())
  handle('projects:section-make', (project: string, name: string) => {
    const id = randomUUID()
    atomically(() => {
      db.prepare(`insert into note_groups (id, list, name, parent_id, folder, created_at) values (?, '${SECTIONS}', ?, ?, 0, ?)`).run(id, name.trim() || 'New section', project, now())
      orderSections(project, [...listSections().filter((one) => one.project === project && one.id !== id).map((one) => one.id), id])
    })
    changed()
    return id
  })
  // This project's sections in this order; gives back the order before, for Undo.
  handle('projects:section-order', (project: string, ids: string[]) => {
    const was = listSections().filter((one) => one.project === project).map((one) => one.id)
    atomically(() => orderSections(project, ids))
    changed()
    return was
  })
  handle('projects:section-remove', (id: string) => {
    const row = db.prepare(`select id, name, parent_id as project, created_at as made from note_groups where id = ? and list = '${SECTIONS}'`).get(id) as Record<string, string | null> | undefined
    if (!row) return null
    const order = listSections().filter((one) => one.project === row.project).map((one) => one.id)
    const tasks = (db.prepare('select id from tasks where task_section = ?').all(id) as { id: string }[]).map((one) => one.id)
    atomically(() => {
      db.prepare('update tasks set task_section = null where task_section = ?').run(id)
      db.prepare('delete from note_groups where id = ?').run(id)
      db.prepare(`delete from note_order where list = '${SECTIONS}' and id = ?`).run('g:' + id)
    })
    changed()
    return { row, order, tasks }
  })
  handle('projects:section-restore', (back: { row: Record<string, string | null>; order: string[]; tasks: string[] }) => {
    atomically(() => {
      db.prepare(`insert or replace into note_groups (id, list, name, parent_id, folder, created_at) values (?, '${SECTIONS}', ?, ?, 0, ?)`).run(back.row.id, back.row.name, back.row.project, back.row.made)
      orderSections(back.row.project as string, back.order)
      for (const one of back.tasks) db.prepare('update tasks set task_section = ? where id = ?').run(back.row.id, one)
    })
    changed()
    return true
  })
  handle('projects:section-put', (ids: string[], section: string | null, order: string[] = []) => placeInSection(ids, section, order))
  handle('projects:section-unput', (was: SectionWas[]) => {
    atomically(() => { for (const one of was) db.prepare('update tasks set task_section = ?, sort_order = ? where id = ?').run(one.section, one.sortOrder, one.id) })
    changed()
    return true
  })
  // A project's board, its folder's notes on it: each note's column (a section, null for "No section").
  handle('projects:board-notes', (project: string) => db.prepare('select item as id, type, section from project_board_notes where project = ? order by position').all(project))
  // A note put on the board, or moved to another column; gives back where it was (null: not on the board), for Undo.
  handle('projects:board-note-put', (project: string, item: string, type: string, section: string | null) => {
    const was = db.prepare('select item as id, type, section, position from project_board_notes where project = ? and item = ?').get(project, item) ?? null
    const end = (db.prepare('select max(position) as at from project_board_notes where project = ?').get(project) as { at: number | null }).at ?? 0
    db.prepare('insert or replace into project_board_notes (project, item, type, section, position) values (?, ?, ?, ?, ?)').run(project, item, type, section, (was as { position?: number } | null)?.position ?? end + 1)
    changed()
    return was
  })
  // Taken off the board ("Take off the board"), or put back as it was by Undo (was: null takes it off).
  handle('projects:board-note-back', (project: string, item: string, was: { type: string; section: string | null; position: number } | null) => {
    if (was) db.prepare('insert or replace into project_board_notes (project, item, type, section, position) values (?, ?, ?, ?, ?)').run(project, item, was.type, was.section, was.position)
    else db.prepare('delete from project_board_notes where project = ? and item = ?').run(project, item)
    changed()
    return true
  })
  // The move's notice, said once, on the first window that asks.
  handle('projects:moved', () => {
    const said = setting<{ at?: string; tasks?: number; projects?: number; told?: boolean } | null>('projectMove', null)
    if (!moved || !said?.at || said.told) return null
    db.prepare("insert or replace into settings (key, value) values ('projectMove', ?)").run(JSON.stringify({ ...said, told: true }))
    return { tasks: said.tasks ?? 0, projects: said.projects ?? 0 }
  })
  handle('projects:unmove', () => unmoveProjects())
}
