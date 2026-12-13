import { createContext, useContext, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Button } from '@/components/ui/button'
import { chime } from '@/lib/sound'
import { num } from '../../../../../main/dates'
import { Chips, type Choice } from '../display'
import { Empty, Tip } from '../ui'
import { Orb } from '../orb'
import { RowMenu, type RowItem } from '../row-menu'
import { inkOf, shortTitle, surname, useSpineTone } from './spine'

/**
 * The Shelf tab of the Books page: every book as a flat spine standing on a hairline, as a real bookcase seen straight on
 * (Josef Chladek's virtual bookshelf, the owner's reader references r5 and "Favorite books"). Each spine is as tall and as
 * thick as its book, in its own cover's colour, quieted, with its name set up the spine. No wood, no 3D, no carousel:
 * the books carry the page. The books you are reading and the ones you pinned stand first.
 *
 * Pointed at or reached by the keys, a spine rises a little and the line under the shelf names it. A press opens its
 * details beside the shelf, a double press or ↵ opens it where you left off, and its right-click is the one book menu.
 *
 * The page's data is the Books page's (use-reading.ts), handed in as `entries`: this file draws and reads nothing of its own.
 */

/** What the Shelf needs of a book (the shape use-reading.ts gives for each one). */
export type ShelfEntry = {
  id: string
  title: string
  author: string | null
  pages: number
  /** The page you are on, 0 when not begun. */
  page: number
  readAt: number | null
  addedAt: number
  status: 'want' | 'reading' | 'finished' | null
  genre: string | null
  year: number | null
  collections: string[]
  coverUrl: string | null
  /** The file's name. */
  name?: string
  /** Kept at the front of the shelf by the person. */
  pinned?: boolean
  /** The colour kept for its spine ("#rrggbb"), read from its cover in the background, so it stands in colour at once. */
  spine?: string | null
}

/** A book's one menu (use-reading.ts `bookMenuFrom`), the same on its spine as on its cover. */
const MenuFor = createContext<(entry: ShelfEntry) => RowItem[]>(() => [])

const lastName = (entry: ShelfEntry): string => surname(entry.author ?? '').toLowerCase()
/** A shelf in a library: by the author's surname, then the title. */
const bySurname = (a: ShelfEntry, b: ShelfEntry): number => lastName(a).localeCompare(lastName(b)) || a.title.localeCompare(b.title)
const hashOf = (text: string): number => {
  let h = 0
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return h
}
/** A spine's height, as a share of the shelf's: books differ a little, never by a cartoon's amount. */
const heightOf = (entry: ShelfEntry): number => 0.84 + (hashOf(entry.title) % 17) / 100
/** A spine's thickness in rem, from its pages. */
const thickOf = (pages: number): number => (pages <= 0 ? 1.9 : pages < 200 ? 1.65 : pages < 450 ? 2.05 : 2.5)

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'reading', label: 'Reading' },
  { id: 'want', label: 'Want to Read' },
  { id: 'finished', label: 'Finished' }
] as const

function Spine({ entry, onPick, onOpen, onName }: { entry: ShelfEntry; onPick: (entry: ShelfEntry) => void; onOpen: (entry: ShelfEntry) => void; onName: (entry: ShelfEntry | null) => void }): React.JSX.Element {
  const menuFor = useContext(MenuFor)
  // The colour kept for its cover, else its title's own cloth. No cover is read here: a shelf of a thousand books stays light.
  const tone = useSpineTone(entry.title, null, entry.spine)
  const ink = inkOf(tone.pale)
  const who = surname(entry.author ?? '')
  return (
    <span className="reading-spine-slot">
    <RowMenu items={() => menuFor(entry)}>
      <button type="button" data-shelf-spine={entry.id} data-state={entry.status ?? 'shelf'} aria-label={[entry.title, entry.author].filter(Boolean).join(', ')}
        className="reading-spine" style={{ '--spine': tone.body, '--spine-ink': ink.ink, '--spine-faint': ink.faint, '--spine-high': heightOf(entry), width: `${thickOf(entry.pages)}rem` } as React.CSSProperties}
        onClick={() => (chime('tap'), onPick(entry))} onDoubleClick={() => onOpen(entry)}
        onPointerEnter={() => onName(entry)} onPointerLeave={() => onName(null)} onFocus={() => onName(entry)} onBlur={() => onName(null)}>
        <span className="reading-spine-title">{shortTitle(entry.title)}</span>
        {who ? <span className="reading-spine-author">{who}</span> : null}
        {entry.status === 'reading' ? <span aria-hidden className="reading-spine-mark" /> : null}
      </button>
    </RowMenu>
    </span>
  )
}

