// Run with: node --test test/fresh-goals.test.ts
// The owner held “Start fresh” on their book before it put goals on ice, and still saw "Full electric package: 1,800 USD,
// 378 days left" under Goals' "Needs you now" (18 Dec). On the next start their book ends as the current Start fresh
// leaves one, once: the goals with a day made before the fresh moment on ice, the rest as they were.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { archiveProjectsLeft, iceGoalsLeft } from '../src/main/fresh-goals.ts'

const FRESH = '2026-12-18T00:38:36.679Z'

function book(): DatabaseSync {
  const db = new DatabaseSync(':memory:')
  db.exec(`create table settings (key text primary key, value text);
    create table nuggets (id text primary key, tier text, title text, created_at text, goal_at text, closed_at text, closed_how text, binned_at text, archived_at text)`)
  db.prepare("insert into settings (key, value) values ('startFresh', ?)").run(JSON.stringify({ at: FRESH }))
  const add = db.prepare("insert into nuggets (id, tier, title, created_at, goal_at, closed_at, closed_how) values (?, 'goal', ?, ?, ?, ?, ?)")
  add.run('package', 'Full electric package: 1,800 USD', '2026-10-25T13:38:40Z', '2027-12-31', null, null)
  add.run('economics', 'Learn economics, investing, Bitcoin and SARS tax', '2026-10-25T13:38:41Z', '2028-01-04', null, null)
  add.run('someday', 'Visit Hobbiton', '2026-10-25T13:38:44Z', null, null, null)
  add.run('made', 'Settle down', '2026-10-25T13:38:38Z', '2026-12-31', '2026-11-24T19:00:30Z', 'made it')
  add.run('after', 'Run a 10k', '2026-12-18T09:00:00Z', '2027-03-01', null, null)
  return db
}
const how = (db: DatabaseSync): Record<string, string | null> =>
  Object.fromEntries((db.prepare('select id, closed_how from nuggets order by id').all() as { id: string; closed_how: string | null }[]).map((one) => [one.id, one.closed_how]))

test('a book that started fresh before goals went on ice: its open goals with a day go on ice on the next start, once', () => {
  const db = book()
  assert.equal(iceGoalsLeft(db, '2026-12-18T12:00:00Z'), 2)
  // On ice from now, recorded as Start fresh records them, so Goals' “On ice” brings each back the same way.
  assert.deepEqual(how(db), { after: null, economics: 'on ice', made: 'made it', package: 'on ice', someday: null })
  assert.deepEqual((db.prepare("select id from fresh_away where kind = 'goal' order by id").all() as { id: string }[]).map((one) => one.id), ['economics', 'package'])
  // The person takes one off ice: the next start leaves it open.
  db.prepare("update nuggets set closed_at = null, closed_how = null where id = 'package'").run()
  assert.equal(iceGoalsLeft(db, '2026-12-19T08:00:00Z'), 0)
  assert.equal(how(db).package, null)
})

test('a book that never started fresh is left as it is', () => {
  const db = book()
  db.prepare("delete from settings where key = 'startFresh'").run()
  assert.equal(iceGoalsLeft(db, '2026-12-18T12:00:00Z'), 0)
  assert.equal(how(db).package, null)
})

// The same book still listed nine projects after starting fresh, "work" with "3 in Maybe" and 11 done (18 Dec: "why do i
// have to keep complaining about your start afresh not going all the way"). On the next start they go to Projects'
// “Archived”, once; a project made after the fresh moment stays.
test('a book that started fresh before projects were archived: its old projects go to Archived on the next start, once', () => {
  const db = book()
  db.exec("create table note_groups (id text primary key, list text, name text, created_at text, archived_at text)")
  const add = db.prepare("insert into note_groups (id, list, name, created_at, archived_at) values (?, ?, ?, ?, ?)")
  add.run('work', 'projects', 'work', '2026-10-25T13:00:00Z', null)
  add.run('health', 'projects', 'health', '2026-10-26T13:00:00Z', null)
  add.run('before', 'projects', 'From before', FRESH, FRESH)
  add.run('new', 'projects', 'Garden', '2026-12-18T10:00:00Z', null)
  add.run('thesis', 'folders', 'Thesis', '2026-10-25T13:00:00Z', null)
  db.prepare("update settings set value = ? where key = 'startFresh'").run(JSON.stringify({ at: FRESH, project: 'before' }))
  db.exec("create table tasks (id text primary key, status text, project_id text, step_of text, due_at text, priority integer default 0, recurrence text, deadline_at text, plan_for text, completed_at text)")
  const task = db.prepare("insert into tasks (id, status, project_id, completed_at) values (?, ?, ?, ?)")
  task.run('loose-done', 'done', null, '2026-12-10T09:00:00Z')
  task.run('done-after', 'done', null, '2026-12-18T11:00:00Z')
  task.run('open-new', 'open', null, null)
  const away = () => (db.prepare("select id from note_groups where archived_at is not null order by id").all() as { id: string }[]).map((one) => one.id)
  assert.equal(archiveProjectsLeft(db, '2026-12-18T15:30:00Z'), 2)
  assert.deepEqual(away(), ['before', 'health', 'work'])
  // Finished before it in no project: into "From before", done; one finished after, and an open one, stay.
  assert.deepEqual(Object.fromEntries((db.prepare('select id, project_id from tasks order by id').all() as { id: string; project_id: string | null }[]).map((one) => [one.id, one.project_id])),
    { 'done-after': null, 'loose-done': 'before', 'open-new': null })
  // The person brings "work" back: the next start leaves it in sight.
  db.prepare("update note_groups set archived_at = null where id = 'work'").run()
  assert.equal(archiveProjectsLeft(db, '2026-12-19T08:00:00Z'), 0)
  assert.deepEqual(away(), ['before', 'health'])
})
