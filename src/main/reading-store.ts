import { randomUUID } from 'crypto'
import type { DatabaseSync } from 'node:sqlite'
import { STATUSES, decadeOf, genreOffers, matchGenre, statusOf, tidy, wordInForce, yearOf } from './reading-words.ts'
import type { LibraryRow, ReadingEntry, ReadingShelf, ReadingStatus } from './reading-words.ts'

/**
 * What the Books page keeps about each PDF and EPUB: the person's own word on it (want to read, reading, finished),
 * its genre, year and original title, and which collections it stands in. Nothing here knows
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
  /** Null: one the person never gave a genre, which Hal AI may suggest one for. */
  genre: string | null
  year: number
  originalTitle: string | null
  /** The cover picture's bytes (a JPEG); null for a book with no cover. */
  cover: Uint8Array | null
  /** Names of the collections it stands in. */
  collections: string[]
}

type Kept = { src: string; status: ReadingStatus | null; status_at: string | null; finished_at: string | null; genre: string | null; suggested_genre: string | null; genre_asked_at: string | null; genre_by_app: string | null; year: number | null; original_title: string | null; spine: string | null; pinned_at: string | null }
const SRC = /\.(pdf|epub)$/i
const asSrcs = (given: string | string[]): string[] => [...new Set((Array.isArray(given) ? given : [given]).filter((one): one is string => typeof one === 'string' && SRC.test(one)))]

