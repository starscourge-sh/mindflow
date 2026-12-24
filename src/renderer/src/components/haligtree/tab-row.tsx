import { Fragment, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ComponentType, type CSSProperties, type ReactNode } from "react"
import { laidAt } from '@/components/toc/rail-first'
import { ChevronDown, Plus, X } from 'lucide-react'
import { createPortal } from 'react-dom'

import ArrowNarrowLeftIcon from '@/components/ui/arrow-narrow-left-icon'
import ArrowNarrowRightIcon from '@/components/ui/arrow-narrow-right-icon'
import { AliveIcon } from '@/components/ui/alive-icon'
import { Pressed, Tip, useTopTitle } from './ui'
import { RowMenu, openFromGrip, type RowItem } from './row-menu'
import { RoomAcross } from './carry'
import { still } from '@/lib/motion'
import { plural } from '../../../../main/dates'

/** A tab as its row draws it. `open`: `type:id` for a tab on a note, so carrying it can pin it. `pinned`: drawn small, at the left. */
export type TabShown = { key: string; pinned?: boolean; label: string; private?: boolean; icon: ComponentType<{ className?: string; style?: CSSProperties }>; tint?: string; open?: string }
export type TabGroup = { pane: string; tabs: TabShown[]; active: string; front: boolean }
export type TabActions = {
  select: (pane: string, tab: string) => void
  close: (pane: string, tab: string) => void
  add: (pane: string) => void
  menu: (pane: string, tab: string) => RowItem[]
  /** “Tidy tabs”, at the foot of the list of every tab and in a tab's own menu; false where it is not offered. */
  tidy: RowItem
  step: (pane: string, by: -1 | 1) => void
  canStep: (pane: string, by: -1 | 1) => boolean
  /** Back's or Forward's menu: this tab's own steps that way, nearest first, then "Show all history". */
  history: (pane: string, by: -1 | 1) => RowItem[]
}

/** How long Back or Forward is held before its menu opens, as a browser's does (and the swipe's list, swipe-back.tsx). */
const HOLD = 450

// What a carried tab or row is over, said by split-drop.tsx and drawn here: the tab in the hand (its place kept, unseen,
// while the pointer carries a lifted copy of it), its width with its margins, and the gap it would land in. `left`: where
// the gap starts in the row's own scrolled content, for its room; none while it glides home, where nothing is drawn.
type Carry = { from: string | null; width: number; gap: { pane: string; at: number; left?: number } | null }
let carry: Carry = { from: null, width: 0, gap: null }
const told = new Set<() => void>()
const follow = (tell: () => void): (() => void) => (told.add(tell), () => void told.delete(tell))
export function setCarry(next: Carry): void {
  if (next.from === carry.from && next.width === carry.width && next.gap?.pane === carry.gap?.pane && next.gap?.at === carry.gap?.at && next.gap?.left === carry.gap?.left) return
  carry = next
  told.forEach((tell) => tell())
}
/** A tab's margins, either side (`mx-0.5`): the gap it leaves is its width and these. */
export const TAB_AIR = 4
/**
 * Which gap of a row the pointer is nearest, counted without the tab in the hand: a pinned tab's among the pinned
 * ones, anything else's after them, so the gap only opens where it can land. Read from the row's layout (offsetLeft),
 * never from the tabs as drawn: they slide aside by a transform while carrying, and reading them would move the gap
 * with them. `left`: where that gap starts, on the screen.
 */
export const gapIn = (row: HTMLElement, x: number, from: string | null): { at: number; left: number } => {
  const all = [...row.querySelectorAll<HTMLElement>('[data-tab]')]
  const origin = row.getBoundingClientRect().left - row.scrollLeft
  const own = all.findIndex((one) => one.dataset.tab === from)
  const hole = own >= 0 ? all[own].offsetWidth + TAB_AIR : 0
  // Each other tab where it stands with the one in the hand out of the row.
  const tabs = all.flatMap((one, index) => (index === own ? [] : [{ one, left: origin + one.offsetLeft - (own >= 0 && index > own ? hole : 0), width: one.offsetWidth }]))
  const near = tabs.filter((one) => one.left + one.width / 2 < x).length
  const pinned = tabs.filter((one) => one.one.dataset.tabPinned !== undefined).length
  const at = carriedPinned(from) ? Math.min(near, pinned) : Math.max(near, pinned)
  const last = tabs[tabs.length - 1]
  return { at, left: at < tabs.length ? tabs[at].left - TAB_AIR / 2 : last ? last.left + last.width + TAB_AIR / 2 : origin + 16 }
}
/** Whether the tab in the hand is a pinned one: the gap it opens is a pinned tab's width. */
// Read while the tab is still drawn and kept for the carry: once its gap opens the row stops drawing it, and a pinned
// tab read as unpinned then could only land after the pinned ones.
let pinnedCarried: { key: string; pinned: boolean } | null = null
export const carriedPinned = (from: string | null): boolean => {
  if (!from) return false
  const tab = document.querySelector(`[data-tab="${CSS.escape(from)}"]`)
  if (tab) pinnedCarried = { key: from, pinned: tab.hasAttribute('data-tab-pinned') }
  return pinnedCarried?.key === from && pinnedCarried.pinned
}

