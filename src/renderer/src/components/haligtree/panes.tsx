import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { LayoutGroup, motion } from 'motion/react'

import '@/assets/split.css'
import { byKeys, EASE, glideWay, growFrom, still } from '@/lib/motion'
import { takeLanding } from './split-drop'
import { edgeProps, holdPages, type Edge } from '@/lib/edge'
import { PANE_GAP, PANE_MIN, PaneContext, PaneWidthContext, panesFit, type PaneWidth } from '@/lib/split'
import { jumpTo } from './ui'
import { placedHere } from '@/lib/note-place'
import { TabRow, type TabActions, type TabGroup, type TabShown } from './tab-row'
import { PaneFoot } from './blur-edge'
import type { Scrolled } from '@/lib/nav'

/** What the main window needs of a pane to keep Back exact: how its page is scrolled. */
export type PaneApi = { scrolled: () => Scrolled }
/** A pane as drawn: its tabs, the one open, and that tab's page. `at` names the step on show: when it changes, the page's scroll is put back. */
type PaneShown = { key: string; tabs: TabShown[]; active: string; at: string; scroll?: Scrolled; width?: PaneWidth; node: ReactNode }

// A page's rows, each named by what it stands for: a list's row by its id, Home's cards by what they open, a task, a day.
const NAMES = ['data-id', 'data-drag-open', 'data-task-id', 'data-day']
const ROWS = NAMES.map((name) => `[${name}]`).join(', ')
/** The row at a box's top edge (the first whose bottom is below it), named as `attribute=value`, and how far below the edge it starts. Rows run down the page in order, so halved, not walked: a long list reads a dozen rows, never all. */
const rowAtTop = (box: Element): [string, number] | null => {
  const rows = box.querySelectorAll(ROWS)
  const edge = box.getBoundingClientRect().top
  let low = 0
  let high = rows.length
  while (low < high) {
    const mid = (low + high) >> 1
    if (rows[mid].getBoundingClientRect().bottom > edge + 1) high = mid
    else low = mid + 1
  }
  const row = rows[low]
  const name = row && NAMES.find((one) => row.hasAttribute(one))
  return row && name ? [`${name}=${row.getAttribute(name)}`, Math.round(row.getBoundingClientRect().top - edge)] : null
}
/**
 * A box put back where it was: its row at the same distance under its top edge, or, the row not drawn (yet), the same
 * scroll. A row drawn twice (Home shows a card in more than one part) is the one nearest where it was.
 */
const putBack = (box: HTMLElement, top: number, row?: string, at?: number): void => {
  const split = row?.indexOf('=') ?? -1
  const all = row && split > 0 ? box.querySelectorAll(`[${row.slice(0, split)}="${CSS.escape(row.slice(split + 1))}"]`) : []
  const edge = box.getBoundingClientRect().top - box.scrollTop
  const place = (one: Element): number => one.getBoundingClientRect().top - edge - (at ?? 0)
  let want = top
  for (let i = 0; i < all.length; i++) {
    const one = place(all[i])
    if (i === 0 || Math.abs(one - top) < Math.abs(want - top)) want = one
  }
  if (Math.abs(box.scrollTop - want) > 1) jumpTo(box, want)
}

// Whether the last thing pressed was Tab: only then does focus arriving in a
// pane bring it to the front. A menu closing hands the focus back to the row
// it opened from, and that must never pull the wrong pane forward.
let tabbed = false
addEventListener('keydown', (event) => void (tabbed = event.key === 'Tab'), true)
addEventListener('pointerdown', () => void (tabbed = false), true)

const MIN = PANE_MIN
const GAP = PANE_GAP

/** A box's place in the page, as the child index at each level down. */
// The old page held over the new one while it loads (data-page-held) is not counted: it put the new page one place
// on, and Back scrolled the held page instead, so Home showed at its top and jumped a moment later.
const kids = (at: Element): Element[] => [...at.children].filter((one) => !one.hasAttribute('data-page-held'))
// A box among siblings that come and go (the Calendar's Day, Week and Month layers) says its own name (data-place-key),
// counted by it, never by its place: by place, the Month's scroll was put on the Week drawn first in that slot, and the
// Month, put back at the Week's scroll, showed January 1900 and pushed a step of its own (back-nav journey, 3 Dec).
const pathTo = (root: Element, node: Element): string => {
  const steps: string[] = []
  for (let at: Element | null = node; at && at !== root; at = at.parentElement) {
    const named = at.getAttribute('data-place-key')
    steps.unshift(named !== null ? `#${named}` : String(at.parentElement ? kids(at.parentElement).indexOf(at) : 0))
  }
  return steps.join('.')
}
const atPath = (root: Element, path: string): Element | null =>
  path.split('.').reduce<Element | null>((at, step) => (!at ? null
    : step.startsWith('#') ? kids(at).find((one) => one.getAttribute('data-place-key') === step.slice(1)) ?? null
    : kids(at)[Number(step)] ?? null), root)

