import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentType,
  type CSSProperties,
  type ReactNode
} from 'react'
import { passes, propertyFilters } from '../../../../main/property-words'
import { Minimize2 } from 'lucide-react'

import { notes, useSmallPicture, useThumb, useThumbsRead, type NoteTable } from '@/lib/notes'
import { useReading } from '@/lib/reads-in'
import { tintFor } from '@/lib/pictures'
import { openApart } from '@/lib/apart'
import { useLive } from '@/lib/haligtree'
import { chime } from '@/lib/sound'
import { FEW_BACK } from '@/lib/room'
import { LeavingPicture, PictureLeaving, useLeaving } from './picture-leaving'
import { RowMenu, type RowItem } from './row-menu'
import { SortableList, SortableRow } from './sortable'
import { GroupIcon, GroupedList, SectionHead, type Folds } from './kept-groups'
import { cn } from '@/lib/cn'
import { PICKED, ROW_PAD, ROW_SHAPE, ROW_TILE, tileTint } from './row-shape'
import { runAt, type Run } from '@/lib/picked-run'
import { IslandBox, type IslandState } from './islands'
import { Act, AppNamed, Count, Tags, Tip, VirtualList, listEnd, showRow, typing } from './ui'
import type { Density, Pane } from './display'
import { GrainFill, onPaper, PAPER_INK, useNoteCover } from './grain'
import { SiteIcon } from './site-block-field'
import { Tilt } from './tilt'
import { canSplit, openNewTab, useListHere, usePaneMark } from '@/lib/split'
import { knowRow } from './row-card'
import type { Headword } from '@/lib/headword'
import { loud, type Loud } from '@/lib/loud'
import { Highlight, useFluidHover } from './glide'
import type { Picking } from '@/lib/pick-range'
import { Fit as Maximize2, PanelLeftClose, PanelLeftOpen, Search as SearchIcon, X } from '@/components/ui/icons'
import { LinkedWords, unlinked } from './linked-words'

/**
 * A row's menu as RowMenu takes it: a menu made only when first read (items-view.tsx `itemEntry`) is handed on as
 * that reading, so it is built as the menu opens, never as the row is drawn. Read while drawing, every row a fling
 * brought in built its "Move to folder" lines, each folder's name checked against every other: with 300 folders,
 * frames of 80 to 130 ms while scrolling Writing.
 */
const menuOf = (entry: Entry): Entry['menu'] | (() => NonNullable<Entry['menu']>) => {
  const lazy = Object.getOwnPropertyDescriptor(entry, 'menu')?.get
  return lazy ? () => entry.menu ?? [] : entry.menu
}

/** How a done thing's words look in every list: struck through, faintly. */
export const DONE_WORDS = 'line-through decoration-foreground/40'

/**
 * One note in a list, whatever it is: a capture, a gem, an article or a
 * question. The list draws it at any of Display's four sizes from this.
 */
export type Entry = {
  id: string
  /** What a ⌘-click opens it as. */
  type: string
  title: string
  /** No name of its own: its first line, shown in muted ink where a bare “Untitled” would be. */
  line?: string
  tags: string[]
  icon: ComponentType<{ className?: string; style?: CSSProperties }>
  tint?: string
  /** How long ago, short, and its colour once it is going stale. */
  age?: string
  ageTint?: string
  /** The age is important (a task late or due today): drawn larger, never small and grey. */
  ageLoud?: Loud
  /** The age made pressable (a task's date opens its calendar). */
  ageEdit?: (age: React.ReactNode) => React.ReactNode
  /** Something that must be read first on the line under the title: a deadline. */
  alert?: { text: string; kind: Loud }
  /** The rest of the line under the title: where it came from, who said it. */
  sub?: ReactNode
  /** Quiet, at the row's right edge, centred on it, one line: where it is kept (its folder). Nothing else moves for it. */
  end?: ReactNode
  /** Its own line under the title, in reading ink, before the quiet one: a question's answer, or that it has none yet. */
  answer?: ReactNode
  /** Its face in the row's tile in place of a picture or cover: a person's or a source's avatar, as the Feed shows them. */
  face?: ReactNode
  /** The website it came from (a link): with no picture of its own, its row's tile wears the site's own mark. */
  site?: string
  /** Small marks after the title: a pin, private. */
  marks?: ReactNode
  /** A note still in the Inbox: it takes no mark made for kept notes, so Favorites never lights for it carried (split-drop.tsx). */
  inbox?: boolean
  /** A bar under the line in a list, for what fills as it goes: a goal's road. */
  bar?: ReactNode
  /** No tile at the row's start in a list: its words and its bar say it all (a goal). */
  bare?: boolean
  /** The icon's place kept empty: one of a list whose rows would all wear the same placeholder mark, beside rows with a face or picture of their own. */
  blank?: boolean
  /** In a bare row, a small mark at its start, level with the title's first line (a goal's flag in its colour). The row stands taller for it. */
  mark?: ReactNode
  /** Its place in an island of rows with hairlines between them, as the Month page's "Keep or drop" draws one (a goal). */
  cell?: 'top' | 'mid' | 'end' | 'one'
  /** Shown on the row under the pointer or the keyboard only: its handle. */
  hint?: string
  dim?: boolean
  /** Its name in an ink of its own, in a list: a goal on ice, cool and faded, reads paused. */
  ink?: string
  /** Whose words it is (theirs, what you understood, yours): a thin bar of that voice's colour at the row's start. */
  voice?: 'theirs' | 'understood' | 'mine'
  /** A task ticked off: its words struck through, as Recent and Today's list strike them. */
  done?: boolean
  /** A task just ticked off, on its way out: held ticked, then faded as its room closes (main.css .mf-tick-leave). */
  leaving?: boolean
  private?: boolean
  /** Its own words rather than a name (a gem): two lines of them in a list, not one; 3 for three (a quote). */
  wrap?: boolean | 3
  menu?: RowItem[]
  /** Drawn in the icon's place, outside the row's own button so it can be pressed: a task's tick. */
  lead?: ReactNode
  /** A group drawn as a tile: a folder in its colour, its first notes small inside it. */
  folder?: { icon: string | null; color: string | null; count: number; members: Entry[] }
  /**
   * A word and its meaning (a Lookup, a Word, a question and its answer), drawn as a dictionary prints one: the word
   * large and first in the heading face, its meaning a quiet line under it. `asked`: still waiting for its meaning.
   * `where`: the book or place it was met in.
   */
  head?: Headword & { asked?: boolean; where?: string }
}

/**
 * A note's first picture, made small (or tile-sized) and decoded before its row is first drawn (useSmallPicture).
 * Undefined: it has none; null: on its way; '': too big to show. With it, the picture's own tone, for its square
 * while it is on its way.
 */
function usePicture(id: string, large: boolean): [string | null | undefined, () => void, string | undefined] {
  const src = useThumb(id)
  // Its page waits for the window's first read of which notes have pictures, as Home's cards do: a row drawn before
  // it showed its paper drawing, then its picture in its place.
  useReading(!useThumbsRead())
  const made = useSmallPicture(src, large)
  // A picture changed for another keeps the old one up until the new one is made, then they cross (PictureLeaving).
  // Kept with its note: a row drawn again for another note never shows the last one's.
  const last = useRef<{ id: string; url: string } | null>(null)
  if (made) last.current = { id, url: made }
  else if (!src || last.current?.id !== id) last.current = null
  // A picture whose file has gone is no picture: the note falls back to its cover, as Home's cards do.
  const [broken, setBroken] = useState<string | null>(null)
  const picture = src && broken !== src ? (made ?? last.current?.url ?? null) : undefined
  return [picture, () => setBroken(src ?? null), picture === null ? tintFor(src) : undefined]
}


/**
 * What stands for a note in a grid: its picture, or a quiet tile of its first
 * words under its kind's icon, so a grid of notes without pictures still
 * reads as notes, not as blanks.
 */
