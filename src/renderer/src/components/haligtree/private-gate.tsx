import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'

import { Button } from '@/components/ui/button'
import { AliveIcon } from '@/components/ui/alive-icon'
import LockIcon from '@/components/ui/lock-icon'
import { EASE, shift } from '@/lib/motion'
import { chime } from '@/lib/sound'
import { privateLockSet } from '@/lib/haligtree'

/**
 * Touch ID for private notes (the owner, 8 Dec: "add to list"). Mac only: with “Lock private notes” on in Settings, a
 * private note's page opens only after the Mac has checked that it is you (main/private-lock.ts), and until then this
 * page stands in its place, saying so. The note itself is never read into the page while it is shut, so nothing of it
 * can be written over. One check opens them all, until the Mac's screen locks, it sleeps, or Haligtree quits.
 * Asked once, as a note's page opens (a note made private while you are in it is not shut on you).
 */

type Opened = { ok: true } | { ok: false; code: 'cancelled' | 'unavailable' | 'failed' | 'late'; message: string }

const SAID: Record<string, string> = {
  cancelled: 'Cancelled, so the note stays closed.',
  unavailable: 'This Mac cannot check it is you yet. Give it a password in System Settings, then try again.',
  failed: 'The Mac could not check it is you. Try again.',
  late: 'The Mac was not answered in time. Try again.'
}

/**
 * What a page may do: `open` shows the note; `shut` draws the lock page; `wait` draws nothing for the moment main takes to
 * answer. A private note is always asked about, since a window's own copy of the settings may be older than the switch;
 * only a window that has read the lock as off shows the note while it asks, so nothing flashes, and a stale "off" is put
 * right by the answer a few thousandths of a second later.
 */
/**
 * Whether this window has had a yes from the Mac: then a private note opened again is opened by main at once (it keeps
 * the check until the screen locks or the Mac sleeps), and the page waits on that answer drawing nothing, where it drew
 * the lock page for the moment the answer took (the owner, 17 Dec: "i unlocked the note, now every time i open it, the
 * lock flashes in for a split second"). If main has shut again since, the Mac asks, and the lock page comes with a no.
 */
let opened = false

export function usePrivateGate(id: string, isPrivate: boolean): { mode: 'open' | 'wait' | 'shut'; said: string | null; again: () => void } {
  const [state, setState] = useState<'open' | 'asking' | 'denied'>(() => (!isPrivate || privateLockSet() === false ? 'open' : 'asking'))
  const [said, setSaid] = useState<string | null>(null)
  const private_ = useRef(isPrivate)
  private_.current = isPrivate
  const ask = (): void => {
    void window.api.haligtree<Opened>('private:open').then((answer) => {
      if (answer.ok) return ((opened = true), setSaid(null), setState('open'))
      chime('nope')
      setSaid(SAID[answer.code] ?? answer.message)
      setState('denied')
    }, () => (setSaid(SAID.failed), setState('denied')))
  }
  useEffect(() => {
    // Another note's page: asked afresh for it. (Not on a note becoming private under your hands.)
    if (!private_.current) return setState('open')
    setSaid(null)
    if (privateLockSet() !== false) setState('asking')
    ask()
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps
  return { mode: state === 'open' ? 'open' : state === 'denied' || (privateLockSet() === true && !opened) ? 'shut' : 'wait', said, again: () => (setState('asking'), ask()) }
}

/** The page that stands in for a private note while it is shut. */
export function PrivateShut({ said, again }: { said: string | null; again: () => void }): React.JSX.Element {
  const button = useRef<HTMLButtonElement>(null)
  // The key that answers the box is already under the hand: Enter asks again.
  useEffect(() => button.current?.focus({ preventScroll: true }), [])
  return (
    <motion.div data-private-shut
      initial={{ opacity: 0, transform: shift('translateY(6px)') }}
      animate={{ opacity: 1, transform: shift('translateY(0px)') }}
      transition={{ duration: 0.22, ease: EASE, delay: 0.04 }}
      className="flex min-h-[22rem] min-w-0 flex-[1.4] flex-col items-center justify-center gap-5 px-8 text-center">
      <span className="flex size-11 items-center justify-center rounded-xl border bg-muted/40 text-muted-foreground">
        <AliveIcon icon={LockIcon} size={20} />
      </span>
      <div className="flex max-w-sm flex-col gap-1.5">
        <p className="text-[0.8824rem] leading-snug font-semibold text-foreground">This note is private</p>
        <p data-private-said className="text-sm leading-relaxed text-muted-foreground">{said ?? 'It opens with Touch ID, or your Mac’s password.'}</p>
      </div>
      <Button ref={button} size="lg" data-private-unlock onClick={() => (chime('tap'), again())} className="cursor-pointer gap-1.5 focus-visible:ring-0">
        Unlock
      </Button>
    </motion.div>
  )
}
