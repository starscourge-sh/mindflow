import { Fragment, createContext, memo, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { useDndContext, type CollisionDetection } from '@dnd-kit/core'
import { useSortable } from '@dnd-kit/sortable'
import { AnimatePresence, animate, cubicBezier, motion, motionValue, useMotionValue, useTransform, type MotionValue } from 'motion/react'

import { EASING, spring as springs, still } from '@/lib/motion'
import { slotTicker } from '@/lib/proximity'
import { isGroup, type How } from '@/lib/group-layout'
import { cn } from '@/lib/cn'
import { slideTo, slidesHeard } from '@/lib/laid-at'
import { shutPlace, openRows, placeOf } from '@/lib/row-folds'
import { cut } from '../../../../main/clip'
import { brief } from '../../../../main/dates'
import { InkDot } from './dot'
import '@/lib/carry-cursor'

/**
 * Carrying a thing, the one way every list does it: the card under the pointer,
 * the room the rows open, the rows and a panel's edges gliding on one clock, the
 * panel giving a little as it accepts, and the ticks and taps of each new place.
 */

/** A panel's edges at rest, and the ends' height: past the corners' curve, so only the straight middle is stretched. */
export const REST: Shape = { top: 0, bottom: 0 }
const CAP = 12
/** How far a panel swells past its place as it accepts, and draws in as it lets go. */
const GIVE = 12
const GIVE_BACK = 5
/** How long the pointer rests on a row's middle before letting go there would gather them. */
export const DWELL = 550
/** How far left of where it was taken up a row is carried before it means "out of what holds it", as dragging left outdents in Notion. */
export const OUTDENT = 40

/** How long what was carried takes to glide from where it was let go into its new place. */
export const LAND_MS = 180
/** Emil's ease-in-out, the curve everything here settles on. */
export const OUT = EASING
export const INDENT = 0
/** The rows' slide, for a panel to keep pace with them. */
const SLIDE = { duration: 0.22, ease: [0.42, 0, 0.58, 1] as const as [number, number, number, number] }

/**
 * What letting go now would do, and the words for it: read off the layout the
 * drop itself would leave, so the hint and the result are one thing.
 */
export type Aim = {
  target: string
  how: How
  /** The group the carried row would be in (null: the top level). */
  into: string | null
  label: string | null
  tint?: string
  /** A new group would form with the target. */
  make?: boolean
  /** The room opens just after this row on show (-1: at the very top); null, nowhere. */
  gap: number | null
  /** Every group the carried row would be inside, innermost first: their panels take the room in. */
  around: string[]
  /** Another part of the list the row is let go in (Overdue, Today, On hold): its name, `target` the row it lands beside. */
  part?: string
  /** The room sits close under the row at the gap, in the same group, rather than just over the next row. */
  snug?: boolean
  /** How much more (or less) room a group carried takes where it lands than where it was: a subgroup's block sits in less air. */
  fit?: number
  /** How much further down its block a group carried sits where it lands than where it was (its row in its block's air). */
  lift?: number
  /** The air over a group's block where it lands, left out of its room: the room is the block, where it will be. */
  air?: number
  /** Landing last in a group with the next row on show outside it: where that group's own rows end, as drawn at rest. */
  until?: number
  /** Where its line starts in from the row's edge: a step's is further in than a line's. */
  indent?: number
  /** Letting go here is refused: the words say why, and nothing moves. */
  refused?: boolean
  /** What letting go does, for a list that works it out itself. */
  act?: unknown
  /** Over a place that trades (a full slot of today's three): what comes out of it, drawn faded in the carried row's own place. */
  stands?: Stands
}
/** The row a place gives up for the carried one: its id (where it glides in from) and its words; `tick`, a task's circle with them. */
export type Stands = { id: string; title: string; tick?: boolean }
/** How far a group's panel's top and bottom edges move while something is carried, in pixels: down is more. */
export type Shape = { top: number; bottom: number }
export type Carry = {
  aim: Aim | null
  /** The carried row's height: the room a new group's preview makes. */
  height: number
  /** The room what is carried opens where it would land. */
  span: number
  /** The other rows carried along with the one in hand: they wait, faded, in their places. */
  along: Set<string>
  /** Those of them that fold into it instead (a task's subtasks): their places close while it is carried, and open under it where it lands. */
  tucked: Set<string>
  /** The row in hand. */
  hand: string | null
  /** Each group's panel, following its rows as they make room or close over a gap. */
  shapes: Map<string, Shape>
  /** Just let go: rows go straight to where the drop put them. */
  snap: boolean
  /** How far each row slides to make room. */
  ys: Map<string, number>
  /** How far a carried group's row sits inside its block's air: the room starts that much above it. */
  inset: number
  /** The group it was lifted from (null: the top level). */
  home: string | null
  /** A panel's give: what moves past its place on this run, and by how much. */
  give: Give
  /**
   * The row in hand carried as itself (a plain list's own order): how far down it the pointer holds it. It rides under
   * the pointer there, the others part to show where it lands with the one line, and no band fills any place. Null: a
   * card is carried instead (a list that also takes a row in as a step, onto a place, or into another part).
   */
  grab?: number | null
}
/**
 * As a panel takes what is carried its foot swells a little, and everything under
 * it is pushed along by as much, so nothing runs into it; as it lets go, its foot
 * draws in a little, never past its last row.
 */
type Give = { n: number; rows: Set<string>; feet: Map<string, number>; tops: Map<string, number> }
export const Carrying = createContext<Carry>({ aim: null, height: 0, span: 0, along: new Set(), tucked: new Set(), hand: null, shapes: new Map(), snap: false, ys: new Map(), inset: 0, home: null, give: { n: 0, rows: new Set(), feet: new Map(), tops: new Map() } })
const same = (a: Aim | null, b: Aim | null): boolean => JSON.stringify(a) === JSON.stringify(b)

/**
 * The one clock every row, group head and panel part slides on. Whenever any
 * of their places changes, all of them start again together from where they
 * are now towards where they now go, on one shared progress: each is always
 * the same blend of two whole layouts, so no two ever cross, a box never comes
 * apart from its rows, and a row never leaves its box mid-glide. Each sliding
 * on its own clock, retargeted at its own moment, did all three for a frame or two.
 */
type Glider = { y: MotionValue<number>; scale: MotionValue<number>; from: [number, number]; to: [number, number]; /** Where its slide has it now, its give left out. */ at: [number, number]; /** How far past that it gives. */ over: [number, number] }
const gliders = new Set<Glider>()
const slide = motionValue(1)
/** The give runs on a clock of its own: a row moving on just after a panel accepts must not cut its give short. */
const giving = motionValue(1)
/** The give's whole run: up to its most about as the rows arrive, and back to nothing by the end. */
const GIVE_RUN = 0.42
const eased = cubicBezier(...SLIDE.ease)
const paint = (): void => {
  const m = eased(slide.get())
  const g = Math.sin(Math.PI * giving.get() ** 0.65)
  for (const one of gliders) {
    one.at = [one.from[0] + (one.to[0] - one.from[0]) * m, one.from[1] + (one.to[1] - one.from[1]) * m]
    one.y.set(one.at[0] + one.over[0] * g)
    one.scale.set(one.at[1] + one.over[1] * g)
  }
}
slide.on('change', paint)
giving.on('change', paint)
let sliding: { stop: () => void } | null = null
let gave: { stop: () => void } | null = null
let dueSlide = false
let dueGive = false
/** Once for all the places a commit changed: every glider starts again from where it is, then any give begins. */
const settle = (): void => {
  queueMicrotask(() => {
    if (dueSlide) {
      sliding?.stop()
      for (const one of gliders) one.from = one.at
      slide.jump(0)
      sliding = animate(slide, 1, { duration: SLIDE.duration, ease: 'easeInOut' })
    }
    if (dueGive) {
      gave?.stop()
      giving.jump(0)
      gave = animate(giving, 1, { duration: GIVE_RUN, ease: 'easeInOut' })
    }
    dueSlide = dueGive = false
  })
}
const retarget = (): void => void (dueSlide || dueGive || settle(), (dueSlide = true))
const kickGive = (): void => void (dueSlide || dueGive || settle(), (dueGive = true))

/**
 * An element's slide on the one clock above; or at once, written in the same
 * frame React draws, so nothing shows a frame at its old place.
 */
function useGlide(y: number, scaleY: number, instant: boolean, kick = 0, over: [number, number] = [0, 0]): { ref: (el: HTMLElement | null) => void; style: { y: MotionValue<number>; scaleY: MotionValue<number> } } {
  const my = useMotionValue(y)
  const ms = useMotionValue(scaleY)
  const el = useRef<HTMLElement | null>(null)
  const me = useRef<Glider>({ y: my, scale: ms, from: [y, scaleY], to: [y, scaleY], at: [y, scaleY], over: [0, 0] })
  const kicked = useRef(kick)
  const now = instant || still() || scrolled
  useLayoutEffect(() => {
    const one = me.current
    gliders.add(one)
    return () => void gliders.delete(one)
  }, [])
  useLayoutEffect(() => {
    const one = me.current
    const kicks = kicked.current !== kick
    kicked.current = kick
    const moves = one.to[0] !== y || one.to[1] !== scaleY
    if (!moves && !now && !kicks) return
    one.to = [y, scaleY]
    if (now) {
      // Where it is and where it goes are the same: the shared clock leaves it there.
      one.from = one.at = [y, scaleY]
      one.over = [0, 0]
      my.jump(y)
      ms.jump(scaleY)
      if (el.current) el.current.style.transform = y || scaleY !== 1 ? `translateY(${y}px) scaleY(${scaleY})` : 'none'
      return
    }
    if (kicks) (one.over = over, kickGive())
    if (moves) retarget()
  }, [y, scaleY, now, kick]) // eslint-disable-line react-hooks/exhaustive-deps
  return { ref: useCallback((node: HTMLElement | null) => void (el.current = node), []), style: { y: my, scaleY: ms } }
}

/**
 * Pieces of a page that stay where the page lays them (the sidebar's folders, its sections, its pages in their runs):
 * carried among, they make way as a list's rows do, on the same one clock, each slide written straight onto the piece.
 */
const ways = new Map<HTMLElement, Glider & { quiet: Quiet }>()
/**
 * How a piece is written to: at once, or, for a page that redraws what it sees change (a note's blocks: ProseMirror
 * reads a style written on one of its blocks as an edit and draws the block again without it), out of its sight.
 */
export type Quiet = (change: () => void) => void
const aloud: Quiet = (change) => change()
const moved = (y: number): string => (y ? `translateY(${y}px)` : '')
/** Two slides closer than this go to the same place. */
const SAME_PLACE = 0.05
const glideEl = (el: HTMLElement, y: number, now: boolean, quiet: Quiet): void => {
  let one = ways.get(el)
  if (!one) {
    const my = motionValue(0)
    my.on('change', (v) => one!.quiet(() => void (el.style.transform = moved(v))))
    one = { y: my, scale: motionValue(1), from: [0, 1], to: [0, 1], at: [0, 1], over: [0, 0], quiet }
    ways.set(el, one)
    gliders.add(one)
  }
  // The same place as it is already going to: nothing starts again. A place read off the page while its pieces are
  // mid-slide (makeWay's `span`, a rest box worked back from a transform the browser hands back rounded) differs from
  // the last reading in its far decimals, and told apart by `===` every reading was a new place: the one clock began
  // again from standstill each time. A picture carried by itself hears `dragover` again and again while the pointer
  // rests, so its caption crawled for seconds under a room and a line already drawn where it was going (the owner,
  // 16 Dec: three pictures of one place, the caption at three heights). A twentieth of a pixel is never a new place.
  if (Math.abs(one.to[0] - y) < SAME_PLACE && !now) return
  one.to = [y, 1]
  slideTo.set(el, y)
  if (now || still()) return void ((one.from = one.at = [y, 1]), one.y.jump(y), one.quiet(() => void (el.style.transform = moved(y))))
  retarget()
}
/**
 * Whether any piece is still on its way to where it was sent (just sent, or still gliding from a place before): a line
 * placed where they are going waits for them (`roomWait`), as a room's line does, never drawn across one still moving.
 */
export const piecesMoving = (): boolean => [...ways.values()].some((one) => Math.abs(one.to[0] - one.at[0]) > 0.5)
/**
 * One piece slid by `y` on the one clock, for a page whose pieces do not lie in one run (a note's row of columns: the
 * row moves as one, the blocks in a column close up inside it), where makeWay's "everything after the gap" cannot say
 * which piece goes how far. clearWay brings these home with the rest.
 */
export function slidePiece(el: HTMLElement, y: number, quiet: Quiet = aloud, now = scrolled): void {
  quiet(() => void (el.dataset.carryPiece = ''))
  glideEl(el, y, now, quiet)
  slidesHeard.forEach((hear) => hear())
}
/** Where a piece is laid out, its slide left out. */
export const restBox = (el: HTMLElement): { top: number; height: number; left: number; width: number } => {
  const box = el.getBoundingClientRect()
  return { top: box.top - new DOMMatrixReadOnly(getComputedStyle(el).transform).m42, height: box.height, left: box.left, width: box.width }
}
/** Where the room is, as the page will show it once the pieces have made way. */
export type Spot = { top: number; height: number; left: number; width: number; own: boolean }
/**
 * Everything between where the carried piece was and where it would land slides by its height, the rest stays; the
 * room is as tall as the carried piece (`tall`, its one row when it holds more). `all`, every piece in its run, the
 * carried one among them; `gap`: the room opens just after the piece at that place in `all` as laid out (-1: before
 * the first), null: nowhere, and everything goes home. `now`: they are there at once (a page scrolling under a still
 * pointer moves everything already, and a glide there would hide the room's line again at every new place).
 */
export function makeWay(all: HTMLElement[], carried: HTMLElement, gap: number | null, tall: number, quiet: Quiet = aloud, now = scrolled): Spot | null {
  const laid = all.map((el) => ({ el, ...restBox(el) })).sort((a, b) => a.top - b.top)
  const from = laid.findIndex((one) => one.el === carried)
  if (from < 0) {
    // Carried in from outside the run (a note's column out of its row): it leaves no place among them to close over,
    // so only the room where it lands opens, the pieces after it making way by its height.
    for (const [at, one] of laid.entries()) (quiet(() => void (one.el.dataset.carryPiece = '')), glideEl(one.el, gap !== null && at > gap ? tall : 0, now, quiet))
    slidesHeard.forEach((hear) => hear())
    const by = gap === null ? undefined : laid[gap + 1] ?? laid[gap]
    if (gap === null || !by) return null
    return { top: laid[gap + 1] ? by.top : by.top + by.height, height: tall, left: by.left, width: by.width, own: false }
  }
  const own = gap === null || gap === from || gap === from - 1
  // The carried piece's own place, with the air under it: what the pieces after it close over.
  const span = (laid[from + 1] ? laid[from + 1].top : laid[from].top + laid[from].height + 1) - laid[from].top
  for (const [at, one] of laid.entries()) {
    if (one.el === carried) continue
    quiet(() => void (one.el.dataset.carryPiece = ''))
    glideEl(one.el, own ? 0 : gap > from ? (at > from && at <= gap ? -span : 0) : at > gap && at < from ? span : 0, now, quiet)
  }
  slidesHeard.forEach((hear) => hear())
  if (gap === null) return null
  const me = laid[from]
  if (own) return { top: me.top, height: tall, left: me.left, width: me.width, own: true }
  // Going up, the room takes the head of the first piece passed. Going down, it stands where the carried piece will:
  // its own place and air above the piece after the place, which stays where it is. Taken from the foot of the last
  // piece passed, it left out the air under that piece: a line carried down past a table landed 25px under its room
  // (break-drag, 18 Dec: "it landed at 747, the line showed 722"). After everything, under the last piece passed.
  const top = gap > from ? (laid[gap + 1] ? laid[gap + 1].top - span : laid[gap].top + laid[gap].height - tall) : laid[gap + 1].top
  return { top, height: tall, left: me.left, width: me.width, own: false }
}
/** Every piece home: let go, at once where the drop leaves them; put back, gliding there. */
export function clearWay(snap: boolean): void {
  for (const [el, one] of ways) {
    one.quiet(() => void delete el.dataset.carryPiece)
    slideTo.delete(el)
    if (snap || still() || !el.isConnected) {
      one.y.jump(0)
      one.quiet(() => void (el.style.transform = ''))
      gliders.delete(one)
      ways.delete(el)
    } else glideEl(el, 0, false, one.quiet)
  }
  slidesHeard.forEach((hear) => hear())
}

/** A room's band and line wait until the pieces have made way, so the line is never drawn across one still moving. */
export const roomWait = (): string | undefined => (still() || scrolled ? undefined : `mf-room 100ms ${OUT} ${Math.round(SLIDE.duration * 800)}ms both`)
/** The room's quiet band, wherever one is drawn. */
const ROOM = 'pointer-events-none absolute inset-x-1 rounded-md bg-[color-mix(in_srgb,var(--tt-brand-color-400)_6%,transparent)]'
/** A carried thing's own place, while nothing else is open for it: the same quiet band, never a faded copy of it. */
export const OwnRoom = ({ className }: { className?: string }): React.JSX.Element => <span aria-hidden data-own-room="" className={cn(ROOM, 'inset-y-0', className)} />
/**
 * A place that only shows while something is carried (Favorites with nothing in it yet): a row-sized well in the room's
 * tint with a dashed edge and what letting go there does inside it, so it reads as somewhere to drop, never as a label.
 * As the card comes over it (`data-queue-hot` on the place round it, split-drop.tsx) it fills, firms its edge and grows a
 * little. Bare grey words over the sidebar read as one more heading (the owner, 13 Dec).
 */
export function DropWell({ icon, words, className }: { icon?: ReactNode; words: string; className?: string }): React.JSX.Element {
  return (
    <span data-drop-well="" className={cn('pointer-events-none my-1 flex h-8 items-center gap-2 rounded-md border border-dashed border-[color-mix(in_srgb,var(--tt-brand-color-400)_45%,transparent)] bg-[color-mix(in_srgb,var(--tt-brand-color-400)_6%,transparent)] px-2 text-control text-(--mf-muted-strong) transition-[scale,background-color,border-color,color] duration-150 ease-out motion-reduce:transition-none in-data-[queue-hot]:scale-[1.03] in-data-[queue-hot]:border-solid in-data-[queue-hot]:border-(--tt-brand-color-400) in-data-[queue-hot]:bg-[color-mix(in_srgb,var(--tt-brand-color-400)_16%,transparent)] in-data-[queue-hot]:text-foreground', className)}>
      {icon && <span className="flex w-4 shrink-0 items-center justify-center [&_svg]:size-3.5">{icon}</span>}
      <span className="min-w-0 truncate">{words}</span>
    </span>
  )
}
/**
 * The carried row's own place while it is aimed at a place that trades (a full slot of today's three): the row that
 * place gives up, faded, gliding in from where it stands now, so the trade is seen before letting go. An empty band
 * there read as broken (the owner, 26 Nov: "send 2 month notice" over slot 2).
 */
function StandIn({ stands }: { stands: Stands }): React.JSX.Element {
  const self = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const el = self.current
    const from = document.querySelector<HTMLElement>(`[data-sortable-id="${CSS.escape(stands.id)}"]`)?.getBoundingClientRect()
    if (!el) return
    const here = el.getBoundingClientRect()
    // Its circle and words sit where the carried row's own do (that row's tick, `data-twig-anchor`), not at the band's edge.
    const anchor = el.parentElement?.querySelector<HTMLElement>('[data-twig-anchor]')?.getBoundingClientRect()
    const words = el.lastElementChild as HTMLElement | null
    // (The stand-in's circle lies 10px down its box: its 8px padding and the circle's own 2px, as a task row's.)
    if (anchor && words && stands.tick) words.style.translate = `${Math.round(anchor.left - here.left)}px ${Math.round(anchor.top - here.top - 10)}px`
    if (still()) return
    const dy = from ? from.top - here.top : -8
    const anim = el.animate([{ translate: `0 ${dy}px`, opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 240, easing: OUT })
    return () => anim.cancel()
  }, [stands.id])
  return (
    <span ref={self} aria-hidden data-stand-in={stands.id} className="pointer-events-none absolute inset-0 z-10 flex items-start gap-3 py-2">
      <span className={cn(ROOM, 'inset-y-0')} />
      <span className="relative flex min-w-0 items-start gap-3">
        {stands.tick && <span className="mt-0.5 size-[1.0588rem] shrink-0 rounded-full border-[1.5px] border-muted-foreground/30" />}
        <span className="private-text truncate text-muted-foreground">{stands.title}</span>
      </span>
    </span>
  )
}

