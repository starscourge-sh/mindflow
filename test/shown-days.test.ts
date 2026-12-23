// Run with: node --test test/shown-days.test.ts
// An everyday user opens the Feed three days running and reads only the top of it. What the app says it showed them is
// what was on their screen, and yesterday's whole list, from before this was kept, still steers what comes next.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { keepShown, lastShown, makeShownDays, timesShown } from '../src/main/shown-days.ts'

test('a note counts as shown on the days it stood on the screen, never because a day picked it', () => {
  const db = new DatabaseSync(':memory:')
  makeShownDays(db)
  db.exec(`create table feed_days (day text primary key, keys text not null);
    insert into feed_days values ('2026-12-19', '["capture:old"]'), ('2026-12-20', '["capture:sea","capture:never seen"]'), ('2026-12-21', '["capture:sea"]'), ('2026-12-22', '["capture:today"]')`)
  const idsOf = (key: string): string[] => [key.slice(key.lastIndexOf(':') + 1)]
  // Before anything was kept: the days' lists say what rested, and no number is made of them.
  assert.equal(lastShown(db, '2026-12-20', idsOf).get('old'), '2026-12-19')
  assert.equal(timesShown(db).size, 0)
  keepShown(db, '2026-12-20', ['sea'])
  keepShown(db, '2026-12-21', ['sea'])
  keepShown(db, '2026-12-21', ['sea'])
  keepShown(db, '2026-12-22', ['today'])
  assert.deepEqual([...timesShown(db)], [['sea', 2], ['today', 1]])
  assert.deepEqual([...timesShown(db, '2026-12-21', '2026-12-21')], [['sea', 1]])
  const last = lastShown(db, '2026-12-22', idsOf)
  assert.deepEqual([last.get('old'), last.get('sea'), last.get('never seen'), last.get('today')], ['2026-12-19', '2026-12-21', undefined, undefined])
})