export function Cover({
  entry,
  words,
  large,
  className = ''
}: {
  entry: Entry
  words?: string
  large: boolean
  className?: string
}): React.JSX.Element {
  // A tile is a tile whichever grid it is in: always the tile-sized picture, or a small grid blurs.
  const [picture, broken, tone] = usePicture(entry.id, true)
  // No picture of its own: its grain cover, its words in white on it.
  const grain = useNoteCover(picture === undefined ? entry.id : null)
  const paper = !!grain?.paper
  // Its picture deleted or changed, the old one fades out over what replaces it, whichever box that is drawn in.
  const [leaving, left] = useLeaving(picture, entry.id)
  // Not ready in time (never made in this window, and slow to make): a still square in the picture's own tone, which
  // the picture replaces in one frame. Never its kind's icon first, then the picture.
  if (picture === null) return <span data-picture-coming="" className={`tile-pic private-text relative overflow-hidden bg-accent ${className}`} style={tone ? { backgroundColor: tone } : undefined} />
  if (picture)
    return (
      // No caption carried beside the pointer: the tile names its picture itself (its foot, or its name when pointed at), and two names at once read as neither.
      // Decoded before the tile is drawn (usePicture), so it is whole in the tile's first frame: never loaded late or faded in.
      <Tilt className={`tile-pic private-text relative overflow-hidden bg-accent ${className}`}>
        <img
          data-tile-picture=""
          src={picture}
          alt=""
          decoding="async"
          draggable={false}
          onError={broken}
          className="size-full object-cover"
        />
        <LeavingPicture src={leaving} onDone={left} />
      </Tilt>
    )
  return (
    <span
      className={`relative flex flex-col overflow-hidden ${large ? 'gap-1.5 p-3' : 'gap-1 p-2'} ${className}`}
      style={grain ? undefined : tileTint(entry.tint)}
    >
      {grain && <GrainFill cover={grain} tint={entry.tint} shade="all" />}
      <entry.icon
        className={`relative ${large ? 'size-4' : 'size-3.5'} shrink-0 ${grain && !paper ? 'text-white/80' : ''}`}
        style={paper ? onPaper(entry.tint) : grain ? undefined : { color: entry.tint }}
      />
      {picture !== null && (
        <span
          style={paper ? { color: PAPER_INK } : undefined}
          className={`private-text relative whitespace-pre-line ${paper ? '' : grain ? 'font-medium text-white [text-shadow:0_1px_2px_rgb(0_0_0/0.75),0_0_8px_rgb(0_0_0/0.45)]' : 'text-muted-foreground'} ${large ? 'line-clamp-5 text-meta leading-snug' : 'line-clamp-4 text-[0.6471rem] leading-snug'}`}
        >
          {/* A large tile's foot names it: with no more words than its name, the cover says nothing rather than the name twice.
              A question's card says the question itself, never the first words of what it holds (its first line was
              once where its note came from: "From HTOP, under "Dream Weaver"."). */}
          {(() => { const shown = entry.type === 'question' ? '' : large ? rest(words, entry.title) : words; return shown && unlinked(shown).trim() ? <LinkedWords text={shown} /> : large ? null : entry.title || entry.line || 'New note' })()}
        </span>
      )}
      <LeavingPicture src={leaving} onDone={left} />
    </span>
  )
}

/** A note's first words less its name, which the tile's foot already says. A small tile has no foot: it keeps them. */
const rest = (words: string | undefined, title: string): string =>
  (words ?? '')
    .split('\n')
    .filter(
      (line) =>
        unlinked(line).trim() &&
        !title.startsWith(unlinked(line).trim().slice(0, 40)) &&
        !unlinked(line).trim().startsWith(title.slice(0, 40))
    )
    .join('\n')

/**
 * A row's lead: what is the note's own, small: its picture, its face (a person), its website's mark (a link), else its
 * kind's icon on a quiet square of the same size. Never a cover picked for it at random: at a row's size a painting is a
 * blur with a glyph on it, the same on every row, and it says nothing about the note (3 Dec critique, Gems and Inbox).
 * Covers stay for cards and tiles, where they are big enough to be a picture.
 */
export function Lead({
  entry,
  className = ''
}: {
  entry: Entry
  className?: string
}): React.JSX.Element {
  const [picture, broken, tone] = usePicture(entry.id, false)
  if (entry.face && picture === undefined) return <span data-row-mark="" className={cn(ROW_TILE, 'overflow-visible', className)}>{entry.face}</span>
  // Not ready in time (never made in this window, and slow to make): a still square in the picture's own tone, which
  // the picture replaces in one frame. Never its kind's icon first, then the picture.
  const coming = picture === null
  // No picture of its own: its kind's icon on its kind's tint, never one of the app's paintings. At a row's size a
  // painting read as a blur under a faded glyph, the same on nearly every row, saying nothing of the capture (3 Dec
  // pass); the kind's colour and mark tell a note from a term at a glance. Larger tiles and cards keep the paintings.
  return (
    <span
      data-row-mark=""
      data-picture-coming={coming ? '' : undefined}
      className={cn(ROW_TILE, (picture || coming) && 'private-text bg-accent', className)}
      style={coming ? (tone ? { backgroundColor: tone } : undefined) : picture ? undefined : tileTint(entry.tint)}
    >
      {coming ? null : picture ? (
        // Decoded before the row is drawn (usePicture), so it is whole in the row's first frame: never loaded late or faded in.
        <img
          src={picture}
          alt=""
          decoding="async"
          draggable={false}
          onError={broken}
          className="size-full object-cover"
        />
      ) : entry.site ? (
        <SiteIcon site={entry.site} size={20} />
      ) : (
        <entry.icon className="size-4" style={{ color: entry.tint }} />
      )}
      <PictureLeaving picture={picture} of={entry.id} />
    </span>
  )
}

/** A line of the list as drawn: a row, or a row of tiles, with its group's name over the first. In columns (`columns`)
 *  its rows are `step` apart in reading order: the first of each column, then the second. */
type Line = { key: string; head?: [string, number]; start: number; step?: number; entries: Entry[] }
/** Where the cursor is on a line: its place along it, or -1. */
const placeOn = (one: Line, cursor: number): number => {
  const off = cursor - one.start
  const step = one.step ?? 1
  return off >= 0 && off % step === 0 && off / step < one.entries.length ? off / step : -1
}

const TILE = { small: 92, grid: 184 }
/** A word card is read, not glanced at: wide enough for a long word at 15 px and two lines of its meaning. */
const WORD_TILE = { small: 156, grid: 216 }

/**
 * Which rows just turned up: a few ids new since the list first drew, joining
 * rows that were already there, for a moment, so a capture just sent or one
 * put back by Undo eases into the rows instead of popping in. A whole new set
 * at once (a filter, another view) is a different list, and is simply drawn.
 */
export function useArrivals(ids: string[], scope = ''): (id: string) => boolean {
  const seen = useRef<Map<string, number> | null>(null)
  // Another list in the same place (Today to Upcoming) starts afresh.
  const was = useRef(scope)
  if (was.current !== scope) {
    was.current = scope
    seen.current = null
  }
  const now = performance.now()
  if (!seen.current) {
    if (ids.length) seen.current = new Map(ids.map((id) => [id, 0]))
    return () => false
  }
  const fresh = ids.filter((id) => !seen.current!.has(id))
  // Arriving means joining rows already here; none of them left is another list.
  const joining = fresh.length <= FEW_BACK && fresh.length < ids.length
  for (const id of fresh) seen.current.set(id, joining ? now : 0)
  // Asked as each row draws, which can be later than this list drew (a scroll):
  // the moment is over by then, and a row scrolled back into view stays still.
  return (id) => performance.now() - (seen.current!.get(id) ?? 0) < 400
}

/**
 * A list of notes at one of Display's four sizes: Compact (a line each), List
 * (a picture or the kind, the title, and a quiet line under it), Small grid
 * (pictures, the title when pointed at) and Grid (picture, title, line). Rows
 * are drawn only in view. j and k (or the arrows) move through any of them; in
 * a grid ← and → step along a row and ↑ ↓ j k move by rows. The ring of the
 * keyboard sits inside each tile's padding, so the list's edge never cuts it.
 */
