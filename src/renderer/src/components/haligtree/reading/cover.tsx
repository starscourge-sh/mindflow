import { usePdfCover } from '@/components/pdf/pdf-cover'
import { ProgressBar } from '../progress-bar'
import { clothOf } from '../book-box'
import { plainHue } from './spine'
import type { Shelved } from './use-reading'

/**
 * A book's cover, one shape for every book: its first page or its own picture, flat, squarish at the corners, a hinge
 * shaded down the left as a bound book has. A book with no cover is made one as Apple Books makes them: a deep cloth of
 * its title's colour, a little lighter at the head, a thin frame line inset, the title large in a light serif at the top
 * and the author large and dimmer at the foot. The room is held from the first frame, so nothing moves as the picture
 * arrives.
 */
export function BookCover({ one, progress = false, className = '' }: { one: Shelved; /** A thin bar along the foot while a book is part way through. */ progress?: boolean; className?: string }): React.JSX.Element {
  const cover = usePdfCover(one.book.src, one.book.name)
  const cloth = plainHue(one.title)
  return (
    <span data-reading-cover={one.book.src} data-cover={cover?.image ? 'image' : cover === null ? 'drawn' : 'waiting'} className={`reading-cover ${className}`}>
      {cover?.image ? (
        <img src={cover.image} alt="" draggable={false} />
      ) : cover === null ? (
        <span className="reading-cover-drawn" style={{ '--cloth': clothOf(cloth) } as React.CSSProperties}>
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
