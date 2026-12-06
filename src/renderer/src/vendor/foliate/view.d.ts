/**
 * foliate-js 1.0.1 (MIT, John Factotum, https://github.com/johnfactotum/foliate-js), copied as published on npm. The
 * one change: fixed-layout.js no longer imports a polyfill for constructable style sheets, which Electron has.
 * These are the few parts of its `<foliate-view>` the EPUB reader uses.
 */

export type TocItem = { label: string; href: string; subitems?: TocItem[] }

export type Book = {
  metadata?: { title?: string | Record<string, string>; author?: unknown; language?: string | string[] }
  toc?: TocItem[]
  pageList?: TocItem[]
  sections: { id: string; linear?: string; size: number; cfi?: string }[]
  getCover?: () => Promise<Blob | null>
  /** The book's landmarks (its nav's, or an EPUB 2 guide's): `type` holds words such as "cover" or "toc". */
  landmarks?: { type: string[]; href: string }[]
  resolveHref?: (href: string) => { index: number } | null
}

export type Relocated = {
  fraction: number
  /** Counted by size (1,500 bytes a location), so the same at any window size. */
  location?: { current: number; next: number; total: number }
  /** Time left, in minutes of 1,600 bytes. */
  time?: { section: number; total: number }
  tocItem?: { label: string; href: string; id: number } | null
  pageItem?: { label: string } | null
  cfi: string
  range?: Range
  /** Why it moved: a turn ("page"), a jump ("navigation"), or "anchor", a re-layout that keeps the place (Haligtree's addition). */
  reason?: string
  section?: { current: number; total: number }
}

export type Paginator = HTMLElement & {
  setStyles(css: string): void
  getContents(): { doc: Document; index: number }[]
  heads?: HTMLElement[] | null
  feet?: HTMLElement[] | null
  columnCount?: number
  /** One spread's width, the spread in view (1 is the first: 0 and the last are blank) and the spreads in the chapter. */
  readonly size: number
  readonly page: number
  readonly pages: number
  goTo(target: { index: number; anchor?: (doc: Document) => unknown }): Promise<void>
  /** Haligtree: which sections start on a spread's right page (the book's pages packed two by two). */
  leadOf: (index: number) => number
  setLeads(leadOf: (index: number) => number): void
  /** Haligtree, scrolled: the first page's number of each chapter, for the marks at each page's foot; drawn again by remark(). */
  pageMarks: ((index: number) => number | undefined) | null
  remark(): void
  nudge(dy: number): void
  readonly viewSize: number
  /** Haligtree: how far one page reaches down the long page, scrolled (a sheet and the gap after it); paged, `size`. */
  readonly pitch: number
  /** Haligtree, scrolled: the sheets on screen, where the window draws them (for the reader's probe). */
  readonly sheetsShown: { left: number; top: number; width: number; height: number; page: number | null }[]
  next(distance?: number): Promise<void>
  prev(distance?: number): Promise<void>
  /** Haligtree: the spread on screen: its section, its place there, and what each half holds. */
  readonly spread: Spread
}

export type Spread = {
  index: number
  page: number
  spreads: number
  columns: number
  /** One blank column before the section: it starts on the right page. */
  lead: number
  /** Columns the section fills, its blank first one included. */
  slots: number
  /** The half that shows a neighbouring section's page. */
  side: 'left' | 'right' | null
  /** The book read as one long page, scrolled. */
  flow?: 'scrolled'
}

export type SearchHit = { cfi: string; excerpt: { pre: string; match: string; post: string } }
export type SearchStep = 'done' | { progress: number } | { label: string; subitems: SearchHit[] }

export class View extends HTMLElement {
  book: Book
  renderer: Paginator
  lastLocation: Relocated | null
  open(book: File | Blob | string): Promise<void>
  close(): void
  init(opts: { lastLocation?: string | null; showTextStart?: boolean }): Promise<void>
  goTo(target: string | number): Promise<unknown>
  goToFraction(fraction: number): Promise<void>
  goLeft(): Promise<void>
  goRight(): Promise<void>
  prev(distance?: number): Promise<void>
  next(distance?: number): Promise<void>
  getCFI(index: number, range: Range): string
  addAnnotation(annotation: { value: string; color?: string | null }): Promise<{ index: number; label: string } | undefined>
  deleteAnnotation(annotation: { value: string }): Promise<unknown>
  search(opts: { query: string; matchCase?: boolean; matchDiacritics?: boolean; matchWholeWords?: boolean }): AsyncGenerator<SearchStep>
  clearSearch(): void
  getSectionFractions(): number[]
}

export const makeBook: (file: File | Blob | string) => Promise<Book>