export function NoteList({
  groups: given,
  density,
  table,
  cursor,
  onCursor,
  selected,
  chosen = [],
  onPick,
  onOpen,
  picking,
  onMove,
  after,
  folds,
  islands,
  className = '',
  dayHeads = false,
  twoUp = false,
  columns = false
}: {
  groups: [string, Entry[]][]
  density: Density
  /** Where a tile's first words are read from. */
  table: NoteTable
  cursor: number
  /** Only a grid needs it: rows and columns are the list's to work out. */
  onCursor?: (index: number) => void
  /** The one open (or looked at), lit. */
  selected?: string
  /** Picked with x, tinted. */
  chosen?: string[]
  onPick: (id: string) => void
  /** A double-click: opened fully, where a click only looks. */
  onOpen?: (id: string) => void
  /** Where rows can be picked: ⌘-click, ⇧-click and a plain click, as Finder takes them (lib/pick-range.ts). */
  picking?: Picking
  /** Your own order: rows (never tiles) dragged into it. */
  onMove?: (id: string, target: string, after: boolean) => void
  /** Drawn under a row: a thought being written under it. */
  after?: (entry: Entry) => ReactNode
  /** Your own order with groups in it: drawn as groups that fold, in place of `groups`. Rows only, never tiles. */
  folds?: Folds
  /** Each group drawn as an island of its own that folds, its first few showing (islands.tsx). Rows only. */
  islands?: Record<string, IslandState>
  /** Headings drawn as Tasks' Upcoming draws its days: the name in ink over a hairline, its count quieter beside it. */
  dayHeads?: boolean
  /** Rows two side by side where the list is wide enough (a page of short links, as Notion lays them out), one under
   *  another on a phone. Read across: Tab, and ← → ↑ ↓ on a row, go A, B on the first line, then C, D. Rows only. */
  twoUp?: boolean
  /** Rows in newspaper columns, two where both fit at 18rem: read down the first, then on to the next, as Notion lays out a
   *  page of links. ↑ ↓ walk that order, ← → step to the next column. Headings span them all. Rows only. */
  columns?: boolean
  className?: string
}): React.JSX.Element {
  const grid = density === 'small' || density === 'grid'
  // Every row keeps its box: its picture, else its kind's icon. Rows left bare or blank where others had a picture made
  // one folder read three ways (the owner, 5 Dec: "why did writing lose thumbnails?").
  const groups = given
  const arrived = useArrivals(groups.flatMap(([, list]) => list.map((one) => one.id)))
  const box = useRef<HTMLDivElement>(null)
  // The one open is brought into view the first time its row is drawn: when
  // it is opened, when the list is drawn the frame after its note, when the
  // island holding it unfolds. Once for each, so scrolling away stays put.
  const placed = useRef<string | undefined>(undefined)
  const wasShown = (id: string): void => void (placed.current = id)
  useEffect(() => {
    if (!selected || placed.current === selected) return
    const row = box.current?.querySelector(`[data-id="${CSS.escape(selected)}"]`)
    // Not drawn yet, far down a long list: the list itself goes to it (VirtualList `show`).
    if (row) return void ((placed.current = selected), showRow(row))
  })
  // One light over the rows, gliding to the nearest, so the gap between two never goes dark (glide.tsx). Tiles keep their ring.
  // About half the open row's light, so the one open never looks like a second row pointed at.
  const hover = useFluidHover(box, { items: '[data-row]', axis: twoUp || columns ? 'xy' : 'y' })
  const glide = grid ? {} : { ...hover.handlers, className: 'relative isolate' }
  // Rows drawn as an island's cells light themselves, to the island's own edges and corners (main.css data-cell): the one
  // gliding box, square-cornered, would stand out past the island's round ones.
  const celled = (folds ? folds.bundles.flatMap((one) => one.entries) : groups.flatMap(([, list]) => list)).some((one) => one.cell)
  const light = grid || celled ? null : <Highlight light={hover.light} className="bg-accent/25" />
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const element = box.current
    if (!element) return
    const fit = (): void => setWidth(element.clientWidth)
    // Only tiles need the width before the first frame (how many across); a
    // list has the observer's first report, without laying the page out now.
    if (grid || twoUp || columns) fit()
    const watch = new ResizeObserver(fit)
    watch.observe(element)
    return () => watch.disconnect()
  }, [])
  const gap = density === 'grid' ? 12 : 8
  // Words only (Lookups, Words, Questions): their cards, wider than a picture's.
  const worded = groups.every(([, list]) => list.every((one) => one.head))
  const tile = (worded ? WORD_TILE : TILE)[density as 'small' | 'grid']
  const across = grid
    ? Math.max(1, Math.floor((width + gap) / (tile + gap)))
    : folds || islands
      ? 1
      : columns
        // Two at most, each half the page's column (the user, 20 Nov: three narrow ones read as a table); one where two would not fit.
        ? Math.min(2, Math.max(1, Math.floor((width + COLUMN_GAP) / (COLUMN + COLUMN_GAP))))
        : twoUp && width >= TWO_UP
          ? 2
          : 1
  // Columns read down: each line holds the first of each column, then the second, and so on.
  const down = columns && !grid && across > 1
  // Picked rows one under another are one run (lib/picked-run.ts); rows side by side, and tiles, each stand alone.
  const runs = new Map<string, Run | undefined>()
  if (!grid && across === 1 && chosen.length > 1) {
    const on = new Set(chosen)
    for (const [, list] of groups) list.forEach((one, at) => runs.set(one.id, runAt(list, at, (each) => on.has(each.id))))
  }
  // A tile's first words, asked for only while tiles are drawn.
  const glance = useLive(
    () => (grid ? notes.glance(table) : Promise.resolve({} as Record<string, string>)),
    {} as Record<string, string>,
    [table, grid]
  )
  const draw = (sorted: Entry[]): React.JSX.Element => {
    // Back into the groups, in the order the drag left them.
    const order = new Map(sorted.map((one, at) => [one.id, at]))
    // Islands: each group in its own panel, its rows a long list of their own that draws only those in view
    // (an island opened past "Show more" can hold hundreds). Each finds the page's scroller and where it starts in it.
    if (islands && !grid) {
      let index = 0
      return (
        <div className={className}>
          {groups.map(([name, list]) => {
            const island = islands[name]
            const here = [...list].sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0))
            const start = index
            index += here.length
            const rows = (
              <VirtualList items={here} keyOf={(one) => one.id} cursor={cursor >= start && cursor < start + here.length ? cursor - start : undefined} show={selected} onShown={wasShown}
                estimate={density === 'compact' ? 30 : 50}>
                {(entry, at) => (
                  <SortableRow key={entry.id} id={entry.id}>
                    <div className={`group/item relative ${arrived(entry.id) ? 'mf-arrive' : ''}`}>
                      {face(entry, start + at)}
                      {after?.(entry)}
                    </div>
                  </SortableRow>
                )}
              </VirtualList>
            )
            return island ? <IslandBox key={name} name={name} island={island} shown={here.length}>{rows}</IslandBox> : <div key={name}>{rows}</div>
          })}
        </div>
      )
    }
    const lines: Line[] = []
    let start = 0
    for (const [name, list] of groups) {
      const here = [...list].sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0))
      const rows = down ? Math.ceil(here.length / across) : 0
      if (down)
        for (let at = 0; at < rows; at++) {
          const entries = Array.from({ length: across }, (_, column) => here[column * rows + at]).filter(Boolean)
          lines.push({ key: entries[0].id, head: at === 0 && name ? [name, here.length] : undefined, start: start + at, step: rows, entries })
        }
      else
        for (let at = 0; at < here.length; at += across) {
          const entries = here.slice(at, at + across)
          lines.push({
            key: entries[0].id,
            head: at === 0 && name ? [name, here.length] : undefined,
            start: start + at,
            entries
          })
        }
      start += here.length
    }
    const line = lines.findIndex((one) => placeOn(one, cursor) >= 0)
    return (
      <>
        <GridKeys on={grid || down} lines={lines} cursor={cursor} onCursor={onCursor} />
        <VirtualList
          items={lines}
          keyOf={(one) => one.key}
          holds={(one, id) => one.entries.some((entry) => entry.id === id)}
          cursor={line >= 0 ? line : undefined}
          show={selected}
          onShown={wasShown}
          estimate={
            density === 'compact'
              ? 30
              : density === 'list'
                ? 50
                : density === 'small'
                    ? TILE.small + gap
                    : 260
          }
          className={className}
        >
          {(one) => (
            <>
              {one.head && <SectionHead head={one.head} first={one.start === 0} day={dayHeads} />}
              {grid ? (
                <div
                  className="grid"
                  style={{
                    gridTemplateColumns: `repeat(${across}, minmax(0, 1fr))`,
                    gap,
                    paddingBottom: gap - 2
                  }}
                >
                  {one.entries.map((entry, at) => (
                    <div key={entry.id} className={arrived(entry.id) ? 'mf-arrive' : undefined}>{face(entry, one.start + at, glance[entry.id])}</div>
                  ))}
                </div>
              ) : (
                <div data-row-line className={across > 1 ? 'grid' : undefined} style={across > 1 ? { gridTemplateColumns: `repeat(${across}, minmax(0, 1fr))`, columnGap: columns ? COLUMN_GAP : 8 } : undefined}>
                  {one.entries.map((entry, at) => (
                    <SortableRow key={entry.id} id={entry.id}>
                      <div className={`group/item relative min-w-0 ${arrived(entry.id) ? 'mf-arrive' : ''}`}>
                        {face(entry, one.start + at * (one.step ?? 1))}
                        {after?.(entry)}
                      </div>
                    </SortableRow>
                  ))}
                </div>
              )}
            </>
          )}
        </VirtualList>
      </>
    )
  }
  // A function, not a component: one made inside here would be new each
  // render, and every row would be drawn again from nothing, pictures and all.
  const face = (entry: Entry, index: number, words?: string): React.JSX.Element => {
    // As rows a term is always its word over its meaning, among notes or alone (1 Dec: picking Term turned every row
    // into another look); as tiles, a term among pictures keeps the plain tile beside them.
    if (!worded && grid) entry = plainTerm(entry)
    const at = index === cursor
    const open = entry.id === selected
    const picked = chosen.includes(entry.id)
    knowRow(entry)
    const row = (
      <button
        type="button"
        data-row
        data-id={entry.id}
        data-type={entry.type}
        data-cursor={at || undefined}
        data-private={entry.private ? '' : undefined}
        data-inbox={entry.inbox ? '' : undefined}
        data-open={open ? '' : undefined}
        data-picked={picked ? '' : undefined}
        data-run={runs.get(entry.id)}
        data-set-aside={entry.dim ? '' : undefined}
        data-voice={entry.voice}
        data-cell={entry.cell}
        // As in Finder: ⌘-click picks one more (or one less), ⇧-click a run;
        // ⌥⌘-click opens a window of its own. A list you cannot pick from
        // keeps ⌘-click for a new tab. A plain click also puts the keyboard's
        // cursor on the row, so ⌫, ↓, ↵ and the menu's other keys start from
        // the one just clicked, as they do in Finder and Mail.
        onClick={(event) => {
          if (event.metaKey && event.altKey) return openApart(entry.type, entry.id)
          if (event.metaKey && !picking) return canSplit() ? openNewTab(entry.type, entry.id) : openApart(entry.type, entry.id)
          if (picking?.click(event, entry.id)) return
          onCursor?.(index)
          // The list stays on screen, so the note is swapped in beside it with no flight, as Mail and Notes do:
          // a page-sized sheet growing out of the row read as a new page arriving (10 Nov).
          onPick(entry.id)
        }}
        onDoubleClick={onOpen ? () => onOpen(entry.id) : undefined}
        className={
          grid
            ? tileClass(at, open, picked)
            : `${rowClass(at, open, picked, density === 'compact')} ${entry.cell && !picked && !open && !at ? 'hover:bg-accent/40' : ''}`
        }
      >
        {density === 'compact' ? (
          <CompactRow entry={entry} lit={at || open} />
        ) : density === 'list' ? (
          <ListRow entry={entry} lit={at || open} />
        ) : entry.folder ? (
          <FolderTile entry={entry} large={density === 'grid'} />
        ) : entry.head ? (
          <WordCard entry={entry} head={entry.head} large={density === 'grid'} />
        ) : density === 'small' ? (
          <SmallTile entry={entry} words={words} />
        ) : (
          <GridTile entry={entry} words={words} />
        )}
      </button>
    )
    const menu = menuOf(entry)
    const menued = menu ? <RowMenu items={menu}>{row}</RowMenu> : row
    // A tick of its own over the icon's room, a sibling of the row so a press on it never opens the row.
    // At the room's start, not its middle: a task among notes starts on the same ink edge as their pictures.
    return entry.lead && !grid ? (
      <div className={`relative ${entry.leaving ? 'mf-tick-leave' : ''}`}>
        {menued}
        <span className={`pointer-events-none absolute top-1/2 left-2 flex -translate-y-1/2 items-center justify-start *:pointer-events-auto ${density === 'compact' ? 'size-4' : 'size-9'}`}>{entry.lead}</span>
      </div>
    ) : menued
  }
  const flat = groups.flatMap(([, list]) => list)
  const groupOfRow = new Map(groups.flatMap(([name, list]) => list.map((one) => [one.id, name] as const)))
  if (folds && !grid)
    return (
      <div ref={box} {...glide}>
        {light}
        <GroupedList {...folds} face={face} after={after} arrived={arrived} cursor={cursor} estimate={density === 'compact' ? 30 : 50} className={className} />
      </div>
    )
  // Two side by side: the arrows move the focus through the rows as they read, across then down.
  const step = twoUp && !grid && !columns ? (event: React.KeyboardEvent): void => {
    const move = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: across, ArrowUp: -across }[event.key]
    const from = (event.target as HTMLElement).closest('[data-row]')
    if (!move || !from || event.metaKey || event.ctrlKey || event.altKey) return
    const rows = [...box.current!.querySelectorAll<HTMLElement>('[data-row]')]
    const to = rows[rows.indexOf(from as HTMLElement) + move]
    event.preventDefault()
    to?.focus()
  } : undefined
  return (
    <div ref={box} {...glide} onKeyDown={step}>
      {light}
      {/* Tiles never drag: your own order is set in the lists. */}
      {/* Grouped (by kind, by day), a row moves only among its own group's rows: a Note let go among Quotes was a move the
          list could not show, its line drawn through the “Quotes” heading (the owner, 20 Dec). */}
      <SortableList items={flat} keyOf={(one) => one.id} onMove={grid ? undefined : onMove} groupOf={groups.length > 1 ? (id) => groupOfRow.get(id) : undefined}>
        {draw}
      </SortableList>
    </div>
  )
}