/** What holds that band where the thing is not a list's row (a tab, a Matrix card): everything in it but the band goes out of sight. */
export const HELD = 'relative [&>*:not([data-own-room])]:opacity-0'

/**
 * A page that takes files carried in from Finder (Files, Books, Writing), the one way each does it. While they are over
 * the page, one frame over it says where they go ("Drop to add to Books"), the page softened behind it (files.css). Over
 * a place in the page that takes them too (`data-finder-into`, a collection in Books' list) that place is lit instead,
 * as a carried row lights its place (`data-drop-hot`), and the frame goes: one mark says where they land. Over words
 * being written (a note open beside the list) the note takes them as its own drop does, and the page shows nothing.
 * `onDrop` is given the files and the place's `data-finder-into`, or null for the page.
 */
export function FinderDrop({ words, onDrop, children, ...marks }: { words: string; onDrop: (files: File[], into: string | null) => void; children: ReactNode } & Record<`data-${string}`, string>): React.JSX.Element {
  const self = useRef<HTMLDivElement>(null)
  const [over, setOver] = useState<'page' | 'into' | null>(null)
  const lit = useRef<HTMLElement | null>(null)
  const light = (next: HTMLElement | null): void => {
    if (lit.current === next) return
    if (lit.current) delete lit.current.dataset.dropHot
    if (next) next.dataset.dropHot = ''
    lit.current = next
  }
  const clear = (): void => (light(null), setOver(null))
  const files = (event: React.DragEvent): boolean => event.dataTransfer.types.includes('Files')
  const inWords = (event: React.DragEvent): boolean => !!(event.target as Element | null)?.closest?.('[contenteditable="true"]')
  const aim = (event: React.DragEvent): void => {
    if (!files(event) || inWords(event)) return clear()
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
    const into = (event.target as Element | null)?.closest?.<HTMLElement>('[data-finder-into]') ?? null
    light(into && self.current?.contains(into) ? into : null)
    setOver(lit.current ? 'into' : 'page')
  }
  useEffect(() => () => light(null), [])
  // The frame is drawn over the page's scrolling box, where the page draws what floats over it (ui.tsx SmoothScroll).
  const box = over === 'page' ? self.current?.querySelector('[data-page-scroll]')?.parentElement ?? null : null
  return (
    <div ref={self} {...marks} className="contents" data-finder-drop="" data-carrying={over ?? undefined}
      onDragEnter={aim} onDragOver={aim}
      onDragLeave={(event) => !event.currentTarget.contains(event.relatedTarget as Node | null) && clear()}
      onDrop={(event) => {
        const into = lit.current?.dataset.finderInto ?? null
        clear()
        if (!files(event) || inWords(event) || event.defaultPrevented) return
        event.preventDefault()
        event.stopPropagation()
        onDrop([...event.dataTransfer.files], into)
      }}>
      {children}
      {box && createPortal(
        <div data-finder-mark="" className="pointer-events-none absolute inset-2 z-20 flex animate-in items-center justify-center rounded-xl border border-[color-mix(in_srgb,var(--tt-brand-color-500)_55%,transparent)] bg-[color-mix(in_srgb,var(--tt-brand-color-500)_8%,transparent)] fade-in-0 duration-150">
          <span className="rounded-lg bg-popover px-3 py-2 text-heading font-semibold text-foreground shadow-(--mf-panel-shadow) ring-1 ring-foreground/10">{words}</span>
        </div>, box)}
    </div>
  )
}
/**
 * The room where a carried thing's own box is the room (a board's card, which the cards round it make way for): the
 * quiet band, the one line through its middle once it would land somewhere new; over its own place, the band alone.
 * Its holder hides everything else in it (`HELD`, or the same for its own children). As wide as the thing itself: set in
 * 4px a side, as between a list's rows, it stood narrower than the cards over and under it (the owner's board, 16 Dec).
 */
