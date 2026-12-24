import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'motion/react'
import { Check } from 'lucide-react'

import { cn } from '@/lib/cn'
import { shift, spring, still } from '@/lib/motion'
import './timer.css'
import './import-sheet.css'

/** What a sheet can hold the focus on. */
const STOPS = 'button:not(:disabled), input:not(:disabled), [tabindex="0"]'

/** Tab goes round inside what is up, never to the page behind it. */
export function tabInside(event: React.KeyboardEvent, box: HTMLElement | null): void {
  if (event.key !== 'Tab' || !box) return
  const stops = [...box.querySelectorAll<HTMLElement>(STOPS)].filter((one) => one.offsetParent !== null && !one.closest('[inert]'))
  const at = stops.indexOf(document.activeElement as HTMLElement)
  const next = event.shiftKey ? (at <= 0 ? stops.length - 1 : -1) : at === stops.length - 1 ? 0 : -1
  if (next >= 0) (event.preventDefault(), stops[next]?.focus())
}

/**
 * A sheet in the middle of the window that asks before something large is done: which vault, which folders, how a deck
 * comes in, what is deleted for good, going back to a backup. It has the keys while it is up (Tab goes round inside it,
 * Esc leaves), and gives the focus back to what had it. Leave it inside an `AnimatePresence`, so it fades as it goes.
 */
export function ImportSheet({ label, width = 460, onLeave, onKey, first, role = 'dialog', children, ...rest }: {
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
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const had = document.activeElement as HTMLElement | null
    const sheet = box.current!
    // A key of its own that takes the focus as it is drawn keeps it.
    if (!sheet.contains(had)) ((first && sheet.querySelector<HTMLElement>(first)) || sheet).focus({ preventScroll: true })
    return () => {
      // Given back only if nothing else has taken it meanwhile (a note that opened).
      requestAnimationFrame(() => (document.activeElement === document.body || !document.activeElement) && had?.isConnected && had.focus({ preventScroll: true }))
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const flat = still()
  const ease = [0.42, 0, 0.58, 1] as const
  return createPortal(
    <motion.div className="ims-dim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, pointerEvents: 'none' }} transition={{ duration: 0.16, ease }}
      onMouseDown={(event) => event.target === event.currentTarget && onLeave()} {...rest}>
      <motion.div ref={box} role={role} aria-modal="true" aria-label={label} tabIndex={-1} className="ims" style={{ '--ims-w': `${width}px` } as React.CSSProperties}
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

/** A sheet's key: the one it hopes for (`main`), or a way out with no fill of its own (`bare`). */
export function SheetKey({ look, left, className, ...rest }: { look?: 'main' | 'bare'; /** Stands apart, on the left. */ left?: boolean } & React.ComponentProps<'button'>): React.JSX.Element {
  return <button type="button" className={cn('timer-key', look === 'main' && 'timer-main', look === 'bare' && 'ims-bare', left && 'ims-left', className)} {...rest} />
}

/** The square a row is ticked in: filled with the ink when its row is `aria-checked` or `aria-selected`. */
export const TickBox = (): React.JSX.Element => <span aria-hidden className="ims-box"><Check /></span>
