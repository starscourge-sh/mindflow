import { plural } from '../../../main/dates.ts'

/**
 * A book's length as its head says it. A PDF's pages are its own; an EPUB has none, only screens at the window's size
 * (a whole Gatsby said "2 pages" in a tall window, 16 Dec), so it says its chapters, and only when there are several.
 */
export const lengthOf = (epub: boolean, pages: number | null | undefined, chapters: number | null | undefined): string | null =>
  epub ? (chapters && chapters > 1 ? plural(chapters, 'chapter') : null) : pages ? plural(pages, 'page') : null

/** A strip of chapters is drawn only with more than one: one lone mark, "chapter 1 of 1" and its instructions said nothing. Empty: still being read, its room kept. */
export const stripDrawn = (chapters: unknown[] | undefined): boolean => chapters?.length !== 1
