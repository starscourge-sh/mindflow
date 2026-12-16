// Mac only: built on Apple's on-device language model (understand.ts, native/understand.swift). On Linux nothing fills a book's suggested genre; no equivalent is built (the owner, 8 Dec).
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { app } from 'electron'
import { changed, database } from './captures'
import { genresForMeOn, suggestGenresOn } from './haligtree'
import { epubOpening } from './doc-imports'
import { libraryRows } from './pdf-highlights'
import { assetsDir } from './pictures'
import { meets } from './needs'
import { caps, shaped } from './understand'
import type { ReadingStore } from './reading-store'
import type { LibraryRow } from './reading-words'

/**
 * A genre guessed for each book that has none of its own (the plan's step 6, docs/product/reader-plan.md; the owner, 7 Dec:
 * "perhaps with a.i generated metadata and genre so we can sort filter and group into collections"). With Settings'
 * “Suggest a genre for books” on, Hal AI reads a book's title, author and first pages on this Mac and names its genre,
 * once per book, in the background, a few books at a time. The guess is kept apart (`suggested_genre`), never over the
 * person's own; the Books page draws it as app-made, and one press takes it. With “Set the genre for me” on, the guess is
 * written as the book's own genre instead (marked as set by Hal AI, never over one the person gave; the owner, 16 Dec:
 * "does it itself if book / doc has no genre"), and guesses already waiting are taken too. Nothing is sent anywhere.
 *
 * Under test nothing is asked, unless the run stands Hal AI in (HALIGTREE_QA_CAPS=ai): then every book is answered with
 * HALIGTREE_QA_GENRE, so a probe never waits on a model.
 */

const ASK = 'You name the genre of a book from its title, its author and its opening words, as a reader would shelve it. Give a short name of one to three words, the first capitalised, such as Gothic novel, Philosophy, Poetry, Science fiction, History, Memoir, Mystery. Say whether you are sure: if the words are too few or too unclear to tell, you are not.'
const SHAPE = {
  type: 'object' as const, properties: [
    { name: 'genre', type: 'string' as const, description: 'The genre, one to three words, the first capitalised' },
    { name: 'sure', type: 'string' as const, choices: ['yes', 'no'], description: 'yes only when the title, author and words make the genre plain' }
  ]
}
/** Books asked about before the shelf is told: a few at a time, so the page fills in steps, never per book. */
const BATCH = 3
/** The opening words read: enough to tell a novel from a treatise, little enough to be quick. */
const OPENING = 3000

/** Settings' “Set the genre for me”: a guess is written as the book's genre, not offered. */
const forMe = (): boolean => process.platform === 'darwin' && genresForMeOn()
/** Settings' “Suggest a genre for books”, for the shelf: off, no guess is shown and no collection offered. */
export const suggestingGenres = (): boolean => process.platform === 'darwin' && suggestGenresOn()
/** Either switch on: books with no genre are asked about. */
const on = (): boolean => suggestingGenres() || forMe()

/** A probe's stand-in for Hal AI: only when the run says so, never the person's. */
const standIn = (): boolean => process.env.HALIGTREE_QA_CAPS === 'ai'

/** The words of a book's first pages, or none when its file cannot be read: the title and author are still asked about. */
async function opening(src: string): Promise<string> {
  const file = /assets\/([a-f0-9]{64}\.(pdf|epub))$/i.exec(src)
  if (!file) return ''
  const path = join(assetsDir(), file[1])
  try {
    if (file[2].toLowerCase() === 'epub') return await epubOpening(path, OPENING)
    // A scanned book whose pages were read (pdf-text.ts) has its words in its read copy.
    const read = path.replace(/\.pdf$/i, '.read.pdf')
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
    const task = pdfjs.getDocument({ data: new Uint8Array(await readFile(existsSync(read) ? read : path)), verbosity: 0 })
    try {
      const pdf = await task.promise
      let out = ''
      for (let page = 1; page <= Math.min(pdf.numPages, 6) && out.length < OPENING; page++) {
        const content = await (await pdf.getPage(page)).getTextContent()
        out += ` ${content.items.map((item) => ('str' in item ? item.str : '')).join(' ')}`
      }
      return out.replace(/\s+/g, ' ').trim().slice(0, OPENING)
    } finally {
      await task.destroy()
    }
  } catch {
    return ''
  }
}

/** Hal AI's genre for one book; null when it was not sure; undefined when it gave no answer (busy, gone): asked again on a later run. */
async function guess(row: LibraryRow, genres: string[]): Promise<string | null | undefined> {
  const words = await opening(row.src)
  const prompt = [`Title: ${row.title}`, row.author ? `Author: ${row.author}` : '', genres.length ? `Genres this reader already uses (use one when it fits): ${genres.join(', ')}` : '', words ? `Opening words: ${words}` : ''].filter(Boolean).join('\n')
  const answer = await shaped<{ genre: string; sure: string }>(ASK, prompt, SHAPE, () => ({ genre: process.env.HALIGTREE_QA_GENRE || 'Stand-in genre', sure: 'yes' }))
  if ('error' in answer) return undefined
  if (answer.sure !== 'yes') return null
  const genre = String(answer.genre ?? '').replace(/\s+/g, ' ').trim()
  return genre && genre.split(' ').length <= 4 ? genre : null
}

/** The Books page's keeping (reading-shelf.ts `reading`), handed in so the two files do not import each other. */
let store: () => ReadingStore = () => {
  throw new Error('registerGenreSuggestions first')
}
/** The genres the person gave their books, any book: offered to Hal AI so it says "Gothic" where they do. */
const known = (): string[] => (database().prepare('select distinct genre from reading_kept where genre is not null order by genre').all() as { genre: string }[]).map((one) => one.genre).slice(0, 40)

let running = false
/** Every book not yet asked about, a few at a time, until none is left or the switch is turned off. One run at a time. */
async function suggestAll(): Promise<void> {
  if (running || !on() || (process.env.HALIGTREE_QA_AWAY && !standIn())) return
  running = true
  try {
    // Guesses already waiting become the books' genres the moment “Set the genre for me” is on.
    if (forMe() && store().adoptGuesses()) changed()
    if (!standIn() && !meets(await caps(), 'ai')) return
    const list = store().unasked(await libraryRows())
    for (let at = 0; at < list.length && on(); at += BATCH) {
      const genres = known()
      let done = 0
      for (const row of list.slice(at, at + BATCH)) {
        const said = await guess(row, genres)
        // No answer at all: the rest wait for a later run rather than each failing in turn. A change is said only when
        // a book was answered, so the shelf read it starts never begins a failing run again with nothing gained.
        if (said === undefined) return void (done && changed())
        if (forMe()) store().setByApp(row.src, said)
        else store().suggest(row.src, said)
        done++
      }
      changed()
    }
  } finally {
    running = false
  }
}

/**
 * Starts the guessing when the switch is turned on (haligtree.ts settings:set). Otherwise the shelf's first read starts
 * it (`suggestForNew`), never the app's start, so opening the app costs nothing.
 */
export function registerGenreSuggestions(keeping: () => ReadingStore): void {
  store = keeping
  app.on('haligtree:suggest-genres' as 'ready', () => void suggestAll())
}

/** The shelf just read (reading-shelf.ts): a book with no genre never asked about (added since, or any on the first read) is guessed for in its turn. Reads only the rows in hand. */
export function suggestForNew(rows: LibraryRow[]): void {
  if (!running && on() && store().unasked(rows).length) void suggestAll()
}
