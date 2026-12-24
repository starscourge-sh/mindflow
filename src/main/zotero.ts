import { copyFile, mkdtemp, readFile, rm, stat } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

import type { Work } from './cite'
import { cameOutIn } from './cite-style.ts'

/**
 * Your Zotero library read as works to cite, three ways, none paid and none online: Zotero's own local API while
 * Zotero is open (Zotero 7, “Allow other applications on this computer to communicate with Zotero” in its
 * Advanced settings), else a copy of its library file (~/Zotero/zotero.sqlite; Zotero keeps it locked while open, so
 * it is copied and the copy read), or a file Better BibTeX exported (Better CSL JSON or BibTeX). Never written to.
 */

const EMPTY: Work = { title: '', authors: '', year: '', publisher: '', doi: '', isbn: '', url: '', what: '' }
const yearIn = (date: string | undefined): string => /\d{4}/.exec(date ?? '')?.[0] ?? ''
const KINDS: Record<string, string> = { book: 'Book', bookSection: 'Book', journalArticle: 'Article', 'article-journal': 'Article', article: 'Article', thesis: 'Thesis', webpage: 'Web page', inbook: 'Book', incollection: 'Book', phdthesis: 'Thesis', mastersthesis: 'Thesis', 'chapter': 'Book' }
const person = (first = '', last = ''): string => (last ? (first ? `${last}, ${first}` : last) : first).trim()

export type ZoteroRead = { works: Work[]; from: 'zotero' | 'library' | 'file' } | { error: string }

/** Zotero's local API, as Zotero 7 serves it while open: a quick no if nothing is listening. */
async function fromApi(): Promise<Work[] | null> {
  const works: Work[] = []
  for (let start = 0; start < 5000; start += 100) {
    let page: { data?: Record<string, unknown> }[]
    try {
      const response = await fetch(`http://127.0.0.1:23119/api/users/0/items/top?format=json&limit=100&start=${start}`, { signal: AbortSignal.timeout(2500) })
      if (!response.ok) return start ? works : null
      page = (await response.json()) as { data?: Record<string, unknown> }[]
    } catch {
      return start ? works : null
    }
    for (const { data } of page) {
      if (!data || ['attachment', 'note', 'annotation'].includes(String(data.itemType))) continue
      const creators = (data.creators as { firstName?: string; lastName?: string; name?: string; creatorType?: string }[] | undefined) ?? []
      works.push({
        ...EMPTY,
        title: String(data.title ?? '').trim(),
        authors: creators.filter((one) => one.creatorType !== 'editor' || creators.every((each) => each.creatorType === 'editor')).map((one) => one.name ?? person(one.firstName, one.lastName)).filter(Boolean).join('; '),
        year: yearIn(String(data.date ?? '')),
        publisher: cameOutIn(KINDS[String(data.itemType)] ?? '', String(data.publisher ?? ''), String(data.publicationTitle || data.university || data.websiteTitle || '')),
        doi: String(data.DOI ?? ''),
        isbn: String(data.ISBN ?? '').split(/\s/)[0],
        url: String(data.url ?? ''),
        what: KINDS[String(data.itemType)] ?? ''
      })
    }
    if (page.length < 100) break
  }
  return works
}

/** A copy of Zotero's library file, read: every item that is not an attachment, a note or in Zotero's bin. */
async function fromLibrary(file: string): Promise<Work[]> {
  const folder = await mkdtemp(join(tmpdir(), 'haligtree-zotero-'))
  try {
    const copy = join(folder, 'zotero.sqlite')
    await copyFile(file, copy)
    const db = new DatabaseSync(copy, { readOnly: true })
    try {
      const field = (name: string): string => `(select v.value from itemData d join fields f on f.fieldID = d.fieldID join itemDataValues v on v.valueID = d.valueID where d.itemID = i.itemID and f.fieldName = '${name}')`
      const rows = db.prepare(`select i.itemID as id, t.typeName as type, ${field('title')} as title, ${field('date')} as date, ${field('publisher')} as publisher, ${field('publicationTitle')} as journal,
        ${field('DOI')} as doi, ${field('ISBN')} as isbn, ${field('url')} as url from items i join itemTypes t on t.itemTypeID = i.itemTypeID
        where t.typeName not in ('attachment', 'note', 'annotation') and i.itemID not in (select itemID from deletedItems)`).all() as Record<string, string | number | null>[]
      const who = db.prepare('select c.firstName as first, c.lastName as last from itemCreators ic join creators c on c.creatorID = ic.creatorID where ic.itemID = ? order by ic.orderIndex')
      return rows.map((row) => ({
        ...EMPTY,
        title: String(row.title ?? '').trim(),
        authors: (who.all(row.id) as { first: string | null; last: string | null }[]).map((one) => person(one.first ?? '', one.last ?? '')).filter(Boolean).join('; '),
        year: yearIn(String(row.date ?? '')),
        publisher: cameOutIn(KINDS[String(row.type)] ?? '', String(row.publisher ?? ''), String(row.journal ?? '')),
        doi: String(row.doi ?? ''),
        isbn: String(row.isbn ?? '').split(/\s/)[0],
        url: String(row.url ?? ''),
        what: KINDS[String(row.type)] ?? ''
      }))
    } finally {
      db.close()
    }
  } finally {
    await rm(folder, { recursive: true, force: true })
  }
}

