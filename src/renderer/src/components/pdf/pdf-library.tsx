import { useEffect, useMemo, useRef, useState } from "react"
import { useClearOfFoot } from "@/components/haligtree/blur-edge"
import { labelFor, pageParts } from "./pdf-labels"
import { ProgressBar } from "@/components/haligtree/progress-bar"
import { BookOpen } from "lucide-react"
import { call, useLive } from "@/lib/haligtree"
import { chime } from "@/lib/sound"
import { isEpub, openPdf, pdfFocus } from "./pdf-reader"
import { pdfCover, usePdfCover } from "./pdf-cover"
import { scrubbedPage } from "./pdf-peek"
import { PictureRow } from "@/components/haligtree/picture-row"
import { BookMap, InYourNotes, PageBar, inNotes, useCitedRead } from "./book-links"
import { BookHead, BookInfo, readLibrary, type Book } from "./book-head"
import { BackToTop, Grows, MoreBelow } from "@/components/haligtree/ui"
import { RowMenu, type RowItem } from "@/components/haligtree/row-menu"
import { canSplit, openNewTab, useHere } from "@/lib/split"
import { openOver } from "@/lib/over-page"
import { binFiles, showMediaFile } from "@/lib/media-files"
import { useSelectAll } from "@/lib/select-all"
import { usePicking } from "@/lib/pick-range"
import { menuOpen } from "@/lib/menu-keys"
import { refuse, toast, typing } from "@/components/haligtree/ui"
import type { Media } from "../../../../main/media"
import { num, plural } from "../../../../main/dates"
import { quoted } from '../../../../main/clip'
import { cleanTitle } from '@/lib/clean-title'
import { heroOpen } from "@/lib/hero"
export type { Book } from "./book-head"

/** A file's name as a person would say it (clean-title.ts). */
export const cleanName = (name: string): string => cleanTitle(name) || "PDF"

/** What a book is called on its card: the title it carries, else its file name made readable. */
export const titleOf = (one: Book): string => (one.title === one.name.replace(/\.pdf$/i, "") ? cleanName(one.name) : one.title)
const percent = (one: Book): number | null => (one.page && one.pages ? Math.round((one.page / one.pages) * 100) : null)

/**
 * Every PDF you have kept, as a shelf of real covers: each its first page,
 * its title and author, how far you have read and how many highlights it
 * holds. One click opens it where you left off (page 1 if never opened; the
 * page on show while its cover is scrubbed). The panel at the right says all
 * about the book the pointer rests on (REST), or the one the arrows move to;
 * it starts on the last book read. ⌘-click or ⇧-click picks without opening.
 */
/** How long the pointer rests on a book before the panel shows it: a sweep across the shelf changes nothing. */
export const REST = 150
/** Books few enough that the shelf shows them all at a glance. */
const FEW = 4

