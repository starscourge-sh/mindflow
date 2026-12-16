import { BrowserWindow, ipcMain } from 'electron'
import { changed, database } from './captures'
import { libraryCount, libraryRows, onPlaceKept } from './pdf-highlights'
import { readingStore, type CollectionGone, type ReadingStore } from './reading-store'
import { type ReadingStatus } from './reading-words'
import { registerGenreSuggestions, suggestForNew, suggestingGenres } from './reading-genres'

let store: ReadingStore | null = null
/** The Books page's keeping on this book's database (reading-store.ts), opened once, after the reader's own tables are made. */
export const reading = (): ReadingStore => (store ??= readingStore(database()))

/**
 * Windows are told a book was read once a second at most, however many pages were turned since: a page at a time would have
 * every open page read the whole shelf again for each one.
 */
let toldAt = 0
let telling = false
function tellRead(): void {
  if (telling) return
  telling = true
  setTimeout(() => {
    telling = false
    toldAt = Date.now()
    for (const win of BrowserWindow.getAllWindows()) if (!win.isDestroyed() && win.isVisible()) win.webContents.send('reading:read')
  }, Math.max(0, 1000 - (Date.now() - toldAt)))
}

/**
 * The channels of the Books page, `haligtree:reading:*`: the shelf (every PDF and EPUB with what the person keeps
 * about it, the collections and the genres), and one channel for each thing the person can change. Each change is a
 * write like any other, so every window reads the shelf again (`changed`). A book read is said apart (`tellRead`), at most
 * once a second.
 */
export function registerReadingShelf(): void {
  reading()
  ipcMain.handle('haligtree:reading:shelf', async () => {
    const rows = await libraryRows()
    suggestForNew(rows)
    return reading().shelf(rows, suggestingGenres())
  })
  registerGenreSuggestions(reading)
  ipcMain.handle('haligtree:reading:count', async () => ({ n: await libraryCount() }))
  // A book read: its place and day on the shelf, said again.
  onPlaceKept(tellRead)
  // Each answers what its undo needs, or whether it worked, as reading-store.ts says.
  const write = <A extends unknown[], R>(channel: string, run: (...args: A) => R): void =>
    void ipcMain.handle(`haligtree:reading:${channel}`, (_event, ...args) => {
      const done = run(...(args as A))
      changed()
      return done
    })
  write('status', (src: string, status: ReadingStatus | null, options?: { page?: number | null }) => reading().setStatus(src, status, { page: options?.page }))
  write('genre', (src: string, genre: string | null) => reading().setGenre(src, genre))
  // Hal AI's genre (reading-genres.ts): taken as the book's own, put aside (never asked again), or put back by Undo.
  write('genre:take', (src: string) => reading().takeSuggestion(src))
  write('genre:suggest', (src: string, genre: string | null) => reading().suggest(src, genre))
  // Undo of taking away a genre Hal AI set (Settings' “Set the genre for me”): written back, marked as its again.
  write('genre:by-app', (src: string, genre: string) => reading().setByApp(src, genre))
  // A collection Hal AI's genres offered: taken or put aside, never offered again; Undo offers it again.
  write('offer:done', (key: string) => reading().offerDone(key))
  write('offer:again', (key: string) => reading().offerAgain(key))
  write('details', (src: string, details: { year?: number | string | null; originalTitle?: string | null }) => reading().setDetails(src, details ?? {}))
  write('collection:create', (name: string, srcs?: string | string[]) => reading().createCollection(name, srcs))
  write('collection:rename', (id: string, name: string) => reading().renameCollection(id, name))
  write('collection:delete', (id: string) => reading().deleteCollection(id))
  write('collection:restore', (was: CollectionGone) => reading().restoreCollection(was))
  write('collection:add', (id: string, srcs: string | string[]) => reading().addToCollection(id, srcs))
  write('collection:remove', (id: string, srcs: string | string[]) => reading().removeFromCollection(id, srcs))
}