/** Better BibTeX's Better CSL JSON: a list of CSL items. */
function fromCslJson(text: string): Work[] {
  const items = JSON.parse(text) as { type?: string; title?: string; author?: { given?: string; family?: string; literal?: string }[]; issued?: { 'date-parts'?: number[][]; literal?: string }; publisher?: string; 'container-title'?: string; DOI?: string; ISBN?: string; URL?: string }[]
  if (!Array.isArray(items)) return []
  return items.map((one) => ({
    ...EMPTY,
    title: String(one.title ?? '').trim(),
    authors: (one.author ?? []).map((who) => who.literal ?? person(who.given, who.family)).filter(Boolean).join('; '),
    year: String(one.issued?.['date-parts']?.[0]?.[0] ?? yearIn(one.issued?.literal)),
    publisher: cameOutIn(KINDS[String(one.type)] ?? '', String(one.publisher ?? ''), String(one['container-title'] ?? '')),
    doi: String(one.DOI ?? ''),
    isbn: String(one.ISBN ?? '').split(/\s/)[0],
    url: String(one.URL ?? ''),
    what: KINDS[String(one.type)] ?? ''
  }))
}

/** A BibTeX file, Better BibTeX's or any: each entry's fields, braces and quotes taken off. */
export function fromBibtex(text: string): Work[] {
  const works: Work[] = []
  const entries = text.split(/^\s*@/m).slice(1)
  for (const body of entries) {
    const type = /^(\w+)\s*[{(]/.exec(body)?.[1]?.toLowerCase() ?? ''
    if (!type || ['comment', 'string', 'preamble'].includes(type)) continue
    const fields: Record<string, string> = {}
    const at = /(\w[\w-]*)\s*=\s*/g
    let found: RegExpExecArray | null
    while ((found = at.exec(body))) {
      let index = at.lastIndex
      let value = ''
      if (body[index] === '{') {
        let depth = 0
        const from = index
        for (; index < body.length; index++) {
          if (body[index] === '{') depth++
          else if (body[index] === '}' && --depth === 0) break
        }
        value = body.slice(from + 1, index)
      } else if (body[index] === '"') {
        const end = body.indexOf('"', index + 1)
        value = body.slice(index + 1, end < 0 ? undefined : end)
        index = end
      } else value = /^[^,}\s]+/.exec(body.slice(index))?.[0] ?? ''
      fields[found[1].toLowerCase()] = value.replace(/[{}]/g, '').replace(/\s+/g, ' ').trim()
      at.lastIndex = Math.max(index + 1, at.lastIndex)
    }
    if (!fields.title) continue
    works.push({
      ...EMPTY,
      title: fields.title,
      authors: (fields.author || fields.editor || '').split(/\s+and\s+/).map((one) => one.trim()).filter(Boolean).join('; '),
      year: yearIn(fields.year || fields.date),
      publisher: cameOutIn(KINDS[type] ?? '', fields.publisher ?? '', fields.journal || fields.journaltitle || fields.booktitle || fields.school || ''),
      doi: fields.doi ?? '',
      isbn: (fields.isbn ?? '').split(/\s/)[0],
      url: fields.url ?? '',
      what: KINDS[type] ?? ''
    })
  }
  return works
}

/** The works in a file Better BibTeX exported (.json or .bib). */
export async function fromExport(file: string): Promise<ZoteroRead> {
  try {
    const text = await readFile(file, 'utf8')
    const works = /^\s*\[/.test(text) ? fromCslJson(text) : fromBibtex(text)
    return works.length ? { works: works.filter((one) => one.title), from: 'file' } : { error: 'That file holds no works: export a Zotero collection from Better BibTeX as Better CSL JSON or Better BibTeX' }
  } catch (error) {
    return { error: `Could not read that file: ${(error as Error).message}` }
  }
}

/** Your Zotero library: from Zotero itself while it is open, else from its library file. Under test, only the probe's own copy. */
export async function readZotero(): Promise<ZoteroRead> {
  const away = process.env.HALIGTREE_QA_AWAY !== undefined
  if (!away) {
    const api = await fromApi()
    if (api?.length) return { works: api.filter((one) => one.title), from: 'zotero' }
  }
  const file = away ? process.env.HALIGTREE_QA_ZOTERO : join(homedir(), 'Zotero', 'zotero.sqlite')
  if (!file || !(await stat(file).catch(() => null))) return { error: 'No Zotero library on this Mac: Zotero is not open, and there is no ~/Zotero/zotero.sqlite' }
  try {
    const works = (await fromLibrary(file)).filter((one) => one.title)
    return works.length ? { works, from: 'library' } : { error: 'Your Zotero library has no works in it yet' }
  } catch (error) {
    return { error: `Could not read your Zotero library: ${(error as Error).message}` }
  }
}
