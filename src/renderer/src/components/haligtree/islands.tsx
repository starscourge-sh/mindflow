import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'

import { chime } from '@/lib/sound'
import { num } from '../../../../main/dates'
import { Rolling } from './ui'
import { MORE_STEP } from './show-more'

/** How many of a kind show before "Show 12 more". */
const ISLAND_FEW = 5

/** One island's state, as the list draws it. */
export type IslandState = {
  /** How many it holds in all, not only those showing. */
  total: number
  folded: boolean
  /** All of it showing, past the first few. */
  whole: boolean
  /** `quiet` (true) when it opens on its own, for a step that lands past what shows (the step makes the sound). */
  onFold: (quiet?: unknown) => void
  /** The next lot under it: a kind of thousands opens a page at a time, never all at once. */
  onWhole: (quiet?: unknown) => void
  /** Back to the first few. */
  onFewer: () => void
  /** Open and long enough to hold its row at `at`, quietly: the row open beside the list is never out of sight. */
  onShow: (at: number) => void
}

/**
 * A grouped list drawn as islands, one a kind: each folds, shows its newest
 * few, and says how many more wait under it. Folds and "Show more" are kept
 * per list (`key`), so the Inbox and the box each keep their own. It gives
 * back only the rows that show, so the arrow keys and the cursor see what you
 * see; ⌘A and "Select all" take the groups as they came, the whole list.
 */
export function useIslands(key: string, on: boolean): <T>(groups: [string, T[]][], sought?: string) => { groups: [string, T[]][]; islands?: Record<string, IslandState> } {
  const store = `islands:${key}`
  type Kept = { folded: string[]; whole: string[]; more?: Record<string, number> }
  const read = (): Kept => {
    try {
      return { folded: [], whole: [], ...JSON.parse(localStorage.getItem(store) ?? '{}') }
    } catch {
      return { folded: [], whole: [] }
    }
  }
  const [kept, setKept] = useState(read)
  const save = (next: Kept): void => {
    setKept(next)
    try {
      localStorage.setItem(store, JSON.stringify(next))
    } catch {
      // Applied, not kept.
    }
  }
  const flip = (list: string[], name: string): string[] => (list.includes(name) ? list.filter((one) => one !== name) : [...list, name])
  // While words are typed in the list's search, every island holding a match stands open, as Tasks unfolds a task to show
  // its matching subtask: a folded kind kept its one match out of sight under typed words (the owner, 9 Dec: "we need to
  // hunt down all such and similar bugs"). Folded again during that search, it stays folded for those words only; the
  // folds you keep come back as the search is cleared.
  const [searchFolds, setSearchFolds] = useState<{ words: string; folded: string[] }>({ words: '', folded: [] })
  return <T,>(groups: [string, T[]][], sought?: string): { groups: [string, T[]][]; islands?: Record<string, IslandState> } => {
    // One unnamed group is a plain list, not an island.
    if (!on || (groups.length === 1 && !groups[0][0])) return { groups }
    const islands: Record<string, IslandState> = {}
    // An empty kind is left out.
    const shown = groups.filter(([, list]) => list.length > 0).map(([name, list]) => {
      const words = sought?.trim() ?? ''
      const foldedNow = words ? (searchFolds.words === words ? searchFolds.folded : []) : null
      const folded = foldedNow ? foldedNow.includes(name) : kept.folded.includes(name)
      // How many show: the first few, and a lot more for each "Show more" (one kept "whole" before this counts as one).
      const count = kept.more?.[name] ?? (kept.whole.includes(name) ? ISLAND_FEW + MORE_STEP : ISLAND_FEW)
      const whole = count >= list.length
      const set = (to: number): void => save({ ...kept, whole: kept.whole.filter((one) => one !== name), more: { ...kept.more, [name]: to } })
      islands[name] = {
        total: list.length,
        folded,
        whole,
        onFold: (quiet) => (quiet === true || chime(folded ? 'open' : 'fold'), foldedNow ? setSearchFolds({ words, folded: flip(foldedNow, name) }) : save({ ...kept, folded: flip(kept.folded, name) })),
        onWhole: (quiet) => (quiet === true || chime('open'), set(count + MORE_STEP)),
        onFewer: () => (chime('fold'), set(ISLAND_FEW)),
        onShow: (at) => save({ ...kept, folded: kept.folded.filter((one) => one !== name), whole: kept.whole.filter((one) => one !== name), more: { ...kept.more, [name]: at < count ? count : ISLAND_FEW + Math.ceil((at + 1 - ISLAND_FEW) / MORE_STEP) * MORE_STEP } })
      }
      return [name, folded ? [] : list.slice(0, count)] as [string, T[]]
    })
    return { groups: shown, islands }
  }
}

