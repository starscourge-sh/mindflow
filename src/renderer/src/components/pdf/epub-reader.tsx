import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { Marquee } from "@/components/haligtree/marquee"
import { ChevronDown, ChevronUp, PanelLeft, PanelRight, Search, Sparkles, Type, X } from "lucide-react"
import type { Relocated, Spread, View } from "@/vendor/foliate/view.js"
import { Button } from "@/components/tiptap-ui-primitive/button"
import { ContextMenu, ContextMenuContent, ContextMenuTrigger } from "@/components/ui/context-menu"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { FitActions, Island, POP_ISLANDS, PanelRow, listEnd } from "@/components/haligtree/ui"
import { Orb } from "@/components/haligtree/orb"
import { BLANK } from "@/lib/blanks"
import { chapterTitle, cleanTitle, sameName } from "@/lib/clean-title"
import { call, haligtree, useLive, type Settings } from "@/lib/haligtree"
import { named, useStudyAi } from "@/lib/study-ai"
import { said } from "@/lib/host"
import { touch } from "@/lib/open-today"
import { useReadPages } from "@/lib/pages-read"
import { chime, pageTurn } from "@/lib/sound"
import { keysHere, usePane } from "@/lib/split"
import { still } from "@/lib/motion"
import { Roll } from "@/lib/roll"
import { detailsOutHere, showDetails, useDetailsShown } from "@/lib/reading"
import { MarkMenu, PickedMenu, WhyAfter, blankOf, cited, lastColor, markCss, readKey, rememberColor, type MarkColor, type Picked, type ReadActions } from "./read-bar"
import { PdfOutline, PdfRail, type OutlineRow } from "./pdf-rail"
import { PageLabel } from "./pdf-labels"
import { ReadDetails } from "./pdf-details"
import { ChapterCards, type CardsBook } from "./chapter-cards"
import { LookUpCard, type LookedUpIn } from "./look-up"
import { usePdfCover } from "./pdf-cover"
import type { PdfMark } from "./pdf-pages"
import { LOOKS, PAGE_COLOURS, usePageLook } from "./paper"
import { LookArt, PagesArt } from "./view-tiles"
import { bookPlaces, epubLink, learnTitle, pdfFocus, pdfName } from "./pdf-reader"
import { num, plural } from "../../../../main/dates"
import { clip } from "../../../../main/clip"
import "./pdf.css"

/** How a book set in type reads: its face, its size, the room between its lines, and one page or two side by side. */
/** How a book set in type reads: its face, its size, the room between its lines, and its layout: one long page scrolled
 * (the PDF reader's "Continuous scroll", the default), or pages turned, one or two side by side. */
type Reading = { font: "app" | "classic" | "plain" | "book"; size: number; spacing: "tight" | "normal" | "loose"; pages: 1 | 2; scroll: boolean }
const READING_KEY = "epub-reading"
const FONT_KEY = "epub-font"
const FONTS: { id: Reading["font"]; label: string; family: string | null }[] = [
  { id: "book", label: "The book's", family: null },
  { id: "app", label: "Haligtree", family: null },
  { id: "classic", label: "Classic", family: "'Iowan Old Style', 'Palatino', Georgia, serif" },
  { id: "plain", label: "Plain", family: "-apple-system, system-ui, sans-serif" },
]
const SIZES = [0.85, 0.92, 1, 1.1, 1.2, 1.35, 1.5]
const SPACINGS: { id: Reading["spacing"]; label: string; height: number }[] = [
  { id: "tight", label: "Tight", height: 1.35 },
  { id: "normal", label: "Even", height: 1.55 },
  { id: "loose", label: "Loose", height: 1.8 },
]
const readingNow = (): Reading => {
  const kept = (() => {
    try {
      return JSON.parse(localStorage.getItem(READING_KEY) ?? "{}") as Partial<Reading>
    } catch {
      return {}
    }
  })()
  // A book never set reads in its own type, as a printed book and Apple Books have it. The face is kept by itself, only
  // once picked: kept with the rest, any other change wrote the old default (the app's face) as if chosen.
  const font = localStorage.getItem(FONT_KEY) as Reading["font"] | null
  return { font: FONTS.some((one) => one.id === font) ? font! : "book", size: SIZES.includes(kept.size ?? 1) ? (kept.size ?? 1) : 1, spacing: kept.spacing ?? "normal", pages: kept.pages === 1 ? 1 : 2, scroll: kept.scroll !== false }
}

/** The face the reader sets books in, for a small printed page of one outside it (the details' strip): the face picked,
 * or for "The book's", which only its own file knows, the reader's printed serif. */
export const readingFace = (): string => {
  const { font } = readingNow()
  return font === "app" ? "var(--font-sans)" : (FONTS.find((one) => one.id === font)?.family ?? FONTS.find((one) => one.id === "classic")!.family!)
}

