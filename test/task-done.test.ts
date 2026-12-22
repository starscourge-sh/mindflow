// Run with: node --test test/task-done.test.ts
// A task ticked by mistake and opened again was still counted as finished in Stats, the digest and its day's page: only
// Undo took the count back, and a second press on the circle on Home, the Journal or the Calendar did not (22 Dec).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { setStatus } from '../src/main/task-done.ts'

const AT = '2026-12-22T08:00:00.000Z'
const book = (): DatabaseSync => {
  const db = new DatabaseSync(':memory:')
  db.exec(`create table tasks (id text primary key, status text not null default 'open', completed_at text, step_of text);
    create table task_done (task_id text not null, done_at text not null, session_id text);
    insert into tasks values ('milk', 'done', '${AT}', null), ('stretch', 'done', '${AT}', null);
    insert into task_done values ('milk', '${AT}', null), ('stretch', '2026-12-20T08:00:00.000Z', null), ('stretch', '${AT}', null)`)
  return db
}
const counted = (db: DatabaseSync, id: string): string[] => (db.prepare('select done_at as at from task_done where task_id = ? order by at').all(id) as { at: string }[]).map((one) => one.at)
const stands = (db: DatabaseSync, id: string): object => ({ ...(db.prepare('select status, completed_at as at from tasks where id = ?').get(id) as object) })

test('first-timer ticks the wrong task and presses its circle again: nothing is counted for it, and Undo counts it as it was', () => {
  const db = book()
  setStatus(db, 'milk', 'open')
  assert.deepEqual(stands(db, 'milk'), { status: 'open', at: null })
  assert.deepEqual(counted(db, 'milk'), [])
  // Undo of that, pressed twice in a hurry: done at the time it was ticked, counted once.
  setStatus(db, 'milk', 'done', AT)
  setStatus(db, 'milk', 'done', AT)
  assert.deepEqual(stands(db, 'milk'), { status: 'done', at: AT })
  assert.deepEqual(counted(db, 'milk'), [AT])
})

test('only the tick taken back goes: the days it was done before, and a list pasted already ticked, stay as they were', () => {
  const db = book()
  setStatus(db, 'stretch', 'open')
  assert.deepEqual(counted(db, 'stretch'), ['2026-12-20T08:00:00.000Z'])
  db.prepare("insert into tasks (id) values ('pasted')").run()
  setStatus(db, 'pasted', 'done')
  assert.deepEqual(counted(db, 'pasted'), [])
  // To the Bin: closed, not opened, so what it was counted for stands with it.
  setStatus(db, 'milk', 'dropped')
  assert.deepEqual(counted(db, 'milk'), [AT])
})

test('a task opened again opens the subtasks that closed with it, and no other; done again, they close with it once more', () => {
  const db = book()
  // Packing ticked by mistake: the passport was found days before, the charger was still to do and closed with it.
  db.exec(`insert into tasks values ('pack', 'done', '${AT}', null), ('passport', 'done', '2026-12-19T08:00:00.000Z', 'pack'), ('charger', 'done', '${AT}', 'pack');
    insert into task_done values ('pack', '${AT}', null), ('charger', '${AT}', null)`)
  setStatus(db, 'pack', 'open')
  assert.deepEqual([stands(db, 'charger'), stands(db, 'passport')], [{ status: 'open', at: null }, { status: 'done', at: '2026-12-19T08:00:00.000Z' }])
  assert.deepEqual([counted(db, 'pack'), counted(db, 'charger')], [[], []])
  setStatus(db, 'pack', 'done', AT)
  assert.deepEqual(stands(db, 'charger'), { status: 'done', at: AT })
  assert.deepEqual(counted(db, 'charger'), [AT])
  // Said done with no tick of today's (a pasted list): its open subtask closes with it, uncounted too.
  db.exec("insert into tasks (id) values ('list'); insert into tasks (id, step_of) values ('line', 'list')")
  setStatus(db, 'list', 'done')
  assert.equal((stands(db, 'line') as { status: string }).status, 'done')
  assert.deepEqual([counted(db, 'list'), counted(db, 'line')], [[], []])
})
