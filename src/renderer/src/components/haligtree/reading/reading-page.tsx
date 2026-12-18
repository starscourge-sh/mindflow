import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion, useIsPresent } from 'motion/react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { chime } from '@/lib/sound'
import { EASE, still } from '@/lib/motion'
import { useHere } from '@/lib/split'
import { useOpened } from '@/lib/nav'
import { menuOpen } from '@/lib/menu-keys'
import { addDropped, addFromPicker } from '@/lib/media-files'
import { takeShownBook } from '@/lib/reading-shelf'
import { Page, typing } from '../ui'
import { FinderDrop } from '../carry'
import { ListSearch } from '../note-list'
import { Orb } from '../orb'
import { AllTab, GENRE } from './all-tab'
import { openSource } from '@/lib/sources'
import { BookPanel } from './book-panel'
import { EmptyLibrary } from './empty-shelf'
import { useReading, bookMenuFrom, BookMenuContext, type Shelved } from './use-reading'
import './reading.css'

const FILTER = 'haligtree:books-filter'
/** The book's panel's width, in rem (reading.css `.reading-panel`). */
const PANEL_REM = 20

/** One of the page's bodies, fading in and out as the page changes between them; the one leaving takes no keys or clicks, and lets every click through to the one under it. */
function Shown({ children, ref }: { children: React.ReactNode; ref?: React.Ref<HTMLDivElement> }): React.JSX.Element {
  const present = useIsPresent()
  return (
    <motion.div ref={ref} className="reading-body" style={present ? undefined : { pointerEvents: 'none' }} inert={!present} aria-hidden={!present || undefined} data-reading-leaving={present ? undefined : ''} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: still() ? 0 : 0.22, ease: EASE }}>
      {children}
    </motion.div>
  )
}
/** What Books takes from a drop: a PDF or an EPUB; each other file is named in the notice with why. */
const BOOKS_ONLY = { takes: (name: string) => /\.(pdf|epub)$/i.test(name), why: 'not a book. Books takes PDFs and EPUBs, and Files takes any other file' }
const kept = (key: string, fallback: string): string => {
  try {
    return localStorage.getItem(key) ?? fallback
  } catch {
    return fallback
  }
}
const keep = (key: string, value: string): void => {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Held for as long as the window is open.
  }
}

/**
 * Books: every book as a cover beside a filter list (All, Want to Read, Finished, collections, genres). A book picked opens its
 * panel floating at the right, beside the covers and never moving them; reading opens the app's own reader. Everything it knows about a book comes through
 * use-reading.ts. Its Home and Shelf tabs were taken out (the owner, 14 Dec: "garbage, remove").
 */
