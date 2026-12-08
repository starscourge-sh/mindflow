import { useEffect, useState } from 'react'
import { TODAY_HEARD, TODAY_VIEW, holdsTodayOrder } from '@/lib/tasks'
import { Tip } from './ui'

/** What Today shares with the other places it shows: the day's three. */

// The day's three and Today's order live with the rest of the task rules (lib/tasks.ts), one for every place Today is listed.
export { saveThree } from '@/lib/tasks'

/**
 * Drawn again when Today's order changes anywhere: its sort picked on Tasks › Today, or its three chosen, in this window
 * or another (the desk's Today sticky is a window of its own). Every place that lists Today by lib/tasks.ts
 * todayInOrder listens, so none of them keeps an order the page has left.
 */
export function useTodayHeard(): void {
  const [, heard] = useState(0)
  useEffect(() => {
    const again = (): void => heard((n) => n + 1)
    const stored = (event: StorageEvent): void => void (holdsTodayOrder(event.key) && again())
    const viewed = (event: Event): void => void ((event as CustomEvent<{ key: string }>).detail?.key === TODAY_VIEW && again())
    window.addEventListener('storage', stored)
    window.addEventListener('haligtree:view', viewed)
    window.addEventListener(TODAY_HEARD, again)
    return () => (window.removeEventListener('storage', stored), window.removeEventListener('haligtree:view', viewed), window.removeEventListener(TODAY_HEARD, again))
  }, [])
}

/** A task's number among the day's three, quiet in the margin; green once it is done. */
export function ThreeMark({ n, done = false, className = '' }: { n: number; done?: boolean; className?: string }): React.JSX.Element {
  return (
    // Said on pointing, as a bare number beside a title read as nothing (the user, 23 Nov: "what is the 1").
    <Tip label={`${['First', 'Second', 'Third', 'Fourth', 'Fifth'][n - 1] ?? `Number ${n}`} of today’s top tasks`}>
      <span data-three={n} role="img" aria-label={`One of today’s top tasks, number ${n}`} className={`cursor-default text-control font-semibold tabular-nums ${className}`}
        style={{ color: done ? 'var(--tt-color-text-green)' : 'var(--foreground)' }}>{n}</span>
    </Tip>
  )
}
