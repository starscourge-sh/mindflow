import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { chime } from '@/lib/sound'
import { EASE, still } from '@/lib/motion'
import { useHere } from '@/lib/split'
import { useOpened } from '@/lib/nav'
import { menuOpen } from '@/lib/menu-keys'
import { addFromPicker } from '@/lib/media-files'
import { takeShownBook } from '@/lib/reading-shelf'
import { Page, typing } from '../ui'
import { ListSearch } from '../note-list'
import { Orb } from '../orb'
import { AllTab, FILTERS, GENRE } from './all-tab'
import { AUTHOR } from './author-view'
import { BookPanel } from './book-panel'
import { EmptyLibrary } from './empty-shelf'
import { useReading, bookMenuFrom, BookMenuContext, type Shelved } from './use-reading'
import './reading.css'

const FILTER = 'haligtree:books-filter'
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
 * panel docked at the right; reading opens the app's own reader. Everything it knows about a book comes through
 * use-reading.ts. Its Home and Shelf tabs were taken out (the owner, 14 Dec: "garbage, remove").
 */
export function ReadingPage({ focus }: { /** A book to open the panel on: the step's own, as Back and Forward keep it. */ focus?: string }): React.JSX.Element {
  const { books, collections, offers, loaded } = useReading()
  const [filter, setFilterNow] = useState(() => ((was) => (was.startsWith(AUTHOR) ? 'all' : was))(kept(FILTER, 'all')))
  const [pickedSrc, setPicked] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  // An author's page is a place you pass through: it is never the filter the page opens on next time.
  const setFilter = (next: string): void => {
    setFilterNow(next)
    if (!next.startsWith(AUTHOR)) keep(FILTER, next)
  }
  // Where an author's page was opened from, for its "Back" and Esc.
  const [from, setFrom] = useState('all')
  const toAuthor = (name: string): void => {
    if (!filter.startsWith(AUTHOR)) setFrom(filter)
    setQuery('')
    setFilter(`${AUTHOR}${name}`)
  }
  const backFrom = (): void => setFilter(from)
  const fromLabel = FILTERS.find((one) => one.id === from)?.label ?? collections.find((one) => `c:${one.id}` === from)?.name ?? (from.startsWith(GENRE) ? from.slice(GENRE.length) : null) ?? 'All'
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
      // One layer at a time: the panel first, then an author's page back to where it was opened from.
      if (event.key !== 'Escape' || (!pickedSrc && !filter.startsWith(AUTHOR)) || !here() || typing() || menuOpen() || event.defaultPrevented) return
      event.preventDefault()
      chime('fold')
      if (pickedSrc) setPicked(null)
      else backFrom()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [pickedSrc, here, filter, from]) // eslint-disable-line react-hooks/exhaustive-deps
  const body = !loaded ? (
    <div className="flex justify-center pt-24"><Orb label="Opening your shelf" /></div>
  ) : !books.length ? (
    <EmptyLibrary />
  ) : (
    <AllTab books={books} collections={collections} offers={offers} filter={filter} onFilter={setFilter} query={query} picked={pickedSrc} onPick={onPick} back={{ label: fromLabel, go: backFrom }} />
  )
  return (
    <Page title="Books" dock waiting={!loaded} count={books.length || undefined} unit={['book', 'books']}
      search={books.length > 0 && <ListSearch fold="always" value={query} placeholder="Find by title or author" onChange={setQuery} onDone={() => undefined} />}
      main={<Button variant="outline" size="sm" className="h-7 cursor-pointer px-3" data-reading-add onClick={() => (chime('open'), void addFromPicker())}><Plus className="size-3.5" />Add</Button>}>
      <BookMenuContext.Provider value={menu}>
      <div className="reading-frame">
      <div className="reading-room" data-reading-page>
        <div data-page-scroll="" className="reading-side">
          <div className="reading-column">{body}</div>
        </div>
        <AnimatePresence initial={false}>
          {picked ? (
            <motion.div key="panel" className="reading-panel-slot" initial={{ width: 0 }} animate={{ width: '20rem' }} exit={{ width: 0 }} transition={{ duration: still() ? 0 : 0.22, ease: EASE }}>
              <BookPanel one={picked} collections={collections} onClose={() => setPicked(null)} onAuthor={toAuthor} />
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
      </div>
      </BookMenuContext.Provider>
    </Page>
  )
}
