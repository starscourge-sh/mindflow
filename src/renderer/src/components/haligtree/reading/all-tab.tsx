import { useEffect, useMemo, useRef, useState } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { chime } from '@/lib/sound'
import { useHere } from '@/lib/split'
import { menuOpen } from '@/lib/menu-keys'
import { Empty, Tip, VirtualList, askSure, typing } from '../ui'
import { NameInPlace } from '../name-in-place'
import { Chips, type Choice } from '../display'
import { plural } from '../../../../../main/dates'
import { quoted } from '../../../../../main/clip'
import { BookCard } from './book-card'
import { createCollection, deleteCollection, type Collection, type Shelved } from './use-reading'

/** The five ways to look at the whole shelf, as Apple Books' sidebar lists them; the person's collections follow. */
export const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'want', label: 'Want to Read' },
  { id: 'finished', label: 'Finished' },
  { id: 'books', label: 'Books' },
  { id: 'pdfs', label: 'PDFs' }
] as const

export const matches = (one: Shelved, filter: string): boolean =>
  filter === 'all' ? true : filter === 'want' ? one.status === 'want' : filter === 'finished' ? one.status === 'finished' : filter === 'books' ? one.format === 'EPUB' : filter === 'pdfs' ? one.format === 'PDF' : one.collections.includes(filter.slice(2))

/**
 * The ways to look, as one row of chips over the covers, the Shelf tab's own row: All, Want to Read, Finished, Books, PDFs
 * (each left out while it holds nothing), then the person's collections, then a "+" that names a new one where it will
 * stand. Never a second sidebar beside the app's own: the covers keep the page's whole column.
 */
function Filters({ books, collections, filter, onFilter }: { books: Shelved[]; collections: Collection[]; filter: string; onFilter: (id: string) => void }): React.JSX.Element {
  const count = (id: string): number => books.filter((one) => matches(one, id)).length
  // A new collection is named where it will live, as a new folder is in the sidebar: a field in the row, after the
  // others. ↵ or a click away makes it (if it has a name), Esc leaves the row as it was.
  const [naming, setNaming] = useState(false)
  const named = async (words: string | null): Promise<void> => {
    setNaming(false)
    const name = words?.trim()
    const id = name ? await createCollection(name) : null
    if (id) (chime('tap'), onFilter(`c:${id}`))
  }
  const options: Choice[] = [
    ...FILTERS.map((one) => ({ id: one.id, label: one.label, count: one.id === 'all' ? books.length : count(one.id) })).filter((one) => one.id === 'all' || one.id === filter || one.count > 0),
    ...collections.map((each) => ({ id: `c:${each.id}`, label: each.name, count: each.count, tip: 'Your collection: right-click to delete it' }))
  ]
  const remove = (each: Collection): void =>
    void askSure(`Delete ${quoted(each.name, 41)}?`, `Its ${plural(each.count, 'book')} stay on your shelf; only the collection goes.`, 'Delete', { danger: true }).then((yes) => {
      if (!yes) return
      deleteCollection(each.id)
      if (filter === `c:${each.id}`) onFilter('all')
    })
  const add = naming ? (
    <span data-reading-naming className="flex items-center">
      <NameInPlace label="Collection name" placeholder="Name the collection" onDone={(words) => void named(words)}
        className="h-7 w-48 min-w-0 rounded-full bg-accent/60 px-3 text-xs text-foreground outline-none" />
    </span>
  ) : (
    <Tip label="New collection">
      <button type="button" aria-label="New collection" data-reading-new-collection onClick={() => (chime('open'), setNaming(true))}
        className="flex h-7 cursor-pointer items-center gap-1 rounded-full px-2 text-xs text-muted-foreground transition-colors duration-80 hover:text-foreground">
        <Plus className="size-3.5" />{collections.length ? null : 'New collection'}
      </button>
    </Tip>
  )
  return (
    <nav data-reading-filters aria-label="Your books" className="reading-filter">
      <Chips sideways options={options} on={(id) => id === filter} pick={onFilter} after={add}
        menuOf={(id) => {
          const each = id.startsWith('c:') ? collections.find((one) => `c:${one.id}` === id) : undefined
          return each ? [{ label: 'Delete collection', danger: true, run: () => remove(each) }] : null
        }} />
    </nav>
  )
}

