// Run with: node --test test/daily-gem.test.ts
// Mornings with the daily gem: a week for someone who keeps gems and asks questions, and the first mornings of someone
// with only one kind, one gem, none, or nothing but private ones.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { dailyGem, dailyState, dailyWaits, makeDailyGems, stillGem, type DailyGem } from '../src/main/daily-gem.ts'
import { lookOf } from '../src/main/gem-look.ts'
import { keepShown, makeShownDays } from '../src/main/shown-days.ts'

const doc = (...lines: string[]): string => JSON.stringify({ type: 'doc', content: lines.map((text) => ({ type: 'paragraph', content: [{ type: 'text', text }] })) })
function book(): DatabaseSync {
  const db = new DatabaseSync(':memory:')
  db.exec(`create table captures (id text primary key, kind text, title text default '', body text, fields text, attribution text, medium text, passage text, answer text, folder_id text,
      remembered_at text, captured_at text, status text default 'open', private integer default 0, archived_at text, superseded_by text);
    create table nuggets (id text primary key, tier text, capture_id text, line_of text, prompt text, body text, private integer default 0, created_at text);
    create table note_groups (id text primary key, name text);
    create table feed_days (day text primary key, keys text not null);
    create table note_open_days (id text not null, day text not null, primary key (id, day))`)
  makeShownDays(db)
  makeDailyGems(db)
  return db
}
/** Kept at noon, so the day is the same in every time zone the tests are run in. */
const keep = (db: DatabaseSync, id: string, day: string, kind = 'note', more: Record<string, string | number> = {}): void => {
  const row: Record<string, string | number> = { id, kind, body: doc(`The words of ${id}`), captured_at: `${day}T12:00:00`, ...(kind === 'question' ? { answer: `The answer to ${id}` } : { remembered_at: `${day}T12:00:00` }), ...more }
  db.prepare(`insert into captures (${Object.keys(row).join(', ')}) values (${Object.keys(row).map(() => '?').join(', ')})`).run(...Object.values(row))
}
const DAYS = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21']
/** Each morning in turn, the gem put in front of them as the app does it. */
const mornings = (db: DatabaseSync, days = DAYS): (DailyGem | null)[] => days.map((day) => {
  const gem = dailyGem(db, day)
  if (gem) keepShown(db, day, [gem.id])
  return gem
})

test('a week: one a day, never the same twice, every other one a question, the longest unseen first, none looking like another', () => {
  const db = book()
  for (let n = 0; n < 30; n++) keep(db, `gem ${n}`, '2026-10-01', ['note', 'quote', 'passage'][n % 3])
  for (let n = 0; n < 30; n++) keep(db, `question ${n}`, '2026-10-02', 'question')
  // Seen yesterday, or opened: they are not what has been away longest.
  for (let n = 0; n < 10; n++) (keepShown(db, '2026-12-13', [`gem ${n}`]), db.prepare('insert into note_open_days values (?, ?)').run(`question ${n}`, '2026-12-13'))
  const week = mornings(db).map((one) => one!)
  assert.equal(new Set(week.map((one) => one.id)).size, 8)
  assert.deepEqual(week.map((one) => one.kind === 'question'), [false, true, false, true, false, true, false, true])
  for (const one of week) assert.ok(Number(one.id.split(' ')[1]) >= 10, `${one.id} was seen yesterday`)
  assert.equal(new Set(week.slice(0, 7).map((one) => lookOf(one.kind, one.id))).size, 7)
  // Asked for again the same day, after a restart: the same one, still waiting until it is closed.
  assert.equal(dailyGem(db, DAYS[7])!.id, week[7].id)
  assert.equal(dailyState(db, DAYS[7])!.waits, true)
  dailyWaits(db, false, DAYS[7])
  assert.equal(dailyState(db, DAYS[7])!.waits, false)
  // Never a question's answer given away: it is its own part, for the stamp to cover.
  assert.deepEqual([week[1].words, week[1].text], [`The words of ${week[1].id}`, `The answer to ${week[1].id}`])
})

test('someone with only questions, or only gems, gets those', () => {
  const asks = book()
  for (let n = 0; n < 9; n++) keep(asks, `q${n}`, '2026-10-01', 'question')
  // One not answered yet has nothing under its moon: it is Questions' own to bring back.
  keep(asks, 'open', '2026-09-01', 'question', { answer: '' })
  assert.deepEqual(mornings(asks).map((one) => one?.kind), Array(8).fill('question'))
  const gems = book()
  for (let n = 0; n < 9; n++) keep(gems, `g${n}`, '2026-10-01')
  assert.deepEqual(mornings(gems).map((one) => one?.kind), Array(8).fill('own'))
})

test('one gem comes the morning after it was made, then not for a week', () => {
  const db = book()
  keep(db, 'first', '2026-12-13')
  assert.equal(dailyGem(db, '2026-12-13'), null)
  const came = mornings(db)
  assert.deepEqual(came.map((one) => one?.id ?? null), ['first', null, null, null, null, null, null, 'first'])
  assert.deepEqual([came[0]!.nth, came[0]!.seen, came[7]!.seen], [1, 0, 1])
})

test('no gems, or only private, put away and deleted ones: nothing comes', () => {
  const db = book()
  assert.equal(dailyGem(db, DAYS[0]), null)
  keep(db, 'private', '2026-10-01', 'note', { private: 1 })
  keep(db, 'away', '2026-10-01', 'note', { archived_at: '2026-11-01' })
  keep(db, 'binned', '2026-10-01', 'note', { status: 'discarded' })
  assert.equal(dailyGem(db, DAYS[0]), null)
  assert.equal(dailyState(db, DAYS[0]), null)
  // Made private the same day it came: gone from the screen and the menu bar.
  keep(db, 'open', '2026-10-01')
  assert.equal(dailyGem(db, DAYS[0])!.id, 'open')
  db.exec("update captures set private = 1 where id = 'open'")
  assert.equal(stillGem(db, 'open'), false)
  assert.equal(dailyGem(db, DAYS[0]), null)
})
