// Run with: node --test test/goal-plan.test.ts
// A goal's plan kept in the book: a person plans a goal, lives a few days of it, changes their mind, and takes it back.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { dayKey, noon } from '../src/main/dates.ts'
import { LIGHT } from '../src/main/light-subtask.ts'
import { RESTING, didsOf, goalPlanTables, noted, planActs, planPracticeColumns, plansOf, putBack, sessionAfter, wake } from '../src/main/goal-plan.ts'
import { mondayOf, plusDays } from '../src/main/plan-days.ts'

const today = dayKey()
const on = (day: string, hour = 9): string => noon(day).hour(hour).toISOString()
const weekday = (day: string): number => noon(day).day()

const book = () => {
  const db = new DatabaseSync(':memory:')
  db.exec(`create table nuggets (id text primary key, tier text, title text, private integer not null default 0, goal_at text, goal_from text, closed_at text, closed_how text, binned_at text, archived_at text, updated_at text);
    create table tasks (id text primary key, number integer, title text, status text not null default 'open', due_at text, all_day integer not null default 0, recurrence text, repeat_until text, repeat_day integer, created_at text, completed_at text,
      private integer not null default 0, held_at text, goal_id text, goal_linked_at text, step_of text, span_end text, notified_at text, priority integer not null default 0, deadline_at text, plan_for text, project_id text, binned_was text);
    create table task_done (task_id text, done_at text, session_id text);
    create table glosses (id text primary key, item_id text, body text, created_at text, doc text);
    create table sessions (id text primary key, task_id text, started_at text, ended_at text, paused_ms integer, abandoned_at text, practice_id text, over_ms integer, over_state text);
    create table practices (id text primary key, name text, created_at text, task_id text, target_min integer, off integer not null default 0, binned_at text);
    create table milestones (id text primary key, day text, title text, note text, created_at text);
    insert into nuggets (id, tier, title, goal_at, goal_from) values ('run', 'goal', 'Run a half marathon', '${plusDays(today, 180)}', '${plusDays(today, -30)}');
    insert into milestones values ('m1', '${plusDays(today, 40)}', '5 km without walking', 'goal:run', '${on(today)}'), ('m2', '${plusDays(today, 9)}', 'Ana’s birthday', null, '${on(today)}');`)
  goalPlanTables(db)
  planPracticeColumns(db)
  let n = 0
  const acts = planActs(db, {
    add: (text) => (db.prepare('insert into tasks (id, title, created_at) values (?, ?, ?)').run(`t${++n}`, text, on(today)), `t${n}`),
    finish: (id) => {
      db.prepare('insert into task_done (task_id, done_at) values (?, ?)').run(id, new Date().toISOString())
      const next = sessionAfter(db, id, today) ?? plusDays(today, 7)
      db.prepare('update tasks set due_at = ? where id = ?').run(on(next), id)
    }
  })
  const plan = () => plansOf(db, 'run').run
  const due = (id: string): string => dayKey((db.prepare('select due_at as at from tasks where id = ?').get(id) as { at: string }).at)
  return { db, acts, plan, due }
}

test('a goal is planned: its marked day is a checkpoint now, a step stays off Tasks until it has a day, a practice waits on its next day', () => {
  const { db, acts, plan, due } = book()
  assert.deepEqual([plan().checkpoints.map((one) => one.name), db.prepare('select title from milestones').all().length], [['5 km without walking'], 1])
  goalPlanTables(db) // A second start moves nothing twice.
  assert.equal(plan().checkpoints.length, 1)

  const early = acts.addCheckpoint('run', '  3 km  ', plusDays(today, 12))
  acts.addCheckpoint('run', 'The half marathon', null)
  assert.deepEqual(plan().checkpoints.map((one) => one.name), ['3 km', '5 km without walking', 'The half marathon'])
  const shoes = acts.addStep('run', early, 'Shoes that fit')
  const light = (): string[] => (db.prepare(`select id from tasks where ${LIGHT}`).all() as { id: string }[]).map((one) => one.id)
  assert.deepEqual(light(), [shoes])
  acts.whenStep('run', shoes, { day: plusDays(today, 2) })
  assert.deepEqual([light(), plan().steps[0].day], [[], plusDays(today, 2)])

  // Two practices: tomorrow's weekday at 7:30, and one with no time.
  const morning = acts.addPractice('run', { name: 'Easy run', days: [weekday(plusDays(today, 1))], min: 40, at: '07:30' })
  acts.addPractice('run', { name: 'Stretch', days: [0, 1, 2, 3, 4, 5, 6], min: 10, at: null })
  assert.deepEqual([due(morning), plan().practices.map((one) => [one.name, one.min, one.at])], [plusDays(today, 1), [['Easy run', 40, '07:30'], ['Stretch', 10, null]]])
  acts.whenStep('run', shoes, { session: morning })
  assert.deepEqual([light(), plan().steps[0].session], [[shoes], morning])
})

