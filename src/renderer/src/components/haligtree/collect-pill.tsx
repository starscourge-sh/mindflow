import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { cue } from '@/lib/cues'
import { FLOAT } from '@/lib/float'
import { collectApi, stopCollect, useCollecting, type Collecting } from '@/lib/collect'
import { newLiftNow } from './blur-edge'
import { controlsIn, refuse, Tip, toast, Typed, whyFailed } from './ui'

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
      { duration: 220, easing: 'cubic-bezier(0.42, 0, 0.58, 1)' }
    )
  }, [now?.count])

  // On the line of the floating "New" (home.tsx [data-new-float]), just left of it, its foot on New's foot: the room
  // every page keeps under its last row for New (--mf-new-room) keeps the words clear of it too. A window with no
  // New (a note's own, or New turned off) has it in the same corner, and the same room kept while it shows (main.css).
  const [beside, setBeside] = useState<React.CSSProperties | null>(null)
  const pill = useRef<HTMLDivElement>(null)
  const drawn = !!shown
  useLayoutEffect(() => {
    if (!drawn) return
    const root = document.documentElement
    root.setAttribute('data-collect-on', '')
    const fab = document.querySelector<HTMLElement>('div[data-new-float]:not(:root)')
    const place = (): void => {
      const button = fab?.querySelector('button')?.getBoundingClientRect()
      if (button?.width) {
        // Lifted with New over a note's bar, by the same amount and on the same curve (blur-edge.tsx liftOnto).
        const lift = fab?.style.getPropertyValue('--mf-new-lift') || '0px'
        // On New's own line, read from where New stands in its page (before its lift), not the window's foot: a hint
        // line under the page put New above it, and the pill, 20px off the window's foot, sat on the hint's words (13 Dec frames).
        const holder = (fab?.offsetParent as HTMLElement | null)?.getBoundingClientRect()
        const bottom = holder ? Math.round(window.innerHeight - holder.bottom + (parseFloat(getComputedStyle(fab!).bottom) || 0)) : undefined
        const glide = 'translate 200ms cubic-bezier(0.42, 0, 0.58, 1), bottom 200ms cubic-bezier(0.42, 0, 0.58, 1), right 200ms cubic-bezier(0.42, 0, 0.58, 1), opacity 200ms'
        // Never over a control (ui.tsx controlsIn): beside New it reached left over the Journal's Day / Week / Month /
        // Year switch (13 Dec frames). Then it stands just over New instead, its right edge on New's.
        const size = pill.current?.getBoundingClientRect()
        const covers = !!size?.width && controlsIn({ left: button.left - 10 - size.width, right: button.left - 10, top: button.bottom - size.height, bottom: button.bottom }, [pill.current, fab]).length > 0
        if (covers) return setBeside({ right: Math.round(window.innerWidth - button.right), bottom: Math.round(window.innerHeight - button.top + 8), transition: glide })
        return setBeside({ right: Math.round(window.innerWidth - button.left + 10), bottom, translate: `0 calc(-1 * ${lift})`, transition: glide })
      }
      // No New (a note's own window): in the corner, lifted over the note's thought bar as New would be (blur-edge.tsx).
      const lift = newLiftNow()
      setBeside(lift ? { translate: `0 calc(-1 * ${lift})`, transition: 'translate 200ms cubic-bezier(0.42, 0, 0.58, 1), opacity 200ms' } : null)
    }
    place()
    const sizes = new ResizeObserver(place)
    const lifts = new MutationObserver(place)
    if (pill.current) sizes.observe(pill.current)
    if (fab) {
      sizes.observe(fab)
      lifts.observe(fab, { attributes: true, attributeFilter: ['style'] })
    }
    window.addEventListener('resize', place)
    window.addEventListener('haligtree:new-lift', place)
    return () => (
      root.removeAttribute('data-collect-on'),
      sizes.disconnect(),
      lifts.disconnect(),
      window.removeEventListener('resize', place),
      window.removeEventListener('haligtree:new-lift', place)
    )
  }, [drawn])

  if (!shown) return null
  const open = (): void => window.api.openInHome('capture', shown.id)
  return createPortal(
    <div
      ref={pill}
      data-collecting=""
      role="status"
      aria-live="polite"
      style={beside ?? undefined}
      className={`fixed right-5 bottom-5 z-30 flex max-w-[calc(100vw-24px)] flex-col rounded-2xl text-[0.7647rem] transition-opacity duration-200 ${leaving ? 'opacity-0' : 'animate-in fade-in-0 slide-in-from-bottom-2'} ${FLOAT}`}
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
          className="min-w-0 max-w-56 cursor-pointer truncate rounded-float px-2 py-1 text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground"
        >
          {shown.title}
        </button>
        <button
          type="button"
          data-collect-stop
          onMouseDown={(event) => event.preventDefault()}
          onClick={stopCollect}
          className="shrink-0 cursor-pointer rounded-md bg-foreground/[0.06] px-3 py-1 font-medium transition-[background-color,scale] hover:bg-foreground/10 active:scale-[0.97]"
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

// A copied picture that could not be kept, and why.
window.addEventListener('haligtree:collect-missed', (event) => refuse(`That picture was not collected: ${whyFailed((event as CustomEvent<string>).detail)}.`, 'error'))

// Stopped: what was kept, with Open and Undo, said by the one window main chose.
window.addEventListener('haligtree:collect-stopped', (event) => {
  const done = (event as CustomEvent<Collecting & { kept: boolean; locked?: boolean }>).detail
  if (!done) return
  // Locked while collecting: it took nothing more, and says so (the copies before the lock stay in it).
  if (done.locked) return toast(`“${done.title}” was locked, so collecting stopped`, undefined, 'info', { label: 'Open', key: 'O', run: () => window.api.openInHome('capture', done.id) })
  if (!done.kept) return toast('Nothing copied, so no note was kept', undefined, 'info')
  if (!done.count) return toast(`Nothing copied into “${done.title}”`, undefined, 'info')
  // Written in since the copies came, the note is left as it is: its words are never taken back with the copies.
  const undo = (): void => void collectApi()?.undo(done.id).then((undone) => undone || toast(`“${done.title}” was written in after the copies came, so it was left as it is`, undefined, 'warning'))
  toast(
    // A note made for it is in the Inbox, which the sidebar's tree of folders does not list: said, so it can be found
    // there later too (the owner, 12 Dec, of this notice: "where is it?"). In few words, so it fits one line of the box
    // (the work list: "1 copy kept in a new note in the Inbox" when a note was made, "1 copy kept in “<name>”" when it
    // went into a note you chose); Open goes to it either way.
    done.made ? `${copies(done.count)} kept in a new note in the Inbox` : `${copies(done.count)} kept in “${done.title}”`,
    undo,
    'success',
    { label: 'Open', key: 'O', run: () => window.api.openInHome('capture', done.id) },
    { type: 'capture', id: done.id, title: done.title }
  )
})

/**
 * Quick capture's own row says it instead (App.tsx, beside the sandbox's chip): the box is a card in a clear window,
 * and a pill floating under it sat on whatever came up there. The count, the note's name in its tip, and Stop.
 */
export function CollectChip(): React.JSX.Element | null {
  const now = useCollecting()
  if (!now) return null
  return (
    <Tip label={`Collecting what you copy into “${now.title}”`}>
      <span
        data-collecting=""
        role="status"
        className="mr-2 flex h-6 shrink-0 items-center gap-1.5 rounded-full bg-foreground/[0.06] pr-0.5 pl-2 text-xs whitespace-nowrap animate-in fade-in-0"
      >
        <span
          aria-hidden
          className="size-1.5 shrink-0 rounded-full bg-primary motion-safe:animate-pulse"
        />
        <span data-collect-count className="tabular-nums">
          {copies(now.count)}
        </span>
        <button
          type="button"
          data-collect-stop
          onMouseDown={(event) => event.preventDefault()}
          onClick={stopCollect}
          className="cursor-pointer rounded-sm px-2 py-0.5 font-medium transition-colors hover:bg-foreground/10"
        >
          Stop
        </button>
      </span>
    </Tip>
  )
}
