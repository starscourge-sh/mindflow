import { useContext, useEffect, useRef, useState } from 'react'
import { Check, Ellipsis, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { chime } from '@/lib/sound'
import { heroOpen } from '@/lib/hero'
import { labelFor } from '@/components/pdf/pdf-labels'
import { PageBar, useCitedRead } from '@/components/pdf/book-links'
import { chapterOf, useEpubChapters } from '@/components/pdf/epub-chapters'
import { call } from '@/lib/haligtree'
import { Island, PanelRow, CloseBeside, Tip } from '../ui'
import { RowMenu, openFromGrip } from '../row-menu'
import { NameInPlace } from '../name-in-place'
import { num } from '../../../../../main/dates'
import { PlainCover } from './book-card'
import { AuthorLinks } from './author-view'
import { BookMenuContext, dismissGenre, markFinished, markUnfinished, newCollectionWith, openBook, placeOf, setGenre, setWant, takeGenre, toggleInCollection, unsetGenreByApp, type Collection, type Shelved } from './use-reading'

const when = (iso: string | null): string => (iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : 'Not yet')

/** A panel row's value, on the line its name sits on. */
const V = ({ children }: { children: React.ReactNode }): React.JSX.Element => <span className="flex min-h-7 items-center tabular-nums">{children}</span>

/** Where the book stands, said over the panel: its format and length are the table's to say, not this line's too. */
const standing = (one: Shelved): string =>
  one.status === 'reading' ? 'Reading' : one.status === 'want' ? 'Want to Read' : one.status === 'finished' ? 'Finished' : one.fresh ? 'New' : 'On your shelf'

/** What the main button says: where it will open the book. */
const openWords = (one: Shelved): string => {
  if (one.status === 'finished') return 'Read it again'
  const at = placeOf(one)
  // Any saved place, p. 1 too: "Start reading" under "Reading · 50%" said two things of one book (13 Dec).
  return at ? `Continue at p. ${labelFor(one.book.src, at)}` : one.status === 'reading' && one.book.readAt ? 'Keep reading' : 'Start reading'
}

/**
 * The book's genre: the person's own, pressed to change it in place; one Hal AI set (Settings' “Set the genre for me”)
 * the same, but in the quiet panel app-made words wear, labelled “Set by Hal AI”, with one press to take it away; else Hal AI's guess (Settings' “Suggest a genre for
 * books”), set apart as app-made words are (a quiet panel, labelled “Suggested”, the genre in muted italic), with one
 * press to take it as the book's own or put it aside; else a way to give one.
 */
function GenreRow({ one }: { one: Shelved }): React.JSX.Element {
  const [typing, setTyping] = useState(false)
  // Another book picked while typing: the field closes, never kept for the next one.
  useEffect(() => setTyping(false), [one.book.src])
  const { genre, genreByApp, suggestedGenre } = one.entry
  const start = (): void => (chime('open'), setTyping(true))
  return (
    <PanelRow label="Genre" data-reading-genre-row>
      {typing ? (
        <div className="flex min-h-7 items-center">
          <NameInPlace label="Genre" placeholder="Novel, Poetry, History" initial={genre ?? ''} onDone={(words) => (setTyping(false), words !== null && setGenre(one, words))}
            className="h-7 w-full min-w-0 rounded-md bg-accent/60 px-2 text-control text-foreground outline-none" />
        </div>
      ) : genre && genreByApp ? (
        <div data-reading-genre-by-app={genre} className="reading-suggested">
          <p className="flex min-w-0 items-baseline gap-1.5">
            <span className="shrink-0 text-meta font-medium text-muted-foreground">Set by Hal AI</span>
            <Tip label="Change its genre: what you type is yours">
              <button type="button" data-reading-genre={genre} onClick={start} className="min-w-0 cursor-pointer truncate rounded-sm text-left italic text-(--mf-muted-strong) transition-colors hover:text-foreground">{genre}</button>
            </Tip>
          </p>
          <div className="mt-1.5 flex items-center gap-1">
            <button type="button" data-reading-unset-genre className="mf-note-offer-button !bg-transparent !px-2.5 !py-1 !font-normal text-muted-foreground hover:!bg-foreground/[0.07]" onClick={() => unsetGenreByApp(one)}>Not this</button>
          </div>
        </div>
      ) : genre ? (
        <Tip label="Change its genre">
          <button type="button" data-reading-genre={genre} onClick={start} className="-ml-1.5 flex min-h-7 min-w-0 cursor-pointer items-center rounded-md px-1.5 text-left transition-colors hover:bg-accent/60">
            <span className="truncate">{genre}</span>
          </button>
        </Tip>
      ) : suggestedGenre ? (
        <div data-reading-suggested={suggestedGenre} className="reading-suggested">
          <Tip label="Hal AI’s guess, made on this Mac from its title and first pages">
            <p className="flex min-w-0 items-baseline gap-1.5"><span className="shrink-0 text-meta font-medium text-muted-foreground">Suggested</span><span className="truncate italic text-(--mf-muted-strong)">{suggestedGenre}</span></p>
          </Tip>
          <div className="mt-1.5 flex items-center gap-1">
            <button type="button" data-reading-take-genre className="mf-note-offer-button !px-2.5 !py-1" onClick={() => takeGenre(one)}>Use it</button>
            <button type="button" data-reading-dismiss-genre className="mf-note-offer-button !bg-transparent !px-2.5 !py-1 !font-normal text-muted-foreground hover:!bg-foreground/[0.07]" onClick={() => dismissGenre(one)}>Not this</button>
          </div>
        </div>
      ) : (
        <button type="button" data-reading-genre-add onClick={start} className="-ml-1.5 flex min-h-7 cursor-pointer items-center gap-1 rounded-md px-1.5 text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground">
          <Plus className="size-3" />Add a genre
        </button>
      )}
    </PanelRow>
  )
}

/**
 * A book's panel, docked beside the covers (the book store's right panel, in the app's own look): the cover, the name and
 * who wrote it, the one way to read it, where it stands (want, finished), a small table, and what you have kept from it,
 * which no store can show. Two voices only: the book's serif for its name, the app's own type for everything else.
 * Reading opens the app's own reader; this page never makes a second one.
 */
export function BookPanel({ one, collections, onClose, onAuthor }: { one: Shelved; collections: Collection[]; onClose: () => void; /** Their page on the shelf, from the name under the title. */ onAuthor: (name: string) => void }): React.JSX.Element {
  const { book } = one
  const read = useRef<HTMLButtonElement>(null)
  // A new book chosen starts the panel at its top.
  const scroll = useRef<HTMLDivElement>(null)
  useEffect(() => void scroll.current?.scrollTo({ top: 0 }), [book.src])
  const finished = one.status === 'finished'
  const menu = useContext(BookMenuContext)
  // The page strip Files' book panel had before the books left it (5c062eb80): the book's length as thin strokes, taller
  // where your highlights and notes are, the one you are on lit; pointed at it shows a page, pressed it opens there.
  const cited = useCitedRead(book.src, book.highlights) ?? []
  const [marks, setMarks] = useState<{ page: number; color?: string | null; cfi?: string | null }[]>([])
  useEffect(() => {
    let live = true
    void call<{ page: number; color?: string | null; cfi?: string | null }[]>('pdf:highlights', book.src).then((rows) => live && setMarks(rows ?? []))
    return () => void (live = false)
  }, [book.src, book.highlights])
  // An EPUB has no fixed pages: its strip is its chapters, read from the book once and kept (epub-chapters.ts), each
  // highlight and the place you are at found in its chapter by where it is in the book's files.
  const epub = one.format === 'EPUB'
  const chapters = useEpubChapters(epub ? book.src : null, book.name)
  const [placed, setPlaced] = useState<string | null>(null)
  useEffect(() => {
    if (!epub) return
    let live = true
    void call<{ cfi: string | null } | null>('pdf:place', book.src).then((row) => live && setPlaced(row?.cfi ?? null))
    return () => void (live = false)
  }, [epub, book.src, book.readAt, book.page])
  // The chapter you are on: by the place kept, else (a place kept as a page alone) by how far through the book it is.
  const onChapter = !chapters?.length ? null : placed ? chapterOf(chapters, placed) : book.page && book.pages ? Math.max(1, Math.min(chapters.length, Math.ceil((book.page / book.pages) * chapters.length))) : null
  return (
    <aside aria-label="About this book" data-reading-panel={book.src} className="reading-panel">
      <div ref={scroll} className="reading-panel-scroll" key={book.src}>
        <div className="flex items-start justify-between">
          <p className="reading-kicker" data-reading-standing>{standing(one)}</p>
          <div className="-mt-1.5 -mr-1.5 flex items-center gap-0.5">
            {/* The "…" opens the book's own right-click menu under it, as every "…" does (row-menu.tsx openFromGrip). */}
            <RowMenu items={() => menu(book)}>
              <div className="flex">
                <Tip label="More">
                  <button type="button" aria-label="More" data-reading-more onClick={openFromGrip}
                    className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/[0.07] hover:text-foreground">
                    <Ellipsis className="size-4" />
                  </button>
                </Tip>
              </div>
            </RowMenu>
            <CloseBeside onClose={onClose} />
          </div>
        </div>
        {/* The book itself, the one picture on the panel: centred and large enough to read its cover, its name under it. */}
        <RowMenu items={() => menu(book)}>
          <div className="reading-panel-cover">
            <PlainCover one={one} />
          </div>
        </RowMenu>
        <h2 className="reading-hero-title text-center">{one.title}</h2>
        {book.author ? <AuthorLinks line={book.author} onAuthor={onAuthor} className="reading-hero-by text-center" /> : null}

        <Button ref={read} data-reading-read className="mt-4 w-full cursor-pointer" onClick={() => heroOpen(read.current, () => openBook(one, finished ? 1 : placeOf(one)))}>{openWords(one)}</Button>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <Tip label={finished ? 'Finished books leave the Want to Read list' : one.status === 'want' ? 'Take it off your Want to Read list' : 'Put it on your Want to Read list'}>
            <span className="block [&>button]:w-full">
            <Button variant="outline" size="sm" data-reading-want aria-pressed={one.status === 'want'} disabled={finished} className="cursor-pointer" onClick={() => setWant(one, one.status !== 'want')}>
              {one.status === 'want' ? <Check className="size-3.5" /> : <Plus className="size-3.5" />}Want to Read
            </Button>
            </span>
          </Tip>
          <Tip label={finished ? 'Put it back on your shelf' : 'Mark it read to the end'}>
            <span className="block [&>button]:w-full">
              <Button variant="outline" size="sm" data-reading-finished aria-pressed={finished} className="cursor-pointer" onClick={() => (finished ? markUnfinished(one) : markFinished(one))}>
                {finished ? <Check className="size-3.5" /> : null}Finished
              </Button>
            </span>
          </Tip>
        </div>

        {epub ? (
          chapters === null ? null : (
            <div className="mt-5">
              <PageBar src={book.src} name={book.name} pages={chapters?.length ?? 0} page={onChapter} cited={[]}
                marks={chapters?.length ? marks.flatMap((mark) => (mark.cfi ? [{ page: chapterOf(chapters, mark.cfi), color: mark.color }] : [])) : []} chapters={chapters ?? []} />
            </div>
          )
        ) : book.pages ? <div className="mt-5"><PageBar src={book.src} name={book.name} pages={book.pages} page={book.page} cited={cited} marks={marks} /></div> : null}

        <Island compact title="About it">
          <PanelRow label="Format"><V>{one.format === 'EPUB' ? 'Book (EPUB)' : 'PDF'}</V></PanelRow>
          <GenreRow one={one} />
          {/* An EPUB's length is its chapters, known as soon as its contents are read: never "Not counted yet". */}
          {epub ? <PanelRow label="Chapters"><V>{chapters ? num(chapters.length) : chapters === null ? 'Not listed' : ''}</V></PanelRow>
            : <PanelRow label="Pages"><V>{book.pages ? num(book.pages) : 'Not counted yet'}</V></PanelRow>}
          <PanelRow label="Added"><V>{when(book.addedAt)}</V></PanelRow>
          <PanelRow label="Last read"><V>{when(book.readAt)}</V></PanelRow>
        </Island>

        {/* What you kept from it: a figure of nothing is left out, and with nothing kept at all the line says how to begin. */}
        <Island compact title="Your own words">
          {book.highlights ? <PanelRow label="Highlights"><V>{num(book.highlights)}</V></PanelRow> : null}
          {book.gems ? <PanelRow label="Gems"><V>{num(book.gems)}</V></PanelRow> : null}
          {!book.highlights && !book.gems ? <p className="px-2 py-2 text-meta text-muted-foreground">Nothing kept from it yet. Select a passage while you read to highlight it.</p> : null}
        </Island>

        <Island compact title="Collections">
          <div className="flex flex-wrap gap-1.5 px-2 py-2">
            {collections.map((each) => {
              const on = one.collections.includes(each.id)
              return (
                <button key={each.id} type="button" aria-pressed={on} data-reading-collect={each.id} onClick={() => toggleInCollection(one, each.id)}
                  className={`flex h-6 cursor-pointer items-center gap-1 rounded-full border px-2.5 text-control transition-colors ${on ? 'border-(--tt-brand-color-500) bg-(--tt-brand-color-500)/10 text-foreground' : 'border-border text-muted-foreground hover:bg-accent/60 hover:text-foreground'}`}>
                  {on ? <Check className="size-3" /> : null}{each.name}
                </button>
              )
            })}
            <button type="button" data-reading-new-collection onClick={() => (chime('open'), void newCollectionWith(one))}
              className="flex h-6 cursor-pointer items-center gap-1 rounded-float border border-dashed border-border px-2.5 text-control text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground">
              <Plus className="size-3" />{collections.length ? 'New' : 'New collection'}
            </button>
          </div>
        </Island>
      </div>
    </aside>
  )
}
