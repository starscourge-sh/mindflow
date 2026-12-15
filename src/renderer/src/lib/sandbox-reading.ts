import { zipSync } from 'fflate'
import { call } from '@/lib/haligtree'
import type { SandboxLay } from '../../../main/reading-store'
import { CHAPTERS, EXCERPTS } from './sandbox-reading-text'

/**
 * The sandbox's reading shelf: twelve public-domain books, each a small real file from Project Gutenberg's text (an
 * EPUB holding the opening of its first chapters, each under its real title; a PDF holding the opening pages), with its
 * real public-domain cover from Wikimedia Commons (assets/sandbox/books, named in assets/sandbox/SOURCES.txt). They are spread over every status, several genres and
 * two collections, so the Books page shows a lived-in library. One book has no cover on purpose, to show the plain one.
 *
 * The file holds only part of the book, and its details say what the file has: a PDF its own page count from
 * the start, at the same share of the way through; an EPUB, whose pages the reader counts as it lays the book out, "Not
 * counted yet" and no place until it is first opened. "Pages 635" before opening and "Pages 2" after said two counts
 * for one book (13 Dec). `pages` and `page` below only give that share and whether it is begun or finished.
 */
type Book = {
  slug: string
  title: string
  author: string
  format: 'epub' | 'pdf'
  /** The real book's pages, and the one the person is on: none for a book not begun; `pages` for a finished one. */
  pages: number
  page?: number
  /** How many days ago it was last read. */
  ago?: number
  status?: 'want'
  /** Left out: a book the person never gave a genre, as people's shelves have; Hal AI may guess one (main/reading-genres.ts). */
  genre?: string
  year: number
  original?: string
  hasCover?: boolean
}

const BOOKS: Book[] = [
  // Reading, four at different places.
  { slug: 'dracula', title: 'Dracula', author: 'Bram Stoker', format: 'epub', pages: 418, page: 142, ago: 1, genre: 'Gothic', year: 1897 },
  { slug: 'frankenstein', title: 'Frankenstein', author: 'Mary Shelley', format: 'pdf', pages: 280, page: 61, ago: 3, genre: 'Gothic', year: 1818, original: 'Frankenstein; or, The Modern Prometheus' },
  { slug: 'moby-dick', title: 'Moby-Dick', author: 'Herman Melville', format: 'epub', pages: 635, page: 388, ago: 2, genre: 'Adventure', year: 1851, original: 'Moby-Dick; or, The Whale' },
  { slug: 'leaves-of-grass', title: 'Leaves of Grass', author: 'Walt Whitman', format: 'pdf', pages: 145, page: 12, ago: 6, genre: 'Poetry', year: 1855 },
  // Want to read, one of them with no cover.
  { slug: 'wizard-of-oz', title: 'The Wonderful Wizard of Oz', author: 'L. Frank Baum', format: 'epub', pages: 154, status: 'want', genre: 'Fantasy', year: 1900 },
  { slug: 'alice', title: 'Alice\'s Adventures in Wonderland', author: 'Lewis Carroll', format: 'epub', pages: 96, status: 'want', genre: 'Fantasy', year: 1865 },
  { slug: 'zarathustra', title: 'Thus Spoke Zarathustra', author: 'Friedrich Nietzsche', format: 'pdf', pages: 352, status: 'want', genre: 'Philosophy', year: 1883, original: 'Also sprach Zarathustra' },
  { slug: 'meditations', title: 'Meditations', author: 'Marcus Aurelius', format: 'epub', pages: 190, status: 'want', genre: 'Philosophy', year: 180, original: 'Τὰ εἰς ἑαυτόν', hasCover: false },
  // Finished, read to the last page.
  { slug: 'pride-and-prejudice', title: 'Pride and Prejudice', author: 'Jane Austen', format: 'epub', pages: 279, page: 279, ago: 20, genre: 'Romance', year: 1813 },
  { slug: 'study-in-scarlet', title: 'A Study in Scarlet', author: 'Arthur Conan Doyle', format: 'pdf', pages: 156, page: 156, ago: 45, genre: 'Mystery', year: 1887 },
  { slug: 'great-gatsby', title: 'The Great Gatsby', author: 'F. Scott Fitzgerald', format: 'epub', pages: 180, page: 180, ago: 9, genre: 'Classic fiction', year: 1925 },
  // Never opened: the page shows it as new. No genre given yet: with “Suggest a genre for books” on, Hal AI guesses one.
  { slug: 'communist-manifesto', title: 'The Communist Manifesto', author: 'Karl Marx and Friedrich Engels', format: 'pdf', pages: 68, year: 1848, original: 'Manifest der Kommunistischen Partei' }
]

