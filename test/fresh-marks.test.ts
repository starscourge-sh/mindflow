// Run with: node --test test/fresh-marks.test.ts
// Someone who has read and marked books for months holds “Start fresh”. Their highlights and the passages kept from them
// were deleted for good; the owner, 22 Dec: "archive them". They wait in the Archive and come back whole.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { markAwayAgain, markedBooks, marksBack, marksWaiting, passagesWaiting, putMarksAway } from '../src/main/fresh-marks.ts'

const FRESH = '2026-12-22T10:00:00.000Z', LATER = '2026-12-23T08:00:00.000Z'
const BOOK = 'haligtree://assets/seneca.pdf', ARTICLE = 'https://example.org/walking'

test('a reader who starts fresh: every highlight is put away whole, and comes back with its passage or with its book', () => {
  const db = new DatabaseSync(':memory:')
  // The table as pdf-highlights.ts lays it down.
  db.exec(`create table pdf_highlights (id text primary key, src text not null, page integer not null, quote text not null, start integer not null, end integer not null, gem_id text, created_at text not null,
      prefix text not null default '', suffix text not null default '', color text, note text, cfi text, surfacing_weight real not null default 1);
    create table captures (id text primary key, status text, archived_at text);
    create table fresh_away (kind text not null, id text not null, was text not null, at text not null, back_at text, primary key (kind, id))`)
  db.prepare("insert into captures values ('passage', 'filed', ?), ('gone', 'filed', ?)").run(FRESH, FRESH)
  const mark = db.prepare('insert into pdf_highlights (id, src, page, quote, start, end, gem_id, created_at, prefix, suffix, color, note, surfacing_weight) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
  mark.run('kept', BOOK, 12, 'We suffer more in imagination than in reality', 40, 85, 'passage', '2026-11-02T09:00:00Z', 'said, ', '. Then', 'yellow', 'Say this to Sam', 2.5)
  mark.run('plain', BOOK, 3, 'Hold every hour in your grasp', 0, 29, null, '2026-11-01T09:00:00Z', '', '', 'blue', null, 1)
  mark.run('web', ARTICLE, 0, 'Walk as the camel does', 5, 27, null, '2026-11-03T09:00:00Z', 'must ', ', which', null, null, 1)
  mark.run('lost', BOOK, 9, 'Its passage is deleted for good later', 1, 2, 'gone', '2026-11-04T09:00:00Z', '', '', null, null, 1)
  const all = (): unknown[] => db.prepare('select * from pdf_highlights order by id').all().map((one) => ({ ...one }))
  const before = all() as { id: string }[]

  assert.equal(putMarksAway(db, FRESH), 4)
  assert.deepEqual(all(), [])
  db.prepare("delete from captures where id = 'gone'").run()
  // The Archive lists them book by book, and neither book's file may go.
  assert.deepEqual(marksWaiting(db).map((one) => ({ ...one })), [{ src: BOOK, n: 2, kept: 1, at: FRESH }, { src: ARTICLE, n: 1, kept: 0, at: FRESH }])
  assert.deepEqual(markedBooks(db).sort(), [BOOK, ARTICLE])
  assert.deepEqual(passagesWaiting(db, BOOK), ['passage'])

  // The passage brought back brings its own highlight, note, colour and all; Undo puts it away again.
  assert.deepEqual(marksBack(db, { passage: 'passage' }, LATER), ['kept'])
  assert.deepEqual(all(), before.filter((one) => one.id === 'kept'))
  markAwayAgain(db, 'kept')
  assert.deepEqual(all(), [])
  // The book brought back brings all of its own, and only its own; asked twice, nothing doubles.
  assert.deepEqual(marksBack(db, { src: BOOK }, LATER).sort(), ['kept', 'plain'])
  assert.deepEqual(marksBack(db, { src: BOOK }, LATER), [])
  assert.deepEqual(all(), before.filter((one) => ['kept', 'plain'].includes(one.id)))
  // A second fresh start puts them away again.
  assert.equal(putMarksAway(db, LATER), 2)
  assert.deepEqual(marksWaiting(db).map((one) => one.n), [2, 1])
})