export function PdfLibrary({ asked, query, top, below, files, onPut, keys, only }: { /** A book asked for from its menu elsewhere ("Show details"): the panel on it, in view. */ asked?: { src: string } | null; /** What sits under the shelf (Reading's documents). */ below?: React.ReactNode; /** Off while something over the page has the keys. */ keys: boolean; query: string; /** Only these books ("Unlinked"), when given. */ only?: string[]; /** What sits over the shelf (the kinds), scrolling with it. */ top: React.ReactNode; /** Media's own record of each file, for what notes hold it. */ files: Media[]; /** "Put in a note…", for these books. */ onPut: (srcs: string[]) => void }): React.JSX.Element {
  const all = useLive(readLibrary, [] as Book[])
  const books = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
    return [...all]
      .sort((a, b) => (b.readAt ?? b.addedAt).localeCompare(a.readAt ?? a.addedAt))
      .filter((one) => (!only || only.includes(one.src)) && words.every((word) => `${titleOf(one)} ${one.author} ${one.name}`.toLowerCase().includes(word)))
  }, [all, query, only?.join('\n')]) // eslint-disable-line react-hooks/exhaustive-deps
  const going = useGoing(all)
  // The book in the panel: the one rested on or moved to, else the last read, else the first. Worked out as the shelf is
  // drawn, so the panel is there in the shelf's first frame: set a frame later, it narrowed the shelf under you and
  // "Continue reading" re-centred.
  const [clicked, setChosen] = useState<string | null>(null)
  const lastRead = useMemo(() => books.reduce<Book | null>((best, one) => (one.readAt && (!best?.readAt || one.readAt > best.readAt) ? one : best), null), [books])
  const chosen = clicked && books.some((one) => one.src === clicked) ? clicked : lastRead?.src ?? books[0]?.src ?? null
  // Rested on for REST: the panel moves to it. One timer for the shelf, so a sweep only ever restarts it.
  const resting = useRef(0)
  useEffect(() => () => clearTimeout(resting.current), [])
  const restOn = (src: string): void => (clearTimeout(resting.current), void (resting.current = window.setTimeout(() => setChosen(src), REST)))
  const restOff = (): void => clearTimeout(resting.current)
  const book = books.find((one) => one.src === chosen) ?? null
  useEffect(() => {
    if (!asked) return
    setChosen(asked.src)
    document.querySelector(`[data-book="${CSS.escape(asked.src)}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" })
  }, [asked])
  // Picking on the shelf, as on every list: ⌘-click and ⇧-click add, ⌘A takes them all, ⌫ bins (the book in the panel, with nothing picked), Esc lets go.
  const here = useHere()
  const order = useMemo(() => books.map((one) => one.src), [books])
  const [pickedAll, setPicked] = useState<string[]>([])
  const picked = useMemo(() => pickedAll.filter((src) => order.includes(src)), [pickedAll, order])
  const toBin = (srcs: string[]): void => void binFiles(srcs, () => setPicked([]))
  const picking = usePicking(order, picked, setPicked)
  useSelectAll(() => order, picked, setPicked, { enabled: keys, here, onDelete: toBin, current: () => chosen, titleOf: (src) => books.find((one) => one.src === src)?.title })
  const now = useRef(picked.length)
  now.current = picked.length
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== "Escape" || !now.current || !here() || typing() || menuOpen() || event.defaultPrevented) return
      event.preventDefault()
      event.stopPropagation()
      chime("off")
      setPicked([])
    }
    window.addEventListener("keydown", onKey, true)
    return () => window.removeEventListener("keydown", onKey, true)
  }, [here])
  const held = (src: string): number => files.find((one) => one.src === src)?.uses.length ?? 0
  const menuOf = (one: Book): RowItem[] => {
    if (picked.includes(one.src) && picked.length > 1) {
      const going = picked.filter((src) => !held(src)).length
      return [
        { label: `Put ${num(picked.length)} in a note…`, run: () => onPut(picked) },
        "separator",
        going > 0 && { label: `Move ${num(going)} to the Bin`, keys: "⌫", danger: true, run: () => toBin(picked) },
        "separator",
        { label: "Clear the selection", about: "list", keys: "esc", run: () => setPicked([]) }
      ]
    }
    return bookMenu(one, { details: () => (chime("tap"), restOff(), setChosen(one.src)), put: () => onPut([one.src]), held: held(one.src) })
  }
  // At its ribbon, else where you left off, else the first; a click on a scrubbed cover gives its page.
  const open = (one: Book, page = one.ribbon ?? one.page): void => {
    chime("open")
    openPdf(one.src, one.name, page ?? undefined)
  }
  // The arrows move the panel's book across the shelf, a line at a time up and down; Enter opens it.
  const order2 = useRef({ books, chosen, open })
  order2.current = { books, chosen, open }
  const shelf = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!keys) return
    const onKey = (event: KeyboardEvent): void => {
      if (!here() || typing() || menuOpen() || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      const { books: list, chosen: now, open: openIt } = order2.current
      const at = list.findIndex((one) => one.src === now)
      if (event.key === "Enter") {
        // A focused control (a book's own button, "Continue") does its own Enter.
        if ((document.activeElement as HTMLElement | null)?.closest("button, a, input, textarea, [contenteditable='true']") || at < 0) return
        event.preventDefault()
        return void heroOpen(shelf.current?.querySelector(`[data-book="${CSS.escape(list[at].src)}"]`) ?? null, () => openIt(list[at]))
      }
      const across = shelf.current ? getComputedStyle(shelf.current).gridTemplateColumns.split(" ").length : 1
      const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -across, ArrowDown: across }[event.key]
      if (!by || event.shiftKey) return
      event.preventDefault()
      const next = list[Math.min(list.length - 1, Math.max(0, (at < 0 ? 0 : at + by)))]
      if (!next || next.src === now) return
      chime("tap")
      setChosen(next.src)
      shelf.current?.querySelector<HTMLElement>(`[data-book="${CSS.escape(next.src)}"]`)?.scrollIntoView({ block: "nearest" })
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [keys, here])
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null)
  // The shelf scrolls on its own at the left; the picked book's panel is docked at the page's right edge, full height, as the reader's is.
  return (
    // The room is what the narrow rule measures: a container can't query its own width, so the shelf and the
    // panel stayed side by side at any width and the page scrolled sideways.
    <div className="pdf-library-room">
    <div className="pdf-library" data-library>
      <div className="pdf-library-side">
        <div ref={setScroller} className="pdf-library-scroll" data-shelf-scroll>
          <div className="pdf-library-column">
            {top}
            {/* With a handful of books every one is in sight on the shelf just under: the row would only show them twice. */}
            {!query.trim() && going.length > 0 && books.length > FEW && (
              <section className="mb-4 flex flex-col gap-2" data-shelf-continue>
                <h3 className="text-body font-medium text-foreground">Continue reading</h3>
                <ReadingRow going={going} />
              </section>
            )}
            {books.length ? (
              <div ref={shelf} className={`pdf-library-shelf${books.length <= 3 ? " is-few" : ""}`} role="group" aria-label="Your books" onPointerLeave={restOff}>
                {books.map((one) => (
                  <BookCard key={one.src} one={one} lit={one.src === chosen} picked={picked.includes(one.src)} menu={menuOf(one)} onRest={() => restOn(one.src)} onLeave={restOff}
                    onPick={(event) => {
                      // ⌘ or ⇧: picked, not opened, and the panel shows it; a plain click opens it.
                      if (picking.click(event, one.src)) return void (restOff(), setChosen(one.src))
                      restOff()
                      // The scrubbed page read as the click lands: the book growing out of its cover ends the scrub.
                      const page = scrubbedPage(one.src) ?? one.ribbon ?? one.page
                      heroOpen(event, () => open(one, page))
                    }} />
                ))}
              </div>
            ) : (
              <p className="my-4 text-control text-muted-foreground">{query.trim() ? <>No book has {quoted(query.trim(), 80)} in its title or author.</> : only ? <>{all.length === 1 ? "The one book here is in a note." : `All ${num(all.length)} books are in a note.`}</> : <>No books here yet. Every PDF you keep sits on this shelf: drop one on this page, or press “Add”.</>}</p>
            )}
            {below}
          </div>
        </div>
        <BackToTop target={scroller} />
      </div>
      {/* A quick crossfade as the panel's book changes: keyed by the book, it comes in fresh. */}
      {book && <Inspector key={book.src} one={book} onOpen={() => heroOpen(document.querySelector(`[data-book="${CSS.escape(book.src)}"]`), () => open(book))} />}
    </div>
    </div>
  )
}

/** "Put in a note…" asked away from the Library: heard by put-book.tsx's picker, mounted once in the main window. */
export const PUT_BOOK = "haligtree:put-book"

/** The page a book opens at: its ribbon when one is laid, else where you left off. */
const resumeAt = (one: Book): number | undefined => one.ribbon ?? one.page ?? undefined

/** "Copy link": a link to the book itself, pasted as its title; followed, it opens where you left off (no page in it). */
function copyBookLink(one: Book): void {
  const href = `${one.src}#name=${encodeURIComponent(one.name)}`
  const title = titleOf(one)
  const html = `<a href="${href.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}">${title.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</a>`
  void navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([`[${title}](${href})`], { type: "text/plain" }) })])
    .then(() => (chime("copy"), toast("Copied a link to the book: paste it into any note")), () => refuse("Could not copy the link", "error"))
}

