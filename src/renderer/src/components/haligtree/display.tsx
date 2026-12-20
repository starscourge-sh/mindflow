import { byLetter } from '@/lib/headword'
import { byKind } from '@/components/capture-kinds/capture-kind-picker'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AlignJustify, ArrowUpDown, Columns2, Grid3x3, SlidersHorizontal, X } from 'lucide-react'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'

import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Switch } from '@/components/ui/switch'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Count, FoldItem, MenuRows, MoreBelow, Island, PANEL_FIELD, PanelRow, POP_ISLANDS, Rolling, TickBox, Tip, typing } from './ui'
import { Tree, treeOf, type TreeNode } from './branches'
import { chime } from '@/lib/sound'
import { glideWay, spring } from '@/lib/motion'
import { Highlight, useChosen, useFluidHover, Weighted } from './glide'
import SlidersHorizontalIcon from '@/components/ui/sliders-horizontal-icon'
import { AliveIcon } from '@/components/ui/alive-icon'
import { dayjs, daysSince, num, plural } from '../../../../main/dates'
import { useHere } from '@/lib/split'
import { ArrowDown, ArrowUp, Check, ChevronDown, LayoutGrid, List as LayoutList } from '@/components/ui/icons'
import { DROP_LIT } from './sortable'
import { RowMenu, type RowItem } from './row-menu'

/**
 * Display, the way Todoist and Linear do it: one button on a list that holds
 * how it is grouped, how it is ordered, and what it shows. Within one filter
 * any chosen option will do; across filters, all must hold. Each list keeps
 * its own choices, in this browser only: they are how you look, not data.
 */
export type Choice = {
  id: string
  label: string
  /** Drawn beside it in Display's menus, in its tint: a kind's own icon. */
  icon?: React.ComponentType<{ className?: string; style?: React.CSSProperties }>
  /** A colour that means something here: a kind's or a tag's. */
  tint?: string
  /** What choosing it does, pointed at: for a word that does not say it alone. */
  tip?: string
  /** How many it holds, beside its name in quieter ink: a tab's count ("Someday 3"); none at all for nothing, never "Someday 0" (work list 311). */
  count?: number
  /** What it does, on a quiet line under its name in a menu: for a name that does not say it alone ("Islands"). In Sort by, said under the chosen order only. */
  hint?: string
  /**
   * An order's other direction (Newest's Oldest): one row in Sort by, its arrow on the chosen row turning it round,
   * never a second row beside it. Its own id is what the view keeps and its own label what the button says.
   */
  reverse?: { id: string; label: string }
  /** Where it sits when choices nest, top first, ending in its own name (AnKingMed, Step2, Renal, Pharmacology): drawn as a tree, found by any part. */
  path?: string[]
  /** Not listed until searched for: shown only among what typed words find, under a quiet heading of its own (a note's tag among decks). */
  quiet?: boolean
  /** The heading quiet choices are found under: "Tags". */
  quietName?: string
}
/** Every order, each direction its own: for a menu that lists them one a line (a list's right-click "Sort"). */
export const everySort = (sorts: Choice[]): Choice[] => sorts.flatMap((one) => (one.reverse ? [one, { id: one.reverse.id, label: one.reverse.label }] : [one]))
export type Facet<T> = { key: string; label: string; options: Choice[]; test: (item: T, option: string) => boolean }
/** How a list is drawn, from the most rows on screen to the most picture. */
export type Density = 'compact' | 'list' | 'small' | 'grid'
const DENSITIES: { id: Density; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'compact', label: 'Compact', icon: AlignJustify },
  { id: 'list', label: 'List', icon: LayoutList },
  { id: 'small', label: 'Small grid', icon: Grid3x3 },
  { id: 'grid', label: 'Grid', icon: LayoutGrid }
]
/**
 * Questions' lists (Questions, Answered, Looked up, Words) are drawn two ways only: one-line rows in newspaper
 * columns, or the List, each row's picture in a box at its left (the user, 20 Nov: the list they liked, back beside the
 * columns). Columns unless List was chosen; a grid chosen before reads as columns.
 */
export const COLUMNS_OR_LIST = { densities: ['compact', 'list'] as Density[], names: { compact: 'Columns' }, icons: { compact: Columns2 } }
export const columnsOrList = (view: View): Density => (view.density === 'list' ? 'list' : 'compact')
/** The list beside the open note, the whole page, or a thin rail of pictures. */
export type Pane = 'list' | 'wide' | 'rail'
export type View = {
  filter: Record<string, string[]>
  sort: string
  group: string
  density?: Density
  /** The density while the list fills the page: a grid unless you chose otherwise. */
  wideDensity?: Density
  pane?: Pane
  /** Each row's folder at its right edge (Writing, Gems, Questions): on unless turned off. */
  folders?: boolean
  /** A task list's ticked tasks (item 302): leave the list at once (the default), or stay in place, struck, until tomorrow. */
  ticked?: 'leave' | 'stay'
}

/** Whether a list's groups are drawn as islands: grouped by kind, they are; any other way, one list (no switch: cut list #125). */
export const islandsOn = (view: View): boolean => view.group === 'kind'

export function useView(name: string, initial: { sort: string; group: string; filter?: View['filter'] }): [View, (view: View) => void] {
  const key = `view:${name}`
  // A starting filter left out is no filter, never a missing one.
  const start = { ...initial, filter: initial.filter ?? {} }
  const read = (): View => {
    try {
      const kept = { ...start, ...JSON.parse(localStorage.getItem(key) ?? '{}') }
      // Oldest became Oldest untouched, the order things rot in.
      if (kept.sort === 'oldest') kept.sort = 'untouched'
      // The list or cards toggle that Display's View as replaced.
      if (!kept.density && localStorage.getItem(`layout:${name}`) === 'cards') kept.density = 'grid'
      // The date filter's old words, kept from before its spans were renamed, read as the spans they became.
      if (kept.filter?.when) kept.filter = { ...kept.filter, when: kept.filter.when.map((age: string) => OLD_AGES[age] ?? age) }
      return kept
    } catch {
      return start
    }
  }
  const [view, setView] = useState(read)
  // Another list under the same component keeps its own.
  useEffect(() => setView(read()), [name]) // eslint-disable-line react-hooks/exhaustive-deps
  // The same list read elsewhere (Writing's pages in the sidebar, side-writing.tsx) follows a sort chosen here.
  useEffect(() => {
    const heard = (event: Event): void => {
      const { detail } = event as CustomEvent<{ key: string; view: View }>
      if (detail.key === key) setView(detail.view)
    }
    window.addEventListener('haligtree:view', heard)
    return () => window.removeEventListener('haligtree:view', heard)
  }, [key])
  return [
    view,
    (next) => {
      setView(next)
      try {
        localStorage.setItem(key, JSON.stringify(next))
      } catch {
        // Not kept, but still applied.
      }
      window.dispatchEvent(new CustomEvent('haligtree:view', { detail: { key, view: next } }))
    }
  ]
}

