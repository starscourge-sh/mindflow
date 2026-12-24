import { useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { LucideIcon } from 'lucide-react'
import { chime } from '@/lib/sound'
import { cn } from '@/lib/cn'
import { EASING, still } from '@/lib/motion'
import { num } from '../../../../main/dates'
import { DROP_LIT } from './sortable'
import { Highlight, useChosen, Weighted } from './glide'
import { Rolling, Tip } from './ui'
import { useSideways } from './display'
import { useOnShow } from './page-swap'
import { useBeforePaint } from '@/lib/before-paint'

/** The boxed look's track and its raised pill: the app's one segmented control, also drawn small where a menu holds a two-way choice (home.tsx, the sidebar's side). */
export const SEG_TRACK = 'rounded-lg border border-foreground/10 bg-accent/40 p-0.5'
export const SEG_LIT = 'rounded-md border border-foreground/15 bg-background shadow-sm'

/**
 * A panel's choice of a few, each its picture over its name: Display's “View as”, a property's kind of value, what the
 * writing room dims. The chosen one stands on the segmented control's raised pill, which glides to the next. Marked by
 * the accent's fill alone it did not show: on a dark theme that grey is the island's own, and the only thing to see was
 * the yellow box round whichever one had the keys (the owner, 21 Dec: "does this tell you which one is activated in a
 * way consistent with the app...?"). Reached by keys, a tile fills, as a row does (main.css).
 */
export function Tiles<T extends string>({ label, options, value, onPick, columns, data }: {
  label: string
  options: readonly { id: T; label: string; icon?: React.ComponentType<{ className?: string }>; tip?: string }[]
  /** The chosen one; a value that is none of these marks none (a rating, among the kinds you can pick). */
  value: string
  onPick: (id: T) => void
  /** How many stand side by side, where not all of them. */
  columns?: number
  /** Each also named as `data-<data>="<id>"`. */
  data?: string
}): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  const chosen = useChosen(box, ':scope > [aria-pressed="true"]', value)
  return (
    <div ref={box} role="group" aria-label={label} className="relative isolate grid gap-1 p-1" style={{ gridTemplateColumns: `repeat(${columns ?? options.length}, minmax(min-content, 1fr))` }}>
      <Highlight chosen={chosen} className={SEG_LIT} />
      {options.map((one) => (
        <Tip key={one.id} label={one.tip ?? ''}>
          <button type="button" data-tile {...(data ? { [`data-${data}`]: one.id } : {})} aria-pressed={one.id === value} aria-label={one.label}
            onClick={() => one.id !== value && (chime('tap'), onPick(one.id))}
            className={cn('flex cursor-pointer flex-col items-center justify-center gap-0.5 rounded-md px-1 py-1.5 leading-tight whitespace-nowrap transition-colors duration-[120ms]', one.id === value ? 'text-foreground' : 'text-muted-foreground hover:bg-foreground/[0.07] hover:text-foreground')}>
            {one.icon && <one.icon className="size-4" />}
            {/* Named under its picture: four icons alone were guessed at. A line tall enough for a g or a p: at its letters'
                own height “Compact” and “Small grid” lost their tails (22 Dec). */}
            <Weighted on={one.id === value} className={one.icon ? 'text-[0.6471rem]' : 'text-control'}>{one.label}</Weighted>
          </button>
        </Tip>
      ))}
    </div>
  )
}

/** One tab: its words, and, where a tab is a list, how many are in it. */
export type TabChip<T extends string> = {
  value: T; label: string; count?: number; tip?: string
  /** A chart's tabs, each thing it counts in a colour of its own, as its marks are (the week, hour by hour). */
  icon?: LucideIcon; tint?: string
}

/**
 * A page's own tabs, the one switch every page uses (Review, Stats, Goals,
 * Tasks, Questions, the Feed): a 32px track of quiet ink holding 28px tabs, the
 * chosen one a raised pill of the page's colour that slides under its word.
 * Fixed at the left of the page's line, where they stay put (DESIGN.md, Chip tabs). Floating (`float`, Dia's switch):
 * a pill of the page's paper with a hairline, the chosen tab a pill of the theme's own ink (dark on a light theme,
 * light on a dark one) gliding between them.
 */
