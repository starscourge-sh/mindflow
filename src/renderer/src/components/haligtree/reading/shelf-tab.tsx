import { createContext, memo, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type KeyboardEvent, type ReactNode } from 'react'
import { animate, motion, useMotionValue, useTransform, type MotionValue } from 'motion/react'
import { ArrowLeft, ArrowRight, ChevronDown, ChevronLeft, GalleryHorizontal, LayoutGrid, Library } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { chime } from '@/lib/sound'
import { usePdfCover } from '@/components/pdf/pdf-cover'
import { EASE, still } from '@/lib/motion'
import { num } from '../../../../../main/dates'
import { Chips, type Choice } from '../display'
import { Empty, Tip, VirtualList } from '../ui'
import { Orb } from '../orb'
import { RowMenu, type RowItem } from '../row-menu'
import { inked } from '../book-box'
import { COVER_RATIO, ReadingCover, SPINE_HIGH, shortTitle, spineLabel, surname } from './spine'
import { Bookend, ShelfBook, outRoom, restRoom } from './shelf-book'

/**
 * The Shelf tab of the Books page: a row of spines on a shelf, chips above to filter it (All, Reading, Want to Read,
 * Finished, then genres and decades), the books you pinned and the one in your hand standing first, a switch to a grid
 * of covers, and Browse, where the spines slide past and the one you chose turns to face you.
 *
 * References: r5 (the spine shelf: point at one and it shows), r6 (Stripe Press: the chosen one turns to face you, its
 * title large above, "Book details" and "Open book" over it), r7 (chips above, round arrows at each end, the neighbours
 * faded), r8 (pinned books on a wooden shelf, one leaning, the switch between shelf and grid). The look is the app's
 * own: no frame round anything, a lift where there is focus, one thing moving at a time.
 *
 * The page's data is the Books page's (use-reading.ts, `useReading().entries`), handed in as `entries`: this file draws
 * and reads nothing of its own.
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
  /** The file's name, which the cover reader needs with its address. */
  name?: string
  /** Kept on the top shelf by the person. */
  pinned?: boolean
  /** The colour kept for its spine ("#rrggbb"), so it stands in colour in its first frame. */
  spine?: string | null
}

/** A book's one menu (use-reading.ts `useBookMenu`), the same on its spine, its cover and in Browse. */
const MenuFor = createContext<(entry: ShelfEntry) => RowItem[]>(() => [])
function Menu({ entry, children }: { entry: ShelfEntry; children: React.ReactElement }): React.JSX.Element {
  const menuFor = useContext(MenuFor)
  return <RowMenu items={() => menuFor(entry)}>{children}</RowMenu>
}

const GAP = 3
/** Genres and decades shown in the row before the rest fold under "More". */
const MOST_KINDS = 3
/** Room over the books for the ribbons at their heads. */
const HEAD = 26
export const PLANK = 11

const decadeOf = (year: number): string => `${Math.floor(year / 10) * 10}s`
const lastName = (entry: ShelfEntry): string => surname(entry.author ?? '').toLowerCase()
/** A shelf in a library: by the author's surname, then the title. */
const bySurname = (a: ShelfEntry, b: ShelfEntry): number => lastName(a).localeCompare(lastName(b)) || a.title.localeCompare(b.title)

/** Each filter chip's id says what it keeps. */
const keeps = (id: string, entry: ShelfEntry): boolean => {
  if (id === 'all') return true
  const [kind, value] = [id.slice(0, id.indexOf(':')), id.slice(id.indexOf(':') + 1)]
  return kind === 'status' ? entry.status === value : kind === 'genre' ? entry.genre === value : kind === 'decade' ? !!entry.year && decadeOf(entry.year) === value : true
}

/** The book in your hand: the one you are reading and last read. It leans. */
const inHand = (entries: ShelfEntry[]): ShelfEntry | undefined => entries.filter((one) => one.status === 'reading' || (one.page > 0 && one.status !== 'finished')).sort((a, b) => (b.readAt ?? 0) - (a.readAt ?? 0))[0]

/** An element's size, read as it mounts and whenever it changes: its ref is a callback, so a box that is drawn again is watched again. */
function useBox<T extends HTMLElement>(): { ref: (el: T | null) => void; el: T | null; wide: number; high: number } {
  const [el, ref] = useState<T | null>(null)
  const [size, setSize] = useState({ wide: 0, high: 0 })
  useLayoutEffect(() => {
    if (!el) return undefined
    const read = (): void => setSize({ wide: Math.round(el.clientWidth), high: Math.round(el.clientHeight) })
    read()
    const watch = new ResizeObserver(read)
    watch.observe(el)
    return () => watch.disconnect()
  }, [el])
  return { ref, el, ...size }
}

