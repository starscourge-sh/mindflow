import { createContext, createElement, useMemo } from 'react'
import { Folder, FolderMinus } from 'lucide-react'
import { chime } from '@/lib/sound'
import { useReadingShelf, readingActions, showBook, type ReadingEntry } from '@/lib/reading-shelf'
import type { Book } from '@/components/pdf/book-head'
import { openPdf } from '@/components/pdf/pdf-reader'
import { bookMenu, titleOf } from '@/components/pdf/book-menu'
import { ask, toast } from '../ui'
import type { RowItem } from '../row-menu'
import { quoted } from '../../../../../main/clip'

/**
 * The Books page's one door to its data. Every part of the page (Home, Shelf, All, the panel) reads and writes through
 * here and nowhere else: what a book is kept as (want to read, reading, finished), its genre, its collections and its
 * spine colour come from `useReadingShelf()` (lib/reading-shelf.ts), which the main process keeps on this Mac.
 */

/** Where a book is in its life: the person's word, or read from the place it has. */
export type Status = 'want' | 'reading' | 'finished'
/** A book as the page draws it: its row, with what the page needs worked out once. */
export type Shelved = {
  book: Book
  /** The whole row, with what the person keeps about it (genre, year, spine colour). */
  entry: ReadingEntry
  /** Its name as a person says it (never the file's). */
  title: string
  format: 'PDF' | 'EPUB'
  /** Null: never opened and not on the Want to Read list. */
  status: Status | null
  /** Never opened: the grid says NEW. */
  fresh: boolean
  /** 0 to 100 once a place is kept, else null. */
  percent: number | null
  /** The ids of the collections it is in. */
  collections: string[]
}
export type Collection = { id: string; name: string; count: number }

export type ReadingShelf = { books: Shelved[]; collections: Collection[]; loaded: boolean }

/** Every book, most lately read or added first, and the person's collections. */
export function useReading(): ReadingShelf {
  const shelf = useReadingShelf()
  return useMemo(() => {
    const books = [...shelf.entries]
      .sort((a, b) => (b.readAt ?? b.addedAt).localeCompare(a.readAt ?? a.addedAt))
      .map((entry): Shelved => ({
        book: entry as unknown as Book,
        entry,
        title: titleOf(entry as unknown as Book),
        format: entry.format === 'epub' ? 'EPUB' : 'PDF',
        status: entry.status,
        fresh: !entry.readAt,
        percent: entry.progress === null ? null : Math.min(100, Math.round(entry.progress * 100)),
        collections: entry.collections
      }))
    return { books, loaded: shelf.loaded, collections: shelf.collections.map((each) => ({ id: each.id, name: each.name, count: each.count })) }
  }, [shelf.entries, shelf.collections, shelf.loaded])
}

/** At its ribbon, else where you left off, else the first page: the one page every way in opens at. */
export const placeOf = (one: Shelved): number | undefined => one.book.ribbon ?? one.book.page ?? undefined

/** Reading itself is the app's own reader, opened as every other card of a book opens it. */
export function openBook(one: Shelved, page: number | undefined = placeOf(one)): void {
  chime('open')
  openPdf(one.book.src, one.book.name, page)
}

/** "Finished": the person's word, which puts its place on its last page and takes it off Continue; Undo puts it back as it was. */
export function markFinished(one: Shelved): void {
  const src = one.book.src
  void readingActions.setStatus(src, 'finished').then((was) => {
    if (!was) return
    chime('done')
    toast(`Marked ${quoted(one.title, 41)} as finished`, () => void readingActions.setStatus(src, was.status, { page: was.page }).then(() => chime('undo')))
  })
}

/** Finished set back: reading again from its first page, Undo returns it to its last. */
export function markUnfinished(one: Shelved): void {
  const src = one.book.src
  void readingActions.setStatus(src, 'reading').then((was) => {
    if (!was) return
    chime('tap')
    toast(`${quoted(one.title, 41)} is back on your shelf`, () => void readingActions.setStatus(src, was.status, { page: was.page }).then(() => chime('undo')))
  })
}

/** On or off the Shelf's top row; Undo puts back what it was. */
export function setPinned(one: Shelved, on: boolean): void {
  const src = one.book.src
  void readingActions.setPinned(src, on).then((was) => {
    if (was === null) return
    chime(on ? 'on' : 'off')
    toast(on ? `${quoted(one.title, 41)} is pinned to your shelf` : `${quoted(one.title, 41)} is off the top of your shelf`, () => void readingActions.setPinned(src, was).then(() => chime('undo')))
  })
}