const COLLECTIONS: [name: string, slugs: string[]][] = [
  ['Gothic and uncanny', ['dracula', 'frankenstein']],
  ['Ideas worth arguing with', ['frankenstein', 'zarathustra', 'meditations', 'communist-manifesto']]
]

const COVERS = import.meta.glob('../assets/sandbox/books/*.jpg', { eager: true, import: 'default' }) as Record<string, string>
const coverOf = async (slug: string): Promise<Uint8Array | null> => {
  const url = Object.entries(COVERS).find(([path]) => path.endsWith(`/${slug}.jpg`))?.[1]
  return url ? new Uint8Array(await (await fetch(url)).arrayBuffer()) : null
}

/** The words as the Gutenberg text has them, tidied for a page: its markup for italics and dashes turned into the real marks. */
const clean = (text: string): string => text.replace(/_--/g, '\u2014').replace(/--/g, '\u2014').replace(/_/g, '')
const escapeXml = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const bytesOf = (text: string): Uint8Array => new TextEncoder().encode(text)

/** An EPUB with a cover and its chapters, made as a real one is: its mimetype first and stored, then the package, the contents and one page per chapter. */
export function epubOf(book: Pick<Book, 'slug' | 'title' | 'author'>, chapters: { title: string; paragraphs: string[] }[], cover: Uint8Array | null): Uint8Array {
  const files = chapters.map((_, at) => `chapter-${at + 1}`)
  const opf = `<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
<dc:identifier id="id">urn:haligtree-sandbox:${book.slug}</dc:identifier>
<dc:title>${escapeXml(book.title)}</dc:title>
<dc:creator>${escapeXml(book.author)}</dc:creator>
<dc:language>en</dc:language>
<meta property="dcterms:modified">2026-12-01T00:00:00Z</meta>${cover ? '\n<meta name="cover" content="cover-image"/>' : ''}
</metadata>
<manifest>
<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
${files.map((one) => `<item id="${one}" href="${one}.xhtml" media-type="application/xhtml+xml"/>`).join('\n')}${cover ? '\n<item id="cover-image" href="cover.jpg" media-type="image/jpeg" properties="cover-image"/>' : ''}
</manifest>
<spine>${files.map((one) => `<itemref idref="${one}"/>`).join('')}</spine>
</package>`
  const page = (body: string): string => `<?xml version="1.0" encoding="utf-8"?>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>${escapeXml(book.title)}</title></head><body>${body}</body></html>`
  return zipSync(
    {
      // First, and stored as it is: what makes a zip an EPUB.
      mimetype: [bytesOf('application/epub+zip'), { level: 0 }],
      'META-INF/container.xml': bytesOf(`<?xml version="1.0"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`),
      'OEBPS/content.opf': bytesOf(opf),
      'OEBPS/nav.xhtml': bytesOf(page(`<nav epub:type="toc"><ol>${chapters.map(({ title }, at) => `<li><a href="${files[at]}.xhtml">${escapeXml(title)}</a></li>`).join('')}</ol></nav>`)),
      ...Object.fromEntries(chapters.map(({ title, paragraphs }, at) => [`OEBPS/${files[at]}.xhtml`, bytesOf(page(`<h1>${escapeXml(title)}</h1>${paragraphs.map((one) => `<p>${escapeXml(clean(one))}</p>`).join('')}`))])),
      ...(cover ? { 'OEBPS/cover.jpg': cover } : {})
    },
    { mtime: new Date(2026, 11, 1) }
  )
}

/** What a PDF's plain text strings take: the curly marks of the book in Windows' Latin set, anything past it as a question mark. */
const WIN: Record<string, number> = { '\u2018': 0x91, '\u2019': 0x92, '\u201c': 0x93, '\u201d': 0x94, '\u2014': 0x97, '\u2013': 0x96, '\u2026': 0x85 }
const pdfText = (text: string): string =>
  [...text].map((one) => {
    const code = WIN[one] ?? one.charCodeAt(0)
    const byte = code < 256 ? String.fromCharCode(code) : '?'
    return byte === '(' || byte === ')' || byte === '\\' ? `\\${byte}` : byte
  }).join('')

