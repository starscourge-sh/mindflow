import type { DatabaseSync } from 'node:sqlite'
import { cleanTitle } from './clean-title.ts'
import { AUDIO_ENDS, PICTURE_ENDS, VIDEO_ENDS, type MediaKind } from './media-words.ts'

/**
 * What search finds besides notes: the PDFs kept in them, articles kept from
 * the web, files added to Media and the works a note cites. Each is a read of
 * the book and nothing else (no Electron in it), so the reading thread
 * (reader.ts) lists them as main does.
 */

/** A PDF's own title, as the reader read it out of the file: what search finds it by. */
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
 * A book's name as the shelf, Home and search say it: the title read out of the file, else its file name made readable.
 * The Bin says it so too: there it was the raw file name ("Ten Caesars ... (z-library.sk, 1lib.sk).pdf"), a different
 * thing from the book just moved there (the owner, 12 Dec: "something inconsistent about deletions of books").
 */
export const bookTitle = (db: DatabaseSync, src: string, name: string): string =>
  (db.prepare('select title from pdf_titles where src = ?').get(src) as { title: string } | undefined)?.title ??
  (cleanTitle(name.replace(BOOK_END, '')) || name.replace(BOOK_END, '') || 'PDF')

/** The PDFs added with no note, as search and the shelf take them. */
export const addedPdfs = (db: DatabaseSync): AddedRow[] => addedRows(db).filter((one) => kindByEnd(one.src) === 'pdf')

/**
 * Every PDF kept in a note or gem or added to Media, once each, as search lists it: found by
 * its title (once read) and the name it arrived under, opened in the reader.
 * Its id is the reader's own address for it, `src|name`.
 */
