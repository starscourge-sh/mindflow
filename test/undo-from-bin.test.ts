// Run with: node --test test/undo-from-bin.test.ts
// Undo puts back everything a delete took (the ADR “undo-puts-back-what-it-took”). Main's own steps, on a plain database: how a thing stood
// before the Bin is kept as it goes in (src/main/before-bin.ts), and a folder deleted keeping what it held comes back
// whole (src/main/folder-gone.ts).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { noteBeforeBin, putBackFromBin, itemIntoBin } from '../src/main/before-bin.ts'
import { removeFolder, restoreFolder } from '../src/main/folder-gone.ts'

/** The columns these steps read, as main's tables have them. */
const book = (): DatabaseSync => {
  const db = new DatabaseSync(':memory:')
  db.exec(`
    create table tasks (id text primary key, title text, status text not null default 'open', completed_at text, step_of text, folder_id text, binned_was text);
    create table captures (id text primary key, status text not null default 'open', folder_id text, binned_was text, pinned_at text, archived_at text);
    create table nuggets (id text primary key, tier text not null, folder_id text, binned_at text, archived_at text, pinned_at text, superseded_by text, binned_was text);
    create table calendars (id text primary key, folder_id text);
    create table note_groups (id text primary key, list text not null, name text not null, icon text, color text, folded integer not null default 0,
      created_at text not null, parent_id text, folder integer not null default 1, starred integer, archived_at text, cover text);
    create table note_order (list text not null, id text not null, position real not null, primary key (list, id));`)
  return db
}
type TaskRow = { status: string; done: string | null; parent: string | null }
const task = (db: DatabaseSync, id: string): TaskRow => db.prepare('select status, completed_at as done, step_of as parent from tasks where id = ?').get(id) as TaskRow
/** What task:save does with { status: 'dropped' } (haligtree.ts saveTaskOne): noted, then binned. */
const binTask = (db: DatabaseSync, id: string): void => {
  noteBeforeBin(db, 'task', id)
  db.prepare("update tasks set status = 'dropped', completed_at = null where id = ?").run(id)
}

test('everyday user: a ticked subtask put in the Bin, then Undo: still ticked, at the time it was ticked, under its task', () => {
  const db = book()
  db.prepare("insert into tasks (id, title, status) values ('plan', 'Plan the trip', 'open')").run()
  db.prepare("insert into tasks (id, title, status, completed_at, step_of) values ('visa', 'Book the visa', 'done', '2026-12-10T08:30:00.000Z', 'plan')").run()
  binTask(db, 'visa')
  assert.equal(task(db, 'visa').status, 'dropped')
  // Undo, the Bin's “Restore” and “Bring it back” are the one way back (bin:restore).
  assert.equal(putBackFromBin(db, 'task', 'visa'), true)
  assert.deepEqual({ ...task(db, 'visa') }, { status: 'done', done: '2026-12-10T08:30:00.000Z', parent: 'plan' })
  // Pressed twice (Undo, then “Restore” in the Bin), nothing changes the second time.
  assert.equal(putBackFromBin(db, 'task', 'visa'), false)
  assert.equal(task(db, 'visa').status, 'done')
})

test('first-timer bins a task twice in a row by mistake: it still comes back as it was first', () => {
  const db = book()
  db.prepare("insert into tasks (id, title, status, completed_at) values ('milk', 'Milk', 'done', '2026-12-11T09:00:00.000Z')").run()
  binTask(db, 'milk')
  binTask(db, 'milk')
  putBackFromBin(db, 'task', 'milk')
  assert.deepEqual({ ...task(db, 'milk') }, { status: 'done', done: '2026-12-11T09:00:00.000Z', parent: null })
})

