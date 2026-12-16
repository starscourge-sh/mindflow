import { gunzipSync, strFromU8, zlibSync, zipSync } from 'fflate'
import { call } from '@/lib/haligtree'
import type { SandboxLay } from '../../../main/reading-store'

/**
 * The sandbox's reading shelf: sixteen public-domain books, each the whole book, every chapter in order under its real
 * title, made from Project Gutenberg's plain text with its own name and licence cut (scripts/sandbox-books.mjs; the
 * texts are assets/sandbox/books/text/<slug>.json.gz, files fetched only here, while the sandbox is laid down, never
 * part of the window's code), with its real public-domain cover from Wikimedia Commons (assets/sandbox/books, named
 * in assets/sandbox/SOURCES.txt). They are spread over every status, several genres and two collections, so the Books
 * page shows a lived-in library. One book has no cover on purpose, to show the plain one.
 *
 * Each file's details say what the file has: a PDF its own page count from the start, at the same share of the way
 * through as `page` of `pages` below; an EPUB, whose pages the reader counts as it lays the book out, no place until
 * it is first opened. "Pages 2" for Gatsby once said the file was a stub (16 Dec): now it is the book.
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
  /** A scanned book: its pages are photos (assets/sandbox/books/pictures/<slug>/<date>.webp), with no words in them. */
  scan?: boolean
}

const BOOKS: Book[] = [
  // Reading, four at different places.
  { slug: 'dracula', title: 'Dracula', author: 'Bram Stoker', format: 'epub', pages: 418, page: 142, ago: 1, genre: 'Gothic', year: 1897 },
  { slug: 'frankenstein', title: 'Frankenstein', author: 'Mary Shelley', format: 'pdf', pages: 280, page: 61, ago: 3, genre: 'Gothic', year: 1818, original: 'Frankenstein; or, The Modern Prometheus' },
  { slug: 'moby-dick', title: 'Moby-Dick', author: 'Herman Melville', format: 'epub', pages: 635, page: 388, ago: 2, genre: 'Adventure', year: 1851, original: 'Moby-Dick; or, The Whale' },
  // A scanned comic, its Sunday pages as photos, so the reader offers to read the words on them (the site shows it, 16 Dec).
  { slug: 'little-nemo', title: 'Little Nemo in Slumberland, 1905', author: 'Winsor McCay', format: 'pdf', pages: 10, page: 3, ago: 4, genre: 'Comics', year: 1905, scan: true },
  { slug: 'leaves-of-grass', title: 'Leaves of Grass', author: 'Walt Whitman', format: 'pdf', pages: 145, page: 12, ago: 6, genre: 'Poetry', year: 1855 },
  // Want to read, one of them with no cover.
  { slug: 'wizard-of-oz', title: 'The Wonderful Wizard of Oz', author: 'L. Frank Baum', format: 'epub', pages: 154, status: 'want', genre: 'Fantasy', year: 1900 },
  { slug: 'alice', title: 'Alice\'s Adventures in Wonderland', author: 'Lewis Carroll', format: 'epub', pages: 96, status: 'want', genre: 'Fantasy', year: 1865 },
  { slug: 'zarathustra', title: 'Thus Spoke Zarathustra', author: 'Friedrich Nietzsche', format: 'pdf', pages: 352, status: 'want', genre: 'Philosophy', year: 1883, original: 'Also sprach Zarathustra' },
  // Three added for their pictures (16 Dec): each with its edition's own pictures inside, and that edition's cover.
  { slug: 'peter-and-wendy', title: 'Peter and Wendy', author: 'J. M. Barrie', format: 'epub', pages: 267, status: 'want', genre: 'Fantasy', year: 1911 },
  { slug: 'grimm-fairy-tales', title: 'Snowdrop and Other Tales', author: 'The Brothers Grimm', format: 'epub', pages: 160, status: 'want', genre: 'Fairy tales', year: 1920 },
  { slug: 'meditations', title: 'Meditations', author: 'Marcus Aurelius', format: 'epub', pages: 190, status: 'want', genre: 'Philosophy', year: 180, original: 'Τὰ εἰς ἑαυτόν', hasCover: false },
  // Finished, read to the last page.
  { slug: 'pride-and-prejudice', title: 'Pride and Prejudice', author: 'Jane Austen', format: 'epub', pages: 279, page: 279, ago: 20, genre: 'Romance', year: 1813 },
  { slug: 'study-in-scarlet', title: 'A Study in Scarlet', author: 'Arthur Conan Doyle', format: 'pdf', pages: 156, page: 156, ago: 45, genre: 'Mystery', year: 1887 },
  { slug: 'arabian-nights', title: 'Stories from the Arabian Nights', author: 'Laurence Housman', format: 'epub', pages: 160, page: 160, ago: 30, genre: 'Fairy tales', year: 1907 },
  { slug: 'great-gatsby', title: 'The Great Gatsby', author: 'F. Scott Fitzgerald', format: 'epub', pages: 180, page: 180, ago: 9, genre: 'Classic fiction', year: 1925 },
  // Never opened: the page shows it as new. No genre given yet: with “Suggest a genre for books” on, Hal AI guesses one.
  { slug: 'communist-manifesto', title: 'The Communist Manifesto', author: 'Karl Marx and Friedrich Engels', format: 'pdf', pages: 68, year: 1848, original: 'Manifest der Kommunistischen Partei' }
]

