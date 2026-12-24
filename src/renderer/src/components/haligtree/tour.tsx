import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { chime } from '@/lib/sound'
import { still, useByKeys } from '@/lib/motion'
import { keyFor } from '@/lib/keys'
import { SheetKey } from './import-sheet'
import { Rolling } from './ui'
import { Kbd } from '../ui/kbd'
import { enterSandbox } from '@/lib/sandbox'
import { onboarding } from '@/lib/onboarding'

/** The widest its card is: as wide as its words up to here. */
const WIDE = 300

/**
 * One place pointed at, from elsewhere (What Haligtree can do's "Show me", What's new's "Show me"): lit up with the
 * rest of the window dimmed, a card beside it. The five-stop tour that used to run here after the welcome is cut
 * (cut list #55): Getting started and the page hints teach by doing. Esc or "Got it" ends it.
 */
type Stop = { title: string; text: string; keys?: string[]; at: string; /** Offer the sandbox too, for a power shown in your own notes. */ sandbox?: boolean
  /** The page this stop says what it is for: its own first-visit line is put away, so the page never says it again (13 Dec). */ page?: string }

/**
 * The keys to press, as the app's own small keycaps beside the name (the owner, 24 Dec: as large blocks they were
 * “cartoonish”): lit in one after the other as the card arrives, to show they are for pressing, and
 * lit under your own fingers as you press them. As they are set now: changed in Settings, the new ones.
 */
