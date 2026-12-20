// Run with: node --test test/group-places.test.ts
// Gems and Questions are both views over notes (kept things, 19 Dec). Someone groups the questions they are chasing
// on the Questions page: the group holds the question notes themselves (never looked for among goals, where they are
// not). A question is held in Questions, never in Writing's tree (the owner, 20 Dec), so it is in no Writing group.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { placeOf } from '../src/main/group-places.ts'

test('grouped on Questions, a question sits in the group, and in none of Writing', () => {
  const place = placeOf('question')
  const writing = placeOf('writing')
  assert.equal(place.table, 'captures')
  assert.equal(place.list, 'question')

  const db = new DatabaseSync(':memory:')
  db.exec('create table captures (id text primary key, kind text, status text, group_id text, group_order real, gem_group_id text, gem_group_order real)')
  db.exec("insert into captures (id, kind, status) values ('q1', 'question', 'asked'), ('q2', 'question', 'asked')")
  // Placed by the same sql groups.ts writes (`groups:arrange`), read back as a group's members are.
  for (const [at, id] of ['q2', 'q1'].entries()) db.prepare(`update ${place.table} set ${place.group} = ?, ${place.order} = ? where id = ?`).run('Q', at, id)
  const members = (group: string, where: typeof place) => db.prepare(`select id from ${where.table} where ${where.group} = ? and ${where.alive} order by ${where.order}`).all(group).map((one) => one.id)
  assert.deepEqual(members('Q', place), ['q2', 'q1'])
  assert.deepEqual(db.prepare(`select id from captures where ${writing.group} is not null`).all(), [])
  db.close()
})

test('a Questions group is a view group, as a Gems group is; goals keep theirs', () => {
  assert.deepEqual([placeOf('question').group, placeOf('question').order], [placeOf('nugget').group, placeOf('nugget').order])
  assert.equal(placeOf('goal').table, 'nuggets')
})
