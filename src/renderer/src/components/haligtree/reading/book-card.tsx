import { useContext, useLayoutEffect, useRef, useState } from 'react'
import { heroOpen } from '@/lib/hero'
import { RowMenu } from '../row-menu'
import { BookCover } from './cover'
import { BookMenuContext, openBook, type Shelved } from './use-reading'

/** The word after a card's author: what is new about the book, or how far you are. */
function Tail({ one }: { one: Shelved }): React.JSX.Element | null {
  if (one.status === 'finished') return <span>Finished</span>
  // A book on the Want to Read list is unopened by its nature: NEW on every one of them was a stamp on every card of
  // Home's row. NEW is for what came in and has no place yet.
  if (one.fresh && one.status !== 'want') return <span className="reading-new" data-reading-new>New</span>
  // A place on the first page is no progress to speak of: "0%" under every unread book said nothing.
  if (one.percent) return <span className="tabular-nums">{one.percent}%</span>
  return null
}

/**
 * One book on a shelf of covers, the same card on Home and on All. A press picks it (its panel opens beside); a double press,
 * or Enter on it, opens the reader where you left off. Its right-click is the one book menu every place that shows a book uses.
 */
export function BookCard({ one, picked, onPick, onShow }: { one: Shelved; picked: boolean; onPick: (one: Shelved) => void; /** "Book details" from its menu. */ onShow?: (one: Shelved) => void }): React.JSX.Element {
  const menu = useContext(BookMenuContext)
  return (
    <RowMenu items={() => menu(one.book, { details: () => (onShow ?? onPick)(one) })}>
      <button type="button" aria-pressed={picked} data-reading-book={one.book.src} data-id={one.book.src} data-drag-open={`pdf:${one.book.src}|${one.book.name}`} data-drag-title={one.title}
        className="reading-card" onClick={() => onPick(one)} onDoubleClick={(event) => heroOpen(event, () => openBook(one))}
        onKeyDown={(event) => event.key === 'Enter' && (event.preventDefault(), heroOpen(event.currentTarget, () => openBook(one)))}>
        <BookCover one={one} progress />
        <span className="reading-card-name">{picked && <span aria-hidden className="reading-dot" />}<span>{one.title}</span></span>
        <span className="reading-card-meta"><span>{one.book.author || one.format}</span><Tail one={one} /></span>
      </button>
    </RowMenu>
  )
}

/** How many covers a grid draws across, counted from the grid itself, so a row can show exactly one line of them. */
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