function KeyCaps({ keys }: { keys: string[] }): React.JSX.Element | null {
  const caps = keys.flatMap((one) => keyFor(one)?.split(' ') ?? []).flatMap((step) => step.match(/[⌃⌥⇧⌘]|[^⌃⌥⇧⌘]+/g) ?? [step])
  const [down, setDown] = useState<Set<string>>(new Set())
  useEffect(() => {
    const show = still() ? [] : caps.flatMap((cap, at) => [
      setTimeout(() => setDown((was) => new Set(was).add(cap)), 900 + at * 130),
      setTimeout(() => setDown(new Set()), 1360 + at * 60)
    ])
    const MARKS: [string, keyof KeyboardEvent][] = [['⌘', 'metaKey'], ['⇧', 'shiftKey'], ['⌥', 'altKey'], ['⌃', 'ctrlKey']]
    const onKey = (event: KeyboardEvent): void => {
      const held = new Set(MARKS.filter(([, held]) => event[held]).map(([mark]) => mark))
      // The Mac says nothing of a letter let go while ⌘ is held: it comes up with ⌘.
      if (event.type === 'keydown' && event.key.length === 1) held.add(event.code.startsWith('Key') ? event.code.slice(3) : event.key.toUpperCase())
      setDown(held)
    }
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('keyup', onKey, true)
    return () => (show.forEach(clearTimeout), window.removeEventListener('keydown', onKey, true), window.removeEventListener('keyup', onKey, true))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  if (!caps.length) return null
  return <span data-tour-keys="" className="flex shrink-0 gap-1">{caps.map((cap, at) => <Kbd key={at} className="ims-cap" data-down={down.has(cap.toUpperCase()) ? '' : undefined}>{cap}</Kbd>)}</span>
}

export function Tour(): React.JSX.Element | null {
  // -1 is closed.
  const [at, setAt] = useState(-1)
  // Each stop reached by a key is simply there; by a click it rises in.
  const keyed = useByKeys(at)
  // One thing pointed at from elsewhere (What Haligtree can do's Try it, What's new's Show me).
  const [stops, setStops] = useState<Stop[]>([])
  useEffect(() => {
    const point = (event: Event): void => (setStops([(event as CustomEvent<Stop>).detail]), setAt(0))
    window.addEventListener('haligtree:point', point)
    return () => window.removeEventListener('haligtree:point', point)
  }, [])

  // Page hints keep quiet under it.
  useEffect(() => void document.documentElement.toggleAttribute('data-touring', at >= 0), [at])
  const stop = stops[at] as Stop | undefined
  // Said here, a page's own line would say it again on the first visit: put away as the stop is shown.
  useEffect(() => {
    const page = stop?.page
    if (page) void onboarding.state().then((now) => { if (!now.hintsSeen.includes(page)) void onboarding.set({ hintsSeen: [...now.hintsSeen, page] }) })
  }, [stop?.page])
  // Where the lit part is, measured after layout and again when the window changes size.
  const [rect, setRect] = useState<DOMRect | null>(null)
  const card = useRef<HTMLDivElement>(null)
  const [cardH, setCardH] = useState(160)
  useLayoutEffect(() => {
    const el = card.current
    if (!el) return
    const watch = new ResizeObserver(() => setCardH(el.offsetHeight))
    watch.observe(el)
    return () => watch.disconnect()
  }, [at])
  useLayoutEffect(() => {
    const measure = (): void => setRect(stop?.at ? document.querySelector(stop.at)?.getBoundingClientRect() ?? null : null)
    if (stop?.at) document.querySelector(stop.at)?.scrollIntoView({ block: 'nearest' })
    measure()
    // The page under it may still be settling in.
    const again = setTimeout(measure, 260)
    window.addEventListener('resize', measure)
    return () => (clearTimeout(again), window.removeEventListener('resize', measure))
  }, [stop?.at])

  const end = (skipped: boolean): void => {
    chime(skipped ? 'away' : 'done')
    setAt(-1)
  }
  const go = (to: number): void => {
    if (to < 0) return void chime('nope')
    if (to >= stops.length) return end(false)
    chime('page')
    setAt(to)
  }
  useEffect(() => {
    if (at < 0) return
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') end(true)
      else if (event.key === 'ArrowRight' || event.key === 'Enter') go(at + 1)
      else if (event.key === 'ArrowLeft') go(at - 1)
      else return
      event.preventDefault()
      event.stopPropagation()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  })
  if (at < 0 || !stop) return null

  // A row in a list gets its own outline, never one that spills onto its neighbours.
  const pad = rect && rect.height < 48 ? 0 : 6
  // The card beside the lit part where it is a narrow column (the sidebar), else under or over it, never past the window's edges.
  const fit = (top: number): number => Math.max(16, Math.min(top, window.innerHeight - cardH - 16))
  // Never over the line Home has just said ("Your book, opened ..."): a card that would sit on it goes under it.
  const clear = (top: number, left: number): number => {
    const line = document.querySelector('[data-book-opened]')?.getBoundingClientRect()
    if (!line || !line.height || left > line.right || left + WIDE < line.left || top > line.bottom || top + cardH < line.top) return top
    return Math.min(line.bottom + 16, window.innerHeight - cardH - 16)
  }
  const beside = !!rect && rect.right + 16 + WIDE < window.innerWidth && rect.width < window.innerWidth * 0.4
  const style = !rect
    ? { top: '30%', left: '50%', transform: 'translateX(-50%)' }
    : beside
      ? { top: clear(fit(rect.top - 8), rect.right + pad + 14), left: rect.right + pad + 14 }
      : { top: rect.bottom + pad + 10 + cardH + 16 <= window.innerHeight ? rect.bottom + pad + 10 : fit(rect.top - pad - 10 - cardH), left: `clamp(16px, ${rect.left}px, calc(100vw - ${WIDE}px - 16px))` }
  return (
    <div role="dialog" aria-label="Where things are" className="fixed inset-0 z-[60]">
      {/* The dim, with a hole where the lit part is, outlined: one shadow, spread wide (a ring class would be overwritten by it). */}
      {rect ? (
        // Moved on a transform (its size set at once), and only when stepped by a click: by a key it is there at once, as the card is.
        <div
          className={`pointer-events-none absolute top-0 left-0 rounded-lg ${keyed ? '' : 'transition-transform duration-200 ease-(--mf-ease)'}`}
          style={{ transform: `translate(${rect.left - pad}px, ${rect.top - pad}px)`, width: rect.width + pad * 2, height: rect.height + pad * 2, boxShadow: '0 0 0 2px var(--primary), 0 0 0 9999px rgb(0 0 0 / 0.55)' }}
        />
      ) : (
        <div className="absolute inset-0 bg-black/55" />
      )}
      <div
        key={at}
        ref={card}
        className={`ims ims-tour absolute! ${keyed ? '' : 'animate-in fade-in-0 slide-in-from-bottom-2 duration-200'}`}
        style={{ ...style, maxWidth: `min(${WIDE}px, calc(100vw - 2rem))` }}
      >
        <div className="flex items-center gap-2.5">
          <h2>{stop.title}</h2>
          {stop.keys && <KeyCaps key={at} keys={stop.keys} />}
        </div>
        <p className="ims-say">{stop.text}</p>
        <div className="ims-foot">
          {/* How far along, only where there is more than one place to be shown. */}
          {stops.length > 1 && <Rolling text={`${at + 1} of ${stops.length}`} className="ims-soft ims-left" />}
          {stops.length > 1 && <SheetKey look="bare" onClick={() => end(true)}>Skip</SheetKey>}
          {stop.sandbox && <SheetKey look="bare" onClick={() => (setAt(-1), void enterSandbox())}>Try in the sandbox</SheetKey>}
          {at > 0 && <SheetKey look="bare" onClick={() => go(at - 1)}>Back</SheetKey>}
          <SheetKey look="main" onClick={() => go(at + 1)}>{stops.length === 1 ? 'Got it' : at === stops.length - 1 ? 'Done' : 'Next'}</SheetKey>
        </div>
      </div>
    </div>
  )
}