/** "Mark as finished": its place on its last page, so it leaves Continue reading; Undo puts it back where it was. */
function markFinished(one: Book): void {
  void call<number | null>("pdf:finished", one.src).then((was) => {
    if (was == null) return refuse(`${quoted(titleOf(one), 41)} has no place kept yet. Open it first`)
    chime("done")
    toast(`Marked ${quoted(titleOf(one), 41)} as finished`, () => void call("pdf:finished", one.src, was).then(() => chime("undo")))
  })
}

/**
 * A book's one right-click menu, wherever a book shows: the Library's shelf, Continue reading (Home's and the
 * Library's), search, Recent and the sidebar (side-menu.tsx `useFullMenu`). As Apple Books has it: on at your place,
 * then the other ways in, what you can do with the book, and its link, the Bin last. `details`: show it in the
 * Library's panel (the Library passes its own; elsewhere the Library opens on it). `put`: the Library's own picker.
 * `held`: how many notes hold it, when known; such a book stays, and its Bin line says why.
 */
export function bookMenu(one: Book, { details, put, held }: { details?: () => void; put?: () => void; held?: number } = {}): RowItem[] {
  const at = resumeAt(one)
  const focus = pdfFocus(one.src, one.name)
  const there = at && at > 1
  return [
    { label: one.ribbon ? `Continue at your ribbon, p. ${labelFor(one.src, one.ribbon)}` : there ? `Continue at p. ${labelFor(one.src, at)}` : "Open", keys: "↵", run: () => (chime("open"), openPdf(one.src, one.name, at)) },
    { island: "Open", rows: [
      // An EPUB keeps its place by its words, never a page number: page 1 would not move it, so it is not offered.
      !!there && !isEpub(one.src) && { label: "Start from the beginning", run: () => (chime("open"), openPdf(one.src, one.name, 1)) },
      canSplit() && { label: "Open over the page", keys: "⇧⌥-click", run: () => openOver("pdf", focus, document.querySelector(`[data-id="${CSS.escape(one.src)}"]`), at ? String(at) : undefined) },
      canSplit() && { label: "Open in a new tab", keys: "⌘-click", run: () => openNewTab("pdf", focus, at ? String(at) : undefined) },
      canSplit() && { label: "Open to the side", keys: "⌥-click", run: () => (chime("open"), openPdf(one.src, one.name, at, undefined, true)) }
    ] },
    { island: "This book", rows: [
      { label: "Show details", hint: "Its panel in the Library", run: details ?? (() => (chime("open"), showMediaFile(one.src))) },
      // Its picker is the main window's (put-book.tsx): a note's own window has none.
      (put || canSplit()) && { label: "Put in a note…", run: put ?? (() => window.dispatchEvent(new CustomEvent(PUT_BOOK, { detail: { one, title: titleOf(one) } }))) },
      !!one.page && !!one.pages && one.page < one.pages && { label: "Mark as finished", hint: "Off Continue reading", run: () => markFinished(one) }
    ] },
    { island: "Share", rows: [{ label: "Copy link", hint: "Paste it into any note to link to this book", run: () => copyBookLink(one) }] },
    "separator",
    { label: "Move to the Bin", keys: "⌫", danger: true, disabled: !!held, hint: held ? `${plural(held, "note")} ${held === 1 ? "holds" : "hold"} it: take it out ${held === 1 ? "of that note" : "of them"} first` : undefined, run: () => void binFiles([one.src]) }
  ]
}