/**
 * The main window's page, split into panes side by side. Each is a card like
 * the page always was, under its own row of tabs; the one in front is raised
 * and the others dim a touch. Dividers between them drag to resize, and a
 * double-click shares the room equally again. In a window too narrow for two,
 * only the pane in front is on show, with every pane's tabs in its row: choosing
 * a tab of another brings that pane forward, nothing closed, nothing lost.
 */
export function SplitPanes({ panes, front, sizes, onSizes, onFront, onWidth, apis, actions, lead, tail, title, corner }: {
  /** The window's own controls on the first pane's tab row, before its tabs (the sidebar's button), and on the last's, after them (sound, New): one row at the window's top, as Dia has. */
  lead?: ReactNode
  tail?: ReactNode
  /** With the sidebar on the right: the window's top-right corner, over the sidebar, where the last row's own buttons and `tail` go (tab-row.tsx). */
  corner?: HTMLElement | null
  /** The open note's name once scrolled: every pane's tab row keeps room for it, the front one shows it (tab-row.tsx). */
  title?: ReactNode
  panes: PaneShown[]
  front: string
  sizes: number[]
  onSizes: (sizes: number[]) => void
  onFront: (key: string) => void
  onWidth: (key: string, width: PaneWidth) => void
  apis: RefObject<Map<string, PaneApi>>
  actions: TabActions
}): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  const [room, setRoom] = useState(0)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const watch = new ResizeObserver(() => setRoom(el.clientWidth))
    watch.observe(el)
    setRoom(el.clientWidth)
    return () => watch.disconnect()
  }, [])
  const split = panes.length > 1
  // Too narrow for even two: one on show, carrying every pane's tabs. Room for two but
  // not for all: each keeps its least width and the row scrolls sideways, so
  // no pane is ever dropped for want of room (an ultrawide holds them all).
  const turns = split && !panesFit(2, room)
  const scrolls = split && !turns && !panesFit(panes.length, room)
  // Held while a divider is dragged, so only this draws, not every page.
  const [dragged, setDragged] = useState<number[] | null>(null)
  const shares = dragged ?? (sizes.length === panes.length ? sizes : panes.map(() => 1 / panes.length))
  const widthOf = (): number => (box.current?.clientWidth ?? 1) - GAP * (panes.length - 1)
  /** The divider after pane `index`: it takes from one what it gives the other, drawn into the middle of the two. */
  const divider = (index: number): Edge => {
    const pair = shares[index] + shares[index + 1]
    const at = (left: number): number[] => shares.map((one, i) => (i === index ? left : i === index + 1 ? pair - left : one))
    return {
      label: 'Drag to resize, double-click to share equally',
      now: () => shares[index],
      range: () => { const least = Math.min(MIN / widthOf(), 0.45); return [least, pair - least] },
      home: () => pair / 2,
      onHome: even,
      unit: widthOf,
      onStart: () => {
        const letGo = box.current ? holdPages(box.current) : undefined
        return () => (setDragged(null), letGo?.())
      },
      onMove: (left) => setDragged(at(left)),
      onKeep: (left) => (setDragged(null), onSizes(at(left)))
    }
  }
  const even = (): void => onSizes(panes.map(() => 1 / panes.length))
  // Each pane's place as last laid out, kept by its own size watch (PaneFrame): a pane gone, the ones left glide out to
  // their new room. They are laid out once at their new width and their edge sweeps out to it (a clip), never a width
  // eased frame by frame, which rewrapped every line on the way.
  // The closed one is gone at once; the one left then fills the room quickly, fast at first and settling (an ease out):
  // an ease in and out at 320 ms felt slow and unnatural (the owner, 16 Dec: "maybe snap split out, Then glide quickly").
  const FILL_EASE = 'cubic-bezier(0.16, 1, 0.3, 1)'
  const places = useRef(new Map<string, { left: number; right: number }>())
  const keys = panes.map((one) => one.key).join(' ')
  const count = useRef(panes.length)
  // Where each pane and its first tab stand, read from the page still on screen as the render that closes one runs:
  // the size watch's places are only read when a pane's size changes, and a pane that moved without one kept an old
  // place, so the one left was laid out at its new room at once, its tab leaping across with no ride (18 Dec, the
  // owner's setup: the tab went from 1155 to 338 in one frame).
  const leaving = useRef<Map<string, { left: number; right: number; tab?: number }> | null>(null)
  if (panes.length < count.current && !leaving.current) {
    leaving.current = new Map([...(box.current?.querySelectorAll<HTMLElement>(':scope > [data-pane]') ?? [])].map((pane) => {
      const at = pane.getBoundingClientRect()
      return [pane.dataset.pane ?? '', { left: at.left, right: at.right, tab: pane.querySelector('[data-tab]')?.getBoundingClientRect().left }]
    }))
  }
  useLayoutEffect(() => {
    const fewer = panes.length < count.current
    count.current = panes.length
    const read = leaving.current
    leaving.current = null
    // By keys too (⌘W): Dia's split fills its room however it was closed (the owner, 16 Dec: "nope, i dont feel it").
    if (!fewer || still()) return
    for (const pane of box.current?.querySelectorAll<HTMLElement>(':scope > [data-pane]') ?? []) {
      const was = read?.get(pane.dataset.pane ?? '') ?? places.current.get(pane.dataset.pane ?? '')
      const now = pane.getBoundingClientRect()
      if (!was || (was.left - now.left < 1 && now.right - was.right < 1)) continue
      const from = `inset(0px ${Math.max(0, now.right - was.right)}px 0px ${Math.max(0, was.left - now.left)}px round 0.75rem)`
      pane.animate([{ clipPath: from }, { clipPath: 'inset(0px 0px 0px 0px round 0.75rem)' }], { duration: 200, easing: FILL_EASE })
      // What it holds glides with it, as Dia's split fills the room a closed one left (the owner, 16 Dec): laid out at
      // its new width at once, the tabs would wait unseen under the sweep at the far edge and the words leap to the new
      // middle. Instead the tab row rides its edge, and the page's words slide from the old middle to the new.
      const edge = was.left - now.left
      const middle = (was.left + was.right) / 2 - (now.left + now.right) / 2
      const ride = (el: Element, by: number): void => void (Math.abs(by) >= 1 && el.animate([{ transform: `translateX(${by}px)` }, { transform: 'translateX(0px)' }], { duration: 200, easing: FILL_EASE }))
      // The tab row rides from where its first tab stood, measured: the first pane's row also takes the window's own
      // buttons in front of its tabs, so the pane's edge alone is not where its tab was.
      const tabWas: number | undefined = read?.get(pane.dataset.pane ?? '')?.tab
      const tabNow = pane.querySelector('[data-tab]')?.getBoundingClientRect().left
      for (const part of pane.children) {
        if (!part.hasAttribute('data-pane-card')) ride(part, tabWas !== undefined && tabNow !== undefined && part.querySelector('[data-tab]') ? tabWas - tabNow : edge)
        else for (const inner of part.children) ride(inner, middle)
      }
    }
  }, [keys]) // eslint-disable-line react-hooks/exhaustive-deps
  // The side with the keys stands whole in a row that scrolls: one just opened, turned to by a key, or pressed while part
  // of it was out of sight. Pressed, it waits for the let-go, so nothing slips from under the pointer. The window made
  // narrower takes it along at once, as its edge does.
  const roomWas = useRef(room)
  useEffect(() => {
    const row = box.current
    const resized = roomWas.current !== room
    roomWas.current = room
    if (!scrolls || !row) return
    const show = (): void => {
      const pane = row.querySelector<HTMLElement>(':scope > [data-pane-front]')
      if (!pane) return
      const [most, least] = [pane.offsetLeft, pane.offsetLeft + pane.offsetWidth - row.clientWidth]
      const left = Math.max(least, Math.min(most, row.scrollLeft))
      if (Math.abs(left - row.scrollLeft) >= 1) row.scrollTo({ left, behavior: resized ? 'instant' : glideWay() })
    }
    if (!row.matches(':active')) return show()
    window.addEventListener('pointerup', show, { once: true })
    return () => window.removeEventListener('pointerup', show)
  }, [front, keys, scrolls, room])
  const groupOf = (pane: PaneShown): TabGroup => ({ pane: pane.key, tabs: pane.tabs, active: pane.active, front: pane.key === front })
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div ref={box} data-split-area data-split-scrolls={scrolls ? '' : undefined} className={`relative flex min-h-0 min-w-0 flex-1 ${scrolls ? 'overflow-x-auto overscroll-x-contain' : ''}`}>
        {panes.map((pane, index) => (
            <PaneFrame key={pane.key} pane={pane} apis={apis} places={places} split={split} front={pane.key === front} hidden={turns && pane.key !== front}
              least={scrolls} groups={turns && pane.key === front ? panes.map(groupOf) : [groupOf(pane)]} actions={actions}
              lead={turns || index === 0 ? lead : undefined} title={title} tail={turns || index === panes.length - 1 ? tail : undefined} corner={(turns ? pane.key === front : index === panes.length - 1) ? corner : undefined}
              share={turns ? 1 : shares[index]} held={!!dragged || turns} onFront={onFront} onWidth={onWidth} divider={!turns && index > 0 ? (
                <div {...edgeProps(divider(index - 1))} data-pane-divider
                  className="group/divider relative -mr-px w-2 shrink-0 cursor-col-resize touch-none outline-none" style={{ width: GAP }}>
                  <span className="absolute inset-y-4 left-1/2 w-[3px] -translate-x-1/2 rounded-full bg-foreground/0 transition-colors duration-150 group-hover/divider:bg-foreground/15 group-focus-visible/divider:bg-foreground/25 group-active/divider:bg-foreground/25" />
                </div>
              ) : null} />
          ))}
      </div>
    </div>
  )
}

