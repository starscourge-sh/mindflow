// Run with: node --test test/notes-added.test.ts
// An everyday user's day: notes they wrote, one they binned, a thought that became a task, a to-do, a meeting they
// recorded, and a folder of old notes brought in that same day. “Notes you added” says only what they added themselves.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { bookCharts } from '../src/main/book-charts.ts'
import { countSpan, whenDone } from '../src/main/counts.ts'
import { GEM_NOTE } from '../src/main/kept-things.ts'
import { addWords, makeWordDays } from '../src/main/word-count.ts'

test('notes you added are the ones made here: no import, no task, nothing in the Bin', () => {
  const db = new DatabaseSync(':memory:')
  db.exec(`create table captures (id text primary key, kind text not null default 'note', status text not null default 'open', source text not null default '', body text, fields text,
      captured_at text not null default '2026-12-22T10:00:00.000Z', remembered_at text, imported_at text, archived_at text, origin_id text, superseded_by text,
      attribution text, medium text, page_url text, private integer not null default 0, passage text);
    create table tasks (id text primary key, status text not null default 'open', origin_capture_id text);
    create table task_done (task_id text, done_at text);
    create table review_log (item_id text, reviewed_at text, grade integer);
    create table sessions (id text, task_id text, kind text, started_at text, ended_at text, abandoned_at text, paused_ms integer, over_state text, over_ms integer);
    insert into captures (id) values ('thought');
    insert into captures (id, status) values ('kept', 'filed'), ('done with', 'resolved'), ('binned', 'discarded'), ('became a task', 'resolved');
    insert into tasks (id, origin_capture_id) values ('the task', 'became a task'), ('one made from a line', 'kept');
    insert into captures (id, kind) values ('a quote', 'quote'), ('a to-do', 'todo');
    insert into captures (id, source, imported_at) values ('a meeting', 'Meeting', '2026-12-22T10:00:00.000Z'), ('old note 1', 'vault/one.md', '2026-12-22T10:00:00.000Z'), ('old note 2', 'vault/two.md', '2026-12-22T10:00:00.000Z');
    insert into captures (id, archived_at) values ('put away', '2026-12-22T12:00:00.000Z')`)
  const day = countSpan(db, '2026-12-22T00:00:00.000Z', '2026-12-22T23:59:59.999Z')
  assert.equal(day.captures, 5)
  assert.equal(day.pages, 1)
  // “About you” tells its patterns from the same notes and the same ticks: a task done every day counts each time, one dropped since never.
  db.exec(`insert into tasks (id, status) values ('every day', 'open'), ('dropped', 'dropped');
    insert into task_done (task_id, done_at) values ('every day', '2026-12-21T10:00:00.000Z'), ('every day', '2026-12-22T10:00:00.000Z'), ('the task', '2026-12-22T11:00:00.000Z'), ('dropped', '2026-12-22T11:00:00.000Z')`)
  const week = whenDone(db, '2026-12-21', '2026-12-28')
  const counted = countSpan(db, '2026-12-20T22:00:00.000Z', '2026-12-27T21:59:59.999Z')
  assert.deepEqual([week.notes.length, week.tasks.length], [counted.captures, counted.tasksDone])
  assert.deepEqual([week.notes.length, week.tasks.length], [5, 3])
})