function BookCard({ one, lit, picked, menu, onPick, onRest, onLeave }: { one: Book; lit: boolean; picked: boolean; menu: RowItem[]; onPick: (event: React.MouseEvent) => void; onRest: () => void; onLeave: () => void }): React.JSX.Element {
  const cover = usePdfCover(one.src, one.name)
  const read = percent(one)
  return (
    <RowMenu items={menu}>
    <button type="button" aria-pressed={lit} data-book={one.src} data-id={one.src} data-drag-open={`pdf:${one.src}|${one.name}`} data-drag-title={cover?.title || one.title || one.name} data-picked={picked || undefined} className={`pdf-book${lit ? " is-picked" : ""}${picked ? " is-chosen" : ""}`} onClick={onPick} onPointerEnter={(event) => event.pointerType === "mouse" && onRest()} onPointerLeave={onLeave}>
      <span className="pdf-book-cover" data-pdf-peek={one.src} data-pdf-peek-name={one.name} data-pdf-peek-scrub="">
        {cover?.image ? <img src={cover.image} alt="" draggable={false} /> : <span className="pdf-book-blank"><BookOpen className="size-6" /></span>}
        {read !== null && (
          <ProgressBar edge square value={read / 100} label={`Read ${read}%`} thick={3} silent fill="var(--tt-brand-color-500)" className="pdf-book-progress" />
        )}
      </span>
      <span className="pdf-book-title">{titleOf(one)}</span>
      <span className="pdf-book-meta">
        {one.author || (read !== null ? `${read}% read` : "Not started")}
        {one.highlights > 0 && <span className="pdf-book-marks"> · {plural(one.highlights, "highlight")}</span>}
      </span>
    </button>
    </RowMenu>
  )
}

