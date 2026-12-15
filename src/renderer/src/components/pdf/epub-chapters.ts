import { useEffect, useState } from "react"
import { call } from "@/lib/haligtree"
import { chapterTitle } from "@/lib/clean-title"
import { compare, fake, fromRange, joinIndir } from "@/vendor/foliate/epubcfi.js"

/** One chapter of an EPUB as the details' strip shows it: its title, where it starts (the reader opens there), and its first lines. */
export type Chapter = { title: string; cfi: string; words: string }

/** How much of a chapter's opening is kept: more than its small printed page holds. */
const WORDS = 600

/** Asked once per book per window; every panel of the same book shares the answer. */
const asked = new Map<string, Promise<Chapter[] | null>>()
/** The answers already in, so a panel opened again has its strip in its first frame. */
const known = new Map<string, Chapter[] | null>()

type Place = { index: number; anchor: (doc: Document) => unknown }
type Opened = {
  toc?: { label?: string; href: string; subitems?: Opened["toc"] }[]
  sections: { linear?: string; cfi?: string; createDocument?: () => Promise<Document> }[]
  resolveHref: (href: string) => Place | null
}

/**
 * An EPUB's chapters: kept with the book after the first time (main/pdf-highlights.ts, as a PDF's page count is), else
 * read once from its file by the reader's own EPUB code (foliate): its table of contents, or its files in reading order
 * where it has none, each with the place it starts and its first lines. Null when the book lists none or cannot be read.
 */
export function epubChapters(src: string, name = ""): Promise<Chapter[] | null> {
  let made = asked.get(src)
  if (!made) {
    made = (async () => {
      const kept = await call<Chapter[] | null>("pdf:chapters", src).catch(() => null)
      if (kept?.length) return kept
      const read = await readChapters(src, name)
      if (!read.length) return null
      void call("pdf:chapters:set", src, read)
      return read
    })()
      .catch((error) => (console.error(error), null))
      .then((got) => (known.set(src, got), got))
    asked.set(src, made)
  }
  return made
}

/** A book's chapters for a panel: undefined while they are read, null when it has none. */
export function useEpubChapters(src: string | null, name = ""): Chapter[] | null | undefined {
  const [got, setGot] = useState<{ src: string; chapters: Chapter[] | null } | null>(null)
  useEffect(() => {
    if (!src) return
    let live = true
    void epubChapters(src, name).then((chapters) => live && setGot({ src, chapters }))
    return () => void (live = false)
  }, [src, name])
  if (!src) return undefined
  if (got?.src === src) return got.chapters
  return known.has(src) ? known.get(src) : undefined
}

/** The chapter a place in the book (a highlight's CFI, the place kept) falls in, counted from 1. */
export function chapterOf(chapters: Chapter[], cfi: string | null | undefined): number {
  if (!cfi) return 1
  let at = 1
  for (const [i, one] of chapters.entries()) {
    try {
      if (compare(one.cfi, cfi) <= 0) at = i + 1
      else break
    } catch {
      break
    }
  }
  return at
}

const HEADINGS = "h1, h2, h3, h4, h5, h6"
const UNREAD = "script, style, title, nav, rt"

/** The first heading at or after a place: the title of a file read in spine order. */
const headingAfter = (from: Element): string => {
  const own = from.matches(HEADINGS) ? from : from.querySelector(HEADINGS)
  return own?.textContent?.replace(/\s+/g, " ").trim() ?? ""
}

/** A chapter's first lines: its words from its start, its headings and its title left out. */
const wordsFrom = (from: Element, title: string): string => {
  const doc = from.ownerDocument
  const walk = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT)
  walk.currentNode = from
  const said = title.toLowerCase()
  let out = ""
  for (let node = walk.nextNode(); node && out.length < WORDS; node = walk.nextNode()) {
    const text = node.nodeValue?.replace(/\s+/g, " ") ?? ""
    if (!text.trim() || node.parentElement?.closest(`${HEADINGS}, ${UNREAD}`)) continue
    // A title set as a plain line ("CHAPTER 1.") rather than a heading, before any words.
    if (!out && text.trim().length < 80 && said.includes(text.trim().toLowerCase())) continue
    out += text
  }
  return out.replace(/\s+/g, " ").trim().slice(0, WORDS)
}

async function readChapters(src: string, name: string): Promise<Chapter[]> {
  const { makeBook } = await import("@/vendor/foliate/view.js")
  const blob = await (await fetch(src)).blob()
  const book = (await makeBook(new File([blob], name || "book.epub", { type: "application/epub+zip" }))) as unknown as Opened
  // Each file read once, however many chapters it holds.
  const docs = new Map<number, Promise<Document | null>>()
  const docOf = (index: number): Promise<Document | null> => {
    if (!docs.has(index)) docs.set(index, book.sections[index]?.createDocument?.().catch(() => null) ?? Promise.resolve(null))
    return docs.get(index)!
  }
  // The contents' chapters themselves: a part that holds chapters stands for them, never beside them.
  type Item = NonNullable<Opened["toc"]>[number]
  const leaves = (items: Item[]): Item[] => items.flatMap((one) => (one.subitems?.length ? leaves(one.subitems) : [one]))
  const wanted: { title: string; place: () => Place | null }[] = book.toc?.length
    ? leaves(book.toc).map((one) => ({
        title: chapterTitle(one.label?.replace(/\s+/g, " ").trim() ?? ""),
        place: () => {
          try {
            return book.resolveHref(one.href)
          } catch {
            return null
          }
        },
      }))
    : book.sections.flatMap((one, index) => (one.linear === "no" ? [] : [{ title: "", place: () => ({ index, anchor: () => 0 }) }]))
  const out: Chapter[] = []
  const seen = new Set<string>()
  for (const want of wanted) {
    const place = want.place()
    if (!place || place.index < 0 || book.sections[place.index]?.linear === "no") continue
    const doc = await docOf(place.index)
    if (!doc?.body) continue
    const found = place.anchor(doc)
    const from = found instanceof Element ? found : doc.body
    // Where it starts, as the reader names a place (view.js getCFI): its file, then its first spot.
    const range = doc.createRange()
    range.selectNodeContents(from)
    range.collapse(true)
    const cfi = joinIndir(book.sections[place.index].cfi ?? fake.fromIndex(place.index), fromRange(range))
    if (seen.has(cfi)) continue
    seen.add(cfi)
    const title = want.title || chapterTitle(headingAfter(from)) || `Section ${out.length + 1}`
    out.push({ title, cfi, words: wordsFrom(from, title) })
  }
  return out
}
