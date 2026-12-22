// Run with: node --test test/version-rule.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { LETTERS_UNDER, versionRule, VERSIONS } from '../src/main/version-rule.ts'

/** A book with the rule's trigger on it, and one note that kept a version a moment ago (so only "a lot went at once" can keep another). */
function book(rule: string, body: string): { save: (next: string) => number; bytes: number } {
  const db = new DatabaseSync(':memory:')
  db.exec('create table captures (id text primary key, body text); create table versions (id integer primary key autoincrement, item_id text not null, body text, saved_at text not null)')
  db.exec(`create trigger captures_versions before update of body on captures ${rule}`)
  db.prepare('insert into captures (id, body) values (?, ?)').run('n', body)
  db.prepare("insert into versions (item_id, body, saved_at) values ('n', 'earlier', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))").run()
  const count = (): number => (db.prepare("select count(*) as n from versions where item_id = 'n'").get() as { n: number }).n
  return {
    save: (next) => {
      const before = count()
      db.prepare("update captures set body = ? where id = 'n'").run(next)
      return count() - before
    },
    bytes: Buffer.byteLength(body)
  }
}
const rule = versionRule('old.id')
/** The rule as it stood for a day (12 Nov): bytes for every note. */
const bytesOnly = rule.replace(/case when .* then (.*) else (.*) end\)/, '$2)')
const BOOK = '📚'
const mixed = (emoji: number, letters: number): string => BOOK.repeat(emoji) + 'a'.repeat(letters)

test('the rule is made of both ways of counting, and the bytes-only one is cut out of it for these tests', () => {
  assert.match(rule, /case when length\(cast\(old\.body as blob\)\) < 200000 then coalesce\(length\(new\.body\), 0\) < length\(old\.body\) \* 0\.6/)
  assert.doesNotMatch(bytesOnly, /case when/)
  assert.match(bytesOnly, /or coalesce\(length\(cast\(new\.body as blob\)\), 0\) < length\(cast\(old\.body as blob\)\) \* 0\.6/)
})

test('under the line, a note of mixed scripts: 45% of its letters cut is under 60% in letters, and a version is kept', () => {
  // 250 emoji and 250 plain letters: 500 letters, 1,250 bytes. 225 plain letters go: 55% of the letters stay, 82% of the bytes.
  const note = book(rule, mixed(250, 250))
  assert.ok(note.bytes < LETTERS_UNDER)
  assert.equal(note.save(mixed(250, 25)), 1)
  // Counted in bytes, that cut kept none: the version the note would have lost.
  assert.equal(book(bytesOnly, mixed(250, 250)).save(mixed(250, 25)), 0)
})

test('under the line, a few letters typed or taken keep no second version inside ten minutes', () => {
  const note = book(rule, mixed(250, 250))
  assert.equal(note.save(mixed(250, 260)), 0)
  assert.equal(note.save(mixed(250, 240)), 0)
})

test('past the line, a note of mixed scripts: a cut of 45% of its letters is far past a paragraph, and a version is kept', () => {
  // 60,000 emoji and 60,000 plain letters: 120,000 letters, 300,000 bytes.
  const note = book(rule, mixed(60_000, 60_000))
  assert.ok(note.bytes > LETTERS_UNDER)
  assert.equal(note.save(mixed(60_000, 6_000)), 1)
  // And a paste over the lot.
  assert.equal(book(rule, mixed(60_000, 60_000)).save('gone'), 1)
})

test('past the line, a few letters typed or taken keep no second version inside ten minutes', () => {
  const note = book(rule, mixed(60_000, 60_000))
  assert.equal(note.save(mixed(60_000, 60_100)), 0)
  assert.equal(note.save(mixed(60_000, 59_900)), 0)
})

test('past the line it is bytes that are counted: letters swapped for wider ones count as smaller than they are', () => {
  // 500 plain letters out, 125 emoji in: 375 letters fewer (a paragraph and more), the same bytes. Letters would keep a version.
  assert.equal(book(rule, mixed(60_000, 60_000)).save(mixed(60_125, 59_500)), 0)
  // Under the line the same swap, in letters, keeps one.
  assert.equal(book(rule, mixed(2_000, 2_000)).save(mixed(2_125, 1_500)), 1)
})

test('with no version in the last ten minutes, any change keeps one, on either side of the line', () => {
  for (const body of [mixed(250, 250), mixed(60_000, 60_000)]) {
    const db = new DatabaseSync(':memory:')
    db.exec('create table captures (id text primary key, body text); create table versions (id integer primary key autoincrement, item_id text not null, body text, saved_at text not null)')
    db.exec(`create trigger captures_versions before update of body on captures ${rule}`)
    db.prepare('insert into captures (id, body) values (?, ?)').run('n', body)
    db.prepare("update captures set body = ? where id = 'n'").run(`${body}!`)
    assert.equal((db.prepare('select body from versions').get() as { body: string }).body, body)
  }
})

test('a page written on every day for two years keeps its first draft, all of the last day’s versions, and fewer the older they are, never more than the most a note holds (22 Dec: the fiftieth pushed the first draft out)', () => {
  const db = new DatabaseSync(':memory:')
  db.exec('create table captures (id text primary key, body text); create table versions (id integer primary key autoincrement, item_id text not null, body text, saved_at text not null); create index versions_by_item on versions(item_id, saved_at); create table clock (at text)')
  // The same rule, told the time by the test instead of the Mac.
  db.exec(`create trigger captures_versions before update of body on captures ${rule.replaceAll("'now'", '(select at from clock)')}`)
  db.exec("insert into captures (id, body) values ('n', 'the first draft'), ('other', 'left alone'); insert into clock values ('')")
  const start = Date.parse('2025-01-01T09:00:00Z')
  const DAY = 86_400_000
  // Five sittings a day, eleven minutes and more apart.
  for (let day = 0; day < 730; day++) for (let sitting = 0; sitting < 5; sitting++) {
    db.prepare('update clock set at = ?').run(new Date(start + day * DAY + sitting * 40 * 60_000).toISOString())
    db.prepare("update captures set body = ? where id = 'n'").run(`day ${day}, sitting ${sitting}`)
  }
  const kept = db.prepare("select body, saved_at as at from versions where item_id = 'n' order by id").all() as { body: string; at: string }[]
  assert.equal(kept.length, VERSIONS)
  assert.equal(kept[0].body, 'the first draft')
  const end = start + 729 * DAY + 160 * 60_000
  const aged = (from: number, to: number): number => kept.filter((one) => { const age = (end - Date.parse(one.at)) / DAY; return age >= from && age < to }).length
  assert.equal(aged(0, 1), 5, 'every one of the last day’s')
  // The same stretch of time holds fewer the further back it lies, and no long stretch of the page's life is left bare.
  assert.ok(aged(1, 31) > aged(31, 61) && aged(31, 61) >= aged(331, 361), JSON.stringify([aged(1, 31), aged(31, 61), aged(331, 361)]))
  assert.ok(aged(365, 730) >= 5, `the first year is still there: ${aged(365, 730)}`)
})