/** Where the focus pill hangs over this window, in the page's pixels, as main tells it (index.ts tellPillGap); null: nowhere. */
type PillOver = { left: number; top: number; right: number; bottom: number } | null
function usePillOver(): PillOver {
  const [over, setOver] = useState<PillOver>(null)
  useEffect(() => window.api.onPillGap(setOver), [])
  return over
}
/** The span of the pill across one row, left to right on the page, once it hangs over that row. */
type Hole = { left: number; right: number } | null
/** The gap opening or closing under the pill glides, on the tabs' own clock. */
const GAP_GLIDE = 'width 180ms cubic-bezier(0.42, 0, 0.58, 1)'

/** Where a tab stands in its row, laid out: its left (offsetLeft, so the row's scroll and a running glide move nothing) and its width. */
type Box = { left: number; width: number }
const GLIDE = { duration: 180, easing: 'cubic-bezier(0.42, 0, 0.58, 1)', id: 'tab-glide' }
/**
 * A tab moved from where it was drawn to where it now stands, in the GPU's own time. Its new width and place are laid out at
 * once; what moves is a transform: the tab slides, its drawn shape (the open one's, a pill, a faded ghost) widens or narrows
 * from its left, and its ✕ rides that shape's right edge. Grown, its words are seen through a window that opens with the
 * shape (the button slides one way and its words the other by as much), so no letter shows past the shape and none is
 * ever stretched. Width or min-width glided on the page's own thread, and opening a tab builds a heavy page on that same
 * thread: the glide stood still for half a second and then lurched (the owner, 18 Dec: "i watch the tab pill slowly expanding").
 */
function glide(tab: HTMLElement, from: Box, to: Box): Animation {
  const dw = to.width - from.width
  const slide = (one: Element, by: number): Animation => one.animate([{ transform: `translateX(${by}px)` }, { transform: 'none' }], GLIDE)
  if (Math.abs(dw) >= 0.5) {
    for (const shape of tab.querySelectorAll('[data-tab-shape], [data-tab-ghost], [data-tab-pill]'))
      shape.animate([{ transform: `scaleX(${from.width / to.width})`, transformOrigin: 'left' }, { transform: 'none', transformOrigin: 'left' }], GLIDE)
    const close = tab.querySelector('[data-tab-close]')
    if (close) slide(close, -dw)
    const button = tab.querySelector('[role="tab"]')
    if (button && dw > 0) {
      slide(button, -dw)
      for (const one of button.children) slide(one, dw)
    }
  }
  return slide(tab, from.left - to.left)
}
/**
 * Where the pill splits a pane's tabs: the first `at` tabs before it, each `widths` wide, then `room` left clear for the
 * pill, then the rest. Fitted from each tab's least width, so a tab before the pill is never cut and none runs under it.
 */
type Split = { at: number; widths: number[]; room: number }
function splitFor(row: HTMLElement, hole: NonNullable<Hole>): Split | null {
  const box = row.getBoundingClientRect()
  const style = getComputedStyle(row)
  const start = box.left + parseFloat(style.paddingLeft) - row.scrollLeft
  if (hole.right <= box.left || hole.left >= box.right) return null
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
  const tabs = [...row.querySelectorAll<HTMLElement>('[data-tab]')]
  // Each tab's least and most: its name's room (minWidth) up to the cap its class sets; a pinned one is its icon alone.
  const least = tabs.map((one) => (one.hasAttribute('data-tab-pinned') ? one.offsetWidth : parseFloat(getComputedStyle(one).minWidth) || one.offsetWidth))
  const most = tabs.map((one, i) => (one.hasAttribute('data-tab-pinned') ? least[i] : Math.max(least[i], (one.hasAttribute('data-tab-on') ? 18 : 13) * rem)))
  const before = hole.left - start
  let at = 0
  let used = 0
  while (at < tabs.length && used + least[at] + TAB_AIR <= before) used += least[at++] + TAB_AIR
  // The ones before share the room up to the pill, each within its least and most.
  const share = at ? (before - at * TAB_AIR) / at : 0
  const widths = least.slice(0, at).map((low, i) => Math.round(Math.min(most[i], Math.max(low, share))))
  const taken = widths.reduce((sum, one) => sum + one + TAB_AIR, 0)
  return { at, widths, room: Math.max(0, Math.ceil(hole.right - start - taken) + TAB_AIR) }
}

