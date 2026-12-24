// Run with: node --test test/start-fresh-projects.test.ts
// The owner held “Start fresh” and found their projects under Archived saying "Nothing yet" while one "From before" held
// "3 open · 115 maybe" (18 Dec: "these projects are not honestly empty. i think something went wrong during start overs").
// 86 open tasks had been taken out of nine projects into "From before". Now each open task is held where it stands, its
// project archived with it, and only a task in no project goes into "From before".
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { putTasksAway } from '../src/main/fresh-goals.ts'

const AT = '2026-12-18T00:38:36.679Z'

test('Start fresh on a book with projects: every open task stays in its project, on hold, and only loose tasks go to "From before"', () => {
  const db = new DatabaseSync(':memory:')
  db.exec(`create table note_groups (id text primary key, list text, name text, parent_id text, folder integer, starred integer, created_at text, archived_at text);
    create table note_order (list text, id text, position real, primary key (list, id));
    create table fresh_away (kind text not null, id text not null, was text not null, at text not null, back_at text, primary key (kind, id));
    create table tasks (id text primary key, status text, project_id text, task_group text, held_at text, step_of text, checkpoint_id text, due_at text, priority integer default 0, recurrence text, deadline_at text, plan_for text)`)
  const project = db.prepare("insert into note_groups (id, list, name, folder, created_at) values (?, 'projects', ?, 1, '2026-11-30T08:00:00Z')")
  project.run('work', 'work')
  project.run('agentic', 'agentic-work')
  db.prepare("insert into note_order values ('projects', 'g:work', 0), ('projects', 'g:agentic', 1)").run()
  const task = db.prepare('insert into tasks (id, status, project_id, task_group, held_at, step_of) values (?, ?, ?, ?, ?, ?)')
  task.run('invoice', 'open', 'work', 'billing', null, null)
  task.run('call', 'open', 'work', null, '2026-12-01T00:00:00Z', null)
  task.run('call-step', 'open', 'work', null, null, 'call')
  // Light subtasks with no project of their own, as subtasks typed on a task before it was filed keep: they are their
  // task's, and stayed in no project, so the ticked one stood in All's “Done” after Start fresh (19 Dec).
  task.run('club', 'open', 'work', null, null, null)
  task.run('club-read', 'done', null, null, null, 'club')
  task.run('club-ask', 'open', null, null, null, 'club')
  task.run('shipped', 'done', 'work', null, null, null)
  task.run('agent', 'open', 'agentic', null, null, null)
  task.run('milk', 'open', null, null, null, null)
  task.run('milk-step', 'open', null, null, null, 'milk')
  task.run('posted', 'done', null, null, null, null)

  const { away, project: before } = putTasksAway(db, AT, null)
  const where = Object.fromEntries((db.prepare('select id, project_id as p, task_group as g, held_at as h from tasks order by id').all() as { id: string; p: string | null; g: string | null; h: string | null }[]).map((one) => [one.id, one]))
  // In their own projects, groups kept, on hold; one already held keeps its own day.
  assert.deepEqual([where.invoice.p, where.invoice.g, where.invoice.h], ['work', 'billing', AT])
  assert.deepEqual([where.call.p, where.call.h], ['work', '2026-12-01T00:00:00Z'])
  assert.equal(where['call-step'].p, 'work')
  assert.deepEqual([where['club-read'].p, where['club-ask'].p, where['club-ask'].h], ['work', 'work', null])
  assert.equal(where.shipped.p, 'work')
  assert.deepEqual([where.agent.p, where.agent.h], ['agentic', AT])
  // Only the loose ones, its light subtask with it, into one archived "From before".
  assert.ok(before)
  assert.deepEqual([where.milk.p, where['milk-step'].p, where.posted.p], [before, before, before])
  assert.equal(where.milk.h, AT)
  // No project deleted: every one archived, holding its own tasks, and "From before" made once.
  const projects = db.prepare("select name, archived_at as at, (select count(*) from tasks where project_id = note_groups.id) as n from note_groups order by name").all().map((one) => ({ ...one }))
  assert.deepEqual(projects, [{ name: 'From before', at: AT, n: 3 }, { name: 'agentic-work', at: AT, n: 1 }, { name: 'work', at: AT, n: 7 }])
  // Each held task's record says where it was, so bringing it back (start-fresh.ts broughtBack) puts it in the same place.
  assert.deepEqual(JSON.parse((db.prepare("select was from fresh_away where kind = 'task' and id = 'invoice'").get() as { was: string }).was), { project: 'work', group: 'billing', held: null })
  // 5 open tasks, 1 loose done one and 3 projects (the 2 the person made and "From before", which is archived as made).
  assert.equal(away, 5 + 1 + 2)
  // Held again a minute later, as the owner did: the first record stands, so bringing a task back still finds its place.
  putTasksAway(db, '2026-12-18T00:39:00.000Z', before)
  assert.deepEqual(JSON.parse((db.prepare("select was from fresh_away where kind = 'task' and id = 'invoice'").get() as { was: string }).was), { project: 'work', group: 'billing', held: null })
  assert.equal((db.prepare("select count(*) as n from note_groups where name = 'From before'").get() as { n: number }).n, 1)
})
