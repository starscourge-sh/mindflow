import { type CSSProperties, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { animate, motion, motionValue } from 'motion/react'
import { EASE, still } from '@/lib/motion'
import { chime } from '@/lib/sound'
import { wornStyle } from '@/lib/theme'
import { carryWindow } from '@/lib/carry'
import { countPointerOn } from '@/lib/card-pointer'
import { Plus } from 'lucide-react'
import { Rolling } from './ui'
import { comesOut, nameLines, type Trail } from '../../../../main/goal-glance'
import { dayKey } from '../../../../main/dates'
import type { PillPeek } from '../../../../preload'

/**
 * What a card's disc and pill read, said by the card itself as its words change (goal-beacon.tsx, today-sticky.tsx,
 * sticky-note.tsx), so the disc, the pill and the card never disagree: a goal's days are its card's, Today's count
 * its list's. The mark: a ring of how much is gone (a goal's time, Today's ticks) in its colour with the number in
 * its middle, or a note's paper as a dot.
 */
export type PillWords = {
  /** Its name. */
  words: string
  /** In the ring's middle: a goal's days left, Today's open tasks. */
  number?: string
  /** Under the number, small, where it is not days left: "past". */
  unit?: string
  /** Beside the name, in the quieter ink: "12 days left", "6 open · 1 done". */
  said?: string
  ring?: { gone: number; ink: string }
  dot?: string
  /** Its last week or past its day: the ring and the number in this colour. */
  warm?: string
  /** The number's own colour where its card's large number has one (a goal within a month warms), so the two are one number. */
  numberInk?: string
  /** One still dot on the rim: no log for a week. */
  needs?: boolean
  /** What keeps the day it was last seen (a goal's id), so its number rolls once a day; none, it never rolls. */
  seenAs?: string
}
let said: PillWords = { words: '' }
const heard = new Set<() => void>()
const listen = (one: () => void): (() => void) => (heard.add(one), () => void heard.delete(one))
/** A card's disc, told what it reads now. */
export function usePillWords(words: PillWords | null): void {
  const key = JSON.stringify(words)
  useEffect(() => {
    if (!words) return
    said = words
    for (const one of heard) one()
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
}

/** The card's own − (goal-beacon.tsx Controls) asks the disc to take its card back: one fold, drawn here. */
export const FOLD_CARD = 'haligtree:fold-card'
/** A card's “–”: back into its circle, whichever way it came to be open. */
export const foldThis = (): void => {
  chime('fold')
  if (document.documentElement.hasAttribute('data-pill-grows')) window.dispatchEvent(new Event(FOLD_CARD))
  else window.api.pinSticky(false)
}

/**
 * The house motion (focus-pill.tsx SPRING: every move eases in and out on the one curve, 0.35 s): a disc growing into
 * its pill and a pill into its card. Going back is the same curve, quicker.
 */
const OPEN = { duration: 0.35, ease: EASE } as const
const CLOSE = { duration: 0.22, ease: EASE } as const
/** Each pill starts this long after the one above it, so the stack opens as a hand of cards, not a block. */
const STAGGER = 0.03
type Box = { x: number; y: number; width: number; height: number }
/** A card sliding out from the stack's side (a note's, Today's), in its own room's points, measured once per opening. */
type Shape = { paper: Box; edge: 'left' | 'right'; room: { width: number; height: number } }
/** A goal's card growing out of its pill: the pill's place in the card's own room, and the number's flight to its place on the card. */
type Grow = { top: number; right: number; bottom: number; left: number; fly: { el: HTMLElement; dx: number; dy: number; scale: number } | null }
const KIND = new URLSearchParams(location.search).get('type')
/** A goal's card (and the goals together) grows out of its disc and folds back into it; a note's and Today's slide out and stay, as they did. */
const GROWS = KIND === 'goal' || KIND === 'goals'
/** Every card's window keeps this much room round the card, for its shadow (and a note's lean): main's insetOf. */
const INSET = 20
/**
 * A row in the desk's stack (main's TAB_W, TAB_H, TAB_ROOM.top): against the screen's edge, as wide as a pill at its
 * widest (a name at NAME_MAX beside the longest days in words), its window keeping clear room on its inner side and
 * above and below it for the shadow.
 */
const TAB_W = 430
const TAB_H = 40
const TAB_TOP = 8
/** The disc: 40 points across, standing this far in from the screen's edge, never glued to it. */
const DISC = 40
const EDGE = 8
/** A pill's words: this far from its round end and from its disc, the name and the days this far apart. */
const PAD = 16
const BESIDE = 6
const BETWEEN = 10
/** The clear room a row keeps on its inner side for the pill's shadow. */
const SHADOW = 10
/**
 * A name is whole on one line up to this width, then takes a second: its own measure, whatever the days beside it
 * say. It was 320 less the days' words, so “215 days left” took a line away from a name that “12 days left” would
 * have left whole (“Read the whole Odyssey: 24 books”, 16 Dec: a point short, set in two lines with “books” alone).
 */
const NAME_MAX = 240
/** And the words together never wider than the row has room for. */
const WORDS_MAX = TAB_W - EDGE - SHADOW - PAD - BESIDE - DISC
/** A name over two lines sets the pill this tall: two points into the gap above and below, so no neighbour moves. */
const TWO_LINES = 44
/** The “+” under the last row: a disc of the same make, this far under it (main's PLUS_H holds both). */
const PLUS_GAP = 8
/** How near the discs' column, on its inner side, the pointer's room reaches. */
const NEAR = 24

/**
 * A card at rest at the screen's edge (main's shapeCard and layStack): one object in three sizes, each grown from
 * the last. A disc, 40 points across, with its ring and its number. The pointer coming near, slowed (goal-glance.ts
 * comesOut), every disc in the stack grows sideways into its pill: the disc stays where it is as the pill's head and
 * the name comes out beside it, whole, then the days in words. A click grows a goal's pill into its card, which folds
 * back on its close control, Esc or a click away; a note's or Today's card slides out and stays, as it did. Nothing
 * opens on pointing, and nothing makes a sound until a click.
 */
export function DeskPill(): React.JSX.Element | null {
  const [peek, setPeek] = useState<PillPeek | null>(null)
  // Folded or opened at once by the menu bar's “Fold every card into its pill”: there at once, no motion.
  const [instant, setInstant] = useState(false)
  const words = useSyncExternalStore(listen, () => said)
  const pill = useRef<HTMLButtonElement>(null)
  // The stack's last row past six stands for the cards past it: it says how many, and a click lists them.
  const [more, setMore] = useState(0)
  useEffect(() => window.api.onPillMore(setMore), [])
  // The pointer near the stack (main's stackNear): every disc its pill, each a beat after the one above (its place in the stack).
  const [near, setNear] = useState(false)
  const [nth, setNth] = useState(0)
  const nearNow = useRef(false)
  useEffect(() => window.api.onStackNear((on, place) => ((nearNow.current = on), setNear(on), setNth(place ?? 0))), [])
  // The stack's last row carries the “+” under it.
  const [plus, setPlus] = useState(false)
  // Which of this window's two discs the pointer is by, its row's or the “+” under it: only that one grows.
  const [over, setOver] = useState<'row' | 'plus'>('row')
  const overNow = useRef<'row' | 'plus'>('row')
  useEffect(() => window.api.onPillPlus((on) => setPlus(on)), [])
  // Asked to fold by the card's own control, Esc or a click away (below): the same fold main asks for.
  const fold = useRef<() => void>(() => undefined)

  useEffect(() => {
    const root = document.getElementById('root')
    if (!root) return
    let was: PillPeek | null = null
    // 0: the pill, 1: the card. One value drives the whole shape, so a change of mind midway turns round from there.
    const grown = motionValue(0)
    let run: ReturnType<typeof animate> | undefined
    let fading: Animation | undefined
    let shape: Shape | null = null
    let grow: Grow | null = null
    let leaving = false
    const clamp = (value: number): number => Math.min(1, Math.max(0, value))
    const card = (): HTMLElement | null => root.querySelector<HTMLElement>('[data-goal-card], [data-goals-sticky]')
    const draw = (): void => {
      const p = grown.get()
      if (grow) {
        // One surface: the card's own paper, cut to the pill's shape where the pill stood and opening to the card's.
        // Its corners go from the pill's round ends to the card's. Its shadow is the room's, drawn round the cut.
        const back = 1 - p
        const paper = card()
        if (paper) paper.style.clipPath = `inset(${grow.top * back}px ${grow.right * back}px ${grow.bottom * back}px ${grow.left * back}px round ${20 + 2 * p}px)`
        // What the card says comes in once the shape has room for it; the number is never faded, it travels.
        root.style.setProperty('--grow-body', String(clamp((p - 0.35) / 0.5)))
        // The disc is glass and the card is paper: its tint fills to whole paper as it starts to grow (main.css).
        root.style.setProperty('--grow-paper', `${84 + 16 * clamp(p / 0.15)}%`)
        const fly = grow.fly
        if (fly) fly.el.style.transform = `translate(${fly.dx * back}px, ${fly.dy * back}px) scale(${1 + (fly.scale - 1) * back})`
        // The disc's ring stays where it stood and fades as the card's bar comes in: the ring hands over to the bar.
        pill.current?.style.setProperty('--ring-left', String(clamp(1 - p / 0.3)))
        return
      }
      if (!shape) return
      const { paper, edge, room } = shape
      // A note's card comes out whole, at its own size, from behind the stack's side (21 Nov: "don't like expansion
      // includes width"): it slides toward the screen's middle, fading in, and what has not yet cleared the stack's
      // side is hidden, as if drawn out of a slot there.
      const away = (edge === 'right' ? 1 : -1) * (paper.width + INSET) * (1 - p)
      root.style.transform = `translateX(${away}px)`
      const from = Math.max(0, paper.x - INSET - away)
      const to = Math.max(0, room.width - (paper.x + paper.width + INSET - away))
      root.style.clipPath = `inset(0px ${to}px 0px ${from}px)`
      root.style.opacity = String(clamp(p / 0.45))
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
      if (pill.current && 'handover' in pill.current.dataset) {
        delete pill.current.dataset.handover
        pill.current.style.removeProperty('--ring-left')
        pill.current.style.visibility = 'hidden'
      }
      const paper = card()
      if (paper) paper.style.clipPath = ''
      if (grow?.fly) grow.fly.el.style.transform = ''
      grow = null
      delete root.dataset.growing
      root.style.clipPath = ''
      root.style.transform = ''
      root.style.transformOrigin = ''
      root.style.opacity = ''
      root.style.removeProperty('--pill-later')
      root.style.removeProperty('--grow-body')
      root.style.removeProperty('--grow-paper')
    }
    // A note's paper in its own room (the root, laid where main put the card), measured once per opening.
    const measure = (now: PillPeek): Shape => {
      const { card: at } = now.opened!
      const paper = { x: INSET, y: INSET, width: at.width - 2 * INSET, height: at.height - 2 * INSET }
      return { paper, edge: now.side, room: { width: at.width, height: at.height } }
    }
    // A goal's pill in its card's room: where the pill stood as it was pressed (a disc, or a pill already out), and
    // how far the card's own number is from the disc's, so the one number travels and is never drawn twice.
    const measureGrow = (now: PillPeek, from: Box | null): Grow => {
      const { pill: row } = now.opened!
      const right = now.side === 'right'
      const wide = from?.width ?? DISC
      const tall = from?.height ?? DISC
      const x = right ? row.x + TAB_W - EDGE - wide : row.x + EDGE
      const y = row.y + (TAB_H - tall) / 2
      // The card as it is laid out, whole, in this window (its room is set in this same task, before this is read).
      const paper = card()
      if (paper) paper.style.clipPath = ''
      const whole = paper?.getBoundingClientRect() ?? new DOMRect(x, y, wide, tall)
      const cut = { top: Math.max(0, y - whole.top), left: Math.max(0, x - whole.left), right: Math.max(0, whole.right - (x + wide)), bottom: Math.max(0, whole.bottom - (y + tall)) }
      const hero = root.querySelector<HTMLElement>('[data-need-days]')
      if (!hero) return { ...cut, fly: null }
      hero.style.transform = ''
      const box = hero.getBoundingClientRect()
      // The disc's middle: the pill's head, at its end by the screen's edge.
      const head = { x: right ? row.x + TAB_W - EDGE - DISC / 2 : row.x + EDGE + DISC / 2, y: row.y + TAB_H / 2 }
      // From the size the disc sets its number at to the card's own: one number, growing as it goes.
      const small = pill.current?.querySelector('[data-pill-number]')
      const size = parseFloat(getComputedStyle(hero).fontSize) || 36
      return { ...cut, fly: { el: hero, dx: head.x - (box.left + box.width / 2), dy: head.y - (box.top + box.height / 2), scale: ((small && parseFloat(getComputedStyle(small).fontSize)) || 15) / size } }
    }
    // One motion at a time, from wherever the last one was; only the one still running says it has ended.
    const glide = (to: number, how: typeof OPEN | typeof CLOSE, then: () => void): void => {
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
    // While the card grows or folds, only the disc's ring is drawn of it, over the card where the disc stands: the
    // card's own number is the one that travels, and its surface is the card's.
    const handOver = (): void => {
      if (!pill.current) return
      pill.current.dataset.handover = ''
      pill.current.style.visibility = 'visible'
    }
    // Back into its pill, then main makes the window the pill again (beacon:folded). Asked twice, it folds once.
    const foldBack = (): void => {
      if (!was?.opened || leaving) return
      leaving = true
      if (still()) return fade(false, () => window.api.beaconFolded())
      if (GROWS) {
        grow ??= measureGrow(was, null)
        handOver()
        draw()
        return glide(0, CLOSE, () => window.api.beaconFolded())
      }
      shape ??= measure(was)
      draw()
      glide(0, CLOSE, () => window.api.beaconFolded())
    }
    fold.current = foldBack
    const off = window.api.onBeaconPeek((now, byKey = false) => {
      const from = was
      // The pill as it stood when pressed, before anything is hidden: the card grows from exactly that.
      const stood = now?.opened && !from?.opened && pill.current ? { x: 0, y: 0, width: pill.current.offsetWidth, height: pill.current.offsetHeight } : null
      was = now
      leaving = false
      setInstant(byKey)
      setPeek(now)
      settle()
      // In this same task as the card is shown, never a frame of the two together.
      if (pill.current) pill.current.style.visibility = now?.opened ? 'hidden' : 'visible'
      // Its card out, the pills are done with for now: they come out again when main next says the pointer is near.
      if (now?.opened) (nearNow.current = false), setNear(false)
      const add = document.querySelector<HTMLElement>('[data-desk-pill="plus"]')
      if (add) add.style.visibility = now?.opened ? 'hidden' : ''
      const html = document.documentElement
      if (now?.opened) {
        html.setAttribute('data-pill-open', now.side)
        // Its one shadow is the room's (main.css); a look that prints flat (Paper) has none.
        if (GROWS) html.setAttribute('data-pill-grows', wornStyle() === 'paper' ? 'flat' : '')
        // The card's own room in the window, where main put it. A goal's card is as wide as its pill (never narrower
        // than main's card): a pill wider than that opens straight down into a card of its own width, on the pill's
        // own two sides (21 Nov: "don't like expansion includes width"). The wider card reaches toward the screen's
        // middle, inside the row's own window, which is as wide as a pill at its widest.
        const more = GROWS ? Math.max(0, (Number(pill.current?.dataset.pillWide) || 0) - (now.opened.card.width - 2 * INSET)) : 0
        html.style.setProperty('--pill-card', `${now.opened.card.width + more}px`)
        html.style.setProperty('--pill-left', `${now.opened.card.x - (now.side === 'right' ? more : 0)}px`)
        html.style.setProperty('--pill-top', `${now.opened.card.y}px`)
        html.style.setProperty('--pill-tall', `${now.opened.card.height}px`)
      } else {
        html.removeAttribute('data-pill-open')
        html.removeAttribute('data-pill-grows')
        for (const one of ['--pill-card', '--pill-left', '--pill-top', '--pill-tall']) html.style.removeProperty(one)
      }
      // A disc: the card under it is kept, hidden in this same task, so it never shows whole for a frame.
      root.style.visibility = now && !now.opened ? 'hidden' : ''
      grown.jump(1)
      if (!now?.opened || from?.opened) return
      // A note's card, out all the way, is pinned where it stands (main's pinCard); a goal's stays its disc's, until folded.
      const done = (): void => (settle(), GROWS ? undefined : window.api.pinSticky(true))
      if (byKey) return done()
      if (still()) return fade(true, done)
      if (GROWS) {
        // Laid out at its full size first (the window already is), read once, then cut back to the pill in this same task.
        grow = measureGrow(now, stood)
        handOver()
        grown.jump(0)
        draw()
        return glide(1, OPEN, done)
      }
      shape = measure(now)
      grown.jump(0)
      draw()
      glide(1, OPEN, done)
    })
    // Main asks for the fold (the pointer gone from a card opened by the clock): back into its pill; back on it midway, out again.
    const offFold = window.api.onBeaconFold((on) => {
      if (!was?.opened) return
      if (on) return foldBack()
      leaving = false
      if (still()) return fade(true, settle)
      if (grow) handOver()
      if (shape || grow) glide(1, OPEN, settle)
    })
    return () => (off(), offFold(), settle(), grown.destroy())
  }, [])

  const opened = !!peek?.opened
  // A goal's card out of its disc: Esc and its own close control each fold it back, drawn here; a click away does too,
  // heard by main as the window losing the keys (its openCard), which asks for the same fold.
  useEffect(() => {
    if (!opened || !GROWS) return
    const go = (): void => fold.current()
    const key = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      event.preventDefault()
      chime('off')
      go()
    }
    window.addEventListener('keydown', key)
    window.addEventListener(FOLD_CARD, go)
    return () => (window.removeEventListener('keydown', key), window.removeEventListener(FOLD_CARD, go))
  }, [opened])
  // A press anywhere on a note's card as it slides out pins it too, and the press still does what it does there.
  useEffect(() => {
    if (!opened || GROWS) return
    const pin = (event: PointerEvent): void => void (event.target instanceof Element && event.target.closest('#root') && window.api.pinSticky(true))
    window.addEventListener('pointerdown', pin, true)
    return () => window.removeEventListener('pointerdown', pin, true)
  }, [opened])
  // Which pointer brings the pills out (goal-glance.ts comesOut): one that has slowed, on a disc or coming toward the
  // discs' column. Out, they stay while it is in their room (the discs' column, a little beside it, and the pills
  // themselves) and go when it leaves. A pointer that was lying here as a card folded brings nothing out until it has
  // left the room and come back (25 Nov: a card opened by itself under the pointer that had just closed it).
  const folded = !!peek && !peek.opened
  const side = peek?.side
  const spent = useRef(false)
  const wasOpen = useRef(false)
  if (wasOpen.current && folded) spent.current = true
  wasOpen.current = opened
  useEffect(() => {
    if (!folded) return countPointerOn(null)
    const trail: Trail[] = []
    // This window has said the pointer brings them out; and main has since said they are out.
    let on = false
    let told = false
    // The pointer come onto this window from outside it, or gone from it: whatever it closed, it has been away.
    const away = (event: PointerEvent): void => void (event.relatedTarget === null && ((spent.current = false), (trail.length = 0)))
    document.addEventListener('pointerover', away, true)
    document.addEventListener('pointerout', away, true)
    countPointerOn((event) => {
      // Out and back in again since this window last said so: the pointer starts afresh, slowed or not.
      if (nearNow.current) told = true
      else if (told) (on = false), (told = false)
      const right = side === 'right'
      const fromEdge = right ? innerWidth - event.clientX : event.clientX
      const onPill = event.target instanceof Element && !!event.target.closest('[data-desk-pill]')
      const by = event.clientY >= TAB_TOP + TAB_H + PLUS_GAP / 2 ? 'plus' : 'row'
      if (by !== overNow.current) (overNow.current = by), setOver(by)
      const inRoom = onPill || fromEdge <= EDGE + DISC + NEAR
      if (!inRoom) {
        trail.length = 0
        spent.current = false
        return (on = false)
      }
      trail.push({ x: event.screenX, y: event.screenY, t: event.timeStamp })
      if (trail.length > 12) trail.shift()
      if (spent.current) return (on = false)
      if (on || nearNow.current) return (on = true)
      // A button held (a scroll bar dragged past, a window carried by) brings nothing out.
      if (event.buttons) return false
      // Which way the discs lie from the pointer, in the screen's own left and right.
      const beside = fromEdge > EDGE + DISC ? 1 : fromEdge < EDGE ? -1 : 0
      return (on = comesOut(trail, onPill, (right ? beside : -beside) as -1 | 0 | 1))
    })
    return () => (countPointerOn(null), document.removeEventListener('pointerover', away, true), document.removeEventListener('pointerout', away, true))
  }, [folded, side])
  // Pressed and moved a little, a pill carries the whole stack (main's carryStack), from the point it was taken by;
  // pressed and let go where it was, it is a click.
  const press = useRef<PointerEvent | null>(null)
  const carried = useRef(false)
  if (!peek) return null
  const right = peek.side === 'right'
  const at = peek.opened?.pill
  // The row in its window, against the screen's edge (the window's own edge on that side, as a row and with its card
  // out: main's pillWindow and shapeCard), the clear room on its inner side.
  const edge = right ? 'right' : 'left'
  const top = at ? at.y : TAB_TOP
  const out = near && !peek.opened
  // Paper prints everything flat: no shadow there, its hairline only (main.css .mf-glance[data-flat]).
  const flat = wornStyle() === 'paper' ? '' : undefined
  const open = (): void => {
    if (carried.current) return void (carried.current = false)
    if (more) return void (chime('tap'), window.api.pillMore(right ? innerWidth - EDGE - DISC / 2 : EDGE + DISC / 2, top + TAB_H))
    chime('pin')
    window.api.pinSticky(true)
  }
  // A click opens; a press carried a little takes the whole stack.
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
  const name = more ? `${more} more` : words.words.trim()
  const gist = more ? undefined : words.said
  // Outside the card's own root: the card grows or slides while the row stays where it stands, drawn over nothing.
  return createPortal(
    <div data-clear className="pointer-events-none fixed inset-0 z-50" style={{ visibility: 'visible' }}>
      {/* The row: clear room, its disc against the screen's edge. While its card is out the disc is the card (it grew
          out of it), so the row is hidden; folded back, it shows again in the same task as main makes it a row. */}
      <div data-clear className="absolute" style={{ [edge]: 0, top, width: TAB_W, height: TAB_H, visibility: peek.opened ? 'hidden' : 'visible' }}>
        <Surface ref={pill} kind={more ? 'more' : peek.opened ? 'open' : 'folded'} right={right} out={out && !(plus && over === 'plus')} nth={nth} instant={instant || still()} flat={flat} nudge={peek.nudge}
          // A goal's pill rests at its card's width at least (main's pillWide is cardWide), so a click never makes it wider.
          least={GROWS && !more ? peek.width : 0}
          label={more ? `${more} more on the desk` : `${words.words}${gist ? `, ${gist}` : ''}. Click to open`} name={name} gist={gist} hands={hands}>
          {more ? <Count text={`+${more}`} /> : <Mark words={words} />}
        </Surface>
      </div>
      {/* The stack's “+”, under its last row: a new note, out on the desktop and ready to write in. A disc of the same
          make with a plus and no number; with the pills out, a pill that says what it makes. */}
      {plus && !peek.opened && (
        <div data-clear className="absolute" style={{ [edge]: 0, top: top + TAB_H + PLUS_GAP, width: TAB_W, height: TAB_H }}>
          <Surface kind="plus" right={right} out={out && over === 'plus'} nth={nth} instant={instant || still()} flat={flat} label="New sticky note" name="New note"
            hands={{ onClick: () => (chime('pin'), window.api.newStickyNote()) }}>
            <Plus aria-hidden className="size-4 text-muted-foreground" strokeWidth={2} />
          </Surface>
        </div>
      )}
    </div>,
    document.body
  )
}

/**
 * One surface in two of its sizes: a disc, and the pill it grows into. The disc is the pill's head and never moves:
 * it stands at the end by the screen's edge with its mark, and the surface grows from it toward the screen's middle,
 * showing the name (whole, on one line or two: goal-glance.ts nameLines) and then the days in words. Measured once
 * as its words change, so its width is its words' and nothing is cut.
 */
function Surface({ ref, kind, right, out, nth, instant, flat, nudge = false, least = 0, label, name, gist, hands, children }: {
  ref?: React.Ref<HTMLButtonElement>
  kind: 'folded' | 'open' | 'more' | 'plus'
  right: boolean
  out: boolean
  /** Its place in the stack: how long after the first it starts. */
  nth: number
  instant: boolean
  flat: '' | undefined
  /** Out by itself after two days unseen: its ring draws round once, nothing else moves. */
  nudge?: boolean
  /** Never narrower than this as a pill: its card's width, for a card that grows out of it. */
  least?: number
  label: string
  name: string
  gist?: string
  hands: React.DOMAttributes<HTMLButtonElement>
  children: React.ReactNode
}): React.JSX.Element {
  const ruler = useRef<HTMLSpanElement>(null)
  const quiet = useRef<HTMLSpanElement>(null)
  const [set, setSet] = useState<{ lines: string[]; name: number; gist: number }>({ lines: [name], name: 0, gist: 0 })
  // Measured again once its fonts are in, and each time another face arrives (`ready` alone is over before a face
  // first asked for later has come): a width read before them is the fallback face's.
  const [fonts, again] = useState(0)
  useEffect(() => {
    const more = (): void => again((n) => n + 1)
    void document.fonts.ready.then(more)
    document.fonts.addEventListener('loadingdone', more)
    return () => document.fonts.removeEventListener('loadingdone', more)
  }, [])
  useLayoutEffect(() => {
    const one = ruler.current
    if (!one) return
    const wide = (text: string): number => ((one.textContent = text), one.getBoundingClientRect().width)
    const gistWide = gist && quiet.current ? Math.ceil(quiet.current.getBoundingClientRect().width) : 0
    const room = Math.min(NAME_MAX, WORDS_MAX - (gistWide ? gistWide + BETWEEN : 0))
    const lines = nameLines(name, (text) => wide(text) <= room)
    setSet({ lines, name: Math.ceil(Math.max(...lines.map(wide))), gist: gistWide })
    one.textContent = ''
  }, [name, gist, fonts])
  // As wide as its words ask, and as its card at least: the name at the pill's far end, the days by the disc.
  const words = Math.max(set.name + (set.gist ? BETWEEN + set.gist : 0), least - PAD - BESIDE - DISC)
  const pillWide = PAD + words + BESIDE + DISC
  const wide = out && set.name ? pillWide : DISC
  const tall = out && set.lines.length > 1 ? TWO_LINES : DISC
  const edge = right ? 'right' : 'left'
  const move = instant ? { duration: 0 } : out ? { ...OPEN, delay: nth * STAGGER } : CLOSE
  return (
    <motion.button
      ref={ref}
      type="button"
      data-desk-pill={kind}
      data-stack-near={out ? 'out' : 'disc'}
      // The width it has as a pill, out or not: its card takes the same (above).
      data-pill-wide={set.name ? pillWide : undefined}
      data-flat={flat}
      data-nudge={nudge ? '' : undefined}
      aria-label={label}
      {...(hands as object)}
      initial={false}
      animate={{ width: wide, height: tall, top: (TAB_H - tall) / 2 }}
      transition={move}
      // Round ends at either height: a pill, never a box with corners.
      style={{ [edge]: EDGE, borderRadius: TWO_LINES / 2 }}
      className="mf-glance pointer-events-auto absolute cursor-pointer overflow-hidden font-sans text-foreground outline-none"
    >
      {/* Its head: the disc, where it always stands. */}
      <span data-pill-head className="absolute top-1/2 grid -translate-y-1/2 place-items-center" style={{ [edge]: 0, width: DISC, height: DISC }}>{children}</span>
      {/* Its words, set once at their own width beside the head: the surface opening over them is what shows them. */}
      <motion.span
        data-pill-words
        aria-hidden={!out}
        initial={false}
        animate={{ opacity: out ? 1 : 0, transform: `translateX(${out ? 0 : right ? 10 : -10}px)` }}
        transition={instant ? { duration: 0 } : out ? { ...OPEN, delay: nth * STAGGER + 0.06 } : { duration: 0.12, ease: EASE }}
        style={{ [edge]: DISC + BESIDE, width: words }}
        className="absolute top-1/2 flex -translate-y-1/2 items-center justify-between text-[0.8125rem] leading-4"
      >
        {/* Every line from the name's own left edge, as its card sets it: a second line never hangs from the right. */}
        <span data-pill-name className="flex shrink-0 flex-col items-start font-medium whitespace-nowrap" style={{ width: set.name }}>
          {set.lines.map((line, at) => <span key={at} data-pill-line>{line}</span>)}
        </span>
        {gist && <span ref={quiet} data-pill-said className="shrink-0 whitespace-nowrap text-muted-foreground tabular-nums" style={{ marginLeft: BETWEEN }}>{gist}</span>}
      </motion.span>
      {/* The ruler the name is measured with: the name's own face and size, never seen. */}
      <span ref={ruler} aria-hidden className="pointer-events-none invisible absolute top-0 left-0 text-[0.8125rem] leading-4 font-medium whitespace-nowrap" />
    </motion.button>
  )
}

/** A plain count in a disc: "+2" for the cards past the stack's end. */
function Count({ text }: { text: string }): React.JSX.Element {
  return <span data-pill-number className="text-[0.8125rem] leading-none font-semibold text-foreground tabular-nums">{text}</span>
}

/** The ring's size in the disc: its middle line 16 points out, 2.5 thick, round ends. */
const R = 16
const ROUND = 2 * Math.PI * R

/**
 * The disc's mark: a ring of how much is gone with the number in its middle (a goal's days left, Today's open
 * tasks), or a note's paper as a dot. The number is set by its length so three digits ("215") are as clear as two.
 * Once a day, the first time it is seen that day, the number rolls from yesterday's to today's and the ring draws
 * forward to its place: the one move a day that keeps it from turning into wallpaper. Otherwise it is still.
 */
function Mark({ words }: { words: PillWords }): React.JSX.Element {
  const { number = '', unit, ring, warm, numberInk, needs, seenAs } = words
  // Yesterday's number until it has been seen today: then today's, rolled to.
  const today = dayKey()
  const days = /^\d{1,3}$/.test(number) && !unit ? Number(number) : null
  const [fresh, setFresh] = useState(() => {
    if (!seenAs || days === null) return false
    try {
      return localStorage.getItem(`glance-seen:${seenAs}`) !== today
    } catch {
      return false
    }
  })
  const roll = useRef(0)
  useEffect(() => {
    if (!fresh || !seenAs) return
    const seen = (): void => {
      if (document.visibilityState !== 'visible') return
      document.removeEventListener('visibilitychange', seen)
      try {
        localStorage.setItem(`glance-seen:${seenAs}`, today)
      } catch {
        // Nowhere to keep it: it rolls again next time, no more.
      }
      // A beat after it is on show, so the roll is seen from its start (Rolling takes a value in its first second as an arrival).
      roll.current = window.setTimeout(() => setFresh(false), 1100)
    }
    document.addEventListener('visibilitychange', seen)
    seen()
    return () => (document.removeEventListener('visibilitychange', seen), clearTimeout(roll.current))
  }, [fresh, seenAs, today])
  // A count with no ring (the goals past the third: "+2").
  if (!ring && number) return <Count text={number} />
  if (!ring) return (
    // Drawn, not a bordered box: a look that prints flat (Paper) takes borders away. Its ring is the ink's, so it shows on every look.
    <svg aria-hidden data-pill-dot viewBox="0 0 16 16" className="size-4 shrink-0">
      <circle cx="8" cy="8" r="6.75" style={{ fill: words.dot ?? 'var(--mf-pill-dot)' }} stroke="currentColor" strokeOpacity={0.45} strokeWidth={1.5} />
    </svg>
  )
  const shown = fresh && days !== null ? String(days + 1) : number
  const gone = Math.min(1, Math.max(0, ring.gone))
  const ink = warm ?? ring.ink
  // By its length: two digits at 15 points, three at 13, a word ("Today") at 9.5; with a unit under it, a step smaller.
  const size = shown.length <= 2 ? (unit ? 13 : 15) : shown.length === 3 ? (unit ? 11.5 : 13) : 9.5
  // The disc's own 40 points, never the interface's size (rem): at a larger one the ring came out 44 across in a disc
  // of 40 and was cut at its top and outer side.
  return (
    <span data-pill-mark className="relative grid place-items-center" style={{ width: DISC, height: DISC }}>
      <svg aria-hidden data-pill-ring viewBox="0 0 40 40" className="absolute inset-0 -rotate-90" style={{ width: DISC, height: DISC }}>
        <circle cx="20" cy="20" r={R} fill="none" stroke="currentColor" strokeOpacity={0.14} strokeWidth={2.5} />
        <circle cx="20" cy="20" r={R} fill="none" stroke={ink} strokeWidth={2.5} strokeLinecap="round"
          strokeDasharray={`${ROUND * (fresh ? Math.max(0, gone - 0.04) : gone)} ${ROUND}`}
          style={{ transition: still() ? undefined : 'stroke-dasharray 900ms cubic-bezier(0.42, 0, 0.58, 1)' }} />
      </svg>
      {/* The card's large number, small: its face, weight and colour, so the one that grows out of here is the same number. */}
      <span data-pill-number className="relative flex flex-col items-center font-heading leading-none font-semibold tabular-nums" style={{ fontSize: size, color: numberInk ?? warm ?? 'var(--foreground)', '--number-ink': numberInk ?? warm ?? 'var(--foreground)', letterSpacing: shown.length >= 3 ? '-0.02em' : undefined } as CSSProperties}>
        {days !== null ? <Rolling text={shown} eager up={false} /> : shown}
        {unit && <span data-pill-unit className="mt-px text-[0.5rem] leading-none font-medium text-muted-foreground">{unit}</span>}
      </span>
      {/* It needs you: one small still dot on the rim, as an unread mark, in the ink: a red one would read as an alarm. */}
      {needs && <span data-pill-needs aria-hidden className="absolute top-[3px] right-[3px] size-[7px] rounded-full bg-foreground shadow-[0_0_0_1.5px_var(--mf-float,var(--popover))]" />}
    </span>
  )
}
