import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { BookMarked, BookOpen, ChevronRight, CircleCheck, FileText, Library, Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { chime } from '@/lib/sound'
import { EASE, still } from '@/lib/motion'
import { useHere } from '@/lib/split'
import { menuOpen } from '@/lib/menu-keys'
import { Empty, Tip, VirtualList, askSure, typing } from '../ui'
import { Branches } from '../branches'
import { DROP_LIT } from '../sortable'
import { NameInPlace } from '../name-in-place'
import { num, plural } from '../../../../../main/dates'
import { quoted } from '../../../../../main/clip'
import { BookCard, useAcross } from './book-card'
import { createCollection, deleteCollection, dismissOffer, takeOffer, type Collection, type Shelved } from './use-reading'
import { YearSpread } from './year-spread'
import type { GenreOffer } from '@/lib/reading-shelf'

/** The five ways to look at the whole shelf, as Apple Books' sidebar lists them; the person's collections follow. */
export const FILTERS = [
  { id: 'all', label: 'All', icon: Library },
  { id: 'want', label: 'Want to Read', icon: BookMarked },
  { id: 'finished', label: 'Finished', icon: CircleCheck },
  { id: 'books', label: 'Books', icon: BookOpen },
  { id: 'pdfs', label: 'PDFs', icon: FileText }
] as const

/** A genre's filter: `g:` and the genre as the shelf keeps it ("g:Gothic"). */
export const GENRE = 'g:'

export const matches = (one: Shelved, filter: string): boolean =>
  filter === 'all' ? true : filter === 'want' ? one.status === 'want' : filter === 'finished' ? one.status === 'finished' : filter === 'books' ? one.format === 'EPUB' : filter === 'pdfs' ? one.format === 'PDF' : filter.startsWith(GENRE) ? one.entry.genre === filter.slice(GENRE.length) : one.collections.includes(filter.slice(2))

/** The genres on the shelf, each with how many books have it, most first: one pass over the books, however many. */
function genresOf(books: Shelved[]): { name: string; count: number }[] {
  const tally = new Map<string, number>()
  for (const one of books) if (one.entry.genre) tally.set(one.entry.genre, (tally.get(one.entry.genre) ?? 0) + 1)
  return [...tally].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
}

/**
 * Genres, under the collections: only those some book has, each with its count, hung off a trunk and folding as My
 * Collections does (the owner, 16 Dec: "on the books page we can now show filters/tabs/page for genre"). Typed by the
 * person or set by Hal AI alike: a genre is a genre. Nothing is drawn while no book has one.
 */
function Genres({ books, filter, onFilter }: { books: Shelved[]; filter: string; onFilter: (id: string) => void }): React.JSX.Element | null {
  const [open, setOpen] = useState(true)
  const genres = useMemo(() => genresOf(books), [books])
  if (!genres.length) return null
  return (
    <>
      <div className="mt-3 flex h-7 items-center gap-1 pr-0.5 pl-1" data-reading-genres-head>
        <button type="button" aria-expanded={open} data-reading-fold onClick={() => (chime(open ? 'fold' : 'open'), setOpen(!open))}
          className="flex h-7 min-w-0 flex-1 cursor-pointer items-center gap-1 rounded-md px-1 text-control font-semibold text-foreground transition-colors hover:bg-accent/50">
          <ChevronRight className={`size-3.5 shrink-0 text-muted-foreground transition-transform duration-200 ${open ? 'rotate-90' : ''}`} />
          <span className="truncate">Genres</span>
        </button>
      </div>
      <AnimatePresence initial={false}>
        {open ? (
          <motion.div key="genres" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: still() ? 0 : 0.2, ease: EASE }} className="overflow-hidden" data-reading-genres>
            <Branches className="reading-collections-list ml-5 flex flex-col gap-px pt-0.5">
              {genres.map((each) => (
                <Row key={each.name} on={filter === `${GENRE}${each.name}`} label={each.name} count={each.count} onPick={() => (chime('tap'), onFilter(`${GENRE}${each.name}`))} data-reading-filter={`${GENRE}${each.name}`} />
              ))}
            </Branches>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  )
}

/** One row of the filter list: its mark, its name, how many; the one chosen is lit, as the sidebar lights its row. */
function Row({ on, icon: Icon, label, count, onPick, tip, ...rest }: { on: boolean; icon?: React.ComponentType<{ className?: string }>; label: string; count: number; onPick: () => void; tip?: string } & Omit<React.HTMLAttributes<HTMLButtonElement>, 'onClick'>): React.JSX.Element {
  return (
    <Tip label={tip ?? ''}>
      <button type="button" aria-pressed={on} onClick={onPick} {...rest}
        className={`flex h-7 w-full min-w-0 cursor-pointer items-center gap-2 rounded-md px-2 text-left text-control outline-none transition-colors duration-100 ${on ? 'bg-accent font-medium text-foreground' : 'text-muted-foreground hover:bg-accent/50 hover:text-foreground'} ${DROP_LIT}`}>
        {Icon ? <Icon className="size-3.5 shrink-0" /> : null}
        <span className="min-w-0 flex-1 truncate">{label}</span>
        <span data-count className="text-key tabular-nums transition-opacity duration-100">{num(count)}</span>
      </button>
    </Tip>
  )
}

/**
 * The filter list inside the page, as the first Books page had it (11 Dec, which the owner liked): All, Want to Read,
 * Finished, Books, PDFs, then My Collections hung off a trunk, folding. A new collection is named in place at the end of
 * the tree, as a new folder is in the sidebar. Narrow, the list becomes one row that scrolls along.
 */
function Filters({ books, collections, filter, onFilter }: { books: Shelved[]; collections: Collection[]; filter: string; onFilter: (id: string) => void }): React.JSX.Element {
  const [open, setOpen] = useState(true)
  const [naming, setNaming] = useState(false)
  const count = (id: string): number => books.filter((one) => matches(one, id)).length
  const start = (): void => (chime('open'), setOpen(true), setNaming(true))
  const named = async (words: string | null): Promise<void> => {
    setNaming(false)
    const name = words?.trim()
    const id = name ? await createCollection(name) : null
    if (id) (chime('tap'), onFilter(`c:${id}`))
  }
  const remove = (each: Collection): void =>
    void askSure(`Delete ${quoted(each.name, 41)}?`, `Its ${plural(each.count, 'book')} stay on your shelf; only the collection goes.`, 'Delete', { danger: true }).then((yes) => {
      if (!yes) return
      deleteCollection(each.id)
      if (filter === `c:${each.id}`) onFilter('all')
    })
  return (
    <nav data-reading-filters aria-label="Your books" className="reading-filter">
      {FILTERS.map((one) => <Row key={one.id} on={filter === one.id} icon={one.icon} label={one.label} count={count(one.id)} onPick={() => (chime('tap'), onFilter(one.id))} data-reading-filter={one.id} />)}
      <div className="mt-3 flex h-7 items-center gap-1 pr-0.5 pl-1" data-reading-collections-head>
        <button type="button" aria-expanded={open} data-reading-fold onClick={() => (chime(open ? 'fold' : 'open'), setOpen(!open))}
          className="flex h-7 min-w-0 flex-1 cursor-pointer items-center gap-1 rounded-md px-1 text-control font-semibold text-foreground transition-colors hover:bg-accent/50">
          <ChevronRight className={`size-3.5 shrink-0 text-muted-foreground transition-transform duration-200 ${open ? 'rotate-90' : ''}`} />
          <span className="truncate">My Collections</span>
        </button>
        <Tip label="New collection">
          <button type="button" aria-label="New collection" data-reading-new-collection onClick={start}
            className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"><Plus className="size-3.5" /></button>
        </Tip>
      </div>
      <AnimatePresence initial={false}>
        {open ? (
          <motion.div key="collections" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: still() ? 0 : 0.2, ease: EASE }} className="overflow-hidden">
            <Branches className="reading-collections-list ml-5 flex flex-col gap-px pt-0.5">
              {collections.map((each) => (
                // Pointed at, the ✕ that deletes it takes its count's place: its one action, in sight, never a menu of one row.
                <div key={each.id} data-reading-collection={each.id} className="group/collection relative [&:is(:hover,:focus-within)_[data-count]]:opacity-0">
                  <Row on={filter === `c:${each.id}`} label={each.name} count={each.count} onPick={() => (chime('tap'), onFilter(`c:${each.id}`))} data-reading-filter={`c:${each.id}`} data-finder-into={each.id} />
                  <Tip label="Delete the collection: its books stay">
                    <button type="button" aria-label={`Delete the collection ${each.name}`} onClick={() => remove(each)}
                      className="absolute top-1 right-1 grid size-5 cursor-pointer place-items-center rounded text-muted-foreground opacity-0 transition-[opacity,color,background-color] duration-100 group-hover/collection:opacity-100 hover:bg-foreground/[0.08] hover:text-foreground focus-visible:opacity-100"><X className="size-3.5" /></button>
                  </Tip>
                </div>
              ))}
              {naming ? (
                <div data-reading-naming className="flex h-7 items-center">
                  <NameInPlace label="Collection name" placeholder="Name the collection" onDone={(words) => void named(words)}
                    className="h-7 w-full min-w-0 rounded-md bg-accent/60 px-2 text-control text-foreground outline-none" />
                </div>
              ) : !collections.length ? (
                <button type="button" onClick={start} data-reading-first-collection className="flex h-7 w-full cursor-pointer items-center gap-2 rounded-md px-2 text-left text-control text-muted-foreground transition-colors hover:bg-accent/50 hover:text-foreground">
                  <Plus className="size-3.5 shrink-0" />New collection
                </button>
              ) : null}
            </Branches>
          </motion.div>
        ) : null}
      </AnimatePresence>
      <Genres books={books} filter={filter} onFilter={onFilter} />
    </nav>
  )
}