/** The list as the view asks: filtered, ordered, then cut into groups. */
/**
 * The choices of a facet still in force: one the list no longer offers (a kind none of its items is now, a tag
 * gone) is let go of, rather than holding the list at "Nothing matches" behind a chip that names nothing here
 * (quick capture's Inbox kept a Task chip on, with no task ever in it). Kept in the saved view, it counts again
 * once the list offers it.
 */
function live<T>(view: View, facet: Facet<T>): string[] {
  return (view.filter[facet.key] ?? []).filter((id) => facet.options.some((one) => one.id === id))
}

export function arrange<T>(
  items: T[],
  view: View,
  facets: Facet<T>[],
  sorts: Record<string, (a: T, b: T) => number>,
  groups: Record<string, (item: T) => string> = {}
): [string, T[]][] {
  const kept = items.filter((item) =>
    facets.every((facet) => {
      const chosen = live(view, facet)
      return !chosen.length || chosen.some((option) => facet.test(item, option))
    })
  )
  const ordered = sorts[view.sort] ? [...kept].sort(sorts[view.sort]) : kept
  const by = groups[view.group]
  if (!by) return [['', ordered]]
  const out = new Map<string, T[]>()
  for (const item of ordered) (out.get(by(item)) ?? out.set(by(item), []).get(by(item))!).push(item)
  // Every one the same kind is no grouping: one island would only frame the list.
  if (view.group === 'kind' && out.size < 2) return [['', ordered]]
  // Kinds in the one order, Note first (kindRank); dates newest first, whatever the sort inside each.
  if (view.group === 'kind') return [...out].sort(([a], [b]) => byKind(a, b))
  if (view.group === 'date') return [...out].sort(([a], [b]) => ageRank(a) - ageRank(b))
  // Letters A to Z whatever the sort inside each, # last. Only where a letter gathers a few: with most letters holding
  // one word, a big "B 1" over each read as more headings than entries (3 Dec critique, Looked up), so the list is one run.
  if (view.group === 'letter') return out.size * 2 > ordered.length ? [['', ordered]] : [...out].sort(([a], [b]) => byLetter(a, b))
  return [...out]
}

/** When a date falls, in the words the date filters and groups use. */
export function period(iso: string | null): string {
  if (!iso) return 'No date'
  // Worked out once a day for each date: a list of 800 captures grouped by date asked it of every row on every draw.
  const today = new Date().toDateString()
  if (periodDay !== today) (periodSeen.clear(), (periodDay = today))
  let said = periodSeen.get(iso)
  if (said === undefined) periodSeen.set(iso, (said = periodOf(iso)))
  return said
}
const periodSeen = new Map<string, string>()
let periodDay = ''
/** Notebook Navigator's headings: today, the last week, the last month, then each year on its own, newest first. */
function periodOf(iso: string): string {
  const days = daysSince(iso)
  if (dayjs(iso).isSame(dayjs(), 'day')) return 'Today'
  return days <= 7 ? 'Previous 7 days' : days <= 30 ? 'Previous 30 days' : String(dayjs(iso).year())
}
const RECENT_AGES = ['Today', 'Previous 7 days', 'Previous 30 days']
const OLD_AGES: Record<string, string> = { 'This week': 'Previous 7 days', 'This month': 'Previous 30 days', 'This year': 'Older' }
/** Date's filter: the three recent spans, and "Older" for every year before them. */
export const AGES: Choice[] = [...RECENT_AGES, 'Older'].map((id) => ({ id, label: id }))
/** Whether a date falls in one of AGES. */
export const inAge = (iso: string | null, age: string): boolean => (age === 'Older' ? /^\d{4}$/.test(period(iso)) : period(iso) === age)
// The recent spans first, then the years, newest first; "No date" last.
const ageRank = (name: string): number => { const at = RECENT_AGES.indexOf(name); return at >= 0 ? at : /^\d{4}$/.test(name) ? RECENT_AGES.length + (9999 - Number(name)) : 1e5 }

/**
 * A row that scrolls sideways: no scrollbar either way, each edge faded only
 * while there is more past it (a sideways swipe moves it along; up and down
 * always scroll the page), and the chosen chip is brought wholly into view, never left cut mid-word.
 */
/**
 * A sideways row's fade, written on the row itself: it lies over a piece partly scrolled out and ends where the first
 * whole one starts (the last whole one, at the right), so it never covers the words of a piece in full view. A set fade
 * lay over "Books 7" and read "ooks 7" (13 Dec), and over the words of a task's length chips. `pieces` picks what the row
 * holds; says which edges have more past them.
 */
export function fadeSides(row: HTMLElement, pieces = '[role=tab], button'): { left: boolean; right: boolean } {
  const box = row.getBoundingClientRect()
  const tabs = [...row.querySelectorAll<HTMLElement>(pieces)].filter((one) => { const host = one.parentElement?.closest('[role=tab], button'); return one.offsetWidth && !(host && row.contains(host)) }).map((one) => one.getBoundingClientRect())
  const firstWhole = tabs.find((one) => one.left >= box.left - 0.5)
  const lastWhole = [...tabs].reverse().find((one) => one.right <= box.right + 0.5)
  const left = row.scrollLeft > 2 ? Math.round(firstWhole ? firstWhole.left - box.left : FADE) : 0
  const right = row.scrollLeft + row.clientWidth < row.scrollWidth - 2 ? Math.round(lastWhole ? box.right - lastWhole.right : FADE) : 0
  const fade = `linear-gradient(to right, ${left ? `transparent, black ${left}px` : 'black, black'}, ${right ? `black calc(100% - ${right}px), transparent` : 'black, black'})`
  row.style.maskImage = fade
  row.style.setProperty('-webkit-mask-image', fade)
  return { left: left > 0, right: right > 0 }
}