export const RoomIn = ({ moves, how }: { moves: boolean; how: string }): React.JSX.Element =>
  moves ? (
    <Fragment key={how}>
      <span aria-hidden data-drop-room="1" className={cn(ROOM, 'inset-0')} style={{ animation: roomWait() }} />
      <DropLine how={how} style={{ left: 12, top: '50%', animation: roomWait() }} />
    </Fragment>
  ) : <OwnRoom className="inset-x-0" />

/**
 * The room in a row that runs across (a pane's tabs): the same quiet band, with the one line standing upright through
 * its middle, its dot at its top, waiting for the row to make way as a list's room does.
 */
export const RoomAcross = ({ how }: { how: string }): React.JSX.Element => (
  <Fragment key={how}>
    <span aria-hidden data-drop-room="1" className={cn(ROOM, 'inset-y-0 inset-x-0')} style={{ animation: roomWait() }} />
    <DropLine upright how={how} style={{ left: '50%', top: 7, bottom: 5, animation: roomWait() }} />
  </Fragment>
)

/**
 * Where it lands, the one line every list draws: a dot at its start. In a row's
 * room it runs through the band's middle; `fixed`, it is laid over the page at a
 * place read off it, for rows that stay where they are (the sidebar's trees).
 */
export function DropLine({ how, style, fixed = false, upright = false }: { how: string; style: CSSProperties; fixed?: boolean; /** Standing beside what it lands by (a note's block going beside another), its dot at its top. */ upright?: boolean }): React.JSX.Element {
  return <span aria-hidden data-drop-line={how} style={style} className={cn('pointer-events-none rounded-full shrink-0 bg-(--tt-brand-color-400) before:absolute before:size-2 before:rounded-full before:border-2 before:border-(--tt-brand-color-400) before:bg-background', upright ? 'w-0.5 -translate-x-1/2 before:-top-2 before:-left-[3px]' : 'h-0.5 -translate-y-1/2 before:-top-[3px] before:-left-2', fixed ? 'fixed z-[70]' : 'absolute right-2')} />
}
/**
 * Where a thing let go on a whole place lands, as the one thin line every list draws: put inside a place that takes
 * things as a whole (Writing's part of the sidebar), it watches that place light (`data-queue-hot` from split-drop.tsx,
 * `data-drop-hot` from a list's own carry) and draws the line where the thing will stand, over the first of its loose
 * rows (folders come first, then the loose notes, newest first), else under its last row. The place itself is never
 * outlined: a line round the whole of Writing was a box from under Favorites to the sidebar's foot (the owner, 20 Dec:
 * "didnt you say youll improve and make more subtle the drop area and border?").
 */
export function LandsLine(): React.JSX.Element {
  const anchor = useRef<HTMLSpanElement>(null)
  const [top, setTop] = useState<number | null>(null)
  useEffect(() => {
    const place = anchor.current?.parentElement
    if (!place) return
    const read = (): void => {
      if (place.dataset.queueHot === undefined && place.dataset.dropHot === undefined) return setTop(null)
      const rows = [...place.querySelectorAll<HTMLElement>('[data-side-thing], [data-list-space] [data-row][data-id]')].filter((one) => !one.closest('[data-folder-group]') && one.getBoundingClientRect().height > 0)
      const shown = [...place.querySelectorAll<HTMLElement>('[data-side-row], [data-row][data-id]')].filter((one) => one.getBoundingClientRect().height > 0)
      const box = place.getBoundingClientRect()
      const at = rows[0] ? rows[0].getBoundingClientRect().top : shown.length ? shown[shown.length - 1].getBoundingClientRect().bottom : box.top + 4
      setTop(Math.round(at - box.top))
    }
    const watch = new MutationObserver(read)
    watch.observe(place, { attributes: true, attributeFilter: ['data-queue-hot', 'data-drop-hot'] })
    return () => watch.disconnect()
  }, [])
  return (
    <>
      <span ref={anchor} hidden />
      {top !== null && <DropLine how="before" style={{ top, left: 12, zIndex: 20 }} />}
    </>
  )
}
/**
 * The room among pieces that stay where the page lays them (makeWay): the same quiet band with the one line through its
 * middle, laid over the page where they open it. Over the carried piece's own place, the band alone. It waits for the
 * pieces to make way, as a list's room does. The band is a tint with nothing in it, placed from the page's top (which
 * never scrolls), as a list's band is placed in its row.
 */
export function RoomAt({ at, how, indent = 0, place, now = false }: { at: Spot; how: string; indent?: number; /** Which place among the pieces it is, where that is known: a page scrolling under it moves the band with it, never drawing it afresh (each new drawing waits again, and a note scrolling under a still pointer hid it for good). */ place?: string; /** The pieces were moved at once (makeWay's `now`): nothing is still moving, so nothing to wait for. */ now?: boolean }): React.JSX.Element {
  const wait = at.own || now ? undefined : roomWait()
  const key = place ? `${place}:${at.own}` : `${Math.round(at.top)}:${at.own}`
  return createPortal(
    <Fragment key={key}>
      <span aria-hidden {...(at.own ? { 'data-own-room': '' } : { 'data-drop-room': '1' })} className={cn(ROOM, 'z-[70] inset-x-auto')} style={{ top: at.top, height: at.height - 2, left: at.left + 4, width: at.width - 8, animation: wait }} />
      {!at.own && <DropLine fixed how={how} style={{ top: at.top + (at.height - 2) / 2, left: at.left + 12 + indent, width: at.width - 20 - indent, animation: wait }} />}
    </Fragment>,
    document.body
  )
}

/** Where a card at the pointer goes: just past it, level with it, never past the window's edges. */
const cardPlace = (x: number, y: number): { left: number; top: number; translate: string } => {
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
  // CarriedCard's widest (CARD_MAX): the side is picked once by that, so a card that grows as it speaks never changes sides.
  const wide = Math.min(CARD_REM * rem, window.innerWidth - 18 * rem)
  // Level with the pointer, its middle kept a card's half height in from the window's top and foot.
  const top = Math.min(Math.max(y, 28), window.innerHeight - 28)
  // On its left, never past the window's left edge by its own width (the smallest window has full room on neither side).
  return x + 18 + wide + 8 <= window.innerWidth ? { left: x + 18, top, translate: '0 -50%' } : { left: x - 18, top, translate: `max(-100%, ${26 - x}px) -50%` }
}

/**
 * That card where the pointer is (`x`, `y`; left out, it follows the pointer itself, drawn by nothing else): just past
 * it, level with it, over everything, and clear of the line. Never past the window's edges: carried to the far side of
 * the page (a note's block going beside another), it rides on the pointer's other side, as wide as it would be
 * (CarriedCard's widest). The Calendar's cards had a placing of their own, which ran off the window's right edge.
 */
export function CardAt({ x, y, children }: { x?: number; y?: number; children: ReactNode }): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  const given = x !== undefined && y !== undefined
  useLayoutEffect(() => {
    if (given) return
    const put = (px: number, py: number): void => {
      if (!box.current) return
      const place = cardPlace(px, py)
      Object.assign(box.current.style, { left: `${place.left}px`, top: `${place.top}px`, translate: place.translate })
    }
    const at = pointerAt()
    put(at.x, at.y)
    const follow = (event: PointerEvent): void => put(event.clientX, event.clientY)
    window.addEventListener('pointermove', follow, true)
    return () => window.removeEventListener('pointermove', follow, true)
  }, [given])
  return createPortal(
    <div ref={box} aria-hidden className="pointer-events-none fixed z-[80]" style={given ? cardPlace(x!, y!) : undefined}>
      {children}
    </div>,
    document.body
  )
}

type RowProps = { id: string; children: ReactNode; inner?: CSSProperties; indent?: number; /** A list that draws its own handle says so. */ grip?: boolean }

/**
 * A row of a list that carries. It reads the carry and hands the row only its own part in it (its slide, its light,
 * whether it is in the hand), so a new place draws again the two rows it moves, not every row on show: drawing them
 * all at each place cost frames in a long list.
 */
export function CarryRow({ id, children, inner, indent = 0, grip = true }: RowProps): React.JSX.Element {
  const carry = useContext(Carrying)
  const { aim, ys, along, tucked, snap, give, hand } = carry
  const mine = aim?.target === id
  const forming = mine && !!aim.make
  return (
    <Carried id={id} inner={inner} indent={indent} grip={grip} y={Math.round(ys.get(id) ?? 0)} snap={snap} kick={give.n} pushed={give.rows.has(id)}
      how={mine ? aim.how : undefined} step={mine && aim.act === 'step'} forming={forming} faded={along.has(id)} tucked={tucked.has(id)}
      // The row in hand draws the room where it would land, and a row a group would form on its preview: they alone read the whole carry.
      carry={hand === id || forming ? carry : null}>
      {children}
    </Carried>
  )
}

/**
 * A row carried along folded into the one in hand (a task's subtask): its place closes with a quick glide as the carry
 * starts, the rows under it following, and opens again under the one in hand wherever that lands, or where it was if
 * put back. Its subtasks hung on, dimmed, where they had been, under whatever task slid up over the place (the owner,
 * 3 Dec: "very cluncky looking"). A row drawn while already folded (a long list drawing it as it scrolls) is shut at once.
 */
function useTuck(row: RefObject<HTMLElement | null>, tucked: boolean): void {
  const held = useRef<Animation | null>(null)
  const seen = useRef(false)
  useLayoutEffect(() => {
    const el = row.current
    const first = !seen.current
    seen.current = true
    if (!el) return
    if (tucked && !held.current) held.current = shutPlace(placeOf(el), !first)
    else if (!tucked && held.current) (held.current.cancel(), (held.current = null), openRows([el]))
  }, [tucked]) // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => () => void (held.current?.cancel(), (held.current = null)), [])
}