// The year looked back on: its charts read the same book as its figures, so an hour of the week or a part of the ring
// left out would show as a sum that is short.
test('the week by the hour and where notes went add up to the counts beside them', () => {
  const db = new DatabaseSync(':memory:')
  db.function('label', { varargs: true }, (title, body) => String(title || body || ''))
  db.exec(`create table captures (id text primary key, title text, kind text not null default 'note', status text not null default 'open', source text not null default '', body text, fields text, folder_id text, closed_at text,
      captured_at text not null, remembered_at text, imported_at text, archived_at text, origin_id text, superseded_by text, attribution text, medium text, page_url text, window_title text, private integer not null default 0, passage text);
    create table tasks (id text primary key, status text not null default 'open', origin_capture_id text);
    create table task_done (task_id text, done_at text);
    create table review_log (item_id text, reviewed_at text, grade integer);
    create table sessions (id text, task_id text not null default '', kind text, started_at text, ended_at text, abandoned_at text, paused_ms integer, over_state text, over_ms integer);
    create table note_open_days (id text, day text, at text, primary key (id, day));
    create table pdf_highlights (id text, src text, page integer, gem_id text);
    create table pdf_titles (src text, title text);
    create table source_pages (field text, name text, what text)`)
  const put = db.prepare('insert into captures (id, title, kind, status, captured_at, remembered_at, attribution, medium, private) values (?, ?, ?, ?, ?, ?, ?, ?, ?)')
  const at = (day: number, hour: number): string => new Date(2026, 10, day, hour, 30).toISOString()
  put.run('a thought', 'A thought', 'note', 'open', at(2, 22), null, null, null, 0)
  put.run('kept', 'A page', 'note', 'filed', at(3, 9), at(4, 9), null, null, 0)
  put.run('hamlet 1', '', 'quote', 'filed', at(3, 9), at(3, 9), 'William Shakespeare', 'Hamlet, Act 5, Scene 2', 0)
  put.run('hamlet 2', '', 'quote', 'filed', at(5, 9), at(5, 9), 'William Shakespeare', 'Hamlet, Act 1, Scene 5', 1)
  put.run('nobody said', '', 'quote', 'filed', at(6, 14), at(6, 14), 'Unattributed', null, 0)
  put.run('petrichor', 'Petrichor', 'word', 'filed', at(6, 15), at(6, 15), null, null, 0)
  put.run('binned', 'Gone', 'note', 'discarded', at(7, 14), null, null, null, 0)
  db.prepare("insert into sessions (id, kind, started_at, ended_at, paused_ms) values ('one', 'focus', ?, ?, 0)").run(new Date(2026, 10, 4, 9, 50).toISOString(), new Date(2026, 10, 4, 11, 30).toISOString())
  db.prepare('insert into note_open_days (id, day, at) values (?, ?, ?)').run('a thought', '2026-11-05', at(5, 22))
  // A note opened on the day it was made is not an older one.
  db.prepare('insert into note_open_days (id, day, at) values (?, ?, ?)').run('kept', '2026-11-03', at(3, 10))

  // The journal: a Tuesday evening, last Sunday's page filled in and then today's, twice within the hour; the week's page
  // the morning after. A note written then is no journaling.
  makeWordDays(db)
  const wrote = (day: number, hour: number, minute: number, id: string, kind: string): void => addWords(db, { at: new Date(2026, 10, day, hour, minute), id, kind, typed: 'A quiet day' })
  wrote(10, 21, 5, '2026-11-08', 'day')
  wrote(10, 21, 40, '2026-11-10', 'day')
  wrote(11, 7, 15, 'week:2026-11-09', 'period')
  wrote(12, 21, 0, 'a thought', 'capture')

  const total = (list: number[]): number => Math.round(list.reduce((sum, n) => sum + n, 0))
  const month = countSpan(db, new Date(2026, 10, 1).toISOString(), new Date(2026, 10, 30, 23, 59).toISOString())
  const charts = bookCharts(db, (body) => body)
  const { added, focus, opened, journal } = charts.week({ from: '2026-11-01', to: '2026-11-30' }, { from: '2026-10-01', to: '2026-10-31' })
  assert.deepEqual([total(added.now), total(focus.now), total(opened.now)], [month.captures, 100, 1])
  // 9:50 to 11:30 on a Wednesday: ten minutes of nine o'clock, all of ten, half of eleven.
  assert.deepEqual([9, 10, 11].map((hour) => Math.round(focus.now[2 * 24 + hour])), [10, 60, 30])
  // Tuesday's hour once, by when it was written and not the page's Sunday; Wednesday's once.
  assert.deepEqual(journal.now.flatMap((n, i) => (n ? [[Math.floor(i / 24), i % 24, n]] : [])), [[1, 21, 1], [2, 7, 1]])
  assert.equal(journal.since, '2026-11-10')
  // Nothing in October, so there is no "than in October" to say.
  assert.equal(added.before, null)

  const { gems, notes } = charts.kept(1)
  // Every note is somewhere: the one in the Bin too, which the notes you added leave out.
  assert.equal(notes.reduce((sum, one) => sum + one.n[2], 0), month.captures + 1)
  assert.deepEqual(gems.map((one) => [one.name, one.n[2]]), [['Books', 2], ['No source kept', 2], ['Your own words', 1]])
  // The ring over Gems says the number the page does: a saved word marked to remember is a gem there too.
  assert.equal(gems.reduce((sum, one) => sum + one.n[2], 0), (db.prepare(`select count(*) as n from captures where ${GEM_NOTE}`).get() as { n: number }).n)
  // Two lines of one play are one book; the private one is counted and never named or shown.
  assert.deepEqual(gems[0].kids?.map((one) => [one.name, one.n[2], one.by]), [['Hamlet', 1, 'William Shakespeare'], ['Private notes', 1, undefined]])
})