/**
 * One row of a list, standing alone: the very row a list draws (ListRow: its picture or icon in the tile, its title, the
 * quiet line with its dot and age), for a page shown somewhere that is not a list of its own (a folder's pages, unfolded
 * under it on Writing's page). A click opens it; ⌘ and ⌥⌘ open it apart, as on every list.
 */
export function EntryRow({ entry, open = false, picked = false, run, onPress, onPick, attrs }: { entry: Entry; open?: boolean; /** Picked with others, and what a press with ⌘ or ⇧ does: true when it picked rather than opened. */ picked?: boolean; /** Its place among the picked rows next to it (lib/picked-run.ts). */ run?: Run; onPress?: (event: React.MouseEvent) => boolean; onPick: (id: string) => void; attrs?: Record<`data-${string}`, string> }): React.JSX.Element {
  knowRow(entry)
  const row = (
    <button type="button" {...attrs} data-row data-id={entry.id} data-type={entry.type} data-open={open ? '' : undefined} data-picked={picked ? '' : undefined} data-run={run} data-private={entry.private ? '' : undefined} data-inbox={entry.inbox ? '' : undefined} data-voice={entry.voice} data-set-aside={entry.dim ? '' : undefined}
      onClick={(event) => {
        if (onPress?.(event)) return
        if (event.metaKey && event.altKey) return openApart(entry.type, entry.id)
        if (event.metaKey) return canSplit() ? openNewTab(entry.type, entry.id) : openApart(entry.type, entry.id)
        onPick(entry.id)
      }}
      // Pointed at, the fill its folder's row takes beside it (no list's gliding light here).
      className={cn(rowClass(false, open, picked), 'cursor-pointer', !picked && 'hover:bg-accent/60')}>
      <ListRow entry={entry} lit={open} />
    </button>
  )
  const menu = menuOf(entry)
  return menu ? <RowMenu items={menu}>{row}</RowMenu> : row
}

