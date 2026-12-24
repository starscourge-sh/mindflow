import { BrowserWindow, dialog, ipcMain } from 'electron'

import { LABEL, changed, database } from './captures'
import { personKey } from './names'
import { fetchOutside, unreached } from './outside'
import { doiIn, isbnIn } from './cite-ids'
import { fromExport, readZotero, type ZoteroRead } from './zotero'
import { barcodesIn } from './understand'

/**
 * Works a note cites: a book or an article, found by its DOI (Crossref) or its
 * ISBN (Open Library), or written in by hand. A work is a source page (a
 * "where", field 'medium') named by its title, with its authors, year,
 * publisher and DOI or ISBN beside it. A citation in a note keeps a copy of
 * them, so the note reads the same offline.
 */

export type Work = { title: string; authors: string; year: string; publisher: string; doi: string; isbn: string; url: string; what: string }
export type LookupResult = { work: Work } | { error: 'offline' | 'failed' | 'missing' | 'not-an-id' }
/** A lookup that did not answer: offline only when this Mac is. */
const lost = (): LookupResult => ({ error: 'failed' in unreached() ? 'failed' : 'offline' })
export type Citer = { type: string; id: string; title: string; kind: string; private?: boolean }

const AGENT = 'Haligtree (a commonplace book app)'
const EMPTY: Work = { title: '', authors: '', year: '', publisher: '', doi: '', isbn: '', url: '', what: '' }

/**
 * Where the lookups go. A test run never goes out: it asks the probe's own
 * server (HALIGTREE_QA_CITE), or with none is offline.
 */
function base(which: 'crossref' | 'openlibrary'): string | null {
  if (process.env.HALIGTREE_QA_AWAY !== undefined) return process.env.HALIGTREE_QA_CITE ? `${process.env.HALIGTREE_QA_CITE}/${which}` : null
  return which === 'crossref' ? 'https://api.crossref.org' : 'https://openlibrary.org'
}

async function get(url: string): Promise<Response> {
  const init = { signal: AbortSignal.timeout(8000), headers: { 'User-Agent': AGENT, Accept: 'application/json' } }
  return url.startsWith('http://127.0.0.1') ? fetch(url, init) : fetchOutside(url, init)
}

async function byDoi(doi: string): Promise<LookupResult> {
  const at = base('crossref')
  if (!at) return { error: 'offline' }
  try {
    const response = await get(`${at}/works/${encodeURIComponent(doi)}`)
    if (response.status === 404) return { error: 'missing' }
    if (!response.ok) return lost()
    const { message: one } = (await response.json()) as { message: { title?: string[]; author?: { given?: string; family?: string; name?: string }[]; issued?: { 'date-parts'?: number[][] }; publisher?: string; 'container-title'?: string[]; type?: string } }
    const title = one.title?.[0]?.trim()
    if (!title) return { error: 'missing' }
    const authors = (one.author ?? []).map((who) => who.name ?? [who.given, who.family].filter(Boolean).join(' ')).filter(Boolean).join('; ')
    const journal = one['container-title']?.[0]?.trim()
    return { work: { ...EMPTY, title, authors, year: String(one.issued?.['date-parts']?.[0]?.[0] ?? ''), publisher: journal || one.publisher || '', doi, url: `https://doi.org/${doi}`, what: one.type === 'journal-article' ? 'Article' : one.type?.startsWith('book') ? 'Book' : '' } }
  } catch {
    return lost()
  }
}

async function byIsbn(isbn: string): Promise<LookupResult> {
  const at = base('openlibrary')
  if (!at) return { error: 'offline' }
  try {
    const response = await get(`${at}/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`)
    if (!response.ok) return lost()
    const found = ((await response.json()) as Record<string, { title?: string; authors?: { name?: string }[]; publishers?: { name?: string }[]; publish_date?: string; url?: string }>)[`ISBN:${isbn}`]
    if (!found?.title) return { error: 'missing' }
    return { work: { ...EMPTY, title: found.title, authors: (found.authors ?? []).map((who) => who.name ?? '').filter(Boolean).join('; '), year: /\d{4}/.exec(found.publish_date ?? '')?.[0] ?? '', publisher: found.publishers?.[0]?.name ?? '', isbn, url: found.url ?? '', what: 'Book' } }
  } catch {
    return lost()
  }
}

