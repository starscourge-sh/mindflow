import type { DatabaseSync } from 'node:sqlite'
import { bookName, cleanTitle } from './clean-title.ts'
import { soundName } from './sound-words.ts'
import { AUDIO_ENDS, PICTURE_ENDS, VIDEO_ENDS, type MediaKind } from './media-words.ts'

/**
 * What search finds besides notes: the PDFs kept in them, articles kept from
 * the web, files added to Media and the works a note cites. Each is a read of
 * the book and nothing else (no Electron in it), so the reading thread
 * (reader.ts) lists them as main does.
 */

/** The title written inside a file, as the reader read it out: what a PDF is called only where its file's name says nothing (bookName). */
export const PDF_TITLES = 'create table if not exists pdf_titles (src text primary key, title text not null)'
/** An article kept from the web: its words and pictures, read offline in the reader. */
export const WEB_ARTICLES = 'create table if not exists web_articles (id text primary key, href text unique not null, title text not null, byline text not null, site text not null, published text not null, html text not null, saved_at text not null)'
/** What Media was given with no note: the file is in the store; this says it belongs to the book. */
export const MEDIA_ADDED = 'create table if not exists media_added (src text primary key, name text not null, size integer not null, added_at text not null, binned_at text)'
/** The three made as the book opens, by main, its one writer: the reads below never make a table. */
export const makeFindTables = (db: DatabaseSync): void => db.exec(`${PDF_TITLES}; ${WEB_ARTICLES}; ${MEDIA_ADDED}`)

type Found<T extends string> = { type: T; id: string; number: null; kind: string; status: string; source: string; attribution: string | null; label: string; capturedAt: string; text: string; /** A book: how many notes and gems hold it. */ held?: number }

export type AddedRow = { src: string; name: string; size: number; at: string }
export const addedRows = (db: DatabaseSync): AddedRow[] => db.prepare('select src, name, size, added_at as at from media_added where binned_at is null').all() as AddedRow[]

const END_OF = /\.([a-z0-9]+)$/
/** What a stored file is by its ending alone, as an added file is known: anything not a picture, PDF, recording or video is a document. */
export const kindByEnd = (src: string): MediaKind => {
  const end = END_OF.exec(src)?.[1] ?? ''
  return end === 'gif' ? 'gif' : end === 'pdf' || end === 'epub' ? 'pdf' : AUDIO_ENDS.includes(end) ? 'audio' : PICTURE_ENDS.includes(end) ? 'picture' : VIDEO_ENDS.includes(end) ? 'video' : 'document'
}

/** A book the reader opens: a PDF, or an EPUB, which the Books page and search keep with the PDFs as one more book. */
export const BOOK_END = /\.(pdf|epub)$/i

/**
 * A book's name as the shelf, Home and search say it, kept under `name` (bookName): a PDF by its file's name, the title
 * read out of the file only when that name says nothing; an EPUB by its own title.
 * The Bin says it so too: there it was the raw file name ("Ten Caesars ... (z-library.sk, 1lib.sk).pdf"), a different
 * thing from the book just moved there (the owner, 12 Dec: "something inconsistent about deletions of books").
 */
export const bookTitle = (db: DatabaseSync, src: string, name: string): string =>
  bookName(src, name, (db.prepare('select title from pdf_titles where src = ?').get(src) as { title: string } | undefined)?.title)

/** The PDFs added with no note, as search and the shelf take them. */
export const addedPdfs = (db: DatabaseSync): AddedRow[] => addedRows(db).filter((one) => kindByEnd(one.src) === 'pdf')

/** A book on the shelf: one per file, called by the first name it came under, with every name it was kept under. */
type Book = Found<'pdf'> & { /** Each name it was kept under, the first first, and when it first came under it. */ names: { name: string; at: string }[]; /** Who wrote it, as the reader read it from the file, in lower case. */ author: string }

/**
 * Every PDF kept in a note or gem or added to Media, once each, as the shelf takes it: called by the first name it came
 * under (bookName), opened in the reader. Its id is the reader's own address for it, `src|name`.
 */