test('a few days lived: a tick, the timer, a missed day ticked late, a slip taken back', () => {
  const { db, acts, plan, due } = book()
  const id = acts.addPractice('run', { name: 'Read', days: [0, 1, 2, 3, 4, 5, 6], min: 20, at: null })
  acts.did('run', id, today, true)
  assert.deepEqual([didsOf(db, today, today), due(id) > today], [[{ id, day: today, ticked: true, min: 0 }], true])
  acts.did('run', id, today, false)
  assert.deepEqual([didsOf(db, today, today), due(id)], [[], today])
  // Two days ago was missed, and is still the day its task stands on: ticked late, it waits for today.
  const missed = plusDays(today, -2)
  db.prepare('update tasks set due_at = ? where id = ?').run(on(missed), id)
  const { was } = noted(db, 'run', () => acts.did('run', id, missed, true))
  assert.deepEqual([didsOf(db, missed, today).map((one) => one.day), due(id)], [[missed], today])
  putBack(db, was)
  assert.deepEqual([didsOf(db, missed, today), due(id)], [[], missed])
  // Its timer, run from the practice and from the task alike.
  const row = db.prepare('insert into sessions (id, task_id, started_at, ended_at, paused_ms, practice_id) values (?, ?, ?, ?, 0, ?)')
  row.run('s1', '', on(today, 8), noon(today).hour(8).minute(15).toISOString(), plan().practices[0].practice)
  row.run('s2', id, on(today, 10), noon(today).hour(10).minute(7).toISOString(), null)
  assert.deepEqual(didsOf(db, today, today), [{ id, day: today, ticked: false, min: 22 }])
})

test('minds are changed: one week moved, the days changed for good, a checkpoint and a practice let go, and each taken back whole', () => {
  const { db, acts, plan, due } = book()
  const monday = plusDays(mondayOf(today), 7)
  const id = acts.addPractice('run', { name: 'Easy run', days: [1, 3], min: 40, at: '07:00' })
  db.prepare('update practices set created_at = ? where task_id = ?').run(on(plusDays(today, -20)), id)
  db.prepare('update tasks set goal_linked_at = ? where id = ?').run(on(plusDays(today, -20)), id)
  const [first] = [plan().checkpoints[0].id]
  const step = acts.addStep('run', first, 'Out twice a week')
  const before = JSON.stringify(plan())
  const back = [
    noted(db, 'run', () => acts.moveSession('run', id, monday, plusDays(monday, 1))),
    noted(db, 'run', () => acts.setPractice('run', id, { days: [5], min: 60 })),
    noted(db, 'run', () => acts.dropCheckpoint('run', first)),
    noted(db, 'run', () => acts.stopPractice('run', id))
  ]
  const now = plan()
  assert.deepEqual(now.practices[0].odd, { [monday]: { days: [2, 3], min: 40 } })
  assert.deepEqual(now.practices[0].was, [{ to: plusDays(today, -1), days: [1, 3], min: 40 }])
  assert.deepEqual([now.practices[0].over, now.practices[0].until, now.checkpoints.length, now.steps.length], ['stopped', plusDays(today, -1), 0, 0])
  for (const { was } of back.reverse()) putBack(db, was)
  assert.equal(JSON.stringify(plan()), before)
  assert.equal((db.prepare('select status from tasks where id = ?').get(step) as { status: string }).status, 'open')
  // A step added and taken back is gone, and what was added after it stays.
  const added = noted(db, 'run', () => acts.addStep('run', first, 'One'))
  acts.addStep('run', first, 'Two')
  putBack(db, added.was)
  assert.deepEqual(plan().steps.map((one) => one.title), ['Out twice a week', 'Two'])
  assert.ok(due(id) >= today)
})

test('on ice and for some day: nothing is asked for, and taken back it asks from today, not for the days it rested', () => {
  const { db, acts, plan, due } = book()
  const id = acts.addPractice('run', { name: 'Read', days: [0, 1, 2, 3, 4, 5, 6], min: 20, at: '21:30' })
  const kept = acts.addPractice('run', { name: 'Stretch', days: [0, 1, 2, 3, 4, 5, 6], min: 10, at: null })
  acts.setPractice('run', kept, { goes: true })
  db.prepare("update nuggets set closed_at = ?, closed_how = 'on ice' where id = 'run'").run(on(today))
  const resting = (): string[] => (db.prepare(`select id from tasks where ${RESTING}`).all() as { id: string }[]).map((one) => one.id)
  assert.deepEqual(resting(), [id])
  db.prepare('update tasks set due_at = ? where id = ?').run(on(plusDays(today, -12)), id)
  db.exec("update nuggets set closed_at = null, closed_how = null where id = 'run'")
  wake(db, 'run')
  assert.deepEqual([resting(), due(id)], [[], today])
  acts.someday('run')
  assert.deepEqual([plan().practices.map((one) => one.over), plan().checkpoints.map((one) => one.day)], [['maybe', 'maybe'], [null]])
  acts.takeUp('run')
  assert.deepEqual(plan().practices.map((one) => one.over), [null, null])
})
