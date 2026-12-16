import { createContext, useContext, useEffect, useMemo, useState } from "react"
import type { PDFDocumentProxy } from "pdfjs-dist"
import { num } from "../../../../main/dates.ts"

/**
 * A book's printed page numbers. A printed book's file rarely starts its page
 * 1 on the file's first page (The Crime Book's covers are "CA" and "CB", so
 * its page 48 is the file's 50th): pdf.js reads the numbers the file carries,
 * and every place the app names a page (the page box, citations, the outline,
 * "You are on p. 48") uses them. Links keep the file's page, so a link kept
 * before still lands where it did. Kept per book in this window's storage, so
 * the shelf and the note's lists can name the printed page without opening it.
 */
const KEY = (src: string): string => `pdf-labels:${src}`
const known = new Map<string, string[] | null>()

/** The printed page numbers kept for a book, or null when it has none of its own. */
export function labelsOf(src: string): string[] | null {
  if (!known.has(src)) {
    let kept: string[] | null = null
    try {
      kept = JSON.parse(localStorage.getItem(KEY(src)) ?? "null")
    } catch {
      kept = null
    }
    known.set(src, Array.isArray(kept) ? kept : null)
  }
  return known.get(src) ?? null
}

/**
 * A label that reads as a page number: digits ("48", "A-3"), roman ("xii") or a cover's two letters ("CA"). A file
 * that names its pages by section instead (Fluent Python's "Cover" and "O'Reilly") gave "p. 96 of O'Reilly" and
 * "p. Cover" (10 Nov): such a page is named by its place in the file.
 */
export const printed = (one: string | undefined): string | undefined => (one && /\d|^[ivxlcdm]+$|^[a-z]{1,2}$/i.test(one.trim()) ? one : undefined)

/** The page as the book prints it ("48", "xii"), else its place in the file. */
export const labelFor = (src: string, n: number): string => printed(labelsOf(src)?.[n - 1]) || String(n)

/**
 * Where you are, with the one count the reader's bar says: the file's pages ("p. 12 of 535"), the printed page named
 * first when the book numbers its own ("p. xii, 12 of 535"). The last page's printed number ("of 511") read as a
 * second total beside the bar's 535.
 */
/**
 * A label a caption can show after "p.": digits ("48", "A-3") or a small roman number ("xii"). A cover's own mark ("C", "CA")
 * is not a page: said as "p. C" it read as a page number (the owner, 8 Dec), so a caption names the file's place alone.
 */
const readsAsNumber = (label: string): boolean => /\d/.test(label) || /^[ivx]+$/i.test(label.trim())

/**
 * The page in two parts, for a place that sets the one that matters apart: where you are as the book prints it ("p. 227"),
 * then its place in the file, quieter ("247 of 423"); one part alone when the book prints no numbers of its own. Four
 * numbers at one weight read as digits (the owner, 1 Dec: "maybe emphasise the important one").
 */
export const pageParts = (src: string, n: number, pages: number): { lead: string; rest: string } => {
  const printedAs = labelFor(src, n)
  // The book's own number is the page; how far in is a share, never a second page number: "p. 42 · 62 / 423" left
  // most people unsure which was the page (the owner, 16 Dec: "most people will not understand which is the page").
  return printedAs === String(n) || !readsAsNumber(printedAs) ? { lead: `p. ${num(n)}`, rest: `of ${num(pages)}` } : { lead: `p. ${printedAs}`, rest: `${Math.round((n / Math.max(1, pages)) * 100)}% through` }
}

export const pageAndCount = (src: string, n: number, pages: number): string => {
  const printedAs = labelFor(src, n)
  const of = `${num(n)} of ${num(pages)}`
  return printedAs === String(n) || !readsAsNumber(printedAs) ? `p. ${of}` : `p. ${printedAs}, ${of}`
}

/** A page of the file from what someone typed: a printed page first ("48" is the page printed 48), else the file's own page. */
export function pageFromLabel(labels: string[] | null, typed: string, pages: number): number | null {
  const text = typed.trim().toLowerCase()
  if (!text) return null
  const at = labels?.findIndex((one) => one.toLowerCase() === text) ?? -1
  if (at >= 0) return at + 1
  return /^\d+$/.test(text) && Number(text) >= 1 && Number(text) <= pages ? Number(text) : null
}

/** Read a book's numbers once it is open; only kept when they differ from the file's own (1, 2, 3…). */
async function learnLabels(src: string, doc: PDFDocumentProxy): Promise<string[] | null> {
  const read = await doc.getPageLabels().catch(() => null)
  const own = read && read.length === doc.numPages && read.some((one, i) => one !== String(i + 1)) ? read : null
  if (JSON.stringify(own) !== JSON.stringify(labelsOf(src))) {
    known.set(src, own)
    if (own) localStorage.setItem(KEY(src), JSON.stringify(own))
    else localStorage.removeItem(KEY(src))
    window.dispatchEvent(new CustomEvent("haligtree:pdf-labels"))
  }
  return own
}

/** The book's printed numbers, read when its document opens: `label(n)` names a page, `find(typed)` reads one typed. */
export function usePageLabels(src: string, doc: PDFDocumentProxy | null): { labels: string[] | null; label: (n: number) => string; find: (typed: string) => number | null } {
  const [labels, setLabels] = useState(() => labelsOf(src))
  useEffect(() => {
    setLabels(labelsOf(src))
    if (doc) void learnLabels(src, doc).then(setLabels)
  }, [src, doc])
  return useMemo(() => ({
    labels,
    label: (n: number) => printed(labels?.[n - 1]) || String(n),
    find: (typed: string) => pageFromLabel(labels, typed, doc?.numPages ?? labels?.length ?? 0),
  }), [labels, doc])
}

/** Every book's printed numbers kept as they change, for a list that names pages (the shelf, Details). */
export function useLabelsChanged(): number {
  const [count, setCount] = useState(0)
  useEffect(() => {
    const on = (): void => setCount((n) => n + 1)
    window.addEventListener("haligtree:pdf-labels", on)
    return () => window.removeEventListener("haligtree:pdf-labels", on)
  }, [])
  return count
}

/** The open book's way of naming a page, for every list beside its pages (thumbnails, outline, Details, chapter cards). */
export const PageLabel = createContext<(n: number) => string>(String)
export const usePageLabel = (): ((n: number) => string) => useContext(PageLabel)