/**
 * “Make a collection of these 4 gothic novels?”: three or more books whose genre Hal AI guessed alike, and no collection
 * holds them. Set apart as app-made, its books named, so the person sees what they would get; made, the page shows the
 * new collection; put aside, it is never offered again.
 */
function Offer({ offer, books, onFilter }: { offer: GenreOffer; books: Shelved[]; onFilter: (id: string) => void }): React.JSX.Element {
  const titles = offer.srcs.map((src) => books.find((one) => one.book.src === src)?.title).filter((one): one is string => !!one)
  const named = titles.length > 3 ? `${titles.slice(0, 3).join(', ')} and ${plural(titles.length - 3, 'more', 'more')}` : titles.join(', ').replace(/, ([^,]*)$/, ' and $1')
  return (
    <div data-reading-offer={offer.key} className="reading-offer">
      <p className="text-meta font-medium text-muted-foreground">Suggested by Hal AI, on this Mac</p>
      <p className="mt-1 text-body text-foreground">Make a collection of these {num(offer.srcs.length)} {offer.plural}?</p>
      <p className="mt-0.5 truncate text-meta italic text-(--mf-muted-strong)">{named}</p>
      <div className="mt-2.5 flex items-center gap-1.5">
        <button type="button" data-reading-offer-take className="mf-note-offer-button" onClick={() => void takeOffer(offer).then((id) => id && onFilter(`c:${id}`))}>Make the collection</button>
        <button type="button" data-reading-offer-dismiss className="mf-note-offer-button !bg-transparent !font-normal text-muted-foreground hover:!bg-foreground/[0.07]" onClick={() => dismissOffer(offer)}>No thanks</button>
      </div>
    </div>
  )
}