/**
 * One pane: the page card, which keeps how its page was scrolled for Back,
 * and comes to the front when pointed at, or tabbed into.
 */
function PaneFrame({ pane, apis, places, split, front, hidden, least, groups, actions, share, divider, onFront, onWidth, lead, tail, title, corner }: {
  lead?: ReactNode
  corner?: HTMLElement | null
  title?: ReactNode
  tail?: ReactNode
  pane: PaneShown
  apis: RefObject<Map<string, PaneApi>>
  places: RefObject<Map<string, { left: number; right: number }>>
  split: boolean
  front: boolean
  hidden: boolean
  /** The row scrolls sideways: this pane keeps its least width rather than being squeezed. */
  least?: boolean
  /** The tabs its row carries: its own, or every pane's while only one is on show. */
  groups: TabGroup[]
  actions: TabActions
  share: number
  /** A divider is in the hand, or only one pane is on show. Every share now follows at once, so this no longer changes anything. */
  held: boolean
  divider: ReactNode
  onFront: (key: string) => void
  onWidth: (key: string, width: PaneWidth) => void
}): React.JSX.Element {
  const pageRef = useRef<HTMLDivElement>(null)
  // Each box as last scrolled, since a page that has just opened another
  // note has already reset the box it showed in. Read once, then let go.
  // Kept by place, so a box swapped for the next note's still counts.
  // With the box it was heard from, to tell a box still there from one swapped for the next note's.
  // The row at its top too, read as it scrolls (the page is laid out then), never as it is left.
  type Heard = { top: number; row?: [string, number]; width?: number }
  // `next`: the box as the next step draws it (a note opening beside the list moves and narrows it). The step being
  // left is read once the next one has begun to draw, so it is given the box as it was; `next` is the following step's.
  type Next = Heard & { path: string }
  const seen = useRef(new Map<string, { box: Element; next?: Next } & Heard>())
  // Heard since the last step was read: only these stand in for a box since swapped.
  const heard = useRef(new Map<string, Heard>())
  useEffect(() => {
    const root = pageRef.current
    const onScroll = (event: Event): void => {
      if (!root || !(event.target instanceof Element)) return
      // A note's own scroller is not kept here: its place is a block, kept and put back by lib/note-place.ts alone.
      // (Kept here too, by distance, Back to a long note was put back twice over, and every scroll event of a
      // note paid for the walk up the page that finds its box's path.)
      if (placedHere(event.target)) return
      hear(event.target, pathTo(root, event.target))
    }
    const read = (box: Element): Heard => ({ top: box.scrollTop, row: rowAtTop(box) ?? undefined, width: box.clientWidth })
    // Scrolled: where it is now is what you see, under this step's look.
    const hear = (box: Element, path: string): void => {
      const now = read(box)
      for (const [key, one] of seen.current) if (one.box === box && key !== path) seen.current.delete(key)
      seen.current.set(path, { box, ...now })
      heard.current.set(path, now)
      // Its rows can move with no scroll (rows above measured, a group folding): heard again when what it holds changes size.
      if (!boxes.has(box)) (boxes.add(box), sizes.observe(box), box.firstElementChild && sizes.observe(box.firstElementChild))
    }
    const boxes = new WeakSet<Element>()
    // After layout, so the rows are read where they are drawn; not while the page is being put back (that holds the row it had).
    const sizes = new ResizeObserver((entries) => {
      if (!root || root.dataset.placing !== undefined) return
      for (const { target } of entries) {
        const box = boxes.has(target) ? target : target.parentElement
        const found = box && [...seen.current].find(([, one]) => one.box === box)
        if (!box || !found || !root.contains(box)) continue
        const [key, entry] = found
        const path = pathTo(root, box)
        const latest = entry.next ?? { ...entry, path: key }
        // Moved or made narrower or wider: the next step's look, kept apart until the step on show is read.
        if (entry.next || path !== latest.path || box.clientWidth !== latest.width) entry.next = { ...read(box), path }
        // Only its rows moved inside it: the same look, read again.
        else hear(box, key)
      }
    })
    root?.addEventListener('scroll', onScroll, true)
    return () => (root?.removeEventListener('scroll', onScroll, true), sizes.disconnect())
  }, [])
  const landing = useRef<Scrolled | null>(null)
  const api: PaneApi = {
    scrolled: () => {
      const root = pageRef.current
      if (!root) return []
      // Only what has scrolled since the pane was made (every scroll is heard
      // above), as last heard: the page is never read here. Asked as a note
      // opens, reading a box's scrollTop made the browser lay out the whole
      // new note early, 20 to 28ms before its words could show.
      const tops: Scrolled = []
      const after: [string, { box: Element } & Heard][] = []
      for (const [path, last] of [...seen.current]) {
        // A box swapped for the next note's: the last one heard since the last step is where it was, or nothing.
        // A box still in the page is given as this step showed it, even if the next step has begun to move it.
        const was = root.contains(last.box) ? last : heard.current.get(path)
        if (was && was.top > 0) tops.push(was.row ? [path, was.top, ...was.row] : [path, was.top])
        else seen.current.delete(path)
        // From now on the box is as the next step draws it.
        if (last.next) (seen.current.delete(path), after.push([last.next.path, { box: last.box, top: last.next.top, row: last.next.row, width: last.next.width }]))
      }
      for (const [path, one] of after) seen.current.set(path, one)
      heard.current.clear()
      // Left while still held where it was put back (nothing pressed since): where it was put, its row and all.
      const going = landing.current ?? []
      return [...tops.filter(([path]) => !going.some(([one]) => one === path)), ...going]
    }
  }
  apis.current.set(pane.key, api)
  // Set again whenever it starts, not only while drawing: React's development
  // checks stop and start every effect, and a pane only taken off would have
  // no way to keep its scroll until it next drew.
  useEffect(() => {
    apis.current.set(pane.key, api)
    return () => void apis.current.delete(pane.key)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // Put back where the page was scrolled: each box by the row at its top. Held there, not by frames or a
  // timer but as the page changes (rows drawn, anything above growing or shrinking: a fold, "Show more", a
  // list filling late, the window resized), until you scroll or press something yourself, or the step changes.
  useLayoutEffect(() => {
    const want = pane.scroll
    const root = pageRef.current
    // A step returned to keeps every box where it was, and a box it does not name was at its top: held there too, an
    // empty list included. Left unheld, a box the next step had scrolled (the same list, scrolled to another row) kept
    // that scroll, or a long list brought its open row "into view" by rows it had only guessed the size of, and Back
    // landed 114px down (back-nav, 25 Nov). A step never left yet has no list at all, and its list places its open row.
    if (!want || !root) return
    // The boxes scrolled since this step was left: every box heard that it does not name.
    const tops = [...seen.current].filter(([path]) => !want.some(([one]) => one === path)).map(([, one]) => one.box)
    // The page being left, still up until the next one's reads are in (page-swap.tsx), is never moved: its own scroller was
    // sent to its top there, so a book jumped to the top of its page and stood so until Home came (the owner, 16 Dec: "flash
    // the page, and then went back"), and that top was then kept as the place to come back to.
    const leaving = (box: Element): boolean => !!box.closest('[data-page-held]')
    const place = (): void => {
      const named = want.map(([path]) => atPath(root, path))
      for (const box of tops) if (box instanceof HTMLElement && !named.includes(box) && root.contains(box) && !leaving(box) && !placedHere(box) && box.scrollTop > 1) jumpTo(box, 0)
      for (const [path, top, row, at] of want) {
        const box = atPath(root, path)
        // A note's own scroller (a step kept before it was left alone, or another box's path now leading to it): not this one's to move.
        if (box instanceof HTMLElement && !leaving(box) && !placedHere(box)) putBack(box, top, row, at)
      }
    }
    const grows = new ResizeObserver(place)
    const watched = new Set<Element>()
    // Each box held and what it holds: its size changing is the page growing or shrinking around the row.
    const watch = (): void => {
      for (const [path] of want) {
        const box = atPath(root, path)
        for (const one of box ? [box, ...box.children] : []) if (!watched.has(one)) (watched.add(one), grows.observe(one))
      }
    }
    const changed = new MutationObserver(() => (watch(), place()))
    // Moved by anything but you while held (a long list keeping its own place as rows above it are measured,
    // ui.tsx): put back by the row again. Your own scroll starts with a wheel, a press or a key, which let go first.
    const moved = (): void => place()
    // Marked while held, so a list does not also bring its open row into view (ui.tsx showRow): the place kept is
    // where you were, the open row on screen with it if it was, and Back's own ruling, never a second scroll after.
    const letGo = (): void => {
      landing.current = null
      grows.disconnect()
      changed.disconnect()
      root.removeEventListener('scroll', moved, true)
      delete root.dataset.placing
    }
    // Let go by your own wheel, press or key while still held: each box is read again as it stands now, its row at the top
    // and all. Heard while it was being put back, a box kept the row at its top from a moment the page above it had not
    // yet grown (Home's cards filling in), so the next Back put that row back and landed 116px down (back-nav, 25 Nov).
    const release = (): void => {
      if (landing.current === want) for (const [path] of want) {
        const box = atPath(root, path)
        if (!box || placedHere(box)) continue
        const now = { top: box.scrollTop, row: rowAtTop(box) ?? undefined, width: box.clientWidth }
        seen.current.set(path, { box, ...now })
        heard.current.set(path, now)
      }
      letGo()
    }
    landing.current = want
    root.dataset.placing = ''
    watch()
    place()
    // Rows drawn or taken away, and anything that grows by its style (a group unfolding, a row measured).
    changed.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] })
    root.addEventListener('scroll', moved, true)
    root.addEventListener('wheel', release, { passive: true, capture: true })
    root.addEventListener('pointerdown', release, true)
    window.addEventListener('keydown', release, true)
    return () => {
      letGo()
      root.removeEventListener('wheel', release, true)
      root.removeEventListener('pointerdown', release, true)
      window.removeEventListener('keydown', release, true)
    }
  }, [pane.at])
  const width = useMemo(() => ({ width: pane.width, set: (next: PaneWidth) => onWidth(pane.key, next) }), [pane.width, pane.key, onWidth])
  // Closing, the pane goes at once, in the same moment as its tab leaves, and the panes beside it glide out to the room
  // (SplitPanes). Never held while its page's own parts played their way out: held so (Motion's AnimatePresence waits on
  // every part with an exit inside), a pane lingered up to 430ms after its last tab was carried away, and the owner saw
  // the room it had left standing empty beside the pane kept (13 Dec).
  const frameRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = frameRef.current
    if (!el) return
    const key = pane.key
    // Where it stands, read after each layout that changed its size: what the glide starts from when a neighbour goes.
    const watch = new ResizeObserver(() => {
      const box = el.getBoundingClientRect()
      places.current.set(key, { left: box.left, right: box.right })
    })
    watch.observe(el)
    return () => (watch.disconnect(), void places.current.delete(key))
  }, [pane.key, places])
  // A pane opened by dropping a note beside the page grows out of the card
  // that was carried, from where it was let go: you see where it went.
  // A frame on: the pane opens at no width and takes its share after its first frame (unseen, at no opacity).
  useLayoutEffect(() => {
    const from = takeLanding()
    const page = pageRef.current
    if (!from || !page) return
    // Unseen until it starts from the card, or its first frame showed it whole, then small.
    page.style.opacity = '0'
    const id = requestAnimationFrame(() => {
      page.style.opacity = ''
      growFrom(page, from)
    })
    return () => {
      cancelAnimationFrame(id)
      page.style.opacity = ''
    }
  }, [])
  return (
    <>
      {divider}
      <motion.div
        ref={frameRef}
        // Widths change at once, never frame by frame (that rewrapped every
        // pane's words as it went): a new pane only fades in where it lands,
        // and one closed simply goes. By a key, with Motion off or with Reduce
        // motion, the new one is simply there too. Its share is its own style,
        // set as it draws, never left to a frame of Motion's.
        initial={byKeys() || still() ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.16, ease: EASE }}
        data-pane={pane.key}
        data-pane-front={split && front ? '' : undefined}
        data-pane-back={split && !front ? '' : undefined}
        data-width={split && pane.width ? (pane.width === 'narrow' ? 'page' : pane.width) : undefined}
        onPointerDownCapture={() => !front && onFront(pane.key)}
        onFocusCapture={() => tabbed && !front && onFront(pane.key)}
        className={`relative min-h-0 min-w-0 flex-col ${hidden ? 'hidden' : 'flex'}`}
        // The page's own background, for the pane in front to be raised from.
        style={{ flexBasis: 0, flexGrow: share, minWidth: least ? MIN : undefined, '--mf-under': 'var(--background)' } as React.CSSProperties}
      >
        {/* Split, the pane with the keys reads as the surface in front, the way Dia
            shows it: a firmer hairline and a soft shadow, its words at full
            strength. The others step back: a fainter hairline, no shadow, their
            header lines muted and the page a touch dimmer. Nothing coloured.
            On its own, the page is the card it always was. */}
        <TabRow pane={pane.key} groups={groups} actions={actions} lead={lead} tail={tail} title={title} corner={corner} />
        {/* Clipped, never "hidden": a hidden box can still be scrolled by code, and a key landing on something under its foot
            pushed the whole page up out of its frame, with nothing to scroll it back (22 Dec, a task's page by 250px). */}
        <div ref={pageRef} data-pane-card
          className={`@container/page relative flex min-h-0 min-w-0 flex-1 overflow-clip rounded-xl border transition-[opacity,border-color,box-shadow] duration-150 ${
          !split ? '' : `isolate after:pointer-events-none after:absolute after:inset-0 after:z-[2147483647] after:bg-white after:opacity-0 after:transition-opacity after:duration-150 ${front
            // In a dark theme (every theme carries .dark; light ones add data-light) a shadow barely reads, so the key pane's surface is raised a step, as macOS lifts its key window:
            // a veil of white at 6% over it, the same as its page mixed 6% toward white (the tab's fill, split.css). Not by changing
            // --background on the card: a variable changed there restyled everything in the pane, a long article's 5,000 elements, 300 to 600ms a press.
            ? 'border-foreground/12 bg-background shadow-[0_1px_2px_color-mix(in_oklab,var(--mf-shadow-ink)_5%,transparent),0_6px_18px_-6px_color-mix(in_oklab,var(--mf-shadow-ink)_12%,transparent)] [:root:not([data-light])_&]:after:opacity-[0.06]'
            : 'border-foreground/6 opacity-[0.94] [:root:not([data-light])_&]:opacity-[0.85] [&_header]:text-muted-foreground'}`}`}>
          {/* Each pane its own group for shared moves: a switch's lit pill (tab-chips.tsx, one layoutId by the switch's
              name) is one per pane, so two panes on Tasks each show where they are, where the one pill sat in one pane and
              left the other's “Today” white on nothing, hopping across as either was touched (the owner, 3 Dec). */}
          <LayoutGroup id={pane.key}>
            <PaneContext.Provider value={pane.key}>
              <PaneWidthContext.Provider value={split ? width : null}>{pane.node}</PaneWidthContext.Provider>
            </PaneContext.Provider>
          </LayoutGroup>
          <PaneFoot />
        </div>
      </motion.div>
    </>
  )
}
