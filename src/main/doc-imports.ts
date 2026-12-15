import { execFile } from 'child_process'
import { randomUUID } from 'crypto'
import { mkdtemp, readFile, rm } from 'fs/promises'
import { tmpdir } from 'os'
import { basename, join, posix } from 'path'
import { strFromU8, unzipSync } from 'fflate'

import { alreadyImported, changed, database } from './captures'
import { keepPicture } from './apple-notes'
import { dataPictures, notesMarkdown } from './notes-html'
import { keepWork, type Work } from './cite'
import { cleanTitle } from './clean-title'

/**
 * A Word document (.docx, also .doc, .rtf, .odt), an EPUB book and a BibTeX file (.bib), imported from Import…:
 * a document becomes one page in Writing, a book a page a chapter in a folder named after it, each "not yet sorted",
 * as an Apple Note brought in is; a .bib file's entries become works in Sources, as "Add from DOI or ISBN" keeps one.
 * Word is read by the Mac's own converter (textutil, in every macOS), EPUB with fflate (MIT), BibTeX by the small
 * reader here: nothing licensed against selling the app.
 */

/** A page made: its id, and the folder path inside "Files" it goes in ([] for the folder itself). */
export type Made = { ids: string[]; path: string[]; pictures: number; missing: number; already: boolean }

const PICTURE: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', tif: 'image/tiff', tiff: 'image/tiff', heic: 'image/heic' }
const mimeOf = (name: string): string | null => PICTURE[name.split('.').pop()?.toLowerCase() ?? ''] ?? null

/** Only what is in the page's body: a style sheet's or a head's words are not the document's. */
const bodyOf = (html: string): string =>
  (/<body\b[^>]*>([\s\S]*)<\/body>/i.exec(html)?.[1] ?? html).replace(/<(style|script|head)\b[\s\S]*?<\/\1>/gi, '')

/** HTML to a page's Markdown, its pictures (given as data) kept in the store first. */
async function markdownOf(html: string, title: string): Promise<{ markdown: string; pictures: number; missing: number }> {
  const stored = new Map<string, string>()
  for (const data of dataPictures(html)) {
    const url = await keepPicture(data)
    if (url) stored.set(data, url)
  }
  const { markdown, missing } = notesMarkdown(html, title, stored)
  return { markdown, pictures: stored.size, missing }
}

const add = (): ((id: string, title: string, body: string, source: string) => void) => {
  const insert = database().prepare("insert into nuggets (id, tier, kind, title, body, created_at, updated_at, source, private, unsorted) values (?, 'article', 'note', ?, ?, ?, ?, ?, 0, 1)")
  const now = new Date().toISOString()
  return (id, title, body, source) => void insert.run(id, title, JSON.stringify(body), now, now, source)
}