/** A PDF of the opening pages, Times at 11 points, a title and author on the first page: valid, small, and read by the reader as any PDF. */
export function pdfOf(book: Pick<Book, 'title' | 'author'>, paragraphs: string[]): { bytes: Uint8Array; pages: number } {
  const LINE = 88
  const wrap = (text: string): string[] => {
    const out: string[] = []
    let line = ''
    for (const word of clean(text).split(' ')) {
      if (line && line.length + word.length + 1 > LINE) (out.push(line), (line = word))
      else line = line ? `${line} ${word}` : word
    }
    return line ? [...out, line] : out
  }
  const lines = paragraphs.flatMap((one) => [...wrap(one), ''])
  const FIRST = 36
  const REST = 44
  const pages: string[][] = [lines.slice(0, FIRST)]
  for (let at = FIRST; at < lines.length; at += REST) pages.push(lines.slice(at, at + REST))
  const stream = (page: string[], first: boolean): string => {
    let y = 720
    const ops: string[] = []
    if (first) {
      ops.push(`BT /F1 20 Tf 72 720 Td (${pdfText(book.title)}) Tj ET`, `BT /F1 12 Tf 72 696 Td (${pdfText(book.author)}) Tj ET`)
      y = 652
    }
    for (const line of page) {
      if (line) ops.push(`BT /F1 11 Tf 72 ${y} Td (${pdfText(line)}) Tj ET`)
      y -= 15
    }
    return ops.join('\n')
  }
  // Objects: 1 catalog, 2 page tree, 3 font, 4 info, then a page and its stream for each page.
  const parts: string[] = []
  const kids = pages.map((_, at) => `${5 + at * 2} 0 R`).join(' ')
  parts.push('<< /Type /Catalog /Pages 2 0 R >>')
  parts.push(`<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`)
  parts.push('<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman /Encoding /WinAnsiEncoding >>')
  parts.push(`<< /Title (${pdfText(book.title)}) /Author (${pdfText(book.author)}) >>`)
  pages.forEach((page, at) => {
    const body = stream(page, at === 0)
    parts.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${6 + at * 2} 0 R >>`)
    parts.push(`<< /Length ${body.length} >>\nstream\n${body}\nendstream`)
  })
  let out = '%PDF-1.4\n'
  const at: number[] = []
  parts.forEach((part, index) => {
    at.push(out.length)
    out += `${index + 1} 0 obj\n${part}\nendobj\n`
  })
  const xref = out.length
  out += `xref\n0 ${parts.length + 1}\n0000000000 65535 f \n${at.map((one) => `${String(one).padStart(10, '0')} 00000 n \n`).join('')}`
  out += `trailer\n<< /Size ${parts.length + 1} /Root 1 0 R /Info 4 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  // Every character is one byte (pdfText), so a string's length is its bytes' and the offsets above are true.
  return { bytes: Uint8Array.from(out, (one) => one.charCodeAt(0)), pages: pages.length }
}

/** Lays the twelve books into the sandbox: the files into the book's store, then what the person keeps about each. */
export async function layReadingShelf(): Promise<void> {
  const files = await Promise.all(BOOKS.map(async (book) => {
    const cover = book.hasCover === false ? null : await coverOf(book.slug)
    return { book, cover, ...(book.format === 'epub' ? { bytes: epubOf(book, CHAPTERS[book.slug] ?? [], cover), pages: null } : pdfOf(book, EXCERPTS[book.slug] ?? [])) }
  }))
  const made = await call<{ added: { src: string; name: string }[]; met: { src: string; name: string }[] }>('media:add', files.map(({ book, bytes }) => ({ name: `${book.title}.${book.format}`, bytes })))
  const lay: SandboxLay[] = []
  for (const { book, cover, pages } of files) {
    const name = `${book.title}.${book.format}`
    const src = [...made.added, ...made.met].find((one) => one.name === name)?.src
    if (!src) continue
    lay.push({
      // A PDF: its own count, the same share through it (short of its last page while still in hand). An EPUB: no count
      // and no place until opened, its word kept (begun, finished). A book in hand whose file is one page long has no
      // page part way through, so it is begun with no place yet, as an EPUB is.
      src, title: book.title, author: book.author, pages,
      page: !pages || !book.page ? null : book.page >= book.pages ? pages : pages < 2 ? null : Math.max(1, Math.min(pages - 1, Math.round((book.page / book.pages) * pages))),
      said: !book.page ? null : book.page >= book.pages ? (pages ? null : 'finished') : pages && pages >= 2 ? null : 'reading', ago: book.ago ?? null, want: book.status === 'want',
      genre: book.genre ?? null, year: book.year, originalTitle: book.original ?? null, cover, collections: COLLECTIONS.filter(([, slugs]) => slugs.includes(book.slug)).map(([collection]) => collection)
    })
  }
  await call('sandbox:reading', lay)
}
