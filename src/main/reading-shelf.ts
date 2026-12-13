import { BrowserWindow, ipcMain, nativeImage } from 'electron'
import { readFile } from 'fs/promises'
import { join } from 'path'
import { changed, database } from './captures'
import { epubCover, libraryCount, libraryRows, onCoverKept, onPlaceKept } from './pdf-highlights'
import { assetsDir } from './pictures'
import { readingStore, type CollectionGone, type ReadingStore } from './reading-store'
import { spineColour, type ReadingStatus } from './reading-words'

let store: ReadingStore | null = null
/** The Books page's keeping on this book's database (reading-store.ts), opened once, after the reader's own tables are made. */
export const reading = (): ReadingStore => (store ??= readingStore(database()))

/**
 * A cover's main colour for its spine, from the picture's own bytes: drawn 24 by 36 by Electron's image reader (a JPEG or
 * a PNG; null for any other picture), then through the same rule the window uses (reading-words.ts `spineColour`). No window
 * and no canvas, so it costs a book no more than a few milliseconds and never touches the page.
 */
export function spineOfBytes(bytes: Buffer): string | null {
  const image = nativeImage.createFromBuffer(bytes)
  if (image.isEmpty()) return null
  // A bitmap is blue, green, red, alpha: the rule reads red, green, blue, alpha.
  const bgra = image.resize({ width: 24, height: 36, quality: 'good' }).toBitmap()
  const rgba = new Uint8Array(bgra.length)
  for (let at = 0; at < bgra.length; at += 4) (rgba[at] = bgra[at + 2]), (rgba[at + 1] = bgra[at + 1]), (rgba[at + 2] = bgra[at]), (rgba[at + 3] = bgra[at + 3])
  return spineColour(rgba)
}

/**
 * Windows are told the spines have colours once a second at most, however many books were coloured since: a book at a time
 * would have every open page read the whole shelf again for each one.
 */
let toldAt = 0
let telling = false
function tellSpines(): void {
  if (telling) return
  telling = true
  setTimeout(() => {
    telling = false
    toldAt = Date.now()
    for (const win of BrowserWindow.getAllWindows()) if (!win.isDestroyed() && win.isVisible()) win.webContents.send('reading:spines')
  }, Math.max(0, 1000 - (Date.now() - toldAt)))
}

/** Every cover already kept gives its book's spine colour, once: ever after it is read from the book's own store. */
let colouring = false
async function colourSpines(srcs: string[]): Promise<void> {
  if (colouring || !srcs.length) return
  colouring = true
  try {
    const db = database()
    const kept = new Map((db.prepare('select src, file from pdf_covers').all() as { src: string; file: string }[]).map((one) => [one.src, one.file]))
    // A PDF whose first page was never drawn has no cover yet: the page draws it when the book comes into view, and that gives its spine.
    const todo = srcs.filter((src) => kept.has(src) || /\.epub$/i.test(src))
    let sliceStart = performance.now()
    let wrote = 0
    for (const src of todo) {
      let file = kept.get(src)
      // An EPUB's cover is read out of the file the first time it is wanted; one with no picture, or that cannot be read, has none.
      if (file === undefined) {
        await epubCover(src).catch(() => null)
        file = (db.prepare('select file from pdf_covers where src = ?').get(src) as { file: string } | undefined)?.file ?? ''
      }
      const bytes = file ? await readFile(join(assetsDir(), file)).catch(() => null) : null
      if (file && !bytes) continue
      reading().setSpine(src, (bytes && spineOfBytes(bytes)) || '')
      wrote++
      // A slice of work is a few milliseconds, then the main process is handed back, so nothing waits on a long shelf.
      if (performance.now() - sliceStart > 6) (await new Promise((done) => setImmediate(done)), (sliceStart = performance.now()))
    }
    if (wrote) tellSpines()
  } finally {
    colouring = false
  }
}

/**
 * The channels of the Books page, `haligtree:reading:*`: the shelf (every PDF and EPUB with what the person keeps
 * about it, the collections and the genres), and one channel for each thing the person can change. Each change is a
 * write like any other, so every window reads the shelf again (`changed`). A spine's colour is the one write that is not
 * the person's: it is made in the background, and windows hear of it apart (`tellSpines`).
 */
export function registerReadingShelf(): void {
  reading()
  ipcMain.handle('haligtree:reading:shelf', async () => {
    const shelf = reading().shelf(await libraryRows())
    void colourSpines(shelf.entries.filter((one) => !one.spineChecked).map((one) => one.src))
    return shelf
  })
  ipcMain.handle('haligtree:reading:count', async () => ({ n: await libraryCount() }))
  // A first page drawn for its cover is a spine's colour too, while its picture is in hand.
  onCoverKept((src, bytes) => (reading().setSpine(src, spineOfBytes(bytes) ?? ''), tellSpines()))
  // A book read: its place and day on the shelf, said again.
  onPlaceKept(tellSpines)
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
  write('pinned', (src: string, on: boolean) => reading().setPinned(src, on === true))
  write('collection:create', (name: string, srcs?: string | string[]) => reading().createCollection(name, srcs))
  write('collection:rename', (id: string, name: string) => reading().renameCollection(id, name))
  write('collection:delete', (id: string) => reading().deleteCollection(id))
  write('collection:restore', (was: CollectionGone) => reading().restoreCollection(was))
  write('collection:add', (id: string, srcs: string | string[]) => reading().addToCollection(id, srcs))
  write('collection:remove', (id: string, srcs: string | string[]) => reading().removeFromCollection(id, srcs))
}
