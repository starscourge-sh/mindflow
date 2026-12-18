/**
 * The Books page's words and rules, pure so the window and the main process read the same ones: what a book's status is,
 * a genre, a year, a cover's main colour. What is kept about each book is in reading-store.ts.
 *
 * "Reading" is this feature's word; "book" in the rest of the app means a notebook (books.ts), so nothing here says it.
 */

export type ReadingStatus = 'want' | 'reading' | 'finished'

/** One PDF or EPUB as the library (pdf:library) lists it, before anything on this page is added. */
export type LibraryRow = {
  src: string
  name: string
  title: string
  author: string
  pages: number | null
  page: number | null
  /** The page its ribbon lies on, laid by hand: where it opens. */
  ribbon: number | null
  readAt: string | null
  addedAt: string
  highlights: number
  gems: number
  bytes: number | null
  /** At your pace, the day you finish it (pace.ts); null until two days of reading say. */
  finishBy: string | null
  /** How many notes and gems hold it: such a book is not moved to the Bin. */
  held: number
}

export type ReadingEntry = LibraryRow & {
  format: 'pdf' | 'epub'
  /** Want, reading or finished; null when it was never opened and never marked: the page shows it as NEW. */
  status: ReadingStatus | null
  /** How far through, 0 to 1; 1 once finished; null when its page count is not known yet. */
  progress: number | null
  /** When it was marked finished, or last read when it was read to its last page; null while it is not finished. */
  finishedAt: string | null
  /** Typed by the person, or written by Hal AI with Settings' “Set the genre for me” on (`genreByApp`). */
  genre: string | null
  /** The genre was written by Hal AI, not the person: the Books page marks it so until they give their own. */
  genreByApp: boolean
  /**
   * Hal AI's guess at its genre, for a book with none of its own (reading-genres.ts, Settings' “Suggest a genre for books”):
   * kept in its own place and drawn as app-made, never written over `genre`; taken, it becomes `genre`. Null with the switch off.
   */
  suggestedGenre: string | null
  year: number | null
  /** The year's decade: 1850 for 1857; null with no year. */
  decade: number | null
  originalTitle: string | null
  /** The ids of the collections it stands in, in the order the collections are listed. A book in a collection is not hidden elsewhere. */
  collections: string[]
}

export type ReadingCollection = { id: string; name: string; /** Books in it that the library still holds. */ count: number; position: number }
export type ReadingGenre = { name: string; count: number }
/**
 * A collection the app offers to make, once: three or more books that Hal AI guessed share a genre, and no collection
 * of the person's holds them all. `key` is the genre in lower case, kept once the offer is taken or put aside.
 */
export type GenreOffer = { key: string; genre: string; /** "gothic novels": what the offer calls them. */ plural: string; srcs: string[] }
export type ReadingShelf = { entries: ReadingEntry[]; collections: ReadingCollection[]; genres: ReadingGenre[]; /** Only with Settings' “Suggest a genre for books” on. */ offers: GenreOffer[] }

export const STATUSES: readonly ReadingStatus[] = ['want', 'reading', 'finished']


/** The person's word on a book, when it still counts: null once the book was read after it was given (for "want to read" and "finished"). */
export const wordInForce = (kept: ReadingStatus | null, keptAt: string | null, readAt: string | null): ReadingStatus | null =>
  kept && !(kept !== 'reading' && keptAt && readAt && readAt > keptAt) ? kept : null

/**
 * What it is today: the person's word if they gave one, else read from where they are in it. A word given before the
 * last time it was read no longer counts for "want to read" or "finished": opening a book you wanted to read is reading it,
 * and reading a finished book again is reading it.
 */
export function statusOf(kept: ReadingStatus | null, keptAt: string | null, page: number | null, pages: number | null, readAt: string | null): ReadingStatus | null {
  if (wordInForce(kept, keptAt, readAt)) return kept
  if (page && pages && page >= pages) return 'finished'
  return page ? 'reading' : null
}

export const decadeOf = (year: number | null): number | null => (year === null ? null : Math.floor(year / 10) * 10)

/** Words typed into a field, made tidy: one space between words, nothing at the ends, cut at `most`; nothing typed is null. */
export function tidy(text: unknown, most = 80): string | null {
  if (typeof text !== 'string') return null
  const one = text.replace(/\s+/g, ' ').trim().slice(0, most).trim()
  return one || null
}

/** A genre typed as "novel" when "Novel" is already kept is the kept one, so one genre is never two chips. */
export const matchGenre = (typed: string, known: readonly string[]): string => known.find((one) => one.toLowerCase() === typed.toLowerCase()) ?? typed

/** A year the person typed: a whole number from 3000 BC (negative) to 2100, never 0; anything else is no year. */
export function yearOf(value: unknown): number | null {
  const n = typeof value === 'string' && /^\s*-?\d{1,4}\s*$/.test(value) ? Number(value) : value
  return typeof n === 'number' && Number.isInteger(n) && n !== 0 && n >= -3000 && n <= 2100 ? n : null
}


/** Words that already name one kind of book, made plural as they are ("Gothic novel": "gothic novels"); any other genre is "<genre> books". */
const KINDS = /(?:^|\s)(novel|novella|story|tale|essay|poem|play|memoir|biography|autobiography|romance|thriller|western|epic|saga|fable|myth|diary|letter|treatise|sermon|lecture|textbook|manual|guide|cookbook)$/i
export function pluralGenre(genre: string): string {
  const low = genre.trim().toLowerCase()
  const kind = KINDS.exec(low)?.[1]
  if (!kind) return `${low} books`
  const many = /(y)$/.test(kind) && !/(ay|ey|oy)$/.test(kind) ? `${kind.slice(0, -1)}ies` : /(ch|sh|s|x)$/.test(kind) ? `${kind}es` : `${kind}s`
  return low.slice(0, low.length - kind.length) + many
}

/**
 * The collections worth offering: books with a guess and no genre of their own, grouped by the guess (any capitals), three
 * or more to a group, where no one collection already holds them all and the offer was never taken or put aside (`done`).
 * The largest group first.
 */
export function genreOffers(entries: readonly ReadingEntry[], done: ReadonlySet<string>): GenreOffer[] {
  const groups = new Map<string, ReadingEntry[]>()
  for (const one of entries) {
    if (one.genre || !one.suggestedGenre) continue
    const key = one.suggestedGenre.toLowerCase()
    ;(groups.get(key) ?? groups.set(key, []).get(key)!).push(one)
  }
  return [...groups]
    .filter(([key, list]) => list.length >= 3 && !done.has(key) && !list[0].collections.some((id) => list.every((one) => one.collections.includes(id))))
    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
    .map(([key, list]) => ({ key, genre: list[0].suggestedGenre!, plural: pluralGenre(list[0].suggestedGenre!), srcs: list.map((one) => one.src) }))
}