export function useSideways(): { ref: (node: HTMLElement | null) => void; style: React.CSSProperties; className: string; /** Whether there is more past each edge. */ edges: { left: boolean; right: boolean } } {
  const [row, setRow] = useState<HTMLElement | null>(null)
  const [edges, setEdges] = useState({ left: false, right: false })
  useEffect(() => {
    if (!row) return
    // The fade lies over a tab partly scrolled out, and ends where the first whole tab starts: a set 1.5rem lay over
    // "Books 7" once the tabs before it had scrolled out, and it read "ooks 7" (reading-everyday, 13 Dec). Written on the
    // row itself as it scrolls, never as state, so a glide redraws no chip.
    const measure = (): void => {
      const now = fadeSides(row)
      setEdges((was) => (was.left === now.left && was.right === now.right ? was : now))
    }
    // Clear of the fade, so the chosen one reads whole.
    const reveal = (): void => {
      const on = row.querySelector<HTMLElement>('[aria-pressed="true"], [role=tab][aria-selected="true"]')
      if (!on) return
      const room = FADE
      const to = on.offsetLeft < row.scrollLeft + room ? on.offsetLeft - room : on.offsetLeft + on.offsetWidth > row.scrollLeft + row.clientWidth - room ? on.offsetLeft + on.offsetWidth - row.clientWidth + room : null
      if (to !== null) row.scrollTo({ left: to, behavior: glideWay() })
    }
    measure()
    reveal()
    const sized = new ResizeObserver(measure)
    sized.observe(row)
    const changed = new MutationObserver((records) => {
      measure()
      if (records.some((record) => record.type === 'attributes')) reveal()
    })
    changed.observe(row, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-pressed', 'aria-selected'] })
    row.addEventListener('scroll', measure, { passive: true })
    return () => {
      sized.disconnect()
      changed.disconnect()
      row.removeEventListener('scroll', measure)
    }
  }, [row])
  return {
    ref: setRow,
    style: NO_STYLE,
    edges,
    className: 'relative flex-nowrap overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&>*]:shrink-0'
  }
}
/** The room a sideways row keeps clear of its fade for the chosen tab, in px. */
const FADE = 24
/** Its fade is written on the row as it scrolls (useSideways): no style of React's to put back over it. */
const NO_STYLE: React.CSSProperties = {}

export function Chips({ options, on, pick, className = '', sideways = false, drops, menuOf, after }: {
  options: readonly Choice[]
  /** A chip's own right-click menu (a collection's “Delete collection”): none for a chip with nothing to offer. */
  menuOf?: (id: string) => RowItem[] | null
  /** Drawn at the row's end, inside it, so it scrolls along with the chips (a "+" that makes another). */
  after?: ReactNode
  /** Chips a dragged row can be dropped on (sortable.tsx's places), by the place each one is. */
  drops?: Partial<Record<string, string>>
  on: (id: string) => boolean
  pick: (id: string) => void
  className?: string
  /** One line that scrolls along, never wrapping under itself. */
  sideways?: boolean
}): React.JSX.Element {
  // Where one chip is chosen at a time, its pill travels to the next one, as
  // the box's tabs do; pointing lights the chip nearest, never the gap.
  const single = options.filter((option) => on(option.id)).length === 1
  const row = useSideways()
  const box = useRef<HTMLDivElement | null>(null)
  const hover = useFluidHover(box, { items: ':scope > button', axis: sideways ? 'x' : 'xy' })
  const chosen = useChosen(box, ':scope > button[aria-pressed="true"]', options.map((option) => on(option.id)).join())
  return (
    <div data-hover-quiet ref={(node) => { box.current = node; if (sideways) row.ref(node) }} {...hover.handlers} style={sideways ? row.style : undefined}
      // Wraps unless it scrolls sideways, whatever a caller adds: a "shrink-0" once dropped the wrap and cut 14 sounds to "O…".
      className={`relative isolate flex gap-x-1 gap-y-0.5 ${sideways ? row.className : 'flex-wrap'} ${className}`}>
      {single && <Highlight chosen={chosen} travel={spring.moderate} className="rounded-full bg-accent" />}
      <Highlight light={hover.light} className="rounded-full bg-accent/50" />
      {options.map((option) => {
        const chip = (
        <Tip key={option.id} label={option.tip ?? ''}>
        <button
          type="button"
          data-chip={option.id}
          // Named plainly: the label is drawn twice over and letter by letter as it rolls.
          aria-label={!option.count ? option.label : `${option.label} ${num(option.count)}`}
          aria-pressed={on(option.id)}
          data-row-drop={drops?.[option.id]}
          onClick={() => {
            chime('tap')
            pick(option.id)
          }}
          className={`rounded-full px-2 py-1 text-xs whitespace-nowrap transition-colors duration-80 ${drops?.[option.id] ? DROP_LIT : ''} ${on(option.id) ? `${single ? '' : 'bg-accent'} text-foreground` : 'text-muted-foreground hover:text-foreground data-[fluid-hover-active]:text-foreground'}`}
        >
          <Weighted on={on(option.id)}><Rolling text={option.label} /></Weighted>
          {!!option.count && <span data-chip-count className="ml-1 text-muted-foreground tabular-nums"><Rolling text={num(option.count)} /></span>}
        </button>
        </Tip>
        )
        const menu = menuOf?.(option.id)
        return menu ? <RowMenu key={option.id} items={menu}>{chip}</RowMenu> : chip
      })}
      {after}
    </div>
  )
}

/** Past this many choices a Display field gets a search at its top: a deck list of hundreds is found by typing, not read. */
const SEARCH_PAST = 12
/** A choice's words for search: its path when it nests (AnKingMed › Step2 › Renal › Pharmacology), else its label. */
const pathOf = (one: Choice): string => (one.path ?? [one.label]).join(' › ')
/** Each typed word found somewhere in it, in any order: "renal pharm" finds AnKingMed › Step2 › Renal › Pharmacology. */
const matches = (words: string[], one: Choice): boolean => {
  const said = pathOf(one).toLowerCase()
  return words.every((word) => said.includes(word))
}
/** A level of nested choices: a name on the way down, the choice there if one is, and what is under it. */
type Level = { key: string; label: string; depth: number; choice?: Choice }
/**
 * Nested choices (each with its `path`) laid out as the tree they are, depth first, A to Z with numbers in order at
 * each level: a level that is only a step on the way (AnKingMed, Step2) is a row too, to fold.
 */
function levelsOf(options: Choice[]): Level[] {
  type Node = { label: string; choice?: Choice; kids: Map<string, Node> }
  const root: Node = { label: '', kids: new Map() }
  for (const one of options) {
    let at = root
    for (const name of one.path ?? [one.label]) {
      const next = at.kids.get(name) ?? { label: name, kids: new Map() }
      at.kids.set(name, next)
      at = next
    }
    at.choice = one
  }
  const out: Level[] = []
  const walk = (node: Node, depth: number, key: string): void => {
    for (const kid of [...node.kids.values()].sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true, sensitivity: 'base' }))) {
      const own = `${key}\u0001${kid.label}`
      out.push({ key: own, label: kid.label, depth, choice: kid.choice })
      walk(kid, depth + 1, own)
    }
  }
  walk(root, 0, '')
  return out
}

/**
 * One setting's control in Display: a field showing what is chosen, opening
 * a menu of the choices with their icons. Ticks for several, one tick for one;
 * a menu of several stays open while you pick. Past a dozen choices its first
 * row is a search, and choices that nest (a deck inside a deck) are drawn as
 * their tree, folded, each name opening on the ones under it.
 */