const ROUND = 'flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-[color,background-color,scale] duration-[120ms] hover:bg-accent/60 hover:text-foreground active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-3.5'

/**
 * The tab's foot, either side: it rises out of the page as one surface. It overlaps the tab by a pixel (butted
 * edge to edge, the seam let a hairline of the frame through). Coloured by the pane (panes.tsx), so every theme
 * and both kinds of focus draw it from their own tokens.
 */
const Foot = ({ side }: { side: 'left' | 'right' }): React.JSX.Element => (
  // A small inward curve where the tab meets the page, as a browser's tab has: the tab's top corners are round
  // of themselves, so its sides stand straight and it never reads as a flat-topped ridge.
  <svg aria-hidden data-tab-foot viewBox="0 0 8 8" className={`pointer-events-none absolute bottom-0 size-2 ${side === 'left' ? 'right-[calc(100%-1px)]' : 'left-[calc(100%-1px)] -scale-x-100'}`}>
    <path d="M8 0 V8 H0 A8 8 0 0 0 8 0 Z" fill="var(--mf-tab)" />
    <path d="M0 7.5 A7.5 7.5 0 0 0 7.5 0" fill="none" stroke="var(--mf-tab-line)" vectorEffect="non-scaling-stroke" />
  </svg>
)

/**
 * The open tab's drawn shape: round top corners, straight sides and a small foot either side, one surface with what
 * it stands on (`--mf-tab` its fill, `--mf-tab-line` its hairline).
 */
export const TabShape = (): React.JSX.Element => (
  // As wide as the tab's own place, as the other tabs' shapes are: drawn a quarter rem in from each side, its
  // icon and its ✕ sat half as far from its edge as theirs do from theirs ("tab looks thin on the sides", 12 Nov).
  <span aria-hidden data-tab-shape className="pointer-events-none absolute inset-0 rounded-t-[9px] border border-b-0 border-(--mf-tab-line) bg-(--mf-tab)">
    <Foot side="left" /><Foot side="right" />
  </span>
)

/**
 * `lifted`: the tab in the hand, its place kept but unseen (the pointer carries a copy of it, split-drop.tsx). `shift`:
 * while a tab is carried, how far this one slides aside to open its gap, on one clock with the rest of the row;
 * undefined otherwise, so a drop lands with no second slide.
 */
