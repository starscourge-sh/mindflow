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
  /** Typed by the person. */
  genre: string | null
  /** Step 6 (the on-Mac model's suggestion, drawn as app-made): kept in its own place, never written over `genre`. Nothing fills it yet. */
  suggestedGenre: string | null
  year: number | null
  /** The year's decade: 1850 for 1857; null with no year. */
  decade: number | null
  originalTitle: string | null
  /** Kept on the Shelf's top row by the person. */
  pinned: boolean
  /** The cover's main colour as "#rrggbb", for its spine; null for a book with no cover or while its cover is not read yet (see `spineChecked`). */
  spine: string | null
  /** True once the cover was looked at: a null `spine` then means "no cover", a plain spine. */
  spineChecked: boolean
  /** The ids of the collections it stands in, in the order the collections are listed. A book in a collection is not hidden elsewhere. */
  collections: string[]
}

export type ReadingCollection = { id: string; name: string; /** Books in it that the library still holds. */ count: number; position: number }
export type ReadingGenre = { name: string; count: number }
export type ReadingShelf = { entries: ReadingEntry[]; collections: ReadingCollection[]; genres: ReadingGenre[] }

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

/**
 * A cover's main colour for its spine, from its pixels (RGBA, a small picture is enough). The colour that most of
 * the picture's strength sits in: colourful pixels count for more than grey ones, and the white of a page or the
 * black of a frame count for little, so a cream cover with a red band gives the red, and a plain cream cover gives cream.
 * Null for no pixels.
 */
export function spineColour(rgba: ArrayLike<number>): string | null {
  const buckets = new Map<number, { weight: number; r: number; g: number; b: number }>()
  for (let at = 0; at + 3 < rgba.length; at += 4) {
    const [r, g, b, a] = [rgba[at], rgba[at + 1], rgba[at + 2], rgba[at + 3]]
    if (a < 128) continue
    const high = Math.max(r, g, b)
    const low = Math.min(r, g, b)
    const saturation = high === 0 ? 0 : (high - low) / high
    // Paper white and frame black are the cover's edges, not its colour.
    const edge = low >= 235 || high <= 30
    const weight = (edge ? 0.05 : 1) + (edge ? 0 : saturation * 3)
    const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5)
    const bucket = buckets.get(key) ?? { weight: 0, r: 0, g: 0, b: 0 }
    bucket.weight += weight
    bucket.r += r * weight
    bucket.g += g * weight
    bucket.b += b * weight
    buckets.set(key, bucket)
  }
  let best: { weight: number; r: number; g: number; b: number } | null = null
  for (const one of buckets.values()) if (!best || one.weight > best.weight) best = one
  if (!best || best.weight === 0) return null
  const hex = (n: number): string => Math.round(n / best!.weight).toString(16).padStart(2, '0')
  return `#${hex(best.r)}${hex(best.g)}${hex(best.b)}`
}