const Carried = memo(function Carried({ id, children, inner, indent = 0, y, snap, kick, pushed, how, step, forming, faded, tucked, carry }: RowProps & {
  y: number; snap: boolean; kick: number; pushed: boolean; how: How | undefined; step: boolean; forming: boolean; faded: boolean; tucked: boolean; carry: Carry | null
}): React.JSX.Element {
  // dnd-kit says where each row goes; the row glides there on the same clock as the groups' panels (PanelParts), so a
  // row and the box around it always move together, even turned back halfway. Its own CSS transition is off.
  // dnd-kit's own slide of a row whose place in the list changed (its layout animation) is off too: the list is redrawn as it lands.
  const { setNodeRef, attributes, listeners, isDragging } = useSortable({ id, transition: null, animateLayoutChanges: () => false })
  const aim = carry?.aim ?? null
  const [height, span, inset] = [carry?.height ?? 0, carry?.span ?? 0, carry?.inset ?? 0]
  // What is carried never slides through the other rows: its room is simply there, shown once they have made way.
  // Let go, the list is drawn as the drop left it, so every row is at once in place.
  const glide = useGlide(y, 1, isDragging || snap, kick, [pushed ? GIVE : 0, 0])
  const outer = useRef<HTMLElement | null>(null)
  const ref = useCallback((node: HTMLElement | null): void => void (setNodeRef(node), glide.ref(node), (outer.current = node)), [setNodeRef, glide.ref]) // eslint-disable-line react-hooks/exhaustive-deps
  useTuck(outer, tucked)
  // Anything that moves the room draws it anew, so it never shows while the rows are still making way.
  const place = aim ? `${aim.gap}:${aim.snug}:${aim.fit}:${span}` : ''
  const wait = roomWait()
  // A new group would form here: this row lifts, with a panel around it and the room under it.
  const lifted = forming
  // The row in hand leaves its title with the card and its place to the room, however many are carried: the others
  // carried with it wait, faded, in their places, so only one row's room ever opens and no row is drawn over another.
  // Forming a new group, the room is the dashed place under the row it forms on, and its own place is closed over.
  const room = isDragging && !!aim && aim.gap !== null && !aim.make
  // Carried as itself: the row rides under the pointer, held where it was taken, and leaves no filled place anywhere.
  const grab = isDragging ? carry?.grab ?? null : null
  const itself = grab !== null
  const self = useRef<HTMLDivElement>(null)
  // In the hand as itself it is the row lifted on its own page's ground and ink, as the sidebar's row in the hand is
  // (RowFace): read from round the row, past its own lit fill. On the float's popover ground it was a filled block of
  // another colour over the list (the owner, 20 Dec, an Inbox note carried down the list).
  const [ground, setGround] = useState<string | undefined>(undefined)
  useLayoutEffect(() => setGround(itself && outer.current?.parentElement ? groundOf(outer.current.parentElement) : undefined), [itself])
  // Placed from the row's own box as it now stands (its slide to the room included), again as the pointer moves, as the
  // list scrolls under it and as that slide changes, so the row stays where the hand took it. Whole in the hand, never
  // see-through (the owner, 19 Dec: "i hate that the item loses opacity"). While the split has the carry (taken out of
  // the list toward the sidebar or the Bin, split-drop.tsx), the split draws the row in the hand, and here it is back in
  // its own place, a quiet empty slot (main.css `data-carried-from`).
  useLayoutEffect(() => {
    const el = self.current
    if (grab === null || !el) return
    const put = (): void => {
      const home = el.parentElement?.getBoundingClientRect()
      if ('splitDrag' in document.documentElement.dataset) el.style.translate = ''
      else if (home) el.style.translate = `0 ${Math.round(pointerY - grab - home.top)}px`
    }
    el.style.transition = 'none'
    put()
    window.addEventListener('pointermove', put, true)
    window.addEventListener('scroll', put, true)
    return () => {
      window.removeEventListener('pointermove', put, true)
      window.removeEventListener('scroll', put, true)
      // Let go or put back, it glides from where the hand left it into its place. Measured once the new order is drawn
      // (the drop draws it in this same commit): its translate was counted from its old place, so easing that away on
      // the new layout started it a whole row off, a jump on the first frame after letting go. Read where it is drawn, not
      // the pointer: while the split had the carry it stood in its own place.
      // Standing in its own place already (the split had the carry: let go on the sidebar, a folder, the Bin), it has
      // nothing to ease away, and nothing is read: a read here, in the commit that draws the drop, made the window work out
      // its style and layout a second time in the let-go, after the drop had read the rows it moves (room.ts
      // `leaveFading`), 77 ms in the 19 Dec trace.
      if (!el.style.translate) return void (el.style.transition = '')
      const seen = el.getBoundingClientRect().top
      el.style.transition = 'none'
      el.style.translate = ''
      queueMicrotask(() => {
        // Still in the hand (the effect is only placing it again): nothing to land, and still nothing that eases. Given its
        // glide back here, from the first room it passed the row trailed the hand, and taken out of the list it faded away
        // as a blank card over the one that took its place (22 Dec).
        if (el.isConnected && el.parentElement?.hasAttribute('data-held')) return
        el.style.transition = ''
        if (!el.isConnected || still()) return
        const dy = seen - el.getBoundingClientRect().top
        el.animate([{ translate: `0 ${Math.abs(dy) > 0.5 ? dy : 0}px` }, { translate: '0 0' }], { duration: LAND_MS, easing: OUT })
      })
    }
  }, [grab, y])
  const fade = itself ? undefined : isDragging ? 0 : faded ? 0.3 : undefined
  return (
    <motion.div
      ref={ref}
      data-sortable-id={id}
      data-aim={how}
      // Where its slide ends: a card resting on a new group's place reads that place where it will be, not where it was.
      data-slid={y || undefined}
      // In the hand a row is its one line: whatever hangs under it (a task's steps, its question) folds away (main.css).
      data-held={isDragging || undefined}
      // A row that would take the carried one in as its own (a task, its step) lights, and nothing opens.
      data-nest-hot={step || undefined}
      {...attributes}
      {...listeners}
      tabIndex={-1}
      role={undefined}
      // Lit too as the one thing standing for its part, where that part has no heading over it (useTargets).
      // Carried as itself, it rides over the rows it passes.
      className={cn('mf-drop-place group/grip relative isolate rounded-md', itself && 'z-30')}
      style={glide.style}
    >
      {/* No grip: a row is carried by itself, and a grip by every row was noise (the owner, 5 Dec: "hand grip unnecessary"). */}
      {room && (
        // One hint per drop: a soft band the size of the room, the line through its middle. Drawn anew at each new place.
        // It waits for the rows to make way, so it never shows over one sliding past.
        // Carried as itself, the rows that part are the room: the line alone marks it, no band. Stepped in a level (a
        // subtask), the band steps in with the line, so the room is plainly a child's place (1 Dec: "go pretty far right").
        <Fragment key={place}>
          {!itself && <span aria-hidden data-drop-room={(carry?.along.size ?? 0) + 1} className={ROOM} style={{ top: -inset, height: span - 2, animation: wait, ...(aim.indent ? { left: aim.indent + 4 } : {}) }} />}
          {!aim.make && <DropLine how={aim.how} style={{ left: (aim.indent ?? (aim.into ? INDENT : 0)) + 12, top: span / 2 - inset, animation: wait }} />}
        </Fragment>
      )}
      {/* Its own place, while nothing else is open for it: the same quiet room, never a faded copy of it. */}
      {/* Aimed at a place that trades, the row it gives up stands there instead, faded, gliding in from that place. */}
      {isDragging && !itself && !room && !aim?.make && (aim?.stands ? <StandIn key={aim.stands.id} stands={aim.stands} /> : <OwnRoom />)}
      <AnimatePresence>
        {forming && (
          <motion.div
            key="forming"
            aria-hidden
            data-preview=""
            className="pointer-events-none absolute -inset-x-1 -top-1 -z-10 origin-top rounded-lg bg-[color-mix(in_srgb,var(--foreground)_5%,transparent)] shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--foreground)_8%,transparent)]"
            style={{ height: `calc(100% + ${Math.max(height, span) + 6}px)` }}
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.1, ease: [0.42, 0, 0.58, 1] as const } }}
            transition={still() ? { duration: 0 } : springs.moderate}
          >
            {/* Where the carried row would land: a quiet dashed place under the row it joins. */}
            <span className="absolute inset-x-2 bottom-1.5 rounded-md border border-dashed border-foreground/15" style={{ height: Math.max(height, span) - 6 }} />
          </motion.div>
        )}
      </AnimatePresence>
      <div
        ref={self}
        // In the hand as itself: lifted off the page in the float material, whole over the rows and the line it passes.
        data-carried-self={itself || undefined}
        className={cn('transition-[scale,translate,opacity] duration-200 motion-reduce:transition-none', itself && 'relative z-10 rounded-lg shadow-[0_14px_32px_color-mix(in_oklab,var(--mf-shadow-ink)_45%,transparent),0_2px_6px_color-mix(in_oklab,var(--mf-shadow-ink)_35%,transparent)] ring-1 ring-foreground/10')}
        style={{ transitionTimingFunction: OUT, scale: lifted ? 1.02 : 1, paddingLeft: indent || undefined, backgroundColor: itself ? ground : undefined, ...inner, ...(fade === undefined ? {} : { opacity: fade }) }}
      >
        {children}
      </div>
    </motion.div>
  )
})

/**
 * How far everything slides while something is carried, from where it was
 * (`from`) to just after the
 * row at `gap`: the carried unit moves there (`carried`), and the rows it
 * passes slide by `span` the other way (`other`, by index). The list's own
 * slide and its groups' panels both read it, so they never disagree.
 */
function slideOf(from: number, gap: number, span: number, rect: (index: number) => { top: number; height: number } | undefined, snug = true, inset = 0, until?: number, grow = 0): { carried: number; other: (index: number) => number } {
  const last = from
  const down = gap > last
  const up = gap < from - 1
  const at = rect(from)
  const end = (one: { top: number; height: number } | undefined): number | undefined => one && one.top + one.height
  // Where the unit's top (a group's, its air included) goes: close under the row at the gap when it lands in that row's
  // own group, else just over the next row, past any group's edge between. Moving down, the rows it passes close up first.
  let top: number | undefined
  if (until !== undefined && (down || up)) top = until + 1 - (down ? span : 0)
  else if (down) top = snug ? (end(rect(gap)) ?? 0) + 1 - span : (rect(gap + 1)?.top ?? (end(rect(gap)) ?? 0) + 1) - span
  else if (up) top = snug ? (end(rect(gap)) ?? 0) + 1 : rect(gap + 1)?.top
  // Next to where it was, it moves only into the row above's group (or out of it).
  else if (snug && gap >= 0) top = (end(rect(gap)) ?? 0) + 1
  return {
    carried: !at || top === undefined ? 0 : top + inset - at.top,
    // Moving down, the rows it passes close over the room it took where it was; moving up, they make the room it takes where it lands.
    other: (index) => (down && last < index && index <= gap ? -span : up && gap < index && index < from ? span + grow : 0)
  }
}

/**
 * Where each group's panel edges go while something is carried, worked out
 * from the rows' own places (as the list measures them, transforms left out)
 * and how far each one slides: the top follows the group's own row, the
 * bottom its last row, and a group the carried row would land in takes the
 * room in too. So the panel lights exactly the group named, on its own edges.
 */