const COLLECTIONS: [name: string, slugs: string[]][] = [
  ['Gothic and uncanny', ['dracula', 'frankenstein']],
  ['Picture books', ['alice', 'wizard-of-oz', 'peter-and-wendy', 'grimm-fairy-tales', 'arabian-nights', 'little-nemo']],
  ['Ideas worth arguing with', ['frankenstein', 'zarathustra', 'meditations', 'communist-manifesto']]
]

/**
 * A chapter as scripts/sandbox-books.mjs wrote it: a paragraph's line breaks are the poet's; a part heads the chapters
 * under it; a picture of an illustrated edition stands where that edition set it, its file in
 * assets/sandbox/books/pictures/<slug>/ (sources in assets/sandbox/SOURCES.txt), its caption under it.
 */
type Picture = { picture: string; caption: string }
type Chapter = { title: string; paragraphs: (string | Picture)[]; part?: boolean }
const words = (paragraphs: Chapter['paragraphs']): string[] => paragraphs.filter((one): one is string => typeof one === 'string')
const TEXTS = import.meta.glob('../assets/sandbox/books/text/*.json.gz', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const textOf = async (slug: string): Promise<Chapter[]> => {
  const url = Object.entries(TEXTS).find(([path]) => path.endsWith(`/${slug}.json.gz`))?.[1]
  if (!url) return []
  const bytes = new Uint8Array(await (await fetch(url)).arrayBuffer())
  // A server that sent it already unpacked (a gzip header names its own encoding to some) gives the words as they are.
  return JSON.parse(strFromU8(bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes) : bytes)) as Chapter[]
}

