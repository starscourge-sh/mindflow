import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'motion/react'
import { Check } from '@/components/ui/icons'
import { shift, spring, still } from '@/lib/motion'
import { chime } from '@/lib/sound'
import { num } from '../../../../main/dates'
import { Key } from './key'
import { VirtualList } from './ui'
import './print.css'
import './sheet.css'

/** What a sheet can hold the focus on. */
const STOPS = 'button:not(:disabled), input:not(:disabled), textarea, [contenteditable="true"], [tabindex="0"]'

/** Tab goes round inside what is up, never to the page behind it. A menu open over it, and a line that takes Tab itself, keep theirs. */
export function tabInside(event: React.KeyboardEvent, box: HTMLElement | null): void {
  if (event.key !== 'Tab' || event.defaultPrevented || !box?.contains(event.target as Node)) return
  const stops = [...box.querySelectorAll<HTMLElement>(STOPS)].filter((one) => one.offsetParent !== null && !one.closest('[inert]'))
  const at = stops.indexOf(document.activeElement as HTMLElement)
  const next = event.shiftKey ? (at <= 0 ? stops.length - 1 : -1) : at === stops.length - 1 ? 0 : -1
  if (next >= 0) (event.preventDefault(), stops[next]?.focus())
}

/** The focus had before a sheet came up, given back as it goes, unless something else took it meanwhile (a note that opened). */
function useFocusKept(start?: () => void): React.RefObject<HTMLDivElement | null> {
  const box = useRef<HTMLDivElement>(null)
  const [had] = useState(() => document.activeElement as HTMLElement | null)
  useEffect(() => {
    start?.()
    return () => void requestAnimationFrame(() => (document.activeElement === document.body || !document.activeElement) && had?.isConnected && had.focus({ preventScroll: true }))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return box
}

/**
 * The frame of a working sheet: a heading, what it holds, and its keys at the foot. The heading and the keys stay; a long
 * list scrolls in a box of its own between them (SheetRows). A click outside puts it away.
 */
export function Sheet({ label, width, keyed, onClose, mark, className = '', children }: {
  label: string
  /** How wide it stands, in px, where the window allows it. */
  width: number
  /** Opened by a key: it is simply there. By a click it comes in. */
  keyed: boolean
  onClose: () => void
  /** Its own marks for tests and styles. */
  mark?: Record<`data-${string}`, string | boolean | undefined>
  className?: string
  children: ReactNode
}): React.JSX.Element {
  const box = useFocusKept()
  return (
    <div className={`fixed inset-0 z-50 flex items-start justify-center bg-black/40 pt-[6vh] ${keyed ? '' : 'animate-in fade-in-0 duration-150'}`} onMouseDown={onClose}>
      <div ref={box} role="dialog" aria-modal="true" aria-label={label} {...mark} onMouseDown={(event) => event.stopPropagation()} onKeyDown={(event) => tabInside(event, box.current)}
        className={`sht ${keyed ? '' : 'animate-in fade-in-0 slide-in-from-bottom-2 duration-200'} ${className}`} style={{ width: `min(${width}px, calc(100vw - 2rem))` }}>
        {children}
      </div>
    </div>
  )
}

/**
 * The other frame, in the middle of the window: it asks before something large is done: which vault, which folders, how a deck
 * comes in, what is deleted for good, going back to a backup. It has the keys while it is up (Tab goes round inside it,
 * Esc leaves), and gives the focus back to what had it. Leave it inside an `AnimatePresence`, so it fades as it goes.
 */
export function AskSheet({ label, width = 460, onLeave, onKey, first, role = 'dialog', children, ...rest }: {
  label: string
  width?: number
  onLeave: () => void
  /** Its own keys, before Tab and Esc; true when it took one. */
  onKey?: (event: React.KeyboardEvent<HTMLDivElement>) => boolean | void
  /** What has the focus as it opens (a selector); the sheet itself otherwise. */
  first?: string
  role?: 'dialog' | 'alertdialog'
  children: ReactNode
} & { [mark: `data-${string}`]: string | number | undefined }): React.JSX.Element {
  const box = useFocusKept(() => {
    // A key of its own that takes the focus as it is drawn keeps it.
    const sheet = box.current!
    if (!sheet.contains(document.activeElement)) ((first && sheet.querySelector<HTMLElement>(first)) || sheet).focus({ preventScroll: true })
  })
  const flat = still()
  const ease = [0.42, 0, 0.58, 1] as const
  return createPortal(
    <motion.div className="sht-dim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, pointerEvents: 'none' }} transition={{ duration: 0.16, ease }}
      onMouseDown={(event) => event.target === event.currentTarget && onLeave()} {...rest}>
      <motion.div ref={box} role={role} aria-modal="true" aria-label={label} tabIndex={-1} className="sht" style={{ width: `min(${width}px, 100%)` }}
        initial={flat ? false : { transform: shift('translateY(8px) scale(0.98)') }} animate={{ transform: shift('translateY(0px) scale(1)') }} transition={spring.slow}
        onKeyDown={(event) => {
          // The page behind hears nothing while it is up.
          event.stopPropagation()
          if (onKey?.(event)) return event.preventDefault()
          if (event.key === 'Escape') return (event.preventDefault(), onLeave())
          tabInside(event, box.current)
        }}>
        {children}
      </motion.div>
    </motion.div>,
    document.body
  )
}

/** The keys at a foot's right, kept together when what stands on its left needs the line. */
export const SheetKeys = ({ children }: { children: ReactNode }): React.JSX.Element => <span className="sht-keys">{children}</span>

/** “Cancel”, with its key. */
export const SheetCancel = ({ onClick, children = 'Cancel' }: { onClick: () => void; children?: ReactNode }): React.JSX.Element =>
  <Key bare onClick={onClick} cap="Esc" capSaid="Escape">{children}</Key>

/** The square tick every sheet uses; what it stands in says `aria-checked` or `aria-selected`. */
export const SheetTick = (): React.JSX.Element => <span aria-hidden className="sht-tick"><Check /></span>

/** A tick and its words. */
export function SheetCheck({ on, onChange, children, className = '', ...rest }: { on: boolean; onChange: (on: boolean) => void; children: ReactNode; className?: string } & Record<`data-${string}`, unknown>): React.JSX.Element {
  return (
    <button type="button" role="checkbox" aria-checked={on} {...rest} onClick={() => (chime(on ? 'off' : 'on'), onChange(!on))} className={`sht-check ${className}`}>
      <SheetTick /><span>{children}</span>
    </button>
  )
}

/** “Tick all”, or “Untick all” once every one is. */
export const TickAll = ({ all, onAll, className = '' }: { all: boolean; onAll: (on: boolean) => void; className?: string }): React.JSX.Element =>
  <Key bare data-tick-all={all ? 'off' : 'on'} className={className} onClick={() => (chime(all ? 'off' : 'on'), onAll(!all))}>{all ? 'Untick all' : 'Tick all'}</Key>

/** Past this a list's counts are worth pressing, and choices for all of them worth offering. */
export const MANY = 12

/**
 * A sheet's rows, as many as there are: only those in sight are drawn, in a box of their own that fades at an edge with
 * more past it. It is one list from the first row to the last, so a press in it changes a row and never where you were.
 */
export function SheetRows<T>({ items, keyOf, cursor, estimate = 38, className = 'sht-rows', mark, children }: {
  items: T[]
  keyOf: (item: T) => string
  cursor?: number
  estimate?: number
  className?: string
  mark?: Record<`data-${string}`, string | undefined>
  children: (item: T, index: number) => ReactNode
}): React.JSX.Element {
  return (
    <div {...mark} data-few={items.length > MANY ? undefined : ''} className={`sht-long mf-more ${className}`}>
      <VirtualList items={items} keyOf={keyOf} cursor={cursor} estimate={estimate} rowClass="">{children}</VirtualList>
    </div>
  )
}

/** "3 tasks", "1 task". */
export const many = (n: number, [one, more]: [string, string]): string => `${num(n)} ${n === 1 ? one : more}`

/** A day's page off a calendar: its month on the band, the day in worn ink, and what is said of it below. No `color`, and the band wears the theme's. */
export function DayLeaf({ month, day, color, children, ...rest }: { month: string; day: ReactNode; color?: string | null } & Omit<React.HTMLAttributes<HTMLDivElement>, 'color'>): React.JSX.Element {
  return (
    <div {...rest} data-stock="plain" className="sht-leaf mf-stockpaper">
      <header data-stock={color ?? undefined} className="mf-stockpaper" style={color ? undefined : THEME_BAND}>{month}</header>
      <b className="mf-printed">{day}</b>
      <small className="mf-clear">{children}</small>
    </div>
  )
}
const THEME_BAND = { '--st': 'var(--tt-brand-color-400)', '--in': 'var(--pill-on-accent, oklch(from var(--tt-brand-color-400) clamp(0.2, (0.62 - l) * 1000, 1) clamp(0, (l - 0.62) * 1000, 0.02) 100))' } as React.CSSProperties
