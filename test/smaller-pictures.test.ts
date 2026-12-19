// Run with: node --test test/smaller-pictures.test.ts
// An everyday user with a big book presses “Make pictures smaller”. Each PNG is turned to a WebP and every mention of
// its name in the book is pointed at the WebP. The WebP's look (size, colours) is measured the moment it is stored, so
// by the time the names are swapped the book already holds a look under the WebP's name; and two PNGs of the same
// picture turn into one WebP. Swapping the PNG's own look row onto that name stopped the whole run with
// “UNIQUE constraint failed: picture_looks.name” (the owner, 19 Dec). Then they press “Put them back”: each note gets
// its own PNG back, even the one that held both, so neither PNG comes back with nothing pointing at it.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
const { giveBackRows, repointRows } = await import('../src/main/repoint-names.ts')

const name = (letter: string, ending: string): string => letter.repeat(64) + ending
const A = name('a', '.png')
const B = name('b', '.png') // the same picture as A, saved again with other bytes
const W = name('c', '.webp') // what both turn into
const note = (...files: string[]): string => JSON.stringify({ type: 'doc', content: files.map((file) => ({ type: 'image', attrs: { src: `haligtree://assets/${file}` } })) })

test('pictures made smaller keep their notes and their look, with a look already measured and two PNGs of one picture; Undo puts them back', () => {
  const db = new DatabaseSync(':memory:')
  db.exec('create table captures (id text primary key, body text)')
  // As pictures.ts makes it: one row about each file, by its name.
  db.exec('create table picture_looks (name text primary key, width integer not null, height integer not null, hash text not null, top real not null default 0, bottom real not null default 0)')
  db.prepare('insert into captures (id, body) values (?, ?)').run('first', note(A))
  db.prepare('insert into captures (id, body) values (?, ?)').run('second', note(B))
  db.prepare('insert into captures (id, body) values (?, ?)').run('third', note(B, A))
  const look = db.prepare('insert into picture_looks (name, width, height, hash) values (?, ?, ?, ?)')
  look.run(A, 1200, 800, 'png-a')
  look.run(B, 1200, 800, 'png-b')
  look.run(W, 1200, 800, 'webp') // measured as the WebP was stored (lookAhead), before the names are swapped

  // As smaller-pictures.ts runs them: each in one write.
  const once = <T>(write: () => T): T => {
    db.exec('begin')
    try {
      const done = write()
      db.exec('commit')
      return done
    } catch (error) {
      db.exec('rollback')
      throw error
    }
  }
  const bodies = (): string[] => (db.prepare('select body from captures order by id').all() as { body: string }[]).map((row) => row.body)
  const looks = (): { name: string; width: number }[] => (db.prepare('select name, width from picture_looks order by name').all() as { name: string; width: number }[]).map((row) => ({ ...row }))

  const turned = { [A]: W, [B]: W }
  const { places } = once(() => repointRows(db, turned))
  assert.deepEqual(bodies(), [note(W), note(W), note(W, W)], 'every note shows the WebP')
  assert.deepEqual(looks(), [{ name: W, width: 1200 }], 'one look, for the file that is kept')

  // “Put them back”, with both PNGs copied back from the backup: each place its own PNG, the rest to one that came back.
  once(() => (giveBackRows(db, places, turned, new Set([A, B])), repointRows(db, { [W]: A })))
  assert.deepEqual(bodies(), [note(A), note(B), note(B, A)], 'each note has its own PNG again')
  assert.deepEqual(looks(), [{ name: A, width: 1200 }], 'the look follows the PNG')
})
