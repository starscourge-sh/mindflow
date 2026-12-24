// Run with: node --test test/fresh-goals.test.ts
// The owner held “Start fresh” on their book before it put goals on ice, and still saw "Full electric package: 1,800 USD,
// 378 days left" under Goals' "Needs you now" (18 Dec). On the next start their book ends as the current Start fresh
// leaves one, once: the goals with a day made before the fresh moment on ice, the rest as they were.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { archiveProjectsLeft, iceGoalsLeft, putRowsAway, putRowsLeft, rowsAgain, rowsBack, rowsWaiting } from '../src/main/fresh-goals.ts'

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
  db.exec("create table tasks (id text primary key, status text, project_id text, step_of text, checkpoint_id text, due_at text, priority integer default 0, recurrence text, deadline_at text, plan_for text, completed_at text)")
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

// After starting fresh the owner asked whether the Journal, the Calendar's events and People should go too: "dude,
// everthing ... unless it comes from outside e.g apple calendar" (18 Dec). On the next start what was made before the
// fresh moment is put away whole, once; what was written after it, and a person still named in the Inbox, stay.
test('a book that started fresh before the Journal, events and people were put away: they go on the next start, once', () => {
  const db = book()
  db.exec(`create table day_pages (day text primary key, body text, updated_at text not null);
    create table journal (day text not null, question text not null, answer text not null, primary key (day, question));
    create table events (id text primary key, title text not null, created_at text not null);
    alter table nuggets add column attribution text; alter table nuggets add column medium text;
    create table captures (id text primary key, status text, archived_at text, attribution text, medium text);
    create table source_pages (field text not null, key text not null, name text not null, thoughts text not null default '', updated_at text not null, primary key (field, key));
    alter table nuggets add column deck text; create table tag_meta (tag text primary key, deck integer not null default 0)`)
  // Two decks made from tags: one whose cards are all archived leaves Review's shelf; one with a card in sight stays.
  db.prepare("insert into tag_meta values ('painters-leonardo', 1), ('physics', 1)").run()
  db.prepare("insert into nuggets (id, tier, deck, created_at, archived_at) values ('mona', 'card', 'painters-leonardo', '2026-11-01T00:00:00Z', '2026-12-18T00:38:36Z'), ('light', 'card', 'physics', '2026-12-18T16:00:00Z', null)").run()
  db.prepare("insert into day_pages values ('2026-12-01', 'Rain all day, read Dune', '2026-12-01T20:00:00Z'), ('2026-12-18', 'First day of the new book', '2026-12-18T09:00:00Z')").run()
  db.prepare("insert into journal values ('2026-12-17', 'grateful', 'The sea'), ('2026-12-18', 'grateful', 'A clean slate')").run()
  db.prepare("insert into events values ('dentist', 'Dentist', '2026-11-30T10:00:00Z'), ('lunch', 'Lunch with Sam', '2026-12-18T10:00:00Z')").run()
  db.prepare("insert into captures values ('inbox', 'inbox', null, 'Seneca', null), ('filed', 'inbox', '2026-12-18T00:38:36Z', 'Marcus Aurelius', null)").run()
  db.prepare("insert into source_pages (field, key, name, thoughts, updated_at) values ('attribution', 'seneca', 'Seneca', 'Letters', '2026-11-01T00:00:00Z'), ('attribution', 'marcus aurelius', 'Marcus Aurelius', 'Meditations', '2026-11-01T00:00:00Z')").run()
  const ids = (table: string, key: string): string[] => (db.prepare(`select ${key} as k from ${table} order by 1`).all() as { k: string }[]).map((one) => one.k)
  assert.equal(putRowsLeft(db, '2026-12-18T15:30:00Z'), 5)
  assert.deepEqual(db.prepare('select tag, deck from tag_meta order by tag').all().map((one) => ({ ...one })), [{ tag: 'painters-leonardo', deck: 0 }, { tag: 'physics', deck: 1 }])
  assert.deepEqual(ids('day_pages', 'day'), ['2026-12-18'])
  assert.deepEqual(ids('journal', 'day'), ['2026-12-18'])
  assert.deepEqual(ids('events', 'id'), ['lunch'])
  assert.deepEqual(ids('source_pages', 'key'), ['seneca'])
  // Nothing lost: each is in fresh_away whole, words and all.
  const kept = db.prepare("select was from fresh_away where kind = 'day_pages'").get() as { was: string }
  assert.equal(JSON.parse(kept.was).body, 'Rain all day, read Dune')
  // An old day written on again after this start stays: the pass runs once.
  db.prepare("insert into day_pages values ('2026-12-01', 'Came back to this day', '2026-12-01T21:00:00Z')").run()
  assert.equal(putRowsLeft(db, '2026-12-19T08:00:00Z'), 0)
  assert.deepEqual(ids('day_pages', 'day'), ['2026-12-01', '2026-12-18'])
})