/** A Word document as one page: the Mac's converter turns it into HTML, its pictures beside it, read back as data. */
export async function importWord(path: string): Promise<Made> {
  const source = `word:${path}`
  if (alreadyImported(source)) return { ids: [], path: [], pictures: 0, missing: 0, already: true }
  const dir = await mkdtemp(join(tmpdir(), 'haligtree-word-'))
  try {
    const out = join(dir, 'page.html')
    await new Promise<void>((done, fail) => execFile('/usr/bin/textutil', ['-convert', 'html', '-output', out, path], { timeout: 60_000 }, (error) => (error ? fail(error) : done())))
    let html = bodyOf(await readFile(out, 'utf8'))
    // Its pictures, written beside the page by the converter: brought in as data, so they are kept like a pasted one.
    for (const [tag, src] of [...html.matchAll(/<img\b[^>]*?\ssrc\s*=\s*["']([^"':]+)["']/gi)].map((one) => [one[0], one[1]] as const)) {
      const mime = mimeOf(src)
      const bytes = mime ? await readFile(join(dir, decodeURIComponent(src))).catch(() => null) : null
      if (bytes) html = html.replace(tag, tag.replace(src, `data:${mime};base64,${bytes.toString('base64')}`))
    }
    const title = basename(path).replace(/\.[^.]+$/, '')
    const { markdown, pictures, missing } = await markdownOf(html, title)
    const id = randomUUID()
    add()(id, title, markdown, source)
    changed()
    return { ids: [id], path: [], pictures, missing, already: false }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

const tagText = (xml: string, tag: string): string => new RegExp(`<(?:[\\w-]+:)?${tag}\\b[^>]*>([\\s\\S]*?)</(?:[\\w-]+:)?${tag}>`, 'i').exec(xml)?.[1]?.trim() ?? ''
const attrOf = (tag: string, name: string): string => new RegExp(`\\s${name}\\s*=\\s*["']([^"']*)["']`, 'i').exec(tag)?.[1] ?? ''
const unescape = (text: string): string => text.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").trim()

/** An EPUB's parts: its files, its package (the OPF) and the folder the package's links start from. */
async function openEpub(path: string): Promise<{ zip: Record<string, Uint8Array>; text: (name: string) => string; opf: string; root: string }> {
  const zip = unzipSync(new Uint8Array(await readFile(path)))
  const text = (name: string): string => (zip[name] ? strFromU8(zip[name]) : '')
  const opfPath = attrOf(/<rootfile\b[^>]*>/i.exec(text('META-INF/container.xml'))?.[0] ?? '', 'full-path')
  const opf = text(opfPath)
  if (!opf) throw new Error('it is not an EPUB book')
  return { zip, text, opf, root: posix.dirname(opfPath) === '.' ? '' : `${posix.dirname(opfPath)}/` }
}

/**
 * What the Books page and the reader's Details show of an EPUB kept in the book: its title, its author and its cover
 * picture (EPUB 3's `cover-image`, else EPUB 2's `<meta name="cover">`), read from the file, never the web.
 */
export async function epubFacts(path: string): Promise<{ title: string; author: string; cover: { bytes: Uint8Array; mime: string } | null }> {
  const { zip, opf, root } = await openEpub(path)
  const items = [...opf.matchAll(/<item\b[^>]*>/gi)].map((one) => ({ id: attrOf(one[0], 'id'), href: attrOf(one[0], 'href'), props: attrOf(one[0], 'properties') }))
  const named = attrOf(/<meta\b[^>]*name\s*=\s*["']cover["'][^>]*>/i.exec(opf)?.[0] ?? '', 'content')
  const item = items.find((one) => /\bcover-image\b/.test(one.props)) ?? items.find((one) => one.id === named && !!mimeOf(one.href))
  const file = item ? posix.normalize(`${root}${decodeURIComponent(item.href)}`) : ''
  const mime = mimeOf(file)
  return {
    title: cleanTitle(unescape(tagText(opf, 'title'))),
    author: [...opf.matchAll(/<(?:dc:)?creator\b[^>]*>([\s\S]*?)<\/(?:dc:)?creator>/gi)].map((one) => unescape(one[1])).filter(Boolean).join(', '),
    cover: mime && zip[file] ? { bytes: zip[file], mime } : null
  }
}

/** An EPUB's description and its opening words, as plain text, up to `most` letters: what Hal AI reads to guess its genre (reading-genres.ts). */
export async function epubOpening(path: string, most = 3000): Promise<string> {
  const { opf, root, text } = await openEpub(path)
  const items = new Map([...opf.matchAll(/<item\b[^>]*>/gi)].map((one) => [attrOf(one[0], 'id'), { href: attrOf(one[0], 'href'), type: attrOf(one[0], 'media-type') }]))
  let out = unescape(tagText(opf, 'description'))
  for (const one of [...opf.matchAll(/<itemref\b[^>]*>/gi)].map((ref) => items.get(attrOf(ref[0], 'idref')))) {
    if (out.length >= most) break
    if (!one || !/html/i.test(one.type)) continue
    out += `\n${unescape(bodyOf(text(posix.normalize(`${root}${decodeURIComponent(one.href.split('#')[0])}`))).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ')}`
  }
  return out.trim().slice(0, most)
}

/** An EPUB book as a page a chapter, in reading order, in a folder named after the book. */
export async function importEpub(path: string): Promise<Made> {
  const source = (at: number): string => `epub:${path}#${at}`
  if (alreadyImported(source(0))) return { ids: [], path: [], pictures: 0, missing: 0, already: true }
  const { zip, text, opf, root } = await openEpub(path)
  const book = cleanTitle(unescape(tagText(opf, 'title'))) || basename(path).replace(/\.epub$/i, '')
  const items = new Map([...opf.matchAll(/<item\b[^>]*>/gi)].map((one) => [attrOf(one[0], 'id'), { href: attrOf(one[0], 'href'), type: attrOf(one[0], 'media-type') }]))
  const spine = [...opf.matchAll(/<itemref\b[^>]*>/gi)].map((one) => items.get(attrOf(one[0], 'idref'))).filter((one) => !!one && /html/i.test(one.type))
  const write = add()
  const made: Made = { ids: [], path: [book], pictures: 0, missing: 0, already: false }
  let at = 0
  for (const one of spine) {
    const file = posix.normalize(`${root}${decodeURIComponent(one!.href.split('#')[0])}`)
    let html = bodyOf(text(file))
    // Its pictures, from inside the book, as data, so they are kept like a pasted one.
    for (const [tag, src] of [...html.matchAll(/<img\b[^>]*?\ssrc\s*=\s*["']([^"']+)["']/gi)].map((found) => [found[0], found[1]] as const)) {
      const inside = posix.normalize(posix.join(posix.dirname(file), decodeURIComponent(src)))
      const mime = mimeOf(inside)
      if (mime && zip[inside]) html = html.replace(tag, tag.replace(src, `data:${mime};base64,${Buffer.from(zip[inside]).toString('base64')}`))
    }
    const heading = unescape(/<h[1-3]\b[^>]*>([\s\S]*?)<\/h[1-3]>/i.exec(html)?.[1] ?? '')
    const title = heading || `${book}, part ${at + 1}`
    const { markdown, pictures, missing } = await markdownOf(html, title)
    // A cover or a title page with no words of its own is no chapter.
    if (!markdown.replace(/!\[\]\([^)]*\)/g, '').trim()) continue
    const id = randomUUID()
    write(id, title, markdown, source(at++))
    made.ids.push(id)
    made.pictures += pictures
    made.missing += missing
  }
  if (made.ids.length) changed()
  return made
}

/** The entries of a BibTeX file: each one's type and fields, braces and quotes taken off. */
export function readBib(text: string): { type: string; fields: Record<string, string> }[] {
  const out: { type: string; fields: Record<string, string> }[] = []
  for (let at = text.indexOf('@'); at >= 0; at = text.indexOf('@', at + 1)) {
    const head = /^@(\w+)\s*[{(]/.exec(text.slice(at))
    if (!head) continue
    const type = head[1].toLowerCase()
    if (type === 'comment' || type === 'preamble' || type === 'string') continue
    // The entry's whole body, to its matching brace.
    let depth = 0
    let end = at + head[0].length - 1
    for (; end < text.length; end++) {
      if (text[end] === '{' || text[end] === '(') depth++
      else if ((text[end] === '}' || text[end] === ')') && --depth === 0) break
    }
    const body = text.slice(at + head[0].length, end)
    const fields: Record<string, string> = {}
    // After the key, each "name = {value}", "name = "value"" or "name = 1999".
    let rest = body.slice(body.indexOf(',') + 1)
    for (;;) {
      const name = /^\s*([\w-]+)\s*=\s*/.exec(rest)
      if (!name) break
      rest = rest.slice(name[0].length)
      let value = ''
      if (rest[0] === '{') {
        let open = 0
        let i = 0
        for (; i < rest.length; i++) {
          if (rest[i] === '{') open++
          else if (rest[i] === '}' && --open === 0) break
        }
        value = rest.slice(1, i)
        rest = rest.slice(i + 1)
      } else if (rest[0] === '"') {
        const close = rest.indexOf('"', 1)
        value = rest.slice(1, close)
        rest = rest.slice(close + 1)
      } else {
        const bare = /^[^,]*/.exec(rest)![0]
        value = bare
        rest = rest.slice(bare.length)
      }
      fields[name[1].toLowerCase()] = value.replace(/[{}]/g, '').replace(/\s+/g, ' ').trim()
      rest = rest.replace(/^\s*,/, '')
    }
    out.push({ type, fields })
    at = end
  }
  return out
}

/** What a BibTeX type is called in Sources. */
const WHAT: Record<string, string> = { book: 'Book', article: 'Article', inproceedings: 'Paper', conference: 'Paper', incollection: 'Chapter', inbook: 'Chapter', phdthesis: 'Thesis', mastersthesis: 'Thesis', techreport: 'Report', misc: '', online: 'Web page' }

/** A .bib file's entries kept as works in Sources: how many, and how many were already there. */
export async function importBib(path: string): Promise<{ added: number; already: number }> {
  const known = new Set((database().prepare("select key from source_pages where field = 'medium'").all() as { key: string }[]).map((one) => one.key))
  let added = 0
  let already = 0
  for (const { type, fields } of readBib(await readFile(path, 'utf8'))) {
    if (!fields.title) continue
    const work: Work = {
      title: fields.title,
      // "Last, First and Other, Second" as Sources keeps authors: one name each, "; " between.
      authors: (fields.author ?? fields.editor ?? '').split(/\s+and\s+/i).map((one) => one.includes(',') ? one.split(',').map((part) => part.trim()).reverse().join(' ') : one.trim()).filter(Boolean).join('; '),
      year: /\d{4}/.exec(fields.year ?? fields.date ?? '')?.[0] ?? '',
      publisher: fields.publisher ?? fields.journal ?? fields.journaltitle ?? fields.booktitle ?? fields.institution ?? fields.school ?? '',
      doi: fields.doi ?? '',
      isbn: fields.isbn ?? '',
      url: fields.url ?? '',
      what: WHAT[type] ?? ''
    }
    const kept = keepWork(work)
    if (!kept) continue
    if (known.has(kept.key)) already++
    else (added++, known.add(kept.key))
  }
  if (added || already) changed()
  return { added, already }
}

/** Where a file of these kinds lands, said by its ending. */
export const DOC_ENDINGS = ['docx', 'doc', 'rtf', 'odt', 'epub', 'bib']
export const isWord = (name: string): boolean => /\.(docx|doc|rtf|odt)$/i.test(name)
export const isEpub = (name: string): boolean => /\.epub$/i.test(name)
export const isBib = (name: string): boolean => /\.bib$/i.test(name)