// Rows flush, Linear's way: one plain highlight for the one open, a fainter
// one under the keyboard, the one picked look for the picked (row-shape.ts PICKED). Tiles take a ring instead,
// drawn inside their own edge so nothing around them can cut it.
/** How wide a list must be to take two rows side by side (`twoUp`): each row keeps room for its icon, a name and its count. */
const TWO_UP = 560
/** The narrowest a column of rows gets (`columns`): 18rem, room for the icon, a question's words and its count. */
const COLUMN = 288
/** Between two columns: wide enough that one row's count never reads as part of the next column's row. */
const COLUMN_GAP = 24
const rowClass = (
  at: boolean,
  open: boolean,
  picked: boolean,
  compact = false
): string =>
  `${ROW_SHAPE} transition-colors ${compact ? 'min-h-6 py-1' : ROW_PAD} ${picked ? PICKED : open ? 'bg-accent' : at ? 'bg-accent/50' : ''} ${PRESS}`
// Pressed, a row takes the open row's highlight at once, in the browser's own next frame: marked by React with the
// note it opens, the mark waited for the note's page to be built (60 to 160ms), and then faded in on top.
const PRESS = 'active:bg-accent'
// The ring is drawn over the tile, not under it, so a picture never hides it.
export const tileClass = (at: boolean, open: boolean, picked: boolean): string =>
  `group/row relative flex h-full w-full flex-col overflow-hidden rounded-lg text-left after:pointer-events-none after:absolute after:inset-0 after:rounded-lg after:ring-inset after:transition-[box-shadow] ${picked ? `${PICKED} after:ring-2 after:ring-[var(--tt-brand-color-400)]` : at ? 'after:ring-2 after:ring-ring' : open ? 'after:ring-2 after:ring-foreground/40' : 'after:ring-1 after:ring-border hover:after:ring-foreground/25 active:after:ring-2 active:after:ring-foreground/40'}`

/**
 * Which pane a note is open in: L, middle or R. Never in the title's line, where a letter pushed that one row's title
 * right of every other (the owner, 7 Dec: "your button and content looks shitty with uneven spacing"): on the corner of
 * the row's tile (`badge`), or at a one-line row's end.
 */
function PaneMark({ id, badge = false }: { id: string; badge?: boolean }): React.JSX.Element | null {
  const mark = usePaneMark(id)
  if (!mark) return null
  const side = mark === 'L' ? 'left' : mark === 'R' ? 'right' : 'middle'
  return (
    <span data-pane-mark={mark} role="img" aria-label={`Open in the ${side} pane`}
      className={`pointer-events-none flex size-4 shrink-0 items-center justify-center rounded-full bg-[var(--tt-brand-color-400)] text-[0.5882rem] leading-none font-semibold mf-on-accent ${badge ? 'absolute -right-1 -bottom-1 z-10 ring-2 ring-background' : ''}`}>
      {mark}
    </span>
  )
}

/** The title's own marks, and its handle on the row under the pointer or the keyboard. */
function Tail({ entry, lit }: { entry: Entry; lit: boolean }): React.JSX.Element {
  return (
    <>
      {entry.marks}
      {/* The handle is for copying and linking, not reading: it shows on the
          row under the pointer or the cursor, in room the title gives up. */}
      {entry.hint && (
        <span
          className={`shrink-0 text-xs text-muted-foreground tabular-nums ${lit ? '' : 'hidden group-hover/row:inline'}`}
        >
          {entry.hint}
        </span>
      )}
    </>
  )
}
const Age = ({ entry }: { entry: Entry }): React.JSX.Element | null => {
  if (!entry.age) return null
  const age = (
    <span {...loud(entry.ageLoud, 'shrink-0 tabular-nums')} style={{ color: entry.ageLoud ? undefined : entry.ageTint }}>
      {entry.age}
    </span>
  )
  return entry.ageEdit ? <>{entry.ageEdit(age)}</> : age
}
/** Whose words it is (the row's voice), as a small dot of its colour at the start of the line under the title. */
const Voice = ({ entry }: { entry: Entry }): React.JSX.Element | null =>
  // Drawn as a circle, not a rounded box: a 6px box on a half pixel was smeared into an oval.
  entry.voice ? <svg aria-hidden data-voice-dot viewBox="0 0 6 6" className="size-1.5 shrink-0"><circle cx="3" cy="3" r="3" fill="var(--voice)" /></svg> : null
const Dot = (): React.JSX.Element => (
  <span aria-hidden className="text-muted-foreground/60">
    ·
  </span>
)

// A question keeps its own row, its words over two lines (`wrap`): the word's row is for a word and its meaning.
const wordRow = (entry: Entry): entry is Entry & { head: NonNullable<Entry['head']> } => !!entry.head && !entry.wrap
/** A grid that holds anything but terms draws its terms as the tiles they stand among: the word card is for a dictionary. */
const plainTerm = (entry: Entry): Entry => (entry.head ? { ...entry, head: undefined } : entry)

function CompactRow({ entry, lit }: { entry: Entry; lit: boolean }): React.JSX.Element {
  if (wordRow(entry))
    return (
      <>
        <span className="private-text flex min-w-0 flex-auto items-baseline gap-2 truncate">
          <span data-head-word className="shrink-0 font-heading text-heading font-semibold">{entry.head.word}</span>
          <Meaning head={entry.head} row className="min-w-0 truncate" />
        </span>
        <Tail entry={entry} lit={lit} />
        <PaneMark id={entry.id} />
        <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground"><Age entry={entry} /></span>
      </>
    )
  return (
    <>
      {entry.lead ? <span aria-hidden className="size-4 shrink-0" /> : <entry.icon className="size-4 shrink-0" style={{ color: entry.tint }} />}
      <span className={`private-text min-w-0 flex-auto truncate ${entry.done ? DONE_WORDS : ''}`}><Named entry={entry} /></span>
      <Tags tags={entry.tags} max={2} />
      <Tail entry={entry} lit={lit} />
      <PaneMark id={entry.id} />
      <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
        <Voice entry={entry} />
        <Age entry={entry} />
      </span>
      <End entry={entry} />
    </>
  )
}

