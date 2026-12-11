import { useEffect } from 'react'
import { call, unloaded, useLive } from './haligtree'
import { pdfCover } from '@/components/pdf/pdf-cover'
import { spineOf } from './spine-of'
import type { ReadingCollection, ReadingEntry, ReadingGenre, ReadingShelf, ReadingStatus } from '../../../main/reading-words'
export type { ReadingCollection, ReadingEntry, ReadingGenre, ReadingShelf, ReadingStatus }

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
const EMPTY: ReadingShelf = { entries: NO_ENTRIES, collections: NO_COLLECTIONS, genres: NO_GENRES }

/**
 * Each of these answers what an Undo needs (as reading-store.ts says), and each is the same function on every render.
 * A change reaches the shelf by itself: the main process says it changed.
 */
export const readingActions = {
  /** Want to read, reading or finished; null takes the person's word away, and the status is read from where they are in it. Answers what it was: setStatus(src, was.status, { page: was.page }) is its Undo. "Finished" puts the place on the last page; "reading" on a finished book starts it again at `page` (page 1 when none is given). */
  setStatus: (src: string, status: ReadingStatus | null, options?: { page?: number | null }) => call<{ status: ReadingStatus | null; page: number | null } | null>('reading:status', src, status, options),
  /** As typed; a genre already in use under other capitals is that genre. Null or empty takes it away. Answers the genre kept. */
  setGenre: (src: string, genre: string | null) => call<string | null | false>('reading:genre', src, genre),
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
  /** Takes the collection away, never its books. Answers its name and books, so Undo is createCollection(name, srcs); null when it was not there. */
  deleteCollection: (collection: string) => call<{ name: string; srcs: string[] } | null>('reading:collection:delete', collection)
}

/** Each cover looked at once per window: its main colour is kept for the spine, "none" for a book with no cover. */
const looked = new Set<string>()
async function readSpine(entry: ReadingEntry): Promise<void> {
  if (looked.has(entry.src)) return
  looked.add(entry.src)
  const cover = await pdfCover(entry.src, entry.name).catch(() => null)
  // A PDF whose first page could not be drawn is looked at again another time, not called coverless; an EPUB with no picture has none.
  if (!cover && !/\.epub$/i.test(entry.src)) return void looked.delete(entry.src)
  const colour = cover ? await spineOf(cover.image) : null
  await call('reading:spine', entry.src, colour ?? '')
}

export type ReadingShelfNow = ReadingShelf & {
  /** False until the first read comes back: show the orb, never an empty shelf. */
  loaded: boolean
} & typeof readingActions

/** Every book on the Books page, its collections and genres, and the things the person can change. See the types in main/reading-words.ts. */
export function useReadingShelf(): ReadingShelfNow {
  const shelf = useLive(() => call<ReadingShelf>('reading:shelf'), EMPTY, [], undefined, 'reading-shelf')
  // A cover not looked at yet gives its spine its colour, one at a time, in the background, so a shelf is drawn in colour whatever opened it.
  useEffect(() => {
    const next = shelf.entries.find((one) => !one.spineChecked && !looked.has(one.src))
    if (next) void readSpine(next)
  }, [shelf])
  return { ...shelf, loaded: !unloaded(shelf), ...readingActions }
}

let shown: string | null = null
/** A book asked for from outside the page, taken once by the page when it opens (heard at once, so one asked for before the page is drawn is not lost). */
export const takeShownBook = (): string | null => ((src) => ((shown = null), src))(shown)
if (typeof window !== 'undefined') window.addEventListener('haligtree:book-shown', (event) => void (shown = (event as CustomEvent<string>).detail), { capture: true })
/** The Books page, from any window, with this book's panel up: a menu's “Show details”. */
export const showBook = (src: string): void => void call('book:show', src.split('|')[0])