/**
 * A book from a picture of its barcode (item 62; a photo of the back, or a frame from the iPhone's camera): the codes in it
 * read by Vision, the ISBN picked from them, and the book looked up as any ISBN is. Every Mac; never throws. A book's code
 * is an EAN-13 starting 978 or 979, which is its ISBN-13 itself; the little add-on code beside it (price, year) is let go.
 * Each way it can fail is named: the picture, no code in it, a code that is not a book's, the lookup (with the ISBN, so
 * the person can fill the book in by hand).
 */
export type BarcodeResult = LookupResult | { error: 'unreadable'; why: string } | { error: 'no-code' } | { error: 'not-a-book'; code: string } | { error: 'offline' | 'failed' | 'missing' | 'not-an-id'; isbn: string }
export async function fromBarcode(path: string): Promise<BarcodeResult> {
  const read = await barcodesIn(path)
  if ('error' in read) return { error: 'unreadable', why: read.error }
  if (!read.codes.length) return { error: 'no-code' }
  const isbn = read.codes.map((one) => (/^97[89]\d{10}$/.test(one.text) ? isbnIn(one.text) : null)).find(Boolean)
  if (!isbn) return { error: 'not-a-book', code: read.codes[0].text }
  const found = await byIsbn(isbn)
  return 'work' in found ? found : { error: found.error, isbn }
}

const clean = (work: unknown): Work | null => {
  if (!work || typeof work !== 'object') return null
  const out = { ...EMPTY }
  for (const key of Object.keys(EMPTY) as (keyof Work)[]) {
    const value = (work as Record<string, unknown>)[key]
    if (typeof value === 'string') out[key] = value.trim().slice(0, 400)
  }
  return out.title ? out : null
}

/** A work kept as a source page by its title ("medium" in Sources), its facts filled in where it had none: its key, or null with no title. */
export function keepWork(given: unknown): { key: string; work: Work } | null {
  const work = clean(given)
  if (!work) return null
  const key = personKey(work.title)
  database().prepare(`insert into source_pages (field, key, name, thoughts, what, born, authors, publisher, doi, isbn, url, updated_at) values ('medium', ?, ?, '', ?, ?, ?, ?, ?, ?, ?, ?)
    on conflict(field, key) do update set what = coalesce(nullif(excluded.what, ''), what), born = coalesce(nullif(excluded.born, ''), born), authors = coalesce(nullif(excluded.authors, ''), authors),
    publisher = coalesce(nullif(excluded.publisher, ''), publisher), doi = coalesce(nullif(excluded.doi, ''), doi), isbn = coalesce(nullif(excluded.isbn, ''), isbn), url = coalesce(nullif(excluded.url, ''), url), updated_at = excluded.updated_at`)
    .run(key, work.title, work.what, work.year, work.authors, work.publisher, work.doi, work.isbn, work.url, new Date().toISOString())
  return { key, work }
}

