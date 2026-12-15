import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { animate, motion, motionValue } from 'motion/react'
import { EASE, still } from '@/lib/motion'
import { chime } from '@/lib/sound'
import { wornStyle } from '@/lib/theme'
import { SOLID } from '@/lib/float'
import { carryWindow } from '@/lib/carry'
import { countPointerOn } from '@/lib/card-pointer'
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

/** A tab's card sliding out from the edge, and back behind it to its capsule. */
const SPRING = { duration: 0.35, ease: [0.42, 0, 0.58, 1] as const } as const
/**
 * A tab's card sliding out: the session pill's island spring in feel (a little give past the end, focus-pill.tsx),
 * about 480ms, so a card's whole width travels as one glide rather than one burst.
 */
const OPEN = { duration: 0.35, ease: [0.42, 0, 0.58, 1] as const } as const
/** Sliding back: quicker and plain, no give, still spread enough that it never jumps. */
const CLOSE = { duration: 0.35, ease: [0.42, 0, 0.58, 1] as const } as const
type Box = { x: number; y: number; width: number; height: number }
/** The card a tab opens, in its own room's points, measured once per opening. */
type Shape = { paper: Box; edge: 'left' | 'right'; room: { width: number; height: number } }
/** A glass card's window (the setting): its pill is frosted on the Mac's blur, as the card is. */
const GLASS = new URLSearchParams(location.search).has('glass')
/** Glass fills its window; paper keeps room round the card for its lean and shadow (main's insetOf). */
const INSET = GLASS ? 0 : 20
/**
 * A tab's row in the desk's stack (main's TAB_W, TAB_H, TAB_ROOM): against the screen's edge, as wide as its card at
 * its widest, its window keeping clear room on its inner side and above and below it for the card's shadow.
 */
const TAB_W = 240
const TAB_H = 36
const TAB_ROOM = 18
const TAB_TOP = 6
/** The card's height in its row, and how far in from the screen's edge it stands, all four corners round. */
const CARD_H = 34
const EDGE = 6
/** At rest: a capsule of the card's colour, standing this far in from the edge, never glued to it. */
const GRIP = { width: 4, height: 30, in: 3 }
/** The “+” under the last tab: a small card of the same make, this far under the last row (main's PLUS_H holds both). */
const PLUS = 28
const TAB_GAP_PLUS = 6
/** How far from the edge the pointer brings the stack out (the card itself always does). */
const NEAR_EDGE = 24
/** Slid away past the screen's edge, as a share of the card's own width: the card, its gap and its shadow all go. */
const HIDDEN = 130

/**
 * A card folded at the screen's edge (main's shapeCard and layStack): a tab in the desk's stack. Clicked, its card
 * slides out whole from behind the stack's side, level with the tab (one surface: the tab is hidden while its card is
 * out), and once out the card is pinned open where it stands. Pointing at a tab opens nothing (25 Nov: it opened on its
 * own under the pointer that had just pressed its card's −). The card stays drawn under it, only hidden, so it comes
 * out whole with nothing to load.
 */
