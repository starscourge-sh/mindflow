import { useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'motion/react'
import { chime } from '@/lib/sound'
import { cn } from '@/lib/cn'
import { still } from '@/lib/motion'
import { num } from '../../../../main/dates'
import { DROP_LIT } from './sortable'
import { Rolling, Tip } from './ui'
import { haligtree, useLive, type Settings } from '@/lib/haligtree'

/** The boxed look's track and its raised pill: the app's one segmented control, also drawn small where a menu holds a two-way choice (home.tsx, the sidebar's side). */
export const SEG_TRACK = 'rounded-lg border border-foreground/10 bg-accent/40 p-0.5'
export const SEG_LIT = 'rounded-md border border-foreground/15 bg-background shadow-sm'

/** One tab: its words, and, where a tab is a list, how many are in it. */
export type TabChip<T extends string> = { value: T; label: string; count?: number; tip?: string }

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
  // Two looks, one switch (Settings › Appearance › Page tabs): plain pills, the Journal's compact row, to start; or a
  // boxed bar with a raised pill.
  const boxed = useLive(haligtree.settings, null as Settings | null)?.tabLook === 'boxed'
  return (
    <span role="tablist" data-chips={name} onKeyDown={(event) => {
      // ← and → move the choice along the row from a tab reached by Tab, as a Mac segmented control does; the new tab takes
      // the focus. A tab only clicked leaves them to the page (the Journal's ← and → step its days).
      if ((event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') || !event.currentTarget.querySelector(':focus-visible')) return
      const at = tabs.findIndex((one) => one.value === value)
      const to = tabs[Math.min(tabs.length - 1, Math.max(0, at + (event.key === 'ArrowRight' ? 1 : -1)))]
      event.preventDefault()
      event.stopPropagation()
      if (!to || to.value === value) return
      if (!quiet) chime('tap')
      onChange(to.value)
      event.currentTarget.querySelector<HTMLElement>(`[data-chip="${to.value}"]`)?.focus()
    }} data-tab-look={float ? 'float' : boxed ? 'boxed' : 'plain'} className={cn('flex w-fit shrink-0 items-center text-control', float ? 'isolate h-7 gap-0.5' : boxed ? cn('h-8', SEG_TRACK) : 'h-8 gap-0.5', className)}>
      {tabs.map((one) => (
        <Tip key={one.value} label={one.tip ?? ''}>
          <button type="button" role="tab" data-chip={one.value} {...(data ? { [`data-${data}`]: one.value } : {})} aria-selected={value === one.value}
            aria-label={!one.count ? one.label : `${one.label} ${num(one.count)}`} data-row-drop={drops?.[one.value]}
            onClick={() => void (quiet ? onChange(one.value) : value !== one.value && (chime('tap'), onChange(one.value)))}
            className={cn('relative cursor-pointer whitespace-nowrap', 'h-7 px-3', !float && boxed ? 'rounded-md' : 'rounded-full', ' transition-[color,transform,scale] duration-[120ms] ease-in-out active:scale-[0.97]', drops?.[one.value] && DROP_LIT, value === one.value ? (float ? 'text-background' : 'text-foreground') : cn('text-muted-foreground hover:text-foreground', float && 'transition-colors hover:bg-foreground/[0.07]'))}>
            {value === one.value && <motion.span layoutId={`${name}-tab`} className={cn('absolute inset-0 -z-10', float ? 'rounded-full bg-foreground shadow-sm' : boxed ? SEG_LIT : 'rounded-full bg-accent')} transition={{ duration: 0.35, ease: [0.42, 0, 0.58, 1] as const }} />}
            {one.label}
            {/* On the floating bar's dark chosen pill the count takes the pill's own ink (an alpha on it would fade the words): in the grey it had, "Goals 6"
                read "Goals" with the 6 lost in the pill (UI pass, 3 Dec). */}
            {!!one.count && <span data-chip-count className={cn('ml-1.5 tabular-nums', float && value === one.value ? 'text-background' : 'text-muted-foreground')}><Rolling text={num(one.count)} /></span>}
          </button>
        </Tip>
      ))}
    </span>
  )
}

/**
 * A switch floating at the foot of the pane it is in, centred on it, apart from "New" (one floating thing, one job: the
 * owner, 1 Dec, "keep separate and centered"). Placed from the pane's own box, so a split's pane gets its own.
 */
export function FloatingSwitch({ children }: { children: React.ReactNode }): React.JSX.Element {
  const mark = useRef<HTMLSpanElement>(null)
  // Its own pill, measured as itself: the first pill in the document was another pane's beside a split.
  const pill = useRef<HTMLDivElement>(null)
  // Its spot in the line names its pill, so the line can count the pill's width (Page keeps its list as wide as it).
  const id = useId()
  const [at, setAt] = useState<{ left: number; bottom: number } | null>(null)
  // Drawn into the app's own top element, not the document's: there the sheets that cover the whole window (Close the
  // day, the sandbox's cover, the tour) stand over it by their own layer, where from the document it showed through them
  // (the owner, 2 Dec, "Day Week Month Year" floating on the sandbox's blank cover).
  const [layer, setLayer] = useState<HTMLElement | null>(null)
  useLayoutEffect(() => {
    const pane = mark.current?.closest<HTMLElement>('[data-pane]') ?? document.body
    // Its list's own column: beside an open item (Page's `aside`, data-chrome) the switch belongs to the list and stands
    // over it, never over the item's page, where it covered "Add a subtask" (the owner, 6 Dec).
    const list = mark.current?.closest<HTMLElement>('section') ?? null
    setLayer(mark.current?.closest<HTMLElement>('[data-tab-look]') ?? document.body)
    // Centred on its pane.
    const place = (): void => {
      const column = list?.hasAttribute('data-chrome') ? list.getBoundingClientRect() : null
      const whole = pane.getBoundingClientRect()
      const r = column && column.width ? column : whole
      const wide = pill.current?.offsetWidth ?? 0
      const fresh = document.querySelector('[data-new]')?.getBoundingClientRect()
      const left = r.left + r.width / 2
      let bottom = window.innerHeight - r.bottom + 20
      // Where it would run into "New" (a narrow pane, a long switch like Goals'), it stands just above New instead.
      if (fresh && fresh.width && fresh.left < r.right && left + wide / 2 > fresh.left - 12) bottom = window.innerHeight - fresh.top + 10
      setAt({ left, bottom })
      // Its width is known only once it is drawn: placed again then, so a long switch is measured, not taken as nothing.
      if (!wide) requestAnimationFrame(place)
    }
    requestAnimationFrame(place)
    place()
    // The lists under it keep room for it at their foot, as they do for "New" (main.css), so the last row scrolls clear.
    document.documentElement.setAttribute('data-float-room', '')
    const seen = new ResizeObserver(place)
    seen.observe(pane)
    if (list) seen.observe(list)
    window.addEventListener('resize', place)
    return () => {
      seen.disconnect()
      window.removeEventListener('resize', place)
      if (!document.querySelector('[data-float-switch]')) document.documentElement.removeAttribute('data-float-room')
    }
  }, [])
  // Its pill is drawn a beat after its line is laid out, and grows with its counts: each size is told to the line it
  // stands for (Page keeps its list as wide as the pill, ui.tsx), as an event that bubbles from its spot.
  const drawn = !!(at && layer)
  useLayoutEffect(() => {
    const own = pill.current
    if (!drawn || !own) return
    const told = new ResizeObserver(() => mark.current?.dispatchEvent(new Event('haligtree:float-size', { bubbles: true })))
    told.observe(own)
    return () => told.disconnect()
  }, [drawn])
  return (
    <span ref={mark} data-float-for={id} className="contents">
      {at && layer && createPortal(<div ref={pill} data-float-switch={id} className={`fixed z-[30] -translate-x-1/2 rounded-full border bg-popover p-1 shadow-(--mf-panel-shadow) ${still() ? '' : 'transition-[left,bottom] duration-300 ease-(--mf-ease)'}`} style={{ left: at.left, bottom: at.bottom }}>{children}</div>, layer)}
    </span>
  )
}


/**
 * How many top tasks a day holds, 1 to 5 (the owner, 9 Dec: "i might want a top 5 instead of 3"): in Today's ⋯ menu and
 * Settings › Tasks, the one control in both.
 */
export function TopCountChips({ value, onChange }: { value: number; onChange: (n: number) => void }): React.JSX.Element {
  return <TabChips<string> name="top-tasks" data="top-tasks" quiet tabs={['1', '2', '3', '4', '5'].map((one) => ({ value: one, label: one }))} value={String(value)} onChange={(one) => onChange(Number(one))} />
}
