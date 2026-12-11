import { usePdfCover } from '@/components/pdf/pdf-cover'
import { ProgressBar } from '../progress-bar'
import { clothOf, inked } from '../book-box'
import type { Hue } from '@/lib/books'
import type { Shelved } from './use-reading'

/** The deep cloths only, so a drawn cover's lettering is always a pale ink on a deep ground. */
const DEEP: Hue[] = ['blue', 'purple', 'red', 'green']
const hueOf = (name: string): Hue => {
  let sum = 0
  for (const letter of name) sum = (sum * 31 + letter.charCodeAt(0)) >>> 0
  return DEEP[sum % DEEP.length]
}

/**
 * A book's cover, one shape for every book (a shelf is a series of one shape; the art carries the difference): its
 * first page or its own picture, squarish at the corners, a hinge shaded down the left as a bound book has. A book with
 * no cover is drawn: its cloth taken from its name, the title set in the book's serif, the author small under it. The
 * room is held from the first frame, so nothing moves as the picture arrives.
 */
export function BookCover({ one, progress = false, className = '' }: { one: Shelved; /** A thin bar along the foot while a book is part way through. */ progress?: boolean; className?: string }): React.JSX.Element {
  const cover = usePdfCover(one.book.src, one.book.name)
  const cloth = hueOf(one.title)
  return (
    <span data-reading-cover={one.book.src} data-cover={cover?.image ? 'image' : cover === null ? 'drawn' : 'waiting'} className={`reading-cover ${className}`}>
      {cover?.image ? (
        <img src={cover.image} alt="" draggable={false} />
      ) : cover === null ? (
        <span className="reading-cover-drawn" style={{ background: clothOf(cloth), color: inked(cloth, 0.94, 0.03) }}>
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