export function Pick({ options, chosen, many, onPick }: { options: Choice[]; chosen: string[]; many: boolean; onPick: (id: string) => void }): React.JSX.Element {
  const names = options.filter((one) => chosen.includes(one.id)).map((one) => one.label)
  const shown = !names.length ? 'All' : names.length > 2 ? `${num(names.length)} chosen` : names.join(', ')
  const [typed, setTyped] = useState('')
  const [unfolded, setUnfolded] = useState<Set<string>>(new Set())
  const searchable = options.length > SEARCH_PAST
  const words = typed.trim().toLowerCase().split(/\s+/).filter(Boolean)
  // Listed: every choice but the quiet ones, which wait for a search (Deck's note tags: AnKing brings 370 of them).
  const listed = useMemo(() => options.filter((one) => !one.quiet), [options])
  const nested = listed.some((one) => (one.path?.length ?? 0) > 1)
  const levels = useMemo(() => (nested ? treeOf(levelsOf(listed), (one) => one.depth) : []), [nested, listed])
  // Searched, every match on a line of its own with its whole path, so the deep one is found in a few keys; the quiet
  // ones it finds after them, under their own heading.
  const hits = words.length ? options.filter((one) => matches(words, one)) : []
  const found = [...hits.filter((one) => !one.quiet), ...hits.filter((one) => one.quiet)]
  const firstQuiet = found.findIndex((one) => one.quiet)
  const fold = (key: string): void => setUnfolded((was) => {
    const next = new Set(was)
    if (!next.delete(key)) next.add(key)
    chime(next.has(key) ? 'open' : 'fold')
    return next
  })
  const icon = (one: Choice): React.JSX.Element | null => one.icon ? <one.icon className="size-4" style={{ color: one.tint }} /> : one.tint ? <span className="size-2.5 rounded-full shrink-0" style={{ background: one.tint }} /> : null
  const item = (one: Choice, label: ReactNode = one.label, lead: ReactNode = null): React.JSX.Element => {
    const on = chosen.includes(one.id)
    return many ? (
      // A box drawn for every option, ticked or not, so it reads as a
      // list to tick rather than a menu to leave.
      <DropdownMenuItem
        key={one.id}
        role="menuitemcheckbox"
        aria-checked={on}
        data-side-row=""
        onSelect={(event) => {
          event.preventDefault()
          // A box ticked climbs, untick it and it comes back down.
          chime(on ? 'off' : 'on')
          onPick(one.id)
        }}
        className="gap-2 text-control"
      >
        {lead}
        <TickBox on={on} />
        {icon(one)}
        {label}
      </DropdownMenuItem>
    ) : (
      <DropdownMenuItem key={one.id} onSelect={() => {
        chime('tap')
        onPick(one.id)
      }} className="gap-2 text-control">
        <Check className={`size-3.5 self-start mt-0.5 ${on ? '' : 'invisible'} ${one.hint ? '' : 'self-center mt-0'}`} />
        {icon(one)}
        {one.hint ? <span className="flex min-w-0 flex-col"><span>{label}</span><span data-choice-hint className="text-meta text-(--mf-muted-strong)">{one.hint}</span></span> : label}
      </DropdownMenuItem>
    )
  }
  // A level's fold chevron, in the same column at every depth: turned down when open.
  const chevron = (key: string, open: boolean): React.JSX.Element => (
    <button type="button" tabIndex={-1} aria-label={open ? 'Fold' : 'Unfold'} data-pick-fold={open ? 'open' : 'shut'}
      onPointerDown={(event) => event.preventDefault()} onClick={(event) => (event.preventDefault(), event.stopPropagation(), fold(key))}
      className="-ml-1 flex size-4 shrink-0 cursor-pointer items-center justify-center rounded-sm text-muted-foreground hover:text-foreground">
      <ChevronDown className={`size-3.5 transition-transform duration-150 ${open ? '' : '-rotate-90'}`} />
    </button>
  )
  const level = (node: TreeNode<Level>): React.JSX.Element => {
    const { key, label, choice } = node.item
    const open = unfolded.has(key)
    const lead = node.kids.length ? chevron(key, open) : <span aria-hidden className="size-4 shrink-0" />
    if (choice) return <div key={key} data-pick-level={label}>{item(choice, label, lead)}</div>
    // A step on the way down and no choice of its own: pressed, it opens on what is under it.
    return (
      <DropdownMenuItem key={key} data-pick-level={label} data-side-row="" onSelect={(event) => (event.preventDefault(), fold(key))} className="gap-2 text-control">
        {lead}<span className="min-w-0 truncate">{label}</span><span className="ml-auto pl-2 text-meta text-muted-foreground tabular-nums">{num(node.kids.length)}</span>
      </DropdownMenuItem>
    )
  }
  return (
    <DropdownMenu modal={false} onOpenChange={(open) => !open && setTyped('')}>
      <DropdownMenuTrigger asChild>
        <button type="button" className={`${PANEL_FIELD} hover:bg-accent/50 data-[state=open]:border-ring`}>
          <span className={`truncate ${names.length ? 'text-foreground' : 'text-muted-foreground'}`}>{shown}</span>
          <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-(--radix-dropdown-menu-trigger-width) min-w-44 max-w-[min(26rem,90vw)]">
        {searchable && (
          // The menu's first row, as the block menu's search is: typed words narrow the rows at once; ↓ goes into them,
          // Enter ticks the first, and every other key is the field's own, never Radix's jump-to-a-letter.
          <input
            autoFocus
            data-pick-search=""
            type="text"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            placeholder={`Find among ${num(options.length)}…`}
            aria-label="Find a choice"
            spellCheck={false}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                if (found[0]) (chime('on'), onPick(found[0].id))
                return
              }
              if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                const rows = event.currentTarget.closest('[role="menu"]')?.querySelectorAll<HTMLElement>('[role="menuitem"], [role="menuitemcheckbox"]')
                const to = rows?.[event.key === 'ArrowDown' ? 0 : rows.length - 1]
                if (to) (event.preventDefault(), to.focus())
                return
              }
              if (event.key !== 'Escape' && event.key !== 'Tab') event.stopPropagation()
            }}
            className="mb-1 h-8 w-full shrink-0 border-b border-border/60 bg-transparent px-2 text-control text-foreground outline-none placeholder:text-muted-foreground"
          />
        )}
        {words.length
          ? found.length
            ? found.map((one, at) => {
              const row = item(one, <span className="min-w-0">{(one.path ?? [one.label]).map((part, n, all) => n < all.length - 1 ? <span key={n} className="text-muted-foreground">{part} › </span> : <span key={n}>{part}</span>)}</span>)
              return at !== firstQuiet ? row : [
                <p key=":quiet" data-pick-quiet className={`px-2 pt-2 pb-1 text-meta font-medium text-muted-foreground ${at ? 'mt-1 border-t border-border/60' : ''}`}>{options.find((each) => each.quietName)?.quietName ?? 'Others'}</p>,
                row
              ]
            })
            : <p data-pick-none className="px-2 py-1.5 text-control text-foreground">Nothing called “{typed.trim()}”</p>
          : nested
            ? <Tree nodes={levels} here={-1} row={level} open={(node) => unfolded.has(node.item.key)} />
            : listed.map((one) => item(one))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Defined once, out here: made inside Display, every change rebuilt them and closed the open menu. */
// Each section an island, the way Settings groups its rows.
// No count beside a heading and no dot beside a row (20 Nov: "Sort by 1" and "Grouping •" read as a first draft): what
// is chosen is said in each row itself, and "Reset all" under them is there only while something differs from the start.
const Section = ({ title, children }: { title: string; children: ReactNode }): React.JSX.Element => (
  <Island compact name={title} title={title}>
    {children}
  </Island>
)

/**
 * Sort by as a Mac's menu lists it: every row the menu's own height, corners and gliding light (context-menu.tsx
 * MenuScroll's), the tick in a column of its own at the left, the chosen order's name in the chosen weight. An order
 * with two directions is one row: on the chosen one, an arrow at its right end turns it round (Newest to Oldest),
 * and the name says which way it now runs. What the chosen order does that its name does not say (Custom order
 * keeps folders on top) is its quiet second line, never a sentence loose among the rows.
 */
function SortList({ sorts, sort, note, onSort }: { sorts: Choice[]; sort: string; note?: string; onSort: (id: string) => void }): React.JSX.Element {
  const box = useRef<HTMLDivElement | null>(null)
  const ROW = ':scope > [data-sort-row] > [role="menuitemradio"]'
  const hover = useFluidHover(box, { items: ROW, axis: 'y' })
  return (
    <div ref={box} role="menu" aria-label="Sort by" data-hover-quiet {...hover.handlers} className="relative isolate flex flex-col p-1">
      <Highlight light={hover.light} className="rounded-sm bg-accent" />
      {sorts.map((one) => {
        const on = one.id === sort || one.reverse?.id === sort
        const turned = !!one.reverse && one.reverse.id === sort
        const hint = on ? (note ?? one.hint) : undefined
        return (
          <div key={one.id} data-sort-row={one.id} className="relative">
            <button
              type="button"
              role="menuitemradio"
              aria-checked={on}
              data-state={on ? 'checked' : 'unchecked'}
              onClick={() => {
                if (on) return
                chime('tap')
                onSort(one.id)
              }}
              className={`flex min-h-7 w-full cursor-pointer items-center gap-2 rounded-sm py-1 pr-2 pl-1.5 text-left text-control text-foreground ${one.reverse && on ? 'pr-8' : ''}`}
            >
              <span data-menu-tick="" className="grid size-4 shrink-0 place-items-center self-start pt-0.5">{on && <Check className="size-3.5" />}</span>
              <span className="flex min-w-0 flex-1 flex-col">
                <Weighted on={on}>{turned ? one.reverse!.label : one.label}</Weighted>
                {hint && <span data-sort-note className="text-meta leading-snug whitespace-normal text-(--mf-muted-strong)">{hint}</span>}
              </span>
            </button>
            {one.reverse && on && (
              <Tip label={turned ? one.label : one.reverse.label}>
                <button
                  type="button"
                  data-sort-turn
                  aria-label={`Sort ${turned ? one.label : one.reverse.label}`}
                  onClick={() => (chime('tap'), onSort(turned ? one.id : one.reverse!.id))}
                  className="absolute top-1 right-1 grid size-5 cursor-pointer place-items-center rounded-sm text-muted-foreground transition-colors duration-80 hover:text-foreground"
                >
                  {turned ? <ArrowUp className="size-3.5" /> : <ArrowDown className="size-3.5" />}
                </button>
              </Tip>
            )}
          </div>
        )
      })}
    </div>
  )
}

/** A chip's shape, and its look at rest: shared with a chip that is not a filter (a note's place, note-extras.tsx), so every chip is one part. */
export const CHIP = 'flex h-6 shrink-0 items-center gap-1.5 rounded-full border px-2.5 transition-[background-color,border-color,color] duration-80'
export const CHIP_QUIET = 'border-border bg-transparent text-muted-foreground hover:border-foreground/25 hover:text-foreground data-[fluid-hover-active]:border-foreground/25 data-[fluid-hover-active]:text-foreground'

/**
 * A filter chip that says plainly whether it is on: off, a hairline outline
 * on the page; on, filled in the accent with a tick, the outline darkened.
 * Borders on both, since the fills alone are too faint to tell apart. Its
 * mark (a kind's icon or colour) and the tick share one box of one size, the
 * tick in the mark's place while on, so a chip is one width on or off and
 * never shoves the chips beside it out from under the pointer.
 */
export function Chip({ on, onClick, children, addon, mark }: {
  on: boolean; onClick: () => void; children: ReactNode
  /** A choice that belongs to this option, in the same pill after its name: a task's Open, Done or Both. */
  addon?: ReactNode
  /** Its icon or colour dot, before its name. */
  mark?: ReactNode
}): React.JSX.Element {
  const look = on
    ? 'border-[color-mix(in_srgb,var(--tt-brand-color-400)_55%,transparent)] bg-[color-mix(in_srgb,var(--tt-brand-color-400)_18%,transparent)] text-foreground'
    : CHIP_QUIET
  const press = (event: React.MouseEvent<HTMLElement>): void => (onClick(), event.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: glideWay() }))
  const face = (
    <>
      <span className="grid size-3.5 shrink-0 place-items-center">{on ? <Check className="size-3 text-[var(--tt-brand-color-400)]" /> : mark}</span>
      {children}
    </>
  )
  // With a choice of its own: one pill, one outline, two places to press.
  if (addon) return (
    <span data-chip-split className={`flex h-6 shrink-0 items-center rounded-full border transition-[background-color,border-color,color] duration-80 ${look}`}>
      <button type="button" aria-pressed={on} onClick={press} className="mf-hit relative flex h-full items-center gap-1.5 rounded-full pr-1 pl-2.5">{face}</button>
      {addon}
    </span>
  )
  return (
    <button type="button" aria-pressed={on} onClick={press}
      className={`${CHIP} ${look}`}>
      {face}
    </button>
  )
}

