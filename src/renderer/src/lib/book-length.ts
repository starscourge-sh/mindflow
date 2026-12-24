import { plural } from '../../../main/dates.ts'

/** A book by its file's own kind: the code calls every one a pdf, and an EPUB read “PDF” in ⌘K, Recent and its tab. `at`: its address, or its id (`address|name`). */
export const bookSaid = (at: string): string => (/\.epub(\||$)/i.test(at) ? 'EPUB' : 'PDF')

/**
 * A book's length as its head says it. A PDF's pages are its own; an EPUB has none, only screens at the window's size
 * (a whole Gatsby said "2 pages" in a tall window, 16 Dec), so it says its chapters, and only when there are several.
 */
export const lengthOf = (epub: boolean, pages: number | null | undefined, chapters: number | null | undefined): string | null =>
  epub ? (chapters && chapters > 1 ? plural(chapters, 'chapter') : null) : pages ? plural(pages, 'page') : null

/** Below this many pages or chapters, a strip with nothing marked on it is only its two end ticks. */
export const SHORT_BOOK = 8

/**
 * Whether a book's strip is drawn. A book of one chapter draws none: one lone mark, "chapter 1 of 1" and its instructions
 * said nothing. A short book (under SHORT_BOOK pages or chapters) with nothing marked in it draws none either: the owner's
 * picture of a two-page book (16 Dec) showed two bare end ticks over "p. 1 ... p. 2" under "Taller strokes hold
 * highlights and notes", instructions for marks that were not there. Once something is marked, it is drawn. An EPUB's
 * chapters still being read (empty) keep the strip's room.
 */
export const stripDrawn = (chapters: unknown[] | undefined, pages: number, marked: boolean): boolean => {
  if (chapters && !chapters.length) return true
  const length = chapters ? chapters.length : pages
  return length > 1 && (marked || length >= SHORT_BOOK)
}