/** The covers in lines of as many as fit across, so a long shelf draws only the lines in view. */
const lines = (list: Shelved[], across: number): Shelved[][] => {
  const out: Shelved[][] = []
  for (let at = 0; at < list.length; at += across) out.push(list.slice(at, at + across))
  return out
}

/**
 * All: every book as a grid of covers, each with its progress along the foot and NEW until it is opened, under one row
 * of chips that chooses what shows. Arrows move through the covers, Enter reads, Esc puts the panel away.
 */
export function AllTab({ books, collections, filter, onFilter, query, picked, onPick }: { books: Shelved[]; collections: Collection[]; filter: string; onFilter: (id: string) => void; query: string; picked: string | null; onPick: (one: Shelved | null) => void }): React.JSX.Element {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const shown = useMemo(() => books.filter((one) => matches(one, filter) && words.every((word) => `${one.title} ${one.book.author} ${one.book.name}`.toLowerCase().includes(word))), [books, filter, words.join(' ')]) // eslint-disable-line react-hooks/exhaustive-deps
  const collection = collections.find((one) => `c:${one.id}` === filter)
  // How many covers stand across, counted from an empty grid of the same tracks.
  const probe = useRef<HTMLDivElement>(null)
  const [across, setAcross] = useState(5)
  useEffect(() => {
    const box = probe.current
    if (!box) return
    const count = (): void => setAcross(Math.max(1, getComputedStyle(box).gridTemplateColumns.split(' ').length))
    count()
    const watch = new ResizeObserver(count)
    watch.observe(box)
    return () => watch.disconnect()
  }, [])
  const rows = useMemo(() => lines(shown, across), [shown, across])
  const at = shown.findIndex((one) => one.book.src === picked)
  // Arrows step through the covers the way the old shelf did; Enter is each card's own (it opens the book).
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
    : filter === 'finished' ? <>Nothing finished yet. Press “Finished” in a book’s panel when you reach the end.</>
    : <>Nothing here yet.</>
  return (
    <div data-reading-all className="reading-all">
      <Filters books={books} collections={collections} filter={filter} onFilter={onFilter} />
      <div className="min-w-0">
        {/* An empty grid of the same tracks, never seen: how many covers fit across is read from it. */}
        <div ref={probe} aria-hidden className="reading-grid pointer-events-none !h-0 !gap-0 !p-0 overflow-hidden" />
        {shown.length ? (
          <div data-reading-grid>
            <VirtualList items={rows} keyOf={(line) => line[0].book.src} holds={(line, id) => line.some((one) => one.book.src === id)} estimate={300} rowClass="pb-8" cursor={at < 0 ? undefined : Math.floor(at / across)}>
              {(line) => (
                <div className="reading-grid !pt-0" style={{ gridTemplateColumns: `repeat(${across}, minmax(0, 1fr))` }}>
                  {line.map((one) => <BookCard key={one.book.src} one={one} picked={picked === one.book.src} onPick={onPick} />)}
                </div>
              )}
            </VirtualList>
          </div>
        ) : collection && !query.trim() ? (
          // A collection with nothing in it yet is a place to fill, not a search that missed: the page's rest, and the way to fill it.
          <div className="-ml-5" data-reading-empty-collection>
            <Empty title={`${collection.name} is empty`}
              action={<Button size="sm" className="cursor-pointer" onClick={() => (chime('tap'), onFilter('all'))}>Choose from all books</Button>}>
              Right-click any cover and choose “Add to collection”, or add it from the book’s details.
            </Empty>
          </div>
        ) : <div className="-ml-5"><Empty found title="Nothing to show">{nothing}</Empty></div>}
      </div>
    </div>
  )
}