/**
 * The row open beside a list shows in it, however it was opened (a link, ⌘K,
 * Back, the stepper): its island unfolded and opened past "Show more", without
 * a sound of its own, as Finder shows a file in its folder. Once for each row
 * opened, so folding its island again afterwards stays folded. `groups` are
 * the whole list, `shown` what the islands let show.
 */
export function useShowOpen(id: string | null | undefined, groups: [string, { id: string }[]][], shown: { id: string }[], islands?: Record<string, IslandState>): void {
  useReveal(id, shown.some((one) => one.id === id), () => {
    for (const [name, list] of groups) {
      const at = list.findIndex((one) => one.id === id)
      if (at >= 0 && islands?.[name]) return (islands[name].onShow(at), true)
    }
    return false
  })
}

/**
 * The same for any list: `shows` whether the open one's row is drawn, and
 * `reveal` opens whatever hides it (a folded group, a folder card), saying
 * whether it found it. Once for each row opened.
 */
export function useReveal(id: string | null | undefined, shows: boolean, reveal: () => boolean): void {
  const done = useRef<string | null>(null)
  useEffect(() => {
    if (!id || done.current === id) return
    if (shows || reveal()) done.current = id
  })
}

/** The top of an island: its name and how many, and the fold. */
function IslandHead({ name, island, icon, extra, unit, uncounted, plain }: { name: string; island: IslandState; /** Where the group is not a capture's kind (a Gem, an Article). */ icon?: ReactNode; extra?: ReactNode; /** What it counts, said after the number ("39 cards"). */ unit?: [string, string]; /** One thing, not a list (your thoughts, a day): no number beside its name. */ uncounted?: boolean; plain?: boolean }): React.JSX.Element {
  // A plain section's head is Notion's: small quiet words, no icon; the fold shows on hover, or while folded.
  if (plain) return (
    <button type="button" data-island-head={name} data-total={island.total} aria-expanded={!island.folded} onClick={island.onFold}
      className="group/head flex h-7 w-full items-center gap-1.5 rounded-md px-2 text-left text-xs font-medium text-muted-foreground transition-colors hover:text-foreground">
      <span className="min-w-0 truncate">{name}</span>
      {!uncounted && <span className="shrink-0 font-normal tabular-nums text-muted-foreground"><Rolling text={island.total} /></span>}
      <ChevronRight aria-hidden className={`ml-auto size-3.5 shrink-0 transition-[rotate,opacity] duration-150 ease-(--mf-ease) ${island.folded ? '' : 'rotate-90 opacity-0 group-hover/head:opacity-100 group-focus-visible/head:opacity-100'}`} />
    </button>
  )
  // A kind's group is named, not iconned: each row under it already wears the kind's icon (the owner, 5 Dec: "the label
  // also showing the icon seems a bit much"). A head given its own icon (Queue's, the calendar's) keeps it.
  return (
    <button type="button" data-island-head={name} data-total={island.total} aria-expanded={!island.folded} onClick={island.onFold}
      className="group/head flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-control font-semibold text-foreground transition-colors hover:bg-accent/50">
      {icon}
      <span className="min-w-0 truncate">{name}</span>
      {!uncounted && <span className="shrink-0 font-normal text-muted-foreground tabular-nums">{unit && <span aria-hidden>· </span>}<Rolling text={island.total} />{unit && ` ${island.total === 1 ? unit[0] : unit[1]}`}</span>}
      {extra && <span className="ml-auto flex shrink-0 items-center">{extra}</span>}
      <ChevronRight aria-hidden className={`${extra ? '' : 'ml-auto '} size-3.5 shrink-0 text-muted-foreground transition-transform duration-150 ease-(--mf-ease) group-hover/head:text-foreground ${island.folded ? '' : 'rotate-90'}`} />
    </button>
  )
}

