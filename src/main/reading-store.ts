import { randomUUID } from 'crypto'
import type { DatabaseSync } from 'node:sqlite'
import { STATUSES, decadeOf, matchGenre, statusOf, tidy, wordInForce, yearOf } from './reading-words.ts'
import type { LibraryRow, ReadingEntry, ReadingShelf, ReadingStatus } from './reading-words.ts'

/**
 * What the Books page keeps about each PDF and EPUB: the person's own word on it (want to read, reading, finished),
 * its genre, year and original title, which collections it stands in, and its spine's colour. Nothing here knows
 * about Electron, so every rule is run on a plain database in test/reading-store.test.ts.
 *
 * "Reading" is this feature's word; "book" in the rest of the app means a notebook (books.ts), so nothing here says it.
 * Where you are in a file stays in pdf_reading (pdf-highlights.ts): this file reads it and, for "Finished", moves it.
 */

/** One book of the sandbox's reading shelf as the renderer lays it down (sandbox.ts `reading`; src/renderer/src/lib/sandbox-reading.ts). */
export type SandboxLay = {
  src: string
  title: string
  author: string
  /** The file's own length and the page the person is on (null: not begun; the same as `pages`: finished). An EPUB's
   *  pages are counted by the reader as it lays the book out, so one never opened has none (null) and no page yet. */
  pages: number | null
  page: number | null
  /** Its word, for an EPUB that has no place yet: begun or finished. */
  said?: 'reading' | 'finished' | null
  /** Days since it was last read. */
  ago: number | null
  want: boolean
  genre: string
  year: number
  originalTitle: string | null
  /** The cover picture's bytes (a JPEG); null for a book with no cover. */
  cover: Uint8Array | null
  /** "#rrggbb" read from the cover's pixels; null with no cover. */
  spine: string | null
  /** Names of the collections it stands in. */
  collections: string[]
}

type Kept = { src: string; status: ReadingStatus | null; status_at: string | null; finished_at: string | null; genre: string | null; suggested_genre: string | null; year: number | null; original_title: string | null; spine: string | null; pinned_at: string | null }
const SRC = /\.(pdf|epub)$/i
const asSrcs = (given: string | string[]): string[] => [...new Set((Array.isArray(given) ? given : [given]).filter((one): one is string => typeof one === 'string' && SRC.test(one)))]