/**
 * The picked book, as Finder's preview pane and iPad Books' book page have
 * it: docked at the page's right edge, its head held still (the cover large,
 * the title and author, a quiet way back in at your page and the book's
 * length with where your notes attach) and only what is under it scrolling:
 * the notes that link into it, their small map and the book's Information,
 * each heading held at the top while its rows pass under it.
 */
function Inspector({ one, onOpen }: { one: Book; onOpen: () => void }): React.JSX.Element {
  const cover = usePdfCover(one.src, one.name)
  const read = useCitedRead(one.src, one.highlights)
  const cited = read ?? []
  const [marks, setMarks] = useState<{ page: number; color?: string | null }[]>([])
  const [box, setBox] = useState<HTMLElement | null>(null)
  useEffect(() => {
    let live = true
    void call<{ page: number; color?: string | null }[]>("pdf:highlights", one.src).then((rows) => live && setMarks(rows))
    return () => void (live = false)
  }, [one.src, one.highlights])
  const linked = inNotes(cited).length
  const self = useRef<HTMLElement>(null)
  useClearOfFoot(self)
  return (
    <aside ref={self} className="book-panel pdf-inspector animate-in fade-in-0 duration-150 motion-reduce:animate-none" aria-label="About this book" data-inspector data-inspector-book={one.src}>
      <div className="book-panel-head">
        <BookHead src={one.src} cover={cover} title={titleOf(one)} author={one.author} pages={one.pages} bytes={one.bytes} />
        <button type="button" className="pdf-inspector-open" onClick={onOpen}>
          {/* The page a press opens it at: its ribbon when one is laid, else where you left off (open, above). */}
          {(one.ribbon ?? one.page ?? 1) > 1 ? `Continue at p. ${labelFor(one.src, (one.ribbon ?? one.page)!)}` : "Start reading"}
        </button>
        {one.pages ? <PageBar src={one.src} name={one.name} pages={one.pages} page={one.page} cited={cited} marks={marks} /> : null}
      </div>
      <div ref={setBox} className="book-panel-body" data-panel-scroll>
        {/* Each part as Display draws its sections: its title row on the panel, the island under it holding only the rows. */}
        <section className="read-details-section" data-in-notes>
          <div className="read-details-heading">
            <h3>
              In your notes {read && <span className="read-details-count animate-in fade-in-0 duration-200 motion-reduce:animate-none">{linked.toLocaleString()}</span>}
            </h3>
          </div>
          <Grows className="read-details-island mf-island">
            <InYourNotes src={one.src} cited={read} empty="No note links here yet. Link a page from the reader with “Copy link to this place” and paste it in any note." />
            <BookMap src={one.src} title={titleOf(one)} cited={cited} />
          </Grows>
        </section>
        <BookInfo one={one} linked={linked} />
      </div>
      <BackToTop target={box} />
      <MoreBelow target={box} />
    </aside>
  )
}

