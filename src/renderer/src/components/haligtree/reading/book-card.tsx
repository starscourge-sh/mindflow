import { useContext, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { heroOpen } from '@/lib/hero'
import { goingElsewhere } from '@/lib/split'
import { RowMenu } from '../row-menu'
import { usePdfCover } from '@/components/pdf/pdf-cover'
import { scrubbedPage } from '@/components/pdf/pdf-peek'
import { clothOf, inked } from '../book-box'
import { PALE_HUES, plainHue } from './spine'
import { BookMenuContext, openBook, type Shelved } from './use-reading'

/** The word after a card's author: what is new about the book. How far you are is not shown (the owner, 14 Dec: "dont need reading progress"). */
function Tail({ one }: { one: Shelved }): React.JSX.Element | null {
  if (one.status === 'finished') return <span className="shrink-0 whitespace-pre"> · Finished</span>
  // NEW is for what came in and has no place yet, never for a book you have said something of: one on the Want to Read
  // list is unopened by its nature, and one marked Reading said “New” on its cover under “Reading” on its page (22 Dec).
  if (one.fresh) return <span className="reading-new ml-1.5 shrink-0" data-reading-new>New</span>
  return null
}

/**
 * A book's cover as Files drew it: its first page or its own picture, plain and flat. A book with none (an EPUB with no
 * cover picture, a PDF whose first page cannot be drawn) is made one, flat as the others: the cloth its title picks, the
 * title set large at the head and the author at the foot, as Home's Continue reading draws it. It was a white card with
 * a small book drawn on it (16 Dec, the sandbox's Meditations). While its cover is still on its way the room is held,
 * empty.
 */
export function PlainCover({ one }: { one: Shelved }): React.JSX.Element {
  const cover = usePdfCover(one.book.src, one.book.name)
  const hue = plainHue(one.title)
  const pale = PALE_HUES.has(hue)
  // Rested on and slid across, a PDF's cover turns its pages in place (pdf-peek.tsx), as Home's Continue reading does:
  // left behind when the books moved here from Files (the owner, 16 Dec: "why do the books on the books page not have
  // the same hover to seek like the others?"). An EPUB has no drawn pages to turn.
  const pages = { 'data-pdf-peek': one.book.src, 'data-pdf-peek-name': one.book.name, 'data-pdf-peek-scrub': '' }
  return (
    <span className="pdf-book-cover" data-reading-cover={one.book.src} data-cover={cover?.image ? 'image' : cover === null ? 'made' : 'waiting'}>
      {/* A bound book's face: the picture under a hinge's crease down its left edge and a little light on its board
          (pdf.css `.pdf-book-face`), as a shelf of real books shows (the owner, 16 Dec: "make the books look like this"). */}
      {cover?.image ? (
        <span className="pdf-book-face" {...pages}><img src={cover.image} alt="" draggable={false} /></span>
      ) : cover === null ? (
        <span className="pdf-book-face" {...pages}>
          <span className="pdf-book-made" style={{ background: clothOf(hue), color: inked(hue, pale ? 0.25 : 0.94, pale ? 0.05 : 0.03) }}>
            <span dir="auto" className="pdf-book-made-title">{one.title}</span>
            {one.book.author ? <span dir="auto" className="pdf-book-made-author">{one.book.author}</span> : null}
          </span>
        </span>
      ) : (
        <span className="pdf-book-waiting" />
      )}
    </span>
  )
}

/**
 * One book among the Books page's covers, drawn as Files' Reading shelf drew it (pdf.css `.pdf-book`). A press picks it (its panel opens beside; the open one pressed again puts it away); a double press (its
 * second press changes nothing, so it never shuts the panel the first one opened), or Enter on it, opens the reader where you left off, or at the page its cover was turned to. A press asked to open somewhere else opens it there instead of
 * picking it: a force click (over-page.tsx arms "over the page", then clicks the card), ⇧⌥-click, ⌥-click or ⌘-click. Its right-click is the one book menu every place that shows a book uses.
 */
export function BookCard({ one, picked, onPick, onShow }: { one: Shelved; picked: boolean; onPick: (one: Shelved) => void; /** "Book details" from its menu. */ onShow?: (one: Shelved) => void }): React.JSX.Element {
  const menu = useContext(BookMenuContext)
  return (
    <RowMenu items={() => menu(one.book, { details: () => (onShow ?? onPick)(one) })}>
      <button type="button" aria-pressed={picked} data-reading-book={one.book.src} data-id={one.book.src} data-drag-open={`pdf:${one.book.src}|${one.book.name}`} data-drag-title={one.title}
        className={`pdf-book min-w-0${picked ? ' is-picked' : ''}`} onClick={(event) => (goingElsewhere() ? openBook(one) : event.detail > 1 ? undefined : onPick(one))} onDoubleClick={(event) => { const page = scrubbedPage(one.book.src) ?? undefined; heroOpen(event, () => openBook(one, page)) }}
        onKeyDown={(event) => event.key === 'Enter' && (event.preventDefault(), heroOpen(event.currentTarget, () => openBook(one)))}>
        <PlainCover one={one} />
        <span dir="auto" className="pdf-book-title">{one.title}</span>
        {/* A long author gives way, never the word after: “F. Scott Fitzgerald · Finish…” (24 Dec). */}
        <span className="pdf-book-meta flex"><span className="truncate">{one.book.author || one.format}</span><Tail one={one} /></span>
      </button>
    </RowMenu>
  )
}

/** How many covers a grid draws across, counted from the grid itself, so a long shelf can draw only the lines in view. */
export function useAcross(): [React.RefObject<HTMLDivElement | null>, number] {
  const grid = useRef<HTMLDivElement>(null)
  const [across, setAcross] = useState(6)
  useLayoutEffect(() => {
    const box = grid.current
    if (!box) return
    const count = (): void => setAcross(Math.max(1, getComputedStyle(box).gridTemplateColumns.split(' ').length))
    count()
    // Counted again in the frame the grid changes width, before it is painted: left to React's next turn, a split drew one
    // or two frames with the old count's lines in the new width, four small covers across, then three (the owner, 16 Dec:
    // "books still get blown out of proportion briefly, when splitting").
    const watch = new ResizeObserver(() => flushSync(count))
    watch.observe(box)
    return () => watch.disconnect()
  }, [])
  return [grid, across]
}