/** Opens the page's tables on a database (pdf_reading is the reader's, made before this by registerPdfHighlights) and answers for it. */
export function readingStore(db: DatabaseSync) {
  db.exec('create table if not exists reading_kept (src text primary key, status text, status_at text, finished_at text, genre text, suggested_genre text, year integer, original_title text, spine text)')
  // Pinning arrived after the table did: a book kept before it gains the column.
  if (!(db.prepare('pragma table_info(reading_kept)').all() as { name: string }[]).some((one) => one.name === 'pinned_at')) db.exec('alter table reading_kept add column pinned_at text')
  db.exec('create table if not exists reading_collections (id text primary key, name text not null, position real not null, created_at text not null)')
  db.exec('create table if not exists reading_collection_books (collection_id text not null, src text not null, position real not null, primary key (collection_id, src))')
  const hasPlace = (): boolean => !!db.prepare("select 1 from sqlite_master where type = 'table' and name = 'pdf_reading'").get()
  const place = (src: string): { page: number; pages: number } | undefined => (hasPlace() ? (db.prepare('select page, pages from pdf_reading where src = ?').get(src) as { page: number; pages: number } | undefined) : undefined)
  const keptOf = (src: string): Kept | undefined => db.prepare('select * from reading_kept where src = ?').get(src) as Kept | undefined
  /** One field of what is kept for a book, the row made when there is none. */
  const keep = (src: string, field: 'status' | 'status_at' | 'finished_at' | 'genre' | 'year' | 'original_title' | 'spine' | 'pinned_at', value: string | number | null): void => {
    db.prepare('insert or ignore into reading_kept (src) values (?)').run(src)
    db.prepare(`update reading_kept set ${field} = ? where src = ?`).run(value, src)
    // A row with nothing left in it is not kept.
    db.prepare('delete from reading_kept where src = ? and status is null and finished_at is null and genre is null and suggested_genre is null and year is null and original_title is null and spine is null and pinned_at is null').run(src)
  }
  const knownGenres = (): string[] => (db.prepare('select distinct genre from reading_kept where genre is not null').all() as { genre: string }[]).map((one) => one.genre)

  const store = {
    /** Every book in `library`, with what is kept about it, and the collections and genres the page lists. */
    shelf(library: LibraryRow[]): ReadingShelf {
      const kept = new Map((db.prepare('select * from reading_kept').all() as Kept[]).map((one) => [one.src, one]))
      const collections = (db.prepare('select id, name, position from reading_collections order by position, name').all() as { id: string; name: string; position: number }[])
      const members = new Map<string, string[]>()
      for (const one of db.prepare('select collection_id as id, src from reading_collection_books order by position').all() as { id: string; src: string }[]) members.set(one.src, [...(members.get(one.src) ?? []), one.id])
      const order = new Map(collections.map((one, at) => [one.id, at]))
      const counts = new Map<string, number>()
      const entries = library.map((row): ReadingEntry => {
        const mine = kept.get(row.src)
        const status = statusOf(mine?.status ?? null, mine?.status_at ?? null, row.page, row.pages, row.readAt)
        const ids = (members.get(row.src) ?? []).filter((id) => order.has(id)).sort((a, b) => order.get(a)! - order.get(b)!)
        for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1)
        return {
          ...row,
          format: /\.epub$/i.test(row.src) ? 'epub' : 'pdf',
          status,
          progress: status === 'finished' ? 1 : row.page && row.pages ? Math.min(1, row.page / row.pages) : status === 'want' || status === null ? (row.pages ? 0 : null) : null,
          finishedAt: status === 'finished' ? ((wordInForce(mine?.status ?? null, mine?.status_at ?? null, row.readAt) === 'finished' ? mine?.finished_at : null) ?? row.readAt) : null,
          genre: mine?.genre ?? null,
          suggestedGenre: mine?.suggested_genre ?? null,
          year: mine?.year ?? null,
          decade: decadeOf(mine?.year ?? null),
          originalTitle: mine?.original_title ?? null,
          pinned: !!mine?.pinned_at,
          spine: mine?.spine || null,
          spineChecked: mine?.spine != null,
          collections: ids
        }
      })
      const tally = new Map<string, number>()
      for (const one of entries) if (one.genre) tally.set(one.genre, (tally.get(one.genre) ?? 0) + 1)
      return {
        entries,
        // Every collection, empty ones too (a new one has no books yet); a count only of books still in the library.
        collections: collections.map((one) => ({ ...one, count: counts.get(one.id) ?? 0 })),
        genres: [...tally].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
      }
    },

    /**
     * Says what a book is to the person. "Finished" puts its place on its last page (as "Mark as finished" does) so it
     * leaves Continue; "Reading" on a finished book puts it back on `page` (page 1 when none is given); "Want to read" leaves
     * its place alone. Null takes the person's word away, so it is read from where they are again. Answers what it was
     * (the word given before, and its page), which is all Undo needs: setStatus(src, was.status, { page: was.page }).
     */
    setStatus(src: string, status: ReadingStatus | null, options: { page?: number | null; now?: string } = {}): { status: ReadingStatus | null; page: number | null } | null {
      if (!asSrcs(src).length || (status !== null && !STATUSES.includes(status))) return null
      const was = { status: keptOf(src)?.status ?? null, page: place(src)?.page ?? null }
      const there = place(src)
      if (there && hasPlace()) {
        const page = Number.isInteger(options.page) && (options.page as number) >= 1 ? Math.min(options.page as number, there.pages) : null
        if (status === 'finished') db.prepare('update pdf_reading set page = ? where src = ?').run(there.pages, src)
        else if (page) db.prepare('update pdf_reading set page = ? where src = ?').run(page, src)
        else if (status === 'reading' && there.page >= there.pages) db.prepare('update pdf_reading set page = 1 where src = ?').run(src)
      }
      const now = options.now ?? new Date().toISOString()
      keep(src, 'status', status)
      keep(src, 'status_at', status ? now : null)
      keep(src, 'finished_at', status === 'finished' ? now : null)
      return was
    },

    /** The book's genre as the person typed it (an existing genre's own spelling when it matches one); null or empty takes it away. */
    setGenre(src: string, genre: string | null): string | null | false {
      if (!asSrcs(src).length) return false
      const typed = tidy(genre, 40)
      const now = typed ? matchGenre(typed, knownGenres()) : null
      keep(src, 'genre', now)
      return now
    },

    /** Its year and original title, each as typed; a field left out stays as it is, null or empty takes it away. */
    setDetails(src: string, details: { year?: number | string | null; originalTitle?: string | null }): boolean {
      if (!asSrcs(src).length) return false
      if ('year' in details) keep(src, 'year', details.year === null ? null : yearOf(details.year))
      if ('originalTitle' in details) keep(src, 'original_title', tidy(details.originalTitle, 120))
      return true
    },

    /** Pins a book to the Shelf's top row, or takes it off. Answers whether it was pinned, which is all Undo needs: setPinned(src, was). Null for what is not a book. */
    setPinned(src: string, on: boolean): boolean | null {
      if (!asSrcs(src).length) return null
      const was = !!keptOf(src)?.pinned_at
      keep(src, 'pinned_at', on ? new Date().toISOString() : null)
      return was
    },

    /** The spine's colour from its cover, "#rrggbb"; the empty string says the cover was looked at and there is none. */
    setSpine(src: string, colour: string): boolean {
      if (!asSrcs(src).length || !(colour === '' || /^#[0-9a-f]{6}$/i.test(colour))) return false
      keep(src, 'spine', colour.toLowerCase())
      return true
    },

    /** A collection of the person's own. A name already used (any capitals) is that collection: never two with one name. Nothing typed is null. */
    createCollection(name: string, srcs: string | string[] = []): string | null {
      const typed = tidy(name, 60)
      if (!typed) return null
      const same = db.prepare('select id from reading_collections where lower(name) = lower(?)').get(typed) as { id: string } | undefined
      const id = same?.id ?? randomUUID()
      if (!same) db.prepare('insert into reading_collections (id, name, position, created_at) values (?, ?, (select coalesce(max(position), 0) + 1 from reading_collections), ?)').run(id, typed, new Date().toISOString())
      store.addToCollection(id, srcs)
      return id
    },

    /** False when it is empty, unknown, or another collection already has the name; the same collection in other capitals is renamed. */
    renameCollection(id: string, name: string): boolean {
      const typed = tidy(name, 60)
      if (!typed) return false
      const taken = db.prepare('select id from reading_collections where lower(name) = lower(?) and id != ?').get(typed, id)
      if (taken) return false
      return Number(db.prepare('update reading_collections set name = ? where id = ?').run(typed, id).changes) > 0
    },

    /** Takes the collection away, never its books. Answers all it was (its id, name and place, and its books in order), for Undo's `restoreCollection`; null when there was none. */
    deleteCollection(id: string): CollectionGone | null {
      const one = db.prepare('select id, name, position, created_at as made from reading_collections where id = ?').get(id) as Omit<CollectionGone, 'srcs'> | undefined
      if (!one) return null
      const srcs = (db.prepare('select src from reading_collection_books where collection_id = ? order by position').all(id) as { src: string }[]).map((row) => row.src)
      db.prepare('delete from reading_collection_books where collection_id = ?').run(id)
      db.prepare('delete from reading_collections where id = ?').run(id)
      return { ...one, srcs }
    },

    /** Undo of a deleted collection: the same one (its id, so a filter or a link to it still works), in its place, its books in their order. False when its name was taken meanwhile. */
    restoreCollection(was: CollectionGone): boolean {
      if (db.prepare('select 1 from reading_collections where id = ? or lower(name) = lower(?)').get(was.id, was.name)) return false
      db.prepare('insert into reading_collections (id, name, position, created_at) values (?, ?, ?, ?)').run(was.id, was.name, was.position, was.made)
      store.addToCollection(was.id, was.srcs)
      return true
    },

    /** Puts books in a collection, after the ones there; one already in is not put in twice. Answers how many were added. */
    addToCollection(id: string, srcs: string | string[]): number {
      if (!db.prepare('select 1 from reading_collections where id = ?').get(id)) return 0
      let added = 0
      for (const src of asSrcs(srcs)) {
        const done = db.prepare('insert or ignore into reading_collection_books (collection_id, src, position) values (?, ?, (select coalesce(max(position), 0) + 1 from reading_collection_books where collection_id = ?))').run(id, src, id)
        added += Number(done.changes)
      }
      return added
    },

    /** Takes books out of a collection and nowhere else. Answers how many were in it. */
    removeFromCollection(id: string, srcs: string | string[]): number {
      let gone = 0
      for (const src of asSrcs(srcs)) gone += Number(db.prepare('delete from reading_collection_books where collection_id = ? and src = ?').run(id, src).changes)
      return gone
    },

    /** Everything kept about a file, when the file itself is removed for good. */
    forget(src: string): void {
      db.prepare('delete from reading_kept where src = ?').run(src)
      db.prepare('delete from reading_collection_books where src = ?').run(src)
    }
  }
  return store
}

export type ReadingStore = ReturnType<typeof readingStore>
/** A collection as it was when deleted (`deleteCollection`), for its Undo. */
export type CollectionGone = { id: string; name: string; position: number; made: string; srcs: string[] }