function ListRow({ entry, lit }: { entry: Entry; lit: boolean }): React.JSX.Element {
  // Every row leads with its picture or its kind's square: a word without one stood out of the title column, on the
  // list's own edge, in a list where every other row had its square (3 Dec pass, Inbox).
  const tile = entry.bare ? (entry.mark ? <span className="flex h-5 shrink-0 items-center self-start pt-px" style={{ marginTop: '0.375rem' }}>{entry.mark}</span> : null) : entry.lead || entry.blank ? <span aria-hidden className="size-9 shrink-0 self-start" /> : <Lead entry={entry} />
  // The pane it is open in rides on the tile's corner; a row with no tile has it at its end.
  const lead = tile ? <span className="relative flex shrink-0 self-start">{tile}<PaneMark id={entry.id} badge /></span> : null
  if (wordRow(entry))
    return (
      <>
      {lead}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-center gap-2">
          <span data-head-word className={`private-text min-w-0 flex-1 truncate font-heading text-heading font-semibold ${entry.done ? DONE_WORDS : ''}`}>{entry.head.word}</span>
          <Tail entry={entry} lit={lit} />
          {!tile && <PaneMark id={entry.id} />}
        </span>
        <Meaning head={entry.head} row className="truncate" />
        <Under entry={entry} />
      </span>
      </>
    )
  return (
    <>
      {lead}
      <span className={`flex min-w-0 flex-1 flex-col ${entry.mark ? 'gap-1 py-1.5' : 'gap-0.5'}`}>
        <span className="flex items-center gap-2">
          <span
            className={`private-text min-w-0 flex-1 ${entry.wrap ? `${entry.wrap === 3 ? 'line-clamp-3' : 'line-clamp-2'} hyphens-auto [overflow-wrap:break-word]` : 'truncate'} ${entry.done ? DONE_WORDS : ''}`}
            style={entry.ink ? { color: entry.ink } : undefined}
          >
            <Named entry={entry} />
          </span>
          <Tail entry={entry} lit={lit} />
          {!tile && <PaneMark id={entry.id} />}
        </span>
        {entry.answer}
        <Under entry={entry} />
        {entry.bar && <span className="mt-1 block pr-2">{entry.bar}</span>}
      </span>
      <End entry={entry} />
    </>
  )
}

/** A row's quiet end (`Entry.end`): at its right edge, centred, cut to one line, never wider than a third of the row. */
const End = ({ entry }: { entry: Entry }): React.JSX.Element | null =>
  entry.end ? <span data-row-end className="ml-2 flex min-w-0 max-w-[33%] shrink-0 items-center self-center text-xs text-muted-foreground">{entry.end}</span> : null

/**
 * A meaning without its own word again at its start: Wikipedia's opening ("The Byzantine Empire, also known as…",
 * "Heliocentrism is a superseded…") said the headword twice on one row (3 Dec). Only the shown line is trimmed; what
 * was looked up is kept whole. Left as it is when little would remain.
 */
export const meaningShown = (word: string, meaning: string): string => {
  const plain = word.trim().replace(/[?.!]+$/, '')
  if (!plain) return meaning
  const escaped = plain.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const lead = new RegExp(`^(?:(?:the|a|an)\\s+)?${escaped}(?:\\s*\\([^)]*\\))?\\s*(?:,|:|\\bis\\b|\\bwas\\b|\\bare\\b|\\bwere\\b|\\brefers to\\b)\\s*`, 'i')
  const rest = meaning.replace(lead, '')
  return rest === meaning || rest.length < 12 ? meaning : rest.charAt(0).toUpperCase() + rest.slice(1)
}

/** A word's meaning, a quiet line in reading size; still asked, that is said in its place on a word's card. In a list's
 * rows it is left unsaid: "No meaning yet" in italic under row after row was one empty state repeated (3 Dec pass);
 * the list's own Meaning filter (captures-view.tsx) finds them. */
const Meaning = ({ head, className = '', row = false }: { head: NonNullable<Entry['head']>; className?: string; row?: boolean }): React.JSX.Element | null =>
  head.meaning ? (
    <span data-head-meaning className={`private-text text-control text-muted-foreground ${className}`}>{meaningShown(head.word, head.meaning)}</span>
  ) : head.asked && !row ? (
    <span data-head-meaning="asked" className={`text-control text-muted-foreground italic ${className}`}>{head.word.trim().endsWith('?') ? 'No answer yet' : 'No meaning yet'}</span>
  ) : null

/**
 * A word as a card, the way a dictionary sets one: its drawing as a band across the top, set apart from the words
 * so it never sits behind them; the word large and first in the heading face; its meaning a quiet line under it.
 * A long word or a question steps down to the reading size. In the larger grid, where it was met and when, at the foot.
 * Pointed at, the drawing comes up a little and the ring darkens: nothing is said twice.
 */
function WordCard({ entry, head, large }: { entry: Entry; head: NonNullable<Entry['head']>; large: boolean }): React.JSX.Element {
  const cover = useNoteCover(entry.id)
  const long = !large || head.word.length > 14
  return (
    <>
      <span data-word-band aria-hidden className={`relative block w-full shrink-0 overflow-hidden ${large ? 'h-12' : 'h-8'}`}
        style={cover ? undefined : tileTint(entry.tint)}>
        {cover && <GrainFill cover={cover} tint={entry.tint} shade="none" className="opacity-75 transition-opacity duration-150 group-hover/row:opacity-100" />}
      </span>
      <span className={`flex min-h-0 flex-1 flex-col ${large ? 'gap-1 px-3 pt-2.5 pb-3' : 'gap-0.5 px-2.5 pt-2 pb-2.5'}`}>
        <span className="flex items-start gap-1.5">
          <span data-head-word className={`private-text min-w-0 flex-1 font-heading font-semibold text-balance hyphens-auto [overflow-wrap:break-word] ${long ? 'line-clamp-3 text-heading' : 'line-clamp-2 text-lead'}`}>{head.word}</span>
          {entry.marks && <span className="flex shrink-0 items-center gap-1 pt-1">{entry.marks}</span>}
        </span>
        <Meaning head={head} className={`text-pretty ${large ? 'line-clamp-3' : 'line-clamp-2'}`} />
        {large && (head.where || entry.age) && (
          <span className="mt-auto flex min-w-0 items-center gap-1.5 pt-1.5 text-meta text-muted-foreground">
            {head.where && <span className="min-w-0 truncate">{head.where}</span>}
            {head.where && entry.age && <Dot />}
            <Age entry={entry} />
          </span>
        )}
      </span>
    </>
  )
}

/** The quiet line under a title: when, where it came from or who said it, then its tags. */
function Under({ entry }: { entry: Entry }): React.JSX.Element {
  return (
    <span data-row-under="" className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
      <Voice entry={entry} />
      {entry.alert && <span {...loud(entry.alert.kind, 'shrink-0')}>{entry.alert.text}</span>}
      {entry.alert && entry.age && <Dot />}
      <Age entry={entry} />
      {(entry.age || entry.alert) && entry.sub && <Dot />}
      {entry.sub && <span className="min-w-0 truncate">{entry.sub}</span>}
      {entry.tags.length > 0 && (entry.age || entry.sub) && <Dot />}
      {/* Not alone on its line: beside the age and the words quoted, so it keeps the room a tag beside words keeps. */}
      <Tags tags={entry.tags} max={2} />
    </span>
  )
}

/**
 * A group as a tile: a folder tinted in the group's colour holding its first
 * four notes as small pictures, two by two, and under it the group's icon,
 * name and how many it holds. A click opens it in place.
 */
function FolderTile({ entry, large }: { entry: Entry; large: boolean }): React.JSX.Element {
  const folder = entry.folder!
  const tint = folder.color ? `var(--tt-color-text-${folder.color})` : 'var(--foreground)'
  return (
    <>
      <span data-folder="" className={`grid w-full grid-cols-2 grid-rows-2 gap-1 ${large ? 'aspect-[4/3] p-2.5' : 'aspect-square p-1.5'}`}
        style={{ background: `color-mix(in srgb, ${tint} ${folder.color ? 12 : 6}%, var(--accent))` }}>
        {Array.from({ length: 4 }, (_, at) => folder.members[at] ? (
          <Lead key={folder.members[at].id} entry={folder.members[at]} className="size-full rounded-sm shadow-(--mf-shadow-control)" />
        ) : (
          <span key={at} className="rounded-sm border border-dashed border-foreground/10" />
        ))}
      </span>
      {large ? (
        <span className="flex min-w-0 items-center gap-1.5 px-2.5 pt-2 pb-2.5 text-sm">
          <GroupIcon icon={folder.icon} color={folder.color} className="size-4" />
          <span className="min-w-0 flex-1 truncate font-semibold">{entry.title}</span>
          <Count n={folder.count} className="shrink-0 text-xs text-muted-foreground" />
        </span>
      ) : (
        <span className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center gap-1 truncate bg-linear-to-t from-black/70 to-transparent px-2 pt-4 pb-1.5 text-[0.6471rem] font-semibold text-white">
          <span className="min-w-0 flex-1 truncate">{entry.title}</span>
          <Count n={folder.count} />
        </span>
      )}
    </>
  )
}

