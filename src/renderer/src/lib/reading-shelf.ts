import { useEffect, useState } from 'react'
import { call, unloaded, useLive } from './haligtree'
import type { GenreOffer, ReadingCollection, ReadingEntry, ReadingGenre, ReadingShelf, ReadingStatus } from '../../../main/reading-words'
import type { CollectionGone } from '../../../main/reading-store'
export type { GenreOffer, ReadingCollection, ReadingEntry, ReadingGenre, ReadingShelf, ReadingStatus }

/**
 * The Books page's data: every PDF and EPUB the person keeps, with what they keep about each (status, genre, year,
 * original title, collections, spine colour), the collections and the genres in use. One read for every page of the
 * Books page, read again whenever any window writes, so a change made in one place shows in all of them.
 *
 * "Reading" is this feature's word; "book" in the app means a notebook, so nothing here says it.
 */

const NO_ENTRIES: ReadingEntry[] = []
const NO_COLLECTIONS: ReadingCollection[] = []
const NO_GENRES: ReadingGenre[] = []
const NO_OFFERS: GenreOffer[] = []
const EMPTY: ReadingShelf = { entries: NO_ENTRIES, collections: NO_COLLECTIONS, genres: NO_GENRES, offers: NO_OFFERS }

/**
 * Each of these answers what an Undo needs (as reading-store.ts says), and each is the same function on every render.
 * A change reaches the shelf by itself: the main process says it changed.
 */
export const readingActions = {
  /** Want to read, reading or finished; null takes the person's word away, and the status is read from where they are in it. Answers what it was: setStatus(src, was.status, { page: was.page }) is its Undo. "Finished" puts the place on the last page; "reading" on a finished book starts it again at `page` (page 1 when none is given). */
  setStatus: (src: string, status: ReadingStatus | null, options?: { page?: number | null }) => call<{ status: ReadingStatus | null; page: number | null } | null>('reading:status', src, status, options),
  /** As typed; a genre already in use under other capitals is that genre. Null or empty takes it away. Answers the genre kept. */
  setGenre: (src: string, genre: string | null) => call<string | null | false>('reading:genre', src, genre),
  /** Hal AI's guessed genre taken as the book's own. Answers the genre kept, or null when there was no guess. */
  takeGenre: (src: string) => call<string | null>('reading:genre:take', src),
  /** A guess put back (Undo), or put aside with null: the book is never asked about again either way. */
  suggestGenre: (src: string, genre: string | null) => call<boolean>('reading:genre:suggest', src, genre),
  /** Undo of taking away the genre Hal AI set: written back as set by Hal AI. Answers the genre kept, or null. */
  genreByApp: (src: string, genre: string) => call<string | null>('reading:genre:by-app', src, genre),
  /** An offered collection taken or put aside: never offered again. */
  offerDone: (key: string) => call<void>('reading:offer:done', key),
  /** Undo of putting an offer aside. */
  offerAgain: (key: string) => call<void>('reading:offer:again', key),
  /** Year and original title, as typed; a field left out stays as it is. */
  setDetails: (src: string, details: { year?: number | string | null; originalTitle?: string | null }) => call<boolean>('reading:details', src, details),
  /** Puts books in a collection (one already in is not put in twice). Answers how many were added. */
  addToCollection: (collection: string, srcs: string | string[]) => call<number>('reading:collection:add', collection, srcs),
  /** Takes books out of a collection and nowhere else. Answers how many were in it. */
  removeFromCollection: (collection: string, srcs: string | string[]) => call<number>('reading:collection:remove', collection, srcs),
  /** A collection of the person's own, with books in it already if given; a name in use (any capitals) is that collection. Answers its id; null when no name was typed. */
  createCollection: (name: string, srcs?: string | string[]) => call<string | null>('reading:collection:create', name, srcs),
  /** False when no name was typed or another collection has it. */
  renameCollection: (collection: string, name: string) => call<boolean>('reading:collection:rename', collection, name),
  /** Takes the collection away, never its books. Answers all it was, for Undo's restoreCollection; null when it was not there. */
  deleteCollection: (collection: string) => call<CollectionGone | null>('reading:collection:delete', collection),
  /** A deleted collection back as it was: same id, same place, its books in order. */
  restoreCollection: (was: CollectionGone) => call<boolean>('reading:collection:restore', was)
}

export type ReadingShelfNow = ReadingShelf & {
  /** False until the first read comes back: show the orb, never an empty shelf. */
  loaded: boolean
} & typeof readingActions

/** Every book on the Books page, its collections and genres, and the things the person can change. See the types in main/reading-words.ts. */
export function useReadingShelf(): ReadingShelfNow {
  // Spines are coloured in the background (main/reading-shelf.ts), and main says so at most once a second: the shelf is read again for that, not for each book.
  const [coloured, setColoured] = useState(0)
  useEffect(() => {
    const on = (): void => setColoured((n) => n + 1)
    window.addEventListener('haligtree:reading-read', on)
    return () => window.removeEventListener('haligtree:reading-read', on)
  }, [])
  const shelf = useLive(() => call<ReadingShelf>('reading:shelf'), EMPTY, [coloured], undefined, 'reading-shelf')
  return { ...shelf, loaded: !unloaded(shelf), ...readingActions }
}

let shown: string | null = null
/** A book asked for from outside the page, taken once by the page when it opens (heard at once, so one asked for before the page is drawn is not lost). */
export const takeShownBook = (): string | null => ((src) => ((shown = null), src))(shown)
if (typeof window !== 'undefined') window.addEventListener('haligtree:book-shown', (event) => void (shown = (event as CustomEvent<string>).detail), { capture: true })
/** The Books page, from any window, with this book's panel up: a menu's “Show details”. */
export const showBook = (src: string): void => void call('book:show', src.split('|')[0])