export function DeskPill(): React.JSX.Element | null {
  const [peek, setPeek] = useState<PillPeek | null>(null)
  // Folded or opened at once by the menu bar's “Fold every card into its pill”: there at once, no motion.
  const [instant, setInstant] = useState(false)
  const words = useSyncExternalStore(listen, () => said)
  const pill = useRef<HTMLButtonElement>(null)
  // The stack's last tab past six stands for the cards past it: it says how many, and a click lists them.
  const [more, setMore] = useState(0)
  useEffect(() => window.api.onPillMore(setMore), [])
  // The pointer near the stack (main's stackNear): every tab's card out from behind the edge.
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
      const { paper, edge, room } = shape
      // The card comes out whole, at its own size, from behind the stack's side (21 Nov: "don't like expansion includes
      // width"): it slides toward the screen's middle, fading in, and what has not yet cleared the stack's side is
      // hidden, as if drawn out of a slot there. Closing slides it back the same way. Nothing grows or shrinks.
      const away = (edge === 'right' ? 1 : -1) * (paper.width + INSET) * (1 - p)
      root.style.transform = `translateX(${away}px)`
      // The window's own part of the card, held still while the card moves under it (a clip moves with its element).
      const from = Math.max(0, paper.x - INSET - away)
      const to = Math.max(0, room.width - (paper.x + paper.width + INSET - away))
      root.style.clipPath = `inset(0px ${to}px 0px ${from}px)`
      root.style.opacity = String(clamp(p / 0.45))
      // Its tape and grabber come with it, whole: nothing on it waits for a shape to clear.
      root.style.setProperty('--pill-later', '1')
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
      root.style.opacity = ''
      root.style.removeProperty('--pill-later')
    }
    // The card's paper in its own room (the root, laid where main put the card), measured once per opening.
    const measure = (now: PillPeek): Shape => {
      const { card } = now.opened!
      const paper = { x: INSET, y: INSET, width: card.width - 2 * INSET, height: card.height - 2 * INSET }
      return { paper, edge: now.side, room: { width: card.width, height: card.height } }
    }
    // One motion at a time, from wherever the last one was (Motion carries its speed on); only the one still running says it has ended.
    const spring = (to: number, how: typeof OPEN | typeof CLOSE, then: () => void): void => {
      run?.stop()
      root.dataset.growing = ''
      const me = animate(grown, to, how)
      run = me
      void me.then(() => run === me && ((run = undefined), then()))
    }
    // Reduce motion or the app's Motion off: the card fades in or out where it stands, nothing moves.
    const fade = (into: boolean, then: () => void): void => {
      fading?.cancel()
      const me = root.animate([{ opacity: into ? 0 : 1 }, { opacity: into ? 1 : 0 }], { duration: into ? 160 : 120, easing: 'ease-in-out', fill: 'forwards' })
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
      // Clicked, the card is drawn hidden behind the stack's side in this same task, before the window's new size is
      // drawn, then slides out whole on the session pill's own spring.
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
  // Only the screen's edge and the drawn tab bring the stack out: the clear room across the row is not near it.
  const folded = !!peek && !peek.opened
  const side = peek?.side
  useEffect(() => {
    if (!folded) return countPointerOn(null)
    countPointerOn((event) => {
      const edge = side === 'right' ? innerWidth - event.clientX : event.clientX
      return edge <= NEAR_EDGE || (event.target instanceof Element && !!event.target.closest('[data-desk-pill], [data-desk-grip]'))
    })
    return () => countPointerOn(null)
  }, [folded, side])
  // A name longer than the card at its widest fades out at its end, never cut short with an ellipsis.
  const wordsAt = useRef<HTMLSpanElement>(null)
  const [long, setLong] = useState(false)
  const name = more ? `${more} more` : words.words.trim()
  useLayoutEffect(() => {
    const one = wordsAt.current
    if (one) setLong(one.scrollWidth > one.clientWidth + 0.5)
  }, [name, peek])
  // Pressed and moved a little, a pill carries the whole stack (main's carryStack), from the point it was taken by;
  // pressed and let go where it was, it is a click.
  const press = useRef<PointerEvent | null>(null)
  const carried = useRef(false)
  if (!peek) return null
  const right = peek.side === 'right'
  const at = peek.opened?.pill
  // The tab's row in its window, against the screen's edge, the clear room on its inner side (main's pillWindow).
  const left = at ? at.x : right ? TAB_ROOM : 0
  const top = at ? at.y : TAB_TOP
  // At rest a capsule of its colour; the pointer near the stack, the whole card slid out, its name set level.
  const out = near || !!peek.opened
  // Shares of the card's own width, so a short name and a long one both slide clear of the screen's edge.
  const hidden = `translateX(${right ? HIDDEN : -HIDDEN}%)`
  const rest = out ? 'translateX(0%)' : hidden
  // The capsule steps back into the edge as its card comes out over it.
  const grip = `translateX(${out ? (right ? 1 : -1) * (GRIP.width + GRIP.in) : 0}px)`
  // Its colour: a note's paper, a goal's ring; the capsule at rest is this, at full strength.
  const tone = words.dot ?? words.ring?.ink ?? 'var(--mf-pill-dot)'
  // Paper prints everything flat: no shadow there, its hairline only (main.css [data-desk-pill][data-flat]).
  const flat = wornStyle() === 'paper' ? '' : undefined
  const ground = { ['--pill-solid' as string]: SOLID }
  const edgeSide = right ? 'right' : 'left'
  const open = (event: React.MouseEvent): void => {
    if (carried.current) return void (carried.current = false)
    if (more) (chime('tap'), window.api.pillMore(event.clientX, event.clientY))
    else (chime('pin'), window.api.pinSticky(true))
  }
  // The card and its capsule both take a press: a click opens, a press carried a little takes the whole stack.
  const hands = {
    onPointerDown: (event: React.PointerEvent): void => void (event.button === 0 && ((press.current = event.nativeEvent), (carried.current = false))),
    onPointerMove: (event: React.PointerEvent): void => {
      const down = press.current
      if (!down || carried.current || !(event.buttons & 1) || Math.hypot(event.screenX - down.screenX, event.screenY - down.screenY) < 4) return
      carried.current = true
      carryWindow(down, event.currentTarget)
    },
    onPointerUp: (): void => void (press.current = null),
    onClick: open
  }
  const glide = still() ? { duration: 0 } : SPRING
  // Outside the card's own root: the card slides and is cut while the tab stays where it stands, drawn over nothing.
  return createPortal(
    <div data-clear className="pointer-events-none fixed inset-0 z-50" style={{ visibility: 'visible' }}>
      {/* The tab's row: clear room, its card against the screen's edge. While its card is out the tab is the card (it grew
          out of the tab), so the row is hidden; folded back, it shows again in the same task as main makes it a tab. */}
      <div data-clear className="absolute" style={{ left, top, width: TAB_W, height: TAB_H, visibility: peek.opened ? 'hidden' : 'visible' }}>
        {/* The card first: the glass under a frosted tab follows the first [data-desk-pill] (windows/sticky.tsx). */}
        <motion.button
          ref={pill}
          type="button"
          data-desk-pill={more ? 'more' : peek.opened ? 'open' : 'folded'}
          data-stack-near={out ? 'out' : 'strip'}
          data-flat={flat}
          aria-label={more ? `${more} more on the desk` : `${words.words}${words.number ? `, ${words.number}` : ''}. Click to open`}
          {...hands}
          // A full transform string, not Motion's x: on this Motion (14.0) only that runs on the compositor.
          initial={false}
          animate={{ transform: peek.nudge && !still() ? [HIDDEN, 40, 75, 55, out ? 0 : HIDDEN].map((x) => `translateX(${right ? x : -x}%)`) : rest }}
          transition={peek.nudge ? { duration: 0.7, ease: EASE } : glide}
          style={{ ...ground, [edgeSide]: EDGE, top: (TAB_H - CARD_H) / 2, height: CARD_H, pointerEvents: out ? 'auto' : 'none' }}
          className="absolute flex max-w-[228px] cursor-pointer items-center gap-2 rounded-[10px] pr-3 pl-2.5 font-sans text-foreground outline-none transition-[scale] duration-150 active:scale-[0.97]"
        >
          {!more && <PillMark words={words} />}
          {/* Its name, level and whole, at the app's own size for a control; past the card's widest it fades out at its end. */}
          <span
            ref={wordsAt}
            data-pill-words
            className="min-w-0 overflow-hidden text-[0.8125rem] leading-4 font-medium whitespace-nowrap"
            style={long ? { maskImage: 'linear-gradient(to right, #000 calc(100% - 28px), transparent)' } : undefined}
          >
            {name}
          </span>
        </motion.button>
        {/* At rest: a capsule of the card's own colour, a few points in from the edge, with a small soft shadow. */}
        <motion.span
          data-desk-grip
          data-flat={flat}
          aria-hidden
          {...hands}
          initial={still() || instant || peek.opened ? false : { opacity: 0, transform: `translateX(${right ? 10 : -10}px)` }}
          animate={{ opacity: out ? 0 : 1, transform: grip }}
          transition={glide}
          style={{ [edgeSide]: GRIP.in, top: (TAB_H - GRIP.height) / 2, width: GRIP.width, height: GRIP.height, background: tone, pointerEvents: out ? 'none' : 'auto' }}
          className="absolute cursor-pointer rounded-full"
        />
      </div>
      {/* The stack's “+”, under its last tab: a new note, out on the desktop. A small card of the same make, out with the
          tabs and gone with them. */}
      {plus && !peek.opened && (
        <div data-clear className="absolute" style={{ left, top: top + TAB_H + TAB_GAP_PLUS, width: TAB_W, height: PLUS }}>
          <motion.button type="button" data-stack-plus aria-label="New sticky note" title="New sticky note"
            onClick={() => (chime('pin'), window.api.newStickyNote())}
            initial={false}
            animate={{ transform: rest }}
            transition={glide}
            style={{ ...ground, [edgeSide]: EDGE, top: 0, width: PLUS, height: PLUS, pointerEvents: out ? 'auto' : 'none' }}
            data-desk-pill="plus"
            data-flat={flat}
            className="absolute flex cursor-pointer items-center justify-center rounded-[10px] text-muted-foreground outline-none transition-[scale,color] duration-150 hover:text-foreground active:scale-[0.92]">
            <Plus className="size-3.5" strokeWidth={2} />
          </motion.button>
        </div>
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
