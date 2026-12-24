// Run with: node --test test/import-undo.test.ts
// “Undo import” on a plain database (src/main/import-undo.ts): a vault brought in, one of its notes worked on, then the import undone.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { importUndoTables, keepImport, lastImport, redoImport, sourceBack, undoImport } from '../src/main/import-undo.ts'

const book = (): DatabaseSync => {
  const db = new DatabaseSync(':memory:')
  db.exec(`
    create table tasks (id text primary key, title text, status text not null default 'open', completed_at text, due_at text, step_of text, folder_id text, origin_capture_id text, binned_was text);
    create table captures (id text primary key, status text not null default 'filed', folder_id text, source text, edited_at text, binned_was text, pinned_at text, archived_at text);
    create table nuggets (id text primary key, tier text, folder_id text, source text, updated_at text, binned_at text, archived_at text, pinned_at text, binned_was text);
    create table glosses (id text, item_id text); create table review_log (item_id text);
    create table calendars (id text primary key, folder_id text);
    create table note_groups (id text primary key, list text not null, name text not null, parent_id text);
    create table note_order (list text not null, id text not null, position real not null, primary key (list, id));
    insert into note_groups values ('top', 'folders', 'Obsidian', null), ('daily', 'folders', 'Daily', 'top'), ('ideas', 'folders', 'Ideas', 'top');
    insert into captures (id, folder_id, source, edited_at) values ('mine', null, null, 'x'), ('a', 'daily', 'Daily/a.md', '1'), ('b', 'ideas', 'Ideas/b.md', '1'), ('todo', 'daily', 'Daily/t.md', '1');
    insert into tasks (id, title, origin_capture_id) values ('t', 'Buy bread', 'todo');
    insert into nuggets (id, tier, folder_id, source, updated_at) values ('card', 'deck', 'daily', 'anki:1', '1')`)
  importUndoTables(db)
  return db
}
const status = (db: DatabaseSync, id: string): string => (db.prepare('select status from captures where id = ?').get(id) as { status: string }).status
const folders = (db: DatabaseSync): string[] => (db.prepare('select id from note_groups order by id').all() as { id: string }[]).map((one) => one.id)

test('someone who picked the wrong vault: all of it goes but the note they have since written in, and all of it comes back', () => {
  const db = book()
  keepImport(db, { from: 'Garden' }, ['a', 'b', 'todo', 'card'], ['top', 'daily', 'ideas'])
  db.exec("update captures set edited_at = '2' where id = 'b'")
  assert.deepEqual(undoImport(db), { gone: 3, stayed: 1 })
  assert.deepEqual(['mine', 'a', 'b', 'todo'].map((id) => status(db, id)), ['filed', 'discarded', 'filed', 'discarded'])
  assert.equal((db.prepare("select status from tasks where id = 't'").get() as { status: string }).status, 'dropped')
  // The folder of the note that stayed stays, and the one that holds it; the emptied one goes.
  assert.deepEqual(folders(db), ['ideas', 'top'])
  // The same file brought in again is new, not “already here” in the Bin.
  assert.equal(db.prepare("select 1 from captures where source = 'Daily/a.md'").get(), undefined)
  assert.equal(undoImport(db), null, 'a second press does nothing')
  assert.equal(lastImport(db)?.undone, true)

  assert.equal(redoImport(db), true)
  assert.deepEqual(['a', 'todo'].map((id) => status(db, id)), ['filed', 'filed'])
  assert.deepEqual(folders(db), ['daily', 'ideas', 'top'])
  assert.deepEqual({ ...db.prepare("select folder_id, source from captures where id = 'a'").get() }, { folder_id: 'daily', source: 'Daily/a.md' })
  assert.equal((db.prepare("select binned_at from nuggets where id = 'card'").get() as { binned_at: string | null }).binned_at, null)
})

test('one note taken out of the Bin by hand after the undo is known by its file again', () => {
  const db = book()
  keepImport(db, {}, ['a'], [])
  undoImport(db)
  sourceBack(db, 'a')
  assert.equal((db.prepare("select source from captures where id = 'a'").get() as { source: string }).source, 'Daily/a.md')
})