export function ShelfTab({ entries, loading = false, menuFor = () => [], onDetails, onOpen, onAdd }: {
  entries: ShelfEntry[]
  /** A book's right-click menu: one list, whichever way the book is drawn. */
  menuFor?: (entry: ShelfEntry) => RowItem[]
  loading?: boolean
  /** "Book details": the page's panel for this book. */
  onDetails?: (entry: ShelfEntry) => void
  /** "Open book": its reader. */
  onOpen?: (entry: ShelfEntry) => void
  /** The one thing to do on an empty shelf. */
  onAdd?: () => void
}): React.JSX.Element {
  const [filter, setFilter] = useState('all')
  const [named, setNamed] = useState<ShelfEntry | null>(null)
  const room = useRef<HTMLDivElement>(null)
  const options = useMemo((): Choice[] => FILTERS.map((one) => ({ id: one.id, label: one.label, count: one.id === 'all' ? entries.length : entries.filter((each) => each.status === one.id).length })).filter((one) => one.id === 'all' || (one.count ?? 0) > 0), [entries])
  const live = options.some((one) => one.id === filter) ? filter : 'all'
  // What you are reading first (the last one read leading), then what you pinned, then the rest by the author's surname.
  const shown = useMemo(() => {
    const kept = entries.filter((one) => live === 'all' || one.status === live)
    const reading = kept.filter((one) => one.status === 'reading').sort((a, b) => (b.readAt ?? 0) - (a.readAt ?? 0))
    const pinned = kept.filter((one) => one.pinned && one.status !== 'reading').sort(bySurname)
    const rest = kept.filter((one) => !reading.includes(one) && !pinned.includes(one)).sort(bySurname)
    return [...reading, ...pinned, ...rest]
  }, [entries, live])
  // ← and → walk the spines, Home and End go to the ends; ↵ is each spine's own (it opens the book).
  const step = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.metaKey || event.ctrlKey || event.altKey) return
    const list = [...(room.current?.querySelectorAll<HTMLButtonElement>('[data-shelf-spine]') ?? [])]
    const at = list.indexOf(document.activeElement as HTMLButtonElement)
    const to = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? at + 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? at - 1 : event.key === 'Home' ? 0 : event.key === 'End' ? list.length - 1 : null
    if (to === null || !list.length) return
    event.preventDefault()
    list[Math.max(0, Math.min(list.length - 1, to))]?.focus()
  }
  const enter = (event: KeyboardEvent<HTMLDivElement>): void => {
    const id = (event.target as HTMLElement).closest('[data-shelf-spine]')?.getAttribute('data-shelf-spine')
    const entry = id ? shown.find((one) => one.id === id) : undefined
    if (event.key === 'Enter' && entry) (event.preventDefault(), onOpen?.(entry))
    else step(event)
  }

  if (loading) return <div className="grid place-items-center pt-24"><Orb label="Opening your shelf" /></div>
  if (!entries.length)
    return (
      <div className="-ml-5" data-shelf-tab>
        <Empty title="Your shelf is empty" action={onAdd && <Button type="button" size="sm" className="cursor-pointer" onClick={onAdd}>Add a book</Button>}>Books you add stand here, spine out, in their own colours.</Empty>
      </div>
    )
  const done = named && named.pages > 0 && named.page > 0 ? `${num(named.page)} of ${num(named.pages)} pages` : named?.pages ? `${num(named.pages)} pages` : null
  return (
    <MenuFor.Provider value={menuFor}>
      <div data-shelf-tab className="reading-shelf">
        {options.length > 1 ? <Chips options={options} on={(id) => id === live} pick={(id) => (chime('tap'), setFilter(id))} sideways /> : null}
        <div ref={room} role="group" aria-label="Your books, spine out" className="reading-shelf-run" onKeyDown={enter}>
          {shown.map((entry) => <Spine key={entry.id} entry={entry} onPick={(one) => onDetails?.(one)} onOpen={(one) => onOpen?.(one)} onName={setNamed} />)}
        </div>
        {/* Under the shelf: the book pointed at, named; else how many stand there. One fixed height, so nothing moves. */}
        <div data-shelf-caption aria-live="polite" className="reading-shelf-caption">
          {named ? (
            <>
              <span className="reading-shelf-name">{named.title}</span>
              <span className="text-meta text-muted-foreground">{[named.author, named.year, done].filter(Boolean).join(' · ')}</span>
            </>
          ) : (
            <Tip label="Point at a spine to see its name; press it for its details">
              <span className="text-meta text-muted-foreground tabular-nums">{num(shown.length)} {shown.length === 1 ? 'book' : 'books'}</span>
            </Tip>
          )}
        </div>
      </div>
    </MenuFor.Provider>
  )
}