/** "Show 12 more" under an island's first few (a hundred at a time, for a kind of thousands), or "Show fewer" once it is whole. */
function IslandMore({ island, shown }: { island: IslandState; shown: number }): React.JSX.Element | null {
  const more = island.total - shown
  if (!island.whole && more <= 0) return null
  if (island.whole && island.total <= ISLAND_FEW) return null
  const next = Math.min(more, MORE_STEP)
  return (
    <button type="button" data-island-more onClick={island.whole ? island.onFewer : island.onWhole}
      className="mt-0.5 flex w-full items-center gap-1.5 rounded-md px-2 py-1 text-left text-control font-medium text-(--mf-muted-strong) transition-colors hover:bg-accent/50 hover:text-foreground">
      {island.whole ? 'Show fewer' : `Show ${num(next)} more`}
      {!island.whole && more > next && <span className="font-normal text-muted-foreground">of {num(more)}</span>}
    </button>
  )
}

/** One island whole: its head, then its rows in a rounded panel, as the details sidebar draws its groups. */
export function IslandBox({ name, island, shown, icon, extra, unit, uncounted, plain, children }: { name: string; island: IslandState; shown: number; icon?: ReactNode; /** Drawn at the head's end, before the fold: All cards' due-ahead strip. */ extra?: ReactNode; /** What it counts, one and many ("card", "cards"). */ unit?: [string, string]; /** One thing, not a list: no number in its head. */ uncounted?: boolean; /** A plain section, as Notion's ⌘K lists: a quiet head and the rows on the page, no box round them. */ plain?: boolean; children: ReactNode }): React.JSX.Element {
  if (plain) return (
    <section data-island={name} data-plain className="mt-3 first:mt-0">
      <IslandHead name={name} island={island} unit={unit} uncounted={uncounted} plain />
      {!island.folded && <div>{children}<IslandMore island={island} shown={shown} /></div>}
    </section>
  )
  return (
    // The head and its box apart by the app's 8px (DESIGN.md, inset): set flush, the box read as part of the head's row.
    <section data-island={name} className="mt-2 flex flex-col gap-2 first:mt-0">
      <IslandHead name={name} island={island} icon={icon} extra={extra} unit={unit} uncounted={uncounted} />
      {!island.folded && (
        <div className="mf-island rounded-lg border bg-accent/25 p-1">
          {children}
          <IslandMore island={island} shown={shown} />
        </div>
      )}
    </section>
  )
}

/**
 * One list drawn as an island outside a grouped list (the Calendar's side
 * panels): folded or open, kept between visits under `key`; `more` is its own
 * "Show more" where the list has one.
 */
export function useFold(key: string, more: Partial<Pick<IslandState, 'whole' | 'onWhole' | 'onFewer'>> & { total: number }): IslandState {
  const store = `fold:${key}`
  const [folded, setFolded] = useState(() => {
    try {
      return localStorage.getItem(store) === 'yes'
    } catch {
      return false
    }
  })
  const keep = (on: boolean): void => {
    setFolded(on)
    try {
      localStorage.setItem(store, on ? 'yes' : 'no')
    } catch {
      // Applied, not kept.
    }
  }
  // Shown whole or a few, here unless the caller keeps it: left to a fixed "whole", its "Show fewer" did nothing.
  const [whole, setWhole] = useState(false)
  return {
    total: more.total,
    folded,
    whole: more.whole ?? whole,
    onFold: (quiet) => (quiet === true || chime(folded ? 'open' : 'fold'), keep(!folded)),
    onWhole: more.onWhole ?? (() => (chime('open'), setWhole(true))),
    onFewer: more.onFewer ?? (() => (chime('fold'), setWhole(false))),
    onShow: () => folded && keep(false)
  }
}