export function pdfsToFind(db: DatabaseSync): Book[] {
  const titles = new Map((db.prepare('select src, title from pdf_titles').all() as { src: string; title: string }[]).map((one) => [one.src, one.title]))
  // Oldest first, so a book is called by the name it first came under.
  const rows = db.prepare(`select body, captured_at as at from captures where status != 'discarded' and body like '%"attachment"%' and (body like '%.pdf%' or body like '%.epub%')
    union all select body, created_at from nuggets where binned_at is null and tier not in ('card', 'deck') and body like '%"attachment"%' and (body like '%.pdf%' or body like '%.epub%') order by at`).all() as { body: string; at: string }[]
  // Each file, with every name it was kept under and when it first came under it.
  const met = new Map<string, Map<string, string>>()
  const meet = (src: string, name: string, at: string): void => {
    const names = met.get(src) ?? met.set(src, new Map()).get(src)!
    if (!names.has(name) || at < names.get(name)!) names.set(name, at)
  }
  // The notes and gems each book is in, by their place in `rows`: one that holds it twice counts once.
  const holders = new Map<string, Set<number>>()
  let holder = 0
  type Node = { type?: string; attrs?: Record<string, unknown>; content?: Node[] }
  const walk = (node: Node | null | undefined, at: string): void => {
    if (!node || typeof node !== 'object') return
    const src = String(node.attrs?.src ?? ''), name = String(node.attrs?.name ?? '')
    const pdf = node.type === 'attachment' && /^(haligtree|mindflow):\/\/assets\//.test(src) && (BOOK_END.test(name) || BOOK_END.test(src))
    if (pdf) (holders.set(src, (holders.get(src) ?? new Set()).add(holder)), meet(src, name, at))
    node.content?.forEach((one) => walk(one, at))
  }
  for (const row of rows) {
    holder++
    try {
      walk(JSON.parse(row.body) as Node, row.at)
    } catch {
      // A body kept as Markdown holds no PDF block.
    }
  }
  // Added to Media with no note: a book on the shelf all the same, under the name it came with there.
  for (const one of addedPdfs(db)) meet(one.src, one.name, one.at)
  // A book is found by who wrote it too (the Books page's "Find by title or author"): the author the reader read from the file.
  const authors = new Map<string, string>()
  try {
    for (const row of db.prepare("select src, author from pdf_covers where author != ''").all() as { src: string; author: string }[]) authors.set(row.src, row.author.toLowerCase())
  } catch {
    // No covers kept yet in a book that never opened the reader: no authors to add.
  }
  return [...met].map(([src, byName]) => {
    const names = [...byName].map(([name, at]) => ({ name, at })).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0))
    const first = names[0], label = bookName(src, first.name, titles.get(src))
    // A book a note holds stays out of the Bin (media.ts `media:bin`): its menu says so instead of offering it (book-menu.tsx).
    const held = holders.get(src)?.size
    const author = authors.get(src) ?? ''
    return { type: 'pdf', id: `${src}|${first.name}`, number: null, kind: 'pdf', status: 'open', source: '', attribution: null, label, capturedAt: first.at, text: [label, first.name, author].filter(Boolean).join(' ').toLowerCase(), names, author, ...(held ? { held } : {}) }
  })
}

/**
 * What search finds of the PDFs: each name a file was kept under, its own row called by that name (bookName), so one
 * file brought in as "The Probe Book.pdf" and again as "slash-book.pdf" is found and called by each where it was kept
 * under each, never by whichever name the reader read last.
 */
export const pdfCopiesToFind = (db: DatabaseSync): Found<'pdf'>[] => {
  const titles = new Map((db.prepare('select src, title from pdf_titles').all() as { src: string; title: string }[]).map((one) => [one.src, one.title]))
  return pdfsToFind(db).flatMap(({ names, author, ...book }) => {
    const src = book.id.slice(0, book.id.indexOf('|'))
    return names.map(({ name, at }) => {
      const label = bookName(src, name, titles.get(src))
      return { ...book, id: `${src}|${name}`, label, capturedAt: at, text: [label, name, author].filter(Boolean).join(' ').toLowerCase() }
    })
  })
}

/**
 * What a highlight's book or page is called, as the shelf calls it (bookName): the first name it came under (in Files
 * or a note), the title read out of the file only when that name says nothing, an EPUB by its own title; never the
 * stored file's name, which is its hash ("F4a5af44…", item 114's sweep); a kept page by its title. Each src read once per namer.
 */
export function bookNamer(db: DatabaseSync): (src: string) => string {
  const known = new Map<string, string>()
  const one = <T>(sql: string, ...args: string[]): T | undefined => {
    try { return db.prepare(sql).get(...args) as T | undefined } catch { return undefined }
  }
  // The note or gem that first kept it, and the name it is under there.
  const nameIn = (src: string): { name: string; at: string } => {
    const row = one<{ body: string; at: string }>(`select body, captured_at as at from captures where status != 'discarded' and instr(body, ?) > 0 and body like '%"attachment"%'
      union all select body, created_at from nuggets where binned_at is null and instr(body, ?) > 0 and body like '%"attachment"%' order by at limit 1`, src, src)
    let found = ''
    type Node = { type?: string; attrs?: Record<string, unknown>; content?: Node[] }
    const walk = (node: Node | null | undefined): void => {
      if (found || !node || typeof node !== 'object') return
      if (node.type === 'attachment' && node.attrs?.src === src && node.attrs?.name) found = String(node.attrs.name)
      node.content?.forEach(walk)
    }
    try { walk(JSON.parse(row?.body ?? 'null') as Node) } catch { /* A body kept as Markdown holds no file block. */ }
    return { name: found, at: row?.at ?? '' }
  }
  return (src) => {
    const kept = known.get(src)
    if (kept !== undefined) return kept
    let name: string
    if (BOOK_END.test(src)) {
      const title = one<{ title: string }>('select title from pdf_titles where src = ?', src)?.title
      const added = one<{ name: string; at: string }>('select name, added_at as at from media_added where src = ?', src)
      const inNote = nameIn(src)
      const file = added && (!inNote.name || added.at < inNote.at) ? added.name : inNote.name
      name = file || title ? bookName(src, file, title && (cleanTitle(title) || title)) : /\.epub$/i.test(src) ? 'An EPUB' : 'A PDF'
    } else name = one<{ title: string }>('select title from web_articles where href = ?', src)?.title || 'A page'
    known.set(src, name)
    return name
  }
}

