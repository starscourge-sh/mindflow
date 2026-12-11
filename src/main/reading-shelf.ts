import { ipcMain } from 'electron'
import { changed, database } from './captures'
import { libraryRows } from './pdf-highlights'
import { readingStore, type ReadingStore } from './reading-store'
import type { ReadingStatus } from './reading-words'

let store: ReadingStore | null = null
/** The Books page's keeping on this book's database (reading-store.ts), opened once, after the reader's own tables are made. */
export const reading = (): ReadingStore => (store ??= readingStore(database()))

/**
 * The channels of the Books page, `haligtree:reading:*`: the shelf (every PDF and EPUB with what the person keeps
 * about it, the collections and the genres), and one channel for each thing the person can change. Each change is a
 * write like any other, so every window reads the shelf again (`changed`).
 */
export function registerReadingShelf(): void {
  reading()
  ipcMain.handle('haligtree:reading:shelf', async () => reading().shelf(await libraryRows()))
  // Each answers what its undo needs, or whether it worked, as reading-store.ts says.
  const write = <A extends unknown[], R>(channel: string, run: (...args: A) => R): void =>
    void ipcMain.handle(`haligtree:reading:${channel}`, (_event, ...args) => {
      const done = run(...(args as A))
      changed()
      return done
    })
  write('status', (src: string, status: ReadingStatus | null, options?: { page?: number | null }) => reading().setStatus(src, status, { page: options?.page }))
  write('genre', (src: string, genre: string | null) => reading().setGenre(src, genre))
  write('details', (src: string, details: { year?: number | string | null; originalTitle?: string | null }) => reading().setDetails(src, details ?? {}))
  write('spine', (src: string, colour: string) => reading().setSpine(src, colour))
  write('collection:create', (name: string, srcs?: string | string[]) => reading().createCollection(name, srcs))
  write('collection:rename', (id: string, name: string) => reading().renameCollection(id, name))
  write('collection:delete', (id: string) => reading().deleteCollection(id))
  write('collection:add', (id: string, srcs: string | string[]) => reading().addToCollection(id, srcs))
  write('collection:remove', (id: string, srcs: string | string[]) => reading().removeFromCollection(id, srcs))
}
