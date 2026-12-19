// Run with: node --test test/picks-gone.test.ts
// A power user on ⌘K empties the Bin: next start, what ⌘K remembered of the notes, goals, tasks and events gone for
// good is let go, and what is still there (one only in the Bin too) keeps its place. Run at the end of the start, so a
// brand-new book has every table it reads; a missing one is an error, never skipped quietly.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { forgetGonePicks, makePicks } from '../src/main/picks.ts'

test('picks of things deleted for good go at start; the rest stay', () => {
  const db = new DatabaseSync(':memory:')
  for (const table of ['captures', 'nuggets', 'tasks', 'events']) db.exec(`create table ${table} (id text primary key)`)
  makePicks(db)
  db.exec("insert into captures (id) values ('kept-note'); insert into tasks (id) values ('kept-task')")
  const at = new Date().toISOString()
  for (const key of ['capture:kept-note', 'capture:gone-note', 'goal:gone-goal', 'task:kept-task', 'task:gone-task', 'event:gone-event', 'action:settings'])
    db.prepare('insert into picks (key, typed, at) values (?, ?, ?)').run(key, '', at)
  forgetGonePicks(db)
  const left = (db.prepare('select key from picks order by key').all() as { key: string }[]).map((one) => one.key)
  assert.deepEqual(left, ['action:settings', 'capture:kept-note', 'task:kept-task'])

  // A table not there is said, not skipped: the start runs this once every table is laid down.
  db.exec('drop table events')
  assert.throws(() => forgetGonePicks(db), /no such table: events/)
  db.close()
})
