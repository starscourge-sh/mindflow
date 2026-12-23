// Run with: node --test test/notes-added.test.ts
// An everyday user's day: notes they wrote, one they binned, a thought that became a task, a to-do, a meeting they
// recorded, and a folder of old notes brought in that same day. “Notes caught” says only what they added themselves.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { countSpan } from '../src/main/counts.ts'

test('notes caught are the ones you added here: no import, no task, nothing in the Bin', () => {
  const db = new DatabaseSync(':memory:')
  db.exec(`create table captures (id text primary key, kind text not null default 'note', status text not null default 'open', source text not null default '', body text, fields text,
      captured_at text not null default '2026-12-22T10:00:00.000Z', remembered_at text, imported_at text, archived_at text, origin_id text, superseded_by text,
      attribution text, medium text, page_url text, private integer not null default 0, passage text);
    create table tasks (id text primary key, status text not null default 'open', origin_capture_id text);
    create table task_done (task_id text, done_at text);
    create table review_log (item_id text, reviewed_at text, grade integer);
    create table sessions (id text, started_at text, ended_at text, abandoned_at text, paused_ms integer, over_state text, over_ms integer);
    insert into captures (id) values ('thought');
    insert into captures (id, status) values ('kept', 'filed'), ('done with', 'resolved'), ('binned', 'discarded'), ('became a task', 'resolved');
    insert into tasks (id, origin_capture_id) values ('the task', 'became a task'), ('one made from a line', 'kept');
    insert into captures (id, kind) values ('a quote', 'quote'), ('a to-do', 'todo');
    insert into captures (id, source, imported_at) values ('a meeting', 'Meeting', '2026-12-22T10:00:00.000Z'), ('old note 1', 'vault/one.md', '2026-12-22T10:00:00.000Z'), ('old note 2', 'vault/two.md', '2026-12-22T10:00:00.000Z');
    insert into captures (id, archived_at) values ('put away', '2026-12-22T12:00:00.000Z')`)
  const day = countSpan(db, '2026-12-22T00:00:00.000Z', '2026-12-22T23:59:59.999Z')
  assert.equal(day.captures, 5)
  assert.deepEqual(Object.fromEntries(day.kinds.map((one) => [one.name, one.n])), { note: 4, quote: 1 })
  assert.equal(day.hours.reduce((sum, n) => sum + n, 0), 5)
  assert.equal(day.pages, 1)
  // Where everything went still says the Bin and the tasks, never the import.
  assert.deepEqual(day.went, { open: 4, filed: 1, resolved: 2, discarded: 1 })
})
