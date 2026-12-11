import { useMemo, useSyncExternalStore } from 'react'
import { call, unloaded, unread, useLive } from '@/lib/haligtree'
import { chime } from '@/lib/sound'
import { readLibrary, type Book } from '@/components/pdf/book-head'
import { isEpub, openPdf } from '@/components/pdf/pdf-reader'
import { titleOf } from '@/components/pdf/pdf-library'
import { refuse, toast } from '../ui'
import { quoted } from '../../../../../main/clip'

/**
 * The Books page's one door to its data. Every part of the page (Home, All, the panel) reads and writes through here and
 * nowhere else, so the lead can point it at `useReadingShelf()` (lib/reading-shelf.ts, helper A) by changing this file
 * only. Until then it reads the library the Files page already has (`pdf:library`) and keeps the two things that library
 * does not hold (a "Want to Read" mark and the person's collections) on this Mac in the window's own storage.
 */

/** Where a book is in its life: kept by the person, or worked out from the place it has. */
export type Status = 'want' | 'reading' | 'finished'
/** A book as the page draws it: the library's row, with what the page needs worked out once. */
export type Shelved = {
  book: Book
  /** Its name as a person says it (never the file's). */
  title: string
  format: 'PDF' | 'EPUB'
  /** Null: opened once and set aside from the Want to Read list, or never listed. */
  status: Status | null
  /** Never opened: the grid says NEW. */
  fresh: boolean
  /** 0 to 100 once a place is kept, else null. */
  percent: number | null
  /** The ids of the collections it is in. */
  collections: string[]
}
export type Collection = { id: string; name: string; count: number }

type Mark = 'want' | 'none'
type Stand = { marks: Record<string, Mark>; collections: { id: string; name: string; srcs: string[] }[] }
const KEY = 'haligtree:books-page'
const watchers = new Set<() => void>()
let kept: Stand | null = null
const read = (): Stand => {
  if (kept) return kept
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Stand | null
    kept = raw && typeof raw === 'object' ? { marks: raw.marks ?? {}, collections: raw.collections ?? [] } : { marks: {}, collections: [] }
  } catch {
    kept = { marks: {}, collections: [] }
  }
  return kept
}
const write = (next: Stand): void => {
  kept = next
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // Held for as long as the window is open.
  }
  for (const tell of watchers) tell()
}
const watch = (tell: () => void): (() => void) => (watchers.add(tell), () => void watchers.delete(tell))

const NO_BOOKS = unread([] as Book[])

const statusOf = (one: Book, mark?: Mark): Status | null => {
  if (one.page && one.pages && one.page >= one.pages) return 'finished'
  const opened = !!one.page && !!one.readAt
  if (mark === 'want') return 'want'
  if (mark === 'none') return opened ? 'reading' : null
  return opened ? 'reading' : 'want'
}

export type ReadingShelf = { books: Shelved[]; collections: Collection[]; loaded: boolean }

/** Every book, most lately read or added first, and the person's collections. */
export function useReading(): ReadingShelf {
  const all = useLive(readLibrary, NO_BOOKS)
  const stand = useSyncExternalStore(watch, read)
  return useMemo(() => {
    const books = [...all]
      .sort((a, b) => (b.readAt ?? b.addedAt).localeCompare(a.readAt ?? a.addedAt))
      .map((one): Shelved => ({
        book: one,
        title: titleOf(one),
        format: isEpub(one.src) ? 'EPUB' : 'PDF',
        status: statusOf(one, stand.marks[one.src]),
        fresh: !one.readAt,
        percent: one.page && one.pages ? Math.min(100, Math.round((one.page / one.pages) * 100)) : null,
        collections: stand.collections.filter((each) => each.srcs.includes(one.src)).map((each) => each.id)
      }))
    const held = new Set(books.map((one) => one.book.src))
    return {
      books,
      loaded: !unloaded(all),
      collections: stand.collections.map((each) => ({ id: each.id, name: each.name, count: each.srcs.filter((src) => held.has(src)).length }))
    }
  }, [all, stand])
}

/** At its ribbon, else where you left off, else the first page: the one page every way in opens at. */
export const placeOf = (one: Shelved): number | undefined => one.book.ribbon ?? one.book.page ?? undefined

/** Reading itself is the app's own reader, opened as every other card of a book opens it. */
export function openBook(one: Shelved, page: number | undefined = placeOf(one)): void {
  chime('open')
  openPdf(one.book.src, one.book.name, page)
}

/** "Finished": its place on its last page, which takes it off Continue; Undo puts it back where it was. */
export function markFinished(one: Shelved): void {
  void call<number | null>('pdf:finished', one.book.src).then((was) => {
    if (was == null) return refuse(`${quoted(one.title, 41)} has no place kept yet. Open it first`)
    chime('done')
    toast(`Marked ${quoted(one.title, 41)} as finished`, () => void call('pdf:finished', one.book.src, was).then(() => chime('undo')))
  })
}

/** Finished set back: on its first page again, Undo returns it to its last. */
export function markUnfinished(one: Shelved): void {
  void call<number | null>('pdf:finished', one.book.src, 1).then((was) => {
    if (was == null) return
    chime('tap')
    toast(`${quoted(one.title, 41)} is back on your shelf`, () => void call('pdf:finished', one.book.src, was).then(() => chime('undo')))
  })
}

/** On or off the Want to Read list. */
export function setWant(one: Shelved, on: boolean): void {
  const now = read()
  write({ ...now, marks: { ...now.marks, [one.book.src]: on ? 'want' : 'none' } })
  chime(on ? 'on' : 'off')
}

const idOf = (): string => `c-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`

export function createCollection(name: string): string | null {
  const said = name.trim()
  if (!said) return null
  const now = read()
  const known = now.collections.find((one) => one.name.toLowerCase() === said.toLowerCase())
  if (known) return known.id
  const id = idOf()
  write({ ...now, collections: [...now.collections, { id, name: said, srcs: [] }] })
  chime('tick')
  return id
}

export function toggleInCollection(one: Shelved, id: string): void {
  const now = read()
  const has = (now.collections.find((each) => each.id === id)?.srcs ?? []).includes(one.book.src)
  write({ ...now, collections: now.collections.map((each) => (each.id !== id ? each : { ...each, srcs: has ? each.srcs.filter((src) => src !== one.book.src) : [...each.srcs, one.book.src] })) })
  chime(has ? 'off' : 'on')
}

export function deleteCollection(id: string): void {
  const now = read()
  const gone = now.collections.find((one) => one.id === id)
  if (!gone) return
  write({ ...now, collections: now.collections.filter((one) => one.id !== id) })
  chime('away')
  toast(`Collection ${quoted(gone.name, 41)} deleted: its books stay on your shelf`, () => write({ ...read(), collections: [...read().collections, gone] }))
}

/** "9 Jan", the day a book is on pace to be finished. */
export const dayWord = (iso: string): string => new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