/**
 * Home's "Continue reading": the books you are part way through, last read
 * first, each its cover, title and how far you are, opening at your page.
 * Nothing at all when there is no book on the go.
 */
export function ContinueReading({ heading, extra = [] }: { heading: (count: number) => React.ReactNode; /** Other things left part way (an article, a Review sitting, a draft), after the books. */ extra?: React.ReactNode[] }): React.JSX.Element | null {
  const all = useLive(readLibrary, [] as Book[])
  const going = useGoing(all)
  if (!going.length && !extra.length) return null
  return (
    // On the page's one left edge, as every other part of Home (px-5, as "Lately"): a wider page gave it 12px more (the owner, 27 Nov: "look at 3 and 4").
    <section className="flex flex-col gap-3 px-5" data-continue-reading>
      {heading(going.length + extra.length)}
      {going.length > 0 && <ReadingRow going={going} />}
      {extra.length > 0 && <div className="continue-reading">{extra}</div>}
    </section>
  )
}

/** The books part way through, last read first. */
const useGoing = (all: Book[]): Book[] =>
  useMemo(() => all.filter((one) => one.readAt && one.page && one.pages && one.page < one.pages).sort((a, b) => b.readAt!.localeCompare(a.readAt!)), [all])

/** A book's cover as a page is shaped, before it is drawn. */
const COVER_SHAPE = 0.72

/**
 * The books part way through as a row of covers flowing through glass (Flex
 * Carousel), each with its title and "p. 134 of 336"; a click opens the book
 * at that page: its ribbon when one is laid, else where you left off, the one number both say (the owner, 29 Nov:
 * "the preview advertises a page that when i click is not the one that is opened"). Covers are drawn only as they near the view.
 */
export function ReadingRow({ going }: { going: Book[] }): React.JSX.Element {
  // A book whose printed numbers differ from the file's says which is which: "p. 29 · 53 of 535 in the file", never a
  // bare second number beside "p. 247 of 423" (3 Dec pass).
  const items = useMemo(
    () => going.map((one) => ({ id: one.src, pdf: { src: one.src, name: one.name }, src: () => pdfCover(one.src, one.name).then((cover) => cover?.image ?? null), title: titleOf(one), noteLead: pageParts(one.src, (one.ribbon ?? one.page)!, one.pages!).lead, note: `${((p) => `${p.lead}${p.rest.startsWith('of') ? ' ' : ' · '}${p.rest}${p.rest.startsWith('of') ? '' : ' in the file'}`)(pageParts(one.src, (one.ribbon ?? one.page)!, one.pages!))}${one.finishBy ? `\nDone by ${new Date(`${one.finishBy}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}` : ""}`, aspect: COVER_SHAPE })),
    [going]
  )
  return (
    <div data-reading-row className="-mx-2">
      <PictureRow items={items} height={250} bleed={8} cardHeight={0.72} direct label="Continue reading" menuFor={(at) => bookMenu(going[at])}
        onOpen={(at, from) => {
          const one = going[at]
          if (!one) return
          chime("open")
          // At the page the cover shows under the pointer (it leafs through as you hover, pdf-peek.tsx), as the library's
          // card opens: clicked while showing p. 301, it opened at the ribbon's p. 29 (the owner, 29 Nov).
          const page = scrubbedPage(one.src) ?? one.ribbon ?? one.page ?? undefined
          heroOpen(from, () => openPdf(one.src, one.name, page))
        }}
      />
    </div>
  )
}