// --- the shelf ---------------------------------------------------------------------------------------------------

/** What one line of the shelf's list holds: a shelf of spines, the top one under its heading. */
/** A book's cover picture as the Books page reads it (once per book, kept), else the one the entry came with. */
function useCoverOf(entry: ShelfEntry): string | null {
  const read = usePdfCover(entry.id, entry.name ?? '')
  return read?.image ?? entry.coverUrl
}
function CoveredCover({ entry, ...rest }: { entry: ShelfEntry } & Omit<ComponentProps<typeof ReadingCover>, 'cover'>): React.JSX.Element {
  return <ReadingCover {...rest} spine={entry.spine} cover={useCoverOf(entry)} />
}

type Row = { key: string; entries: ShelfEntry[]; at: number }

/**
 * Books laid along shelves as wide as the column is, each by its own thickness at the shelf's height, with room kept at
 * each shelf's end for the one pulled out and for its bookend, so pulling one out never pushes a book off the board.
 */
function rowsOf(entries: ShelfEntry[], wide: number, high: number, key: string, start: number): Row[] {
  const rows: Row[] = []
  let line: ShelfEntry[] = []
  let used = 0
  const fits = wide - Math.round(high * 0.68) - Math.round(high * 0.05) - 30
  for (const entry of entries) {
    const room = restRoom(entry.pages, high) + GAP
    if (line.length && used + room > fits) {
      rows.push({ key: `${key}${rows.length}`, entries: line, at: start })
      start += line.length
      line = []
      used = 0
    }
    line.push(entry)
    used += room
  }
  if (line.length) rows.push({ key: `${key}${rows.length}`, entries: line, at: start })
  return rows
}

/** The plank: a shelf's board, drawn (a hue of the theme's own, lit along its front edge), never a picture. */
export function Plank(): React.JSX.Element {
  const wood = inked('orange', 0.6, 0.05)
  return (
    <div aria-hidden className="absolute inset-x-0 bottom-0 rounded-[1px]"
      style={{ height: PLANK, background: `linear-gradient(to bottom, oklch(from ${wood} calc(l + 0.1) c h) 0 2px, ${wood} 2px 7px, oklch(from ${wood} calc(l - 0.08) c h) 7px)`, boxShadow: '0 7px 9px -6px oklch(0 0 0 / 0.35)' }} />
  )
}

/** One book on the shelf, a button: a press opens Browse at it, a right-click its menu, pointing pulls it out. */
const Book = memo(function Book({ entry, high, out, onPick, onHover }: { entry: ShelfEntry; high: number; out: boolean; onPick: (entry: ShelfEntry) => void; onHover: (id: string | null) => void }): React.JSX.Element {
  return (
    <Menu entry={entry}>
      <button type="button" data-shelf-spine={entry.id} data-state={out ? 'chosen' : 'resting'} aria-label={spineLabel(entry.title, entry.author, entry.year)} tabIndex={-1}
        onClick={() => onPick(entry)} onPointerEnter={() => onHover(entry.id)} onPointerLeave={() => onHover(null)}
        className="relative flex-none cursor-pointer appearance-none border-0 bg-transparent p-0 text-left outline-none [&_*]:cursor-pointer">
        <ShelfBook title={entry.title} author={entry.author} pages={entry.pages} cover={useCoverOf(entry)} spine={entry.spine} high={high} out={out}
          reading={entry.status !== 'finished' && entry.page > 1} />
      </button>
    </Menu>
  )
})

/** A shelf: its books standing on a board as long as they are, a bookend holding up the last. Never a long empty board. */
function Shelf({ row, high, pulled, onPick, onHover }: { row: Row; high: number; pulled: string | null; onPick: (entry: ShelfEntry) => void; onHover: (id: string | null) => void }): React.JSX.Element {
  return (
    <div data-shelf-row className="relative" style={{ paddingTop: HEAD, paddingBottom: 22 }}>
      <div className="relative inline-flex max-w-full flex-col">
        <div className="flex items-end px-2.5" style={{ gap: GAP, height: high }}>
          {row.entries.map((entry) => <Book key={entry.id} entry={entry} high={high} out={entry.id === pulled} onPick={onPick} onHover={onHover} />)}
          <Bookend high={high} />
        </div>
        <div className="relative" style={{ height: PLANK }}><Plank /></div>
      </div>
    </div>
  )
}

