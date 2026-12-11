import { useContext, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { heroOpen } from '@/lib/hero'
import { pageParts } from '@/components/pdf/pdf-labels'
import { ProgressBar } from '../progress-bar'
import { SectionHead, Tip } from '../ui'
import { RowMenu } from '../row-menu'
import { num } from '../../../../../main/dates'
import { usePdfCover } from '@/components/pdf/pdf-cover'
import { BookCard, useAcross } from './book-card'
import { BookCover } from './cover'
import { Plank, PLANK } from './shelf-tab'
import { ReadingSpine, spineLabel } from './spine'
import { BookMenuContext, dayWord, openBook, placeOf, type Shelved } from './use-reading'

/** One line of covers: as many as fit across, no more. The rest are one press away on All. */
function Row({ list, picked, onPick }: { list: Shelved[]; picked: string | null; onPick: (one: Shelved) => void }): React.JSX.Element {
  const [grid, across] = useAcross()
  return (
    <div ref={grid} className="reading-grid">
      {list.slice(0, across).map((one) => <BookCard key={one.book.src} one={one} picked={picked === one.book.src} onPick={onPick} />)}
    </div>
  )
}

/** The height of the spines that stand at the hero's right: a little under the shelf's own. */
const SIDE_HIGH = 150

/** One spine standing at the hero's right: a press picks it, its right click is the book's one menu. */
function SideSpine({ one, lit, onPick, onHover }: { one: Shelved; lit: boolean; onPick: (one: Shelved) => void; onHover: (src: string | null) => void }): React.JSX.Element {
  const cover = usePdfCover(one.book.src, one.book.name)
  const menu = useContext(BookMenuContext)
  return (
    <RowMenu items={() => menu(one.book, { details: () => onPick(one) })}>
      <button type="button" data-reading-side-book={one.book.src} aria-label={spineLabel(one.title, one.book.author, one.entry.year)} className="flex-none cursor-pointer appearance-none border-0 bg-transparent p-0 outline-none"
        onClick={() => onPick(one)} onPointerEnter={() => onHover(one.book.src)} onPointerLeave={() => onHover(null)}>
        <ReadingSpine title={one.title} author={one.book.author} year={one.entry.year} pages={one.book.pages} cover={cover?.image ?? null} spine={one.entry.spine} height={SIDE_HIGH} state={lit ? 'hover' : 'resting'} />
      </button>
    </RowMenu>
  )
}

/**
 * What sits beside the book in hand on a wide page: the other books in hand, as spines on a short plank, so the hero's right side is the shelf in small. A narrow page shows them as a row of covers below instead.
 */
function HeroSide({ list, onPick }: { list: Shelved[]; onPick: (one: Shelved) => void }): React.JSX.Element | null {
  const [hover, setHover] = useState<string | null>(null)
  if (!list.length) return null
  return (
    <div data-reading-hero-side className="reading-hero-side">
      <p className="reading-kicker mb-3">Also in hand</p>
      <div className="relative" style={{ paddingBottom: PLANK + 6 }}>
        <div className="relative flex items-end gap-[3px]" style={{ height: SIDE_HIGH }}>
          {list.slice(0, 4).map((one) => <SideSpine key={one.book.src} one={one} lit={hover === one.book.src} onPick={onPick} onHover={setHover} />)}
        </div>
        <div className="absolute inset-x-0" style={{ bottom: 6, height: PLANK }}><Plank /></div>
      </div>
    </div>
  )
}

/**
 * The book in hand, the one loud thing on a calm page: its cover a degree and a half off true, its name large, and the
 * number you are at as the hero ("212" then "of 340 pages, finish by 9 Jan"). Set outside any island; it is a page of its
 * own, not a row. With nothing in hand it offers the next book you meant to read.
 */
function InHand({ one, inHand, onPick, side }: { one: Shelved; inHand: boolean; onPick: (one: Shelved) => void; side: React.ReactNode }): React.JSX.Element {
  const { book } = one
  const at = placeOf(one)
  const open = useRef<HTMLButtonElement>(null)
  const menu = useContext(BookMenuContext)
  const parts = inHand && at && book.pages ? pageParts(book.src, at, book.pages) : null
  const mark = parts ? parts.lead.replace(/^p\. /, '') : book.pages ? num(book.pages) : null
  const said = parts ? `${parts.rest} pages` : 'pages, not opened yet'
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
        <p className="reading-kicker">{inHand ? 'Continue' : 'Start something'} · {one.format}</p>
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
        {inHand && one.percent !== null && book.pages && at ? <ProgressBar value={Math.min(1, at / book.pages)} label={`${Math.round((at / book.pages) * 100)}% read`} thick={5} silent fill="var(--tt-brand-color-500)" className="mt-4 max-w-sm" /> : null}
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <Button ref={open} data-reading-continue className="cursor-pointer" onClick={() => heroOpen(open.current, () => openBook(one))}>
            {inHand && at && at > 1 ? `Continue at p. ${parts?.lead.replace(/^p\. /, '') ?? at}` : 'Start reading'}
          </Button>
          <Button variant="ghost" className="cursor-pointer" onClick={() => onPick(one)}>Details</Button>
        </div>
      </div>
      {side}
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
      {lead ? <InHand one={lead} inHand={!!hand} onPick={onPick} side={<HeroSide list={also} onPick={onPick} />} /> : null}
      {also.length ? (
        <section data-reading-section="also" className="reading-also">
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
