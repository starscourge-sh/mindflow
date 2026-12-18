/** Small words a title keeps lower case, past its first word. */
const SMALL = new Set(["a", "an", "and", "as", "at", "but", "by", "for", "in", "of", "on", "or", "the", "to", "with"])

/** A number in Roman figures ("XII", "IV"), kept in capitals when a title is cased. */
const ROMAN = /^(?=[ivxlc]{2,}$)c{0,3}(xc|xl|l?x{0,3})(ix|iv|v?i{0,3})$/

/** Each word with its first letter up, small words (past a title's or a sentence's start) and Roman figures as a title keeps them. */
const cased = (title: string): string =>
  title.toLowerCase().replace(/[\p{L}\d'’]+/gu, (word: string, at: number, all: string) =>
    ROMAN.test(word) ? word.toUpperCase() : SMALL.has(word) && !/(^|[.:;!?]\s*)$/.test(all.slice(0, at).trimEnd()) ? word : word[0].toUpperCase() + word.slice(1))

/** A title written all in lower case or all in capitals ("frankenstein", "A COURSE OF PURE MATHEMATICS"), cased as a book's cover is. */
const asTitle = (title: string): string =>
  /\p{L}/u.test(title) && (title === title.toLowerCase() || (title === title.toUpperCase() && /\p{Lu}{2,}\s+\p{Lu}{2,}/u.test(title))) ? cased(title) : title

/** A chapter's name in a book's contents, cased as a contents page sets it: one set all in capitals
 *  ("D. OCTAVIUS CAESAR AUGUSTUS.", "PREFACE") reads "D. Octavius Caesar Augustus.", "Preface", so a narrow
 *  column fits it and a reader can tell one from the next. A short word alone ("NASA", "FAQ") may be an
 *  acronym and is kept, as is any title not all in capitals. */
export const chapterTitle = (title: string): string =>
  title === title.toUpperCase() && /\p{Lu}{2,}\s+\p{Lu}{2,}|\p{Lu}{5,}/u.test(title) ? cased(title) : title

/** An ISBN, 10 or 13 figures with or without dashes, with its "ISBN" or "urn:isbn:" and any brackets round it. */
const ISBN = /[\s([{]*\b(?:urn:)?(?:e?isbn(?:-?1[03])?\s*[:#]?\s*)?(?:97[89][-\s]?)?(?:\d[-\s]?){9}[\dX]\b[\s)\]}]*/gi

/** A title without what download sites and word processors stamp on it ("Cosmos - PDFDrive.com",
 *  "Algebra (z-lib.org)", "Microsoft Word - essay.docx", "The Project Gutenberg eBook #38769: "); a title that is only
 *  such a stamp, a file name or a long number is no title at all. A file name loses a leading "18 - " and its
 *  underscores, and one written all in lower case or capitals is cased as a title. */
export function cleanTitle(raw: string): string {
  const title = raw
    .replace(/\s*[-–|:]?\s*\(?\s*(pdf\s*drive(\.com)?|z-?lib(rary)?(\.(org|sk))?([,\s]*(1lib|z-lib)\.sk)*|libgen(\.\w+)?|www\.\S+|\S+\.(com|org|net))\s*\)?\s*/gi, " ")
    // An ISBN a publisher put in the book's own title ("Ten Caesars 9781501193095", "ISBN 978-1-5011-9309-5"): the
    // reader's title bar showed it as the name (the owner, 2 Dec, work list "Carried from before").
    .replace(ISBN, " ")
    .replace(/^[\s\-–|:,;]+|[\s\-–|:,;]+$/g, "")
    .replace(/^microsoft (word|powerpoint) - /i, "")
    .replace(/^\s*(the )?project gutenberg('s)? e-?book( #\d+)?\s*(of\b|[:,.-])?\s*/i, "")
    .replace(/\.(docx?|pptx?|indd|pdf|epub)$/i, "")
    .replace(/^\s*\d{1,3}\s*[-–.]\s+/, "")
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .trim()
  return /^(untitled|title|document|\d{5,})$/i.test(title) ? "" : asTitle(title)
}

/**
 * What a book is called where it was kept under `name`. A PDF goes by the name its file came with, as the person named
 * it; `kept`, the title written inside the file, only when that name says nothing ("document.pdf", "20231104.pdf").
 * Downloads often carry an inner title nobody chose ("draft7 FINAL v2"), and renaming the file is how a person names
 * it (the owner, 19 Dec). One file brought in under two names is called by each where it is under each. An EPUB goes
 * by its own title, as before. Shared by main and the window, so search, the shelf and the reader say the same.
 */
export function bookName(src: string, name: string, kept?: string | null): string {
  const epub = /\.epub$/i.test(src) || /\.epub$/i.test(name)
  const plain = name.replace(/\.(pdf|epub)$/i, ''), named = cleanTitle(plain)
  return (epub ? kept || named : named || kept) || plain || (epub ? 'Book' : 'PDF')
}