export function Shaped({ aim, keys, hand, stays = false, home = null, many, tuck = [], span, inset, row: mid, snap, blocks, footRoom = true, within, grab = null, children }: { aim: Aim | null; keys: string[]; hand: string | null; home?: string | null; many: string[]; /** Of those carried along, the ones that fold into the one in hand (a task's subtasks): out of `keys`, their places shut. */ tuck?: string[]; span: number; inset: number; row: number; snap: boolean; blocks: { id: string; rows: string[] }[]; /** Its panels have air under their last rows, to draw in over. */ footRoom?: boolean; /** The list's own part of the page, where two lists on it hold the same rows (two panes): rows are read there alone. */ within?: ParentNode | null; /** The row in hand carried as itself, held this far down (Carry's `grab`). */ grab?: number | null; children: ReactNode; /** The row in hand keeps its place (a fixed slot, sortable.tsx `anchored`): room opens where it lands, and every row under that makes way; nothing closes where it was. */ stays?: boolean }): React.JSX.Element {
  const { droppableRects } = useDndContext()
  const gap = aim?.gap ?? null
  const shapes = new Map<string, Shape>()
  // How far each row slides: every one in the same draw, and its group's panel with it.
  const ys = new Map<string, number>()
  const from = hand ? keys.indexOf(hand) : -1
  const order = new Map(keys.map((key, index) => [key, index]))
  // A new group opens its room under the row it joins. That has to win over the move: in a list you ordered yourself
  // the gap stays set, and the move then closed the group over the rows still standing in it, so they landed on the
  // notes below (16 Nov, four notes onto one).
  const forming = !!(aim?.make && aim.target && keys.indexOf(aim.target) >= 0)
  const sliding = forming || (gap !== null && from >= 0 && span > 0)
  // Each row's place read off the page as it lies now, its slide left out. Only while something is actually moving.
  const drawn = new Map<string, HTMLElement>()
  if (sliding) for (const node of (within ?? document).querySelectorAll<HTMLElement>('[data-sortable-id]')) drawn.set(node.dataset.sortableId!, node)
  const read = new Map<string, { top: number; height: number } | undefined>()
  const box = (key: string | undefined): { top: number; height: number } | undefined => {
    if (key === undefined) return undefined
    if (read.has(key)) return read.get(key)
    const node = drawn.get(key)
    const r = node?.getBoundingClientRect()
    const one = node && r ? { top: r.top - new DOMMatrixReadOnly(getComputedStyle(node).transform).m42, height: r.height } : droppableRects.get(key)
    read.set(key, one)
    return one
  }
  // Several carried open the room of the one in hand, as one carried does: the others wait, faded, in their places
  // (playbook, "One look for every drag"). A room for all of them was a tall empty band with its line far from the
  // pointer, and the rows that closed over the one place left slid by every carried row's height, onto the rows
  // under them (16 Nov, six notes across the Obsidian folder's groups); gathering them into a block there moved
  // half the list at every new place.
  // A panel follows the rows that stay in it, the faded ones too, and takes in the room where it lands.
  const panels = (shift: (key: string) => number, room?: { id: (id: string) => boolean; bottom: number }): void => {
    for (const { id, rows } of blocks) {
      if (rows[0] === hand) continue
      const all = rows.filter((key) => box(key))
      const staying = all.filter((key) => key !== hand)
      if (!staying.length) continue
      const was = Math.max(...all.map((key) => box(key)!.top + box(key)!.height))
      let now = Math.max(...staying.map((key) => box(key)!.top + box(key)!.height + shift(key)))
      if (room?.id(id)) now = Math.max(now, room.bottom)
      const top = box(rows[0]) ? shift(rows[0]) : 0
      const bottom = Math.round(now - was)
      if (top || bottom) shapes.set(id, { top, bottom })
    }
  }
  if (!forming && gap !== null && from >= 0 && span) {
    const h = span + (aim!.fit ?? 0)
    const slide = slideOf(from, gap, span, (at) => box(keys[at]), aim!.snug ?? true, inset + (aim!.lift ?? 0), aim!.until, aim!.fit ?? 0)
    const shift = (key: string): number => (stays ? ((order.get(key) ?? -1) > gap ? h : 0) : slide.other(order.get(key) ?? -1))
    for (const key of keys) if (key !== hand && shift(key)) ys.set(key, shift(key))
    // Its room drawn where it lands; staying, the rows it passes keep their places, so it lands a room lower than if they closed up.
    // Out of a fixed place (a slot of today's three, which stays): the room is where the next row stood, every row from
    // there on moving down by it, whatever heading lies between. Reckoned from the slide, it fell a heading short and the
    // line was drawn in the three's empty slot while the room opened under "Today" (the owner, 1 Dec).
    const rest = (key: string | undefined): number | undefined => (key === undefined || !box(key) ? undefined : box(key)!.top)
    const landsAt = stays ? rest(keys[gap + 1]) ?? (box(keys[gap]) ? box(keys[gap])!.top + box(keys[gap])!.height : undefined) : undefined
    if (stays && landsAt !== undefined && box(hand!)) ys.set(hand!, landsAt - box(hand!)!.top + inset)
    else if (slide.carried) ys.set(hand!, slide.carried + (stays && gap > from ? span : 0))
    const roomTop = box(hand!) ? box(hand!)!.top - inset + (ys.get(hand!) ?? slide.carried) - (aim!.lift ?? 0) : undefined
    panels(shift, roomTop === undefined ? undefined : { id: (id) => aim!.around.includes(id), bottom: roomTop + h })
  }
  // A new group forming on a row: the panel around it holds the carried row's place under it, so every row after it
  // makes way by that much, and the row in hand leaves its own place, which the rows after it close over. Before, they
  // stayed put and the next row sat inside the panel, as if it joined too; and the place the row was lifted from stayed
  // open, an empty band over the rows that had made way (22-2).
  if (forming && aim?.target) {
    const at = keys.indexOf(aim.target)
    const down = (span > 0 ? span : mid) + 6
    const gone = from >= 0 ? box(hand!)?.height ?? mid : 0
    const shift = (key: string): number => {
      const index = order.get(key) ?? -1
      return (index > at ? down : 0) - (from >= 0 && index > from ? gone : 0)
    }
    for (const key of keys) if (key !== hand && shift(key)) ys.set(key, shift(key))
    const target = box(aim.target)
    // The group it forms inside takes the new group's room in at its foot.
    panels(shift, target && { id: (id) => !!blocks.find((one) => one.id === id)?.rows.includes(aim.target), bottom: target.top + target.height + shift(aim.target) + down })
  }
  // What would hold it now, and the give each change of that makes.
  const holder = hand ? (aim ? aim.into : home) : null
  const held = useRef(holder)
  const lifted = useRef(hand)
  const give = useRef<Give>({ n: 0, rows: new Set(), feet: new Map(), tops: new Map() })
  // Lifting and letting go give nothing: only what it crosses while carried.
  if (lifted.current !== hand) (lifted.current = hand, (held.current = holder))
  if (held.current !== holder) {
    const next: Give = { n: give.current.n + 1, rows: new Set(), feet: new Map(), tops: new Map() }
    if (footRoom && held.current) next.feet.set(held.current, -GIVE_BACK)
    const order = new Map(keys.map((key, at) => [key, at]))
    const spanOf = (rows: string[]): number[] => rows.map((key) => order.get(key) ?? -1).filter((at) => at >= 0)
    const taking = holder ? spanOf(blocks.find((one) => one.id === holder)?.rows ?? []) : []
    if (taking.length) {
      const [first, last] = [Math.min(...taking), Math.max(...taking)]
      for (const key of keys.slice(last + 1)) next.rows.add(key)
      for (const { id, rows } of blocks) {
        const at = spanOf(rows)
        if (!at.length) continue
        if (Math.min(...at) > last) (next.tops.set(id, GIVE), next.feet.set(id, GIVE))
        else if (Math.min(...at) <= first && Math.max(...at) >= last) next.feet.set(id, GIVE)
      }
    }
    held.current = holder
    give.current = next
  }
  const signature = [...shapes].map(([id, one]) => `${id}:${one.top}:${one.bottom}`).join() + [...ys].map(([id, y]) => `${id}=${Math.round(y)}`).join()
  const along = many.filter((one) => one !== hand).join()
  const tucked = tuck.join()
  // A new value only when something drawn changes: every row reads it.
  const value = useMemo<Carry>(() => ({ aim, height: mid, span: span + (aim?.fit ?? 0) - (aim?.air ?? 0), along: new Set(along ? along.split(',') : []), tucked: new Set(tucked ? tucked.split(',') : []), hand, shapes, ys, snap, inset: isGroup(hand ?? '') ? inset + (aim?.lift ?? 0) - (aim?.air ?? 0) : 0, home, give: give.current, grab }), [aim, mid, span, inset, along, tucked, hand, signature, snap, home, give.current, grab]) // eslint-disable-line react-hooks/exhaustive-deps
  return <Carrying.Provider value={value}><InHand.Provider value={hand}>{children}</InHand.Provider></Carrying.Provider>
}
/** The row in hand alone, which changes only at the lift and the drop: a long list keeps it drawn (ui.tsx VirtualList). */
export const InHand = createContext<string | null>(null)

/**
 * A group's panel in three parts, a rounded top, a straight middle and a
 * rounded bottom, so its edges can move with its rows on the compositor: the
 * ends slide and only the middle stretches, and the corners stay true however
 * far it grows or closes. Lit, a deeper wash fades in over all three.
 */
export function PanelParts({ id, shape, tall, lit, snap }: { id: string; shape: Shape; tall: number; lit: boolean; snap: boolean }): React.JSX.Element {
  const { give } = useContext(Carrying)
  const middle = Math.max(1, tall - CAP * 2)
  const part = 'absolute inset-x-0 border-x border-(--panel-edge) bg-(--panel-fill) transition-[background-color] duration-200 motion-reduce:transition-none before:absolute before:-inset-x-px before:inset-y-0 before:rounded-[inherit] before:bg-(--panel-lit) before:transition-opacity before:duration-200 before:content-[""] motion-reduce:before:transition-none'
  const wash = lit ? 'before:opacity-100' : 'before:opacity-0'
  // On the rows' own clock (useGlide): CSS transitions each shorten on their own when turned back halfway, and the parts came apart.
  const [head, foot] = [give.tops.get(id) ?? 0, give.feet.get(id) ?? 0]
  const top = useGlide(shape.top, 1, snap, give.n, [head, 0])
  const mid = useGlide(shape.top, Math.max(0, middle + shape.bottom - shape.top) / middle, snap, give.n, [head, (foot - head) / middle])
  const bottom = useGlide(shape.bottom, 1, snap, give.n, [foot, 0])
  return (
    <>
      <motion.div ref={top.ref} data-panel-part="top" className={cn(part, wash, 'top-0 rounded-t-lg border-t')} style={{ height: CAP, ...top.style }} />
      <motion.div ref={mid.ref} data-panel-part="middle" className={cn(part, wash)} style={{ top: CAP, height: `calc(100% - ${CAP * 2}px)`, originY: 0, ...mid.style }} />
      <motion.div ref={bottom.ref} data-panel-part="bottom" className={cn(part, wash, 'bottom-0 rounded-b-lg border-b')} style={{ height: CAP, ...bottom.style }} />
    </>
  )
}

/** How tall an element is as drawn, read whenever it resizes: a panel's middle stretches from this. */
export function useTall(block: RefObject<HTMLElement | null>): number {
  const [tall, setTall] = useState(0)
  useLayoutEffect(() => {
    const el = block.current
    if (!el) return
    // Read when it resizes, never after every draw: the panel drawn from this height can change the block's
    // height by a pixel, and a read after each draw then drew again forever and froze the page.
    const read = (): void => setTall((was) => (Math.abs(was - el.offsetHeight) < 1 ? was : el.offsetHeight))
    read()
    const sized = new ResizeObserver(read)
    sized.observe(el)
    return () => sized.disconnect()
  }, [block])
  return tall
}