const COVERS = import.meta.glob('../assets/sandbox/books/*.jpg', { eager: true, import: 'default' }) as Record<string, string>
// Only their addresses are in the window's code; the pictures themselves are fetched here, while the sandbox is laid down.
const PICTURES = import.meta.glob('../assets/sandbox/books/pictures/*/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const picturesOf = async (slug: string): Promise<Record<string, Uint8Array>> =>
  Object.fromEntries(await Promise.all(Object.entries(PICTURES).filter(([path]) => path.includes(`/pictures/${slug}/`)).map(async ([path, url]) => [path.split('/').pop()!, new Uint8Array(await (await fetch(url)).arrayBuffer())] as const)))

const coverOf = async (slug: string): Promise<Uint8Array | null> => {
  const url = Object.entries(COVERS).find(([path]) => path.endsWith(`/${slug}.jpg`))?.[1]
  return url ? new Uint8Array(await (await fetch(url)).arrayBuffer()) : null
}

/** The words as the Gutenberg text has them, tidied for a page: its markup for italics and dashes turned into the real marks. */
const clean = (text: string): string => text.replace(/_--/g, '\u2014').replace(/--/g, '\u2014').replace(/_/g, '')
const escapeXml = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const bytesOf = (text: string): Uint8Array => new TextEncoder().encode(text)

/** An EPUB with a cover and its chapters, made as a real one is: its mimetype first and stored, then the package, the contents, one page per chapter and its pictures. */
export function epubOf(book: Pick<Book, 'slug' | 'title' | 'author'>, chapters: Chapter[], cover: Uint8Array | null, pictures: Record<string, Uint8Array> = {}): Uint8Array {
  const files = chapters.map((_, at) => `chapter-${at + 1}`)
  const paragraph = (one: string | Picture): string =>
    typeof one === 'string' ? `<p>${escapeXml(clean(one)).replace(/\n/g, '<br/>')}</p>` : pictures[one.picture] ? `<figure><img src="pictures/${one.picture}" alt="${escapeXml(one.caption)}"/>${one.caption ? `<figcaption>${escapeXml(clean(one.caption))}</figcaption>` : ''}</figure>` : ''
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
${files.map((one) => `<item id="${one}" href="${one}.xhtml" media-type="application/xhtml+xml"/>`).join('\n')}${Object.keys(pictures).map((name) => `\n<item id="picture-${name.replace(/\W/g, '-')}" href="pictures/${name}" media-type="image/webp"/>`).join('')}${cover ? '\n<item id="cover-image" href="cover.jpg" media-type="image/jpeg" properties="cover-image"/>' : ''}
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
      ...Object.fromEntries(chapters.map(({ title, paragraphs }, at) => [`OEBPS/${files[at]}.xhtml`, bytesOf(page(`<h1>${escapeXml(title)}</h1>${paragraphs.map(paragraph).join('')}`))])),
      ...(cover ? { 'OEBPS/cover.jpg': cover } : {}),
      // Already packed (WEBP), so stored as they are.
      ...Object.fromEntries(Object.entries(pictures).map(([name, bytes]) => [`OEBPS/pictures/${name}`, [bytes, { level: 0 }] as [Uint8Array, { level: 0 }]]))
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

/** An outline entry's title in UTF-16, as PDF's text strings take any character. */
const pdfName = (text: string): string => `<FEFF${[...text].map((one) => one.charCodeAt(0).toString(16).padStart(4, '0')).join('')}>`

/**
 * A PDF of the whole book, Times at 11 points, a title and author on the first page, each chapter under its title in
 * bold, and the chapters as the file's outline (a part holds its chapters), so the reader's contents and the panel's
 * strip read them as any PDF's. A chapter starts a page, as in a printed book; a book of hundreds of short ones (a
 * book of poems) starts a page only at each part. The pages' words are packed (Flate), as PDFs keep them.
 */
export function pdfOf(book: Pick<Book, 'title' | 'author'>, chapters: Chapter[]): { bytes: Uint8Array; pages: number } {
  const LINE = 88
  const wrap = (text: string): string[] => {
    const out: string[] = []
    // A line of verse too long for the page runs on below it, set in, as printed poems do.
    const runOn = text.includes('\n') ? '    ' : ''
    for (const verse of clean(text).split('\n')) {
      let line = ''
      for (const word of verse.split(' ')) {
        if (line && line.length + word.length + 1 > LINE) (out.push(line), (line = `${runOn}${word}`))
        else line = line ? `${line} ${word}` : word
      }
      if (line) out.push(line)
    }
    return out
  }
  type Line = { text: string; size: number; bold?: boolean; y: number }
  const TOP = 720
  const BOTTOM = 72
  const pages: Line[][] = [[]]
  let y = 652
  const marks: { title: string; page: number; y: number; part: boolean }[] = []
  const breakEvery = chapters.filter((one) => !one.part).length <= 100
  const place = (line: Omit<Line, 'y'>, gap: number): void => {
    if (y - gap < BOTTOM) (pages.push([]), (y = TOP))
    y -= gap
    pages[pages.length - 1].push({ ...line, y })
  }
  for (const chapter of chapters) {
    const fresh = chapter.part || breakEvery
    if (fresh && pages[pages.length - 1].length) (pages.push([]), (y = TOP + 18))
    else if (pages[pages.length - 1].length) y -= 18
    place({ text: chapter.title, size: chapter.part ? 18 : 14, bold: true }, chapter.part ? 22 : 18)
    marks.push({ title: chapter.title, page: pages.length, y: y + 20, part: !!chapter.part })
    y -= 8
    for (const paragraph of words(chapter.paragraphs)) {
      for (const line of wrap(paragraph)) place({ text: line, size: 11 }, 15)
      y -= 6
    }
  }
  const stream = (page: Line[], first: boolean): string => {
    const ops: string[] = []
    if (first) ops.push(`BT /F2 20 Tf 72 720 Td (${pdfText(book.title)}) Tj ET`, `BT /F1 12 Tf 72 696 Td (${pdfText(book.author)}) Tj ET`)
    for (const line of page) ops.push(`BT /${line.bold ? 'F2' : 'F1'} ${line.size} Tf 72 ${line.y} Td (${pdfText(line.text)}) Tj ET`)
    return ops.join('\n')
  }
  // Objects: 1 catalog, 2 page tree, 3 font, 4 bold font, 5 info, 6 outline root, then a page and its stream for each
  // page, then one object per outline entry.
  const parts: string[] = []
  const PAGE = (at: number): number => 7 + at * 2
  const kids = pages.map((_, at) => `${PAGE(at)} 0 R`).join(' ')
  parts.push('<< /Type /Catalog /Pages 2 0 R /Outlines 6 0 R /PageMode /UseOutlines >>')
  parts.push(`<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`)
  parts.push('<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman /Encoding /WinAnsiEncoding >>')
  parts.push('<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold /Encoding /WinAnsiEncoding >>')
  parts.push(`<< /Title (${pdfText(book.title)}) /Author (${pdfText(book.author)}) >>`)
  // The outline: a part is a parent of the chapters after it; a chapter before any part sits at the top.
  const first = PAGE(pages.length)
  const tops: number[] = []
  const kidsOf = new Map<number, number[]>()
  let parent = -1
  marks.forEach((mark, at) => {
    if (mark.part) ((parent = at), tops.push(at), kidsOf.set(at, []))
    else if (parent >= 0) kidsOf.get(parent)!.push(at)
    else tops.push(at)
  })
  const ref = (at: number): number => first + at
  const chain = (list: number[], up: number): string[] =>
    list.map((at, index) => {
      const kids = kidsOf.get(at) ?? []
      const mark = marks[at]
      return `<< /Title ${pdfName(mark.title)} /Parent ${up} 0 R${index ? ` /Prev ${ref(list[index - 1])} 0 R` : ''}${index < list.length - 1 ? ` /Next ${ref(list[index + 1])} 0 R` : ''}${kids.length ? ` /First ${ref(kids[0])} 0 R /Last ${ref(kids[kids.length - 1])} 0 R /Count -${kids.length}` : ''} /Dest [${PAGE(mark.page - 1)} 0 R /XYZ 0 ${Math.min(792, mark.y)} null] >>`
    })
  parts.push(`<< /Type /Outlines${tops.length ? ` /First ${ref(tops[0])} 0 R /Last ${ref(tops[tops.length - 1])} 0 R` : ''} /Count ${tops.length} >>`)
  pages.forEach((page, at) => {
    const body = String.fromCharCode(...zlibSync(Uint8Array.from(stream(page, at === 0), (one) => one.charCodeAt(0)), { level: 9 }))
    parts.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${PAGE(at) + 1} 0 R >>`)
    parts.push(`<< /Length ${body.length} /Filter /FlateDecode >>\nstream\n${body}\nendstream`)
  })
  const outline = new Array<string>(marks.length)
  chain(tops, 6).forEach((one, index) => (outline[tops[index]] = one))
  for (const [up, kids] of kidsOf) chain(kids, ref(up)).forEach((one, index) => (outline[kids[index]] = one))
  parts.push(...outline)
  let out = '%PDF-1.4\n'
  const at: number[] = []
  parts.forEach((part, index) => {
    at.push(out.length)
    out += `${index + 1} 0 obj\n${part}\nendobj\n`
  })
  const xref = out.length
  out += `xref\n0 ${parts.length + 1}\n0000000000 65535 f \n${at.map((one) => `${String(one).padStart(10, '0')} 00000 n \n`).join('')}`
  out += `trailer\n<< /Size ${parts.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  // Every character is one byte (pdfText, and the packed streams one char per byte), so a string's length is its bytes' and the offsets above are true.
  return { bytes: Uint8Array.from(out, (one) => one.charCodeAt(0)), pages: pages.length }
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/**
 * A scanned book as a PDF: each picture (named by its date, 1905-10-15.webp) a page of its own, the photo filling it
 * and no words on it, as a scanner makes one, so the reader takes it for a scan. Each page is in the outline under its
 * date ("15 October 1905"). A PDF holds JPEG, not WEBP, so each is drawn once and saved as a JPEG here.
 */
export async function scanPdfOf(book: Pick<Book, 'title' | 'author'>, pictures: Record<string, Uint8Array>): Promise<{ bytes: Uint8Array; pages: number }> {
  const pages = await Promise.all(Object.keys(pictures).sort().map(async (name) => {
    const image = await createImageBitmap(new Blob([pictures[name] as BlobPart], { type: 'image/webp' }))
    const canvas = new OffscreenCanvas(image.width, image.height)
    canvas.getContext('2d')!.drawImage(image, 0, 0)
    const jpeg = new Uint8Array(await (await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.82 })).arrayBuffer())
    const [year, month, day] = name.replace(/\.webp$/, '').split('-').map(Number)
    return { jpeg, width: image.width, height: image.height, title: `${day} ${MONTHS[month - 1]} ${year}` }
  }))
  // Objects: 1 catalog, 2 page tree, 3 info, 4 outline root, then a page, its stream and its picture for each page, then
  // one outline entry per page.
  const PAGE = (at: number): number => 5 + at * 3
  const mark = (at: number): number => PAGE(pages.length) + at
  const parts: (string | Uint8Array)[][] = [
    ['<< /Type /Catalog /Pages 2 0 R /Outlines 4 0 R >>'],
    [`<< /Type /Pages /Kids [${pages.map((_, at) => `${PAGE(at)} 0 R`).join(' ')}] /Count ${pages.length} >>`],
    [`<< /Title ${pdfName(book.title)} /Author ${pdfName(book.author)} >>`],
    [`<< /Type /Outlines /First ${mark(0)} 0 R /Last ${mark(pages.length - 1)} 0 R /Count ${pages.length} >>`]
  ]
  pages.forEach(({ jpeg, width, height }, at) => {
    const w = 612
    const h = Math.round((612 * height) / width)
    const draw = `q ${w} 0 0 ${h} 0 0 cm /Page Do Q`
    parts.push([`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Page ${PAGE(at) + 2} 0 R >> >> /Contents ${PAGE(at) + 1} 0 R >>`])
    parts.push([`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`])
    parts.push([`<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`, jpeg, '\nendstream'])
  })
  pages.forEach(({ title }, at) => parts.push([`<< /Title ${pdfName(title)} /Parent 4 0 R${at ? ` /Prev ${mark(at - 1)} 0 R` : ''}${at < pages.length - 1 ? ` /Next ${mark(at + 1)} 0 R` : ''} /Dest [${PAGE(at)} 0 R /Fit] >>`]))
  // Written as bytes, since the pictures are: every offset counts bytes.
  const chunks: Uint8Array[] = []
  let length = 0
  const put = (one: string | Uint8Array): void => {
    const bytes = typeof one === 'string' ? bytesOf(one) : one
    chunks.push(bytes)
    length += bytes.length
  }
  put('%PDF-1.4\n')
  const at: number[] = []
  parts.forEach((part, index) => {
    at.push(length)
    put(`${index + 1} 0 obj\n`)
    part.forEach(put)
    put('\nendobj\n')
  })
  const xref = length
  put(`xref\n0 ${parts.length + 1}\n0000000000 65535 f \n${at.map((one) => `${String(one).padStart(10, '0')} 00000 n \n`).join('')}`)
  put(`trailer\n<< /Size ${parts.length + 1} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`)
  const out = new Uint8Array(length)
  let from = 0
  for (const one of chunks) (out.set(one, from), (from += one.length))
  return { bytes: out, pages: pages.length }
}

/** Lays the sixteen books into the sandbox: the files into the book's store, then what the person keeps about each. */
export async function layReadingShelf(): Promise<void> {
  const files = await Promise.all(BOOKS.map(async (book) => {
    const cover = book.hasCover === false ? null : await coverOf(book.slug)
    const chapters = await textOf(book.slug)
    if (book.scan) return { book, cover, ...(await scanPdfOf(book, await picturesOf(book.slug))) }
    return { book, cover, ...(book.format === 'epub' ? { bytes: epubOf(book, chapters, cover, await picturesOf(book.slug)), pages: null } : pdfOf(book, chapters)) }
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
