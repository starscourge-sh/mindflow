import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { chime } from '@/lib/sound'
import { useByKeys } from '@/lib/motion'
import { keyFor } from '@/lib/keys'
import { SheetKey } from './import-sheet'
import { Rolling } from './ui'
import { Kbd } from '../ui/kbd'
import { enterSandbox } from '@/lib/sandbox'
import { onboarding } from '@/lib/onboarding'

/** The widest its card is: as wide as its words up to here. */
const WIDE = 296

/**
 * One place pointed at, from elsewhere (What Haligtree can do's "Show me", What's new's "Show me"): lit up with the
 * rest of the window dimmed, a card beside it. The five-stop tour that used to run here after the welcome is cut
 * (cut list #55): Getting started and the page hints teach by doing. Esc or "Got it" ends it.
 */
type Stop = { title: string; text: string; keys?: string[]; at: string; /** Offer the sandbox too, for a power shown in your own notes. */ sandbox?: boolean
  /** The page this stop says what it is for: its own first-visit line is put away, so the page never says it again (13 Dec). */ page?: string }

/** What a keycap calls a key the Mac names otherwise. */
const CAP: Record<string, string> = { ' ': 'SPACE', Enter: '↵', Tab: '⇥', Backspace: '⌫', Escape: 'ESC', ArrowLeft: '←', ArrowRight: '→' }
const MARKS: [string, 'metaKey' | 'shiftKey' | 'altKey' | 'ctrlKey'][] = [['⌘', 'metaKey'], ['⇧', 'shiftKey'], ['⌥', 'altKey'], ['⌃', 'ctrlKey']]

/**
 * The keys to press, as the app's own small keycaps beside the name (the owner, 24 Dec: as large blocks they were
 * “cartoonish”). Each lights under your own finger, and pressing them all answers the card (`onDone`) and does what they
 * do. As they are set now: changed in Settings, the new ones.
 */
function KeyCaps({ keys, onDone, taken }: { keys: string[]; onDone: () => void; /** Its own key, which goes on to the app. */ taken: React.RefObject<KeyboardEvent | null> }): React.JSX.Element | null {
  // Any one of these does it; each one step or two pressed one after the other ("G D").
  const ways = keys.flatMap((one) => keyFor(one) || []).map((way) => way.split(' ').map((step) => step.match(/[⌃⌥⇧⌘]|[^⌃⌥⇧⌘]+/g) ?? [step]))
  const caps = ways.flat(2)
  const [down, setDown] = useState<Set<string>>(new Set())
  const latest = useRef({ ways, onDone })
  useEffect(() => void (latest.current = { ways, onDone }))
  useEffect(() => {
    // How many steps of each way are pressed so far.
    let along: number[] = []
    const onKey = (event: KeyboardEvent): void => {
      const held = new Set(MARKS.filter(([, mark]) => event[mark]).map(([cap]) => cap))
      if (event.type === 'keyup' || event.repeat) return void (event.type === 'keyup' && setDown(held))
      // The Mac says nothing of a letter let go while ⌘ is held: it comes up with ⌘.
      if (!['Meta', 'Shift', 'Alt', 'Control'].includes(event.key)) held.add(event.code.startsWith('Key') ? event.code.slice(3) : CAP[event.key] ?? event.key.toUpperCase())
      setDown(held)
      const { ways, onDone } = latest.current
      along = ways.map((way, at) => {
        const fits = (step: string[]): boolean => step.length === held.size && step.every((cap) => held.has(cap.toUpperCase()))
        const so = along[at] ?? 0
        return fits(way[so]) ? so + 1 : fits(way[0]) ? 1 : 0
      })
      // Left to go on to the app, which does what they do.
      if (along.some(Boolean)) taken.current = event
      if (ways.some((way, at) => along[at] === way.length)) onDone()
    }
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('keyup', onKey, true)
    return () => (window.removeEventListener('keydown', onKey, true), window.removeEventListener('keyup', onKey, true))
  }, [taken])
  if (!caps.length) return null
  return <span data-tour-keys="" className="flex shrink-0 gap-[3px]">{caps.map((cap, at) => <Kbd key={at} className="ims-cap" data-down={down.has(cap.toUpperCase()) ? '' : undefined}>{cap}</Kbd>)}</span>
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

  const taken = useRef<KeyboardEvent | null>(null)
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
      // The page has its keys under it (data-beside), for the ones the card shows: any other letter would act on what is dimmed.
      else if (event === taken.current || event.metaKey || event.ctrlKey || event.altKey || event.key === 'Shift') return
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
    <div role="dialog" data-beside="" aria-label="Where things are" className="fixed inset-0 z-[60]">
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
        <div className="flex items-center justify-between gap-3">
          <h2>{stop.title}</h2>
          {stop.keys && <KeyCaps key={at} keys={stop.keys} taken={taken} onDone={() => go(at + 1)} />}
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