// A gem binned before kept things made every gem a note (19 Dec) carries the gem's record of its marks, not a status: it
// comes back kept in Writing, pinned as it was, never with that record as its status.
test('a pinned gem and a filed note go to the Bin and come back pinned and filed, a gem binned before it became a note too', () => {
  const db = book()
  db.prepare("insert into nuggets (id, tier, pinned_at) values ('gem', 'nugget', '2026-12-01T00:00:00.000Z')").run()
  db.prepare("insert into captures (id, status, folder_id) values ('note', 'filed', 'f1')").run()
  itemIntoBin(db, 'gem', '2026-12-12T10:00:00.000Z')
  noteBeforeBin(db, 'capture', 'note')
  db.prepare("update captures set status = 'discarded' where id = 'note'").run()
  putBackFromBin(db, 'item', 'gem')
  putBackFromBin(db, 'capture', 'note')
  assert.deepEqual({ ...db.prepare("select binned_at, archived_at, pinned_at from nuggets where id = 'gem'").get() }, { binned_at: null, archived_at: null, pinned_at: '2026-12-01T00:00:00.000Z' })
  assert.equal((db.prepare("select status from captures where id = 'note'").get() as { status: string }).status, 'filed')
  db.prepare(`insert into captures (id, status, binned_was) values ('moved', 'discarded', '{"pinned_at":"2026-11-02T00:00:00.000Z","archived_at":null}')`).run()
  assert.equal(putBackFromBin(db, 'capture', 'moved'), true)
  assert.deepEqual({ ...db.prepare("select status, pinned_at, archived_at, binned_was from captures where id = 'moved'").get() },
    { status: 'filed', pinned_at: '2026-11-02T00:00:00.000Z', archived_at: null, binned_was: null })
})

test('everyday user deletes a folder keeping what it held, then Undo: the same folder, in its place, holding every kind of thing again', () => {
  const db = book()
  db.prepare("insert into note_groups (id, list, name, icon, created_at, parent_id, starred, cover) values ('trips', 'folders', 'Trips', 'plane', '2026-11-01T00:00:00.000Z', null, 1, 'cover.png')").run()
  db.prepare("insert into note_groups (id, list, name, created_at, parent_id) values ('japan', 'folders', 'Japan', '2026-11-02T00:00:00.000Z', 'trips')").run()
  db.prepare("insert into note_order (list, id, position) values ('folders', 'g:trips', 7)").run()
  // A gem, a deck, a gem in the Bin, a kept note (a page is one), a note in the Bin, a task, and a calendar.
  db.prepare("insert into nuggets (id, tier, folder_id) values ('gem', 'nugget', 'trips'), ('deck', 'deck', 'trips')").run()
  db.prepare("insert into nuggets (id, tier, folder_id, binned_at) values ('old', 'nugget', 'trips', '2026-12-01T00:00:00.000Z')").run()
  db.prepare("insert into captures (id, status, folder_id) values ('filed', 'filed', 'trips'), ('binned', 'discarded', 'trips')").run()
  db.prepare("insert into tasks (id, title, folder_id) values ('pack', 'Pack', 'trips')").run()
  db.prepare("insert into calendars (id, folder_id) values ('flights', 'trips')").run()
  const held = (): string[] => (db.prepare(`select id from nuggets where folder_id = 'trips' union all select id from captures where folder_id = 'trips'
    union all select id from tasks where folder_id = 'trips' union all select id from calendars where folder_id = 'trips'`).all() as { id: string }[]).map((one) => one.id).sort()
  const before = held()

  const was = removeFolder(db, 'trips')!
  assert.deepEqual(held(), [])
  // Out of every folder, a kept note stays kept, at Writing's top: never back in the Inbox (the owner, 18 Dec).
  assert.equal((db.prepare("select status from captures where id = 'filed'").get() as { status: string }).status, 'filed')
  assert.equal((db.prepare("select parent_id from note_groups where id = 'japan'").get() as { parent_id: string | null }).parent_id, null)
  // Meanwhile the list is written again without it (another folder moved).
  db.prepare("delete from note_order where id = 'g:trips'").run()

  restoreFolder(db, was)
  assert.deepEqual(held(), before)
  assert.deepEqual({ ...db.prepare("select id, icon, starred, cover from note_groups where id = 'trips'").get() }, { id: 'trips', icon: 'plane', starred: 1, cover: 'cover.png' })
  assert.equal((db.prepare("select position from note_order where id = 'g:trips'").get() as { position: number }).position, 7)
  assert.equal((db.prepare("select parent_id from note_groups where id = 'japan'").get() as { parent_id: string }).parent_id, 'trips')
  assert.equal((db.prepare("select status from captures where id = 'filed'").get() as { status: string }).status, 'filed')
  assert.equal((db.prepare("select status from captures where id = 'binned'").get() as { status: string }).status, 'discarded')
})
