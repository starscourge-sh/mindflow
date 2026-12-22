// Run with: node --test test/goal-work.test.ts
// A habit kept for a goal left nothing on the goal: ticking a repeating task moves it to its next day, and only a task
// closed for good was counted, while a practice's session names its practice and not its task (22 Dec, found while
// answering the owner's "do you think we should really dial in the synergy between goals, tasks/practices/habits?").
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { goalWork } from '../src/main/goal-work.ts'

const day = (n: number, hour = 9): string => `2026-12-${String(n).padStart(2, '0')}T${String(hour).padStart(2, '0')}:00:00.000Z`

test('everyday user: a daily habit, a practice and a plain task that are part of a goal each count on it, once, and nothing else does', () => {
  const db = new DatabaseSync(':memory:')
  db.exec(`create table tasks (id text primary key, title text, status text not null default 'open', completed_at text, goal_id text);
    create table task_done (task_id text not null, done_at text not null, session_id text);
    create table glosses (id text primary key, item_id text, body text, created_at text);
    create table practices (id text primary key, task_id text);
    create table sessions (id text primary key, task_id text, practice_id text, started_at text, ended_at text, recap text, paused_ms integer, abandoned_at text, over_ms integer, over_state text);
    insert into tasks values ('sql', 'practise sql', 'open', null, 'contract'), ('cv', 'send the cv', 'done', '${day(20)}', 'contract'), ('milk', 'buy milk', 'done', '${day(20)}', null), ('gone', 'let go', 'dropped', null, 'contract');
    insert into task_done values ('sql', '${day(18)}', null), ('sql', '${day(19)}', null), ('cv', '${day(20)}', null), ('milk', '${day(20)}', null), ('gone', '${day(17)}', null);
    insert into glosses values ('thought', 'cv', 'sent to three', '${day(20, 10)}');
    insert into practices values ('practice', 'sql');
    insert into sessions (id, task_id, practice_id, started_at, ended_at, abandoned_at) values
      ('practised', '', 'practice', '${day(21)}', '${day(21, 10)}', null), ('focused', 'cv', null, '${day(20, 7)}', '${day(20, 8)}', null),
      ('abandoned', '', 'practice', '${day(21, 11)}', '${day(21, 12)}', '${day(21, 12)}'), ('running', 'cv', null, '${day(22)}', null, null)`)
  const work = (goal: string): string[] => (db.prepare(`select * from (${goalWork('?1')}) order by at desc`).all(goal) as { kind: string; title: string; at: string; ms: number | null }[])
    .map((one) => [one.kind, one.title, one.at.slice(8, 10), ...(one.ms ? [`${one.ms / 60_000} min`] : [])].join(' · '))
  assert.deepEqual(work('contract'), [
    'session · practise sql · 21 · 60 min', 'thought · send the cv · 20', 'done · send the cv · 20', 'session · send the cv · 20 · 60 min', 'done · practise sql · 19', 'done · practise sql · 18'
  ])
  assert.deepEqual(work('another'), [])
  // Read beside each goal of a list, as the Goals page and the digest read it.
  assert.deepEqual({ ...(db.prepare(`select g.id, (select max(at) from (${goalWork('g.id')})) as last from (select 'contract' as id) g`).get() as object) }, { id: 'contract', last: day(21, 10) })
})