/**
 * Words highlighted in a PDF, an EPUB or a kept article, as ⌘K lists them (item 114: "xylophone harvest", highlighted
 * and saved, was "Nothing called that yet"): found by the words and the note on them, named by the book they are in
 * and the page, opened there with the mark shown. One kept as a passage is found as that passage, so not twice.
 */
export function highlightsToFind(db: DatabaseSync): (Found<'highlight'> & { raw: string })[] {
  let rows: { id: string; src: string; page: number; quote: string; note: string | null; at: string }[]
  try {
    rows = db.prepare(`select id, src, page, quote, note, created_at as at from pdf_highlights
      where gem_id is null or gem_id not in (select id from captures where status != 'discarded')`).all() as typeof rows
  } catch {
    // A book from before highlights has no table of them yet.
    return []
  }
  if (!rows.length) return []
  const nameOf = bookNamer(db)
  return rows.map((one) => {
    const title = nameOf(one.src)
    const where = one.page > 0 && /\.pdf$/i.test(one.src) ? `${title}, p. ${one.page}` : title
    const raw = [one.quote, one.note ?? ''].join(' ').trim()
    return { type: 'highlight', id: one.id, number: null, kind: 'highlight', status: 'open', source: where, attribution: null, label: one.quote, capturedAt: one.at, text: `${raw} ${title}`.toLowerCase(), raw }
  })
}

/** Every kept article, as ⌘K lists it: found by its title, site and byline. */
export function articlesToFind(db: DatabaseSync): Found<'web'>[] {
  const rows = db.prepare('select href, title, byline, site, saved_at as at from web_articles').all() as { href: string; title: string; byline: string; site: string; at: string }[]
  // Its id is the reader's own address for it: the page's link.
  return rows.map((one) => ({ type: 'web', id: one.href, number: null, kind: 'web', status: 'open', source: one.site, attribution: one.site, label: one.title, capturedAt: one.at, text: `${one.title} ${one.site} ${one.byline}`.toLowerCase() }))
}

/**
 * Pictures and recordings added with no note, as search lists them: found by
 * name and, for a picture, by the words the Mac read in it, as any note's are.
 * (An added PDF is found as every PDF is, above.)
 */
export function mediaToFind(db: DatabaseSync, pictureWords: (src: unknown) => string): (Found<'media'> & { raw: string })[] {
  return addedRows(db).filter((one) => kindByEnd(one.src) !== 'pdf').map((one) => {
    const label = kindByEnd(one.src) === 'audio' ? soundName(one.name) : one.name.replace(/\.[^.]+$/, '') || one.name
    const raw = `${label}${pictureWords(one.src)}`
    return { type: 'media', id: `${one.src}|${one.name}`, number: null, kind: kindByEnd(one.src) ?? 'picture', status: 'open', source: '', attribution: null, label, capturedAt: one.at, text: `${raw} ${one.name}`.toLowerCase(), raw }
  })
}

/** Works for ⌘K: found by title, author, DOI or ISBN; opened on their own page. */
export function worksToFind(db: DatabaseSync): (Found<'work'> & { raw: string })[] {
  const rows = db.prepare("select name, what, authors, born, doi, isbn, updated_at from source_pages where field = 'medium' and (authors != '' or doi != '' or isbn != '')").all() as { name: string; what: string; authors: string; born: string; doi: string; isbn: string; updated_at: string }[]
  return rows.map((one) => {
    const raw = [one.name, one.authors, one.doi, one.isbn].filter(Boolean).join(' ')
    // Its kind as its page says it ("Kind": a book, a podcast, a film), else a book by its ISBN, else a source: never
    // "Article" for every one (the review, 17 Dec: a book's preview in ⌘K said "Article").
    const kind = one.what.trim() || (one.isbn ? 'Book' : 'Source')
    return { type: 'work', id: one.name, number: null, kind, status: 'open', source: [one.authors.split(';').map((who) => who.trim()).join(', '), one.born].filter(Boolean).join(', '), attribution: null, label: one.name, capturedAt: one.updated_at, text: raw.toLowerCase(), raw }
  })
}

/**
 * What a link to a file points at, `pdf:` and the PDF's address or `web:`
 * and a kept article's link: its title and the reader's id for it, or
 * undefined when it is not one, or no longer kept. Any note can link to them.
 */
export function fileLink(db: DatabaseSync, link: string): { type: 'pdf' | 'web'; id: string; title: string } | undefined {
  const at = link.indexOf(':')
  const type = link.slice(0, at), id = link.slice(at + 1)
  if (type === 'pdf') {
    const found = pdfsToFind(db).find((one) => one.id.startsWith(`${id}|`))
    return found ? { type, id, title: found.label } : undefined
  }
  const article = type === 'web' ? articlesToFind(db).find((one) => one.id === id) : undefined
  return article ? { type: 'web', id, title: article.label } : undefined
}
