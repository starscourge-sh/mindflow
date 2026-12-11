import { Suspense, lazy, useEffect, useMemo, useState, type ComponentType } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { chime } from '@/lib/sound'
import { EASE, still } from '@/lib/motion'
import { useHere } from '@/lib/split'
import { menuOpen } from '@/lib/menu-keys'
import { addFromPicker } from '@/lib/media-files'
import { Page, typing } from '../ui'
import { FloatingSwitch, TabChips } from '../tab-chips'
import { ListSearch } from '../note-list'
import { Orb } from '../orb'
import { AllTab } from './all-tab'
import { BookPanel } from './book-panel'
import { EmptyLibrary, ShelfDrawing } from './empty-shelf'
import { HomeTab } from './home-tab'
import { useReading, type Collection, type Shelved } from './use-reading'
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
 * The Shelf tab is the spines (shelf-tab.tsx, its own piece of work): drawn here the moment its file is in the app, and until
 * then a drawn shelf says it is coming. Found by name, so this page needs no change when it arrives.
 */
export type ShelfProps = { books: Shelved[]; collections: Collection[]; picked: string | null; onPick: (one: Shelved | null) => void; onAll: (filter: string) => void }
const found = import.meta.glob<{ ShelfTab?: ComponentType<ShelfProps>; default?: ComponentType<ShelfProps> }>('./shelf-tab.tsx')
const ShelfTab = Object.values(found)[0]
  ? lazy(() => Object.values(found)[0]().then((one) => ({ default: (one.ShelfTab ?? one.default) as ComponentType<ShelfProps> })))
  : null

/** Where the Shelf will stand: a drawn shelf, never a blank tab. */
function ShelfSoon(): React.JSX.Element {
  return (
    <div data-reading-shelf-soon className="flex flex-col items-start gap-4 pt-10">
      <ShelfDrawing />
      <h2 className="text-title font-medium">The shelf is being built</h2>
      <p className="max-w-sm leading-relaxed text-muted-foreground">Your books will stand here as spines, with the one in hand leaning. Home and All work now.</p>
    </div>
  )
}

/**
 * Books: the Apple Books inspired reader. Its tabs, fixed at the left of the page's line, are Home (the book in hand, what
 * you want to read, what you finished), Shelf (spines) and All (covers and a filter list). A book picked on any of them opens
 * its panel docked at the right; reading opens the app's own reader, never one of this page's. Everything it knows about a
 * book comes through use-reading.ts.
 */
export function ReadingPage(): React.JSX.Element {
  const { books, collections, loaded } = useReading()
  const [tab, setTabNow] = useState<Tab>(() => (TABS.some((one) => one.value === kept(TAB, 'home')) ? (kept(TAB, 'home') as Tab) : 'home'))
  const [filter, setFilterNow] = useState(() => kept(FILTER, 'all'))
  const [pickedSrc, setPicked] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const setTab = (next: Tab): void => (setTabNow(next), keep(TAB, next))
  const setFilter = (next: string): void => (setFilterNow(next), keep(FILTER, next))
  // A collection that is gone is not a filter any more.
  useEffect(() => {
    if (loaded && filter.startsWith('c:') && !collections.some((one) => `c:${one.id}` === filter)) setFilter('all')
  }, [loaded, filter, collections]) // eslint-disable-line react-hooks/exhaustive-deps
  const picked = useMemo(() => books.find((one) => one.book.src === pickedSrc) ?? null, [books, pickedSrc])
  const onPick = (one: Shelved | null): void => setPicked(one ? one.book.src : null)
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
  ) : ShelfTab ? (
    <Suspense fallback={<div className="flex justify-center pt-24"><Orb label="Opening your shelf" /></div>}>
      <ShelfTab books={books} collections={collections} picked={pickedSrc} onPick={onPick} onAll={showAll} />
    </Suspense>
  ) : (
    <ShelfSoon />
  )
  return (
    <Page title="Books" dock waiting={!loaded} lead={tabs} count={books.length || undefined} unit={['book', 'books']}
      search={books.length > 0 && <ListSearch fold="always" value={query} placeholder="Find by title or author" onChange={(next) => (setQuery(next), next && tab !== 'all' && setTab('all'))} onDone={() => undefined} />}
      main={<Button variant="outline" size="sm" className="h-7 cursor-pointer px-3" data-reading-add onClick={() => (chime('open'), void addFromPicker())}><Plus className="size-3.5" />Add</Button>}>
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
    </Page>
  )
}
