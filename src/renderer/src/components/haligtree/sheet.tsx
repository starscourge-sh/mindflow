import type { ReactNode } from 'react'
import { Check } from '@/components/ui/icons'
import { chime } from '@/lib/sound'
import { num } from '../../../../main/dates'
import { VirtualList } from './ui'
import './print.css'
import './sheet.css'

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
  return (
    <div className={`fixed inset-0 z-50 flex items-start justify-center bg-black/40 pt-[6vh] ${keyed ? '' : 'animate-in fade-in-0 duration-150'}`} onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label={label} {...mark} onMouseDown={(event) => event.stopPropagation()}
        className={`sht ${keyed ? '' : 'animate-in fade-in-0 slide-in-from-bottom-2 duration-200'} ${className}`} style={{ width: `min(${width}px, calc(100vw - 2rem))` }}>
        {children}
      </div>
    </div>
  )
}

/** A key of a sheet: `main` the one it hopes for, `bare` the way out, its keycap after its word. */
export function SheetKey({ main, bare, cap, capSaid, children, className = '', ...rest }: { main?: boolean; bare?: boolean; cap?: string; /** The keycap, said in words. */ capSaid?: string } & React.ButtonHTMLAttributes<HTMLButtonElement> & Record<`data-${string}`, unknown>): React.JSX.Element {
  return (
    <button type="button" {...rest} data-main={main ? '' : undefined} data-bare={bare ? '' : undefined} className={`sht-key ${className}`}>
      {children}{cap && <kbd aria-label={capSaid}>{cap}</kbd>}
    </button>
  )
}
/** The keys at a foot's right, kept together when what stands on its left needs the line. */
export const SheetKeys = ({ children }: { children: ReactNode }): React.JSX.Element => <span className="sht-keys">{children}</span>

/** “Cancel”, with its key. */
export const SheetCancel = ({ onClick, children = 'Cancel' }: { onClick: () => void; children?: ReactNode }): React.JSX.Element =>
  <SheetKey bare onClick={onClick} cap="Esc" capSaid="Escape">{children}</SheetKey>

/** The square tick every sheet uses; what it stands in says `aria-checked`. */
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
  <SheetKey bare data-tick-all={all ? 'off' : 'on'} className={className} onClick={() => (chime(all ? 'off' : 'on'), onAll(!all))}>{all ? 'Untick all' : 'Tick all'}</SheetKey>

/** Past this a list's counts are worth pressing, and choices for all of them worth offering. */
export const MANY = 12

/**
 * A sheet's rows, as many as there are: only those in sight are drawn, in a box of their own that fades at an edge with
 * more past it. It is one list from the first row to the last, so a press in it changes a row and never where you were.
 */
export function SheetRows<T>({ items, keyOf, cursor, estimate = 38, short, className = 'sht-rows', mark, children }: {
  items: T[]
  keyOf: (item: T) => string
  cursor?: number
  estimate?: number
  /** Half as tall: a second list on the same sheet. */
  short?: boolean
  className?: string
  mark?: Record<`data-${string}`, string | undefined>
  children: (item: T, index: number) => ReactNode
}): React.JSX.Element {
  return (
    <div {...mark} data-short={short ? '' : undefined} data-few={items.length > MANY ? undefined : ''} className={`sht-long mf-more ${className}`}>
      <VirtualList items={items} keyOf={keyOf} cursor={cursor} estimate={estimate} rowClass="">{children}</VirtualList>
    </div>
  )
}

/** "3 tasks", "1 task". */
export const many = (n: number, [one, more]: [string, string]): string => `${num(n)} ${n === 1 ? one : more}`
