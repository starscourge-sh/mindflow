// Run with: node --test test/reading-store.test.ts
// The Books page's data (src/main/reading-store.ts, reading-words.ts), on a plain database: what a person does with
// their PDFs and EPUBs there, in the order they would do it.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readingStore } from '../src/main/reading-store.ts'
import { type LibraryRow } from '../src/main/reading-words.ts'

const file = (name: string): string => `haligtree://assets/${name.padEnd(64, '0')}.${name.startsWith('e') ? 'epub' : 'pdf'}`
const row = (name: string, more: Partial<LibraryRow> = {}): LibraryRow => ({ src: file(name), name: `${name}.pdf`, title: name, author: '', pages: null, page: null, ribbon: null, readAt: null, addedAt: '2026-12-01T09:00:00.000Z', highlights: 0, gems: 0, bytes: null, finishBy: null, held: 0, ...more })

/** The reader's own place table as registerPdfHighlights makes it, with the books it has read. */
const shelfDb = (places: [LibraryRow['src'], number, number, string][] = []): DatabaseSync => {
  const db = new DatabaseSync(':memory:')
  db.exec('create table pdf_reading (src text primary key, page integer not null, pages integer not null, read_at text not null)')
  for (const [src, page, pages, at] of places) db.prepare('insert into pdf_reading values (?, ?, ?, ?)').run(src, page, pages, at)
  return db
}
const placeOf = (db: DatabaseSync, src: string): number | undefined => (db.prepare('select page from pdf_reading where src = ?').get(src) as { page: number } | undefined)?.page

test('everyday reader: a new file is NEW, reading comes from where they are, "Finished" can be undone', () => {
  const db = shelfDb([[file('dracula'), 142, 418, '2026-12-08T20:00:00.000Z']])
  const store = readingStore(db)
  const library = [row('dracula', { page: 142, pages: 418, readAt: '2026-12-08T20:00:00.000Z' }), row('emma'), row('walden')]
  const by = (name: string) => store.shelf(library).entries.find((one) => one.title === name)!

  // Nothing said, nothing opened: new. A place in it: reading, 34% through.
  assert.equal(by('emma').status, null)
  assert.equal(by('dracula').status, 'reading')
  assert.equal(Math.round(by('dracula').progress! * 100), 34)
  assert.equal(by('dracula').format, 'pdf')

  // They mark Emma "want to read", and Dracula finished (they read it on paper).
  store.setStatus(file('emma'), 'want', { now: '2026-12-09T09:00:00.000Z' })
  const was = store.setStatus(file('dracula'), 'finished', { now: '2026-12-10T10:00:00.000Z' })
  assert.deepEqual(was, { status: null, page: 142 })
  assert.equal(by('emma').status, 'want')
  assert.equal(by('dracula').status, 'finished')
  assert.equal(by('dracula').progress, 1)
  assert.equal(by('dracula').finishedAt, '2026-12-10T10:00:00.000Z')
  assert.equal(placeOf(db, file('dracula')), 418)

  // Undo: the word is taken away and the place goes back to 142, so it is reading again.
  store.setStatus(file('dracula'), was!.status, { page: was!.page })
  assert.equal(placeOf(db, file('dracula')), 142)
  assert.equal(by('dracula').status, 'reading')
  assert.equal(by('dracula').finishedAt, null)

  // Opening the book they wanted to read, later, is reading it: no second step.
  db.prepare('insert into pdf_reading values (?, 3, 300, ?)').run(file('emma'), '2026-12-11T08:00:00.000Z')
  library[1] = row('emma', { page: 3, pages: 300, readAt: '2026-12-11T08:00:00.000Z' })
  assert.equal(by('emma').status, 'reading')

  // Something that is not a PDF or EPUB, or a status that is not one, changes nothing.
  assert.equal(store.setStatus('haligtree://assets/x.png', 'want'), null)
  assert.equal(store.setStatus(file('walden'), 'loved' as never), null)
  assert.equal(by('walden').status, null)
})

test('first-timer clicks the wrong thing in collections: nothing doubles, nothing is lost', () => {
  const store = readingStore(shelfDb())
  const library = [row('emma'), row('walden'), row('dune')]
  const shelf = () => store.shelf(library)
  const [emma, walden, dune] = library.map((one) => one.src)

  // A name typed twice, in other capitals, is the one collection. Nothing typed is no collection.
  const gothic = store.createCollection('Gothic nights', [emma, walden])!
  assert.equal(store.createCollection('  gothic   NIGHTS '), gothic)
  assert.equal(store.createCollection('   '), null)
  assert.equal(shelf().collections.length, 1)
  assert.equal(shelf().collections[0].count, 2)

  // Adding a book that is already in it adds nothing; a file that is not a book is ignored.
  assert.equal(store.addToCollection(gothic, [walden, dune, 'haligtree://assets/photo.png']), 1)
  assert.equal(shelf().collections[0].count, 3)

  // A book can stand in many collections and is still listed on the shelf (never hidden by being in one).
  const ideas = store.createCollection('Ideas', [walden])!
  assert.deepEqual(shelf().entries.find((one) => one.src === walden)!.collections, [gothic, ideas])
  assert.equal(shelf().entries.length, 3)

  // Renaming to another collection's name is refused; to its own name in other capitals is fine.
  assert.equal(store.renameCollection(ideas, 'GOTHIC nights'), false)
  assert.equal(store.renameCollection(gothic, 'gothic nights'), true)

  // Taking a book out touches that collection only. Deleting a collection keeps every book, and says what was in it for Undo.
  assert.equal(store.removeFromCollection(gothic, walden), 1)
  assert.deepEqual(shelf().entries.find((one) => one.src === walden)!.collections, [ideas])
  const order = shelf().collections.map((one) => one.id)
  const gone = store.deleteCollection(gothic)!
  assert.equal(gone.id, gothic)
  assert.deepEqual([gone.name, gone.srcs], ['gothic nights', [emma, dune]])
  assert.equal(shelf().entries.length, 3)
  assert.equal(store.deleteCollection(gothic), null)
  // Undo is the same collection: its id (a filter on it still holds), its place before Ideas, its books in their order.
  assert.equal(store.restoreCollection(gone), true)
  assert.deepEqual(shelf().collections.map((one) => one.id), order)
  assert.deepEqual(shelf().entries.filter((one) => one.collections.includes(gothic)).map((one) => one.src).sort(), [emma, dune].sort())
  const back = gothic
  assert.equal(shelf().collections.find((one) => one.id === back)!.count, 2)

  // A book gone from Files no longer counts in its collection.
  library.pop()
  assert.equal(shelf().collections.find((one) => one.id === back)!.count, 1)
})

