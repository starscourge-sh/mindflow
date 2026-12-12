// Run with: node --test test/reading-store.test.ts
// The Books page's data (src/main/reading-store.ts, reading-words.ts), on a plain database: what a person does with
// their PDFs and EPUBs there, in the order they would do it.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readingStore } from '../src/main/reading-store.ts'
import { spineColour, type LibraryRow } from '../src/main/reading-words.ts'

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

  // Clearing a genre takes it off; the AI-suggested genre is its own place and nothing writes it yet.
  store.setGenre(dune, null)
  assert.equal(entry(dune).genre, null)
  assert.equal(entry(dune).suggestedGenre, null)
  assert.deepEqual(shelf().genres.map((one) => one.name), ['Novel'])

  // A spine's colour is kept; "" says the cover was looked at and there is none (a plain spine), not "not looked at yet".
  assert.equal(entry(emma).spineChecked, false)
  store.setSpine(emma, '#8B1A1A')
  store.setSpine(walden, '')
  assert.deepEqual([entry(emma).spine, entry(emma).spineChecked], ['#8b1a1a', true])
  assert.deepEqual([entry(walden).spine, entry(walden).spineChecked], [null, true])
  assert.equal(store.setSpine(emma, 'red'), false)
})

test('a spine takes the cover\'s main colour, not its paper or its frame', () => {
  const picture = (paint: (x: number, y: number) => number[]): number[] => {
    const out: number[] = []
    for (let y = 0; y < 36; y++) for (let x = 0; x < 24; x++) out.push(...paint(x, y))
    return out
  }
  const hex = (colour: string | null): [number, number, number] => [1, 3, 5].map((at) => parseInt(colour!.slice(at, at + 2), 16)) as [number, number, number]
  // Cream paper with a red band across a third of it: the red.
  const [r, g, b] = hex(spineColour(picture((_, y) => (y >= 12 && y < 24 ? [170, 30, 30, 255] : [245, 238, 220, 255]))))
  assert.ok(r > 140 && g < 60 && b < 60, `red band expected, got ${r},${g},${b}`)
  // Plain cream with nothing else: cream (the colour it is), not nothing.
  const cream = hex(spineColour(picture(() => [240, 232, 210, 255])))
  assert.ok(cream[0] > 220 && cream[2] > 180)
  // A black frame round a blue cover is the cover's blue.
  const blue = hex(spineColour(picture((x, y) => (x < 3 || y < 3 || x > 20 || y > 32 ? [10, 10, 10, 255] : [30, 60, 150, 255]))))
  assert.ok(blue[2] > 120 && blue[0] < 60)
  // No pixels, or all see-through: no colour.
  assert.equal(spineColour([]), null)
  assert.equal(spineColour(picture(() => [200, 20, 20, 0])), null)
})

test('everyday reader pins a book to the top of the shelf, takes it off, and Undo puts it back as it was', () => {
  const store = readingStore(shelfDb())
  const library = [row('emma'), row('walden'), row('dune')]
  const [emma, walden] = library.map((one) => one.src)
  const pinned = () => store.shelf(library).entries.filter((one) => one.pinned).map((one) => one.src)

  // Nothing is pinned until they say so; a pin does not touch what they said about the book.
  assert.deepEqual(pinned(), [])
  store.setStatus(emma, 'want')
  const was = store.setPinned(emma, true)
  assert.equal(was, false)
  assert.deepEqual(pinned(), [emma])
  assert.equal(store.shelf(library).entries.find((one) => one.src === emma)!.status, 'want')

  // Pinned twice is pinned once. Undo is setPinned(src, was): what it answered is all it needs.
  assert.equal(store.setPinned(emma, true), true)
  const before = store.setPinned(walden, true)
  assert.deepEqual(pinned().sort(), [emma, walden].sort())
  store.setPinned(walden, before as boolean)
  assert.deepEqual(pinned(), [emma])

  // Taking the status away does not take the pin with it (a book kept for its pin alone stays kept), and a file that is not a book cannot be pinned.
  store.setStatus(emma, null)
  assert.deepEqual(pinned(), [emma])
  assert.equal(store.setPinned('haligtree://assets/photo.png', true), null)
  store.setPinned(emma, false)
  assert.deepEqual(pinned(), [])
})