/** The row whose place the pointer is over, as the list lies before anything slid aside; in the air between two, the nearer. */
export function rowAt(known: Set<string>, y: number, within: ParentNode | null = null): { id: string; node: HTMLElement; top: number; height: number } | null {
  const nodes: HTMLElement[] = []
  for (const node of (within ?? document).querySelectorAll<HTMLElement>('[data-sortable-id]')) if (known.has(node.dataset.sortableId!)) nodes.push(node)
  if (!nodes.length) return null
  const read = (node: HTMLElement): { id: string; node: HTMLElement; top: number; height: number; off: number } => {
    const box = node.getBoundingClientRect()
    const top = box.top - new DOMMatrixReadOnly(getComputedStyle(node).transform).m42
    return { id: node.dataset.sortableId!, node, top, height: box.height, off: y < top ? top - y : y > top + box.height ? y - top - box.height : 0 }
  }
  // Rows stand in order down the page, so the one at the pointer is found by halving: a handful of rows read on each
  // move of the pointer, where every row on show was (in a long list that cost frames while carrying).
  let [low, high] = [0, nodes.length - 1]
  while (low < high) {
    const mid = (low + high + 1) >> 1
    if (read(nodes[mid]).top <= y) low = mid
    else high = mid - 1
  }
  let over = read(nodes[low])
  // In the air between two (or past either end), every row is read and the nearest taken.
  if (over.off > 0) for (const node of nodes) {
    const one = read(node)
    if (one.off < over.off) over = one
  }
  return { id: over.id, node: over.node, top: over.top, height: over.height }
}

/** A dead band round a row's middle: the side kept until the pointer is well past it, so small moves never flip it. */
export function sideOf(kept: { key: string; how: 'before' | 'after' } | null, key: string, at: number): 'before' | 'after' {
  const was = kept?.key === key ? kept.how : null
  return was === 'after' ? (at < 0.38 ? 'before' : 'after') : was === 'before' ? (at > 0.62 ? 'after' : 'before') : at < 0.5 ? 'before' : 'after'
}

/** How far the pointer may drift and still be resting: a hand held still wavers a little. */
const STILL = 4
/**
 * Rested on a row's middle: `rested` says when the pointer has been held still there DWELL. Held still, not merely
 * over it: a row carried slowly past was a long time over each row's middle, so a group began to form under it and
 * was gone again as it moved on. Once rested it stays so until the pointer leaves that middle. A pointer held still
 * sends no moves, so `again` reads the aim afresh then: the rest is the input, measured in time.
 */
export function rester(again: () => void): { rested: (key: string) => boolean; undwell: () => void } {
  let dwell: { key: string; since: number; x: number; y: number; done: boolean; timer: ReturnType<typeof setTimeout> } | null = null
  const undwell = (): void => {
    if (dwell) clearTimeout(dwell.timer)
    dwell = null
  }
  const rested = (key: string): boolean => {
    const now = dwell
    if (now?.key === key && (now.done || Math.hypot(pointerX - now.x, pointerY - now.y) <= STILL)) return (now.done ||= performance.now() - now.since >= DWELL)
    undwell()
    dwell = { key, since: performance.now(), x: pointerX, y: pointerY, done: false, timer: setTimeout(again, DWELL) }
    return false
  }
  return { rested, undwell }
}
/**
 * The same rest for a list drawn by React: `again` is always its latest. A list scrolling under a still pointer (its
 * edge scroll while a row is carried) sends no moves either: each scroll reads the aim afresh too, at the pointer, so
 * the room is where the pointer holds it at every place the scroll brings. With nothing carried, `again` reads nothing.
 */
export function useRest(again: () => void): { rested: (key: string) => boolean; undwell: () => void } {
  const read = useRef(again)
  read.current = again
  const rest = useRef<ReturnType<typeof rester> | null>(null)
  rest.current ??= rester(() => read.current())
  useEffect(() => {
    const look = (): void => read.current()
    window.addEventListener('scroll', look, { capture: true, passive: true })
    return () => window.removeEventListener('scroll', look, true)
  }, [])
  return rest.current
}

/**
 * Places on the page a row can be dropped on as well as among its rows (a tab, a card): any element marked
 * `data-row-drop` with what it is. Lit while the row is over one, and the card says what letting go there does
 * (`said`; null: that place takes nothing from this row, and stays unlit).
 */
export type Places = { drop: (id: string, place: string) => void
  /** What letting go there does. Null: that place takes nothing, and the place round it may answer. False: it takes
   *  nothing and nothing round it answers either: the list's own rows have it there (a folder inside Writing's tree). */
  said: (place: string, id: string) => string | null | false; /** A place that trades: the row it gives up, shown where the carried one was. */ stands?: (place: string, id: string) => Stands | null
  /** Told the place aimed at as it changes (null: none, and at the drop), and what is carried: a place may draw the carried one in itself. */ aimed?: (place: string | null, id: string | null) => void
  /** A row let go on a place leaves this list (a place moved to another home): it is held out until the list comes back without it, so it never shows in its old place first. */ leaves?: boolean
  /** Told the row lifted, and null when it is let go: a place that is empty now can open to take it. */ lifted?: (id: string | null) => void
  /** Why a place cannot take this row now (the top full), said on the card and again if let go there; null: it can. */ refuses?: (place: string, id: string) => string | null
  /** What the carried thing turns into once over a place, as that place draws its things: an icon (the ribbon, the top) or a row (the sidebar). Unset: a row. */
  shape?: (place: string) => 'icon' | 'row' }
/**
 * Rows standing in parts under a heading each (Overdue, Today; a goal's day), where a rule of the part's own says
 * what is in it. Carried over another part's rows, nothing opens: that part's heading (`data-row-part`) lights and
 * the card says what letting go does (`words`), or why it cannot go there (`refused`). Null: a list in an order that is
 * not made by hand (the latest first, by kind): nothing lights, opens or is said, and letting go puts it back.
 */
export type Parts = { of: (id: string) => string | undefined; take: (id: string, part: string) => { words: string } | { refused: string } | null; drop: (id: string, part: string, beside?: { row: string; after: boolean }) => void }

/**
 * Level with a part's own heading, that part is meant, whichever row is nearer (the heading's top half is nearer the
 * part before it): the first of `rows` that is in it stands for it. Level with a heading that is no row's part (Goals'
 * "Later", over many days' goals), false: such a heading is no place to drop, so nothing lights and nothing is said
 * (26 Nov). Null anywhere else.
 */
export function headRow(parts: Parts | undefined, rows: () => string[], y: number, within: ParentNode | null): ReturnType<typeof rowAt> | false {
  if (!parts) return null
  for (const head of (within ?? document).querySelectorAll<HTMLElement>('[data-row-part]')) {
    const box = head.getBoundingClientRect()
    // Where it stands as the list lies before anything slid aside, as rowAt reads rows: a heading moves with the rows
    // round it (its own shift, or its block's) while a room opens, and read where it slid to, the row under it was aimed at.
    let slid = 0
    for (let el: HTMLElement | null = head; el && el !== within; el = el.parentElement) {
      const shift = getComputedStyle(el).transform
      if (shift !== 'none') slid += new DOMMatrixReadOnly(shift).m42
    }
    if (y < box.top - slid || y > box.bottom - slid) continue
    const first = rows().find((key) => parts.of(key) === head.dataset.rowPart)
    return first === undefined ? false : rowAt(new Set([first]), y, within)
  }
  return null
}

/**
 * A carried row over a place or over another part of its list: the one thing lit, the aim the card reads, and what
 * letting go there does. One for every list that carries (Tasks' rows, and the lists with groups).
 */
export function useTargets(places: Places | undefined, parts: Parts | undefined, on: boolean, again: () => void): {
  /** The place under the pointer, lit: the aim at it, or null where there is none. */
  place: (id: string) => Aim | null
  /** `target` is a row of another part: that part's heading lit (`row`, where it stands under no heading), or the refusal. Null in its own part. */
  part: (id: string, target: string, within: ParentNode | null, row?: HTMLElement) => Aim | null
  /** Nothing lit. */
  dim: () => void
  /** Let go on a refusal, a place or a part: done here, `said` the refusal to say. Null for any other aim. */
  drop: (id: string, aim: Aim) => { said?: string } | null
} {
  const lit = useRef<HTMLElement | null>(null)
  const light = (next: HTMLElement | null): void => {
    if (lit.current === next) return
    if (lit.current) delete lit.current.dataset.dropHot
    if (next) next.dataset.dropHot = ''
    lit.current = next
  }
  // Sideways the list's own drag says nothing (it goes up and down only): along a row of tabs the pointer itself is followed.
  // Only a move that is sideways alone: up or down the drag itself says, and reading twice a move cost frames in a long list.
  const readAt = useRef(-1)
  const read = useRef(again)
  read.current = again
  const tabs = !!places
  useEffect(() => {
    if (!on || !tabs) return
    const follow = (event: PointerEvent): void => void (event.clientY === readAt.current && read.current())
    window.addEventListener('pointermove', follow)
    return () => window.removeEventListener('pointermove', follow)
  }, [on, tabs])
  return {
    place: (id) => {
      readAt.current = pointerY
      if (!places) return null
      // The nearest place that takes this row: one inside another (Writing's row inside the sidebar, a place for a
      // note) that says nothing for it leaves the one round it to answer (the sidebar, for a ribbon's icon). One that
      // says false keeps it: over an open folder's rows Writing's whole tree, the place round them, lit with "Move to the
      // top of Writing" (the owner, 13 Dec: "it acts like you are dragging at the first level").
      const first = document.elementsFromPoint(pointerX, pointerY).map((one) => one.closest<HTMLElement>('[data-row-drop]')).find((one) => !!one)
      let spot: HTMLElement | null = first ?? null
      let said: string | null | false = null
      while (spot && (said = places.said(spot.dataset.rowDrop ?? '', id)) === null) spot = spot.parentElement?.closest<HTMLElement>('[data-row-drop]') ?? null
      const name = spot?.dataset.rowDrop ?? ''
      if (said === false) return (light(null), null)
      if (!spot || said === null) return null
      const no = places.refuses?.(name, id) ?? null
      if (no !== null) return (light(null), { target: name, how: 'join', into: null, label: no, gap: null, around: [], act: 'place', refused: true })
      light(spot)
      return { target: name, how: 'join', into: name, label: said, gap: null, around: [], act: 'place', stands: places.stands?.(name, id) ?? undefined }
    },
    part: (id, target, within, row) => {
      const to = parts?.of(target)
      if (!parts || to === undefined || to === parts.of(id)) return null
      const take = parts.take(id, to)
      if (!take) return (light(null), null)
      const no = 'refused' in take
      // Taken in, its heading lights. A list that can open room there instead (kept-groups.tsx, whose headings move with
      // its rows) dims it again and opens the room.
      light(no ? null : ((within ?? document).querySelector<HTMLElement>(`[data-row-part="${CSS.escape(to)}"]`) ?? row ?? null))
      return { target: to, how: 'join', into: no ? null : to, label: no ? take.refused : take.words, gap: null, around: [], refused: no || undefined, act: 'part' }
    },
    dim: () => light(null),
    drop: (id, aim) => {
      if (aim.refused) return { said: aim.label ?? '' }
      if (aim.act === 'place') return (places?.drop(id, aim.target), {})
      if (aim.act === 'part') return (parts?.drop(id, aim.part ?? aim.target, aim.part ? { row: aim.target, after: aim.how === 'after' } : undefined), {})
      return null
    }
  }
}

/**
 * What letting go now would do, with the tick and tap of each new place: the
 * light tap between rows, and the firm one with its own tick on crossing what
 * holds it (a group's or a line's edge, either way, or a new group forming).
 */
export function useAim(): { aim: Aim | null; aimed: RefObject<Aim | null>; start: (id: string, home: string | null) => void; point: (next: Aim | null, own?: boolean) => void } {
  const [aim, setAim] = useState<Aim | null>(null)
  const aimed = useRef<Aim | null>(null)
  const ticks = useRef(slotTicker()).current
  const ring = useRef<string | null>(null)
  const homed = useRef<string | null>(null)
  const start = (id: string, home: string | null): void => {
    ticks.start(id)
    ring.current = homed.current = home
  }
  const point = (next: Aim | null, own = false): void => {
    if (same(aimed.current, next)) return
    aimed.current = next
    setAim(next)
    // Refused: the pointer says so too, wherever it is (main.css).
    if (next?.refused) document.documentElement.dataset.dragRefused = ''
    else delete document.documentElement.dataset.dragRefused
    if (!next && !own) return
    const now = next ? (next.make ? `make:${next.target}` : next.into) : homed.current
    const firm = now !== ring.current
    ring.current = now
    ticks(next ? `${next.gap ?? next.target}:${now ?? ''}` : 'own', firm)
  }
  return { aim, aimed, start, point }
}

