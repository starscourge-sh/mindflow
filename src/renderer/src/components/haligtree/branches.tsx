import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { motion, useReducedMotion } from 'motion/react'
import { EASE, byKeys } from '@/lib/motion'
import { ROWS_MOVING } from '@/lib/row-folds'

// Drawn in the list's own left padding, so no row moves: the trunk a few px
// left of the rows' edge, each branch curving off it and ending a pixel short of its row, so a lit row's highlight
// never sits over the line (it ran 5px under it).
const TRUNK = -4.5
const BEND = 3.5
const TIP = -1
// The border colour reads as nothing this thin, so a softened muted ink instead.
// The text's own colour, faded: so the lines show on the page, on the dark frame and on any theme alike (a fixed
// grey from the page went missing on the dark frame). Each level is one path, so nothing of it is painted twice:
// faded ink never darkens where its pieces meet.
const QUIET = 'color-mix(in oklab, currentColor 30%, transparent)'

/** One level's lines: a trunk at `x` from `top` down to its last twig, a twig to each row (`y`, ending at `end`). */
type Level = { x: number; top: number; twigs: { y: number; end: number }[] }

/** The level a row belongs to: the nearest Branches above it that draws (a `join`ed one lends its rows to the one around it). */
const ownerOf = (row: HTMLElement): HTMLElement | null => {
  let at = row.parentElement?.closest<HTMLElement>('[data-branches]') ?? null
  while (at && at.dataset.branches === 'join') at = at.parentElement?.closest<HTMLElement>('[data-branches]') ?? null
  return at
}
/** Shown: not folded away under a shut fold (a box of no height) between it and its level. */
const shown = (row: HTMLElement, box: HTMLElement): boolean => {
  if (row.offsetHeight <= 1) return false
  for (let at = row.parentElement; at && at !== box; at = at.parentElement) {
    if (at.offsetHeight < 1 && getComputedStyle(at).display !== 'contents') return false
    // A list's place for the row folding shut (lib/row-folds.ts) read to the fraction: a whole pixel or less is gone. Its
    // height rounded, a place 0.6px tall still counted, and its twig stood in the sliver under the task above, 4px past
    // every row still seen, the last frame of a fold (subtasks probe, item 86).
    if (at.hasAttribute('data-index') && at.getBoundingClientRect().height <= 1) return false
  }
  return true
}
/** In the flow: a row lifted out (the one in the hand) gets no twig. */
const free = (row: HTMLElement): boolean => !/^(fixed|absolute)$/.test(getComputedStyle(row).position)

/** An open group's rows hung off a thin trunk from its heading, a curved branch
 *  to each; given `current`, the way down to that row is lit, and moves with you (a page's contents). The sidebar
 *  gives none: its lit row's own highlight says where you are, and every line there stays the one quiet grey (the
 *  user, 20 Nov: one folder's line in blue beside grey ones).
 *  Each level is ONE drawing, a single path: its trunk and its twigs together, so no piece starts or stops on its own
 *  and twigs leave the trunk exactly (the user, 26 Nov: Writing's trunk stopped and restarted, its pieces never met).
 *  `join`: draws nothing itself; its rows hang off the Branches around it (a level made of several parts, as
 *  Writing's folders, groups and pages are). Rows nested in a flat list (a sub-project, a task's subtask) say whose
 *  they are with `data-twig-of`, their parent `data-twig-id`: they hang off a trunk of the parent's own, from its
 *  `[data-twig-anchor]` (its tick) when it has one. `kids`: only those, no trunk of its own.
 *  Bare, as on the icon rail, just the rows. */