function OneTab({ tab, group, actions, lifted, shift, width }: { tab: TabShown; group: TabGroup; actions: TabActions; lifted: boolean; shift?: number; /** Before the focus pill's gap: its width, fixed (Tabs `split`). */ width?: number }): React.JSX.Element {
  const on = tab.key === group.active
  const strong = on && group.front
  const Icon = tab.icon
  // Its name in a tip only while the tab has cut it short: a tip never repeats what is there to read.
  const [cut, setCut] = useState(false)
  // Which way its words run, read from its first letter: the fade goes on the end they run out at.
  const rtl = /^[^\p{L}]*[\p{Script=Arabic}\p{Script=Hebrew}]/u.test(tab.label)
  // Pinned: its icon alone, a fixed small width at the left of the row, no ✕ (Safari's and Chrome's pinned tabs).
  const pinned = !!tab.pinned
  // Its least width, measured from its own name as drawn: the whole name, the icon and the room the ✕ takes, up to about
  // ten letters (twenty open). Guessed in px from the name's letters, it was too narrow at a larger app size, where the
  // words and the ✕ grow and the guess did not: "Hon", "Tas", "Inb" under the ✕ at 150% (work list 111).
  const words = useRef<HTMLSpanElement>(null)
  // Kept unclamped, with the size of a letter, and capped as it is drawn: capped when measured, a tab picked kept the
  // narrow cap it had as a pill, and the one left kept the open one's, until the next measure a frame or more later,
  // so the open shape moved first and the widths followed (the owner, 16 Dec: "the morph ... is glitchy").
  const [need, setNeed] = useState<{ px: number; rem: number } | null>(null)
  const least = need ? Math.ceil(Math.min(need.px, (on ? 11.25 : 7.25) * need.rem)) : null
  useLayoutEffect(() => {
    const inner = words.current
    const name = inner?.parentElement
    const button = name?.parentElement
    if (pinned || !inner || !name || !button) return
    const measure = (): void => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
      // Its own words, plus what the button holds besides them (padding, icon, gap, the ✕'s room), plus the fade at the
      // name's end, so the last letter reads whole before it.
      const need = inner.offsetWidth + (button.offsetWidth - name.offsetWidth) + 0.85 * rem
      setNeed((was) => (was && Math.abs(was.px - need) < 0.5 && was.rem === rem ? was : { px: need, rem }))
    }
    measure()
    // A new name, a new app size (its words and the ✕ grow) or the ✕'s room coming or going: measured again.
    const watch = new ResizeObserver(measure)
    watch.observe(inner)
    watch.observe(button)
    return () => watch.disconnect()
  }, [on, pinned, tab.label])
  return (
    <RowMenu items={() => actions.menu(group.pane, tab.key)}>
      <div data-tab={tab.key} data-tab-on={on ? '' : undefined} data-tab-pinned={pinned ? '' : undefined} data-drag-title={tab.label} data-tab-open={tab.open}
        onAuxClick={(event) => event.button === 1 && (event.preventDefault(), actions.close(group.pane, tab.key))}
        onMouseDown={(event) => event.button === 1 && event.preventDefault()}
        // Never narrower than its name, up to about ten letters' room (or its icon alone, open, beside it): a short
        // name reads whole and a long one keeps enough to know it; past that the row scrolls (10 Nov). The open one keeps
        // room for about twenty, so in a narrow window what is on show still reads ("AI Engineering Buil", 25 Nov).
        // Opening another tab, the room passes from one to the other in a glide, never a jump: laid out at once and
        // moved by a transform (Tabs `glide`), never a width transition the page's building can stall.
        // The open one may also grow past the others' cap, to 18rem, where the row has room: a book's name read
        // "Computer Systems: A Pr" with the bar half empty (1 Dec, item 295).
        style={{ minWidth: pinned ? undefined : least ?? `${Math.min(3.2 + [...tab.label].length * 0.45, on ? 11.25 : 7.25)}rem`, transform: shift ? `translateX(${shift}px)` : undefined, ...(width === undefined || pinned ? {} : { flex: '0 0 auto', width }) }}
        // One width for every tab, 11rem (the open one 12.5rem), never stretched to fill the bar: they stood 13rem and 18rem
        // with "Tags" in one (the owner, 20 Dec: "why are your tabs so long"), and sized to their words, "Map" was a stub
        // ("now its too short"). A full bar shrinks them alike, down to what their names need.
        // The open tab stands on the page, 4px under the bar's top (its shape joins the page); the others are pills the
        // arrows' and "+"'s height, on the bar's middle line with them, never low against the page (20 Nov).
        className={`group/tab relative mx-0.5 flex items-stretch ${pinned ? 'w-10 shrink-0' : `${on ? 'basis-50' : 'basis-44'} grow-0 shrink`} ${on ? 'z-10 mt-1 py-[0.1765rem]' : 'h-6 self-center'} ${lifted ? 'opacity-0' : ''} ${
          // Carrying: no hover lights, and the row makes way together (Chrome's and Safari's tabs).
          shift === undefined ? '' : 'pointer-events-none transition-transform duration-[160ms] ease-[cubic-bezier(0.42, 0, 0.58, 1)] motion-reduce:transition-none'}`}>
        {on && <TabShape />}
        {/* The others' pill, its own layer under the words, so a glide widens it without stretching them (`glide`). */}
        {!on && <span aria-hidden data-tab-pill className="pointer-events-none absolute inset-0 rounded-lg bg-foreground/[0.035] shadow-[inset_0_0_0_1px_var(--mf-tab-edge)] transition-[background-color,scale] duration-[120ms] group-hover/tab:bg-foreground/[0.07] group-has-[[role=tab]:active]/tab:scale-[0.97] [[data-tab-look=faded]_&]:hidden" />}
        {/* The others, where tabs fade (Settings › Look): the same shape, its fill fading down into the bar (main.css). */}
        {/* Always there, so switching tabs cross-fades it with the open one's shape instead of one popping in for the other. */}
        <span aria-hidden data-tab-ghost data-tab-ghost-on={on ? '' : undefined} className="pointer-events-none absolute inset-0 hidden rounded-t-[9px]" />
        <Tip label={pinned ? tab.label : cut ? tab.label : ''}>
          <button type="button" role="tab" data-own-focus="" aria-selected={on} aria-label={pinned ? `${tab.label}, pinned` : undefined} onClick={() => actions.select(group.pane, tab.key)}
            onPointerEnter={(event) => { const name = event.currentTarget.querySelector('span'); setCut(!!name && name.scrollWidth > name.clientWidth) }}
            className={`relative flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 overflow-hidden rounded-lg text-control transition-[color,background-color,scale] duration-[120ms] outline-none focus-visible:bg-foreground/[0.09] active:scale-[0.97] ${pinned ? 'justify-center' : 'pl-2'} ${
              on ? (strong ? 'font-medium text-foreground' : 'text-muted-foreground') : 'text-muted-foreground hover:text-foreground'}`}>
            <Icon className="size-3.5 shrink-0" style={{ color: tab.tint }} />
            {/* Its end fades out before the ✕, with clear air; nothing moves when the ✕ shows (split.css). */}
            {/* A private one's is blurred till pointed at, as in a list; the open one's words are on the page. */}
            {!pinned && (
              <span data-tab-name dir={rtl ? 'rtl' : 'ltr'} data-private={tab.private && !on ? '' : undefined} className="private-text min-w-0 flex-1 overflow-hidden text-left whitespace-nowrap">
                <span ref={words} className="inline-block">{tab.label}</span>
              </span>
            )}
          </button>
        </Tip>
        {/* Its tip hangs below, into the page: beside, it covered the next tab (10 Nov). */}
        {!pinned && <Tip side="bottom" label={<span className="flex items-center gap-1.5">Close tab <Pressed keys="⌃W" /></span>}>
        <button type="button" data-tab-close data-no-split aria-label={`Close ${tab.label}`} onClick={() => actions.close(group.pane, tab.key)}
          className={`mf-hit absolute top-1/2 right-2 flex size-5 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-[opacity,scale,color,background-color] duration-[120ms] hover:bg-foreground/[0.07] hover:text-foreground focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-[1.5px] focus-visible:ring-ring/70 active:scale-[0.97] ${on ? '' : 'opacity-0 group-hover/tab:opacity-100'}`}>
          <X className="size-3" strokeWidth={2.25} />
        </button>
        </Tip>}
      </div>
    </RowMenu>
  )
}