export function registerCite(): void {
  const db = database()
  const had = new Set((db.prepare('pragma table_info(source_pages)').all() as { name: string }[]).map((one) => one.name))
  for (const column of ['authors', 'publisher', 'doi', 'isbn', 'url']) if (!had.has(column)) db.exec(`alter table source_pages add column ${column} text not null default ''`)

  // A book from a picture of its barcode: the picture picked here (or given, by the iPhone's camera, iphone.ts).
  ipcMain.handle('haligtree:cite:barcode', async (event, given: unknown): Promise<BarcodeResult | null> => {
    if (typeof given === 'string') return fromBarcode(given)
    const owner = BrowserWindow.fromWebContents(event.sender)
    const options: Electron.OpenDialogOptions = { title: 'A picture of the book’s barcode', properties: ['openFile'], filters: [{ name: 'Pictures', extensions: ['jpg', 'jpeg', 'png', 'heic', 'tif', 'tiff', 'webp', 'gif'] }] }
    const picked = await (owner ? dialog.showOpenDialog(owner, options) : dialog.showOpenDialog(options))
    return picked.canceled || !picked.filePaths[0] ? null : fromBarcode(picked.filePaths[0])
  })
  ipcMain.handle('haligtree:cite:lookup', async (_event, text: unknown): Promise<LookupResult> => {
    if (typeof text !== 'string') return { error: 'not-an-id' }
    const doi = doiIn(text)
    if (doi) return byDoi(doi)
    const isbn = isbnIn(text)
    if (isbn) return byIsbn(isbn)
    return { error: 'not-an-id' }
  })

  const works = (): Work[] =>
    (db.prepare("select name as title, authors, born as year, publisher, doi, isbn, url, what from source_pages where field = 'medium' order by updated_at desc").all() as Work[])

  ipcMain.handle('haligtree:works', (): Work[] => works())

  /** A work kept as a source page by its title; its facts set, its thoughts left as they were. */
  ipcMain.handle('haligtree:work:save', (_event, given: unknown): Work | null => {
    const kept = keepWork(given)
    if (!kept) return null
    changed()
    return works().find((one) => personKey(one.title) === kept.key) ?? kept.work
  })

  /**
   * Works brought in from Zotero (zotero.ts): your library as it is (`library`), or a file Better BibTeX exported
   * (`file`, picked here). Each kept as a source page by its title, as a work looked up is; one already kept gains
   * the facts it lacked. Says how many came in and how many were new, or what stood in the way.
   */
  ipcMain.handle('haligtree:cite:zotero', async (_event, how: unknown): Promise<{ count: number; fresh: number; from: string } | { error: string } | null> => {
    let read: ZoteroRead
    if (how === 'file') {
      const picked = await dialog.showOpenDialog({ title: 'A Better BibTeX export', buttonLabel: 'Bring in', properties: ['openFile'], filters: [{ name: 'Better BibTeX or CSL JSON', extensions: ['bib', 'json'] }] })
      if (picked.canceled || !picked.filePaths[0]) return null
      read = await fromExport(picked.filePaths[0])
    } else read = await readZotero()
    if ('error' in read) return read
    const had = new Set(works().map((one) => personKey(one.title)))
    const found = read.works.map(clean).filter((one): one is Work => !!one)
    db.exec('begin')
    try {
      for (const work of found) keepWork(work)
      db.exec('commit')
    } catch (error) {
      db.exec('rollback')
      return { error: `Could not keep the works: ${(error as Error).message}` }
    }
    changed()
    return { count: found.length, fresh: found.filter((one) => !had.has(personKey(one.title))).length, from: read.from }
  })

  /** The notes that cite a work, read from the citations in their words. */
  ipcMain.handle('haligtree:work:citers', (_event, title: unknown): Citer[] => {
    if (typeof title !== 'string' || !personKey(title)) return []
    const key = personKey(title)
    const rows = [
      ...db.prepare(`select 'capture' as type, id, kind, ${LABEL} as label, body, private from captures where status != 'discarded' and body like '%"citation"%'`).all(),
      ...db.prepare(`select tier as type, id, kind, gem_name(title, body) as label, body, private from nuggets where binned_at is null and body like '%"citation"%'`).all()
    ] as { type: string; id: string; kind: string; label: string; body: string; private: number }[]
    const cites = (node: unknown): boolean => {
      if (!node || typeof node !== 'object') return false
      const one = node as { type?: string; attrs?: { work?: string }; content?: unknown[] }
      if (one.type === 'citation' && personKey(one.attrs?.work ?? '') === key) return true
      return Array.isArray(one.content) && one.content.some(cites)
    }
    return rows.filter((row) => {
      try {
        return cites(JSON.parse(row.body))
      } catch {
        return false
      }
    }).map(({ type, id, kind, label, private: held }) => ({ type, id, kind, title: label || 'Untitled', private: !!held }))
  })
}