function SmallTile({ entry, words }: { entry: Entry; words?: string }): React.JSX.Element {
  return (
    <>
      <Cover entry={entry} words={words} large={false} className="aspect-square w-full" />
      {/* A picture's name, pointed at or under the keyboard, over the foot of the tile: whole, on up to three lines, never cut at the tile's edge.
          Only over a picture: a tile of words already says them, and a second copy over the first read as neither. */}
      <span
        data-tile-name
        className={`private-text pointer-events-none absolute inset-x-0 bottom-0 line-clamp-3 hidden bg-linear-to-t from-black/75 via-black/55 to-transparent px-2 pt-5 pb-1.5 text-[0.6471rem] leading-snug font-medium hyphens-auto [overflow-wrap:break-word] text-white opacity-0 transition-opacity duration-150 [.tile-pic+&]:block group-hover/row:opacity-100 group-data-[cursor]/row:opacity-100`}
      >
        <Named entry={entry} />
        {/* An answered question's answer, under its name, in the same caption. */}
        {entry.answer && <span data-tile-answer className="mt-0.5 block font-normal text-white [&_*]:!text-white">{entry.answer}</span>}
      </span>
    </>
  )
}

function GridTile({ entry, words }: { entry: Entry; words?: string }): React.JSX.Element {
  return (
    <>
      <Cover entry={entry} words={words} large className="aspect-[4/3] w-full" />
      <span className="flex min-w-0 flex-col gap-0.5 px-2.5 pt-2 pb-2.5">
        <span className="flex items-center gap-1.5 text-sm">
          {/* Cut short in a narrow tile, its whole name in a tip; shown whole, no tip at all. */}
          <Tip label={entry.private ? '' : entry.title || entry.line || 'New note'}>
            <span data-tile-title className="private-text min-w-0 flex-1 truncate font-medium">
              <Named entry={entry} />
            </span>
          </Tip>
          {entry.marks}
        </span>
        <Under entry={entry} />
      </span>
    </>
  )
}

/**
 * The keys a grid adds to the list's own: ← and → along a row, ↑ ↓ j k a
 * row at a time, staying in the same column. Taken before the list's own
 * handler, which then leaves the key alone.
 */
function GridKeys({
  on,
  lines,
  cursor,
  onCursor
}: {
  on: boolean
  lines: Line[]
  cursor: number
  onCursor?: (index: number) => void
}): null {
  const latest = useRef({ lines, cursor })
  latest.current = { lines, cursor }
  // Split, only the pane in front answers keys.
  const here = useListHere()
  useEffect(() => {
    if (!on || !onCursor) return
    const onKey = (event: KeyboardEvent): void => {
      if (!here()) return
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || typing())
        return
      const { lines, cursor } = latest.current
      const count = lines.reduce((n, one) => n + one.entries.length, 0)
      if (!count) return
      // G and g g: the last note, and the first.
      const end = listEnd(event)
      if (end) return void (event.preventDefault(), onCursor(end === 'last' ? count - 1 : 0))
      const down = event.key === 'ArrowDown' || event.key === 'j'
      const up = event.key === 'ArrowUp' || event.key === 'k'
      const side = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
      if (!down && !up && !side) return
      // In columns, ↑ ↓ walk the reading order, down a column and on to the next: the list's own keys.
      const columns = lines.some((one) => one.step)
      if (columns && !side) return
      event.preventDefault()
      if (cursor < 0) return onCursor(0)
      const row = lines.findIndex((one) => placeOn(one, cursor) >= 0)
      // ← → to the row level with it in the next column, where there is one.
      if (columns) {
        if (row < 0) return
        const at = placeOn(lines[row], cursor) + side
        if (lines[row].entries[at]) onCursor(lines[row].start + at * (lines[row].step ?? 1))
        return
      }
      if (side) return onCursor(Math.max(0, Math.min(count - 1, cursor + side)))
      const next = lines[row + (down ? 1 : -1)]
      if (next) onCursor(next.start + Math.min(cursor - lines[row].start, next.entries.length - 1))
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [on, onCursor])
  return null
}

/**
 * The list folded to a rail, Spotify's collapsed library: a square for each
 * note (its picture, or its kind), its name when pointed at, and at the top
 * the way back to the whole list. j and k still move through it.
 */
export function NoteRail({
  entries,
  cursor,
  selected,
  onPick,
  onShow,
  label = 'Show the list'
}: {
  entries: Entry[]
  cursor: number
  selected?: string
  onPick: (id: string) => void
  onShow: () => void
  label?: string
}): React.JSX.Element {
  return (
    <div data-chrome className="mf-rail hidden w-14 shrink-0 flex-col items-center @[56rem]/page:flex">
      <div className="flex h-10 w-full shrink-0 items-center justify-center border-b">
        <Tip label={label}>
          <button
            type="button"
            onClick={() => (chime('slide'), onShow())}
            className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <PanelLeftOpen className="size-4" />
          </button>
        </Tip>
      </div>
      <div className="min-h-0 w-full flex-1 overflow-y-auto px-1.5 py-2 [scrollbar-width:none]">
        <VirtualList items={entries} keyOf={(one) => one.id} cursor={cursor} estimate={46}>
          {(entry, index) => {
            const face = (
              <button
                type="button"
                data-row
                data-id={entry.id}
                data-cursor={index === cursor || undefined}
                data-private={entry.private ? '' : undefined}
                data-open={entry.id === selected ? '' : undefined}
                data-set-aside={entry.dim ? '' : undefined}
                onClick={(event) =>
                  event.metaKey ? (canSplit() ? openNewTab(entry.type, entry.id) : openApart(entry.type, entry.id)) : onPick(entry.id)
                }
                className={`flex w-full items-center justify-center rounded-lg p-1 ring-inset transition-[box-shadow,background-color] hover:bg-accent/60 ${PRESS} ${index === cursor ? 'ring-2 ring-ring' : entry.id === selected ? 'bg-accent' : ''}`}
              >
                {/* Never a private note's name: names show in a screen share. */}
                <Tip label={entry.private ? 'Private' : entry.title || entry.line || 'New note'}>
                  <span className="flex">
                    <Lead entry={entry} />
                  </span>
                </Tip>
              </button>
            )
            const menu = menuOf(entry)
            return menu ? <RowMenu items={menu}>{face}</RowMenu> : face
          }}
        </VirtualList>
      </div>
    </div>
  )
}

/**
 * Search in this list, for the list spread over the page: the words narrow
 * what is shown as you type. Escape empties it and gives the keys back to the
 * list; ↓ or Enter go to the first match.
 */
export function ListSearch({
  value,
  onChange,
  onDone,
  onStep,
  placeholder,
  className = 'w-56',
  fold = false
}: {
  value: string
  onChange: (value: string) => void
  onDone: () => void
  /** Given, ↑ and ↓ move through the list without leaving the field, and ↵ is `onDone`. */
  onStep?: (by: 1 | -1) => void
  placeholder: string
  className?: string
  /**
   * Where the bar is short of room (its line under 46rem: a small window, or a list kept narrow beside an open item), the field folds to its magnifier, as Finder's and Mail's do:
   * a click or ⌘F opens it, gliding wider, and it stays open while it holds words. Never squeezed to "Fi".
   */
  fold?: boolean | 'always'
}): React.JSX.Element {
  const box = useRef<HTMLLabelElement>(null)
  useEffect(() => {
    if (!fold) return
    const onKey = (event: KeyboardEvent): void => {
      if (!event.metaKey || event.shiftKey || event.altKey || event.ctrlKey || event.code !== 'KeyF') return
      const field = box.current?.querySelector('input')
      const at = document.activeElement
      // Only in its own pane, and never over a note's own find (an editor or a field has the keys).
      if (!field || field.offsetParent === null || (at && at !== document.body && (at as HTMLElement).closest('[contenteditable=true], input, textarea'))) return
      const pane = box.current!.closest('[data-pane]')
      if (pane && at && at !== document.body && !pane.contains(at)) return
      event.preventDefault()
      field.focus()
      field.select()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [fold])
  // Folded by the width of the line it sits on (the page's header, a `line` container, ui.tsx Page), under 696px between its edges (736 with them):
  // a list beside an open item is short of room too. Read by the style itself, so a field is drawn folded from its first
  // frame: measured once it was laid out, it came in open and then glided shut (qa/no-flash.mjs "open:task", 41px).
  return (
    // 'always': a list's toolbar, where the search is its magnifier until clicked (or ⌘F). The magnifier stays at the
    // field's right end, so it never slides out from under the pointer as the field opens to its left.
    // Opened, it is as wide as its words ask (a letter's width each, a little over, and room for the magnifier), up to
    // 18rem: a fixed 12rem cut "Find by note, name or words" to "Find by note, name or wor", with no "…" (13 Dec frames).
    <label ref={box} data-list-search={fold === 'always' ? 'icon' : fold ? 'fold' : ''} data-typed={value ? '' : undefined}
      style={{ '--search-fit': `min(18rem, calc(${[...placeholder].length}ch + 2.5rem))` } as React.CSSProperties}
      className={fold === 'always'
        ? 'flex h-7 w-7 min-w-7 max-w-full flex-row-reverse cursor-pointer items-center gap-1.5 rounded-md px-[0.4375rem] text-control text-muted-foreground transition-[width,background-color] duration-200 ease-in-out hover:bg-accent/60 hover:text-foreground focus-within:w-[max(12rem,var(--search-fit))] focus-within:bg-accent focus-within:text-foreground data-[typed]:w-[max(12rem,var(--search-fit))] data-[typed]:bg-accent/60 motion-reduce:transition-none'
        : `flex h-7 ${className} max-w-full items-center gap-1.5 rounded-md bg-accent/60 px-2 text-control text-muted-foreground focus-within:bg-accent focus-within:text-foreground ${fold ? 'cursor-pointer transition-[width] duration-200 ease-in-out @max-[696px]/line:w-7 @max-[696px]/line:px-[0.4375rem] @max-[696px]/line:focus-within:w-[max(10rem,var(--search-fit))] @max-[696px]/line:data-[typed]:w-[max(10rem,var(--search-fit))] [&:not(:focus-within)]:hover:bg-accent' : ''}`}>
      <SearchIcon aria-hidden className="size-3.5 shrink-0" />
      <input
        aria-label={placeholder}
        value={value}
        placeholder={placeholder}
        spellCheck={false}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            event.stopPropagation()
            onChange('')
            event.currentTarget.blur()
          }
          if (onStep && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
            event.preventDefault()
            event.stopPropagation()
            onStep(event.key === 'ArrowDown' ? 1 : -1)
          } else if (onStep && event.key === 'Enter') {
            event.preventDefault()
            event.stopPropagation()
            onDone()
          } else if (event.key === 'ArrowDown' || event.key === 'Enter') {
            event.preventDefault()
            event.currentTarget.blur()
            onDone()
          }
        }}
        // No width of its own (an input's is about 20 letters): the field is as wide as its box, which gives way to
        // the icons beside it in a narrow pane, never past the pane's edge (the owner, 12 Dec, "Search in haligtree" cut off).
        className="w-0 min-w-0 flex-1 truncate bg-transparent text-foreground outline-none placeholder:text-muted-foreground"
      />
      {value && (
        <button
          type="button"
          aria-label="Clear the search"
          onClick={() => onChange('')}
          className="rounded-sm text-muted-foreground hover:text-foreground"
        >
          <X className="size-3.5" />
        </button>
      )}
    </label>
  )
}

