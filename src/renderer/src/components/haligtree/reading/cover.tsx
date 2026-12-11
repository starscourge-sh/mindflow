import { usePdfCover } from '@/components/pdf/pdf-cover'
import { ProgressBar } from '../progress-bar'
import { clothOf, inked } from '../book-box'
import { PALE_HUES, plainHue } from './spine'
import type { Shelved } from './use-reading'

/**
 * A book's cover, one shape for every book (a shelf is a series of one shape; the art carries the difference): its
 * first page or its own picture, squarish at the corners, a hinge shaded down the left as a bound book has. A book with
 * no cover is drawn: its cloth taken from its name, the title set in the book's serif, the author small under it. The
 * room is held from the first frame, so nothing moves as the picture arrives.
 */
export function BookCover({ one, progress = false, className = '' }: { one: Shelved; /** A thin bar along the foot while a book is part way through. */ progress?: boolean; className?: string }): React.JSX.Element {
  const cover = usePdfCover(one.book.src, one.book.name)
  const cloth = plainHue(one.title)
  const pale = PALE_HUES.has(cloth)
  return (
    <span data-reading-cover={one.book.src} data-cover={cover?.image ? 'image' : cover === null ? 'drawn' : 'waiting'} className={`reading-cover ${className}`}>
      {cover?.image ? (
        <img src={cover.image} alt="" draggable={false} />
      ) : cover === null ? (
        <span className="reading-cover-drawn" style={{ background: clothOf(cloth), color: inked(cloth, pale ? 0.25 : 0.94, pale ? 0.05 : 0.03) }}>
          <span className="reading-cover-title">{one.title}</span>
          {one.book.author ? <span className="reading-cover-author">{one.book.author}</span> : null}
        </span>
      ) : null}
      <span aria-hidden className="reading-cover-hinge" />
      {progress && one.percent !== null && one.percent < 100 ? (
        <ProgressBar edge square value={one.percent / 100} label={`Read ${one.percent}%`} thick={3} silent fill="var(--tt-brand-color-500)" className="reading-cover-progress" />
      ) : null}
    </span>
  )
}