/**
 * The faint name's room. It fades out while the open tab already says the same words (the owner, 11 Dec: "wtf is this",
 * the name twice side by side): a note's tab is its name, so it only repeats it. Its own component, so the name
 * changing as a note scrolls redraws only this room, not the whole row.
 */
function TitleRoom({ open, children }: { open: string; children: ReactNode }): React.JSX.Element {
  const now = useTopTitle()
  const same = !!now && now.trim() === open.trim()
  return (
    <span data-tab-title data-same={same ? '' : undefined} aria-hidden className={`pointer-events-none flex min-w-0 flex-[1_1_0] items-center justify-center self-center overflow-hidden px-4 text-control text-muted-foreground transition-opacity duration-200 ${same ? 'opacity-0' : ''}`}>
      {children}
    </span>
  )
}

/** One pane's tabs: they share the room evenly down to a least width, then the row scrolls, the open one kept in view. */
function Tabs({ group, actions, title, hole }: { group: TabGroup; actions: TabActions; title?: ReactNode; /** The focus pill over the row (TabRow): the tabs flow round it. */ hole: Hole }): React.JSX.Element {
  const now = useSyncExternalStore(follow, () => carry)
  const box = useRef<HTMLDivElement>(null)
  // The focus pill hanging over this row: the tabs that fit before it stay there, a gap opens under it, and the rest
  // carry on after it, so no tab is ever under the pill (14 Dec). Fitted again as the row, a tab or the pill changes.
  const [split, setSplit] = useState<Split | null>(null)
  useLayoutEffect(() => {
    const row = box.current
    if (!row) return
    const fit = (): void => {
      const next = hole ? splitFor(row, hole) : null
      setSplit((was) => (JSON.stringify(was) === JSON.stringify(next) ? was : next))
    }
    fit()
    if (!hole) return
    const watch = new ResizeObserver(fit)
    watch.observe(row)
    for (const tab of row.querySelectorAll('[data-tab]')) watch.observe(tab)
    return () => watch.disconnect()
  }, [hole, group.active, group.tabs.length])
  // Read once the row is laid out, before it is painted, never in the middle of a pane mounting (lib/after-layout.ts),
  // and again whenever the row or a tab in it changes size: a tab's name arrives after the row is first laid out (a
  // note's title is read from the book), each widening the tabs before the open one, and read only at the first
  // layout, the open one of twenty was pushed out of sight. Sizes only: scrolling the row by hand moves nothing back.
  useLayoutEffect(() => {
    const row = box.current
    if (!row) return
    const reveal = (): void => {
      const on = row.querySelector<HTMLElement>('[data-tab-on]')
      if (!on || row.scrollWidth <= row.clientWidth) return
      const [left, right] = [on.offsetLeft - 16, on.offsetLeft + on.offsetWidth + 16]
      if (left < row.scrollLeft) row.scrollLeft = left
      else if (right > row.scrollLeft + row.clientWidth) row.scrollLeft = right - row.clientWidth
    }
    const watch = new ResizeObserver(reveal)
    watch.observe(row)
    for (const tab of row.querySelectorAll('[data-tab]')) watch.observe(tab)
    return () => watch.disconnect()
  }, [group.active, group.tabs.length])
  const gap = now.gap?.pane === group.pane ? now.gap : null
  const carrying = now.from !== null || now.gap !== null
  const own = carrying ? group.tabs.findIndex((one) => one.key === now.from) : -1
  // Each tab glides from where it was drawn to where it now stands (`glide`): the open one changing, a tab opened or
  // closed, the pill's split fitted again. Read in the frame after the change, once every tab has measured its own
  // name, and before that frame is drawn. A carry moves the tabs itself, by `shift`, and its drop lands where they were
  // drawn: neither glides. Each tab's laid-out box is kept as it changes for any reason (the window resized, a name read
  // late), so a glide always starts from where the tab really stood.
  const laid = useRef(new Map<string, Box>())
  const keys = group.tabs.map((tab) => tab.key).join(' ')
  const gliding = useRef(new Map<string, { run: Animation; from: Box }>())
  const hush = useRef(false)
  const carried = useRef(false)
  useLayoutEffect(() => {
    const row = box.current
    if (!row) return
    hush.current ||= carrying || carried.current
    carried.current = carrying
    const frame = requestAnimationFrame(() => {
      const quiet = hush.current || still()
      hush.current = false
      const was = laid.current
      laid.current = new Map()
      for (const tab of row.querySelectorAll<HTMLElement>('[data-tab]')) {
        const key = tab.dataset.tab ?? ''
        const to = { left: tab.offsetLeft, width: tab.offsetWidth }
        laid.current.set(key, to)
        const last = was.get(key)
        // Unmoved: left alone, a glide under way included, so a redraw for something else never starts it over.
        if (quiet || !last || (Math.abs(last.left - to.left) < 0.5 && Math.abs(last.width - to.width) < 0.5)) continue
        // Caught mid-glide: from where it is drawn now, part way to where it was headed.
        const going = gliding.current.get(key)
        const part = going?.run.playState === 'running' ? going.run.effect?.getComputedTiming().progress : null
        const from = going && part != null ? { left: going.from.left + (last.left - going.from.left) * part, width: going.from.width + (last.width - going.from.width) * part } : last
        for (const one of tab.getAnimations({ subtree: true })) if (one.id === GLIDE.id) one.cancel()
        gliding.current.set(key, { run: glide(tab, from, to), from })
      }
    })
    return () => cancelAnimationFrame(frame)
  })
  useLayoutEffect(() => {
    const row = box.current
    if (!row) return
    const keep = (): void => {
      for (const tab of row.querySelectorAll<HTMLElement>('[data-tab]')) laid.current.set(tab.dataset.tab ?? '', { left: tab.offsetLeft, width: tab.offsetWidth })
    }
    const watch = new ResizeObserver(keep)
    watch.observe(row)
    for (const tab of row.querySelectorAll('[data-tab]')) watch.observe(tab)
    return () => watch.disconnect()
  }, [keys])
  // Every tab keeps its place and its size: the one in the hand leaves its gap, those after it close it, and those
  // from the gap it would land in on make room again, each by the carried tab's width.
  const parts = group.tabs.map((tab, index) => {
    const counted = own >= 0 && index > own ? index - 1 : index
    const shift = index === own ? 0 : (own >= 0 && index > own ? -now.width : 0) + (gap && counted >= gap.at ? now.width : 0)
    return <OneTab key={tab.key} tab={tab} group={group} actions={actions} lifted={index === own} shift={carrying ? shift : undefined} width={split && index < split.at ? split.widths[index] : undefined} />
  })
  // The room under the focus pill: always here, nothing wide when there is no pill; the tabs after it glide aside as
  // it opens and shuts (`glide`).
  parts.splice(split ? split.at : parts.length, 0, <span key="pill-gap" aria-hidden data-pill-gap={split ? '' : undefined} className="shrink-0" style={{ width: split?.room ?? 0 }} />)
  // The gap it would land in: the app's one room and drop line (carry.tsx), in this row or another pane's.
  if (gap?.left !== undefined) parts.push(<span key="gap" data-tab-gap={gap.at} aria-hidden className="pointer-events-none absolute inset-y-1" style={{ left: gap.left + TAB_AIR / 2, width: now.width - TAB_AIR }}><RoomAcross how={`${gap.pane}:${gap.at}`} /></span>)
  return (
    <div ref={box} role="tablist" aria-label="Tabs" data-tab-row={group.pane} style={{ flex: `${Math.max(1, group.tabs.length)} 1 0` }}
      // A tab with the keys: ← → to its neighbours, ⌫ closes it, as a list's row does.
      onKeyDown={(event) => {
        const key = (event.target as Element).closest<HTMLElement>('[data-tab]')?.dataset.tab
        const at = group.tabs.findIndex((one) => one.key === key)
        if (at < 0 || (event.target as Element).getAttribute('role') !== 'tab' || event.metaKey || event.ctrlKey || event.altKey) return
        if (event.key === 'Backspace' || event.key === 'Delete') (event.preventDefault(), event.stopPropagation(), actions.close(group.pane, group.tabs[at].key))
        const by = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
        if (!by) return
        event.preventDefault()
        event.stopPropagation()
        const next = group.tabs[(at + by + group.tabs.length) % group.tabs.length]
        box.current?.querySelector<HTMLElement>(`[data-tab="${next.key}"] [role="tab"]`)?.focus()
      }}
      className="mf-tabs-fade relative flex h-full min-w-0 overflow-x-auto overflow-y-hidden px-4 [scrollbar-width:none] data-[queue-hot]:bg-transparent">
      {parts}
      {/* The open note's name, faint, in the room the tabs leave: always here, so it pushes nothing as it fades in and
          out. The tabs take the room first (their 1000 to its 1) and it has only what is over once they are at their
          widest; with many tabs it has none. The front pane's only, as the name is the front note's. */}
      {title !== undefined && <TitleRoom open={group.tabs.find((tab) => tab.key === group.active)?.label ?? ''}>{group.front ? title : null}</TitleRoom>}
    </div>
  )
}

