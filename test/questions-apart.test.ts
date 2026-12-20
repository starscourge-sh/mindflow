// Run with: node --test test/questions-apart.test.ts
// Questions are their own section, as Tasks are (the owner, 20 Dec). A reader's book from before: a question kept in a
// Writing folder, one made from an Inbox note and left there, one in the Bin, and a plain note in the same folder. Opened
// after the update, the first two are held in Questions ('asked') in no folder, the binned one stays in the Bin and
// comes back from it asked, the note is untouched, and a copy of the book was made first. The update runs once.
// Then a note in a folder is made a question and back again: it lands in its folder, as it was.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { askIt, questionsApart, unaskIt } from '../src/main/questions-apart.ts'

function book(): DatabaseSync {
  const db = new DatabaseSync(':memory:')
  db.exec(`create table captures (id text primary key, kind text not null, status text not null, title text not null default '', named integer not null default 0,
      folder_id text, group_id text, group_order real, kind_was text, question_was text, binned_was text, edited_at text);
    create table settings (key text primary key, value text not null);
    create table note_groups (id text primary key, list text not null, name text not null);
    insert into note_groups (id, list, name) values ('f-why', 'folders', 'Why things are'), ('g-w', 'writing', 'Sky');
    insert into captures (id, kind, status, title, folder_id, group_id, group_order) values
      ('q-filed', 'question', 'filed', 'Why is the sky blue?', 'f-why', 'g-w', 2),
      ('q-open', 'question', 'open', 'Why do cats push cups off tables?', null, null, null),
      ('n-plain', 'note', 'filed', 'Rayleigh scattering', 'f-why', null, null);
    insert into captures (id, kind, status, title, folder_id, binned_was) values ('q-binned', 'question', 'discarded', 'Is Pluto a planet?', 'f-why', 'filed');`)
  return db
}

const row = (db: DatabaseSync, id: string) => db.prepare('select status, folder_id as folder, group_id as "group", binned_was as binnedWas, question_was as was from captures where id = ?').get(id) as
  { status: string; folder: string | null; group: string | null; binnedWas: string | null; was: string | null }

test('a book from before: its questions in Writing and the Inbox are held in Questions, once, after a copy', () => {
  const dir = mkdtempSync(join(tmpdir(), 'questions-apart-'))
  try {
    const db = book()
    const told = questionsApart(db, { backupDir: dir })
    assert.ok(!('why' in told), `moved: ${JSON.stringify(told)}`)
    assert.equal(told.moved, 2)
    assert.ok(told.backup && existsSync(told.backup), 'the book before is copied first')

    for (const id of ['q-filed', 'q-open']) {
      const one = row(db, id)
      assert.deepEqual([one.status, one.folder, one.group], ['asked', null, null], `${id} is held in Questions, in no folder or group`)
    }
    // Where it was is kept on it, so made a note again it goes back there.
    assert.deepEqual(JSON.parse(row(db, 'q-filed').was!), { status: 'filed', folder: 'f-why', group: 'g-w', order: 2 })

    const binned = row(db, 'q-binned')
    assert.deepEqual([binned.status, binned.binnedWas, binned.folder], ['discarded', 'asked', null], 'the binned one stays in the Bin, and comes back from it asked')
    assert.deepEqual([row(db, 'n-plain').status, row(db, 'n-plain').folder], ['filed', 'f-why'], 'a note is untouched')

    // Once: a second start does nothing, and makes no second copy.
    assert.deepEqual(questionsApart(db, { backupDir: dir }), { moved: 0, why: 'already moved' })
    assert.equal(readdirSync(dir).length, 1)
    db.close()
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('a note in a folder made a question goes to Questions, and made a note again lands in its folder', () => {
  const db = book()
  assert.equal(askIt(db, 'n-plain', '2026-12-20T10:00:00.000Z'), true)
  assert.deepEqual([row(db, 'n-plain').status, row(db, 'n-plain').folder], ['asked', null])
  assert.equal(askIt(db, 'n-plain', '2026-12-20T10:00:00.000Z'), false, 'a question already')

  // Its folder gone meanwhile would leave it at Writing's top; here it is still there.
  assert.equal(unaskIt(db, 'n-plain'), true)
  const back = db.prepare('select kind, status, folder_id as folder, kind_was as kindWas, question_was as was from captures where id = ?').get('n-plain')
  assert.deepEqual({ ...back }, { kind: 'note', status: 'filed', folder: 'f-why', kindWas: null, was: null })
  db.close()
})