/**
 * What the list is filtered by, as chips over it, Spotify's way: each one
 * set shows filled, with one × in front that clears them all, and the kinds
 * the list holds sit beside them a click away. Defaults a list starts with
 * are not shown: they are where it is, not a filter you chose.
 */
export function FilterChips<T>({ view, onChange, facets, defaults = {}, quick = 'kind', className = '', wrap = false, addons = {}, extra }: {
  view: View
  /** A chip of another sort at the row's far right: the Inbox's Graph. */
  extra?: ReactNode
  /** A choice that belongs to one quick option, drawn inside that option's chip. */
  addons?: Record<string, ReactNode>
  onChange: (view: View) => void
  facets: Facet<T>[]
  defaults?: View['filter']
  /** The facet whose options are offered as chips before any is chosen. */
  quick?: string
  className?: string
  /** Onto a second line where they do not fit, rather than one line that scrolls: every kind in sight, none cut in half. */
  wrap?: boolean
}): React.JSX.Element | null {
  const set = facets.flatMap((facet) =>
    live(view, facet).filter((id) => !(defaults[facet.key] ?? []).includes(id)).map((id) => ({ facet, option: facet.options.find((one) => one.id === id)! }))
  )
  const row = useSideways()
  const box = useRef<HTMLDivElement | null>(null)
  const hover = useFluidHover(box, { items: ':scope > button[aria-pressed], :scope > [data-chip-split]', axis: wrap ? 'xy' : 'x' })
  const offered = facets.find((facet) => facet.key === quick)
  // One option alone is no choice, unless it carries one of its own.
  const offers = !!offered && (offered.options.length > 1 || offered.options.some((option) => addons[option.id]))
  if (!set.length && !offers && !extra) return null
  const toggle = (key: string, id: string): void => {
    const list = view.filter[key] ?? []
    chime(list.includes(id) ? 'off' : 'on')
    onChange({ ...view, filter: { ...view.filter, [key]: list.includes(id) ? list.filter((one) => one !== id) : [...list, id] } })
  }
  const icon = (one: Choice): ReactNode => (one.icon ? <one.icon className="size-3.5" style={{ color: one.tint }} /> : one.tint ? <span className="size-2 rounded-full shrink-0" style={{ background: one.tint }} /> : null)
  const chips = (
    // One line that scrolls sideways, fading where there is more, never wrapping under itself.
    // Only a chip itself toggles: a click in the space beside one does nothing (the light's own click-through is left out here).
    <div data-hover-quiet data-filter-chips ref={(node) => { box.current = node; if (!wrap) row.ref(node) }} {...hover.handlers} onClick={undefined} style={wrap ? undefined : row.style} className={`isolate flex min-w-0 items-center gap-1 text-xs ${extra ? 'flex-1 basis-60' : ''} ${wrap ? 'relative flex-wrap gap-y-1' : row.className} ${extra ? '' : className}`}>
      <Highlight light={hover.light} className="rounded-full bg-accent/60" />
      {/* Chosen filters from other facets first; the quick facet's options
          stay in their own order whether on or off, so a click never moves
          the chip out from under the pointer. */}
      {set.filter(({ facet }) => facet.key !== offered?.key).map(({ facet, option }) => (
        <Chip key={`${facet.key}:${option.id}`} on onClick={() => toggle(facet.key, option.id)} mark={icon(option)}>{option.label}</Chip>
      ))}
      {offered && offers && offered.options.map((option) => (
        <Chip key={option.id} on={(view.filter[offered.key] ?? []).includes(option.id) && !(defaults[offered.key] ?? []).includes(option.id)}
          onClick={() => toggle(offered.key, option.id)} addon={addons[option.id]} mark={icon(option)}>{option.label}</Chip>
      ))}
      {/* A chosen chip shows its ✓ and a click takes it off; with two or more on, one × clears them all. */}
      {set.length >= 2 && (
        <Tip label="Clear the filters">
          <button type="button" data-clear-filters aria-label="Clear the filters"
            onClick={() => (chime('off'), onChange({ ...view, filter: Object.fromEntries(facets.map((facet) => [facet.key, defaults[facet.key] ?? []])) }))}
            className="grid size-6 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
            <X className="size-3.5" />
          </button>
        </Tip>
      )}
    </div>
  )
  if (!extra) return chips
  return (
    // A view, not a filter: in its own group at the first line's far end, so it never reads as one more kind, and the
    // kinds wrap under their own group while it stays put. In a narrow list, where beside it they stood one a line
    // (the user, 22 Nov), the kinds keep the whole width and it goes under them, still at the far end.
    <div data-chip-row className={`flex w-full min-w-0 flex-wrap items-start gap-x-3 gap-y-1.5 ${className}`}>
      {chips}
      <span data-chip-row-action className="ml-auto flex shrink-0">{extra}</span>
    </div>
  )
}