export function Branches({ current = -1, bare, join, kids, rows: deep, reach, trunkAt = 0, className, children }: { current?: number; bare?: boolean; join?: boolean; kids?: boolean; /** Where the rows are, when they sit deeper than its own children (a list that drags); each twig meets the row's first line. */ rows?: string
  /** Each twig runs on to its row's tile (`[data-row-mark]`), meeting its middle, as a folder's pages hang under it on Writing's page. */
  reach?: boolean;
  /** How far right of its usual place the trunk stands, in px: a level whose box starts further left keeps its trunk under its folder. */
  trunkAt?: number; className?: string; children: ReactNode }): React.JSX.Element {
  const T = TRUNK + trunkAt
  const box = useRef<HTMLDivElement>(null)
  // Each level's trunk and twigs, read off the rows themselves, since their heights differ.
  const [levels, setLevels] = useState<Level[]>([])
  const still = useReducedMotion()
  useLayoutEffect(() => {
    const rows = box.current
    if (!rows || join || bare) return
    const measure = (now = false): void => {
      const frame = rows.getBoundingClientRect()
      const mid = (row: HTMLElement): number => {
        const first = row.matches('[data-side-row]') ? row : row.querySelector<HTMLElement>('[data-side-row]') ?? row
        const r = first.getBoundingClientRect()
        const y = r.top - frame.top + (row.dataset.twigTop ? Number(row.dataset.twigTop) : r.height / 2)
        // A row whose place is folding shut (lib/row-folds.ts) is cut off at the place's foot: its twig goes no lower,
        // so the line folds up with what is still seen of the row.
        const place = row.closest<HTMLElement>('[data-index]')
        return Math.round(place && rows.contains(place) ? Math.min(y, place.getBoundingClientRect().bottom - frame.top) : y)
      }
      // Its own rows: those it was told of; else its children, and the children of any joined part, in order.
      // Nothing hidden or lifted out of the flow gets a twig, nor a row's own branches under it (data-no-twig: a
      // folder's subfolders, hung off a trunk of their own).
      const own: HTMLElement[] = []
      const walk = (at: Element): void => {
        for (const row of at.children) {
          if (!(row instanceof HTMLElement) || row.hasAttribute('data-no-twig') || row.hasAttribute('data-twig-of')) continue
          if (row.dataset.branches === 'join' || row.hasAttribute('data-twig-pass') || getComputedStyle(row).display === 'contents') walk(row)
          else if (free(row) && shown(row, rows)) own.push(row)
        }
      }
      if (deep) own.push(...[...rows.querySelectorAll<HTMLElement>(deep)].filter((row) => ownerOf(row) === rows && !row.hasAttribute('data-twig-of') && !rows.contains(row.parentElement?.closest('[data-no-twig]') ?? null) && free(row) && shown(row, rows)))
      else if (!kids) {
        // The sidebar's rows say so (data-side-row): the outermost of them on this level, however deep a list that
        // drags or a joined part holds them. Elsewhere, its children.
        const marked = [...rows.querySelectorAll<HTMLElement>('[data-side-row]')].filter((row) => ownerOf(row) === rows && !rows.contains(row.parentElement?.closest('[data-side-row], [data-twig-of], [data-no-twig]') ?? null) && free(row) && shown(row, rows))
        if (marked.length) own.push(...marked)
        else walk(rows)
      }
      // Reaching, a twig ends a pixel short of the row's own tile, never of a row nested further in; or of a folder's
      // fold standing just before it, the row's next sibling (data-twig-stop).
      const stop = (row: HTMLElement): number => {
        const fold = row.nextElementSibling instanceof HTMLElement && row.nextElementSibling.matches('[data-twig-stop]') ? row.nextElementSibling : undefined
        const tile = reach ? fold ?? [...row.querySelectorAll<HTMLElement>('[data-row-mark]')].find((one) => one.closest('[data-branches]') === rows) : undefined
        return tile ? Math.round(tile.getBoundingClientRect().left - frame.left) + TIP : TIP
      }
      const next: Level[] = own.length ? [{ x: T, top: -2, twigs: own.map((row) => ({ y: mid(row), end: stop(row) })) }] : []
      // Rows nested in a flat list, each set off its parent's own trunk.
      const sets = new Map<string, HTMLElement[]>()
      for (const row of rows.querySelectorAll<HTMLElement>('[data-twig-of]')) {
        if (ownerOf(row) !== rows || !free(row) || !shown(row, rows)) continue
        const of = row.dataset.twigOf!
        ;(sets.get(of) ?? sets.set(of, []).get(of)!).push(row)
      }
      for (const [of, set] of sets) {
        const parent = rows.querySelector<HTMLElement>(`[data-twig-id="${CSS.escape(of)}"]`)
        if (!parent || !shown(parent, rows)) continue
        const anchor = parent.querySelector<HTMLElement>('[data-twig-anchor]')
        const p = (anchor ?? parent).getBoundingClientRect()
        const left = set[0].getBoundingClientRect().left - frame.left
        const x = anchor ? Math.round(p.left + p.width / 2 - frame.left - 0.5) + 0.5 : Math.round(left + TRUNK - 0.5) + 0.5
        next.push({ x, top: Math.round(anchor ? p.bottom - frame.top + 2 : p.bottom - frame.top - 1), twigs: set.map((row) => ({ y: mid(row), end: row.getBoundingClientRect().left - frame.left + TIP })) })
      }
      const keep = (): void => setLevels((before) => (JSON.stringify(before) === JSON.stringify(next) ? before : next))
      // Following a fold, drawn in the frame it was read in: left to React's own time, the lines were drawn a frame or
      // two late, and at a fold's fastest they stood 16px past the rows closing above them (subtasks probe, item 86).
      if (now) flushSync(keep)
      else keep()
    }
    // Read once laid out, never as the list mounts: the size watch tells of it at its first layout, before that
    // frame is painted, when where the rows sit costs nothing to ask. Read at once, it laid the half-built page
    // out there and then (a second pane opening spent a quarter of a second on it).
    const watch = new ResizeObserver(() => measure())
    watch.observe(rows)
    // A row dragged out and back in can leave the list the same height, which
    // a size watch never hears: the twigs stayed where the rows had been.
    // Rows coming, going or being lifted out and set down are heard here, and read once at the next frame for them all.
    let frame = 0
    const moved = new MutationObserver(() => void (frame ||= requestAnimationFrame(() => ((frame = 0), measure()))))
    moved.observe(rows, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class'] })
    // Rows folding or opening in place (lib/row-folds.ts) while the list keeps its height: no size watch hears them, so
    // the lines follow them each frame until the motion says it is over, then once more where they settled.
    let following = 0
    let gliding = 0
    const follow = (): void => { measure(true); following = gliding ? requestAnimationFrame(follow) : 0 }
    const onMoving = (event: Event): void => {
      gliding += 1
      following ||= requestAnimationFrame(follow)
      void (event as CustomEvent<Promise<void>>).detail.then(() => {
        gliding -= 1
        if (!gliding) requestAnimationFrame(() => measure(true))
      })
    }
    rows.addEventListener(ROWS_MOVING, onMoving)
    return () => (watch.disconnect(), moved.disconnect(), cancelAnimationFrame(frame), cancelAnimationFrame(following), (gliding = 0), rows.removeEventListener(ROWS_MOVING, onMoving))
  }, [join, bare, kids, deep, reach, T])
  const twig = (x: number, y: number, end: number): string => `M ${x} ${y - BEND} A ${BEND} ${BEND} 0 0 0 ${x + BEND} ${y} H ${Math.max(end, x + BEND)}`
  // The whole level in one path: its trunk, then each twig starting on it.
  const drawn = (level: Level): string => `M ${level.x} ${level.top} V ${level.twigs[level.twigs.length - 1].y - BEND} ${level.twigs.map((one) => twig(level.x, one.y, one.end)).join(' ')}`
  const line = { fill: 'none', strokeWidth: 1 } as const
  const top = levels[0]?.x === T && levels[0].top === -2 ? levels[0] : null
  return (
    <div ref={box} data-branches={join ? 'join' : ''} className={`relative ${className ?? ''}`}>
      {children}
      {!bare && !join && levels.length > 0 && (
        <svg aria-hidden data-branch-lines="" className="pointer-events-none absolute inset-0 size-full overflow-visible">
          {levels.map((level, k) => (
            <motion.path key={k} data-branch-level="" d={drawn(level)} {...line} stroke={QUIET} strokeLinecap="round"
              initial={still ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: still ? 0 : 0.25, ease: EASE }} />
          ))}
          {/* From the top every time, so moving between pages, the light runs down
              the trunk and round; moved by a key (G and a letter), it is there at once. */}
          {current >= 0 && top && top.twigs.map(({ y, end }, k) => (
            <motion.path key={`lit${k}`} d={`M ${T} -2 V ${y - BEND} A ${BEND} ${BEND} 0 0 0 ${T + BEND} ${y} H ${end}`} {...line} stroke="var(--primary)"
              initial={still ? false : { pathLength: 0 }} animate={{ pathLength: k === current ? 1 : 0 }} transition={{ duration: still || byKeys() ? 0 : 0.2, ease: EASE }} />
          ))}
        </svg>
      )}
    </div>
  )
}