/**
 * Back or Forward: a click steps once; held, or right-clicked, its menu lists
 * where that tab has been that way, as Dia's and Safari's do, and ends with
 * "Show all history", every tab's.
 */
function StepButton({ by, label, keys, icon, pane, actions }: { by: -1 | 1; label: string; keys: string; icon: typeof ArrowNarrowLeftIcon; pane: string; actions: TabActions }): React.JSX.Element {
  const hold = useRef(0)
  // The press that opened the menu is not also a click.
  const held = useRef(false)
  const letGo = (): void => window.clearTimeout(hold.current)
  return (
    <RowMenu items={() => actions.history(pane, by)}>
      {/* The menu's trigger, around the tip: a tip passes nothing on to its button. A segment of its pill (mf-seg, main.css .mf-segs). */}
      <span className="group/step mf-seg flex">
      <Tip label={<span className="flex items-center gap-1.5">{label} <Pressed keys={keys} /></span>}>
        <button type="button" aria-label={label} data-tab-step={by < 0 ? 'back' : 'forward'} disabled={!actions.canStep(pane, by)}
          onPointerDown={(event) => {
            if (event.button !== 0) return
            held.current = false
            const button = event.currentTarget
            hold.current = window.setTimeout(() => {
              held.current = true
              const box = button.getBoundingClientRect()
              button.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: box.left, clientY: box.bottom + 4, button: 2 }))
            }, HOLD)
          }}
          onPointerUp={letGo} onPointerLeave={letGo}
          onClick={() => (held.current ? (held.current = false) : actions.step(pane, by))}
          className="relative flex size-[1.2941rem] cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-[color,background-color,scale] duration-[160ms] ease-(--mf-ease) active:scale-[0.97] after:absolute after:-inset-0.5 after:rounded-full hover:bg-accent/60 hover:text-foreground disabled:pointer-events-none disabled:opacity-40 group-data-[state=open]/step:scale-[1.22] group-data-[state=open]/step:bg-accent group-data-[state=open]/step:text-foreground">
          <AliveIcon icon={icon} size={14} />
        </button>
      </Tip>
      </span>
    </RowMenu>
  )
}