/**
 * The Display button and its panel, Spotify's library menu in Haligtree's look:
 * Sort by as a list to tick, then how it is grouped, View as in four sizes,
 * and Filter. The button itself says how the list is ordered and drawn
 * ("Newest" and the view's icon), so it needs no name. A changed setting
 * carries a dot, each section counts its changes, and Reset all puts them
 * back. F opens it from anywhere on the list; 1 to 4 pick a view while open.
 */
const DISPLAY_ASKED = 'haligtree:display'
/** Open the Display of the page in front, from a menu line where it has no button of its own. */
export const openDisplay = (): void => void window.dispatchEvent(new CustomEvent(DISPLAY_ASKED))

export function Display<T>({ view, onChange, facets, sorts: given, groups: offered = [], defaults = {}, compact = false, density, onDensity, densities = DENSITIES.map((one) => one.id), names = {}, icons = {}, folders = false, count, hidden = false, sortNote, items, onOpen, room, addAt, ticked = false, middle }: {
  /** Rows for the line's ⋯ between View as and Display… (a folder's own rows). */
  middle?: React.ReactNode
  /** No button of its own: opened by F, or from a page's ⋯ (openDisplay), as a sheet from the right. */
  hidden?: boolean
  /** Told as it opens and shuts: the one-line pill grows into the box to hold the sheet. */
  onOpen?: (open: boolean) => void
  /** Icon only, where the row beside it needs the room. */
  compact?: boolean
  /** How many the whole list holds, filters aside: with one or none there is nothing to order, so no order is offered or named. */
  count?: number
  view: View
  /** Filters the list starts with: not counted as chosen, and what Reset goes back to. */
  defaults?: View['filter']
  onChange: (view: View) => void
  facets: Facet<T>[]
  /** The whole list, filters aside: given, a filter choice shows only when some item here has it, and a filter only when it splits the list. */
  items?: T[]
  /** The first of each is the list's own default. */
  sorts: Choice[]
  /**
   * Every order name the button may say on this page, its other tabs and views too: the button is as wide as the
   * longest, so switching an order, a tab or a view never moves what sits beside it. Given, the order is named even
   * when there is only one (the Matrix's boxes keep your own order).
   */
  room?: string[]
  /** What the chosen order does with the list's groups, on its own line under the choices. */
  sortNote?: string
  /** Where a new row lands in the list's own order (Tasks' "New tasks go"): offered while that order is chosen. */
  addAt?: { at: 'top' | 'bottom'; manual: string; onPick: (at: 'top' | 'bottom') => void }
  /** A task list: offers "Ticked tasks", leave the list or stay until tomorrow, kept in this list's view. */
  ticked?: boolean
  groups?: Choice[]
  /** How the list is drawn now, and how to change it: offered as View as. */
  density?: Density
  onDensity?: (density: Density) => void
  /** Which views this list can be drawn as, when not all four. */
  densities?: Density[]
  /** A view's own name on this list: All cards calls its grid "Cards". */
  names?: Partial<Record<Density, string>>
  /** A view's own picture on this list, beside its own name: Questions' "Columns". */
  icons?: Partial<Record<Density, React.ComponentType<{ className?: string }>>>
  /** Rows that say their folder: offered "Show folder", kept in the view (`View.folders`). */
  folders?: boolean
}): React.JSX.Element | null {
  const views = DENSITIES.filter((one) => densities.includes(one.id)).map((one) => ({ ...one, label: names[one.id] ?? one.label, icon: icons[one.id] ?? one.icon }))
  const few = count !== undefined && count < 2
  const sorts = few ? [] : given
  const groups = few ? [] : offered
  const [open, setOpen] = useState(false)
  // Where the whole panel cannot fit beside its button (the box, a short
  // window), it comes in as a sheet from the right instead, full height,
  // scrolling inside: never a menu cut off with its last rows out of reach.
  const [sheet, setSheet] = useState(false)
  const openNow = useRef(open)
  openNow.current = open
  const sheetNow = useRef(sheet)
  sheetNow.current = sheet
  const button = useRef<HTMLButtonElement>(null)
  const more = useRef<Element | null>(null)
  const [anchored, setAnchored] = useState(false)
  const sheetBox = useRef<HTMLDivElement>(null)
  // Each opening starts as a popover and measures again: the window may have changed size.
  const show = (next: boolean): void => {
    // Its button out of sight (folded into ⋯ beside an open task), a popover
    // had nothing to sit by and opened in the window's corner: the sheet then.
    if (next) {
      // Behind a list toolbar's ⋯: a popover from the ⋯ itself, as it would from its own button.
      more.current = button.current?.closest('[data-list-more]')?.querySelector('[data-fit-more]') ?? null
      setAnchored(!!more.current)
      setSheet(!more.current && (!button.current?.getClientRects().length || !button.current.offsetParent))
    }
    setOpen(next)
    onOpen?.(next)
  }
  // Split, only the pane in front answers keys.
  const here = useHere()
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (!here()) return
      if (event.key !== 'f' || event.metaKey || event.ctrlKey || event.altKey) return
      // Already taken by what had the keys (a rot card's F tidies it).
      if (typing() || event.defaultPrevented) return
      // Only where its button is on show: quick capture's hidden list opened a Display over the words on a stray F (24 Nov).
      // Behind a list toolbar's ⋯ it is never on show: there, while the toolbar is.
      if (!openNow.current && !button.current?.getClientRects().length && !(button.current?.closest('[data-list-more]') && button.current.closest('header')?.getClientRects().length)) return
      event.preventDefault()
      show(!openNow.current)
    }
    // Asked for from a menu (a page's ⋯), in the pane in front.
    const onAsk = (): void => void (here() && show(true))
    window.addEventListener('keydown', onKey)
    window.addEventListener(DISPLAY_ASKED, onAsk)
    return () => (window.removeEventListener('keydown', onKey), window.removeEventListener(DISPLAY_ASKED, onAsk))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // The room above or below the button, whichever is more, less the gaps Radix keeps.
  const fit = (panel: HTMLElement | null): void => {
    const at = button.current?.getBoundingClientRect()
    if (!panel || !at || sheetNow.current) return
    const room = Math.max(innerHeight - at.bottom, at.top) - 4 - 12 - 4
    if (panel.scrollHeight > room) setSheet(true)
  }
  const same = (key: string): boolean => JSON.stringify([...(view.filter[key] ?? [])].sort()) === JSON.stringify([...(defaults[key] ?? [])].sort())
  const filtered = Object.entries(view.filter).reduce((n, [key, list]) => n + (same(key) ? 0 : Math.max(list.length, 1)), 0)
  const regrouped = groups.length > 1 && view.group !== groups[0].id && groups.some((one) => one.id === view.group)
  const reordered = sorts.length > 1 && view.sort !== sorts[0].id
  const sorted = Number(regrouped) + Number(reordered)
  const active = filtered + sorted
  const toggle = (key: string, id: string): void => {
    const list = view.filter[key] ?? []
    onChange({ ...view, filter: { ...view.filter, [key]: list.includes(id) ? list.filter((one) => one !== id) : [...list, id] } })
  }
  // Given the list, a choice no item here has changes nothing: a page of Words has no "Someone else", Writing no "Forgotten often".
  // A filter whose one choice every item has changes nothing either. A choice picked now always stays, so it can be taken off.
  const picked = (facet: Facet<T>): string[] => view.filter[facet.key] ?? []
  // Worked out once per list and its filters, not on every draw: asking each choice of each filter of 30,000 cards (781
  // decks, every source, each stage and band) took 100 ms, and Display is drawn again with every key typed in the search.
  const shownFacets = useMemo(() => (items ? facets.map((facet) => ({ ...facet, options: facet.options.filter((option) => picked(facet).includes(option.id) || items.some((one) => facet.test(one, option.id))) })) : facets)
    .filter((facet) => facet.options.length > 1 || picked(facet).length > 0 || (!!items && facet.options.length === 1 && !items.every((one) => facet.test(one, facet.options[0].id)))),
  [items, facets, view.filter]) // eslint-disable-line react-hooks/exhaustive-deps
  const sortName = everySort(sorts).find((one) => one.id === view.sort)?.label ?? sorts[0]?.label ?? ''
  const Shown = views.find((one) => one.id === density)?.icon ?? DENSITIES.find((one) => one.id === density)?.icon
  const pickDensity = (next: Density): void => {
    if (next === density) return
    chime('tap')
    onDensity?.(next)
  }
  // 1 to 4 pick a view while it is open, in either shape.
  const onKeyDown = (event: React.KeyboardEvent): void => {
    const at = Number(event.key) - 1
    if (!onDensity || event.metaKey || event.ctrlKey || event.altKey || !views[at]) return
    if ((event.target as Element).closest('input, textarea')) return
    event.preventDefault()
    pickDensity(views[at].id)
  }
  // A choice in one of its menus is inside Display, not a click away.
  const inside = (event: Event): void => void ((event.target as Element | null)?.closest?.('[data-slot="dropdown-menu-content"]') && event.preventDefault())
  // One column of names for the whole panel, across its islands (main.css .mf-panel-names): every picker starts at one edge.
  const panel = (
    <div className="mf-panel-names">
    {(groups.length > 1 || sorts.length > 1) && (
      <Section title="Sort by">
        {sorts.length > 1 && <SortList sorts={sorts} sort={view.sort} note={sortNote} onSort={(sort) => onChange({ ...view, sort })} />}
        {addAt && view.sort === addAt.manual && (
          <PanelRow label="New tasks go">
            <Pick options={[{ id: 'top', label: 'At the top' }, { id: 'bottom', label: 'At the bottom' }]} chosen={[addAt.at]} many={false}
              onPick={(at) => (chime('tap'), addAt.onPick(at as 'top' | 'bottom'))} />
          </PanelRow>
        )}
        {ticked && (
          <PanelRow label="Ticked tasks">
            <Pick options={[{ id: 'leave', label: 'Leave the list' }, { id: 'stay', label: 'Stay until tomorrow', hint: 'Struck through where they were, gone at the day’s turn' }]} chosen={[view.ticked ?? 'leave']} many={false}
              onPick={(as) => (chime('tap'), onChange({ ...view, ticked: as as 'leave' | 'stay' }))} />
          </PanelRow>
        )}
        {groups.length > 1 && (
          <PanelRow label="Grouping">
            <Pick options={groups} chosen={[view.group]} many={false} onPick={(group) => onChange({ ...view, group })} />
          </PanelRow>
        )}
      </Section>
    )}
    {onDensity && (
      <Section title="View as">
        <div className="grid gap-1 p-1" style={{ gridTemplateColumns: `repeat(${views.length}, minmax(0, 1fr))` }}>
          {views.map((one, at) => (
            <Tip key={one.id} label={`${one.label}  ${at + 1}`}>
              <button
                type="button"
                aria-pressed={one.id === density}
                onClick={() => pickDensity(one.id)}
                className={`flex flex-col items-center justify-center gap-1 rounded-md px-0.5 pt-1.5 pb-1 transition-colors ${one.id === density ? 'bg-accent text-foreground' : 'text-muted-foreground hover:bg-accent/50 hover:text-foreground'}`}
              >
                <one.icon className="size-4" />
                {/* Named under its picture: four icons alone were guessed at. */}
                <span className="text-[0.6471rem] leading-none whitespace-nowrap">{one.label}</span>
              </button>
            </Tip>
          ))}
        </div>
        {folders && (
          <PanelRow label="Show folder">
            <Switch data-show-folder aria-label="Show folder" className="justify-self-end" checked={view.folders !== false} onCheckedChange={(on) => (chime(on ? 'on' : 'off'), onChange({ ...view, folders: on }))} />
          </PanelRow>
        )}
      </Section>
    )}
    {shownFacets.length > 0 && (
      <Section title="Filter">
        {shownFacets.map((facet) => (
          <PanelRow key={facet.key} label={facet.label}>
            <Pick options={facet.options} chosen={view.filter[facet.key] ?? []} many onPick={(id) => toggle(facet.key, id)} />
          </PanelRow>
        ))}
      </Section>
    )}
    {active > 0 && (
      <div className="mt-2">
        <button
          type="button"
          onClick={(event) => {
            // The button goes with the changes it undid; the focus stays in the panel.
            chime('undo')
            event.currentTarget.closest<HTMLElement>('[data-slot="popover-content"], [data-slot="sheet-content"]')?.focus()
            onChange({ ...view, filter: { ...defaults }, group: groups[0]?.id ?? view.group, sort: sorts[0]?.id ?? view.sort })
          }}
          className="w-full rounded-md py-2 font-medium text-muted-foreground hover:bg-accent/50 hover:text-foreground"
        >
          Reset all
        </button>
      </div>
    )}
    </div>
  )
  // Nothing to order, filter or draw another way: no button that opens onto nothing.
  if (few && !onDensity && !shownFacets.length && !active) return null
  return (
    <>
    {/* Folded behind the line's ⋯: the order and the view as submenus, the rest of the panel a line away (F). */}
    {!hidden && (
      <MenuRows group="view">
        {sorts.length > 1 && (
          <DropdownMenuSub>
            <DropdownMenuSubTrigger data-fold-sort><ArrowUpDown /><span className="flex-1">Sort</span><span className="text-muted-foreground">{sortName}</span></DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="w-52">
              <DropdownMenuRadioGroup value={view.sort} onValueChange={(id) => id !== view.sort && (chime('tap'), onChange({ ...view, sort: id }))}>
                {/* The orders as words alone, a tick on the one in use (no guessed drawing for "Newest" or "By Back"). */}
                {sorts.map((one) => <DropdownMenuRadioItem key={one.id} value={one.id}><span>{one.label}</span></DropdownMenuRadioItem>)}
              </DropdownMenuRadioGroup>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        )}
        {onDensity && views.length > 1 && (
          <DropdownMenuSub>
            <DropdownMenuSubTrigger data-fold-view>{Shown ? <Shown /> : <LayoutList />}<span className="flex-1">View as</span><span className="text-muted-foreground">{views.find((one) => one.id === density)?.label}</span></DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="w-48">
              <DropdownMenuRadioGroup value={density} onValueChange={(id) => pickDensity(id as Density)}>
                {views.map((one) => <DropdownMenuRadioItem key={one.id} value={one.id}><one.icon />{one.label}</DropdownMenuRadioItem>)}
              </DropdownMenuRadioGroup>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        )}
      </MenuRows>
    )}
    {!hidden && middle}
    {!hidden && (
      <MenuRows group="view">
        <FoldItem icon={SlidersHorizontal} label={filtered ? `Display… (${plural(filtered, 'filter')} on)` : 'Display…'} keys="F" onSelect={() => show(true)} />
      </MenuRows>
    )}
    {!hidden && <Popover open={open && !sheet} onOpenChange={show}>
      {/* The room for the longest order name is kept beside the button, not inside it: the fill hugs the name shown and
          the icon, its right edge never moves, and nothing beside it moves when the order does. */}
      <span data-display-room className="grid justify-items-end">
      {!compact && room && room.map((one) => (
        <span key={one} aria-hidden className="invisible flex h-7 items-center gap-1.5 px-2 text-control whitespace-nowrap [grid-area:1/1]">Sort: {one}<span className="size-3.5" /></span>
      ))}
      {anchored && <PopoverAnchor virtualRef={more} />}
      <Tip label="Display  F">
      <PopoverTrigger asChild>
        <button ref={button} type="button" data-display className={`flex h-7 items-center gap-1.5 rounded-md px-2 text-control whitespace-nowrap transition-colors duration-150 [grid-area:1/1] hover:bg-accent hover:text-foreground motion-reduce:transition-none ${open ? 'bg-accent text-foreground' : ''} ${active ? 'text-foreground' : ''}`}>
          {!compact && (room || sorts.length > 1) && <span className="flex items-center gap-1"><span className="text-muted-foreground">Sort:</span><Rolling by="word" text={sortName} /></span>}
          {filtered > 0 && <Count n={filtered} className="rounded bg-accent px-1 text-xs text-(--mf-muted-strong)" />}
          {Shown ? <Shown className="size-3.5" /> : <AliveIcon icon={SlidersHorizontalIcon} size={14} />}
        </button>
        </PopoverTrigger>
      </Tip>
      </span>
      <PopoverContent
        align="end"
        // Kept 12px clear of the window's edge, rounded corner and all.
        collisionPadding={{ top: 52, right: 12, bottom: 12, left: 12 }}
        tabIndex={-1}
        // Opened, the panel holds the keys, not its first control: a ring on
        // the first sort before you have pressed anything reads as a mistake.
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          ;(event.currentTarget as HTMLElement | null)?.focus()
        }}
        // Closed, the keys go back to the list, not to this button: Enter then opens a note, not the menu again.
        onCloseAutoFocus={(event) => event.preventDefault()}
        onKeyDown={onKeyDown}
        className={`w-72 gap-0 p-2 text-control ${POP_ISLANDS}`}
        ref={fit}
        onInteractOutside={inside}
      >
        {panel}
      </PopoverContent>
    </Popover>}
    <Sheet open={open && sheet} onOpenChange={show}>
      {/* In quick capture it lies over the card at the card's height, scrolling inside (lib/fit-box.ts): the window
          grown for it left the shade hanging below the card over the desktop. */}
      <SheetContent side="right" data-keeps-size className="w-80 max-w-[85vw] gap-0 p-0 text-control sm:max-w-80" tabIndex={-1}
        onCloseAutoFocus={(event) => event.preventDefault()}
        onKeyDown={onKeyDown}
        onInteractOutside={inside}
      >
        <SheetHeader className="border-b p-4">
          <SheetTitle className="text-sm">Display</SheetTitle>
          <SheetDescription className="sr-only">How this list is ordered, grouped, drawn and filtered.</SheetDescription>
        </SheetHeader>
        <div ref={sheetBox} className="mf-more min-h-0 flex-1 overflow-y-auto p-2">{panel}</div>
        <MoreBelow target={sheetBox} />
      </SheetContent>
    </Sheet>
    </>
  )
}
