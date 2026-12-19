// Run with: node --test test/group-places.test.ts
// A question is a note (kept things, 19 Dec). Someone groups the questions they are chasing on the Questions page:
// the group must hold the question notes themselves, never look for them among goals (the old fall-through), where
// they are not, so the group stayed empty and "New question" in it made a goal.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { placeOf } from '../src/main/group-places.ts'

test('a Questions group keeps its questions in the notes themselves, as a note is kept in a group', () => {
  const place = placeOf('question')
  assert.equal(place.table, 'captures')
  assert.equal(place.list, 'question')
  assert.deepEqual([place.group, place.order], [placeOf('writing').group, placeOf('writing').order])

  // Placed by the same sql groups.ts writes (`groups:arrange`), the question note is the group's, read back as members are.
  const db = new DatabaseSync(':memory:')
  db.exec("create table captures (id text primary key, kind text, status text, group_id text, group_order real, gem_group_id text, gem_group_order real)")
  db.exec("create table nuggets (id text primary key, tier text, binned_at text, group_id text, group_order real)")
  db.exec("insert into captures (id, kind, status) values ('q1', 'question', 'filed'), ('q2', 'question', 'filed')")
  for (const [at, id] of ['q1', 'q2'].entries()) db.prepare(`update ${place.table} set ${place.group} = ?, ${place.order} = ? where id = ?`).run('G', at, id)
  const members = db.prepare(`select id from ${place.table} where ${place.group} = ? and ${place.alive} order by ${place.order}`).all('G').map((one) => one.id)
  assert.deepEqual(members, ['q1', 'q2'])
  db.close()
})

test('goals keep their own place, and Writing read as its old name keeps its', () => {
  assert.equal(placeOf('goal').table, 'nuggets')
  assert.equal(placeOf('article'), placeOf('writing'))
})