export function TabChips<T extends string>({ name, tabs, value, onChange, className, drops, data, quiet = false, float = false }: {
  /** On the floating shelf with New (Tasks' when-switch): the chosen tab a raised pill, as the boxed look's. */
  float?: boolean
  name: string
  tabs: readonly TabChip<T>[]
  value: T | null
  onChange: (value: T) => void
  className?: string
  /** Tabs a dragged row can be dropped on (sortable.tsx's places), by the place each one is. */
  drops?: Partial<Record<string, string>>
  /** Each tab also named as `data-<data>="<value>"`, for a page whose own words for its tabs came first (data-review-tab). */
  data?: string
  /** The page decides and sounds every press itself, the chosen tab's too (Review: pressed again, it shuts a form open over it). */
  quiet?: boolean
}): React.JSX.Element {
  const ink = useInkPlace(name, float, value, tabs)
  const lit = tabs.find((one) => one.value === value)?.tint
  // How the tab was reached, asked as it gets the focus: the first key pressed makes a clicked one `:focus-visible` too.
  const byKeys = useRef(false)
  return (
    <span ref={ink.ref} role="tablist" data-chips={name} onFocus={(event) => void (byKeys.current = event.target.matches(':focus-visible'))} onKeyDown={(event) => {
      // ← and → move the choice along the row from a tab reached by Tab, as a Mac segmented control does; the new tab takes
      // the focus. A tab only clicked leaves them to the page (the Journal's ← and → step its days).
      if ((event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') || !byKeys.current) return
      const at = tabs.findIndex((one) => one.value === value)
      const to = tabs[Math.min(tabs.length - 1, Math.max(0, at + (event.key === 'ArrowRight' ? 1 : -1)))]
      event.preventDefault()
      event.stopPropagation()
      if (!to || to.value === value) return
      if (!quiet) chime('tap')
      onChange(to.value)
      event.currentTarget.querySelector<HTMLElement>(`[data-chip="${to.value}"]`)?.focus()
    }} data-tab-look={float ? 'float' : 'plain'} className={cn('flex w-fit shrink-0 items-center text-control', float ? 'relative isolate h-7 gap-0.5' : 'relative isolate h-8 gap-0.5', className)}>
      {tabs.map((one) => (
        <Tip key={one.value} label={one.tip ?? ''}>
          <button type="button" role="tab" data-chip={one.value} {...(data ? { [`data-${data}`]: one.value } : {})} aria-selected={value === one.value}
            aria-label={!one.count ? one.label : `${one.label} ${num(one.count)}`} data-row-drop={drops?.[one.value]}
            onClick={() => void (quiet ? onChange(one.value) : value !== one.value && (chime('tap'), onChange(one.value)))}
            className={cn('relative cursor-pointer whitespace-nowrap', 'h-7 px-3', 'rounded-full', ' transition-[color,transform,scale] duration-[120ms] ease-in-out active:scale-[0.97]', drops?.[one.value] && DROP_LIT, one.icon && 'inline-flex items-center gap-1.5', value === one.value ? 'text-foreground' : cn('text-muted-foreground hover:text-foreground', float && 'transition-colors hover:bg-foreground/[0.07]'))}>
            {one.icon && <one.icon aria-hidden className="size-3.5 shrink-0" style={{ color: one.tint }} />}
            {one.label}
            {/* On the floating bar's dark chosen pill the count takes the pill's own ink (an alpha on it would fade the words): in the grey it had, "Goals 6"
                read "Goals" with the 6 lost in the pill (UI pass, 3 Dec). */}
            {!!one.count && <span data-chip-count className="ml-1.5 tabular-nums text-muted-foreground"><Rolling text={num(one.count)} /></span>}
          </button>
        </Tip>
      ))}
      {/* The chosen tab's pill is a layer as wide as the whole row, seen only where the chosen tab is (`clip-path`), and what
          glides is that window. Floating, the layer is the theme's ink and holds a copy of the row of words in the paper's
          colour, so every word stays where it is and turns light exactly under the pill: with the pill gliding under and
          the words turning at once, the switch showed its old tab dark with grey words and its new tab's words paper on
          paper until the pill arrived (13 Dec, Questions: "Answered" to "Looked up"). It stands in the row, never measured
          on the page: a page that scrolled as the part changed sent it in from below the row (the owner, 16 Dec, the year's
          questions: "is my laptop just slow"). And no size or place is moved: gliding by its left and its width, it had the
          browser lay the page out in every frame of the glide, on every page with tabs (the owner, 23 Dec: “hunt down all
          other areas of the app that stutter”). */}
      {!float && ink.at && <span aria-hidden data-chip-ink className="pointer-events-none absolute inset-x-0 top-0.5 bottom-0.5 -z-10 bg-accent"
        style={{ ...inkSeen(ink.at), ...(lit ? { background: `color-mix(in oklab, ${lit} 19%, var(--card))` } : {}) }} />}
      {float && ink.at && (
        <span aria-hidden data-chip-ink className="pointer-events-none absolute inset-0 flex items-center gap-0.5 bg-foreground text-background" style={inkSeen(ink.at)}>
          {tabs.map((one) => (
            <span key={one.value} className="flex h-7 shrink-0 items-center px-3 whitespace-nowrap">
              {one.label}{!!one.count && <span className="ml-1.5 tabular-nums"><Rolling text={num(one.count)} /></span>}
            </span>
          ))}
        </span>
      )}
    </span>
  )
}

/** The pill's layer, seen only over the chosen tab; the window it is seen through glides to the next (never as it is first drawn). */
const inkSeen = (at: InkAt): React.CSSProperties => ({ clipPath: `inset(0 calc(100% - ${at.left + at.width}px) 0 ${at.left}px round 999px)`, transition: `clip-path 350ms ${EASING}, background-color 350ms ${EASING}` })
/**
 * Where the floating switch's pill stands: the chosen tab's own box in the row, measured as drawn and again whenever the
 * row changes size (a count rolling up). The last place is kept by the switch's name for one drawn anew (Questions'
 * Looked up is another page with its own switch), so the pill glides from the tab it left there too, never jumps.
 */
type InkAt = { left: number; width: number }
const lastInk = new Map<string, InkAt>()
function useInkPlace(name: string, float: boolean, value: string | null, tabs: readonly TabChip<string>[]): { ref: React.RefObject<HTMLSpanElement | null>; at: InkAt | null } {
  const ref = useRef<HTMLSpanElement>(null)
  const [at, setAt] = useState<InkAt | null>(() => lastInk.get(name) ?? null)
  const words = tabs.map((one) => `${one.value}:${one.label}:${one.count ?? ''}`).join('|')
  // Measured before the frame is painted (the first time too), so the pill is never drawn at its old place and then moved.
  useBeforePaint(() => [ref.current], () => {
    const row = ref.current
    if (!row) return
    const on = row.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')
    if (!on || !row.clientWidth) return setAt(null)
    const next = { left: on.offsetLeft, width: on.offsetWidth }
    lastInk.set(name, next)
    setAt((was) => (was && was.left === next.left && was.width === next.width ? was : next))
  }, [name, float, value, words])
  return { ref, at }
}

/**
 * A switch floating at the foot of the pane it is in, centred on it, apart from "New" (one floating thing, one job: the
 * owner, 1 Dec, "keep separate and centered"). Placed from the pane's own box, so a split's pane gets its own.
 * Where the foot has no room for it (narrower than the pill, or "New" in its way: a small window at a large app size), it
 * stops floating and stands at the top of the page, above what it switches, its tabs wrapping onto a second line if they
 * must, every word whole. Lifted over "New" instead, it sat on the first task and on the Journal's calendar, and ran past
 * the window's edge ("Projec", work list 112 and 116).
 */
export function FloatingSwitch({ children }: { children: React.ReactNode }): React.JSX.Element {
  const mark = useRef<HTMLSpanElement>(null)
  // Its own pill, measured as itself: the first pill in the document was another pane's beside a split.
  const pill = useRef<HTMLDivElement>(null)
  const placeNow = useRef<() => void>(() => undefined)
  const measured = useRef(false)
  const id = useId()
  // `inline`: standing at the page's top, not floating. `seen`: measured once, so it never shows a frame in the wrong place.
  const [at, setAt] = useState<{ left: number; foot: number; lift: number; inline: boolean; seen: boolean; gone?: boolean } | null>(null)
  // Drawn into the app's own top element, not the document's: there the sheets that cover the whole window (Close the
  // day, the sandbox's cover, the tour) stand over it by their own layer, where from the document it showed through them
  // (the owner, 2 Dec, "Day Week Month Year" floating on the sandbox's blank cover).
  const [layer, setLayer] = useState<HTMLElement | null>(null)
  // Standing at the page's top: the page's own spot for it (SmoothScroll's data-float-slot), or where it is written.
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  // Drawn into the app's top element, it is not hidden with its page: only while that page is on show (page-swap.tsx).
  const onShow = useOnShow()
  const shown = useRef(onShow)
  shown.current = onShow
  useLayoutEffect(() => {
    let alive = true
    const pane = mark.current?.closest<HTMLElement>('[data-pane]') ?? document.body
    // Its list's own column: beside an open item (Page's `aside`, data-chrome) the switch belongs to the list and stands
    // over it, never over the item's page, where it covered "Add a subtask" (the owner, 6 Dec).
    const list = mark.current?.closest<HTMLElement>('section') ?? null
    setLayer(mark.current?.closest<HTMLElement>('[data-tab-look]') ?? document.body)
    setSlot(list?.querySelector<HTMLElement>('[data-float-slot]') ?? null)
    // Its width with every tab on one line, floating or wrapped at the top alike: its tabs' own widths and its edges.
    const natural = (): number => {
      const own = pill.current
      const tabs = own?.querySelector<HTMLElement>('[role="tablist"]')
      if (!own || !tabs) return own?.offsetWidth ?? 0
      const css = getComputedStyle(own)
      const gap = parseFloat(getComputedStyle(tabs).columnGap) || 0
      // Its tabs, not the pill drawn over them (useInkPlace).
      const parts = [...tabs.children].filter((one) => !one.hasAttribute('data-chip-ink')) as HTMLElement[]
      const edges = parseFloat(css.paddingLeft) + parseFloat(css.paddingRight) + parseFloat(css.borderLeftWidth) + parseFloat(css.borderRightWidth)
      return parts.reduce((sum, one) => sum + one.offsetWidth, 0) + gap * Math.max(0, parts.length - 1) + edges
    }
    // Never the page this one takes the place of, still drawn while it goes (page-swap.tsx): the Feed opened from a gem stood
    // its Notes and Liked over that gem's thought bar, and stayed 60px up with nothing under it (22 Dec).
    const mine = (one: HTMLElement): boolean => one.closest('[data-page-place]')?.contains(mark.current) ?? true
    // Centred on its pane.
    const place = (): void => {
      const column = list?.hasAttribute('data-chrome') ? list.getBoundingClientRect() : null
      const whole = pane.getBoundingClientRect()
      const r = column && column.width ? column : whole
      const wide = natural()
      // Its own column's "New": the window's first one was the other pane's in a split, and pushed this pill aside.
      const fresh = [...document.querySelectorAll<HTMLElement>('[data-new]')].filter(mine).map((one) => one.getBoundingClientRect()).find((one) => one.width && one.left < r.right && one.right > r.left)
      const left = r.left + r.width / 2
      // Over a docked bar at its column's foot, never on it: a question opened from Questions has its "Add a clue…" bar
      // there, and Open / Answered / Looked up / Words stood on the bar's words (13 Dec gate). Over its list's own main
      // button too, beside an open item (ui.tsx ListFoot).
      const bars = [...pane.querySelectorAll<HTMLElement>('[data-composer], [data-list-foot]')].filter(mine).map((one) => one.getBoundingClientRect())
        .filter((one) => one.height && one.top > window.innerHeight / 2 && one.left < r.right && one.right > r.left)
      // On its column's foot, and lifted off it over a bar, as "New" is (home.tsx, --mf-new-lift): the foot is followed as
      // it moves, only the lift glides. Gliding to the foot too, it stood on a page's tip line for the 300ms after the line
      // had taken its room (22 Dec).
      const foot = window.innerHeight - r.bottom + 20
      const lift = Math.max(0, ...bars.map((one) => r.bottom - one.top + 12 - 20))
      // Room at the foot: the pill whole inside its column, and clear of "New" where New stands beside it.
      const inNew = !!fresh && !!fresh.width && fresh.left < r.right && fresh.right > r.left && left + wide / 2 > fresh.left - 12
      // Its list put away while the open item takes the whole page (a narrow window): the switch goes with the list it
      // switches. Centred on the item's page instead, it stood over the task's Log and Focus bars at 900 wide (13 Dec).
      const gone = !!column && !column.width
      const next = { left, foot, lift, inline: wide + 16 > r.width || inNew, seen: !!wide, gone }
      // The same place: nothing is drawn again.
      setAt((was) => (was && (Object.keys(next) as (keyof typeof next)[]).every((key) => was[key] === next[key]) ? was : next))
      // Its width is known only once it is drawn: placed again then, so a long switch is measured, not taken as nothing.
      // Not while its page is off show, nor once it is gone or its list put away: there is no pill then, and the asking
      // would never end.
      if (!wide && !gone && alive && shown.current) requestAnimationFrame(place)
    }
    placeNow.current = place
    requestAnimationFrame(place)
    place()
    const seen = new ResizeObserver(place)
    seen.observe(pane)
    if (list) seen.observe(list)
    window.addEventListener('resize', place)
    return () => {
      alive = false
      seen.disconnect()
      window.removeEventListener('resize', place)
      requestAnimationFrame(keepRoom)
    }
  }, [])
  const inline = !!at?.inline
  const row = useSideways()
  // The lists under a floating switch keep room for it at their foot, as they do for "New" (main.css), so the last row
  // scrolls clear; standing at the top, it needs none.
  useLayoutEffect(() => keepRoom(), [inline, !!at, !!at?.gone, onShow, at?.foot])
  // Its page on show again (read in, or come back to): placed as it is drawn, before that frame is painted.
  useLayoutEffect(() => void (onShow && placeNow.current()), [onShow])
  // Its pill is first drawn unseen, to be measured: placed again as it stands, before the frame is drawn, so a pill that
  // does not fit stands at the top of its page in the very first frame, never floating there and then moving up (a page
  // opened cold draws once, as it stays: qa/no-flash.mjs).
  // Once only: a pane kept out of sight measures nothing, and asking again would never end.
  useLayoutEffect(() => { if (at && !at.seen && !measured.current) (measured.current = true, placeNow.current()) }, [at])
  const top = (
    // At the page's top, centred on its column, fading in where it now stands: the floating pill itself, whole, with its
    // shadow, never wider than the column. Where its tabs do not fit, they slide sideways INSIDE the pill, faded at the
    // edge with more past it; the pill's ends and shadow stay put. They wrapped onto two lines before (the owner, 12 Dec:
    // "just make it horizontal scrollable at this point, shadow included"); scrolling the whole pill cut its end and its
    // shadow off at the column's edge.
    <div data-float-inline={id} className={`flex justify-center px-2 pb-3 ${still() ? '' : 'animate-in fade-in-0 duration-300'}`}>
      <div ref={pill} className="max-w-full min-w-0 rounded-full border bg-popover p-1 shadow-(--mf-panel-shadow)">
        <div ref={row.ref} style={row.style} className={`${row.className} flex rounded-full`}>{children}</div>
      </div>
    </div>
  )
  return (
    <span ref={mark} data-float-owner={id} className="contents">
      {at && !at.gone && inline && (slot ? createPortal(top, slot) : top)}
      {at && !at.gone && !inline && layer && onShow && createPortal(<div ref={pill} data-float-switch={id}
        // Come to rest somewhere else (a window made smaller): said again, or the round ↓, placed by where the pill was on its
        // way, stood half behind it.
        onTransitionEnd={(event) => event.target === event.currentTarget && keepRoom()} className={`fixed z-[30] rounded-full border bg-popover p-1 shadow-(--mf-panel-shadow) ${at.seen ? '' : 'invisible'} ${still() ? '' : 'transition-[left,translate] duration-300 ease-(--mf-ease)'}`} style={{ left: at.left, bottom: at.foot, translate: `-50% ${-at.lift}px` }}>{children}</div>, layer)}
    </span>
  )
}

/**
 * The room the lists keep at their foot while a switch floats there (main.css, data-float-room): marked on the pane the
 * switch belongs to, never on the window. A switch floats in a layer of its own, so it is found by its mark on its page
 * (`data-float-owner`). Marked on the window, a tab kept behind another (the Journal behind Books) faded the foot of
 * every page and left an empty band under it: the last row of covers was cut off (the owner, 14 Dec).
 */
function keepRoom(): void {
  const rooms = new Set<Element>()
  for (const one of document.querySelectorAll<HTMLElement>('[data-float-switch]')) {
    const owner = document.querySelector(`[data-float-owner="${CSS.escape(one.dataset.floatSwitch ?? '')}"]`)
    rooms.add(owner?.closest('[data-pane]') ?? document.documentElement)
  }
  for (const one of document.querySelectorAll('[data-float-room]')) if (!rooms.has(one)) one.removeAttribute('data-float-room')
  for (const one of rooms) one.setAttribute('data-float-room', '')
  // A page's round ↓ stands over a floating switch (ui.tsx MoreBelow): placed again as one comes, goes or moves to the top.
  window.dispatchEvent(new Event('mf-float-switch'))
}


/**
 * How many top tasks a day holds, 1 to 5 (the owner, 9 Dec: "i might want a top 5 instead of 3"): in Today's ⋯ menu and
 * Settings › Tasks, the one control in both.
 */
export function TopCountChips({ value, onChange }: { value: number; onChange: (n: number) => void }): React.JSX.Element {
  return <TabChips<string> name="top-tasks" data="top-tasks" quiet tabs={['1', '2', '3', '4', '5'].map((one) => ({ value: one, label: one }))} value={String(value)} onChange={(one) => onChange(Number(one))} />
}
