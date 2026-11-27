import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { animate, motion, motionValue } from 'motion/react'
import { EASE, still } from '@/lib/motion'
import { tapeReady } from '@/lib/pill-open'
import { chime } from '@/lib/sound'
import { wornStyle } from '@/lib/theme'
import { LIFT, SOLID } from '@/lib/float'
import { carryWindow } from '@/lib/carry'
import { Plus } from 'lucide-react'
import type { PillPeek } from '../../../../preload'

/**
 * What a card's pill reads, said by the card itself as its words change (goal-beacon.tsx, today-sticky.tsx,
 * sticky-note.tsx), so the pill and the card never disagree: a goal's days are its card's, Today's count its list's.
 * The mark: a ring of how much is gone (a goal's time, Today's ticks) in its colour, or a note's paper as a dot.
 */
export type PillWords = { words: string; number?: string; ring?: { gone: number; ink: string }; dot?: string; warm?: string }
let said: PillWords = { words: '' }
const heard = new Set<() => void>()
const listen = (one: () => void): (() => void) => (heard.add(one), () => void heard.delete(one))
/** A card's pill, told what it reads now. */
export function usePillWords(words: PillWords | null): void {
  const key = JSON.stringify(words)
  useEffect(() => {
    if (!words) return
    said = words
    for (const one of heard) one()
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
}

/** The pill's own slide in from the edge (the tabs' own spring before pills). */
const SPRING = { type: 'spring', stiffness: 420, damping: 34, mass: 0.8 } as const
/**
 * The pill opening into its card: the session pill's island spring in feel (a little give past the end, focus-pill.tsx),
 * timed for a card ten times the pill's height so the growth is spread over the whole opening (about 480ms, no 50ms
 * stretch past about 60 points on a 300-point card) rather than gathered into one burst.
 */
const OPEN = { type: 'spring', visualDuration: 0.48, bounce: 0.18 } as const
/** Folding back: quicker and plain, no give, still spread enough that it never jumps. */
const CLOSE = { type: 'spring', visualDuration: 0.38, bounce: 0 } as const
type Box = { x: number; y: number; width: number; height: number }
/** The pill and the card it grows into, in window points, measured once per opening. */
type Shape = { start: Box; paper: Box; edge: 'left' | 'right'; round: number; corner: number; room: { width: number; height: number } }
/** A glass card's window (the setting): its pill is frosted on the Mac's blur, as the card is. */
const GLASS = new URLSearchParams(location.search).has('glass')
/** Glass fills its window; paper keeps room round the card for its lean and shadow (main's insetOf). */
const INSET = GLASS ? 0 : 20
/**
 * A tab in the desk's stack (main's TAB_W, TAB_H, TAB_ROOM): upright against the screen's edge, its window keeping
 * clear room on its inner side and above it; at rest only STRIP points of it show, its colour, as the reference's do.
 */
const TAB_W = 26
const TAB_H = 104
const TAB_ROOM = 10
const TAB_TOP = 4
const STRIP = 5

/**
 * A card folded at the screen's edge (main's shapeCard and layStack): one line in the desk's stack, read at a glance,
 * the session bubble's own pill (same paper, edge, lift, type and round ends). Clicked, the pill itself grows into
 * its card beside the stack (one surface: the pill is hidden while its card is out), and once grown the card is pinned
 * open where it stands. Pointing at a pill opens nothing (25 Nov: it opened on its own under the pointer that had just
 * pressed its card's −). The card stays drawn under it, only hidden, so it comes out whole with nothing to load.
 */
export function DeskPill(): React.JSX.Element | null {
  const [peek, setPeek] = useState<PillPeek | null>(null)
  // Folded or opened by a key (⌃⌥⌘H): there at once, no motion.
  const [instant, setInstant] = useState(false)
  const words = useSyncExternalStore(listen, () => said)
  const pill = useRef<HTMLButtonElement>(null)
  // The stack's last tab past six stands for the cards past it: it says how many, and a click lists them.
  const [more, setMore] = useState(0)
  useEffect(() => window.api.onPillMore(setMore), [])
  // The pointer near the stack (main's stackNear): every tab out of its strip.
  const [near, setNear] = useState(false)
  useEffect(() => window.api.onStackNear(setNear), [])
  // The stack's last tab carries the “+” under it; which edge the stack stands on comes with it.
  const [plus, setPlus] = useState(false)
  useEffect(() => window.api.onPillPlus((on) => setPlus(on)), [])

  useEffect(() => {
    const root = document.getElementById('root')
    if (!root) return
    let was: PillPeek | null = null
    // 0: the pill, 1: the card. One value drives the whole shape, so a pointer back on it midway reverses from there.
    const grown = motionValue(0)
    let run: ReturnType<typeof animate> | undefined
    let fading: Animation | undefined
    let shape: Shape | null = null
    const clamp = (value: number): number => Math.min(1, Math.max(0, value))
    const draw = (): void => {
      if (!shape) return
      const p = grown.get()
      const t = clamp(p)
      const { start, paper, edge, round, corner, room } = shape
      const mix = (a: number, b: number): number => a + (b - a) * t
      // The paper comes out of its tab: a sliver at the stack's side of the card, level with the tab, opening toward the
      // screen's middle and down to the card's own size, the corners from the tab's to the card's own (concentric with
      // the room round it). It stops at the card's own size (the spring may pass 1; the card does not stretch past it).
      const left = mix(start.x, paper.x)
      const top = mix(start.y, paper.y)
      const width = mix(start.width, paper.width)
      const height = mix(start.height, paper.height)
      root.style.clipPath = `inset(${top}px ${room.width - left - width}px ${room.height - top - height}px ${left}px round ${mix(round, corner)}px)`
      // A little slide out of the stack as it opens.
      root.style.transform = `translateX(${(edge === 'right' ? 14 : -14) * (1 - t)}px)`
      // The card's own words: its first line comes in as the shape opens, the rest once it is mostly open.
      root.style.setProperty('--pill-head', String(clamp((p - 0.25) / 0.3)))
      root.style.setProperty('--pill-body', String(clamp((p - 0.55) / 0.4)))
      // The tape hangs above the card. It stays hidden until the clip has cleared it, so it is never shown cut.
      root.style.setProperty('--pill-later', String(tapeReady(p, paper.y)))
    }
    grown.on('change', draw)
    // Grown all the way (or opened by a key): the card as it is, nothing cut, moved or faded.
    const settle = (): void => {
      run?.stop()
      run = undefined
      fading?.cancel()
      fading = undefined
      shape = null
      delete root.dataset.growing
      root.style.clipPath = ''
      root.style.transform = ''
      root.style.transformOrigin = ''
      root.style.removeProperty('--pill-head')
      root.style.removeProperty('--pill-body')
      root.style.removeProperty('--pill-later')
    }
    // The tab and the card it opens into, in the card's own room (the root, laid where main put the card), measured
    // once per opening: the card's paper, and where its tab stands beside it.
    const measure = (now: PillPeek): Shape => {
      const { pill: tab, card } = now.opened!
      const paper = { x: INSET, y: INSET, width: card.width - 2 * INSET, height: card.height - 2 * INSET }
      // Level with the tab, inside the paper: the sliver it opens from, on the paper's side toward the stack.
      const y = Math.min(paper.y + paper.height - 1, Math.max(paper.y, tab.y - card.y))
      const height = Math.max(1, Math.min(tab.height, paper.y + paper.height - y))
      const start = { x: now.side === 'right' ? paper.x + paper.width : paper.x, y, width: 0, height }
      const element = root.querySelector<HTMLElement>('[data-goal-card], [data-goals-sticky], .mf-card')
      const round = wornStyle() === 'paper' ? 0 : 8
      const corner = element ? parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0 : 0
      return { start, paper, edge: now.side, round, corner, room: { width: card.width, height: card.height } }
    }
    // One motion at a time, from wherever the last one was (Motion carries its speed on); only the one still running says it has ended.
    const spring = (to: number, how: typeof OPEN | typeof CLOSE, then: () => void): void => {
      run?.stop()
      root.dataset.growing = ''
      const me = animate(grown, to, how)
      run = me
      void me.then(() => run === me && ((run = undefined), then()))
    }
    // Reduce motion or the app's Motion off: the card fades in or out where it stands, nothing grows.
    const fade = (into: boolean, then: () => void): void => {
      fading?.cancel()
      const me = root.animate([{ opacity: into ? 0 : 1 }, { opacity: into ? 1 : 0 }], { duration: into ? 160 : 120, easing: 'ease-out', fill: 'forwards' })
      fading = me
      void me.finished.then(() => fading === me && then(), () => undefined)
    }
    const off = window.api.onBeaconPeek((now, byKey = false) => {
      const from = was
      was = now
      setInstant(byKey)
      setPeek(now)
      settle()
      // In this same task as the card is shown, never a frame of the two together.
      if (pill.current) pill.current.style.visibility = now?.opened ? 'hidden' : 'visible'
      const html = document.documentElement
      if (now?.opened) {
        html.setAttribute('data-pill-open', now.side)
        // The card's own room in the window, where main put it beside the stack.
        html.style.setProperty('--pill-card', `${now.opened.card.width}px`)
        html.style.setProperty('--pill-left', `${now.opened.card.x}px`)
        html.style.setProperty('--pill-top', `${now.opened.card.y}px`)
        html.style.setProperty('--pill-tall', `${now.opened.card.height}px`)
      } else {
        html.removeAttribute('data-pill-open')
        for (const one of ['--pill-card', '--pill-left', '--pill-top', '--pill-tall']) html.style.removeProperty(one)
      }
      // A pill: the card under it is kept, hidden in this same task, so it never shows whole for a frame.
      root.style.visibility = now && !now.opened ? 'hidden' : ''
      grown.jump(1)
      if (!now?.opened || from?.opened) return
      // Grown all the way, the card is pinned where it stands (main's pinCard): the window becomes the card alone.
      const pin = (): void => (settle(), window.api.pinSticky(true))
      if (byKey) return pin()
      if (still()) return fade(true, pin)
      // Clicked, the pill becomes the card: drawn as the pill in this same task, before the window's new size is
      // drawn, then sprung open on the session pill's own spring, the card's words coming in as it opens.
      shape = measure(now)
      grown.jump(0)
      draw()
      spring(1, OPEN, pin)
    })
    // The pointer gone from it (main watches): back into its pill, then main makes it the pill; back on it midway, out
    // again from where it is.
    const offFold = window.api.onBeaconFold((on) => {
      if (!was?.opened) return
      if (still()) return on ? fade(false, () => window.api.beaconFolded()) : fade(true, settle)
      if (!on) return shape ? spring(1, OPEN, settle) : undefined
      shape ??= measure(was)
      draw()
      // Exits are quicker and plainer than entrances: no give at the end.
      spring(0, CLOSE, () => window.api.beaconFolded())
    })
    return () => (off(), offFold(), settle(), grown.destroy())
  }, [])

  // A press anywhere on the card it opened pins it too, and the press still does what it does there (a tick, a link).
  const opened = !!peek?.opened
  useEffect(() => {
    if (!opened) return
    const pin = (event: PointerEvent): void => void (event.target instanceof Element && event.target.closest('#root') && window.api.pinSticky(true))
    window.addEventListener('pointerdown', pin, true)
    return () => window.removeEventListener('pointerdown', pin, true)
  }, [opened])
  // Pressed and moved a little, a pill carries the whole stack (main's carryStack), from the point it was taken by;
  // pressed and let go where it was, it is a click.
  const press = useRef<PointerEvent | null>(null)
  const carried = useRef(false)
  if (!peek) return null
  const right = peek.side === 'right'
  const at = peek.opened?.pill
  // Where the tab stands in its window: flush with the screen's edge, the clear room on its inner side (main's pillWindow).
  const left = at ? at.x : right ? TAB_ROOM : 0
  const top = at ? at.y : TAB_TOP
  // At rest a thin strip of its colour at the edge; the pointer near the stack, the whole tab, its name set sideways.
  const out = near || !!peek.opened
  const tuck = right ? TAB_W - STRIP : -(TAB_W - STRIP)
  const rest = `translateX(${out ? 0 : tuck}px)`
  const away = right ? TAB_W : -TAB_W
  // On glass (windows/sticky.tsx tells main its shape) it comes in at full strength, sliding out from the edge: the
  // Mac's blur under it cannot fade, so a tab fading in over it would show the blur alone first.
  const frosted = GLASS && !matchMedia('(prefers-reduced-transparency: reduce)').matches && !('solid' in document.documentElement.dataset)
  // Its colour: a note's paper, a goal's ring, laid over the tab's ground; what the strip shows at rest.
  const tone = words.dot ?? words.ring?.ink ?? 'var(--mf-pill-dot)'
  const name = more ? `${more} more` : words.words.trim()
  const lift = { ['--pill-solid' as string]: SOLID, ['--pill-lift' as string]: wornStyle() === 'paper' ? 'none' : LIFT }
  // Outside the card's own root: the card grows, moves and is cut while the tab stays where it stands, drawn over nothing.
  return createPortal(
    <div data-clear className="pointer-events-none fixed inset-0 z-50" style={{ visibility: 'visible' }}>
      <motion.button
        ref={pill}
        type="button"
        data-desk-pill={more ? 'more' : peek.opened ? 'open' : 'folded'}
        data-stack-near={out ? 'out' : 'strip'}
        aria-label={more ? `${more} more on the desk` : `${words.words}${words.number ? `, ${words.number}` : ''}. Click to open`}
        onPointerDown={(event) => void (event.button === 0 && ((press.current = event.nativeEvent), (carried.current = false)))}
        onPointerMove={(event) => {
          const down = press.current
          if (!down || carried.current || !(event.buttons & 1) || Math.hypot(event.screenX - down.screenX, event.screenY - down.screenY) < 4) return
          carried.current = true
          carryWindow(down, event.currentTarget)
        }}
        onPointerUp={() => void (press.current = null)}
        onClick={(event) => carried.current ? void (carried.current = false) : (more ? (chime('tap'), window.api.pillMore(event.clientX, event.clientY)) : (chime('pin'), window.api.pinSticky(true)))}
        // A full transform string, not Motion's x: on this Motion (14.0) only that runs on the compositor.
        initial={still() || instant || peek.opened ? false : { opacity: frosted ? 1 : 0, transform: `translateX(${away}px)` }}
        animate={{ opacity: 1, transform: peek.nudge && !still() ? [away, tuck * 0.2, tuck * 0.9, tuck * 0.6, out ? 0 : tuck].map((x) => `translateX(${x}px)`) : rest }}
        transition={peek.nudge ? { duration: 0.7, ease: EASE } : still() ? { duration: 0 } : SPRING}
        style={{
          // Its ground and lift (main.css [data-desk-pill]): the session bubble's solid, or frosted on the Mac's blur.
          ...lift,
          left, top, width: TAB_W, height: TAB_H,
          // While its card is out the tab is the card: it grew out of the tab, so a tab left standing beside it read as
          // a second thing. Folded back, the tab shows again in the same task as main makes the window a tab.
          visibility: peek.opened ? 'hidden' : 'visible'
        }}
        className={`pointer-events-auto absolute flex cursor-pointer flex-col items-center overflow-hidden border py-2 font-sans text-foreground transition-[scale] duration-150 active:scale-[0.97] ${right ? 'rounded-l-[8px] border-r-0' : 'rounded-r-[8px] border-l-0'}`}
      >
        {/* Its colour over the tab's ground, with a fine inner edge so a dark note's strip still shows on a dark desktop: the
            strip at rest is this. */}
        <span aria-hidden className="pointer-events-none absolute inset-0" style={{ background: `color-mix(in oklab, ${tone} 42%, transparent)`, boxShadow: `inset ${right ? 1 : -1}px 0 0 color-mix(in oklab, var(--foreground) 28%, transparent)` }} />
        {/* Its name, set sideways, there only while the tab is out: at rest the strip is its colour alone. Its days or count
            are its ring's and its card's (and in its label): set across a tab this narrow they wrapped past its edge. */}
        <span className="relative flex min-h-0 flex-1 flex-col items-center gap-1.5 transition-opacity duration-150 ease-out motion-reduce:transition-none" style={{ opacity: out ? 1 : 0 }}>
          {!more && <PillMark words={words} />}
          <span data-pill-words className="min-h-0 flex-1 truncate text-[10.5px] leading-none font-semibold tracking-[0.04em] uppercase [writing-mode:vertical-rl]">{name}</span>
        </span>
      </motion.button>
      {/* The stack's “+”, under its last tab: a new note, out on the desktop. Out with the tabs, gone with them. */}
      {plus && !peek.opened && (
        <motion.button type="button" data-stack-plus aria-label="New sticky note" title="New sticky note"
          onClick={() => (chime('pin'), window.api.newStickyNote())}
          initial={false}
          animate={{ opacity: out ? 1 : 0, transform: rest }}
          transition={still() ? { duration: 0 } : SPRING}
          style={{ ...lift, left: left + (TAB_W - 20) / 2, top: top + TAB_H + 3, width: 20, height: 20, pointerEvents: out ? 'auto' : 'none' }}
          data-desk-pill="plus"
          className="absolute flex cursor-pointer items-center justify-center rounded-full border text-muted-foreground transition-[scale,color] duration-150 hover:text-foreground active:scale-[0.92]">
          <Plus className="size-3" strokeWidth={2.25} />
        </motion.button>
      )}
    </div>,
    document.body
  )
}

/** The pill's small mark: a ring of how much is gone, or a note's paper as a dot. */
function PillMark({ words }: { words: PillWords }): React.JSX.Element {
  // Drawn, not a bordered box: a look that prints flat (Paper) takes borders away, and a plain paper dot on a paper pill
  // was then nothing at all. Its ring is the ink's, so it shows on every look.
  if (!words.ring) return (
    <svg aria-hidden data-pill-dot viewBox="0 0 10 10" className="size-2.5 shrink-0">
      <circle cx="5" cy="5" r="4.25" style={{ fill: words.dot ?? 'var(--mf-pill-dot)' }} stroke="currentColor" strokeOpacity={0.5} strokeWidth={1.5} />
    </svg>
  )
  const R = 5.5
  const round = 2 * Math.PI * R
  return (
    <svg aria-hidden data-pill-ring viewBox="0 0 14 14" className="size-3.5 shrink-0 -rotate-90">
      <circle cx="7" cy="7" r={R} fill="none" stroke="currentColor" strokeOpacity={0.18} strokeWidth={2} />
      <circle cx="7" cy="7" r={R} fill="none" stroke={words.ring.ink} strokeWidth={2} strokeLinecap="round" strokeDasharray={`${round * Math.min(1, Math.max(0, words.ring.gone))} ${round}`} />
    </svg>
  )
}