/**
 * The row over a pane: its Back and Forward, its tabs, a + and a list of all
 * of them. Always there, one tab or fifty, so nothing jumps when a second opens.
 * In a window too narrow for two panes, the one on show carries every pane's
 * tabs, a thin line between each pane's.
 */
/**
 * Room at the row's end for the corner's buttons where they stand over it (the narrow rail on the right, too slim to
 * hold them): as wide as they reach in over the row, so no tab runs under them. Where the corner is beside the row (the
 * sidebar's own top edge), none.
 */
function CornerRoom({ corner }: { corner: HTMLElement }): React.JSX.Element {
  const me = useRef<HTMLSpanElement>(null)
  const [room, setRoom] = useState(0)
  useLayoutEffect(() => {
    const row = me.current?.parentElement
    if (!row) return
    const measure = (): void => {
      // The corner's own wrapper (with the sidebar's button) is what stands over the row.
      const whole = corner.parentElement?.hasAttribute('data-side-corner-narrow') ? corner.parentElement : corner
      // Where they are laid out, not where the sidebar's glide from side to side shows them on its first frame: read there,
      // the corner stood at the far left, the room came out as wide as the row, and every tab was gone until the window was resized.
      const lap = laidAt(row, document.body) + row.offsetWidth - laidAt(whole, document.body)
      setRoom(lap > 0 ? Math.round(lap) + 4 : 0)
    }
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(row)
    watch.observe(corner)
    return () => watch.disconnect()
  }, [corner])
  return <span ref={me} aria-hidden data-corner-room className="shrink-0" style={{ width: room }} />
}

