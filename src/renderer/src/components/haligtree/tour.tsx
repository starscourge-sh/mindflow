import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { chime } from '@/lib/sound'
import { useByKeys } from '@/lib/motion'
import { Button } from '@/components/ui/button'
import { Kbd, Rolling, Pressed } from './ui'
import { enterSandbox } from '@/lib/sandbox'
import { onboarding } from '@/lib/onboarding'
import { APP_NAME } from '../../../../main/name'

/**
 * Five places to know, after the welcome's Start fresh, and again whenever
 * asked (Settings, Help; Home's hint): where captures wait, where things come
 * back, the box over any app, where to find anything, and the checklist that
 * shows the rest. Each lit up with the rest of the window dimmed. The ideas
 * themselves are the welcome's (welcome.tsx); this only says where things
 * are. Esc ends it; seen to the end, Getting started ticks it.
 */
type Stop = { title: string; text: string; keys?: string[]; at: string; /** Offer the sandbox too, for a power shown in your own notes. */ sandbox?: boolean
  /** The page this stop says what it is for: its own first-visit line is put away, so the page never says it again (13 Dec). */ page?: string }
const STOPS: Stop[] = [
  { title: 'Your Inbox', at: '[data-tour="inbox"]', page: 'inbox', keys: ['G I'], text: 'Everything you catch waits here. Nothing to tidy as you write: that comes later, a few minutes at a time.' },
  { title: 'Review', at: '[data-tour="review"]', page: 'review', keys: ['G R'], text: 'What you keep comes back here, a few cards a day. Each one you know waits longer before it comes again.' },
  { title: 'Quick capture', at: '', keys: ['⌘.'], text: 'Opens over any app. Write the thought, press ⌘↵, and you are back where you were.' },
  { title: 'Find anything', at: '[data-tour="search"]', keys: ['⌘K'], text: `Every note, and every action ${APP_NAME} has. Press ? for every key.` },
  { title: 'Getting started', at: '[data-tour="started"]', text: 'A short list of firsts. It ticks itself as you do them, and goes a few days after you are done.' }
]

export function Tour(): React.JSX.Element | null {
  // -1 is closed.
  const [at, setAt] = useState(-1)
  // Each stop reached by a key is simply there; by a click it rises in.
  const keyed = useByKeys(at)
  // The three stops, or one thing pointed at from elsewhere (What Haligtree can do's Try it, What's new's Show me).
  const [stops, setStops] = useState(STOPS)
  useEffect(() => {
    // Only the stops there to point at: Getting started, once gone, or away from Home, is left out.
    const start = (): void => (setStops(STOPS.filter((one) => !one.at || document.querySelector(one.at))), setAt(0))
    const point = (event: Event): void => (setStops([(event as CustomEvent<Stop>).detail]), setAt(0))
    window.addEventListener('haligtree:tour-stops', start)
    window.addEventListener('haligtree:point', point)
    return () => (window.removeEventListener('haligtree:tour-stops', start), window.removeEventListener('haligtree:point', point))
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
    // The whole tour seen: Getting started ticks it.
    if (!skipped && stops.length > 1) void onboarding.mark('tour')
    // Gone through to the end: Home's line, which offered it, folds away.
    if (!skipped) window.dispatchEvent(new CustomEvent('haligtree:toured'))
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
    if (!line || !line.height || left > line.right || left + 320 < line.left || top > line.bottom || top + cardH < line.top) return top
    return Math.min(line.bottom + 16, window.innerHeight - cardH - 16)
  }
  const beside = !!rect && rect.right + 16 + 320 < window.innerWidth && rect.width < window.innerWidth * 0.4
  const style = !rect
    ? { top: '30%', left: '50%', transform: 'translateX(-50%)' }
    : beside
      ? { top: clear(fit(rect.top - 8), rect.right + pad + 14), left: rect.right + pad + 14 }
      : { top: rect.bottom + pad + 10 + cardH + 16 <= window.innerHeight ? rect.bottom + pad + 10 : fit(rect.top - pad - 10 - cardH), left: Math.max(16, Math.min(rect.left, window.innerWidth - 336)) }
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
        className={`absolute w-[min(20rem,calc(100vw-2rem))] rounded-xl border bg-background p-4 text-body shadow-(--mf-panel-shadow) ${keyed ? '' : 'animate-in fade-in-0 slide-in-from-bottom-2 duration-200'}`}
        style={style}
      >
        <div className="mb-1 flex items-center gap-2">
          <span className="font-heading text-heading font-semibold text-foreground">{stop.title}</span>
          {stop.keys && <span className="flex gap-1">{stop.keys.map((key) => <Pressed key={key} keys={key} />)}</span>}
          {stops.length > 1 && <Rolling text={`${at + 1} of ${stops.length}`} className="ml-auto text-meta tabular-nums text-muted-foreground" />}
        </div>
        <p className="leading-relaxed text-muted-foreground">{stop.text}</p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {stops.length > 1 && <Button size="sm" variant="ghost" onClick={() => end(true)}>Skip <Kbd>Esc</Kbd></Button>}
          {stop.sandbox && <Button size="sm" variant="ghost" onClick={() => (setAt(-1), void enterSandbox())}>Try in the sandbox</Button>}
          <span className="flex-1" />
          {at > 0 && <Button size="sm" variant="ghost" onClick={() => go(at - 1)}>Back</Button>}
          <Button size="sm" onClick={() => go(at + 1)}>{stops.length === 1 ? 'Got it' : at === stops.length - 1 ? 'Done' : 'Next'} <Kbd>↵</Kbd></Button>
        </div>
      </div>
    </div>
  )
}
