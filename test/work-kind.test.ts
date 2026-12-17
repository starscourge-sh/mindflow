// Run with: node --test test/work-kind.test.ts
// An academic who cites books and listens to podcasts finds them with ⌘K: each is named by its own kind beside its
// name, never "Article" for all (the review, 17 Dec: a book's preview in ⌘K said "Article").
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
const { worksToFind } = await import('../src/main/find-files.ts')

test('⌘K names a found work by the kind its page says, a book by its ISBN, and anything else a source', () => {
  const db = new DatabaseSync(':memory:')
  db.exec(`create table source_pages (field text not null, key text not null, name text not null, what text not null default '', authors text not null default '',
    born text not null default '', doi text not null default '', isbn text not null default '', updated_at text not null, primary key (field, key))`)
  const add = db.prepare('insert into source_pages (field, key, name, what, authors, doi, isbn, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?)')
  add.run('medium', 'meditations', 'Meditations', '', 'Marcus Aurelius', '', '9780140449334', '2026-12-17')
  add.run('medium', 'hardcore history', 'Hardcore History', 'Podcast', 'Dan Carlin', '', '', '2026-12-17')
  add.run('medium', 'attention', 'Attention Is All You Need', '', 'Vaswani', '10.48550/arXiv.1706.03762', '', '2026-12-17')
  const kinds = Object.fromEntries(worksToFind(db).map((one) => [one.label, one.kind]))
  assert.deepEqual(kinds, { Meditations: 'Book', 'Hardcore History': 'Podcast', 'Attention Is All You Need': 'Source' })
})