/** Opens the page's tables on a database (pdf_reading is the reader's, made before this by registerPdfHighlights) and answers for it. */
export function readingStore(db: DatabaseSync) {
  db.exec('create table if not exists reading_kept (src text primary key, status text, status_at text, finished_at text, genre text, suggested_genre text, year integer, original_title text, spine text)')
  // Pinning arrived after the table did: a book kept before it gains the column.
  if (!(db.prepare('pragma table_info(reading_kept)').all() as { name: string }[]).some((one) => one.name === 'pinned_at')) db.exec('alter table reading_kept add column pinned_at text')
  // When Hal AI was asked for its genre (reading-genres.ts): a book is asked once, whatever it answered or the person did with it.
  if (!(db.prepare('pragma table_info(reading_kept)').all() as { name: string }[]).some((one) => one.name === 'genre_asked_at')) db.exec('alter table reading_kept add column genre_asked_at text')
  // When Hal AI wrote the genre itself (Settings' “Set the genre for me”): the Books page marks it as set by Hal AI until the person gives their own.
  if (!(db.prepare('pragma table_info(reading_kept)').all() as { name: string }[]).some((one) => one.name === 'genre_by_app')) db.exec('alter table reading_kept add column genre_by_app text')
  // The genres whose collection was offered and taken or put aside: never offered again.
  db.exec('create table if not exists reading_offers_done (key text primary key, at text not null)')
  db.exec('create table if not exists reading_collections (id text primary key, name text not null, position real not null, created_at text not null)')
  db.exec('create table if not exists reading_collection_books (collection_id text not null, src text not null, position real not null, primary key (collection_id, src))')
  const hasPlace = (): boolean => !!db.prepare("select 1 from sqlite_master where type = 'table' and name = 'pdf_reading'").get()
  const place = (src: string): { page: number; pages: number } | undefined => (hasPlace() ? (db.prepare('select page, pages from pdf_reading where src = ?').get(src) as { page: number; pages: number } | undefined) : undefined)
  const keptOf = (src: string): Kept | undefined => db.prepare('select * from reading_kept where src = ?').get(src) as Kept | undefined
  /** One field of what is kept for a book, the row made when there is none. */
  const keep = (src: string, field: 'status' | 'status_at' | 'finished_at' | 'genre' | 'suggested_genre' | 'genre_asked_at' | 'genre_by_app' | 'year' | 'original_title' | 'pinned_at', value: string | number | null): void => {
    db.prepare('insert or ignore into reading_kept (src) values (?)').run(src)
    db.prepare(`update reading_kept set ${field} = ? where src = ?`).run(value, src)
    // A row with nothing left in it is not kept.
    db.prepare('delete from reading_kept where src = ? and status is null and finished_at is null and genre is null and suggested_genre is null and genre_asked_at is null and year is null and original_title is null and pinned_at is null').run(src)
  }
  const knownGenres = (): string[] => (db.prepare('select distinct genre from reading_kept where genre is not null').all() as { genre: string }[]).map((one) => one.genre)

  const store = {
    /**
     * Every book in `library`, with what is kept about it, and the collections and genres the page lists. `suggesting`:
     * Settings' “Suggest a genre for books” is on, so Hal AI's guesses and the collections they offer are given; off, neither.
     */
    shelf(library: LibraryRow[], suggesting = false): ReadingShelf {
      const kept = new Map((db.prepare('select * from reading_kept').all() as Kept[]).map((one) => [one.src, one]))
      const collections = (db.prepare('select id, name, position from reading_collections order by position, name').all() as { id: string; name: string; position: number }[])
      const members = new Map<string, string[]>()
      for (const one of db.prepare('select collection_id as id, src from reading_collection_books order by position').all() as { id: string; src: string }[]) (members.get(one.src) ?? members.set(one.src, []).get(one.src)!).push(one.id)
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
          genreByApp: !!mine?.genre && !!mine?.genre_by_app,
          // A guess stands only beside no genre of the person's own.
          suggestedGenre: suggesting && !mine?.genre ? (mine?.suggested_genre ?? null) : null,
          year: mine?.year ?? null,
          decade: decadeOf(mine?.year ?? null),
          originalTitle: mine?.original_title ?? null,
          collections: ids
        }
      })
      const tally = new Map<string, number>()
      for (const one of entries) if (one.genre) tally.set(one.genre, (tally.get(one.genre) ?? 0) + 1)
      const done = new Set((db.prepare('select key from reading_offers_done').all() as { key: string }[]).map((one) => one.key))
      return {
        entries,
        offers: suggesting ? genreOffers(entries, done) : [],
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
      // The person's word: no longer Hal AI's.
      keep(src, 'genre_by_app', null)
      return now
    },

    /**
     * Hal AI's genre written as the book's own (Settings' “Set the genre for me”), marked as set by it; never over a genre
     * the book already has. The book is marked asked either way, so taking it away again never brings it back. Also Undo's
     * way to put it back. Answers the genre kept, or null when nothing was written.
     */
    setByApp(src: string, genre: string | null, now = new Date().toISOString()): string | null {
      if (!asSrcs(src).length) return null
      keep(src, 'genre_asked_at', keptOf(src)?.genre_asked_at ?? now)
      const typed = tidy(genre, 40)
      if (!typed || keptOf(src)?.genre) return null
      const kept = matchGenre(typed, knownGenres())
      keep(src, 'genre', kept)
      keep(src, 'genre_by_app', now)
      keep(src, 'suggested_genre', null)
      return kept
    },

    /** Every guess still waiting beside a book with no genre, written as its genre by Hal AI (the switch just turned on). Answers how many. */
    adoptGuesses(): number {
      const waiting = db.prepare('select src, suggested_genre as guess from reading_kept where genre is null and suggested_genre is not null').all() as { src: string; guess: string }[]
      return waiting.filter((one) => store.setByApp(one.src, one.guess) !== null).length
    },

    /** The books of `library` with no genre of their own that Hal AI was never asked about, newest first. */
    unasked(library: LibraryRow[]): LibraryRow[] {
      const kept = new Map((db.prepare('select src, genre, genre_asked_at from reading_kept').all() as Pick<Kept, 'src' | 'genre' | 'genre_asked_at'>[]).map((one) => [one.src, one]))
      return library.filter((row) => !kept.get(row.src)?.genre && !kept.get(row.src)?.genre_asked_at).sort((a, b) => b.addedAt.localeCompare(a.addedAt))
    },

    /**
     * Hal AI's guess for a book (null: it was not sure, or the person put the guess aside), never over the person's
     * genre; the book is marked asked either way, so it is never asked again. Also Undo's way to put a guess back.
     */
    suggest(src: string, genre: string | null, now = new Date().toISOString()): boolean {
      if (!asSrcs(src).length) return false
      keep(src, 'genre_asked_at', keptOf(src)?.genre_asked_at ?? now)
      keep(src, 'suggested_genre', tidy(genre, 40))
      return true
    },

    /** The guess taken as the book's own genre (an existing genre's spelling when it matches one); the guess goes. Answers the genre kept, or null with no guess. */
    takeSuggestion(src: string): string | null {
      const guess = keptOf(src)?.suggested_genre
      if (!guess || keptOf(src)?.genre) return null
      const now = store.setGenre(src, guess)
      if (now) keep(src, 'suggested_genre', null)
      return now || null
    },

    /** An offered collection taken or put aside (`key`: the genre in lower case): never offered again. */
    offerDone(key: string): void {
      if (typeof key === 'string' && key) db.prepare('insert or ignore into reading_offers_done (key, at) values (?, ?)').run(key.toLowerCase(), new Date().toISOString())
    },
    /** Undo of putting an offer aside: offered again. */
    offerAgain(key: string): void {
      if (typeof key === 'string') db.prepare('delete from reading_offers_done where key = ?').run(key.toLowerCase())
    },

    /** Its year and original title, each as typed; a field left out stays as it is, null or empty takes it away. */
    setDetails(src: string, details: { year?: number | string | null; originalTitle?: string | null }): boolean {
      if (!asSrcs(src).length) return false
      if ('year' in details) keep(src, 'year', details.year === null ? null : yearOf(details.year))
      if ('originalTitle' in details) keep(src, 'original_title', tidy(details.originalTitle, 120))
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