/** An entry of a list that nests, with the entries under it; `at` is its place in the flat list. */
export type TreeNode<T> = { at: number; item: T; kids: TreeNode<T>[] }

/** A flat list, each entry with its depth (or heading level), back into a tree: an entry holds every deeper one after it. */
export function treeOf<T>(items: T[], depth: (item: T) => number): TreeNode<T>[] {
  const top: TreeNode<T>[] = []
  const path: TreeNode<T>[] = []
  items.forEach((item, at) => {
    const node: TreeNode<T> = { at, item, kids: [] }
    while (path.length && depth(path[path.length - 1].item) >= depth(item)) path.pop()
    ;(path.length ? path[path.length - 1].kids : top).push(node)
    path.push(node)
  })
  return top
}

/**
 * A list named by paths ("Step1::Cardio::Arrhythmias") with every parent it names given a row of its own, each right
 * before the rows inside it, so `treeOf` nests it right whether or not the list came with its parents: an Anki deck
 * whose cards are all in its deepest decks came as 400 leaves and was drawn as 400 rows at the top. A parent that came
 * with the list is kept as it came; one made here is `make(path, kids)`, from the rows right inside it (made first).
 */
export function withParents<T>(items: T[], pathOf: (item: T) => string, make: (path: string, kids: T[]) => T, sep = '::'): T[] {
  const byPath = new Map(items.map((item) => [pathOf(item), item]))
  const kidsOf = new Map<string, string[]>()
  const tops: string[] = []
  const place = (path: string): void => {
    const cut = path.lastIndexOf(sep)
    const up = cut > 0 ? path.slice(0, cut) : null
    const list = up === null ? tops : kidsOf.get(up)
    if (list) return void (list.includes(path) || list.push(path))
    kidsOf.set(up!, [path])
    place(up!)
  }
  for (const path of byPath.keys()) {
    if (!kidsOf.has(path)) kidsOf.set(path, [])
    place(path)
  }
  const out: T[] = []
  const walk = (path: string): T => {
    const at = out.length
    out.push(undefined as T)
    const kids = (kidsOf.get(path) ?? []).sort((a, b) => a.localeCompare(b)).map(walk)
    const item = byPath.get(path) ?? make(path, kids)
    out[at] = item
    return item
  }
  tops.sort((a, b) => a.localeCompare(b)).forEach(walk)
  return out
}

const holds = <T,>(node: TreeNode<T>, at: number): boolean => node.at === at || node.kids.some((one) => holds(one, at))

/**
 * A whole tree drawn the one way the app draws nesting: each level its own
 * Branches, stepped in under the row above it, the way down to the entry at
 * `here` lit. `open` says whether an entry's own are showing (all, if not given).
 */
export function Tree<T>({ nodes, here, row, open, className }: { nodes: TreeNode<T>[]; here: number; row: (node: TreeNode<T>) => ReactNode; open?: (node: TreeNode<T>) => boolean; className?: string }): React.JSX.Element {
  return (
    <Branches current={nodes.findIndex((one) => holds(one, here))} className={className}>
      {nodes.flatMap((node) => [
        row(node),
        node.kids.length > 0 && (open?.(node) ?? true) && (
          <div key={`${node.at}:in`} data-no-twig="">
            <Tree nodes={node.kids} here={here} row={row} open={open} className={className} />
          </div>
        )
      ])}
    </Branches>
  )
}