// --- the grid ----------------------------------------------------------------------------------------------------

const TILE = Math.round(SPINE_HIGH * COVER_RATIO)

const Tile = memo(function Tile({ entry, lifted, onPick, onHover }: { entry: ShelfEntry; lifted: boolean; onPick: (entry: ShelfEntry) => void; onHover: (id: string | null) => void }): React.JSX.Element {
  const progress = entry.pages > 0 && entry.page > 0 ? Math.min(1, entry.page / entry.pages) : 0
  return (
    <Menu entry={entry}>
    <button type="button" data-shelf-tile={entry.id} aria-label={spineLabel(entry.title, entry.author, entry.year)} tabIndex={-1}
      onClick={() => onPick(entry)} onPointerEnter={() => onHover(entry.id)} onPointerLeave={() => onHover(null)}
      className="group flex cursor-pointer flex-col items-start gap-1.5 appearance-none border-0 bg-transparent p-0 text-left outline-none" style={{ width: TILE }}>
      <span className="block" style={{ transform: lifted ? 'translateY(-5px)' : 'none', transition: still() ? 'none' : 'transform 0.35s var(--mf-ease)' }}>
        <CoveredCover entry={entry} title={entry.title} author={entry.author} height={SPINE_HIGH} />
      </span>
      <span className="block h-0.5 w-full rounded-full bg-border" style={{ opacity: progress ? 1 : 0 }}>
        <span className="block h-full rounded-full bg-primary" style={{ width: `${progress * 100}%` }} />
      </span>
      <span className="line-clamp-2 min-h-[2.25rem] w-full text-control leading-[1.125rem] font-medium" style={{ fontFamily: "'Fraunces Variable', Georgia, serif" }}>{shortTitle(entry.title)}</span>
      <span className="line-clamp-1 w-full text-meta text-muted-foreground">{entry.author}</span>
    </button>
    </Menu>
  )
})

// --- Browse ------------------------------------------------------------------------------------------------------

const BROWSE_GAP = 8
/** The room the chosen book's name takes over the row, and the gap under it. */
const TITLE = 112
const SERIF = "'Fraunces Variable', Georgia, serif"
/** The row's own ease, slower on its way out of a stop and not at all slow if a key lands mid-glide. */
const GLIDE = { duration: 0.5, ease: EASE } as const
const GLIDE_ON = { duration: 0.45, ease: [0, 0, 0.58, 1] as const }

/** How far book `i` is turned to face you when the row's place is `p`: 1 at its own place, 0 a whole book away. */
const faced = (i: number, p: number): number => Math.max(0, 1 - Math.abs(i - p))
/** The room a book takes on the row as it turns from its spine (t 0) to its cover (t 1), as the shelf's own book takes it (shelf-book.tsx). */
const room = (w: number, c: number, t: number): number => w + (c - w) * t

/** One book of Browse: the shelf's own book in 3D, turned by the row's place, sliding along, its neighbours fading. */
function BrowseBook({ entry, i, pos, high, left, wide, onPick }: { entry: ShelfEntry; i: number; pos: MotionValue<number>; high: number; left: (i: number, p: number) => number; wide: number; onPick: (i: number) => void }): React.JSX.Element {
  const t = useTransform(pos, (p) => faced(i, p))
  const x = useTransform(pos, (p) => left(i, p))
  // A book lifts a little as it turns out, and neighbours fade the further they stand.
  const rise = useTransform(t, (v) => -16 * v)
  const opacity = useTransform(pos, (p) => Math.max(0.16, 1 - 0.34 * Math.abs(i - p)))
  return (
    <Menu entry={entry}>
      <motion.div data-browse-book={entry.id} className="absolute bottom-0 cursor-pointer [&_*]:cursor-pointer" style={{ left: wide / 2, x, y: rise, opacity }} onClick={() => onPick(i)}>
        <ShelfBook title={entry.title} author={entry.author} pages={entry.pages} cover={useCoverOf(entry)} spine={entry.spine} high={high} drive={t} reading={entry.status !== 'finished' && entry.page > 1} />
      </motion.div>
    </Menu>
  )
}

