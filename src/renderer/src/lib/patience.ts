import { useEffect, useRef, type RefObject } from 'react'
import { still } from './motion'

/**
 * A notice that goes by itself after `ms`, but waits for you, as the main
 * window's toasts do: its clock stops while the pointer rests on it or its
 * window is hidden, and runs on with the time it had left (at least a second
 * and a half) when you come back. Off while `active` is false. Spread the
 * returned handlers on the notice. `circle`: what closes round as its time goes
 * (desk-card.tsx), told how much is left, so the two never part.
 */
export function usePatience(ms: number, onDone: () => void, active = true, restart?: unknown, circle?: RefObject<HTMLElement | null>): { onPointerEnter: () => void; onPointerLeave: () => void } {
  const done = useRef(onDone)
  done.current = onDone
  const clock = useRef<{ timer?: ReturnType<typeof setTimeout>; left: number; since: number; held: Set<string> }>({ left: 0, since: 0, held: new Set() })
  // Its closing circle: as far round as its time is gone, and on to closed in what is left; held, it stands where it is.
  const close = (on: boolean): void => {
    const el = circle?.current
    if (!el || still()) return
    const { left } = clock.current
    el.style.transition = 'none'
    el.style.setProperty('--gone', String(Math.max(0, 1 - left / ms)))
    if (!on) return
    void el.offsetWidth
    el.style.transition = `--gone ${left}ms linear`
    el.style.setProperty('--gone', '1')
  }
  const run = (): void => {
    const at = clock.current
    if (at.timer !== undefined || at.held.size || !at.left) return
    at.since = Date.now()
    at.timer = setTimeout(() => ((at.timer = undefined), (at.left = 0), done.current()), at.left)
    close(true)
  }
  const hold = (why: string): void => {
    const at = clock.current
    at.held.add(why)
    if (at.timer === undefined) return
    clearTimeout(at.timer)
    at.timer = undefined
    at.left = Math.max(0, at.left - (Date.now() - at.since))
    close(false)
  }
  const release = (why: string): void => {
    const at = clock.current
    if (!at.held.delete(why) || at.held.size || !at.left) return
    at.left = Math.max(1500, at.left)
    run()
  }
  useEffect(() => {
    const at = clock.current
    if (!active) return
    at.left = ms
    if (document.hidden) at.held.add('hidden')
    run()
    const seen = (): void => (document.hidden ? hold('hidden') : release('hidden'))
    document.addEventListener('visibilitychange', seen)
    return () => {
      document.removeEventListener('visibilitychange', seen)
      clearTimeout(at.timer)
      at.timer = undefined
      at.left = 0
      at.held.delete('hidden')
    }
  }, [ms, active, restart]) // eslint-disable-line react-hooks/exhaustive-deps
  return { onPointerEnter: () => hold('pointer'), onPointerLeave: () => release('pointer') }
}
