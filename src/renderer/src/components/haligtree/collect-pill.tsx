import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { cue } from '@/lib/cues'
import { FLOAT } from '@/lib/float'
import { collectApi, stopCollect, useCollecting, type Collecting } from '@/lib/collect'
import { toast, Typed } from './ui'

/** Said once ever, the first time it is on: what to do now. */
const TOLD = 'mf-collect-told'
/** Said before (in this window or another, any day): the hint is not said again. Read as the window opens. */
const toldBefore = !!localStorage.getItem(TOLD)
const copies = (n: number): string => (n === 1 ? '1 copy' : `${n.toLocaleString()} copies`)

/**
 * While Haligtree collects what you copy (main/collect.ts), every window shows it: a small pill at the foot of the
 * window, "Collecting · 3 copies", the note's name (a click opens it) and Stop. A copy coming in gives a soft cue in
 * one window and rolls the count here. Stopped from anywhere, the window that speaks for the app says what was kept,
 * with Open and Undo.
 */
export function CollectPill(): React.JSX.Element | null {
  const now = useCollecting()
  // Drawn on its way out too, so it fades rather than vanishing: the last state stays until the fade is done.
  const [shown, setShown] = useState<Collecting | null>(now)
  if (now && now !== shown) setShown(now)
  const leaving = !now && !!shown
  useEffect(() => {
    if (!leaving) return
    const gone = setTimeout(() => setShown(null), 180)
    return () => clearTimeout(gone)
  }, [leaving])
  const count = useRef<HTMLSpanElement>(null)

  // The first time ever: the hint types in under it, until the first copy lands.
  const [hintFor, setHintFor] = useState<string | null>(null)
  if (now && !toldBefore && hintFor === null) setHintFor(now.id)
  const hint = !!shown && shown.id === hintFor && !shown.count
  useEffect(() => void (hint && localStorage.setItem(TOLD, '1')), [hint])
  useEffect(() => {
    if (!now?.count) return
    // The new count arrives with a small lift, so a copy is seen landing from the corner of the eye.
    count.current?.animate(
      [
        { transform: 'translateY(3px)', opacity: 0.4 },
        { transform: 'none', opacity: 1 }
      ],
      { duration: 220, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
    )
  }, [now?.count])

  // Quick capture is a card in a larger clear window: the pill sits just under the card, never alone at the window's foot.
  const [under, setUnder] = useState<{ top: number; left: number } | null>(null)
  const drawn = !!shown
  useLayoutEffect(() => {
    if (!drawn || !('overhang' in document.documentElement.dataset)) return
    const card = document.querySelector('.app-container')
    if (!card) return
    const place = (): void => {
      const box = card.getBoundingClientRect()
      setUnder({ top: Math.round(box.bottom + 10), left: Math.round(box.left + box.width / 2) })
    }
    place()
    const sizes = new ResizeObserver(place)
    sizes.observe(card)
    window.addEventListener('resize', place)
    return () => (sizes.disconnect(), window.removeEventListener('resize', place))
  }, [drawn])

  if (!shown) return null
  const open = (): void => window.api.openInHome('capture', shown.id)
  return createPortal(
    <div
      data-collecting=""
      role="status"
      aria-live="polite"
      style={under ? { top: under.top, left: under.left, bottom: 'auto' } : undefined}
      className={`fixed bottom-24 left-1/2 z-[60] flex max-w-[calc(100vw-24px)] -translate-x-1/2 flex-col rounded-2xl text-[13px] transition-[opacity,translate] duration-200 ${leaving ? 'translate-y-1 opacity-0' : 'animate-in fade-in-0 slide-in-from-bottom-2'} ${FLOAT}`}
    >
      <div className="flex min-w-0 items-center gap-2 py-1.5 pr-1.5 pl-3.5">
        <span
          aria-hidden
          className="size-2 shrink-0 rounded-full bg-primary motion-safe:animate-pulse"
        />
        <span className="shrink-0 whitespace-nowrap">
          Collecting ·{' '}
          <span ref={count} data-collect-count className="inline-block tabular-nums">
            {copies(shown.count)}
          </span>
        </span>
        <button
          type="button"
          data-collect-open
          title="Open the note"
          onMouseDown={(event) => event.preventDefault()}
          onClick={open}
          className="min-w-0 max-w-56 cursor-pointer truncate rounded-full px-2 py-1 text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground"
        >
          {shown.title}
        </button>
        <button
          type="button"
          data-collect-stop
          onMouseDown={(event) => event.preventDefault()}
          onClick={stopCollect}
          className="shrink-0 cursor-pointer rounded-full bg-foreground/[0.06] px-3 py-1 font-medium transition-[background-color,scale] hover:bg-foreground/10 active:scale-[0.97]"
        >
          Stop
        </button>
      </div>
      {hint && (
        <p data-collect-hint className="px-3.5 pb-2 text-xs text-muted-foreground">
          <Typed text="Copy anything, anywhere. It lands here." delay={300} />
        </p>
      )}
    </div>,
    document.body
  )
}

// A copy came in: this window is the one that speaks for the app (main picks one), so its cue sounds once.
window.addEventListener('haligtree:collect-cue', () => cue('collect-item'))

// Stopped: what was kept, with Open and Undo, said by the one window main chose.
window.addEventListener('haligtree:collect-stopped', (event) => {
  const done = (event as CustomEvent<Collecting & { kept: boolean }>).detail
  if (!done) return
  if (!done.kept) return toast('Nothing copied, so no note was kept', undefined, 'info')
  if (!done.count) return toast(`Nothing copied into “${done.title}”`, undefined, 'info')
  const undo = (): void => void collectApi()?.undo(done.id)
  toast(
    `${copies(done.count)} kept in “${done.title}”`,
    undo,
    'success',
    { label: 'Open', key: 'O', run: () => window.api.openInHome('capture', done.id) },
    { type: 'capture', id: done.id, title: done.title }
  )
})