/** The app's own face for the book's pages: its family as the app resolves it, and its @font-face rules, whose files the page inside the frame cannot see otherwise. */
function appFace(): { family: string; faces: string } {
  const family = getComputedStyle(document.documentElement).getPropertyValue("--font-sans").trim() || "Georgia, serif"
  const names = family.split(",").map((one) => one.trim().replace(/^['"]|['"]$/g, ""))
  const faces: string[] = []
  for (const sheet of document.styleSheets) {
    let rules: CSSRuleList
    try {
      rules = sheet.cssRules
    } catch {
      continue
    }
    for (const rule of rules)
      if (rule instanceof CSSFontFaceRule && names.includes(rule.style.getPropertyValue("font-family").trim().replace(/^['"]|['"]$/g, "")))
        faces.push(rule.cssText.replace(/url\((['"]?)([^'")]+)\1\)/g, (_, __, url: string) => `url("${new URL(url, sheet.href ?? location.href).href}")`))
  }
  return { family, faces: faces.join("\n") }
}

/** A colour as the page inside the frame can use it: the theme's own, read out to a plain value. */
const plainColour = (css: string): string => {
  const probe = document.createElement("span")
  probe.style.color = css
  document.body.append(probe)
  const out = getComputedStyle(probe).color
  probe.remove()
  return out
}

/**
 * The book's own styles tamed to the reader's: its paper and ink, the chosen face, size and line spacing, and a
 * picture that stands alone centred, its box never wider than the page (a book that sets a plate's box to 600px laid
 * the next page's words over it). It stays in the flow of the words, as Apple Books sets it: forced onto a page of its
 * own, every worked line of a maths book (each a picture) took a page, its heading left alone on the page before.
 * A picture too tall for what is left of a page goes on to the next whole (pictures never break). The book's own colours (its links, a box's frame) stay as it set
 * them, put right after it loads only where they cannot be read on the chosen page (`tameColours`).
 */
function bookCss(reading: Reading, look: keyof typeof PAGE_COLOURS): string {
  const { background, foreground } = PAGE_COLOURS[look]
  const font = reading.font === "book" ? null : reading.font === "app" ? appFace() : { family: FONTS.find((one) => one.id === reading.font)!.family!, faces: "" }
  const height = SPACINGS.find((one) => one.id === reading.spacing)!.height
  return `${font?.faces ?? ""}
@namespace epub "http://www.idpf.org/2007/ops";
html { --theme-bg-color: ${background}; color-scheme: ${look === "dark" ? "dark" : "light"}; background: ${background} !important; color: ${foreground} !important; font-size: ${Math.round(reading.size * 100)}% !important; }
body { background: transparent !important; color: inherit !important; }
${font ? `body, body :is(p, div, span, li, blockquote, dd, dt, td, th, h1, h2, h3, h4, h5, h6, em, i, b, strong, cite, small, a) { font-family: ${font.family} !important; }` : ""}
p, li, blockquote, dd { line-height: ${height} !important; hyphens: auto; }
a, a:link, a:visited { text-decoration-thickness: 1px; }
pre { white-space: pre-wrap !important; }
:is(div, p, figure):has(> :is(img, svg):only-child) { text-align: center; }
:is(div, figure):has(img, svg) { max-width: 100% !important; box-sizing: border-box; }
aside[epub|type~="footnote"], aside[epub|type~="endnote"], aside[epub|type~="rearnote"] { display: none; }
::selection { background: color-mix(in srgb, ${plainColour("var(--tt-brand-color-500)")} 30%, transparent); }
`
}

/** A colour the page's style gives, as red, green, blue and alpha (0 to 255, alpha 0 to 1); null for one it cannot read. */
const rgbOf = (css: string): [number, number, number, number] | null => {
  const m = /^rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)$/.exec(css.trim())
  return m ? [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])] : null
}
const glow = ([r, g, b]: number[]): number => {
  const one = (c: number): number => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
  return 0.2126 * one(r) + 0.7152 * one(g) + 0.0722 * one(b)
}
/** How far apart two colours read, as WCAG counts it: 1 the same, 21 black on white. */
const contrast = (a: number[], b: number[]): number => {
  const [x, y] = [glow(a), glow(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}
const mix = (a: number[], b: number[], t: number): number[] => a.slice(0, 3).map((one, i) => Math.round(one + (b[i] - one) * t))
const rgbCss = ([r, g, b]: number[]): string => `rgb(${r}, ${g}, ${b})`

/**
 * The book's own colours kept where they read on the chosen page, as Apple Books keeps them: its links' blue, a box's red
 * frame. A colour that cannot be read there (black words on the dark page, the browser's deep blue link on it) is drawn
 * toward the page's ink until it can, keeping its hue; a grey one becomes the ink. A light box on the dark page (or a dark
 * one on a light page) loses its fill, and a frame that vanishes into the page is drawn faintly in the ink. Only colours
 * the book set: what the page inherits is the ink already. Each element's own colours are read once, so a change of page
 * is put right from the book's, never from the last page's.
 */
const ownColours = new WeakMap<Element, { color: number[] | null; fill: number[] | null; frame: number[] | null }>()
function tameColours(doc: Document, look: keyof typeof PAGE_COLOURS): void {
  const view = doc.defaultView
  if (!view || !doc.body) return
  const paper = rgbOf(plainColour(PAGE_COLOURS[look].background))!
  const ink = rgbOf(plainColour(PAGE_COLOURS[look].foreground))!
  for (const el of doc.body.querySelectorAll<HTMLElement>("*")) {
    if (!el.style) continue
    let own = ownColours.get(el)
    if (!own) {
      const style = view.getComputedStyle(el)
      const up = el.parentElement ? view.getComputedStyle(el.parentElement).color : ""
      const fill = rgbOf(style.backgroundColor)
      const frame = parseFloat(style.borderTopWidth) || parseFloat(style.borderLeftWidth) ? rgbOf(style.borderTopColor) : null
      own = { color: style.color !== up || el.localName === "a" ? rgbOf(style.color) : null, fill: fill && fill[3] > 0.5 ? fill : null, frame }
      ownColours.set(el, own)
    }
    // Its fill, kept when it sits quietly on this page; a box that would glare on it (or vanish) is let go.
    const keepFill = !!own.fill && contrast(own.fill, paper) < 2.2
    const ground = keepFill ? own.fill! : paper
    if (own.fill) el.style.setProperty("background-color", keepFill ? rgbCss(own.fill) : "transparent", "important")
    if (own.color) {
      const grey = Math.max(...own.color.slice(0, 3)) - Math.min(...own.color.slice(0, 3)) < 24
      let shown = own.color
      for (let t = 0.25; contrast(shown, ground) < 4.5 && t <= 1; t += 0.25) shown = grey ? ink : mix(own.color, ink, t)
      el.style.setProperty("color", rgbCss(shown), "important")
    }
    if (own.frame) el.style.setProperty("border-color", contrast(own.frame, paper) < 1.6 ? rgbCss(mix(paper, ink, 0.3)) : rgbCss(own.frame), "important")
  }
}

/** The reader's page layout, the same for the open book and the one laid out out of sight to count the contents. */
function layOut(r: View["renderer"], reading: Reading, look: keyof typeof PAGE_COLOURS): void {
  r.setAttribute("flow", reading.scroll ? "scrolled" : "paginated")
  r.setAttribute("max-column-count", String(reading.pages))
  // Each page fills its half of the sheet, as Apple Books lays it: a line kept to a comfortable length only once a
  // page would pass 1,000px (a very wide window), where 640px left a third of a wide sheet empty.
  // Scrolled, the words run in one column of a comfortable length down sheets as wide as a PDF's pages.
  r.setAttribute("max-inline-size", reading.scroll ? "760px" : "1000px")
  // Two pages side by side (when asked for) once each can be 440px wide.
  r.setAttribute("min-inline-size", "440px")
  r.setAttribute("gap", "6%")
  r.setAttribute("margin", "44px")
  r.setStyles(bookCss(reading, look))
}

/**
 * A book's pages as they are drawn: how many columns (pages) each chapter's file fills at the reader's size and type, the
 * pages side by side (1 or 2), and where each contents entry is drawn (its file, and its column there).
 */
type Count = { cols: number[]; columns: number; at: Record<string, [number, number]> }
/** Each file's first page, numbered from the cover, p. 1. With two pages side by side the cover sits on the right page. */
const startsOf = (count: Count): number[] => {
  let next = 1
  return count.cols.map((n) => ((next += n), next - n))
}
/** Which files start on a spread's right page: an odd page, with two side by side, as a printed book's are. */
const leadsOf = (count: Count): ((index: number) => number) => {
  const starts = startsOf(count)
  return (index) => (count.columns === 2 ? (starts[index] ?? 0) % 2 : 0)
}
// "scroll4": a scrolled chapter's pages are its sheets as drawn (a sheet the desk's height less its inset, lines never
// cut by its edge); counts kept the old ways are not reused.
const countKey = (src: string, sheet: string, reading: Reading): string => `epub-count:${src}|${sheet}|${reading.scroll ? "scroll4" : reading.pages}|${reading.font}|${reading.size}|${reading.spacing}`
const COUNTS = "epub-counts"
const keptCount = (key: string): Count | null => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") as Count | null
  } catch {
    return null
  }
}
/** Kept for the last 24 sizes and types a book was counted at, the oldest let go. */
const keepCount = (key: string, count: Count): void => {
  try {
    const keys = (JSON.parse(localStorage.getItem(COUNTS) ?? "[]") as string[]).filter((one) => one !== key)
    keys.push(key)
    for (const old of keys.splice(0, Math.max(0, keys.length - 24))) localStorage.removeItem(old)
    localStorage.setItem(key, JSON.stringify(count))
    localStorage.setItem(COUNTS, JSON.stringify(keys))
  } catch {
    // A full store keeps nothing: the book is counted again next time.
  }
}

/** A book's contents, flat, in reading order: each entry's title, its depth, and where it goes. */
type Entry = OutlineRow & { href: string; /** Its page is where it is drawn, counted. */ counted?: boolean }
const flatten = (items: { label: string; href: string; subitems?: unknown[] }[] | undefined, depth = 0): Entry[] =>
  (items ?? []).flatMap((one) => [{ title: chapterTitle(one.label?.trim() || "Untitled"), depth, page: 0, href: one.href }, ...flatten(one.subitems as typeof items, depth + 1)])

/** The book's title as its package names it: a plain title, or the first of its languages'. */
const titleOf = (title: unknown): string => (typeof title === "string" ? title : title && typeof title === "object" ? String(Object.values(title)[0] ?? "") : "")
const nameOf = (one: unknown): string => (typeof one === "string" ? one : one && typeof one === "object" ? titleOf((one as { name?: unknown }).name) : "")

/**
 * How far into its chapter's file a place is, as a share: the pages are counted by the chapters' file sizes (1,500
 * bytes a page), so a place counts by the file before it too (its markup and all), never by its words alone, or a
 * chapter heavy with markup would put a highlight pages before where the bar says it is.
 */
function markupShare(doc: Document, node: Node, offset: number): number {
  const before = doc.createRange()
  before.setStart(doc.documentElement, 0)
  before.setEnd(node, offset)
  const box = doc.createElement("div")
  box.appendChild(before.cloneContents())
  return Math.min(1, box.innerHTML.length / Math.max(1, doc.documentElement.outerHTML.length))
}

/**
 * An EPUB, read in the reader the PDFs have: the book set in type and laid out to the pane as a printed book is, one
 * page or two side by side by the room there is, turned by the arrow keys, Space or a swipe (a click only ever picks
 * or places), gliding as it turns. Two pages are packed as a printed book's: the cover alone on the right page, and a
 * chapter that ends on a left page has the next one's first page beside it. Its pages are the pages drawn, counted
 * once for the whole book at the window's size and type (as Apple Books counts them), numbered at each page's foot;
 * a book that carries its printed page numbers names those on the bar. Where you are is kept as you read, by the
 * words on screen (a CFI), and found again on opening.
 * Highlights, gems, cards, Look up, the contents, Find and Details are the PDF reader's own, kept by CFI.
 *
 * Rendered by foliate-js (MIT), vendored: it lays out reflowable EPUB in paged columns, counts locations by size,
 * reads page lists, finds text and draws highlights by CFI. epub.js (BSD) was the other choice; it has not had a
 * release since 2020 and counts its locations by laying out every chapter, which is slow on a long book.
 */
export function EpubReader({ src, name, at, page: pageAsked, onPlace }: { src: string; name: string; at?: string; /** A page asked for ("Continue at p. 12", a ribbon), when it is not the place kept. */ page?: number; onPlace?: (cfi: string) => void }): React.JSX.Element {
  // The page to put the book at once its pages are counted (below), or null when the place kept (its words) is the one.
  const byPage = useRef<number | null>(null)
  const pane = usePane()
  const host = useRef<HTMLDivElement>(null)
  const main = useRef<HTMLDivElement>(null)
  const view = useRef<View | null>(null)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState<string | null>(null)
  const [title, setTitle] = useState(() => pdfName(src, name))
  const [author, setAuthor] = useState("")
  const [here, setHere] = useState<Relocated | null>(null)
  const [toc, setToc] = useState<Entry[]>([])
  const [marks, setMarks] = useState<PdfMark[]>([])
  const marksNow = useRef(marks)
  marksNow.current = marks
  const [reading, setReadingState] = useState(readingNow)
  const readingNowRef = useRef(reading)
  readingNowRef.current = reading
  const [look, setLook] = usePageLook()
  const lookNow = useRef(look)
  lookNow.current = look
  const cover = usePdfCover(src, name)
  const detailsOut = useDetailsShown()
  const [rail, setRail] = useState(() => localStorage.getItem("epub-rail") === "1")
  const [wide, setWide] = useState(0)
  useLayoutEffect(() => {
    const box = main.current?.parentElement
    if (!box) return
    setWide(box.getBoundingClientRect().width)
    const watch = new ResizeObserver(([one]) => setWide(one.contentRect.width))
    watch.observe(box)
    return () => watch.disconnect()
  }, [])
  const detailsFit = wide >= 900
  // A wide pane opens with Details beside the book, as a PDF's does.
  useLayoutEffect(() => (pane && (main.current?.parentElement?.getBoundingClientRect().width ?? 0) >= 1200 ? detailsOutHere(pane) : undefined), []) // eslint-disable-line react-hooks/exhaustive-deps

  const setReading = (to: Partial<Reading>): void =>
    setReadingState((was) => {
      const next = { ...was, ...to }
      const { font, ...rest } = next
      localStorage.setItem(READING_KEY, JSON.stringify(rest))
      if (to.font) localStorage.setItem(FONT_KEY, font)
      return next
    })
  // The book's pages, counted as drawn (below), and the sheet's size they were counted at.
  const [count, setCount] = useState<Count | null>(null)
  const [sheet, setSheet] = useState("")
  useEffect(() => {
    const box = host.current
    if (!box) return
    // Counted again once a resize has settled: a drag of the window's edge counts once, at its end.
    let settle = 0
    const watch = new ResizeObserver(() => {
      const now = `${Math.round(box.clientWidth)}x${Math.round(box.clientHeight)}`
      window.clearTimeout(settle)
      if (box.clientWidth) settle = window.setTimeout(() => setSheet(now), sheetNow.current ? 400 : 0)
    })
    watch.observe(box)
    return () => (watch.disconnect(), window.clearTimeout(settle))
  }, [])
  const sheetNow = useRef(sheet)
  sheetNow.current = sheet
  const starts = useMemo(() => (count ? startsOf(count) : null), [count])
  const pages = count ? count.cols.reduce((sum, one) => sum + one, 0) : 0
  // The pages drawn on the spread on screen, left to right: a number for each, null for a half left empty.
  const [shown, setShown] = useState<Spread | null>(null)
  // A turn into the next chapter glides over a blank spread before the chapter is put in: the numbers hold till it is.
  const heldSpread = useRef<(number | null)[]>([])
  const onSpread = useMemo((): (number | null)[] => {
    if (!shown || !count || !starts) return []
    if (shown.page < 1 || shown.page > shown.spreads || starts[shown.index] === undefined) return heldSpread.current
    return (heldSpread.current = Array.from({ length: shown.columns }, (_, i) => {
      const slot = (shown.page - 1) * shown.columns + i
      const drawn = (slot >= shown.lead && slot < shown.slots) || (shown.side === "left" && i === 0) || (shown.side === "right" && i === 1)
      const n = starts[shown.index] + slot - shown.lead
      return drawn && n >= 1 && n <= pages ? n : null
    }))
  }, [shown, count, starts, pages])
  const page = onSpread.find((one) => one !== null) ?? 0
  // The contents, each entry on the page it is drawn on (blank till counted).
  const contents = useMemo<Entry[]>(() => {
    let last = 0
    return toc.map((one) => {
      const place = count?.at[one.href]
      const at = place && starts ? starts[place[0]] + place[1] : count ? last : 0
      last = at || last
      return { ...one, page: at, counted: !!at }
    })
  }, [toc, count, starts])
  // Five cards from the chapter you are in, by the Mac's own model, docked where Details opens: as a PDF has them.
  const ai = useStudyAi(useLive(haligtree.settings, null as Settings | null))
  const [chaptering, setChaptering] = useState(false)
  const chapterCards = (): void => (chime(chaptering ? "fold" : "slide"), setChaptering(!chaptering))
  /** A counted page's words: its share of its chapter's text, read from the book's own file. */
  const texts = useRef(new Map<number, Promise<string>>())
  const cardsBook = useMemo<CardsBook>(() => ({
    pages,
    textOf: async (n) => {
      const v = view.current
      if (!v || !count || !starts) return ""
      const index = Math.max(0, starts.findLastIndex((first, i) => count.cols[i] > 0 && first <= n))
      const section = (v.book.sections as { createDocument?: () => Promise<Document> }[])[index]
      if (!texts.current.has(index)) texts.current.set(index, section?.createDocument?.().then((doc) => (doc.body?.innerText || doc.body?.textContent || "").replace(/\n{3,}/g, "\n\n"), () => "") ?? Promise.resolve(""))
      const text = await texts.current.get(index)!
      const cols = Math.max(1, count.cols[index])
      const share = (n - starts[index]) / cols
      return text.slice(Math.floor(share * text.length), Math.ceil((share + 1 / cols) * text.length))
    },
  }), [pages, count, starts])

  // Opened: into Recent, as a PDF is.
  useEffect(() => {
    touch("pdf", pdfFocus(src, name))
    void call("home:opened", "pdf", pdfFocus(src, name))
  }, [src, name])

  /** The counted page a place in a chapter falls on: its share of the book, by the chapters' sizes and its share of its chapter's file. */
  const pageOf = useCallback((index: number, share: number): number => {
    const v = view.current
    if (!v) return 1
    const sizes = v.book.sections.map((one) => (one.linear !== "no" && one.size > 0 ? one.size : 0))
    const before = sizes.slice(0, index).reduce((sum, one) => sum + one, 0)
    const total = Math.max(1, Math.ceil(sizes.reduce((sum, one) => sum + one, 0) / 1500))
    return Math.min(total, Math.floor((before + share * (sizes[index] ?? 0)) / 1500) + 1)
  }, [])

  // The book, opened once: read from the store as a file, laid out, and put at the place asked for or the one kept.
  useEffect(() => {
    let live = true
    const box = host.current
    if (!box) return
    let made: View | null = null
    void (async () => {
      try {
        await import("@/vendor/foliate/view.js")
        const blob = await (await fetch(src)).blob()
        if (!live) return
        made = document.createElement("foliate-view") as View
        made.className = "epub-reader-view"
        box.append(made)
        await made.open(new File([blob], name || "book.epub", { type: "application/epub+zip" }))
        if (!live) return
        view.current = made
        const book = made.book
        // The package's dc:title, without an ISBN a publisher put in it (cleanTitle): never the ISBN as the name.
        const named = cleanTitle(titleOf(book.metadata?.title))
        if (named) (setTitle(named), learnTitle(src, named))
        setAuthor([book.metadata?.author].flat().map(nameOf).filter(Boolean).join(", "))
        setToc(flatten(book.toc))
        const renderer = made.renderer
        made.addEventListener("relocate", (event) => (setHere((event as CustomEvent<Relocated>).detail), setShown(renderer.spread)))
        // A neighbour's page shown in a spread's empty half, or let go: the feet's numbers follow.
        renderer.addEventListener("spread", () => setShown(renderer.spread))
        made.addEventListener("load", (event) => wire((event as CustomEvent<{ doc: Document; index: number }>).detail))
        made.addEventListener("draw-annotation", (event) => draw((event as CustomEvent).detail))
        made.addEventListener("create-overlay", (event) => {
          const { index } = (event as CustomEvent<{ index: number }>).detail
          for (const one of marksNow.current) if (one.cfi && sectionOf(one.cfi) === index) void made?.addAnnotation({ value: one.cfi, color: one.color })
        })
        made.addEventListener("show-annotation", (event) => setLit(marksNow.current.find((one) => one.cfi === (event as CustomEvent<{ value: string }>).detail.value)?.id ?? null))
        // Links inside the book turn to their place; a link out of it opens in the browser, never in the frame.
        made.addEventListener("external-link", (event) => {
          event.preventDefault()
          window.open((event as CustomEvent<{ href: string }>).detail.href, "_blank", "noopener")
        })
        const placed = at && at.startsWith("epubcfi(") ? null : await call<{ cfi: string | null; page: number; pages: number } | null>("pdf:place", src)
        const kept = at && at.startsWith("epubcfi(") ? at : placed?.cfi
        // By its page: one asked for that is not the place kept (a ribbon), or a place kept with no words to find it by.
        // "Continue at p. 388" opened an EPUB on its first page: the page asked was never handed to this reader.
        byPage.current = pageAsked && pageAsked > 1 && !(at && at.startsWith("epubcfi(")) && (!kept || pageAsked !== placed?.page) ? pageAsked : !kept && placed?.page && placed.page > 1 ? placed.page : null
        // Counted before at this size and type: packed from the first spread drawn, never re-laid under the reader.
        const counted = sheetNow.current ? keptCount(countKey(src, sheetNow.current, readingNow())) : null
        if (counted) (made.renderer.setLeads(leadsOf(counted)), setCount(counted))
        await made.init({ lastLocation: kept ?? null, showTextStart: true })
        if (!live) return
        setReady(true)
        // Opened is read, from the first page drawn, as a PDF is: the place it had, read now, or its first page. Kept only
        // once the pages were counted (8 seconds for Moby-Dick), a long book opened and left sooner was “New” and “Last
        // read: Not yet” still (22 Dec). The count then puts its own numbers in.
        const from = placed ?? { page: 1, pages: made.lastLocation?.location?.total ?? 1, cfi: made.lastLocation?.cfi }
        if (!at && from.cfi) void call("pdf:read", src, from.page, Math.max(from.page, from.pages), from.cfi)
      } catch (error) {
        console.error(error)
        if (live) setFailed("This book could not be opened: its file is not an EPUB the reader can lay out.")
      }
    })()
    return () => {
      live = false
      made?.close()
      made?.remove()
      view.current = null
    }
  }, [src]) // eslint-disable-line react-hooks/exhaustive-deps

  // Its highlights, kept with the book.
  useEffect(() => void call<PdfMark[]>("pdf:highlights", src).then((all) => setMarks(all ?? [])), [src])
  // Drawn once the book is up, and again as they change.
  const drawnCfis = useRef(new Set<string>())
  useEffect(() => {
    const v = view.current
    if (!v || !ready) return
    const now = new Set(marks.flatMap((one) => (one.cfi ? [one.cfi] : [])))
    for (const cfi of drawnCfis.current) if (!now.has(cfi)) void v.deleteAnnotation({ value: cfi })
    for (const one of marks) if (one.cfi) void v.addAnnotation({ value: one.cfi, color: one.color })
    drawnCfis.current = now
  }, [marks, ready])
  const overlayer = useRef<typeof import("@/vendor/foliate/overlayer.js").Overlayer | null>(null)
  useEffect(() => void import("@/vendor/foliate/overlayer.js").then((one) => (overlayer.current = one.Overlayer)), [])
  const draw = ({ draw: put, annotation }: { draw: (how: unknown, options?: Record<string, unknown>) => void; annotation: { color?: string | null } }): void => {
    const how = overlayer.current
    if (!how) return
    const colour = plainColour(markCss(annotation.color))
    if (annotation.color === "later") put(how.underline, { color: colour, width: 2 })
    else put(how.highlight, { color: colour })
    // How many have been drawn on the pages: the reader's probe reads it, as the frame's own drawing is out of its reach.
    if (host.current) host.current.dataset.drawn = String(Number(host.current.dataset.drawn ?? 0) + 1)
  }
  const sectionOf = (cfi: string): number => {
    try {
      return (view.current as unknown as { resolveNavigation: (cfi: string) => { index: number } } | null)?.resolveNavigation(cfi)?.index ?? -1
    } catch {
      return -1
    }
  }

  // The book's pages, counted as they are drawn (Apple Books' way): each chapter's file laid out once, out of sight, at
  // the reader's own size and type, its columns counted, and each contents entry's column read where it is drawn. Kept
  // for that size and type, so the book opens on its numbers at once the next time; counted again when either changes.
  useEffect(() => {
    const v = view.current
    const box = host.current
    if (!ready || !v || !box || !sheet) return
    const key = countKey(src, sheet, reading)
    const kept = keptCount(key)
    if (kept) return void setCount(kept)
    let live = true
    let working = true
    const quiet = document.createElement("foliate-view") as View
    quiet.className = "epub-reader-view epub-reader-quiet"
    quiet.setAttribute("aria-hidden", "true")
    quiet.inert = true
    box.append(quiet)
    // Put away once counted, or as the reader closes or changes: nothing of it outlives its use.
    let away = false
    const gone = (): void => {
      if (away) return
      away = true
      quiet.close()
      quiet.remove()
    }
    void (async () => {
      try {
        await quiet.open(new File([await (await fetch(src)).blob()], name || "book.epub", { type: "application/epub+zip" }))
        if (!live) return
        quiet.renderer.setAttribute("alone", "")
        layOut(quiet.renderer, reading, lookNow.current)
        const book = v.book as unknown as { resolveHref: (href: string) => { index: number; anchor: (doc: Document) => unknown } | null }
        const found = toc.map((one) => {
          try {
            return book.resolveHref(one.href)
          } catch {
            return null
          }
        })
        const cols: number[] = []
        const at: Count["at"] = {}
        for (const [index, section] of v.book.sections.entries()) {
          if (section.linear === "no") {
            cols.push(0)
            continue
          }
          await quiet.renderer.goTo({ index, anchor: () => 0 })
          if (!live) return
          const doc = quiet.renderer.getContents().find((one) => one.index === index)?.doc
          await doc?.fonts?.ready
          // Its pictures in too: a cover counted before it came in was counted at another size than it is drawn.
          await Promise.all([...(doc?.images ?? [])].map((one) => one.decode().catch(() => undefined)))
          // Two frames: the chapter's new height is measured after the first frame's layout.
          await new Promise(requestAnimationFrame)
          await new Promise(requestAnimationFrame)
          if (!live) return
          const spread = quiet.renderer.spread
          cols.push(spread.slots)
          const column = quiet.renderer.size / Math.max(1, spread.columns)
          toc.forEach((one, n) => {
            const place = found[n]
            if (!place || place.index !== index || !doc || at[one.href]) return
            const mark = place.anchor(doc) as { getBoundingClientRect?: () => DOMRect } | null
            const box = typeof mark?.getBoundingClientRect === "function" ? mark.getBoundingClientRect() : null
            // Scrolled, its page down the chapter, counted from the chapter's top as the reader counts it; paged, its column.
            const frame = doc.defaultView?.frameElement
            const above = frame ? frame.getBoundingClientRect().top - (frame.parentElement?.getBoundingClientRect().top ?? 0) : 0
            const slot = spread.flow === "scrolled" ? Math.floor(((box?.top ?? 0) + above) / quiet.renderer.pitch) : Math.floor(((box?.left ?? 0) + 1) / column)
            at[one.href] = [index, Math.max(0, Math.min(spread.slots - 1, slot))]
          })
        }
        const counted: Count = { cols, columns: quiet.renderer.spread.columns, at }
        keepCount(key, counted)
        if (live) setCount(counted)
      } catch (error) {
        console.error(error)
      } finally {
        working = false
        gone()
      }
    })()
    // Closed while a file is being laid out, foliate's own steps still running would reach a page already gone: it is
    // put away as soon as the step under way ends (each step checks `live`).
    return () => {
      live = false
      if (!working) gone()
    }
  }, [ready, sheet, reading.pages, reading.font, reading.size, reading.spacing, toc]) // eslint-disable-line react-hooks/exhaustive-deps
  // Packed by the count: each file that starts on an odd page starts on a spread's right page.
  useEffect(() => {
    const r = view.current?.renderer
    if (!r || !ready || !count) return
    r.setLeads(leadsOf(count))
    // Scrolled, each page's number down the long page.
    const firsts = startsOf(count)
    r.pageMarks = (index) => (count.cols[index] ? firsts[index] : undefined)
    r.remark()
  }, [ready, count])
  // The contents entry you are in. An entry for the cover names the cover's page alone: the pages after it and before
  // the next entry (a publisher's sign-up page, the title page) said "Cover" in the bar and lit the Cover row.
  const tocItem = useMemo(() => {
    const item = here?.tocItem
    const book = view.current?.book
    if (!item || !book?.resolveHref) return item ?? null
    const at = book.resolveHref(item.href)?.index
    if (at == null || at === here?.section?.current) return item
    const cover = /^\s*(front\s+)?cover\s*$/i.test(item.label ?? "")
      || !!book.landmarks?.some((one) => one.type.includes("cover") && book.resolveHref?.(one.href)?.index === at)
    return cover ? null : item
  }, [here?.tocItem, here?.section?.current])
  const hereAt = useMemo(() => {
    const href = tocItem?.href
    const exact = href ? contents.findIndex((one) => one.href === href) : -1
    // Past the cover and before the next entry: no row is the one you are in.
    if (here?.tocItem && !tocItem) return -1
    return exact >= 0 ? exact : contents.reduce((found, one, index) => (one.page && one.page <= page ? index : found), -1)
  }, [tocItem, here?.tocItem, contents, page])
  // The chapter by its name: a contents entry of only a number or mark ("(71)") gives way to the named one it sits under.
  // A chapter named as the book is not said twice: the bar read "Moby-Dick Moby-Dick" on its first page.
  const chapter = ((label) => (sameName(label, title) ? "" : label))(((label) => (!label || named(label) ? label : ([...contents.slice(0, Math.max(0, hereAt) + 1)].reverse().find((one) => named(one.title))?.title ?? "")))(chapterTitle(tocItem?.label?.trim() ?? "")))

  // The place kept as you read: the pane's, and the book's, by the words at the top of the page.
  const placeNow = useRef(onPlace)
  placeNow.current = onPlace
  useEffect(() => {
    if (!ready || !here?.cfi) return
    // A re-layout (the window or pane resized, the reader closing, the type changed) keeps the place it had: only a
    // turn or a jump moves it. Saved on a re-layout, the pane closing as you leave put the book back a page or two.
    if (here.reason === "anchor" || !host.current?.offsetWidth) return
    placeNow.current?.(here.cfi)
    // The page as drawn once counted; till then (the first seconds of a book never opened at this size) foliate's guess.
    const at = Math.max(1, page || (here.location ? here.location.current + 1 : 1))
    bookPlaces.set(src, { cfi: here.cfi, page: at })
    void call("pdf:read", src, at, Math.max(at, pages || here.location?.total || at), here.cfi)
  }, [here?.cfi, ready]) // eslint-disable-line react-hooks/exhaustive-deps
  // The pages read: those on the spread, once the book is counted.
  useReadPages(src, ready ? onSpread.join() : "", () => (host.current?.offsetWidth ? onSpread.filter((one) => one !== null) : []))
  // The book's pages once counted, kept with its place, so the count the reader lays out is the one said everywhere
  // (its details, the shelf, "Continue at p."): a book opened on its first page and closed unturned kept no count, and
  // its details went on saying "Not counted yet" (13 Dec). Its place is left as it stands; only the count is new.
  useEffect(() => {
    if (!ready || !pages) return
    const kept = bookPlaces.get(src)
    const cfi = kept?.cfi ?? here?.cfi
    if (!cfi) return
    const at = Math.min(pages, Math.max(1, kept?.page ?? (page || 1)))
    void call("pdf:read", src, at, pages, cfi)
  }, [pages, ready]) // eslint-disable-line react-hooks/exhaustive-deps

  // The marginals: the book's title and the chapter at the top, the page under each page, as a printed book has them;
  // nothing over or under a half left empty.
  useEffect(() => {
    const r = view.current?.renderer
    if (!r || !here) return
    const columns = r.feet?.length ?? 1
    const empty = (index: number): boolean => onSpread.length > 0 && onSpread[index] === null
    r.heads?.forEach((one, index) => void (one.textContent = empty(index) ? "" : columns > 1 ? (index === 0 ? title : chapter) : chapter || title))
    r.feet?.forEach((one, index) => void (one.textContent = onSpread[index] ? String(onSpread[index]) : ""))
    // Read by the reader's probe, the feet being drawn where it cannot reach.
    if (host.current) host.current.dataset.feet = onSpread.map((one) => one ?? "").join(",")
  }, [here, title, chapter, onSpread])

  // The layout and the look: the pages side by side when asked for and there is room, the book's styles tamed.
  useEffect(() => {
    const r = view.current?.renderer
    if (!r || !ready) return
    layOut(r, reading, look)
    for (const { doc } of r.getContents()) tameColours(doc, look)
    if (still()) r.removeAttribute("animated")
    else r.setAttribute("animated", "")
  }, [ready, reading, look])

  // A turn asked for while one still glides waits for it (foliate drops a turn asked mid-glide): two quick swipes, two turns.
  const turning = useRef<Promise<void> | null>(null)
  const queued = useRef(0)
  const turn = (way: 1 | -1, distance?: number): void => {
    const v = view.current
    if (!v) return
    if (turning.current) return void (distance || (queued.current = Math.max(-2, Math.min(2, queued.current + way))))
    // Scrolled, the page glides on by a page, as the PDF reader's Space does: no page-turn sound.
    if (!reading.scroll) pageTurn(true)
    turning.current = (way > 0 ? v.renderer.next(distance) : v.renderer.prev(distance)).finally(() => {
      turning.current = null
      const next = queued.current
      queued.current = 0
      if (next) turn(next > 0 ? 1 : -1)
      if (Math.abs(next) > 1) queued.current = next - Math.sign(next)
    })
  }
  /** To a counted page: its file, and the spread it is drawn on there. */
  const goToPage = (to: number): void => {
    // After a turn still under way (← gliding back a page): foliate drops a jump asked for while it turns, and G
    // pressed straight after ← did nothing.
    if (turning.current) return void turning.current.then(() => goToPage(to), () => goToPage(to))
    const r = view.current?.renderer
    if (!r || !count || !starts) return
    const index = starts.findLastIndex((first, i) => count.cols[i] > 0 && first <= to)
    if (index < 0) return
    const slot = Math.min(to - starts[index], count.cols[index] - 1) + leadsOf(count)(index)
    const spread = Math.floor(slot / Math.max(1, count.columns)) + 1
    // Scrolled, its place down the chapter's long page.
    if (r.spread.flow === "scrolled") return void r.goTo({ index, anchor: () => Math.min(1, ((to - starts[index]) * r.pitch) / Math.max(1, r.viewSize)) })
    void r.goTo({ index, anchor: () => (r.pages - 2 > 1 ? (spread - 1) / (r.pages - 3) : 0) })
  }
  // Put at the page asked for once the pages are counted, the book's last at most; once.
  useEffect(() => {
    if (!ready || !count || !starts || !pages || byPage.current === null) return
    const to = Math.min(byPage.current, pages)
    byPage.current = null
    goToPage(to)
  }, [ready, count, starts, pages]) // eslint-disable-line react-hooks/exhaustive-deps
  // After a turn still under way, as goToPage waits: foliate drops a jump asked for mid-turn (a contents row or a link
  // clicked as the page glided).
  const goTo = (target: string): void => void (turning.current ?? Promise.resolve()).catch(() => undefined).then(() => view.current?.goTo(target))

  // Picked words in the book: the reader's menus and keys act on them.
  type Pick = { quote: string; cfi: string; index: number; start: number; end: number; share: number; page: number; x: number; y: number; bottom: number; sentence: string }
  const [picked, setPicked] = useState<Pick | null>(null)
  const pickedNow = useRef(picked)
  pickedNow.current = picked
  const [hit, setHit] = useState<PdfMark | null>(null)
  const [lit, setLit] = useState<string | null>(null)
  /** Where a point inside the frame is, from the reader's own corner. */
  const fromFrame = (doc: Document, x: number, y: number): { x: number; y: number } => {
    const frame = (doc.defaultView?.frameElement as HTMLElement | null)?.getBoundingClientRect()
    const box = main.current?.getBoundingClientRect()
    return { x: x + (frame?.left ?? 0) - (box?.left ?? 0), y: y + (frame?.top ?? 0) - (box?.top ?? 0) }
  }
  /**
   * The counted page words fall on: their file's first page and the column they are drawn in there, less the blank
   * column before a file that starts on a right page. The same sum for the open pages and a neighbour's page beside them.
   */
  // Read by way of a ref: the chapters' pages are wired once, as each is laid out, and their handlers outlive this render.
  const countNow = useRef({ count, starts, pages })
  countNow.current = { count, starts, pages }
  const livePage = (doc: Document, index: number, range: Range): number => {
    const r = view.current?.renderer
    const { count, starts, pages } = countNow.current
    if (!r || !count || !starts || starts[index] === undefined || !r.size) return 0
    const box = range.getBoundingClientRect()
    // Scrolled, a page is the sheet's height down the chapter; paged, a column across it.
    if (r.spread.flow === "scrolled") {
      // Measured from the chapter's top, its margin above the words included, as the renderer counts its pages.
      const frame = doc.defaultView?.frameElement
      const above = frame ? frame.getBoundingClientRect().top - (frame.parentElement?.getBoundingClientRect().top ?? 0) : 0
      return Math.max(1, Math.min(pages, starts[index] + Math.max(0, Math.floor((box.top + above) / r.pitch))))
    }
    const column = r.size / Math.max(1, r.spread.columns)
    const slot = Math.max(0, Math.floor((box.left + 1) / column))
    const lead = doc.documentElement.hasAttribute("data-foliate-lead") ? 1 : 0
    return Math.max(1, Math.min(pages, starts[index] + slot - lead))
  }
  /**
   * A swipe of two fingers turns the page once. The Mac keeps sending the wheel's stream for up to a second after the
   * fingers lift (its momentum), dying away; a second swipe made inside that tail shows as the deltas rising again, so
   * that rise starts a new swipe, as a pause or a swipe the other way does. Timed by the reader's own clock: each
   * chapter's page is a frame with a clock of its own. The same for a swipe over the book's frame and over its margins.
   */
  const swipe = useRef({ sum: 0, last: -1e9, turned: false, peak: 0, low: Infinity, sign: 0, out: false })
  const swipeNow = useRef<(event: WheelEvent) => void>(() => undefined)
  /** A sideways swipe that is not the reader's goes to the app's own swipe (swipe-back.tsx), which goes back to where the book was opened from, as on every other page. A chapter's page is a frame whose wheel never reaches the window, so it is handed on as the same wheel from the reader's desk; over the margins the wheel itself would reach the window too, after its copy, so the app hears it once. */
  const handOn = (event: WheelEvent): void => {
    const { deltaX, deltaY, deltaMode, clientX, clientY } = event
    event.stopPropagation()
    main.current?.dispatchEvent(new WheelEvent("wheel", { deltaX, deltaY, deltaMode, clientX, clientY, bubbles: true }))
  }
  swipeNow.current = (event: WheelEvent): void => {
    if (Math.abs(event.deltaX) < Math.abs(event.deltaY)) return
    // Scrolled (the reader's own start, and the owner's), a swipe up or down scrolls the long page; there is no page
    // sideways, so a sideways swipe is the app's. It was dropped here, so in the scrolled reader a swipe back on the
    // first page did nothing at all (reading-everyday, 16 Dec).
    if (readingNowRef.current.scroll) return handOn(event)
    const one = swipe.current
    const now = performance.now()
    const size = Math.abs(event.deltaX)
    const sign = Math.sign(event.deltaX)
    const again = now - one.last > 220 || (sign && one.sign && sign !== one.sign && size > 4) || (one.turned && one.low <= one.peak / 2 && size >= one.low * 2 + 4)
    if (again) Object.assign(one, { sum: 0, turned: false, peak: 0, low: Infinity, out: false })
    one.last = now
    if (sign) one.sign = sign
    // Back on the first page, or on past the last, there is no page to turn to: the swipe is the app's. Kept, it did
    // nothing at the first page: in a book of two screens the first swipe back turned a page and every one after was
    // lost (the owner, 16 Dec: "it work once then stopped").
    const r = view.current?.renderer as { atStart?: boolean; atEnd?: boolean } | undefined
    if (!one.out && !one.turned && sign && (sign < 0 ? r?.atStart : r?.atEnd)) one.out = true
    if (one.out) return handOn(event)
    // The deltas' highest point, then their lowest since: momentum only falls, a new swipe rises out of it.
    if (size >= one.peak && one.low === Infinity) one.peak = size
    else one.low = Math.min(one.low, size)
    one.sum += event.deltaX
    if (!one.turned && Math.abs(one.sum) > 50) (one.turned = true), turn(one.sum > 0 ? 1 : -1)
  }
  useEffect(() => {
    const box = host.current
    const desk = main.current
    const on = (event: WheelEvent): void => swipeNow.current(event)
    // Scrolled, a wheel turned over the desk beside the sheet scrolls the sheet, as over a PDF's.
    const beside = (event: WheelEvent): void => {
      if (!readingNowRef.current.scroll || box?.contains(event.target as Node)) return
      view.current?.renderer.nudge(event.deltaY)
    }
    box?.addEventListener("wheel", on, { passive: true })
    desk?.addEventListener("wheel", beside, { passive: true })
    return () => (box?.removeEventListener("wheel", on), desk?.removeEventListener("wheel", beside))
  }, [])
  /** Each chapter's page, as it is laid out: its words picked, its keys, its right click and a swipe. */
  const wire = ({ doc, index }: { doc: Document; index: number }): void => {
    doc.addEventListener("selectionchange", () => {
      const chosen = doc.getSelection()
      const v = view.current
      if (!chosen || chosen.isCollapsed || !chosen.rangeCount || !v) return setPicked(null)
      const range = chosen.getRangeAt(0)
      const quote = range.toString().replace(/\s+/g, " ").trim()
      if (!quote) return setPicked(null)
      // Where the words sit in the chapter's text, counted in the chapter's own page (a range of the reader's page cannot reach into the frame's).
      const before = doc.createRange()
      before.setStart(doc.body, 0)
      before.setEnd(range.startContainer, range.startOffset)
      const start = before.toString().length
      const end = start + range.toString().length
      const rect = range.getBoundingClientRect()
      const top = fromFrame(doc, rect.left + rect.width / 2, rect.top)
      // The frame's nodes are of its own window: asked by their kind, never `instanceof` the reader's Element.
      const node = range.startContainer
      const block = (node.nodeType === Node.ELEMENT_NODE ? (node as Element) : node.parentElement)?.closest("p, li, blockquote, h1, h2, h3, h4, h5, h6, td, dd, figcaption")
      const text = (block?.textContent ?? quote).replace(/\s+/g, " ")
      const atWords = text.indexOf(quote)
      let from = 0
      for (const match of text.slice(0, Math.max(0, atWords)).matchAll(/[.!?]\s/g)) from = match.index! + 1
      const stop = /[.!?](?=\s|$)/.exec(text.slice(atWords + quote.length))
      const sentence = atWords < 0 ? quote : text.slice(from, stop ? atWords + quote.length + stop.index + 1 : undefined).trim()
      setPicked({ quote, cfi: v.getCFI(index, range), index, start, end, share: markupShare(doc, range.startContainer, range.startOffset), page: livePage(doc, index, range), x: top.x, y: top.y, bottom: fromFrame(doc, 0, rect.bottom).y, sentence })
    })
    doc.addEventListener("keydown", (event) => keyNow.current(event))
    tameColours(doc, lookNow.current)
    doc.addEventListener("wheel", (event) => swipeNow.current(event), { passive: true })
    // A right click in the book opens the reader's own menu where it was pressed: a highlight's, or the picked words'.
    doc.addEventListener("contextmenu", (event) => {
      event.preventDefault()
      const on = marksNow.current.find((one) => {
        if (!one.cfi || sectionOf(one.cfi) !== index) return false
        try {
          const range = (view.current as unknown as { resolveCFI: (cfi: string) => { anchor: (doc: Document) => Range } }).resolveCFI(one.cfi).anchor(doc)
          return [...range.getClientRects()].some((r) => event.clientX >= r.left && event.clientX <= r.right && event.clientY >= r.top && event.clientY <= r.bottom)
        } catch {
          return false
        }
      })
      setHit(on ?? null)
      if (!on && !pickedNow.current) return
      const frame = (doc.defaultView?.frameElement as HTMLElement | null)?.getBoundingClientRect()
      host.current?.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: event.clientX + (frame?.left ?? 0), clientY: event.clientY + (frame?.top ?? 0) }))
    })
  }

  /** Where the picked words come from, as a gem and a citation name them: the book, its chapter, and the page. */
  const whereOf = (pageAt: number): string => [title, chapter].filter(Boolean).join(": ") + (pageAt ? `, p. ${pageAt}` : "")
  const pickedPage = (one: Pick): number => one.page || pageOf(one.index, one.share)
  const gemOf = (one: { id: string; quote: string; cfi: string; page: number }): Promise<string> =>
    call<string>("gem:from", `${one.quote}\n\n[${whereOf(one.page).replace(/[[\]]/g, "\\$&")}](${epubLink(src, name, one.page, one.cfi, one.id)})`, { attribution: author || null, medium: title, passage: `p. ${one.page}`, kind: "quote" })
  const [whyFor, setWhyFor] = useState<{ id: string; x: number; y: number; bottom?: number } | null>(null)
  const done = (): void => {
    for (const { doc } of view.current?.renderer.getContents() ?? []) doc.getSelection()?.removeAllRanges()
    setPicked(null)
  }
  /** The picked words marked in a colour, kept by their CFI; kept as a gem too when asked. Over a highlight, that one takes the colour. */
  const mark = async (color: MarkColor, gem: boolean): Promise<void> => {
    const now = pickedNow.current
    if (!now) return
    const under = color === "later" ? undefined : marks.find((one) => one.color !== "later" && one.cfi && sectionOf(one.cfi) === now.index && one.start < now.end && now.start < one.end)
    if (under && !gem) {
      await call("pdf:mark", under.id, { color })
      setMarks((all) => all.map((one) => (one.id === under.id ? { ...one, color } : one)))
      done()
      return said("Highlight colour changed", true, undefined, { cue: "saved" })
    }
    const id = crypto.randomUUID()
    const at = pickedPage(now)
    const gemId = gem ? await gemOf({ id, quote: now.quote, cfi: now.cfi, page: at }) : null
    const made: PdfMark = { id, page: at, quote: now.quote, start: now.start, end: now.end, gemId, color, cfi: now.cfi }
    await call("pdf:highlight", src, made)
    setMarks((all) => [...all, made])
    if (gemId) setWhyFor({ id: gemId, x: now.x, y: now.y, bottom: now.bottom })
    done()
    said(gem ? "Kept as a quote in Passages, marked to remember" : color === "later" ? "Marked for a card" : "Highlighted", true, gemId ? { type: "capture", id: gemId, title: now.quote } : undefined, {
      cue: "saved",
      undo: () => void call("pdf:unhighlight", id).then(() => (setMarks((all) => all.filter((one) => one.id !== id)), chime("undo"))),
    })
  }
  const copyCited = async (quote: string, pageAt: number): Promise<void> => {
    await navigator.clipboard.writeText(cited(quote, [author, whereOf(pageAt)].filter(Boolean).join(", ")))
    said("Copied with its citation")
  }
  const cardOf = async (prompt: string, answer: string, pageAt: number, cfi: string, gem = false): Promise<string> => {
    const id = await call<string>("gem:from", `${answer}\n\n[${whereOf(pageAt).replace(/[[\]]/g, "\\$&")}](${epubLink(src, name, pageAt, cfi, "")})`, { attribution: author || null, medium: title, passage: `p. ${pageAt}`, kind: "quote", card: { gem } })
    const named = prompt.includes(BLANK) ? answer : prompt
    await call("item:save", id, { prompt, title: named })
    said("Card made", true, { type: "card", id, title: named }, { cue: "saved", undo: () => void call("lifted:undo", "card", id) })
    return id
  }
  const [carding, setCarding] = useState<(Pick & { gem?: boolean; page: number }) | null>(null)
  const [looking, setLooking] = useState<{ words: string; x: number; y: number; top: number; from: LookedUpIn } | null>(null)
  const about = (one: Pick): Picked => ({ words: one.quote, sentence: one.sentence, where: whereOf(pickedPage(one)), by: author })
  const actions: ReadActions = {
    highlight: (color) => (rememberColor(color), void mark(color, false)),
    keep: () => void mark(lastColor(), true),
    copy: () => picked && void copyCited(picked.quote, pickedPage(picked)),
    card: (gem) => {
      if (!picked) return
      setCarding({ ...picked, gem, page: pickedPage(picked) })
      setPicked(null)
      chime("open")
    },
    blank: (gem) => {
      if (!picked) return
      const { asked, answer } = blankOf(about(picked))
      void cardOf(asked, answer, pickedPage(picked), picked.cfi, gem)
      done()
    },
    written: {
      where: title,
      card: (question, answer) => cardOf(question, answer, picked ? pickedPage(picked) : page, picked?.cfi ?? here?.cfi ?? ""),
      gem: (line) => call<string>("gem:from", `${line}\n\n[${title.replace(/[[\]]/g, "\\$&")}](${epubLink(src, name, page, here?.cfi ?? "", "")})`, { attribution: author || null, medium: title, kind: "quote" }),
    },
    lookUp: () => {
      if (!picked) return
      const at = pickedPage(picked)
      setLooking({ words: picked.quote, x: picked.x, y: picked.bottom, top: picked.y, from: { where: whereOf(at), link: epubLink(src, name, at, picked.cfi, ""), sentence: picked.sentence, source: title, page: at } })
      chime("open")
    },
  }
  const change = async (one: PdfMark, to: Partial<PdfMark>): Promise<void> => {
    await call("pdf:mark", one.id, to)
    setMarks((all) => all.map((each) => (each.id === one.id ? { ...each, ...to } : each)))
  }
  const remove = async (one: PdfMark): Promise<void> => {
    await call("pdf:unhighlight", one.id)
    setMarks((all) => all.filter((each) => each.id !== one.id))
    said(one.color === "later" ? "Card mark removed" : "Highlight removed", true, undefined, {
      cue: "away",
      undo: () => void call("pdf:highlight", src, one).then(() => (setMarks((all) => [...all, one]), chime("undo"))),
    })
  }
  const keepMark = async (one: PdfMark): Promise<void> => {
    if (!one.cfi) return
    const gemId = await gemOf({ id: one.id, quote: one.quote, cfi: one.cfi, page: one.page })
    await change(one, { gemId })
    said("Kept as a quote in Passages, marked to remember", true, { type: "capture", id: gemId, title: one.quote }, { cue: "saved" })
  }
  /** Every highlight gathered into one new note, in reading order, each with a link back to its place. */
  const gather = async (): Promise<void> => {
    const sorted = [...marks].sort((a, b) => a.page - b.page || a.start - b.start)
    if (!sorted.length) return
    const body = {
      type: "doc",
      // A note is named by its first line: with no heading it was called after its first quote (pdf-reader.tsx, 13 Dec).
      content: [{ type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: `Highlights from ${title}` }] }, ...sorted.flatMap((one) => [
        { type: "blockquote", content: [{ type: "paragraph", content: [{ type: "text", text: one.quote }] }] },
        { type: "paragraph", content: [{ type: "text", text: `${title}, p. ${one.page}`, marks: [{ type: "link", attrs: { href: epubLink(src, name, one.page, one.cfi ?? "", one.id) } }] }] },
      ])],
    }
    const id = await window.api.captures.create({ kind: "note", title: `Highlights from ${title}`, body })
    said(`${plural(sorted.length, "highlight")} gathered into a note`, true, undefined, { cue: "saved" })
    window.dispatchEvent(new CustomEvent("haligtree:open", { detail: { type: "capture", id } }))
  }

  // Find in the book: every place the words are, the first shown, ↵ and ⇧↵ to step.
  const [finding, setFinding] = useState(false)
  const [found, setFound] = useState<string[]>([])
  const [foundAt, setFoundAt] = useState(0)
  const findField = useRef<HTMLInputElement>(null)
  const asked = useRef(0)
  const find = async (words: string): Promise<void> => {
    const v = view.current
    const ask = ++asked.current
    v?.clearSearch()
    setFound([])
    setFoundAt(0)
    if (!v || words.trim().length < 2) return
    const hits: string[] = []
    for await (const step of v.search({ query: words.trim() })) {
      if (ask !== asked.current) return
      if (step === "done") break
      if ("subitems" in step) {
        hits.push(...step.subitems.map((one) => one.cfi))
        setFound([...hits])
        if (hits.length === step.subitems.length) goTo(hits[0])
      }
    }
  }
  const stepFind = (back: boolean): void => {
    if (!found.length) return chime("nope")
    const next = (foundAt + (back ? found.length - 1 : 1)) % found.length
    setFoundAt(next)
    goTo(found[next])
  }
  const closeFind = (): void => {
    asked.current++
    view.current?.clearSearch()
    setFinding(false)
    setFound([])
  }
  const openFind = (): void => void (setFinding(true), requestAnimationFrame(() => findField.current?.focus()))

  // The keys, wherever the focus is (the book's own page, or the reader round it): the page turns, Find, and the picked words' keys.
  const keyNow = useRef<(event: KeyboardEvent) => void>(() => undefined)
  keyNow.current = (event: KeyboardEvent): void => {
    // Asked before anything turns the key away, so the first g of a pair is heard (ui.tsx listEnd).
    const end = listEnd(event)
    if (event.defaultPrevented || !keysHere(pane)) return
    if (event.target instanceof HTMLElement && event.target.closest("input, textarea, select, [contenteditable=true], [role=menu], [role=dialog]")) return
    if (event.metaKey && !event.shiftKey && event.key === "f") return void (event.preventDefault(), openFind())
    if (pickedNow.current && readKey(event, actions)) return void event.preventDefault()
    if (event.metaKey || event.ctrlKey || event.altKey) return
    // g g and G: the book's first page and its last, as in the PDF reader, a web page and every list (the owner, 6 Dec:
    // "doesnt normal pdf reader support gg and G navigation?", asked in a book).
    // Before the book's pages are counted (the first seconds a book is open at a size), by its share: its very start
    // or end. Asked only once counted, G did nothing in those seconds, the bar still showing foliate's guess.
    if (end) {
      event.preventDefault()
      if (!pages) return void (turning.current ?? Promise.resolve()).catch(() => undefined).then(() => view.current?.goToFraction(end === "first" ? 0 : 1))
      const to = end === "first" ? 1 : pages
      if (to === page) return chime("nope")
      return goToPage(to)
    }
    const way = event.key === "ArrowRight" || event.key === "PageDown" || (event.key === " " && !event.shiftKey) ? 1 : event.key === "ArrowLeft" || event.key === "PageUp" || (event.key === " " && event.shiftKey) ? -1 : 0
    // Scrolled, ↓ and ↑ move a few lines, as in any page that scrolls.
    const line = reading.scroll && (event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0)
    if (line) return void (event.preventDefault(), turn(line, 72))
    if (!way) return
    event.preventDefault()
    turn(way)
  }
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => keyNow.current(event)
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const toggleRail = (): void => {
    chime("slide")
    setRail((on) => (localStorage.setItem("epub-rail", on ? "0" : "1"), !on))
  }
  const minutes = here?.time ? Math.round(here.time.section) : null
  const left = minutes === null ? "" : minutes < 1 ? "under a minute left in the chapter" : `${num(minutes)} min left in the chapter`
  const pageWords = page ? `p. ${num(page)} of ${num(pages)}` : ""
  // Both pages of a spread named on the bar ("p. 8–9"), as they are at the pages' feet: a chapter opened from the
  // contents on a right page is on screen, never "p. 8" for a chapter whose row says 9.
  const drawnNow = onSpread.filter((one): one is number => one !== null)
  const pageSpan = drawnNow.length > 1 ? `${num(drawnNow[0])}–${num(drawnNow.at(-1)!)}` : num(page)
  // The rail's rows go by their place in the contents (a chapter's entries can share a page); each is labelled with its counted page.
  const outline = useMemo(() => contents.map((one, at) => ({ ...one, page: at })), [contents])
  const label = useCallback((at: number): string => (contents[at]?.page && contents[at].counted ? String(contents[at].page) : ""), [contents])
  const railList = useRef<HTMLElement>(null)

  const moreMenu = (
    <>
      <DropdownMenuItem data-tool="Contents" onSelect={toggleRail}><PanelLeft />Contents</DropdownMenuItem>
      <DropdownMenuItem data-tool="Details" disabled={!detailsFit} onSelect={() => showDetails(!detailsOut, pane)}><PanelRight />Details</DropdownMenuItem>
      <DropdownMenuItem data-tool="Find" onSelect={openFind}><Search />Find</DropdownMenuItem>
      {ai && <DropdownMenuItem data-tool="Five cards from this chapter" data-mac-needs="ai" onSelect={chapterCards}><Sparkles />{contents.length ? "Five cards from this chapter" : "Five cards from these pages"}</DropdownMenuItem>}
    </>
  )

  return (
    <div className={`pdf-reader epub-reader${reading.scroll ? " is-scrolled" : ""}${look === "paper" ? " is-paper" : ""}${look === "dark" ? " is-dark" : ""}`} data-epub-reader="" data-ready={ready ? "" : undefined}
      style={{ "--epub-paper": PAGE_COLOURS[look].background, "--epub-ink": PAGE_COLOURS[look].foreground } as React.CSSProperties}>
      <div className="pdf-reader-bar">
        <span className="pdf-reader-heading" title={chapter ? `${title}: ${chapter}` : title}>
          <Marquee className="pdf-reader-title">{title}</Marquee>
          {chapter && <span data-pdf-chapter className="pdf-reader-chapter">{chapter}</span>}
        </span>
        <span className="pdf-reader-page epub-reader-page" data-epub-page={page || undefined} title="Pages counted by the words in the book, the same at any window size">
          {pageWords && <span className="pdf-reader-of">p. <Roll text={pageSpan} /> of {num(pages)}</span>}
          {/* The book's own printed page, when it carries a page list, and the time left in the chapter, quietly beside. */}
          {(here?.pageItem?.label || left) && <span className="pdf-reader-of epub-reader-left" data-epub-foot="">{[here?.pageItem?.label ? `printed p. ${here.pageItem.label}` : "", left].filter(Boolean).join(" · ")}</span>}
        </span>
        <FitActions room={pages} menu={moreMenu}>
          <Button data-style="ghost" aria-label="Contents" title="Contents" data-active-state={rail ? "on" : "off"} onClick={toggleRail}>
            <PanelLeft className="tiptap-button-icon" />
          </Button>
          <Button data-style="ghost" aria-label="Details" disabled={!detailsFit} title={!detailsFit ? "Details: widen the window to show them beside the pages" : detailsOut ? "Hide details" : "Details"} data-active-state={detailsOut && detailsFit ? "on" : "off"} onClick={() => showDetails(!detailsOut, pane)}>
            <PanelRight className="tiptap-button-icon" />
          </Button>
          <Button data-style="ghost" aria-label="Find" title={finding ? undefined : "Find  ⌘F"} data-active-state={finding ? "on" : "off"} onClick={() => (finding ? closeFind() : openFind())}>
            <Search className="tiptap-button-icon" />
          </Button>
          {ai && (
            <Button data-style="ghost" aria-label="Five cards from this chapter" title={contents.length ? "Five cards from this chapter, by Hal AI on this Mac" : "Five cards from the pages on screen, by Hal AI on this Mac"} data-chapter-cards-ask data-mac-needs="ai" data-active-state={chaptering ? "on" : "off"} onClick={chapterCards}>
              <Sparkles className="tiptap-button-icon" />
            </Button>
          )}
          <ReadingSettings reading={reading} onReading={setReading} look={look} onLook={setLook} />
        </FitActions>
      </div>
      <div className="pdf-reader-body">
        {rail && contents.length > 0 && (
          <PageLabel.Provider value={label}>
            <PdfRail tab="outline" tabs={[{ id: "outline", label: "Contents" }]} onTab={() => undefined}>
              <PdfOutline outline={outline} hereAt={hereAt} list={railList} onGo={(at) => contents[at] && goTo(contents[at].href)} />
            </PdfRail>
          </PageLabel.Provider>
        )}
        <div ref={main} className="pdf-reader-main epub-reader-main">
          {finding && (
            <div className="tiptap-find-bar pdf-find-bar">
              <div className="tiptap-find-bar-row">
                <input ref={findField} type="text" placeholder="Find" aria-label="Find in the book" autoFocus onChange={(event) => void find(event.target.value)}
                  onKeyDown={(event) => (event.key === "Enter" ? (event.preventDefault(), stepFind(event.shiftKey)) : event.key === "Escape" ? closeFind() : undefined)} />
                <span className="tiptap-find-bar-count" aria-label={`${num(found.length ? foundAt + 1 : 0)} of ${num(found.length)}`}>
                  <Roll text={found.length ? foundAt + 1 : 0} />/<Roll text={found.length} />
                </span>
                <button type="button" onClick={() => stepFind(true)} aria-label="Previous match" title="Previous  ⇧↵"><ChevronUp className="size-3.5" /></button>
                <button type="button" onClick={() => stepFind(false)} aria-label="Next match" title="Next  ↵"><ChevronDown className="size-3.5" /></button>
                <button type="button" onClick={closeFind} aria-label="Close find" title="Close  Esc"><X className="size-3.5" /></button>
              </div>
            </div>
          )}
          <ContextMenu onOpenChange={(open) => !open && setHit(null)}>
            <ContextMenuTrigger asChild>
              <div ref={host} className="epub-reader-pages" data-epub-pages="" data-swipe-own="" data-picked={picked ? "" : undefined} />
            </ContextMenuTrigger>
            <ContextMenuContent>
              {hit && (
                <MarkMenu color={hit.color} gem={!!hit.gemId} onColor={(color) => void change(hit, { color })} onKeep={() => void keepMark(hit)}
                  onOpenGem={() => window.dispatchEvent(new CustomEvent("haligtree:open", { detail: { type: "capture", id: hit.gemId } }))}
                  onCopy={() => void copyCited(hit.quote, hit.page)} onRemove={() => void remove(hit)}
                  about={picked ? undefined : () => ({ words: hit.quote, sentence: hit.quote, where: whereOf(hit.page), by: author })} />
              )}
              {picked && <PickedMenu actions={actions} about={() => about(picked)} />}
            </ContextMenuContent>
          </ContextMenu>
          {!ready && !failed && (
            <div className="epub-reader-waiting"><Orb label="Laying out the book…" /></div>
          )}
          {failed && <p className="epub-reader-failed" role="status">{failed}</p>}
          {carding && (
            <WhyAfter at={carding} ask={{ kept: `Answer: ${clip(carding.quote, 28)}`, label: "The card's question", placeholder: "The question these words answer", about: carding.quote }}
              onSave={(question) => void cardOf(question, carding.quote, carding.page, carding.cfi, carding.gem)} onDone={() => (done(), setCarding(null))} />
          )}
          {whyFor && <WhyAfter at={whyFor} onSave={(why) => void call("gloss", whyFor.id, why).then(() => said("Why kept with the gem"))} onDone={() => setWhyFor(null)} />}
          {looking && <LookUpCard words={looking.words} at={looking} from={looking.from} onClose={() => setLooking(null)} />}
        </div>
        {chaptering && pages ? (
          <ChapterCards book={cardsBook} title={title} outline={contents.filter((one) => one.page)} page={page} marks={marks} onGo={goToPage} onClose={() => setChaptering(false)}
            onKeep={async (question, answer, at) => void (await cardOf(question, answer, at, ""))} />
        ) : detailsOut && detailsFit && (
          <ReadDetails src={src} name={name} cover={cover} title={title} author={author} pages={pages || undefined} page={page || undefined}
            chapters={contents.filter((one) => one.page)} at={here?.cfi ?? null} marks={marks} lit={lit}
            onMark={(one) => (setLit(one.id), one.cfi && goTo(one.cfi))} onGather={() => void gather()} onPage={goToPage} />
        )}
      </div>
    </div>
  )
}

/**
 * How the book reads, set where you read it and shown at once on the pages behind: the page's colour (the PDFs' own
 * three, one setting for every book), the face, the size, the room between lines, and one page or two.
 */
function ReadingSettings({ reading, onReading, look, onLook }: { reading: Reading; onReading: (to: Partial<Reading>) => void; look: keyof typeof PAGE_COLOURS; onLook: (to: keyof typeof PAGE_COLOURS) => void }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const app = useMemo(() => (open ? appFace().family : ""), [open])
  const at = SIZES.indexOf(reading.size)
  const tile = (on: boolean): string =>
    `flex min-w-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-md px-1 pt-1.5 pb-1 transition-colors ${on ? "bg-accent text-foreground" : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"}`
  const pick = (run: () => void): void => (chime("tap"), run())
  return (
    <Popover open={open} onOpenChange={(to) => (setOpen(to), to && chime("open"))}>
      <PopoverTrigger asChild>
        <Button data-style="ghost" aria-label="Reading settings" title="Reading settings" data-reading-settings data-active-state={open ? "on" : "off"}>
          <Type className="tiptap-button-icon" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={6} className={`w-80 gap-0 p-2 ${POP_ISLANDS}`} data-reading-panel>
        <div className="mf-panel-names">
          <Island compact title="Page">
            <div className="grid grid-cols-[repeat(3,minmax(min-content,1fr))] gap-1 p-1">
              {LOOKS.map((one) => (
                <button key={one.id} type="button" aria-pressed={look === one.id} data-reading-look={one.id} className={tile(look === one.id)} onClick={() => pick(() => onLook(one.id))}>
                  <LookArt look={one.id} />
                  <span className="text-[0.6471rem] leading-none whitespace-nowrap">{one.label.replace(" pages", "")}</span>
                </button>
              ))}
            </div>
          </Island>
          <Island compact title="Type">
            <div className="grid grid-cols-[repeat(4,minmax(min-content,1fr))] gap-1 p-1">
              {FONTS.map((one) => (
                <button key={one.id} type="button" aria-pressed={reading.font === one.id} data-reading-font={one.id} className={tile(reading.font === one.id)} onClick={() => pick(() => onReading({ font: one.id }))}>
                  <span aria-hidden className="text-[1rem] leading-6" style={{ fontFamily: one.id === "app" ? app : one.family ?? undefined, fontStyle: one.id === "book" ? "italic" : undefined }}>Aa</span>
                  <span className="text-[0.6471rem] leading-none whitespace-nowrap">{one.label}</span>
                </button>
              ))}
            </div>
            <PanelRow label="Size">
              <div className="flex items-center justify-end gap-1">
                <Button data-style="ghost" aria-label="Smaller" disabled={at <= 0} onClick={() => pick(() => onReading({ size: SIZES[Math.max(0, at - 1)] }))}>A−</Button>
                <span className="min-w-12 text-center tabular-nums" data-reading-size>{Math.round(reading.size * 100)}%</span>
                <Button data-style="ghost" aria-label="Larger" disabled={at >= SIZES.length - 1} onClick={() => pick(() => onReading({ size: SIZES[Math.min(SIZES.length - 1, at + 1)] }))}>A+</Button>
              </div>
            </PanelRow>
            <PanelRow label="Lines">
              <div className="grid grid-cols-[repeat(3,minmax(min-content,1fr))] gap-1">
                {SPACINGS.map((one) => (
                  <button key={one.id} type="button" aria-pressed={reading.spacing === one.id} className={tile(reading.spacing === one.id)} onClick={() => pick(() => onReading({ spacing: one.id }))}>
                    <span className="text-[0.7059rem] leading-none whitespace-nowrap">{one.label}</span>
                  </button>
                ))}
              </div>
            </PanelRow>
          </Island>
          {/* The PDF reader's own three: one long page scrolled, or pages turned one or two at a time. */}
          <Island compact title="Layout">
            <div className="grid grid-cols-[repeat(3,minmax(min-content,1fr))] gap-1 p-1">
              <button type="button" aria-pressed={reading.scroll} data-reading-scroll="" className={tile(reading.scroll)} onClick={() => pick(() => onReading({ scroll: true }))}>
                <PagesArt stack />
                <span className="text-[0.6471rem] leading-none whitespace-nowrap">Scroll</span>
              </button>
              {([1, 2] as const).map((n) => (
                <button key={n} type="button" aria-pressed={!reading.scroll && reading.pages === n} data-reading-pages={n} className={tile(!reading.scroll && reading.pages === n)} onClick={() => pick(() => onReading({ scroll: false, pages: n }))}>
                  <PagesArt n={n} />
                  <span className="text-[0.6471rem] leading-none whitespace-nowrap">{n === 1 ? "One page" : "Two pages"}</span>
                </button>
              ))}
            </div>
          </Island>
        </div>
      </PopoverContent>
    </Popover>
  )
}

