import { labelFor } from "./pdf-labels"
import { chime } from "@/lib/sound"
import { isEpub, openPdf, pdfFocus } from "./pdf-reader"
import type { Book } from "./book-head"
import type { RowItem } from "@/components/haligtree/row-menu"
import { canSplit, openNewTab } from "@/lib/split"
import { openOver } from "@/lib/over-page"
import { binFiles } from "@/lib/media-files"
import { readingActions, showBook } from "@/lib/reading-shelf"
import { refuse, toast } from "@/components/haligtree/ui"
import { plural } from "../../../../main/dates"
import { quoted } from '../../../../main/clip'
import { cleanTitle } from '@/lib/clean-title'

/** What a book is called: the title it carries, else its file name made readable (clean-title.ts). */
export const titleOf = (one: Book): string => (one.title === one.name.replace(/\.pdf$/i, "") ? cleanTitle(one.name) || "PDF" : one.title)

/** "Put in a note…" asked away from the Books page: heard by put-book.tsx's picker, mounted once in the main window. */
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

/** "Mark as finished", as the Books page marks it (reading/use-reading.ts): finished whether or not it was opened
 *  yet; Undo puts its status and its place back. Here it once asked "Open it first" of a book never opened. */
function markFinished(one: Book): void {
  void readingActions.setStatus(one.src, "finished").then((was) => {
    if (!was) return
    chime("done")
    toast(`Marked ${quoted(titleOf(one), 41)} as finished`, () => void readingActions.setStatus(one.src, was.status, { page: was.page }).then(() => chime("undo")))
  })
}

/**
 * A book's one right-click menu, wherever a book shows: the Books page, Continue reading on Home, search, Recent and the
 * sidebar (side-menu.tsx `useFullMenu`). As Apple Books has it: on at your place, then the other ways in, what you can do
 * with the book, and its link, the Bin last. `details`: show it in the Books page's panel (the page passes its own;
 * elsewhere the Books page opens on it). `put`: a picker of the caller's own. `held`: how many notes hold it, when known;
 * such a book stays, and its Bin line says why. `shelf`: the Books page's own lines (pin, want to read, finished,
 * collections: reading/use-reading.ts `useBookMenu`), the one island every place that shows a book adds, so a book's menu
 * is the same wherever it opens.
 */
export function bookMenu(one: Book, { details, put, held: told, shelf }: { details?: () => void; put?: () => void; held?: number; shelf?: RowItem[] } = {}): RowItem[] {
  // The library says how many notes hold it, so every place a book's menu opens (Home, the sidebar, search, the Books
  // page) knows, not only one that counted: Home offered “Move to the Bin” for a book a note holds, then refused it.
  const held = told ?? one.held ?? 0
  const at = resumeAt(one)
  const focus = pdfFocus(one.src, one.name)
  const there = at && at > 1
  // Where it opens, said only when that is not its first page: a plain “Open” said what a click or ↵ does (the owner, 19
  // Dec: "the most basic open (via enter) is too obvious to take up space").
  const resume = one.ribbon ? `Continue at your ribbon, p. ${labelFor(one.src, one.ribbon)}` : there ? `Continue at p. ${labelFor(one.src, at)}` : null
  return [
    !!resume && { label: resume, keys: "↵", run: () => (chime("open"), openPdf(one.src, one.name, at)) },
    { island: "Open another way", rows: [
      // An EPUB keeps its place by its words, never a page number: page 1 would not move it, so it is not offered.
      !!there && !isEpub(one.src) && { label: "Start from the beginning", run: () => (chime("open"), openPdf(one.src, one.name, 1)) },
      canSplit() && { label: "Open over the page", keys: "⇧⌥-click", run: () => openOver("pdf", focus, document.querySelector(`[data-id="${CSS.escape(one.src)}"]`), at ? String(at) : undefined) },
      canSplit() && { label: "Open in a new tab", keys: "⌘-click", run: () => openNewTab("pdf", focus, at ? String(at) : undefined) },
      canSplit() && { label: "Open to the side", keys: "⌥-click", run: () => (chime("open"), openPdf(one.src, one.name, at, undefined, true)) }
    ] },
    // Right after the ways to open it: folded to one line (“Open in…”) they join the group below, which is about the book
    // itself; under “On your shelf” that line read as something done to the shelf (24 Dec).
    { island: "This book", rows: [
      { label: "Book details", hint: "Its panel on the Books page", run: details ?? (() => (chime("open"), showBook(one.src))) },
      // Its picker is the main window's (put-book.tsx): a note's own window has none.
      (put || canSplit()) && { label: "Put in a note…", run: put ?? (() => window.dispatchEvent(new CustomEvent(PUT_BOOK, { detail: { one, title: titleOf(one) } }))) },
      !shelf && !!one.page && !!one.pages && one.page < one.pages && { label: "Mark as finished", hint: "Off Continue reading", run: () => markFinished(one) }
    ] },
    ...(shelf ? [{ island: "On your shelf", rows: shelf }] : []),
    // Last before the Bin, as in every other menu.
    { island: "Share", rows: [{ label: "Copy link", hint: "Paste it into any note to link to this book", run: () => copyBookLink(one) }] },
    "separator",
    { label: "Move to the Bin", keys: "⌫", danger: true, disabled: !!held, hint: held ? `${plural(held, "note")} ${held === 1 ? "holds" : "hold"} it: take it out ${held === 1 ? "of that note" : "of them"} first` : undefined, run: () => void binFiles([one.src]) }
  ]
}