export function pdfsToFind(db: DatabaseSync): Found<'pdf'>[] {
  const titles = new Map((db.prepare('select src, title from pdf_titles').all() as { src: string; title: string }[]).map((one) => [one.src, one.title]))
  const rows = db.prepare(`select body, captured_at as at from captures where status != 'discarded' and body like '%"attachment"%' and (body like '%.pdf%' or body like '%.epub%')
    union all select body, created_at from nuggets where binned_at is null and tier not in ('card', 'deck') and body like '%"attachment"%' and (body like '%.pdf%' or body like '%.epub%')`).all() as { body: string; at: string }[]
  const found = new Map<string, Found<'pdf'>>()
  // The notes and gems each book is in, by their place in `rows`: one that holds it twice counts once.
  const holders = new Map<string, Set<number>>()
  let holder = 0
  type Node = { type?: string; attrs?: Record<string, unknown>; content?: Node[] }
  const walk = (node: Node | null | undefined, at: string): void => {
    if (!node || typeof node !== 'object') return
    const src = String(node.attrs?.src ?? ''), name = String(node.attrs?.name ?? '')
    const pdf = node.type === 'attachment' && /^(haligtree|mindflow):\/\/assets\//.test(src) && (BOOK_END.test(name) || BOOK_END.test(src))
    if (pdf) holders.set(src, (holders.get(src) ?? new Set()).add(holder))
    // One PDF kept under two names is found by either.
    const known = pdf ? found.get(src) : undefined
    if (known && name) known.text += ` ${name.toLowerCase()}`
    else if (pdf) {
      const title = titles.get(src) ?? (cleanTitle(name.replace(BOOK_END, '')) || name.replace(BOOK_END, '') || 'PDF')
      found.set(src, { type: 'pdf', id: `${src}|${name}`, number: null, kind: 'pdf', status: 'open', source: '', attribution: null, label: title, capturedAt: at, text: `${title} ${name}`.toLowerCase() })
    }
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
  // Added to Media with no note: a book on the shelf all the same. Its name there is the name it came under.
  for (const one of addedPdfs(db)) {
    const known = found.get(one.src)
    if (known) {
      known.id = `${one.src}|${one.name}`
      if (one.at > known.capturedAt) known.capturedAt = one.at
      continue
    }
    const title = titles.get(one.src) ?? (cleanTitle(one.name.replace(BOOK_END, '')) || one.name.replace(BOOK_END, '') || 'PDF')
    found.set(one.src, { type: 'pdf', id: `${one.src}|${one.name}`, number: null, kind: 'pdf', status: 'open', source: '', attribution: null, label: title, capturedAt: one.at, text: `${title} ${one.name}`.toLowerCase() })
  }
  // A book is found by who wrote it too (the Books page's "Find by title or author"): the author the reader read from the file.
  try {
    for (const row of db.prepare("select src, author from pdf_covers where author != ''").all() as { src: string; author: string }[]) {
      const one = found.get(row.src)
      if (one) one.text += ` ${row.author.toLowerCase()}`
    }
  } catch {
    // No covers kept yet in a book that never opened the reader: no authors to add.
  }
  // A book a note holds stays out of the Bin (media.ts `media:bin`): its menu says so instead of offering it (book-menu.tsx).
  for (const [src, notes] of holders) { const one = found.get(src); if (one) one.held = notes.size }
  return [...found.values()]
}

/**
 * What a highlight's book or page is called, as the app names it everywhere else: a PDF's or EPUB's own title once the
 * reader read it, else the name it came under (in Files or a note), never the stored file's name, which is its hash
 * ("F4a5af44…", item 114's sweep); a kept page by its title. Each src read once per namer.
 */
export function bookNamer(db: DatabaseSync): (src: string) => string {
  const known = new Map<string, string>()
  const one = <T>(sql: string, ...args: string[]): T | undefined => {
    try { return db.prepare(sql).get(...args) as T | undefined } catch { return undefined }
  }
  const nameIn = (src: string): string => {
    const row = one<{ body: string }>(`select body from captures where status != 'discarded' and instr(body, ?) > 0 and body like '%"attachment"%'
      union all select body from nuggets where binned_at is null and instr(body, ?) > 0 and body like '%"attachment"%' limit 1`, src, src)
    let found = ''
    type Node = { type?: string; attrs?: Record<string, unknown>; content?: Node[] }
    const walk = (node: Node | null | undefined): void => {
      if (found || !node || typeof node !== 'object') return
      if (node.type === 'attachment' && node.attrs?.src === src && node.attrs?.name) found = String(node.attrs.name)
      node.content?.forEach(walk)
    }
    try { walk(JSON.parse(row?.body ?? 'null') as Node) } catch { /* A body kept as Markdown holds no file block. */ }
    return found
  }
  return (src) => {
    const kept = known.get(src)
    if (kept !== undefined) return kept
    let name: string
    if (BOOK_END.test(src)) {
      const file = one<{ title: string }>('select title from pdf_titles where src = ?', src)?.title
        || one<{ name: string }>('select name from media_added where src = ?', src)?.name || nameIn(src)
      name = file ? cleanTitle(file.replace(BOOK_END, '')) || file.replace(BOOK_END, '') : /\.epub$/i.test(src) ? 'An EPUB' : 'A PDF'
    } else name = one<{ title: string }>('select title from web_articles where href = ?', src)?.title || 'A page'
    known.set(src, name)
    return name
  }
}

/**
 * Words highlighted in a PDF, an EPUB or a kept article, as ⌘K lists them (item 114: "xylophone harvest", highlighted
 * and saved, was "Nothing called that yet"): found by the words and the note on them, named by the book they are in
 * and the page, opened there with the mark shown. One that made a gem is found as that gem, so not twice.
 */
export function highlightsToFind(db: DatabaseSync): (Found<'highlight'> & { raw: string })[] {
  let rows: { id: string; src: string; page: number; quote: string; note: string | null; at: string }[]
  try {
    rows = db.prepare(`select id, src, page, quote, note, created_at as at from pdf_highlights
      where gem_id is null or gem_id not in (select id from nuggets where binned_at is null)`).all() as typeof rows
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
    const label = one.name.replace(/\.[^.]+$/, '') || one.name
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
