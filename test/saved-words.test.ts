// Run with: node --test test/saved-words.test.ts
// Every save of words says what it last saw (docs/adr/0007-every-save-says-what-it-last-saw.md). Two editors of one
// day's page (two windows, two panes) each read it; the first saves; the second, still holding the words from before,
// is refused and told what is there now, so the first one's words are never written over.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { saveWords, PLACES } from '../src/main/saved-words.ts'

const doc = (...lines: string[]): unknown => ({ type: 'doc', content: lines.map((text) => ({ type: 'paragraph', content: [{ type: 'text', text }] })) })
/** A day's page as the Day page's save writes it. */
const book = (): DatabaseSync => {
  const db = new DatabaseSync(':memory:')
  db.exec('create table day_pages (day text primary key, body text, reviewed integer not null default 0, updated_at text not null)')
  return db
}
const write = (db: DatabaseSync, day: string) => (text: string): void =>
  void db.prepare(`insert into day_pages (day, body, updated_at) values (?, ?, 'now') on conflict (day) do update set body = excluded.body`).run(day, text)
const stored = (db: DatabaseSync, day: string): unknown => JSON.parse((db.prepare('select body from day_pages where day = ?').get(day) as { body: string }).body)

test('two editors of one day: the second, still on the old words, is refused and handed the first one\'s words', () => {
  const db = book()
  const day = '2026-12-12'
  write(db, day)(JSON.stringify(doc('Morning')))
  // Both windows open the page: each sees "Morning".
  const seenByA = doc('Morning')
  const seenByB = doc('Morning')
  // A types and saves.
  const a = saveWords(db, PLACES.day, day, { body: doc('Morning', 'Typed in the first window'), base: seenByA }, write(db, day))
  assert.deepEqual(a, { saved: true })
  // B types on what it saw and saves: refused, told what is there now.
  const b = saveWords(db, PLACES.day, day, { body: doc('Morning', 'Typed in the second window'), base: seenByB }, write(db, day))
  assert.deepEqual(b, { conflict: true, body: doc('Morning', 'Typed in the first window') })
  assert.deepEqual(stored(db, day), doc('Morning', 'Typed in the first window'))
})

test('a page never written yet: the first save from "nothing there" lands; a second from "nothing there" is refused', () => {
  const db = book()
  const day = '2026-12-13'
  assert.deepEqual(saveWords(db, PLACES.day, day, { body: doc('First words'), base: null }, write(db, day)), { saved: true })
  assert.deepEqual(saveWords(db, PLACES.day, day, { body: doc('Other words'), base: null }, write(db, day)), { conflict: true, body: doc('First words') })
})

test('a save of words that does not say what it last saw is never written', () => {
  const db = book()
  const day = '2026-12-14'
  write(db, day)(JSON.stringify(doc('Kept')))
  assert.throws(() => saveWords(db, PLACES.day, day, { body: doc('Blind') }, write(db, day)), /what it last saw/)
  assert.deepEqual(stored(db, day), doc('Kept'))
})

test('the same words stored with other spacing are still what the editor saw: the save lands', () => {
  const db = book()
  const day = '2026-12-15'
  write(db, day)('{ "type": "doc", "content": [ { "type": "paragraph", "content": [ { "type": "text", "text": "One" } ] } ] }')
  const words = new TextEncoder()
  const answer = saveWords(db, PLACES.day, day, { words: words.encode(JSON.stringify(doc('One', 'Two'))), wordsBase: words.encode(JSON.stringify(doc('One'))) }, write(db, day))
  assert.deepEqual(answer, { saved: true })
  assert.deepEqual(stored(db, day), doc('One', 'Two'))
})
