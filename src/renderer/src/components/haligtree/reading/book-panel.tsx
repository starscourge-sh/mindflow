import { useContext, useEffect, useRef } from 'react'
import { Check, Ellipsis, Pin, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { chime } from '@/lib/sound'
import { heroOpen } from '@/lib/hero'
import { labelFor } from '@/components/pdf/pdf-labels'
import { Island, PanelRow, CloseBeside, Tip } from '../ui'
import { RowMenu } from '../row-menu'
import { num } from '../../../../../main/dates'
import { BookCover } from './cover'
import { BookMenuContext, markFinished, markUnfinished, newCollectionWith, openBook, placeOf, setPinned, setWant, toggleInCollection, type Collection, type Shelved } from './use-reading'

const when = (iso: string | null): string => (iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : 'Not yet')

/** A panel row's value, on the line its name sits on. */
const V = ({ children }: { children: React.ReactNode }): React.JSX.Element => <span className="flex min-h-7 items-center tabular-nums">{children}</span>

/** Where the book stands, said over the panel: its format and length are the table's to say, not this line's too. */
const standing = (one: Shelved): string =>
  one.status === 'reading' ? `Reading${one.percent !== null ? ` · ${one.percent}%` : ''}` : one.status === 'want' ? 'Want to Read' : one.status === 'finished' ? 'Finished' : one.fresh ? 'New' : 'On your shelf'

/** What the main button says: where it will open the book. */
const openWords = (one: Shelved): string => {
  if (one.status === 'finished') return 'Read it again'
  const at = placeOf(one)
  // Any saved place, p. 1 too: "Start reading" under "Reading · 50%" said two things of one book (13 Dec).
  return at ? `Continue at p. ${labelFor(one.book.src, at)}` : 'Start reading'
}

/**
 * A book's panel, docked beside the covers (the book store's right panel, in the app's own look): the cover, the name and
 * who wrote it, the one way to read it, where it stands (want, finished), a small table, and what you have kept from it,
 * which no store can show. Two voices only: the book's serif for its name, the app's own type for everything else.
 * Reading opens the app's own reader; this page never makes a second one.
 */
export function BookPanel({ one, collections, onClose }: { one: Shelved; collections: Collection[]; onClose: () => void }): React.JSX.Element {
  const { book } = one
  const read = useRef<HTMLButtonElement>(null)
  // A new book chosen starts the panel at its top.
  const scroll = useRef<HTMLDivElement>(null)
  useEffect(() => void scroll.current?.scrollTo({ top: 0 }), [book.src])
  const finished = one.status === 'finished'
  const menu = useContext(BookMenuContext)
  // The "…" opens the book's right-click menu, the one the cover has, beside the button.
  const menuAt = useRef<HTMLDivElement>(null)
  const openMenu = (event: React.MouseEvent<HTMLElement>): void => {
    const box = event.currentTarget.getBoundingClientRect()
    menuAt.current?.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: box.left, clientY: box.bottom + 4, button: 2 }))
  }
  return (
    <aside aria-label="About this book" data-reading-panel={book.src} className="reading-panel">
      <div ref={scroll} className="reading-panel-scroll" key={book.src}>
        <div className="flex items-start justify-between">
          <p className="reading-kicker" data-reading-standing>{standing(one)}</p>
          <div className="-mt-1.5 -mr-1.5 flex items-center gap-0.5">
            <Tip label={one.entry.pinned ? 'Take it off the top of your shelf' : 'Pin it to the top of your shelf'}>
              <button type="button" aria-label={one.entry.pinned ? 'Unpin from shelf' : 'Pin to shelf'} aria-pressed={one.entry.pinned} data-reading-pin onClick={() => setPinned(one, !one.entry.pinned)}
                className={`flex size-7 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-foreground/[0.07] ${one.entry.pinned ? 'text-(--tt-brand-color-500)' : 'text-muted-foreground hover:text-foreground'}`}>
                <Pin className="size-3.5" style={{ fill: one.entry.pinned ? 'currentColor' : 'none' }} />
              </button>
            </Tip>
            <Tip label="More">
              <button type="button" aria-label="More" data-reading-more onClick={openMenu}
                className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/[0.07] hover:text-foreground">
                <Ellipsis className="size-4" />
              </button>
            </Tip>
            <CloseBeside onClose={onClose} />
          </div>
        </div>
        {/* The book itself, the one picture on the panel: centred and large enough to read its cover, its name under it. */}
        <RowMenu items={() => menu(book)}>
          <div ref={menuAt} className="reading-panel-cover">
            <BookCover one={one} progress />
          </div>
        </RowMenu>
        <h2 className="reading-hero-title !mt-5 text-center !text-[1.5rem]">{one.title}</h2>
        {book.author ? <p className="reading-hero-by text-center">{book.author}</p> : null}

        <Button ref={read} data-reading-read className="mt-4 w-full cursor-pointer" onClick={() => heroOpen(read.current, () => openBook(one, finished ? 1 : placeOf(one)))}>{openWords(one)}</Button>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <Tip label={finished ? 'Finished books leave the Want to Read list' : one.status === 'want' ? 'Take it off your Want to Read list' : 'Put it on your Want to Read list'}>
            <span className="block [&>button]:w-full">
            <Button variant="outline" size="sm" data-reading-want aria-pressed={one.status === 'want'} disabled={finished} className="cursor-pointer" onClick={() => setWant(one, one.status !== 'want')}>
              {one.status === 'want' ? <Check className="size-3.5" /> : <Plus className="size-3.5" />}Want to Read
            </Button>
            </span>
          </Tip>
          <Tip label={finished ? 'Put it back on your shelf' : 'Take it off Continue'}>
            <span className="block [&>button]:w-full">
              <Button variant="outline" size="sm" data-reading-finished aria-pressed={finished} className="cursor-pointer" onClick={() => (finished ? markUnfinished(one) : markFinished(one))}>
                {finished ? <Check className="size-3.5" /> : null}Finished
              </Button>
            </span>
          </Tip>
        </div>

        <Island compact title="About it">
          <PanelRow label="Format"><V>{one.format === 'EPUB' ? 'Book (EPUB)' : 'PDF'}</V></PanelRow>
          <PanelRow label="Pages"><V>{book.pages ? num(book.pages) : 'Not counted yet'}</V></PanelRow>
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
              className="flex h-6 cursor-pointer items-center gap-1 rounded-full border border-dashed border-border px-2.5 text-control text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground">
              <Plus className="size-3" />{collections.length ? 'New' : 'New collection'}
            </button>
          </div>
        </Island>
      </div>
    </aside>
  )
}