test('a student who starts fresh: the exam day set on a tag is put away, so Home no longer counts down to it; the tag stays', () => {
  const db = book()
  db.exec('alter table nuggets add column deck text; create table tag_meta (tag text primary key, color text, deck integer not null default 0, exam_at text)')
  db.prepare("insert into tag_meta values ('astrophysics', 'blue', 0, '2027-01-12'), ('reading', null, 0, null)").run()
  assert.equal(putRowsAway(db, FRESH), 1)
  assert.deepEqual(db.prepare('select tag, color, exam_at from tag_meta order by tag').all().map((one) => ({ ...one })), [{ tag: 'astrophysics', color: 'blue', exam_at: null }, { tag: 'reading', color: null, exam_at: null }])
  assert.deepEqual(JSON.parse((db.prepare("select was from fresh_away where kind = 'tag_meta.exam_at'").get() as { was: string }).was), { tag: 'astrophysics', exam_at: '2027-01-12' })
})

// Settings said all that Start fresh puts away waits “until you bring it back”, and nothing in the app could bring back a
// Journal page, an event or a person's page (24 Dec, found while reading the walk's pictures).
test('three weeks after starting fresh, a person wants their old Journal and events back: each returns whole, a day written on since keeps its new page, and Undo puts them away again', () => {
  const db = book()
  db.exec(`create table day_pages (day text primary key, body text, updated_at text not null);
    create table journal (day text not null, question text not null, answer text not null, primary key (day, question));
    create table events (id text primary key, title text not null, created_at text not null);
    alter table nuggets add column deck text; create table tag_meta (tag text primary key, deck integer not null default 0, exam_at text)`)
  db.prepare("insert into day_pages values ('2026-11-30', 'Read Dune by the fire', '2026-11-30T20:00:00Z'), ('2026-12-01', 'Rain all day', '2026-12-01T20:00:00Z')").run()
  db.prepare("insert into journal values ('2026-12-01', 'grateful', 'The sea')").run()
  db.prepare("insert into events values ('dentist', 'Dentist', '2026-11-30T10:00:00Z')").run()
  db.prepare("insert into tag_meta values ('astrophysics', 0, '2027-01-12')").run()
  const all = (): string => JSON.stringify(['day_pages', 'journal', 'events', 'tag_meta'].map((table) => db.prepare(`select * from ${table} order by 1`).all()))
  const before = all()
  assert.equal(putRowsAway(db, FRESH), 5)
  assert.deepEqual(rowsWaiting(db), { n: 5, at: FRESH })
  // Undo of the way back leaves the book as Start fresh left it, and the way back works again after it.
  const fresh = all()
  const came = rowsBack(db, '2027-01-08T09:00:00Z')
  assert.equal(all(), before, 'every one is back whole')
  assert.equal(rowsWaiting(db).n, 0)
  rowsAgain(db, came)
  assert.equal(all(), fresh)
  // A page written on one of those days since: it stays, and the old one is not offered over it.
  db.prepare("insert into day_pages values ('2026-12-01', 'Came back to this day', '2027-01-08T21:00:00Z')").run()
  assert.equal(rowsWaiting(db).n, 4)
  assert.equal(rowsBack(db, '2027-01-09T09:00:00Z').length, 4)
  assert.deepEqual((db.prepare('select body from day_pages order by day').all() as { body: string }[]).map((one) => one.body), ['Read Dune by the fire', 'Came back to this day'])
})