export function ReadingPage({ focus }: { /** A book to open the panel on: the step's own, as Back and Forward keep it. */ focus?: string }): React.JSX.Element {
  const { books, collections, offers, loaded } = useReading()
  // An author's page of their own (kept as "a:" and a name) is gone: their page in Sources holds their books (cut list #83).
  const [filter, setFilterNow] = useState(() => ((was) => (was.startsWith('a:') ? 'all' : was))(kept(FILTER, 'all')))
  const [pickedSrc, setPicked] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const setFilter = (next: string): void => {
    setFilterNow(next)
    keep(FILTER, next)
  }
  // A book asked for from outside (a menu's “Book details”, search) opens with its panel up: the one that was asked for
  // before this page was drawn, and any asked for while it is. Opening it is a step, so Back closes it.
  useEffect(() => {
    const first = takeShownBook()
    if (first) setPicked(first)
    const on = (event: Event): void => (takeShownBook(), setPicked((event as CustomEvent<string>).detail))
    window.addEventListener('haligtree:book-shown', on)
    return () => window.removeEventListener('haligtree:book-shown', on)
  }, [])
  // A collection that is gone is not a filter any more. Asked when the list of collections changes, never when the filter
  // does: a collection just made is picked before the list that holds it has come back, and was reset to All.
  useEffect(() => {
    if (loaded && filter.startsWith('c:') && !collections.some((one) => `c:${one.id}` === filter)) setFilter('all')
  }, [loaded, collections]) // eslint-disable-line react-hooks/exhaustive-deps
  // So is a genre no book has any more (its last book given another): asked when the books change.
  useEffect(() => {
    if (loaded && filter.startsWith(GENRE) && !books.some((one) => one.entry.genre === filter.slice(GENRE.length))) setFilter('all')
  }, [loaded, books]) // eslint-disable-line react-hooks/exhaustive-deps
  // The book whose panel is open is a step: Back closes it.
  useOpened(pickedSrc ?? undefined, focus, (id) => setPicked(id), () => setPicked(null))
  const picked = useMemo(() => books.find((one) => one.book.src === pickedSrc) ?? null, [books, pickedSrc])
  const onPick = (one: Shelved | null): void => setPicked(one ? one.book.src : null)
  const menu = useMemo(() => bookMenuFrom({ books, collections }), [books, collections])
  // Esc puts the panel away, when nothing else is using it.
  const here = useHere()
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || !pickedSrc || !here() || typing() || menuOpen() || event.defaultPrevented) return
      event.preventDefault()
      chime('fold')
      setPicked(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [pickedSrc, here])
  // The page's one body: the orb, the example shelf, or the covers. Changing from one to another (the last book binned,
  // the first one added) crossfades in place: the one leaving is lifted out of the flow where it stood (popLayout) and
  // fades as the next fades in under it, so no frame is blank and nothing below jumps (the owner, 19 Dec: "the page is
  // also glitchy when you delete the last book and it goes back to place holders").
  const state = !loaded ? 'waiting' : !books.length ? 'empty' : 'books'
  const body = state === 'waiting' ? (
    <div className="flex justify-center pt-24"><Orb label="Opening your shelf" /></div>
  ) : state === 'empty' ? (
    <EmptyLibrary />
  ) : (
    <AllTab books={books} collections={collections} offers={offers} filter={filter} onFilter={setFilter} query={query} picked={pickedSrc} onPick={onPick} />
  )
  // Whether the panel stands over covers: only on a narrow page, where the column keeps no room for it (reading.css), it
  // lies over them (with a shadow to say so) instead of squeezing them. Read from the column's own right padding as the
  // page's width changes.
  const frame = useRef<HTMLDivElement>(null)
  const column = useRef<HTMLDivElement>(null)
  const [over, setOver] = useState(false)
  useLayoutEffect(() => {
    const box = frame.current
    const col = column.current
    if (!box || !col) return
    const read = (): void => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
      setOver(parseFloat(getComputedStyle(col).paddingRight) < PANEL_REM * rem + 1.25 * rem)
    }
    read()
    const watch = new ResizeObserver(read)
    watch.observe(box)
    return () => watch.disconnect()
  }, [])
  // Books carried in from Finder: anywhere on the page they come in as "+ Add" brings them; on a collection in the list,
  // they join it too. Anything else is said back by name, in the same notice (the owner, 18 Dec: "very weird that i cant
  // drop files intothe books page"). The newest one's panel opens, so it is seen arriving.
  const dropped = (files: File[], into: string | null): void => {
    const collection = into ? collections.find((one) => one.id === into) : undefined
    void addDropped(files, setPicked, { only: BOOKS_ONLY, into: collection && { id: collection.id, name: collection.name } })
  }
  return (
    <FinderDrop words="Drop to add to Books" onDrop={dropped}>
    <Page title="Books" dock waiting={!loaded} count={books.length || undefined} unit={['book', 'books']}
      search={books.length > 0 && <ListSearch fold="always" value={query} placeholder="Find by title or author" onChange={setQuery} onDone={() => undefined} />}
      main={<Button size="sm" className="h-7 cursor-pointer px-3" data-reading-add onClick={() => (chime('open'), void addFromPicker())}><Plus className="size-3.5" />Add</Button>}>
      <BookMenuContext.Provider value={menu}>
      <div ref={frame} className="reading-frame">
      {/* The panel floats at the room's right edge, over the page's free room beside its column: opening, swapping or
          closing it never moves the heading, the count or a cover (the owner, 19 Dec: "why have you not copied the way
          the pdf page worked ... it was not taking actual space used by the books"). It slid a slot open beside the
          covers, which narrowed their column, recounted their grid every frame and cut the panel mid-slide. */}
      <div className="reading-room" data-reading-page data-panel-over={picked && over ? '' : undefined}>
        <div data-page-scroll="" className="reading-side">
          <div ref={column} className="reading-column">
            <AnimatePresence initial={false} mode="popLayout">
              <Shown key={state}>{body}</Shown>
            </AnimatePresence>
          </div>
        </div>
        <AnimatePresence initial={false}>
          {picked ? (
            <motion.div key="panel" className="reading-panel-slot" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 24 }} transition={{ duration: still() ? 0 : 0.2, ease: EASE }}>
              <BookPanel one={picked} collections={collections} onClose={() => setPicked(null)} onAuthor={(name) => openSource('attribution', name)} />
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
      </div>
      </BookMenuContext.Provider>
    </Page>
    </FinderDrop>
  )
}
