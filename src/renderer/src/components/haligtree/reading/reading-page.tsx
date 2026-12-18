import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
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
 * panel docked at the right; reading opens the app's own reader. Everything it knows about a book comes through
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
  // The covers' room glides only while the book's panel opens or closes: when the page itself changes width (a split, a
  // pane closed, the window resized) its room is laid out at once. The glide ran on every width change, so on a split
  // the covers' grid widened over 220 ms and the covers were laid out two across, then three, growing back (the owner,
  // 16 Dec: "books still get blown out of proportion briefly, when splitting"). Set in the same render as the panel comes
  // or goes (React's way of keeping a value from the last render), cleared when its slide is done.
  const [hadPanel, setHadPanel] = useState(false)
  const [gliding, setGliding] = useState(false)
  if (hadPanel !== !!picked) {
    setHadPanel(!!picked)
    setGliding(true)
  }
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
  const body = !loaded ? (
    <div className="flex justify-center pt-24"><Orb label="Opening your shelf" /></div>
  ) : !books.length ? (
    <EmptyLibrary />
  ) : (
    <AllTab books={books} collections={collections} offers={offers} filter={filter} onFilter={setFilter} query={query} picked={pickedSrc} onPick={onPick} />
  )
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
      main={<Button variant="outline" size="sm" className="h-7 cursor-pointer px-3" data-reading-add onClick={() => (chime('open'), void addFromPicker())}><Plus className="size-3.5" />Add</Button>}>
      <BookMenuContext.Provider value={menu}>
      <div className="reading-frame">
      <div className="reading-room" data-reading-page data-gliding={gliding ? '' : undefined}>
        <div data-page-scroll="" className="reading-side">
          <div className="reading-column">{body}</div>
        </div>
        <AnimatePresence initial={false} onExitComplete={() => setGliding(false)}>
          {picked ? (
            <motion.div key="panel" onAnimationComplete={() => setGliding(false)} className="reading-panel-slot" initial={{ width: 0 }} animate={{ width: '20rem' }} exit={{ width: 0 }} transition={{ duration: still() ? 0 : 0.22, ease: EASE }}>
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
