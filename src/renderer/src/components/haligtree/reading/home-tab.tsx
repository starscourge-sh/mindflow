import { useContext, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { heroOpen } from '@/lib/hero'
import { pageParts } from '@/components/pdf/pdf-labels'
import { ProgressBar } from '../progress-bar'
import { Tip } from '../ui'
import { RowMenu } from '../row-menu'
import { num } from '../../../../../main/dates'
import { BookCard, useAcross } from './book-card'
import { BookCover } from './cover'
import { BookMenuContext, dayWord, openBook, placeOf, type Shelved } from './use-reading'

/** A part of Home: the same serif heading over a hairline as All's, "Show all" at its end. */
function Part({ name, title, onAll, children }: { name: string; title: string; onAll?: () => void; children: React.ReactNode }): React.JSX.Element {
  return (
    <section data-reading-section={name}>
      <div className="reading-heading reading-heading-sm">
        <h2>{title}</h2>
        {onAll ? <button type="button" className="cursor-pointer text-meta text-muted-foreground transition-colors duration-100 hover:text-foreground" onClick={onAll}>Show all</button> : null}
      </div>
      {children}
    </section>
  )
}

/** One line of covers: as many as fit across, no more. The rest are one press away on All. */
function Row({ list, picked, onPick }: { list: Shelved[]; picked: string | null; onPick: (one: Shelved) => void }): React.JSX.Element {
  const [grid, across] = useAcross()
  return (
    <div ref={grid} className="reading-grid reading-row">
      {list.slice(0, across).map((one) => <BookCard key={one.book.src} one={one} picked={picked === one.book.src} onPick={onPick} />)}
    </div>
  )
}

/**
 * The book in hand, flat on the page as Apple Books shows the one you are reading: its cover large, its name in the
 * page's serif, who wrote it, how far you are as a thin bar and plain words, and one “Continue at p. N”. No lamp, no tilt,
 * no panel round it. With nothing in hand it offers the next book you meant to read.
 */
function InHand({ one, inHand, onPick }: { one: Shelved; inHand: boolean; onPick: (one: Shelved) => void }): React.JSX.Element {
  const { book } = one
  const at = placeOf(one)
  const open = useRef<HTMLButtonElement>(null)
  const menu = useContext(BookMenuContext)
  const parts = inHand && at && book.pages ? pageParts(book.src, at, book.pages) : null
  const read = inHand && book.pages && at ? Math.min(1, at / book.pages) : null
  const where = parts ? `${parts.lead} ${parts.rest} pages` : book.pages ? `${num(book.pages)} pages` : null
  return (
    <section data-reading-hero={one.book.src} className="reading-hero">
      <RowMenu items={() => menu(book, { details: () => onPick(one) })}>
        <Tip label="Open it where you left off">
          <button type="button" className="reading-hero-cover" aria-label={`Open ${one.title}`} onClick={(event) => heroOpen(event, () => openBook(one))}>
            <BookCover one={one} />
          </button>
        </Tip>
      </RowMenu>
      <div className="min-w-0">
        <p className="reading-label">{inHand ? 'Reading now' : 'Up next'}</p>
        <h2 className="reading-hero-title">{one.title}</h2>
        {book.author ? <p className="reading-hero-by">{book.author}</p> : null}
        {read !== null && one.percent ? (
          <div data-reading-where className="mt-6 flex max-w-xs items-center gap-3">
            <ProgressBar as="plain" value={read} label={`${Math.round(read * 100)}% read`} thick={4} silent fill="var(--foreground)" track="color-mix(in oklab, var(--foreground) 12%, transparent)" className="min-w-0 flex-1" />
            <span className="flex-none text-meta font-medium tabular-nums">{Math.round(read * 100)}%</span>
          </div>
        ) : null}
        {where ? (
          <p data-reading-number className="mt-2 text-meta text-muted-foreground tabular-nums">
            {where}
            {inHand && book.finishBy ? <>, finish by {dayWord(book.finishBy)}</> : null}
          </p>
        ) : null}
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <Button ref={open} data-reading-continue className="cursor-pointer px-5" onClick={() => heroOpen(open.current, () => openBook(one))}>
            {/* Any saved place, p. 1 too, as the book's details say: "Start reading" only with none. */}
            {inHand && at ? `Continue at p. ${parts?.lead.replace(/^p\. /, '') ?? at}` : 'Start reading'}
          </Button>
          <Button variant="ghost" className="cursor-pointer" data-reading-details onClick={() => onPick(one)}>Details</Button>
        </div>
      </div>
    </section>
  )
}

/** Home: the book in hand, what else is in hand, Want to Read, and Finished lately. */
export function HomeTab({ books, picked, onPick, onAll }: { books: Shelved[]; picked: string | null; onPick: (one: Shelved) => void; onAll: (filter: string) => void }): React.JSX.Element {
  const reading = books.filter((one) => one.status === 'reading')
  const want = books.filter((one) => one.status === 'want')
  const finished = books.filter((one) => one.status === 'finished').sort((a, b) => (b.book.readAt ?? '').localeCompare(a.book.readAt ?? ''))
  const [hand, ...also] = reading
  // Nothing in hand: the next book meant to be read stands in its place, and its row below is the rest.
  const lead = hand ?? want[0]
  const waiting = hand ? want : want.slice(1)
  return (
    <div data-reading-home className="flex flex-col gap-12">
      {lead ? <InHand one={lead} inHand={!!hand} onPick={onPick} /> : null}
      {also.length ? <Part name="also" title="Also reading"><Row list={also} picked={picked} onPick={onPick} /></Part> : null}
      {waiting.length ? <Part name="want" title="Want to Read" onAll={() => onAll('want')}><Row list={waiting} picked={picked} onPick={onPick} /></Part> : null}
      {finished.length ? <Part name="finished" title="Finished lately" onAll={() => onAll('finished')}><Row list={finished} picked={picked} onPick={onPick} /></Part> : null}
    </div>
  )
}