/**
 * Whether a row's name has every word typed; `author:le guin` (a property's
 * name, a colon, its value) asks the row's properties instead (property-words.ts).
 */
export const matches = (title: string, query: string, fields?: string | Record<string, unknown> | null): boolean => {
  let own: Record<string, unknown> = {}
  try { own = typeof fields === 'string' ? JSON.parse(fields) ?? {} : fields ?? {} } catch { own = {} }
  const { filters, rest } = propertyFilters(query.toLowerCase().split(/\s+/).filter(Boolean), Object.keys(own))
  const said = title.toLowerCase()
  return rest.every((word) => said.includes(word)) && passes(own, filters)
}

/** An entry's name; with none of its own, its first line in muted ink, never a bare “Untitled” when there are words. */
const Named = ({ entry }: { entry: Entry }): React.JSX.Element =>
  entry.title ? <AppNamed id={entry.id} text={entry.title} /> : entry.line ? <span data-untitled className="text-muted-foreground">{entry.line}</span> : <span className="text-muted-foreground">New note</span>

/**
 * The top of the panel beside the spread-out list: the note's picture (or its
 * tile), its name and its line, and the way into it.
 */
export function Peek({
  entry,
  table,
  onOpen,
  children
}: {
  entry: Entry
  table: NoteTable
  onOpen: () => void
  children?: ReactNode
}): React.JSX.Element {
  const glance = useLive(() => notes.glance(table), {} as Record<string, string>, [table])
  return (
    <aside
      data-chrome
      className="hidden w-72 shrink-0 flex-col overflow-y-auto border-l @[48rem]/page:flex"
      data-private={entry.private ? '' : undefined}
    >
      <div className="flex flex-col gap-2 p-4 pb-2">
        <Cover
          entry={entry}
          words={glance[entry.id]}
          large
          className="aspect-[4/3] w-full rounded-lg"
        />
        <div className="private-text mt-1 text-body font-semibold leading-snug">
          <Named entry={entry} />
        </div>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          {entry.alert && <span {...loud(entry.alert.kind)}>{entry.alert.text}</span>}
          <Age entry={entry} />
          {entry.sub && <span>{entry.sub}</span>}
          <Tags tags={entry.tags} max={4} alone />
        </div>
        <Tip label="Open it  ↵">
          <button
            type="button"
            onClick={onOpen}
            className="mt-1 h-8 rounded-md bg-accent text-control font-medium text-foreground hover:bg-accent/70"
          >
            Open
          </button>
        </Tip>
      </div>
      {children}
    </aside>
  )
}

/**
 * The list's own width, beside a note: spread it over the page (the note set
 * aside until you ask for it back), or fold it to a rail of pictures. A list
 * on its own fills the page already, so it has neither. Spread, the one way
 * back is “Show the note”, while there is a note to show.
 */
export function PaneButtons({
  pane,
  onPane,
  open,
  back
}: {
  pane: Pane
  onPane: (pane: Pane) => void
  /** A note is open beside the list. */
  open: boolean
  /** Spread, a note set aside to come back to. */
  back: boolean
}): React.JSX.Element | null {
  const to = (next: Pane, cue: 'slide' | 'fold'): void => {
    chime(cue)
    // The keys go back to the list, not this button, which then moves away.
    ;(document.activeElement as HTMLElement | null)?.blur()
    onPane(next)
  }
  if (pane === 'wide')
    return back ? <Act group="pane" words={false} icon={Minimize2} label="Show the note" data-pane-toggle="note" onSelect={() => to('list', 'fold')} /> : null
  if (!open) return null
  return (
    <>
      <Act group="pane" words={false} icon={PanelLeftClose} label="Fold the list to pictures" onSelect={() => to('rail', 'fold')} />
      <Act group="pane" words={false} icon={Maximize2} label="Show the list wide" data-pane-toggle="wide" onSelect={() => to('wide', 'slide')} />
    </>
  )
}

