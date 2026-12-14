import { useContext, useLayoutEffect, useRef, useState } from 'react'
import { heroOpen } from '@/lib/hero'
import { goingElsewhere } from '@/lib/split'
import { RowMenu } from '../row-menu'
import { BookOpen } from 'lucide-react'
import { usePdfCover } from '@/components/pdf/pdf-cover'
import { BookMenuContext, openBook, type Shelved } from './use-reading'

/** The word after a card's author: what is new about the book. How far you are is not shown (the owner, 14 Dec: "dont need reading progress"). */
function Tail({ one }: { one: Shelved }): React.JSX.Element | null {
  if (one.status === 'finished') return <span> · Finished</span>
  // A book on the Want to Read list is unopened by its nature: NEW on every one of them was a stamp on every card of
  // Home's row. NEW is for what came in and has no place yet.
  if (one.fresh && one.status !== 'want') return <span className="reading-new ml-1.5" data-reading-new>New</span>
  return null
}

/** A book's cover as Files drew it: its first page or its own picture, plain and flat, or an open book where it has none. */
export function PlainCover({ one }: { one: Shelved }): React.JSX.Element {
  const cover = usePdfCover(one.book.src, one.book.name)
  return (
    <span className="pdf-book-cover" data-reading-cover={one.book.src}>
      {cover?.image ? <img src={cover.image} alt="" draggable={false} /> : <span className="pdf-book-blank"><BookOpen className="size-6" /></span>}
    </span>
  )
}

/**
 * One book among the Books page's covers, drawn as Files' Reading shelf drew it (pdf.css `.pdf-book`). A press picks it (its panel opens beside); a double press,
 * or Enter on it, opens the reader where you left off. A press asked to open somewhere else opens it there instead of
 * picking it: a force click (over-page.tsx arms "over the page", then clicks the card), ⇧⌥-click, ⌥-click or ⌘-click. Its right-click is the one book menu every place that shows a book uses.
 */
export function BookCard({ one, picked, onPick, onShow }: { one: Shelved; picked: boolean; onPick: (one: Shelved) => void; /** "Book details" from its menu. */ onShow?: (one: Shelved) => void }): React.JSX.Element {
  const menu = useContext(BookMenuContext)
  return (
    <RowMenu items={() => menu(one.book, { details: () => (onShow ?? onPick)(one) })}>
      <button type="button" aria-pressed={picked} data-reading-book={one.book.src} data-id={one.book.src} data-drag-open={`pdf:${one.book.src}|${one.book.name}`} data-drag-title={one.title}
        className={`pdf-book min-w-0${picked ? ' is-picked' : ''}`} onClick={() => (goingElsewhere() ? openBook(one) : onPick(one))} onDoubleClick={(event) => heroOpen(event, () => openBook(one))}
        onKeyDown={(event) => event.key === 'Enter' && (event.preventDefault(), heroOpen(event.currentTarget, () => openBook(one)))}>
        <PlainCover one={one} />
        <span dir="auto" className="pdf-book-title">{one.title}</span>
        <span className="pdf-book-meta">{one.book.author || one.format}<Tail one={one} /></span>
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
    const watch = new ResizeObserver(count)
    watch.observe(box)
    return () => watch.disconnect()
  }, [])
  return [grid, across]
}