function Browse({ list, start, onIndex, onDetails, onOpen, onExit }: { list: ShelfEntry[]; start: number; onIndex: (i: number) => void; onDetails: (entry: ShelfEntry) => void; onOpen: (entry: ShelfEntry) => void; onExit: () => void }): React.JSX.Element {
  const { ref, wide, high: stage } = useBox<HTMLDivElement>()
  const high = Math.max(190, Math.min(420, stage - TITLE - 72))
  // The title and the row are one group, set in the middle of the stage together: the name stands just over the book
  // it names, never across an empty band from it.
  const lift = Math.max(12, Math.round((stage - high - TITLE) / 2))
  const [index, setIndex] = useState(Math.min(start, list.length - 1))
  const pos = useMotionValue(index)
  const at = Math.min(index, list.length - 1)
  // Where each book begins when the row is at rest on none, and how much wider the one facing you is than its spine.
  const widths = useMemo(() => list.map((one) => restRoom(one.pages, high)), [list, high])
  const outs = useMemo(() => list.map((one) => outRoom(one.pages, high)), [list, high])
  const starts = useMemo(() => {
    const all: number[] = []
    widths.forEach((_, i) => all.push(i ? all[i - 1] + widths[i - 1] + BROWSE_GAP : 0))
    return all
  }, [widths])
  const edge = useCallback(
    (i: number, p: number): number => {
      // The books before `i` that are turned out push it along by how much wider each is than its spine.
      let by = 0
      const first = Math.floor(p)
      for (const j of [first, first + 1]) if (j >= 0 && j < i && j < list.length) by += room(widths[j], outs[j], faced(j, p)) - widths[j]
      return starts[i] + by
    },
    [outs, list.length, starts, widths]
  )
  const sizeAt = useCallback((i: number, p: number): number => room(widths[i], outs[i], faced(i, p)), [outs, widths])
  const centre = useCallback(
    (p: number): number => {
      const q = Math.min(list.length - 1, Math.max(0, p))
      const f = Math.floor(q)
      const g = Math.min(f + 1, list.length - 1)
      const mid = (i: number): number => edge(i, q) + sizeAt(i, q) / 2
      return mid(f) + (mid(g) - mid(f)) * (q - f)
    },
    [edge, list.length, sizeAt]
  )
  const left = useCallback((i: number, p: number): number => edge(i, p) - centre(p), [centre, edge])
  // The place the row is drawn at, glided to the chosen book; a plain value, so a key that lands mid-glide carries on.
  const glide = useRef<ReturnType<typeof animate> | null>(null)
  // Which books are drawn (those near the place) and which two titles trade (the ones either side of it): kept in step
  // with the glide, a render only when either changes.
  const [near, setNear] = useState({ round: index, floor: index })
  useEffect(() => pos.on('change', (p) => setNear((was) => (Math.round(p) === was.round && Math.floor(p) === was.floor ? was : { round: Math.round(p), floor: Math.floor(p) }))), [pos])
  const go = useCallback(
    (to: number) => {
      const next = Math.min(list.length - 1, Math.max(0, to))
      if (next === index) return chime('nope')
      chime('tap')
      setIndex(next)
      onIndex(next)
      const was = glide.current
      glide.current?.stop()
      if (still()) return void pos.set(next)
      glide.current = animate(pos, next, was && was.time > 0 && was.time < was.duration ? GLIDE_ON : GLIDE)
    },
    [index, list.length, onIndex, pos]
  )
  useEffect(() => () => glide.current?.stop(), [])
  // The trackpad: one book a push. A push's tail goes on for a second, so a step is taken once, and the next waits
  // for the tail to die down or for a new push (its deltas grow again).
  const wheel = useRef({ sum: 0, held: false, last: 0 })
  const onWheel = (event: React.WheelEvent): void => {
    const d = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY
    const w = wheel.current
    const mag = Math.abs(d)
    if (w.held) {
      if (mag < 2 || mag > w.last + 4) {
        w.held = false
        w.sum = 0
      } else return void (w.last = mag)
    }
    w.last = mag
    w.sum += d
    if (Math.abs(w.sum) < 40) return
    w.held = true
    go(index + (w.sum > 0 ? 1 : -1))
    w.sum = 0
  }
  const onKey = (event: KeyboardEvent): void => {
    if (event.metaKey || event.ctrlKey || event.altKey) return
    // A menu opened from a book is drawn elsewhere in the page but its keys still travel up through here: Esc there shuts the menu only, and Enter picks its line.
    if (!(event.currentTarget as HTMLElement).contains(event.target as Node)) return
    const key = event.key
    const to = key === 'ArrowRight' ? index + 1 : key === 'ArrowLeft' ? index - 1 : key === 'Home' ? 0 : key === 'End' ? list.length - 1 : null
    if (to !== null) {
      event.preventDefault()
      return go(to)
    }
    if (key === 'Enter') {
      event.preventDefault()
      onDetails(list[at])
    } else if (key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      onExit()
    }
  }
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => box.current?.focus({ preventScroll: true }), [])
  const settled = useTransform(pos, (p) => Math.max(0, 1 - Math.abs(p - index) * 6))
  // The old title leaves in the first half of a slide and the new one arrives in the second: never two at once.
  const upper = useTransform(pos, (p) => Math.max(0, 1 - 2 * (p - Math.floor(p))))
  const lower = useTransform(pos, (p) => Math.max(0, 2 * (p - Math.floor(p)) - 1))
  const clamp = (i: number): number => Math.max(0, Math.min(list.length - 1, i))
  const names: [ShelfEntry, MotionValue<number>][] = [[list[clamp(near.floor)], upper], [list[clamp(near.floor + 1)], lower]]
  const lo = Math.max(0, near.round - 9)
  const hi = Math.min(list.length - 1, near.round + 9)
  const shown = list[at]
  return (
    <div ref={box} tabIndex={0} role="group" aria-label={`Browsing ${shown.title}`} data-browse onKeyDown={onKey} onWheel={onWheel} className="relative flex min-h-0 flex-1 flex-col outline-none">
      {/* The stage: the spines slide along, the chosen one faces you. */}
      <div ref={ref} className="relative min-h-0 flex-1 overflow-hidden" style={{ perspective: 1400 }}>
        {/* The title, large, over the book it names, as the row's chosen book changes: two layers whose opacities trade, so it never jumps. */}
        <div className="absolute inset-x-0 text-center" style={{ bottom: lift + high + 28, height: TITLE - 28 }}>
          {names.map(([entry, opacity], n) => (
            <motion.div key={n} className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-1 px-14" style={{ opacity }}>
              <span className="line-clamp-1 text-[clamp(1.6rem,3.4cqi,2.6rem)] leading-tight font-medium" style={{ fontFamily: SERIF }}>{shortTitle(entry.title)}</span>
              <span className="text-body text-muted-foreground">{[entry.author, entry.year].filter(Boolean).join(' · ')}</span>
            </motion.div>
          ))}
        </div>
        <div className="absolute inset-x-0" style={{ bottom: lift }}>
          {list.slice(lo, hi + 1).map((entry, n) => (
            <BrowseBook key={entry.id} entry={entry} i={lo + n} pos={pos} high={high} left={left} wide={wide} onPick={(i) => (i === index ? onDetails(entry) : go(i))} />
          ))}
        </div>
        {/* Over the cover, once it faces you: the two things to do with it (r6). */}
        <motion.div className="pointer-events-none absolute inset-x-0 flex justify-center gap-2" style={{ bottom: lift + high / 2 - 14, opacity: settled }}>
          <Button type="button" variant="secondary" size="sm" className="pointer-events-auto cursor-pointer rounded-full bg-background px-3 shadow-(--mf-panel-shadow)" onClick={() => onDetails(shown)}>Book details</Button>
          <Button type="button" variant="secondary" size="sm" className="pointer-events-auto cursor-pointer rounded-full bg-background px-3 shadow-(--mf-panel-shadow)" onClick={() => onOpen(shown)}>Open book</Button>
        </motion.div>
        <Tip label="Previous book" side="right">
          <button type="button" aria-label="Previous book" disabled={index === 0} onClick={() => go(index - 1)} className="absolute top-1/2 left-1 grid size-9 shrink-0 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-background text-foreground shadow-sm ring-1 ring-foreground/10 transition-opacity disabled:cursor-default disabled:opacity-30"><ArrowLeft className="size-4" /></button>
        </Tip>
        <Tip label="Next book" side="left">
          <button type="button" aria-label="Next book" disabled={index === list.length - 1} onClick={() => go(index + 1)} className="absolute top-1/2 right-1 grid size-9 shrink-0 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-background text-foreground shadow-sm ring-1 ring-foreground/10 transition-opacity disabled:cursor-default disabled:opacity-30"><ArrowRight className="size-4" /></button>
        </Tip>
      </div>
      <div className="flex h-9 flex-none items-center justify-between text-meta text-muted-foreground">
        <Button type="button" variant="ghost" size="sm" className="cursor-pointer gap-1 px-2" onClick={onExit}><ChevronLeft className="size-3.5" />Shelf</Button>
        <span className="tabular-nums">{num(index + 1)} of {num(list.length)}</span>
      </div>
    </div>
  )
}