export function TabRow({ groups, actions, pane, lead, tail, title, corner }: { groups: TabGroup[]; actions: TabActions; pane: string; /** With the sidebar on the right: its top-right corner, where this row's own buttons and `tail` go, as Dia keeps its window's buttons in that corner (the owner, 5 Dec). */ corner?: HTMLElement | null; /** The window's controls before the tabs (the first pane) and after them (the last): panes.tsx. */ lead?: ReactNode; tail?: ReactNode; /** The open note's name once scrolled, in the room after the tabs (home.tsx TopTitle). */ title?: ReactNode }): React.JSX.Element {
  const all: RowItem[] = groups.flatMap((group, at) => [
    at > 0 && ('separator' as const),
    ...group.tabs.map((tab): RowItem => ({ label: tab.label, icon: <tab.icon className="size-3.5 shrink-0" style={{ color: tab.tint }} />, hint: tab.key === group.active ? 'Open now' : undefined, run: () => actions.select(group.pane, tab.key) }))
  ])
  const count = groups.reduce((sum, group) => sum + group.tabs.length, 0)
  // The focus pill over this row (the window filling the screen puts the row right under it): where it crosses the
  // row, the tabs leave it a gap, and where it is over the row's last buttons (“+”, “⌄”, sound, New) they move out
  // from under it to its left. What is before the tabs (the sidebar's button, Back and Forward) stays put.
  const pill = usePillOver()
  const bar = useRef<HTMLDivElement>(null)
  const endsAt = useRef<HTMLSpanElement>(null)
  const spare = useRef<HTMLSpanElement>(null)
  const [hole, setHole] = useState<Hole>(null)
  const [after, setAfter] = useState(0)
  useLayoutEffect(() => {
    const row = bar.current
    if (!row) return
    const measure = (): void => {
      const box = row.getBoundingClientRect()
      const over = pill && pill.top < box.bottom && pill.bottom > box.top && pill.left < box.right && pill.right > box.left ? pill : null
      setHole((was) => (was?.left === over?.left && was?.right === over?.right ? was : over && { left: over.left, right: over.right }))
      // The last buttons' width, from the first of them to the room after them, wherever that room has them now.
      const ends = endsAt.current?.getBoundingClientRect()
      const width = ends && spare.current ? spare.current.getBoundingClientRect().left - ends.left : 0
      setAfter(over && !corner && over.right > box.right - width ? Math.max(0, Math.ceil(box.right - over.left) + TAB_AIR) : 0)
    }
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(row)
    return () => watch.disconnect()
  }, [pill, corner])
  return (
    // The window's top row: its empty parts move the window (the tab row is the title bar now, as Dia's is), what is in
    // it is pressed as ever.
    <div ref={bar} data-tabs={pane} data-drag-strip="" className="mf-tab-bar relative z-[1] -mb-px flex h-[34px] shrink-0 items-end gap-0.5" style={{ WebkitAppRegion: 'drag' } as CSSProperties}>
      {lead}
      <span data-tab-arrows className="mf-segs ml-1 flex h-6 self-center shrink-0 items-center overflow-hidden rounded-lg border">
        {([[-1, 'Back', '⌘[', ArrowNarrowLeftIcon], [1, 'Forward', '⌘]', ArrowNarrowRightIcon]] as const).map(([by, label, keys, icon]) => (
          <StepButton key={label} by={by} label={label} keys={keys} icon={icon} pane={pane} actions={actions} />
        ))}
      </span>
      <div data-tab-room className="flex h-full min-w-0 flex-1">
        {groups.map((group, at) => (
          <Fragment key={group.pane}>
            {at > 0 && <span aria-hidden className="my-1.5 w-px shrink-0 bg-foreground/15" />}
            <Tabs group={group} actions={actions} title={title} hole={hole} />
          </Fragment>
        ))}
      </div>
      {(() => {
        const ends = (<>
      <span ref={endsAt} className="mr-1 flex shrink-0 items-center gap-0.5 self-center" style={corner ? ({ WebkitAppRegion: 'no-drag' } as CSSProperties) : undefined}>
        <Tip label={<span className="flex items-center gap-1.5">New tab <Pressed keys="⌘T" /></span>}>
          <button type="button" data-tab-add aria-label="New tab" onClick={() => actions.add(pane)} className={ROUND}><Plus /></button>
        </Tip>
        <RowMenu items={[{ heading: plural(count, 'tab', 'tabs') }, ...all, 'separator', actions.tidy]}>
          <span className="flex">
            <Tip label="Every tab">
              <button type="button" data-tab-all aria-label="Every tab" onClick={openFromGrip} className={ROUND}><ChevronDown /></button>
            </Tip>
          </span>
        </RowMenu>
      </span>
      {tail}
        </>)
        return corner ? <><CornerRoom corner={corner} />{createPortal(ends, corner)}</> : ends
      })()}
      {/* Room after the last buttons for the focus pill hanging over them: they move out from under it. Nothing wide
          otherwise, its margin taking back the row's gap, so it moves nothing. */}
      {!corner && <span ref={spare} aria-hidden data-pill-room className="-ml-0.5 shrink-0" style={{ width: after, transition: still() ? undefined : GAP_GLIDE }} />}
    </div>
  )
}