/** Where the pointer is on the page: a list's own drag reads only up and down. */
let pointerX = 0
let pointerY = 0
/**
 * The page scrolled since the pointer last moved (a list's edge scroll under a still pointer): a place the scroll brings
 * is there at once, its rows moved and its room and line shown, never gliding or waiting again at each new place, as a
 * note's carry is (lib/block-carry.tsx `now`). A pointer that moves brings its places on the usual clock.
 */
let scrolled = false
if (typeof window !== 'undefined') {
  window.addEventListener('pointermove', (event) => void ((pointerX = event.clientX), (pointerY = event.clientY), (scrolled = false)), true)
  window.addEventListener('scroll', () => void (scrolled = true), { capture: true, passive: true })
}
export const pointerNow = (): number => pointerX
export const pointerAt = (): { x: number; y: number } => ({ x: pointerX, y: pointerY })
/**
 * Where a carry lands, read at the hand, never at the box of what is in hand: dnd-kit's own readings (closestCenter,
 * closestCorners) measure the carried card's box, so the same move landed elsewhere by where the card was taken hold
 * of. A picture in a note did so (the owner, 18 Dec: "if i drag the image from the bottom...nothing?"); a board's card
 * and a list's row went the same way. By keys, with no pointer, the card's box as before.
 */
export const byHand = (find: CollisionDetection): CollisionDetection => (args) => {
  const at = args.pointerCoordinates
  return find(at ? { ...args, collisionRect: { left: at.x, right: at.x, top: at.y, bottom: at.y, width: 0, height: 0 } } : args)
}
/**
 * Carried out of the window, the button still down: nothing there is aimed at, and letting go puts it back, as a Mac's
 * lists do. A list read the row level with the pointer however far outside it was, and the row moved there unseen.
 */
// Out of its list too while the split has the carry (split-drop.tsx sets `data-split-drag` as it takes it: carried into
// the pane beside, or to a page's edge): the list it came from aims at nothing, opens no room and draws no line, and
// letting go never reorders it (the owner, 30 Nov: "when i am no longer dragging within parent pane, it should not be
// reacting or scrolling").
export const offWindow = (): boolean => pointerX < 0 || pointerY < 0 || pointerX >= window.innerWidth || pointerY >= window.innerHeight || 'splitDrag' in document.documentElement.dataset
/** Going left alone moves nothing a list's own drag reads, so crossing OUTDENT reads the aim afresh itself. */
export function useCarriedLeft(from: number | null, on: boolean, again: () => void): void {
  const read = useRef(again)
  read.current = again
  useEffect(() => {
    if (!on || from === null) return
    let was = false
    const look = (): void => {
      const left = from - pointerX > OUTDENT
      if (left !== was) (was = left, read.current())
    }
    window.addEventListener('pointermove', look)
    return () => window.removeEventListener('pointermove', look)
  }, [from, on])
}

/** How far into a list's carried card the pointer holds it, from the card's left (Hand). */
export const GRIP_IN = 16
/** The longest a carried card gets, in rem: past it, its title is cut. */
const CARD_REM = 22
const CARD_MAX = 'max-w-[min(22rem,calc(100vw-18rem))]'

/** The carried card's own look, for what is drawn behind it too. */
export const CARD = 'rounded-lg bg-popover px-3 py-2 text-control text-foreground shadow-(--mf-shadow-lift) ring-1 ring-foreground/10'
/**
 * How solid a card or a picture in the hand is drawn (a row carried as itself is whole): see-through enough that the
 * drop line and the words under it still read through it. Drawn solid, a picture carried over a paragraph hid the words
 * and most of the line saying where it would land (the owner, 18 Dec: "make things a little more see through. so i can
 * see the drop signal"). What letting go would do, on its own tag beside it, stays solid.
 */
export const SEE = 0.7

/**
 * The one thing carried, whatever it is and wherever it goes: a small card with room round its words, in the float
 * material, as long as its name and no longer (one fixed width, 416px, laid a short name in a long empty bar: the owner,
 * 16 Dec, "why so long all of a sudden?"). What letting go would do (`words`) hangs under it on a tag of its own, as the
 * Mac's drag badge does, never inside it: said inside, the card grew wider as it was carried and ran over the list
 * beside the one it was going into, so it looked as if it would not fit there (the owner, 17 Dec: "im very much not a
 * fan of contents magically getting longer when being dragged").
 */
/**
 * A key for the words said under a card in hand: a new one each time they come or change. Keyed by the words
 * themselves, words that went and came back while their last showing was still fading out were that same showing,
 * revived half faded: "Move here, 3 side by side" stood faint under the card with the page's words drawn through it,
 * as if under them (the lead's frames, 17 Dec, a column carried below its row and back). Now the old one fades out on
 * its own and the new one comes in whole over it.
 */
export function useSaid(words: string | null | undefined): number {
  const now = words || null
  const [was, setWas] = useState({ words: now, key: 0 })
  // React's own way to follow a value as it changes: set while drawing, drawn again at once with it.
  if (was.words !== now) setWas({ words: now, key: was.key + 1 })
  return was.words === now ? was.key : was.key + 1
}

/**
 * The ground a row stands on: the first solid fill from the row out (a see-through tint over it counts as none), else the
 * window's. The row in the hand is drawn on it, and its paper's cut end fades into it (split-drop.tsx), so the two are
 * the same picture.
 */
export const groundOf = (row: HTMLElement): string => {
  for (let at: HTMLElement | null = row; at; at = at.parentElement) {
    const fill = getComputedStyle(at).backgroundColor
    const see = /rgba\([^)]*,\s*([\d.]+)\)$/.exec(fill)?.[1] ?? /\/\s*([\d.]+%?)\s*\)$/.exec(fill)?.[1]
    const solid = see === undefined ? fill !== 'transparent' : see.endsWith('%') ? parseFloat(see) >= 98 : parseFloat(see) >= 0.98
    if (fill && solid) return fill
  }
  return getComputedStyle(document.documentElement).getPropertyValue('--background').trim() || 'white'
}
/** How far a row cut short in the hand fades into its ground at its far end, its paper's the same. */
export const FADE_PX = 24
/**
 * Marks a copy of a row carries no more: a copy in the hand is never found as the row (by its id, as picked, as a place
 * or a thing to carry), nor read out.
 */
/** The inks a place sets for itself (main.css: the sidebar on the window's dark frame), carried with a copy of its row. */
const INKS = ['--foreground', '--muted-foreground', '--mf-muted-strong', '--mf-muted', '--accent', '--muted', '--border', '--card', '--mf-line', '--tt-color-text-yellow']
/** Those inks as `el` has them, to set on something drawn elsewhere that should read as if it stood there. */
export const inksOf = (el: HTMLElement): Record<string, string> => {
  const css = getComputedStyle(el)
  return Object.fromEntries(INKS.map((name) => [name, css.getPropertyValue(name)]).filter(([, value]) => value))
}
const ROW_MARKS = ['id', 'data-id', 'data-row', 'data-picked', 'data-sortable-id', 'data-drag-open', 'data-side-row', 'data-side-thing', 'data-carried-from', 'data-index', 'aria-current', 'aria-selected', 'tabindex']
/**
 * The row in hand drawn as itself: a copy of the row as it stands in its list (its icon, its title, its age and source),
 * as wide as the row, on the float material with the lifted shadow. A word carried to the Bin was a small pill of its
 * name with a split icon, and a second pill under it, which read as two loose things, not the row picked up (the owner,
 * 19 Dec, "critique"). Copied once as it is lifted: nothing in the list is moved or restyled.
 */
function RowFace({ row, width: fit }: { row: HTMLElement; /** As wide as the place under the hand would draw it (split-drop.tsx), gliding; else the row's own width. */ width?: MotionValue<number> }): React.JSX.Element {
  const holder = useRef<HTMLDivElement>(null)
  const width = useMemo(() => Math.round(row.getBoundingClientRect().width), [row])
  const ground = useMemo(() => groundOf(row), [row])
  // The inks of where it was taken: drawn over the page, a sidebar row on the window's dark frame kept the frame's ground
  // but took the page's dark ink, its words faint on it (the lead's frames, 19 Dec).
  const inks = useMemo(() => inksOf(row), [row])
  // Cut short, its far end fades into its ground over FADE_PX, as a name too long for its row does.
  const fade = useTransform(() => (fit ? Math.max(0, Math.min(1, (width - fit.get()) / FADE_PX)) : 0))
  useLayoutEffect(() => {
    const at = holder.current
    if (!at) return
    const copy = row.cloneNode(true) as HTMLElement
    for (const one of [copy, ...copy.querySelectorAll<HTMLElement>('*')]) for (const name of ROW_MARKS) one.removeAttribute(name)
    // Laid out at the row's own width, never again at another: drawn narrower it is cut from its near end, as its paper
    // is (split-drop.tsx `askPaper`), so the paper balls up from exactly this and opens out into exactly this.
    Object.assign(copy.style, { margin: '0', width: `${width}px`, flex: 'none', transform: 'none', translate: 'none', opacity: '1', visibility: 'visible', pointerEvents: 'none' })
    at.replaceChildren(copy)
    return () => at.replaceChildren()
  }, [row, width])
  return (
    <motion.div aria-hidden data-row-face="" className="relative overflow-hidden rounded-lg shadow-[0_14px_32px_color-mix(in_oklab,var(--mf-shadow-ink)_45%,transparent),0_2px_6px_color-mix(in_oklab,var(--mf-shadow-ink)_35%,transparent)] ring-1 ring-foreground/10" style={{ ...inks, color: inks['--foreground'] ? 'var(--foreground)' : undefined, width: fit ?? `min(${width}px, calc(100vw - 2rem))`, backgroundColor: ground }}>
      <div ref={holder} className="flex" />
      <motion.span aria-hidden className="pointer-events-none absolute inset-y-0 right-0" style={{ width: FADE_PX, opacity: fade, backgroundImage: `linear-gradient(to right, transparent, ${ground})` }} />
    </motion.div>
  )
}