/** On or off the Want to Read list; Undo puts back what it was. */
export function setWant(one: Shelved, on: boolean): void {
  const was = { status: one.status, page: one.book.page }
  void readingActions.setStatus(one.book.src, on ? 'want' : null).then(() => {
    chime(on ? 'on' : 'off')
    toast(on ? `${quoted(one.title, 41)} is on your Want to Read list` : `${quoted(one.title, 41)} is off your Want to Read list`, () => void readingActions.setStatus(one.book.src, was.status, { page: was.page }).then(() => chime('undo')))
  })
}

/** A collection of the person's own; a name in use is that collection. The id, or null when no name was typed. */
export async function createCollection(name: string): Promise<string | null> {
  const id = await readingActions.createCollection(name.trim())
  if (id) chime('tick')
  return id
}

export function toggleInCollection(one: Shelved, id: string): void {
  const has = one.collections.includes(id)
  void (has ? readingActions.removeFromCollection(id, one.book.src) : readingActions.addToCollection(id, one.book.src)).then(() => chime(has ? 'off' : 'on'))
}

export function deleteCollection(id: string): void {
  void readingActions.deleteCollection(id).then((gone) => {
    if (!gone) return
    chime('away')
    toast(`Collection ${quoted(gone.name, 41)} deleted: its books stay on your shelf`, () => void readingActions.createCollection(gone.name, gone.srcs))
  })
}

/** "9 Jan", the day a book is on pace to be finished. */
export const dayWord = (iso: string): string => new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

/** The drawing on a collection's line, set as the menu sets its own (ui/menu-icon.tsx), so it keeps its place in the icons' column. */
const FOLDER_ICON = { 'aria-hidden': true, 'data-menu-icon': '', className: 'size-3.5 shrink-0 text-muted-foreground' }

/**
 * A book's lines on the shelf, the island every menu of a book carries: pin it, put it on the Want to Read list, finish or
 * read it again, and its collections. One list, so a spine, a cover, the panel, search, Recent and the sidebar say the same.
 */
export function shelfMenu(one: Shelved, collections: Collection[]): RowItem[] {
  const finished = one.status === 'finished'
  const pinned = one.entry.pinned
  return [
    { label: pinned ? 'Unpin from shelf' : 'Pin to shelf', hint: pinned ? undefined : 'Stands first on your Shelf', run: () => setPinned(one, !pinned) },
    !finished && { label: one.status === 'want' ? 'Take off Want to Read' : 'Want to Read', run: () => setWant(one, one.status !== 'want') },
    { label: finished ? 'Read again' : 'Mark as finished', hint: one.status === 'reading' || (one.status !== 'want' && (one.book.page ?? 0) > 0) ? 'Off Continue reading' : undefined, run: () => (finished ? markUnfinished(one) : markFinished(one)) },
    {
      label: 'Add to collection',
      items: [
        ...collections.map((each) => {
          const inside = one.collections.includes(each.id)
          return { label: inside ? `Take out of ${quoted(each.name, 30)}` : each.name, icon: createElement(inside ? FolderMinus : Folder, FOLDER_ICON), run: () => toggleInCollection(one, each.id) }
        }),
        ...(collections.length ? ['separator' as const] : []),
        { label: 'New collection…', run: () => void newCollectionWith(one) }
      ]
    }
  ]
}

/** Asks for a name, makes the collection, and puts the book in it. */
export async function newCollectionWith(one: Shelved): Promise<void> {
  const name = await ask('Name the collection', 'Philosophy, For the train, Exam year', { action: 'Make collection', at: null })
  const id = name ? await createCollection(name) : null
  if (id) toggleInCollection(one, id)
}

type BookMenuOptions = { details?: () => void; put?: () => void; held?: number }
export type BookMenuFor = (book: Book, options?: BookMenuOptions) => RowItem[]

/** A book's one menu, wherever it shows: the app's own (pdf/book-menu.tsx `bookMenu`) with the shelf's lines added when the Books page knows the book. */
export const bookMenuFrom = ({ books, collections }: { books: Shelved[]; collections: Collection[] }): BookMenuFor => (book, options) => {
  const one = books.find((each) => each.book.src === book.src)
  return bookMenu(book, { details: () => showBook(book.src), ...options, shelf: one ? shelfMenu(one, collections) : undefined })
}

/** The Books page hands every card, spine and panel in it the same menu maker. */
export const BookMenuContext = createContext<BookMenuFor>((book, options) => bookMenu(book, options))

/** The menu maker for a place outside the Books page (search, Recent, the sidebar). */
export function useBookMenu(): BookMenuFor {
  const shelf = useReading()
  return useMemo(() => bookMenuFrom(shelf), [shelf])
}
