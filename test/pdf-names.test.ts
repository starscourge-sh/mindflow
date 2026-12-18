// Run with: node --test test/pdf-names.test.ts
// A reader downloads a PDF whose inner title is junk ("draft7 FINAL v2 (z-lib.org)"), renames the file "The Probe Book.pdf"
// and keeps it in a note, then drops the same file into another note as "slash-book.pdf". Each copy is found and called by
// the name it was kept under; the shelf calls the book by the first; the junk title shows nowhere. A file whose name says
// nothing ("document.pdf") is called by the title inside it. One file under two names was called by whichever name the
// reader read last, everywhere (the reader walk, 19 Dec: "Slash-Book" in ⌘K, "Box-Book" on Home).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
const { bookNamer, makeFindTables, pdfCopiesToFind, pdfsToFind } = await import('../src/main/find-files.ts')

const BOOK = 'haligtree://assets/' + 'a'.repeat(64) + '.pdf'
const OTHER = 'haligtree://assets/' + 'b'.repeat(64) + '.pdf'
const note = (src: string, name: string): string => JSON.stringify({ type: 'doc', content: [{ type: 'attachment', attrs: { src, name } }] })

test('one PDF kept under two names is found and called by each; a nameless file by the title inside it', () => {
  const db = new DatabaseSync(':memory:')
  db.exec("create table captures (id text, status text not null default 'open', body text, captured_at text not null)")
  db.exec('create table nuggets (id text, binned_at text, tier text not null, body text, created_at text not null)')
  makeFindTables(db)
  db.prepare('insert into captures (id, body, captured_at) values (?, ?, ?)').run('later', note(BOOK, 'slash-book.pdf'), '2026-12-19T10:00:00Z')
  db.prepare('insert into captures (id, body, captured_at) values (?, ?, ?)').run('first', note(BOOK, 'The Probe Book.pdf'), '2026-12-19T09:00:00Z')
  db.prepare('insert into media_added (src, name, size, added_at) values (?, ?, ?, ?)').run(OTHER, 'document.pdf', 10, '2026-12-19T11:00:00Z')
  // As the reader keeps them: the title written inside each file.
  db.prepare('insert into pdf_titles (src, title) values (?, ?)').run(BOOK, 'draft7 FINAL v2')
  db.prepare('insert into pdf_titles (src, title) values (?, ?)').run(OTHER, 'On Quiet Sentences')

  const found = pdfCopiesToFind(db).map((one) => [one.id.slice(one.id.indexOf('|') + 1), one.label])
  assert.deepEqual(found.sort(), [['The Probe Book.pdf', 'The Probe Book'], ['document.pdf', 'On Quiet Sentences'], ['slash-book.pdf', 'Slash-Book']])
  const shelf = pdfsToFind(db).map((one) => one.label).sort()
  assert.deepEqual(shelf, ['On Quiet Sentences', 'The Probe Book'])
  const name = bookNamer(db)
  assert.equal(name(BOOK), 'The Probe Book')
  assert.equal(name(OTHER), 'On Quiet Sentences')
  assert.ok(!JSON.stringify([...pdfCopiesToFind(db), ...pdfsToFind(db)].map((one) => one.label)).includes('draft7'))
})