export function CarriedCard({ icon, title, marks, strong = false, words, tint, refused = false, attrs, className, settled = false, row, face, width, tilt, under }: { /** A file of Files: itself in the hand, as its tile shows it, with no name beside it. */ face?: ReactNode; /** The row over the sidebar (or another narrow place): what letting go does is said inside it, right under the row, on its ground and in its ink, never beside the row on the page next to it. */ under?: HTMLElement | null; icon?: ReactNode; title: string; /** The row's own small marks after its title, as the row shows them folded (a task's "0/7"). */ marks?: ReactNode; strong?: boolean; words?: string | null; tint?: string; refused?: boolean; attrs?: Record<string, string>; className?: string; /** Already in the hand (the card landing after a drop, sortable.tsx): drawn as it was, never eased in again. */ settled?: boolean; /** The row picked up, drawn as itself in place of the small card (RowFace). */ row?: HTMLElement | null; /** How wide that row is drawn, as the place under the hand would draw it. */ width?: MotionValue<number>; /** How far the row is lifted and turned: 1 as picked up, 0 lying flat (drawn in toward the Bin, split-drop.tsx). */ tilt?: MotionValue<number> }): React.JSX.Element {
  const said = useSaid(words)
  const turn = useTransform(() => 1.2 * (tilt ? tilt.get() : 1))
  const rise = useTransform(() => 1 + 0.02 * (tilt ? tilt.get() : 1))
  // Said under the row inside the sidebar: the sidebar's own ground and ink, solid, so nothing shows through. Beside the
  // row there, the words stood over the page next to the sidebar, on the Inbox's heading (the owner, 19 Dec: "finish").
  const on = useMemo(() => (row && under ? { inks: inksOf(under), ground: groundOf(under) } : null), [row, under])
  return (
    <motion.div {...attrs} data-carried-card="" data-carried-row={row ? '' : undefined} aria-label={row ? title : undefined} className={cn('relative w-max cursor-grabbing', row ? 'flex items-center gap-3' : CARD_MAX, className)}
      initial={settled ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={still() ? { duration: 0 } : springs.moderate}>
      {/* The card itself see-through (SEE), its tag under it solid. A row carried as itself is whole, lifted off the page
          a little turned and a touch larger, held where it was taken (the owner, 19 Dec: "i hate that the item loses
          opacity"). */}
      {row ? (
        <motion.div data-card-face="" style={{ rotate: turn, scale: rise, transformOrigin: `${GRIP_IN}px 50%` }}><RowFace row={row} width={width} /></motion.div>
      ) : face ? (
        <div data-card-face="" className="relative">{face}</div>
      ) : (
        <div data-card-face="" className={cn('flex items-center gap-2', CARD)} style={{ opacity: SEE }}>
          {icon}
          <span className={cn('private-text min-w-0 flex-1 truncate', strong && 'font-semibold')}>{title}</span>
          {marks}
        </div>
      )}
      {/* What letting go does, in full ink at the controls' size (never small grey words: it is what the drop will do).
          Beside the row carried as itself, level with it, as wide a row as the place it goes to, so the words never
          widen it and the window keeps both (split-drop.tsx `handX` reads them together); under a small card, clear of
          the count several carried hang there (Pile), where a board's narrow lists keep it. A refusal's sentence wraps. */}
      <span className={cn('pointer-events-none grid w-max max-w-[min(18rem,calc(100vw-2rem))] text-control text-foreground', !row && 'absolute top-full left-2 mt-3.5', on && 'absolute top-full left-0 mt-1.5 w-full max-w-none')} style={on?.inks}>
        <AnimatePresence initial={false} mode="popLayout">
          {words && (
            <motion.span key={said} data-drag-label="" data-refused={refused ? '' : undefined}
              className={cn('col-start-1 row-start-1 flex min-w-0 gap-2 bg-popover px-2.5 py-1.5 font-medium shadow-(--mf-shadow-lift) ring-1 ring-foreground/10', refused || on ? 'items-start rounded-lg' : 'items-center whitespace-nowrap rounded-full')}
              style={on ? { backgroundColor: on.ground, color: 'var(--foreground)' } : undefined}
              initial={{ opacity: 0, y: -3 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.08, ease: [0.42, 0, 0.58, 1] as const } }} transition={still() ? { duration: 0 } : springs.fast}>
              <InkDot ink={tint ?? 'var(--muted-foreground)'} size={2} className={(refused || on) ? 'mt-[0.4em]' : undefined} />
              {/* Room for it whole on a narrow sidebar's row: at two lines “Move to the top of Writing” lost its last word, the one that says where (22 Dec). */}
              <span className={cn(on ? 'line-clamp-4 min-w-0' : !refused && 'min-w-0 truncate')}>{words}</span>
            </motion.span>
          )}
        </AnimatePresence>
      </span>
    </motion.div>
  )
}

/**
 * Several carried, beside the card that stands for them (Writing's lists, a note's picked blocks): it rests on a small
 * pile, a card a little lower and narrower under it for each one more (two at most), as a Mac's Mail carries several
 * letters, with how many in a small badge hanging under it. A card a full card apart for each one stood a tall stack
 * over the very rows it was aimed between (16 Nov, 22-3); the rows themselves, faded in their places, say which they
 * are. `n`: the number the card's words count (a new group counts the row it forms on too); `carried`: how many are in hand.
 */
export function CarriedCount({ n, carried = n }: { n: number; carried?: number }): React.JSX.Element {
  const calm = still()
  return (
    <>
      {(carried > 2 ? [2, 1] : [1]).map((depth) => (
        <motion.span key={depth} aria-hidden data-fanned={depth} className={cn('absolute inset-0 -z-10', CARD)} style={{ y: depth * 4, scaleX: 1 - depth * 0.04 }}
          initial={calm ? false : { opacity: 0 }} animate={{ opacity: SEE }} transition={calm ? { duration: 0 } : springs.moderate} />
      ))}
      <span data-carried={n} className="absolute -bottom-3 left-1/2 z-10 flex h-5 -translate-x-1/2 min-w-5 items-center justify-center rounded-full bg-(--tt-brand-color-400) px-1.5 text-[0.6471rem] font-semibold mf-on-accent tabular-nums shadow-sm animate-in zoom-in-90 fade-in-0 duration-150">
        {brief(n)}
      </span>
    </>
  )
}

/**
 * A thing carried as itself, where the thing taken hold of is a picture (a note's picture taken by its own body,
 * lib/block-carry.tsx): what is in hand is what was taken. The very picture the note shows (its cut-out when it is
 * shown cut out, black and white when it is), at the size it stands at there, held at the point it was taken
 * by, risen as a sticker rises (stickers.css): a little larger, the deep soft shadow under its own shape, and as
 * see-through as any card in hand (SEE), so the line saying where it lands and the words under it read. What letting
 * go would do rides beside the pointer in the card's own material, as the card's words do. The system's drag drew a
 * see-through copy half the size, and the uncut file for a cut-out (the owner, 16 Dec).
 */
export type Self = {
  src: string
  width: number
  height: number
  /** Where in it the pointer holds it, from its top left corner. */
  dx: number
  dy: number
  /** Its own look in the note, read off it: its corners, its filter (black and white, a cut-out's edge), its lean. */
  look: CSSProperties
}
/** How much larger it is in hand than at rest: a sticker's rise, less for a thing many times a sticker's size. */
export const SELF_LIFT = 1.03
export function CarriedSelf({ self, x, y, at, words, refused = false }: { self: Self; x: number; y: number; /** Where it stands, its top left, where that is not simply held at the pointer (kept under the note's title). */ at?: { left: number; top: number }; words?: string | null; refused?: boolean }): React.JSX.Element {
  const calm = still()
  const { left, top } = at ?? { left: x - self.dx, top: y - self.dy }
  return createPortal(
    <>
      <div aria-hidden data-carried-picture="" className="pointer-events-none fixed top-0 left-0 z-[80]" style={{ width: self.width, height: self.height, translate: `${left}px ${top}px` }}>
        <motion.div className="size-full" style={{ filter: 'drop-shadow(0 2px 2px rgb(0 0 0 / 0.16)) drop-shadow(0 14px 18px rgb(0 0 0 / 0.24))' }}
          initial={calm ? false : { scale: 1, opacity: 1 }} animate={{ scale: calm ? 1 : SELF_LIFT, opacity: SEE }} transition={calm ? { duration: 0 } : springs.fast}>
          <img src={self.src} alt="" draggable={false} className="block size-full max-w-none" style={self.look} />
        </motion.div>
      </div>
      {words && (
        <CardAt x={x} y={y}>
          <motion.span key={words} data-drag-label="" data-refused={refused ? '' : undefined} className={cn(CARD, 'flex max-w-[min(26rem,calc(100vw-18rem))] items-center gap-2 px-2.5 py-1.5 font-medium', !refused && 'whitespace-nowrap')}
            initial={calm ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={calm ? { duration: 0 } : springs.fast}>
            <span className="size-1.5 shrink-0 rounded-full bg-muted-foreground" />
            <span className="min-w-0">{words}</span>
          </motion.span>
        </CardAt>
      )}
    </>,
    document.body
  )
}

/**
 * Where the card rides in a list's lifted place: on the point it was taken hold of, the pointer a little way into it.
 * `from`, the pointer's x at the lift: sideways it moves with the hand (the list itself reads only up and down). Null: a
 * list that already moves it sideways. It stays where it was taken hold of for the whole carry, moved in the very move
 * the pointer makes: it used to ride clear of the drop line, rest on a group forming and lean into the move, each of
 * which put it away from the hand (the owner, 13 Dec: "the actual grab cursor was way above where the drag item popped
 * in"). The place it would land says itself by its lit room and line, never by the card leaving the hand.
 */
export function Hand({ grab, from, at, children }: { grab: number; from: number | null; /** How far down the lifted place the card rides, where that place is taller than the row in hand (a task lifted with its steps open): its middle otherwise. */ at?: number; children: ReactNode }): React.JSX.Element {
  const x = useMotionValue(0)
  useLayoutEffect(() => {
    if (from === null) return
    const follow = (event: PointerEvent): void => x.set(event.clientX - from)
    window.addEventListener('pointermove', follow, true)
    return () => window.removeEventListener('pointermove', follow, true)
  }, [from, x])
  return (
    <div className="relative h-full w-full">
      {/* Never past the window's right edge: in a narrow window a row taken hold of far along it carried its card partly out of
          sight. Where the row starts is the pointer at the lift less how far along the row that was: nothing is read off the page. */}
      <div className="absolute w-max" style={{ top: at ?? '50%', left: Math.max(0, grab - GRIP_IN), translate: from === null ? '0 -50%' : `min(0px, 100vw - ${Math.round(from - grab + Math.max(0, grab - GRIP_IN) + 8)}px - 100%) -50%` }}>
        <motion.div data-hand="" className="relative w-max" style={{ x }}>{children}</motion.div>
      </div>
    </div>
  )
}

/**
 * A thing between a list's rows that is not one of them (a section's heading): while a new group forms it slides as
 * the row under it does, on the rows' own clock, so the rows that make way under the group forming above it never leave
 * it behind, under the new group's panel. Over the row in hand it stays, the rows after it closing over that row's place
 * under it; and a plain move opens its room under a heading, never over it.
 */
export function Slid({ row, children }: { /** The row it heads. */ row: string; children: ReactNode }): React.JSX.Element {
  const { snap, ys, hand, aim } = useContext(Carrying)
  const glide = useGlide(aim?.make && row !== hand ? Math.round(ys.get(row) ?? 0) : 0, 1, snap)
  return <motion.div ref={glide.ref} style={glide.style}>{children}</motion.div>
}

/** A thing's name, as it reads on its row: its title, never the age or counts beside it. */
export const titleOf = (node: HTMLElement): string => {
  const first = (text: string): string | undefined => text.split('\n').map((line) => line.trim()).map((line) => cut(line, 80)).find(Boolean)
  if (node.dataset.dragTitle) return node.dataset.dragTitle
  // The first of its marked parts that holds words: a row with a picture marks the picture too (blurred with a
  // private note's words), and read first, with no words in it, a named note was carried as "Untitled".
  for (const part of node.querySelectorAll<HTMLElement>('.private-text, [data-title]')) {
    const name = first(part.innerText)
    if (name) return name
  }
  // An icon alone (a ribbon's place, a tab at the top) is named by its label; no name anywhere: what every list calls a note without one.
  return first(node.innerText) ?? node.querySelector<HTMLElement>('[aria-label]')?.getAttribute('aria-label') ?? 'New note'
}

/** Put back with Esc while still held: the click its release makes opens nothing either. */
export const swallowRelease = (): void => window.addEventListener('pointerup', swallowClick, { capture: true, once: true })

/** The click a release makes lands on nothing. */
export const swallowClick = (): void => {
  const swallow = (late: MouseEvent): void => (late.stopPropagation(), late.preventDefault())
  window.addEventListener('click', swallow, { capture: true, once: true })
  setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 80)
}
