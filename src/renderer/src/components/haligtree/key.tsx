import type { ReactNode } from 'react'

import { cn } from '@/lib/cn'
import './timer.css'

/**
 * The one key of everything the app asks: the timer, the cards over the desktop, the sheets, a ticket's foot. `main` is the
 * one it hopes for, filled with the ink; `bare` the way out; its keycap follows its word.
 */
export function Key({ main, bare, cap, capSaid, className, children, ...rest }: { main?: boolean; bare?: boolean; cap?: ReactNode; /** The keycap, said in words. */ capSaid?: string } & React.ComponentProps<'button'> & { [mark: `data-${string}`]: unknown }): React.JSX.Element {
  return (
    <button type="button" {...rest} className={cn('timer-key', main && 'timer-main', bare && 'timer-bare', className)}>
      {children}{cap && <kbd aria-label={capSaid}>{cap}</kbd>}
    </button>
  )
}