// --- the tab -----------------------------------------------------------------------------------------------------

/** The little drawn library an empty shelf shows: three spines and one leaning on a board, in the page's own ink. */
function LibraryArt(): React.JSX.Element {
  return (
    <svg aria-hidden width="128" height="74" viewBox="0 0 128 74" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-muted-foreground">
      <path d="M1 66h126" />
      <rect x="16" y="14" width="14" height="52" rx="1.5" />
      <path d="M16 24h14M16 56h14" />
      <rect x="34" y="26" width="12" height="40" rx="1.5" />
      <path d="M34 34h12" />
      <rect x="50" y="8" width="16" height="58" rx="1.5" />
      <path d="M50 18h16M50 52h16M58 28v14" />
      <path d="M71 66 80 14l13 3-8 49" />
      <path d="M96 30h12v36H96zM96 40h12" />
    </svg>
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
  const [view, setView] = useState<'shelf' | 'grid'>('shelf')
  const [browsing, setBrowsing] = useState<number | null>(null)
  const [chosen, setChosen] = useState<string | null>(null)
  const [hover, setHover] = useState<string | null>(null)
  const { ref, el: room, wide } = useBox<HTMLDivElement>()
  // Coming back from Browse, the keys are on the shelf again, at the book that was chosen.
  const wasBrowsing = useRef(false)
  useEffect(() => {
    if (browsing === null && wasBrowsing.current) room?.focus({ preventScroll: true })
    wasBrowsing.current = browsing !== null
  }, [browsing, room])

  const options = useMemo((): Choice[] => {
    const count = (id: string): number => entries.filter((one) => keeps(id, one)).length
    const status: Choice[] = [
      { id: 'all', label: 'All', count: entries.length },
      { id: 'status:reading', label: 'Reading', count: count('status:reading') },
      { id: 'status:want', label: 'Want to Read', count: count('status:want') },
      { id: 'status:finished', label: 'Finished', count: count('status:finished') }
    ].filter((one) => one.id === 'all' || one.count > 0)
    const tally = (pick: (one: ShelfEntry) => string | null): [string, number][] => {
      const seen = new Map<string, number>()
      for (const one of entries) {
        const key = pick(one)
        if (key) seen.set(key, (seen.get(key) ?? 0) + 1)
      }
      return [...seen]
    }
    const genres = tally((one) => one.genre).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    const decades = tally((one) => (one.year ? decadeOf(one.year) : null)).sort((a, b) => a[0].localeCompare(b[0]))
    return [
      ...status,
      ...genres.map(([name, n]): Choice => ({ id: `genre:${name}`, label: name, count: n, tip: `Genre: ${name}` })),
      ...decades.map(([name, n]): Choice => ({ id: `decade:${name}`, label: name, count: n, tip: `Published in the ${name}` }))
    ]
  }, [entries])

  // A filter whose books have all gone is dropped back to All.
  const live = options.some((one) => one.id === filter) ? filter : 'all'
  // The row holds where a book stands and the four biggest genres; the rest wait under "More", never cut off at the
  // row's edge. One chosen from there stands in the row while it is chosen, so what is chosen always shows.
  const [shown, folded] = useMemo(() => {
    const status = options.filter((one) => one.id === 'all' || one.id.startsWith('status:'))
    const kinds = options.filter((one) => !status.includes(one))
    return [[...status, ...kinds.slice(0, MOST_KINDS)], kinds.slice(MOST_KINDS)]
  }, [options])
  const visible = useMemo(() => {
    const extra = folded.find((one) => one.id === live)
    return extra ? [...shown, extra] : shown
  }, [shown, folded, live])
  const more = folded.length ? (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button type="button" data-shelf-more className="flex flex-none cursor-pointer items-center gap-0.5 rounded-full px-2 py-1 text-xs text-muted-foreground transition-colors duration-80 hover:bg-accent/50 hover:text-foreground data-[state=open]:bg-accent/50 data-[state=open]:text-foreground">
          More<ChevronDown className="size-3" aria-hidden />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-80 w-56 overflow-y-auto">
        {(['genre', 'decade'] as const).map((kind) => {
          const list = folded.filter((one) => one.id.startsWith(`${kind}:`))
          return list.length ? [
            <DropdownMenuLabel key={kind} className="text-meta text-muted-foreground">{kind === 'genre' ? 'Genres' : 'Published'}</DropdownMenuLabel>,
            ...list.map((one) => (
              <DropdownMenuItem key={one.id} data-shelf-more-item={one.id} className="cursor-pointer" onSelect={() => (chime('tap'), setFilter(one.id))}>
                <span className="flex-1">{one.label}</span><span className="text-muted-foreground tabular-nums">{num(one.count ?? 0)}</span>
              </DropdownMenuItem>
            ))
          ] : null
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  ) : null
  const kept = useMemo(() => entries.filter((one) => keeps(live, one)).sort(bySurname), [entries, live])
  const hand = useMemo(() => inHand(kept), [kept])
  // The top shelf: what you pinned and every book you are reading, the last one read leaning first. One leaning book alone
  // on a board the page's width read as a shelf left half moved in; the books in hand belong together.
  const top = useMemo(() => kept.filter((one) => one.pinned || one.status === 'reading' || one.id === hand?.id).sort((a, b) => (a.id === hand?.id ? -1 : b.id === hand?.id ? 1 : bySurname(a, b))), [kept, hand])
  const rest = useMemo(() => kept.filter((one) => !top.includes(one)), [kept, top])
  const flat = useMemo(() => [...top, ...rest], [top, rest])
  // The shelf's height, from the column's width: books at a real size beside the page (a hardback's height on a wide
  // column, a pocket book's on a narrow one), every shelf the same, as a bookcase's are.
  const high = wide ? Math.round(Math.max(200, Math.min(320, wide * 0.34))) : 240
  const rows = useMemo(() => (wide ? rowsOf(flat, wide, high, 'row', 0) : []), [flat, wide, high])
  const pulled = hover ?? chosen
  const perRow = Math.max(1, Math.floor((wide + 16) / (TILE + 16)))
  const tiles = useMemo(() => {
    const out: { key: string; entries: ShelfEntry[]; at: number }[] = []
    for (let i = 0; i < flat.length; i += perRow) out.push({ key: `tiles${i}`, entries: flat.slice(i, i + perRow), at: i })
    return out
  }, [flat, perRow])

  const chosenAt = chosen ? flat.findIndex((one) => one.id === chosen) : -1
  const keyed = view === 'grid' ? tiles : rows
  const cursor = chosenAt < 0 ? undefined : Math.max(0, keyed.findIndex((row) => chosenAt >= row.at && chosenAt < row.at + row.entries.length))
  const named = flat.find((one) => one.id === (hover ?? chosen))

  const pick = useCallback(
    (entry: ShelfEntry) => {
      setChosen(entry.id)
      setBrowsing(Math.max(0, flat.findIndex((one) => one.id === entry.id)))
    },
    [flat]
  )
  const stepShelf = (event: KeyboardEvent): void => {
    if (event.metaKey || event.ctrlKey || event.altKey || !flat.length) return
    const along = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowDown' ? 'down' : event.key === 'ArrowUp' ? 'up' : event.key === 'Home' ? 'home' : event.key === 'End' ? 'end' : null
    if (along === null && event.key !== 'Enter') return
    event.preventDefault()
    if (event.key === 'Enter') return void (chosenAt >= 0 ? setBrowsing(chosenAt) : setBrowsing(0))
    const row = keyed.find((one) => chosenAt >= one.at && chosenAt < one.at + one.entries.length)
    const into = typeof along === 'number' ? chosenAt + along : along === 'home' ? 0 : along === 'end' ? flat.length - 1 : along === 'down' || along === 'up' ? chosenAt + (along === 'down' ? 1 : -1) * (row ? (view === 'grid' ? perRow : row.entries.length) : 1) : chosenAt
    const next = flat[Math.min(flat.length - 1, Math.max(0, chosenAt < 0 ? 0 : into))]
    if (next) {
      chime('tap')
      setChosen(next.id)
    }
  }

  const empty = !loading && !entries.length
  const nothing = !loading && entries.length > 0 && !kept.length

  if (browsing !== null && flat.length)
    return (
      <MenuFor.Provider value={menuFor}>
        <div data-shelf-tab data-browsing className="flex h-full min-h-0 flex-col">
          <Browse key={view} list={flat} start={browsing} onIndex={(i) => setChosen(flat[i]?.id ?? null)} onDetails={(entry) => onDetails?.(entry)} onOpen={(entry) => onOpen?.(entry)} onExit={() => setBrowsing(null)} />
        </div>
      </MenuFor.Provider>
    )

  return (
    <MenuFor.Provider value={menuFor}>
    <div data-shelf-tab className="flex h-full min-h-0 flex-col gap-3">
      <div className="flex flex-none items-center gap-3">
        <div className="min-w-0 flex-1">
          <Chips options={visible} on={(id) => id === live} pick={setFilter} sideways />
        </div>
        {more}
        <div className="flex flex-none items-center gap-1">
          <Tip label="Browse: the spines slide past and the book you choose turns to face you">
            <Button type="button" variant="ghost" size="sm" disabled={!flat.length} onClick={() => setBrowsing(Math.max(0, chosenAt))} className="cursor-pointer gap-1.5 rounded-full px-2.5"><GalleryHorizontal className="size-3.5" />Browse</Button>
          </Tip>
          <div role="group" aria-label="Shelf or grid" className="flex items-center gap-0.5 rounded-full bg-accent/40 p-0.5">
            {([['shelf', Library, 'Shelf'], ['grid', LayoutGrid, 'Grid of covers']] as const).map(([id, Icon, label]) => (
              <Tip key={id} label={label}>
                <button type="button" aria-label={label} aria-pressed={view === id} onClick={() => (chime('tap'), setView(id))}
                  className={`grid size-6 cursor-pointer place-items-center rounded-full transition-colors duration-120 ${view === id ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}><Icon className="size-3.5" /></button>
              </Tip>
            ))}
          </div>
        </div>
      </div>

      <div ref={ref} data-shelf-room tabIndex={entries.length ? 0 : -1} role="group" aria-label="Your books" onKeyDown={stepShelf} className="relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden outline-none" onPointerLeave={() => setHover(null)}>
        {loading ? (
          <div className="grid h-full place-items-center"><Orb label="Opening your shelf" /></div>
        ) : empty ? (
          <div className="-ml-5"><Empty art={<LibraryArt />} title="Your shelf is empty" action={onAdd && <Button type="button" size="sm" className="cursor-pointer" onClick={onAdd}>Add a book</Button>}>Books you add stand here as spines, and the one you are reading leans.</Empty></div>
        ) : nothing ? (
          <div className="-ml-5"><Empty found title="No books here">Nothing on the shelf is filed under that.</Empty></div>
        ) : view === 'shelf' ? (
          <VirtualList<Row> items={rows} keyOf={(row) => row.key} estimate={high + HEAD + PLANK + 22} sizeOf={() => high + HEAD + PLANK + 22} rowClass="" cursor={cursor}>
            {(row) => <Shelf row={row} high={high} pulled={pulled} onPick={pick} onHover={setHover} />}
          </VirtualList>
        ) : (
          <VirtualList<{ key: string; entries: ShelfEntry[]; at: number }> items={tiles} keyOf={(row) => row.key} estimate={SPINE_HIGH + 80} rowClass="pb-5" cursor={cursor}>
            {(row) => (
              <div className="flex items-start pt-2" style={{ gap: 16 }}>
                {row.entries.map((entry) => <Tile key={entry.id} entry={entry} lifted={entry.id === (hover ?? chosen)} onPick={pick} onHover={setHover} />)}
              </div>
            )}
          </VirtualList>
        )}
      </div>

      {/* Under the shelf: the book pointed at or chosen, named; else how many there are. A fixed height, so nothing moves. */}
      {!empty && !loading && <Caption entry={named} count={kept.length} />}
    </div>
    </MenuFor.Provider>
  )
}

function Caption({ entry, count }: { entry: ShelfEntry | undefined; count: number }): ReactNode {
  const done = entry && entry.pages > 0 && entry.page > 0 ? `${num(entry.page)} of ${num(entry.pages)} pages` : entry?.pages ? `${num(entry.pages)} pages` : null
  return (
    <div data-shelf-caption aria-live="polite" className="flex h-11 flex-none flex-col justify-center">
      {entry ? (
        <>
          <span className="line-clamp-1 text-lead leading-tight font-medium" style={{ fontFamily: SERIF }}>{entry.title}</span>
          <span className="line-clamp-1 text-meta text-muted-foreground">{[entry.author, entry.year, done].filter(Boolean).join(' · ')}</span>
        </>
      ) : (
        <span className="text-body text-muted-foreground tabular-nums">{num(count)} {count === 1 ? 'book' : 'books'}</span>
      )}
    </div>
  )
}