/** The covers in lines of as many as fit across, so a long shelf draws only the lines in view. */
const lines = (list: Shelved[], across: number): Shelved[][] => {
  const out: Shelved[][] = []
  for (let at = 0; at < list.length; at += across) out.push(list.slice(at, at + across))
  return out
}

/**
 * All: the filter list, and beside it one large serif heading over a hairline (the list's choice, how many under it), then
 * every book as a flat cover with its title and author under it, as Apple Books' All lays them. Arrows move through the
 * covers, Enter reads, Esc puts the panel away.
 */
export function AllTab({ books, collections, offers, filter, onFilter, query, picked, onPick }: { books: Shelved[]; collections: Collection[]; offers: GenreOffer[]; filter: string; onFilter: (id: string) => void; query: string; picked: string | null; onPick: (one: Shelved | null) => void }): React.JSX.Element {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const shown = useMemo(() => books.filter((one) => matches(one, filter) && words.every((word) => `${one.title} ${one.book.author} ${one.book.name}`.toLowerCase().includes(word))), [books, filter, words.join(' ')]) // eslint-disable-line react-hooks/exhaustive-deps
  const collection = collections.find((one) => `c:${one.id}` === filter)
  const name = FILTERS.find((one) => one.id === filter)?.label ?? collection?.name ?? (filter.startsWith(GENRE) ? filter.slice(GENRE.length) : null) ?? 'All'
  // How many covers stand across, counted from an empty grid of the same tracks before the first paint.
  const [probe, across] = useAcross()
  const rows = useMemo(() => lines(shown, across), [shown, across])
  const at = shown.findIndex((one) => one.book.src === picked)
  // Arrows step through the covers; Enter is each card's own (it opens the book).
  const here = useHere()
  const now = useRef({ shown, at, across })
  now.current = { shown, at, across }
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (!here() || typing() || menuOpen() || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
      const { shown: list, at: was, across: per } = now.current
      const by = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -per, ArrowDown: per } as Record<string, number>)[event.key]
      if (!by || !list.length) return
      event.preventDefault()
      const next = list[Math.min(list.length - 1, Math.max(0, was < 0 ? 0 : was + by))]
      if (next && next.book.src !== list[was]?.book.src) (chime('tap'), onPick(next))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [here, onPick])
  const nothing = query.trim() ? <>Nothing has {quoted(query.trim(), 60)} in its title or author.</>
    : filter === 'want' ? <>Nothing is waiting. A book you have not opened yet waits here.</>
    : filter === 'finished' ? <>Nothing finished yet. Press “Finished” in a book’s details when you reach the end.</>
    : <>Nothing here yet.</>
  return (
    <div data-reading-all className="reading-all">
      <Filters books={books} collections={collections} filter={filter} onFilter={onFilter} />
      <div className="min-w-0 flex-1">
        <div className="reading-heading">
          <h2 data-reading-heading>{query.trim() ? `Found in ${name}` : name}</h2>
          {/* Only where it is not the page's own count, said on its bar: every book was “1 book” in both. */}
          {shown.length !== books.length && <span data-reading-count className="text-meta text-muted-foreground tabular-nums">{plural(shown.length, 'book')}</span>}
        </div>
        {filter === 'finished' && !query.trim() ? <YearSpread books={shown} picked={picked} onPick={onPick} /> : null}
        {/* A collection Hal AI's guesses offer, one at a time, over all the books only: it glides open and shut. */}
        <AnimatePresence initial={false}>
          {filter === 'all' && !query.trim() && offers[0] ? (
            <motion.div key={offers[0].key} initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: still() ? 0 : 0.22, ease: EASE }} className="overflow-hidden">
              <div className="pt-5"><Offer offer={offers[0]} books={books} onFilter={onFilter} /></div>
            </motion.div>
          ) : null}
        </AnimatePresence>
        {/* An empty grid of the same tracks, never seen: how many covers fit across is read from it. */}
        <div ref={probe} aria-hidden className="reading-grid pointer-events-none h-0 !gap-0 overflow-hidden" />
        {shown.length ? (
          <div data-reading-grid className="pt-6">
            {filter === 'finished' && !query.trim() && shown.some((one) => one.entry.finishedAt) ? <h3 className="pb-4 text-body font-semibold text-foreground">Every book you finished</h3> : null}
            <VirtualList items={rows} keyOf={(line) => line[0].book.src} holds={(line, id) => line.some((one) => one.book.src === id)} estimate={340} rowClass="pb-9" cursor={at < 0 ? undefined : Math.floor(at / across)}>
              {(line) => (
                <div className="reading-grid" style={{ gridTemplateColumns: `repeat(${across}, minmax(0, 1fr))` }}>
                  {/* A press on the open book's cover puts its panel away again; “Book details” from its menu only ever opens it. */}
                  {line.map((one) => <BookCard key={one.book.src} one={one} picked={picked === one.book.src} onPick={(it) => onPick(picked === it.book.src ? null : it)} onShow={onPick} />)}
                </div>
              )}
            </VirtualList>
          </div>
        ) : collection && !query.trim() ? (
          // A collection with nothing in it yet is a place to fill, not a search that missed: the way to fill it.
          <div className="-mx-5" data-reading-empty-collection>
            <Empty title={`${collection.name} is empty`}
              action={<Button size="sm" className="cursor-pointer" onClick={() => (chime('tap'), onFilter('all'))}>Choose from all books</Button>}>
              Right-click any cover and choose “Add to collection”, add it from the book’s details, or drop a PDF or an EPUB on its name.
            </Empty>
          </div>
        ) : <div className="-mx-5"><Empty found title="Nothing to show">{nothing}</Empty></div>}
      </div>
    </div>
  )
}
