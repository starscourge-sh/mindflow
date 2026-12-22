// Run with: node --test test/find-filters.test.ts
// What search finds, on a small book: a reader who rates what they read types `rating:5` in ⌘K, and an assistant let in
// from Settings searches the same book. Both ask src/main/book-find.ts.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { fileURLToPath } from 'node:url'

// The app's own files name each other without their ending, as its bundler reads them.
registerHooks({
  resolve: (name, context, next) => {
    const file = name.startsWith('.') && context.parentURL ? new URL(`${name}.ts`, context.parentURL).href : ''
    return next(file.startsWith('file:') && existsSync(fileURLToPath(file)) ? file : name, context)
  }
})
const { bookFinder } = await import('../src/main/book-find.ts')
const { bookFunctions } = await import('../src/main/book-words.ts')
const { makeFindTables } = await import('../src/main/find-files.ts')

const db = new DatabaseSync(':memory:')
const KEPT = 'id text primary key, number integer, title text, named integer, body text, kind text, status text, source text, attribution text, medium text, fields text, aliases text, captured_at text, created_at text, updated_at text, remembered_at text, archived_at text, binned_at text, superseded_by text, private integer not null default 0'
db.exec(`create table captures (${KEPT}); create table nuggets (${KEPT}, tier text, goal_at text, closed_how text, why text);
  create table tasks (id text, number integer, status text, title text, notes text, created_at text);
  create table events (id text, title text, place text, people text, notes text, created_at text, binned_at text, series_id text);
  create table day_pages (day text, body text); create table journal (day text, answer text); create table put_away (id text, folder text);
  create table source_pages (name text, field text, what text, authors text, born text, doi text, isbn text, updated_at text)`)
makeFindTables(db)
bookFunctions(db, () => '')
const note = (id: string, words: string, fields: Record<string, unknown>, at: number, isPrivate = 0): unknown =>
  db.prepare("insert into captures (id, body, kind, status, source, fields, captured_at, private) values (?, ?, 'note', 'filed', '', ?, ?, ?)")
    .run(id, JSON.stringify({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: words }] }] }), JSON.stringify(fields), new Date(Date.UTC(2026, 0, 1) + at * 3_600_000).toISOString(), isPrivate)
// The best book was read first, before two hundred others, every one of which says "5" somewhere.
note('best', 'The Dispossessed, and why the wall matters', { author: 'Ursula Le Guin', rating: 5, reread: true }, 0)
for (let at = 1; at <= 200; at++) note(`other${at}`, `Book ${at}, read on page 5 of the list`, { author: 'Someone Else', rating: 3 }, at)
note('secret', 'What the wall means to me', { rating: 1 }, 300, 1)
db.prepare("insert into captures (id, body, kind, status, source, fields, captured_at, private) values ('sfumato', 'Sfumato', 'word', 'filed', '', '{}', '2025-06-01', 0)").run()
db.prepare("insert into tasks (id, number, status, title, notes, created_at) values ('post', 1, 'open', 'Post the letter', '', '2025-06-01')").run()
const finder = bookFinder(db, { wordsOf: () => '', known: () => new Map() } as unknown as Parameters<typeof bookFinder>[1])
const ids = (typed: string, ...more: unknown[]): string[] => finder.find(1, typed, ...(more as [])).map((one: { id: string }) => one.id)

test('a reader finds the book they rated 5, however long ago they read it', () => {
  assert.deepEqual(ids('rating:5'), ['best'])
  assert.deepEqual(ids('author:le guin'), ['best'])
  assert.deepEqual(ids('wall author:le guin rating:5'), ['best'], 'words first, then two filters')
  assert.deepEqual(ids('reread:yes'), ['best'], 'a yes or no, whose word stands nowhere in the note')
  assert.deepEqual(ids('rating:4'), [], 'none rated 4: nothing, never near ones')
})

test('a kind is asked for by the name it has on the screen, and by the older one', () => {
  for (const typed of ['kind:task', 'kind:todo']) assert.deepEqual(ids(typed), ['post'], typed)
  for (const typed of ['kind:term', 'kind:word']) assert.deepEqual(ids(typed), ['sfumato'], typed)
})

test('an assistant searching the book gets notes that say the word, never one that is private', () => {
  assert.deepEqual(ids('wall').sort(), ['best', 'secret'])
  assert.deepEqual(ids('wall', ['capture', 'goal'], true), ['best'])
  assert.deepEqual(ids('paragraph', ['capture', 'goal'], true), [], 'a word of how a note is stored, in none of them')
})

test('a long line kept from a book ends in “…” where its row cuts it, never in half a word with a closing mark (22 Dec)', () => {
  const said = 'And this is to be a collection without order, taken from many papers which I have copied here, hoping to arrange them later each in its place, according to the subjects of which they may treat. But I believe that before I am at the end of this I shall have to repeat the same things several times; for which, O reader, blame me not.'
  note('long', said, {}, 400)
  const { name } = db.prepare("select label('', body) as name from captures where id = 'long'").get() as { name: string }
  assert.ok(said.length > 300 && name.length <= 300 && name.endsWith('…') && said.startsWith(name.slice(0, -1)), name)
})
