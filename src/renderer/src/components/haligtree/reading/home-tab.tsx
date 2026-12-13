import { useContext, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { heroOpen } from '@/lib/hero'
import { pageParts } from '@/components/pdf/pdf-labels'
import { usePdfCover } from '@/components/pdf/pdf-cover'
import { ProgressBar } from '../progress-bar'
import { SectionHead, Tip } from '../ui'
import { RowMenu } from '../row-menu'
import { num } from '../../../../../main/dates'
import { BookCard, useAcross } from './book-card'
import { BookCover } from './cover'
import { useSpineTone } from './spine'
import { BookMenuContext, dayWord, openBook, placeOf, type Shelved } from './use-reading'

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
 * The book in hand, the one loud thing on a calm page: its cover a degree and a half off true, its name large, and the
 * number you are at as the hero ("212" then "of 340 pages, finish by 9 Jan"). Set outside any island; it is a page of its
 * own, not a row. With nothing in hand it offers the next book you meant to read.
 */
function InHand({ one, inHand, onPick }: { one: Shelved; inHand: boolean; onPick: (one: Shelved) => void }): React.JSX.Element {
  const { book } = one
  const at = placeOf(one)
  const open = useRef<HTMLButtonElement>(null)
  const menu = useContext(BookMenuContext)
  const parts = inHand && at && book.pages ? pageParts(book.src, at, book.pages) : null
  const mark = parts ? parts.lead.replace(/^p\. /, '') : book.pages ? num(book.pages) : null
  const said = parts ? `${parts.rest} pages` : 'pages, not opened yet'
  // The hero is lit in its own book's colour: a pool of it behind the cover, falling off into the page, as a book under
  // a lamp (the Settings book's room). The colour is the one its spine wears on the Shelf.
  const cover = usePdfCover(book.src, book.name)
  const tone = useSpineTone(one.title, cover?.image ?? null, one.entry.spine)
  const read = inHand && book.pages && at ? Math.min(1, at / book.pages) : null
  return (
    <section data-reading-hero={one.book.src} className="reading-hero" style={{ '--hero-tone': tone.body } as React.CSSProperties}>
      <RowMenu items={() => menu(book, { details: () => onPick(one) })}>
        <Tip label="Open it where you left off">
          <button type="button" className="reading-hero-cover" aria-label={`Open ${one.title}`} onClick={(event) => heroOpen(event, () => openBook(one))}>
            <BookCover one={one} />
          </button>
        </Tip>
      </RowMenu>
      <div className="min-w-0">
        <p className="reading-kicker">{inHand ? 'Reading now' : 'Up next'} · {one.format}</p>
        <h2 className="reading-hero-title">{one.title}</h2>
        {book.author ? <p className="reading-hero-by">by {book.author}</p> : null}
        {mark ? (
          <div className="reading-big-line" data-reading-number>
            <span className="reading-big">{mark}</span>
            <span className="text-heading text-muted-foreground">
              {said}
              {inHand && book.finishBy ? <>, finish by <span className="font-semibold text-foreground">{dayWord(book.finishBy)}</span></> : null}
            </span>
          </div>
        ) : null}
        {/* Where you are in it: how much is read, as a bar you can see at a glance, and its share beside it. */}
        {read !== null && one.percent ? (
          <div data-reading-where className="mt-4 flex max-w-sm items-center gap-3">
            <ProgressBar as="plain" value={read} label={`${Math.round(read * 100)}% read`} thick={6} silent fill="var(--tt-brand-color-500)" track="color-mix(in oklab, var(--foreground) 12%, transparent)" className="min-w-0 flex-1" />
            <span className="flex-none text-meta font-medium text-muted-foreground tabular-nums">{Math.round(read * 100)}%</span>
          </div>
        ) : null}
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <Button ref={open} size="lg" data-reading-continue className="cursor-pointer px-5" onClick={() => heroOpen(open.current, () => openBook(one))}>
            {/* Any saved place, p. 1 too, as the book's details say: "Start reading" only with none. */}
            {inHand && at ? `Continue at p. ${parts?.lead.replace(/^p\. /, '') ?? at}` : 'Start reading'}
          </Button>
          <Button variant="ghost" className="cursor-pointer" onClick={() => onPick(one)}>Details</Button>
        </div>
      </div>
    </section>
  )
}

/** Home: Continue (the book in hand), what is also in hand, Want to Read, and Finished lately. */
export function HomeTab({ books, picked, onPick, onAll }: { books: Shelved[]; picked: string | null; onPick: (one: Shelved) => void; onAll: (filter: string) => void }): React.JSX.Element {
  const reading = books.filter((one) => one.status === 'reading')
  const want = books.filter((one) => one.status === 'want')
  const finished = books.filter((one) => one.status === 'finished').sort((a, b) => (b.book.readAt ?? '').localeCompare(a.book.readAt ?? ''))
  const [hand, ...also] = reading
  // Nothing in hand: the next book meant to be read stands in its place, and its row below is the rest.
  const lead = hand ?? want[0]
  const waiting = hand ? want : want.slice(1)
  return (
    <div data-reading-home className="flex flex-col gap-10">
      {lead ? <InHand one={lead} inHand={!!hand} onPick={onPick} /> : null}
      {also.length ? (
        <section data-reading-section="also">
          <SectionHead title="Also in hand" size="sm" />
          <Row list={also} picked={picked} onPick={onPick} />
        </section>
      ) : null}
      {waiting.length ? (
        <section data-reading-section="want">
          <SectionHead title="Want to Read" size="sm" onAll={() => onAll('want')} />
          <Row list={waiting} picked={picked} onPick={onPick} />
        </section>
      ) : null}
      {finished.length ? (
        <section data-reading-section="finished">
          <SectionHead title="Finished lately" size="sm" onAll={() => onAll('finished')} />
          <Row list={finished} picked={picked} onPick={onPick} />
        </section>
      ) : null}
    </div>
  )
}