test('power user types genres, years and titles: one spelling, one chip, a decade each', () => {
  const store = readingStore(shelfDb())
  const library = [row('emma'), row('walden'), row('dune')]
  const [emma, walden, dune] = library.map((one) => one.src)
  const shelf = () => store.shelf(library)
  const entry = (src: string) => shelf().entries.find((one) => one.src === src)!

  store.setGenre(emma, 'Novel')
  // The same genre typed in other capitals, with stray spaces, takes the spelling already kept.
  assert.equal(store.setGenre(walden, '  novel '), 'Novel')
  store.setGenre(dune, 'Science fiction')
  assert.deepEqual(shelf().genres, [{ name: 'Novel', count: 2 }, { name: 'Science fiction', count: 1 }])

  // A year typed as text; a word that is not a year is no year; BC years are allowed, 0 is not.
  store.setDetails(emma, { year: '1815', originalTitle: ' Emma ' })
  assert.equal(entry(emma).year, 1815)
  assert.equal(entry(emma).decade, 1810)
  assert.equal(entry(emma).originalTitle, 'Emma')
  store.setDetails(emma, { year: 'soon' })
  assert.equal(entry(emma).year, null)
  assert.equal(entry(emma).originalTitle, 'Emma')
  store.setDetails(walden, { year: -44 })
  assert.equal(entry(walden).decade, -50)
  store.setDetails(walden, { year: 0 })
  assert.equal(entry(walden).year, null)

  // Clearing a genre takes it off.
  store.setGenre(dune, null)
  assert.equal(entry(dune).genre, null)
  assert.deepEqual(shelf().genres.map((one) => one.name), ['Novel'])
})

test('everyday reader with Hal AI guessing genres: a guess is never theirs until taken, each book asked once, a collection offered once', () => {
  const store = readingStore(shelfDb())
  const library = [row('carmilla'), row('dracula'), row('udolpho'), row('otranto'), row('emma')]
  const src = (name: string): string => file(name)
  const on = () => store.shelf(library, true)
  const entry = (name: string) => on().entries.find((one) => one.title === name)!
  store.setGenre(src('emma'), 'Novel')

  // Asked about: only the books with no genre of their own, and never again once asked, whatever came of it.
  assert.deepEqual(store.unasked(library).map((one) => one.title).sort(), ['carmilla', 'dracula', 'otranto', 'udolpho'])
  for (const name of ['carmilla', 'dracula', 'udolpho']) store.suggest(src(name), 'Gothic novel')
  store.suggest(src('otranto'), null)
  assert.deepEqual(store.unasked(library), [])

  // A guess is kept apart: never their genre, never counted among their genres, and gone with the switch off.
  assert.equal(entry('dracula').genre, null)
  assert.equal(entry('dracula').suggestedGenre, 'Gothic novel')
  assert.deepEqual(on().genres.map((one) => one.name), ['Novel'])
  assert.equal(store.shelf(library).entries.find((one) => one.title === 'dracula')!.suggestedGenre, null)
  assert.deepEqual(store.shelf(library).offers, [])

  // Three books share a guess and no collection holds them: one offer, its words ready ("gothic novels").
  assert.deepEqual(on().offers.map((one) => [one.key, one.plural, one.srcs.length]), [['gothic novel', 'gothic novels', 3]])

  // Taken, the guess is their genre (an existing spelling when it matches one) and the guess is gone.
  assert.equal(store.takeSuggestion(src('dracula')), 'Gothic novel')
  assert.equal(entry('dracula').genre, 'Gothic novel')
  assert.equal(entry('dracula').suggestedGenre, null)
  assert.equal(store.takeSuggestion(src('dracula')), null)
  // Two guesses left: no offer now. Undo of the take puts the guess back, and the offer with it.
  assert.deepEqual(on().offers, [])
  store.setGenre(src('dracula'), null)
  store.suggest(src('dracula'), 'Gothic novel')
  assert.equal(entry('dracula').suggestedGenre, 'Gothic novel')
  assert.equal(on().offers.length, 1)

  // A collection holding all three ends the offer; so does putting it aside, for good.
  const id = store.createCollection('Gothic novels', [src('carmilla'), src('dracula'), src('udolpho')])!
  assert.deepEqual(on().offers, [])
  store.deleteCollection(id)
  store.offerDone('Gothic novel')
  assert.deepEqual(on().offers, [])
  store.offerAgain('gothic novel')
  assert.equal(on().offers.length, 1)

  // A guess put aside is gone, and the book is still never asked about again.
  store.suggest(src('carmilla'), null)
  assert.equal(entry('carmilla').suggestedGenre, null)
  assert.deepEqual(store.unasked(library), [])
})

