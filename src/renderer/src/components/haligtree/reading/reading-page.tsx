import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { chime } from '@/lib/sound'
import { EASE, still } from '@/lib/motion'
import { useHere } from '@/lib/split'
import { useOpened, useStepped } from '@/lib/nav'
import { menuOpen } from '@/lib/menu-keys'
import { addFromPicker } from '@/lib/media-files'
import { takeShownBook } from '@/lib/reading-shelf'
import { Page, typing } from '../ui'
import { FloatingSwitch, TabChips } from '../tab-chips'
import { ListSearch } from '../note-list'
import { Orb } from '../orb'
import { AllTab } from './all-tab'
import { BookPanel } from './book-panel'
import { EmptyLibrary } from './empty-shelf'
import { HomeTab } from './home-tab'
import { useReading, bookMenuFrom, BookMenuContext, openBook, type Shelved } from './use-reading'
import { ShelfTab, type ShelfEntry } from './shelf-tab'
import './reading.css'

type Tab = 'home' | 'shelf' | 'all'
const TABS: { value: Tab; label: string; tip: string }[] = [
  { value: 'home', label: 'Home', tip: 'What you are reading, and what is next' },
  { value: 'shelf', label: 'Shelf', tip: 'Your books as spines on a shelf' },
  { value: 'all', label: 'All', tip: 'Every book as a cover' }
]
const TAB = 'haligtree:books-tab'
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
 * Books: the Apple Books inspired reader. Its tabs, fixed at the left of the page's line, are Home (the book in hand, what
 * you want to read, what you finished), Shelf (spines) and All (covers and a filter list). A book picked on any of them opens
 * its panel docked at the right; reading opens the app's own reader, never one of this page's. Everything it knows about a
 * book comes through use-reading.ts.
 */
export function ReadingPage({ focus }: { /** A book to open the panel on: the step's own, as Back and Forward keep it. */ focus?: string }): React.JSX.Element {
  const { books, collections, loaded } = useReading()
  const [tab, setTabNow] = useState<Tab>(() => (TABS.some((one) => one.value === kept(TAB, 'home')) ? (kept(TAB, 'home') as Tab) : 'home'))
  const [filter, setFilterNow] = useState(() => kept(FILTER, 'all'))
  const [pickedSrc, setPicked] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const setTab = (next: Tab): void => (setTabNow(next), keep(TAB, next))
  const setFilter = (next: string): void => (setFilterNow(next), keep(FILTER, next))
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
  // The tab is a step (Back returns to the tab you left), and so is the book whose panel is open.
  useStepped(tab, (held: string) => setTab(held as Tab))
  useOpened(pickedSrc ?? undefined, focus, (id) => setPicked(id), () => setPicked(null))
  const picked = useMemo(() => books.find((one) => one.book.src === pickedSrc) ?? null, [books, pickedSrc])
  const onPick = (one: Shelved | null): void => setPicked(one ? one.book.src : null)
  // The Shelf draws plain rows: what it needs of a book, worked out here once.
  const entries = useMemo<ShelfEntry[]>(() => books.map((one) => ({ id: one.book.src, name: one.book.name, title: one.title, author: one.book.author || null, pages: one.book.pages ?? 0, page: one.book.page ?? 0, readAt: one.book.readAt ? Date.parse(one.book.readAt) : null, addedAt: Date.parse(one.book.addedAt), status: one.status, genre: one.entry.genre, year: one.entry.year, collections: one.collections, coverUrl: null, pinned: one.entry.pinned, spine: one.entry.spine })), [books])
  const menu = useMemo(() => bookMenuFrom({ books, collections }), [books, collections])
  const showAll = (id: string): void => (chime('page'), setFilter(id), setTab('all'))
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
  const tabs = (
    <div data-list-tabs className="flex shrink-0" style={{ marginLeft: 'calc(var(--list-edge) - var(--list-ink))' }}>
      <FloatingSwitch><TabChips name="reading" float tabs={TABS} value={tab} onChange={setTab} /></FloatingSwitch>
    </div>
  )
  const body = !loaded ? (
    <div className="flex justify-center pt-24"><Orb label="Opening your shelf" /></div>
  ) : !books.length ? (
    <EmptyLibrary />
  ) : tab === 'home' ? (
    <HomeTab books={books} picked={pickedSrc} onPick={onPick} onAll={showAll} />
  ) : tab === 'all' ? (
    <AllTab books={books} collections={collections} filter={filter} onFilter={setFilter} query={query} picked={pickedSrc} onPick={onPick} />
  ) : (
    <ShelfTab entries={entries} menuFor={(entry) => { const found = books.find((each) => each.book.src === entry.id); return found ? menu(found.book, { details: () => setPicked(entry.id) }) : [] }} onDetails={(one) => setPicked(one.id)} onOpen={(one) => { const found = books.find((each) => each.book.src === one.id); if (found) openBook(found) }} onAdd={() => (chime('open'), void addFromPicker())} />
  )
  return (
    <Page title="Books" dock waiting={!loaded} lead={tabs} count={books.length || undefined} unit={['book', 'books']}
      search={books.length > 0 && <ListSearch fold="always" value={query} placeholder="Find by title or author" onChange={(next) => (setQuery(next), next && tab !== 'all' && setTab('all'))} onDone={() => undefined} />}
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
              <BookPanel one={picked} collections={collections} onClose={() => setPicked(null)} />
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
      </div>
      </BookMenuContext.Provider>
    </Page>
  )
}
