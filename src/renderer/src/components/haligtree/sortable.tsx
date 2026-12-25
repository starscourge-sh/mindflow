import { Fragment, createContext, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { dragWords } from '@/lib/drag-words'
import { createPortal, flushSync } from 'react-dom'
import { DndContext, DragOverlay, type AutoScrollOptions, defaultDropAnimationSideEffects, useDndMonitor, closestCenter, useSensor, useSensors, type CollisionDetection, type DragEndEvent, type DragStartEvent, type DropAnimation, type Modifier } from '@dnd-kit/core'
import { RowSensor } from '@/lib/own-press'
import { SortableContext, arrayMove, horizontalListSortingStrategy, rectSortingStrategy, useSortable, verticalListSortingStrategy, type SortingStrategy } from '@dnd-kit/sortable'
import { AnimatePresence, motion, motionValue, useMotionValue } from 'motion/react'
import { EASING, spring, still } from '@/lib/motion'
import { useAsRead } from '@/lib/as-read'
import { CARD, CarriedCard, GRIP_IN, SEE, byHand, useSaid, CarryRow, HELD, Hand, LAND_MS, OUT, OwnRoom, RoomAt, Shaped, clearWay, makeWay, pointerAt, restBox, rowAt, swallowRelease, titleOf, useAim, useRest, useTargets, headRow, offWindow, type Aim, type Parts, type Places, type Spot } from './carry'
import { chime } from '@/lib/sound'
import { slotTicker } from '@/lib/proximity'
import { refuse, refuse as sayNo } from './ui'
import { FOLD_EASING, FOLD_MS, placeOf } from '@/lib/row-folds'
import '@/lib/carry-cursor'

/**
 * Dragging rows into your own order, drawn the one way every list draws a
 * carry (carry.tsx): the row lifts as a card that says what letting go would
 * do, the others glide aside to open room where it will land with a line
 * through its middle, and the list scrolls by itself near its top and bottom.
 */

/** How long the hand rests before the rows make room where it is (the grace while it travels). */
const REST_MS = 110
/** A hand slower than this (px a second, about two rows) is reading the places, not travelling past them: rooms open at once. */
const SLOW_PX_S = 140

/**
 * How far the pointer is now from where it was pressed. dnd-kit counts no move in the one that starts the carry (its
 * sensor starts the carry on that move and reports nothing more), so the lifted card was drawn where the press was, a
 * few px off the hand, until the next move came; on a list slow to draw, still off as it was first seen (Writing's
 * list, 14 Dec: 8px). Read from the pointer itself, the card is under the hand from its first frame.
 */
const fromPress = (activatorEvent: Event | null, transform: Parameters<Modifier>[0]['transform']): { x: number; y: number } => {
  if (!(activatorEvent instanceof PointerEvent)) return transform
  const now = pointerAt()
  return { x: now.x - activatorEvent.clientX, y: now.y - activatorEvent.clientY }
}
/** Up and down only: a list has no sideways. */
export const upDown: Modifier = ({ transform, activatorEvent }) => ({ ...transform, x: 0, y: fromPress(activatorEvent, transform).y })
/** Side to side only, for a row of tabs. */
const sideways: Modifier = ({ transform, activatorEvent }) => ({ ...transform, x: fromPress(activatorEvent, transform).x, y: 0 })

/** Settles with a small overshoot, a spring's shape in one curve. */
export const SETTLE: DropAnimation = { duration: 280, easing: 'cubic-bezier(0.42, 0, 0.58, 1)' }

/**
 * The lifted thing, drawn at the page's top level. Inside an ancestor that is
 * moved or eased in (a view sliding up), `fixed` counts from that ancestor
 * rather than the window, and the lifted thing floated off from the pointer.
 */
const putBack = (event: KeyboardEvent): void => {
  if (event.key !== 'Escape') return
  event.preventDefault()
  event.stopPropagation()
  swallowRelease()
  window.dispatchEvent(new Event('resize'))
}

/**
 * A list scrolls on its own only while the pointer is over it, side to side as well as up and down: carried into the
 * pane beside it, near the top, the list it came from scrolled up under nothing (the owner, 30 Nov: "ive moved to the
 * right side, why is the left scrolling up?"). The drag library checks only how near the top or bottom it is.
 */
export const OWN_SCROLL: AutoScrollOptions = {
  canScroll: (element) => {
    if (offWindow()) return false
    const { x } = pointerAt()
    const box = element.getBoundingClientRect()
    return x >= box.left && x <= box.right
  },
}

/** Let go on a place outside the list (split-drop.tsx): the carry ends there, so the list's picture never settles back home. */
let taken = false
export const takenElsewhere = (): void => void (taken = true)

export function Overlay(props: ComponentProps<typeof DragOverlay>): React.JSX.Element {
  // The closed hand for as long as something is carried, wherever the pointer is.
  // Esc while carrying puts it back and does nothing else: the page under it
  // never sees the key (it went back a page, or shut the view). dnd-kit lets go
  // on a resize of the window, so that is how it is told.
  const hand = (on: boolean) => (): void => {
    if (on) taken = false
    if (on) (document.documentElement.dataset.dragging = ''), window.addEventListener('keydown', putBack, true)
    else delete document.documentElement.dataset.dragging, window.removeEventListener('keydown', putBack, true)
  }
  useDndMonitor({ onDragStart: hand(true), onDragEnd: hand(false), onDragCancel: hand(false) })
  useEffect(() => hand(false), []) // eslint-disable-line react-hooks/exhaustive-deps
  // Marked, so a check can count the lifted pictures on screen: one, never two.
  // Its settle back home is the sign of a drop refused (as on macOS): a drop some place took ends where it was let go.
  return createPortal(<DragOverlay {...props} dropAnimation={taken ? null : props.dropAnimation} className={`mf-drag-picture ${props.className ?? ''}`} />, document.body)
}

/**
 * For a lifted picture smaller than what was picked up: the point you grabbed
 * stays where it was on it, pulled in only as far as it takes to keep the
 * pointer on the picture.
 */
export const underPointer: Modifier = ({ transform, activatorEvent, activeNodeRect, overlayNodeRect }) => {
  if (!activeNodeRect || !overlayNodeRect || !(activatorEvent instanceof PointerEvent)) return transform
  const x = activatorEvent.clientX - activeNodeRect.left
  const y = activatorEvent.clientY - activeNodeRect.top
  return {
    ...transform,
    x: transform.x + Math.max(0, x - (overlayNodeRect.width - 12)),
    y: transform.y + Math.max(0, y - overlayNodeRect.height / 2)
  }
}

/** A place a row can be dropped on (`data-row-drop`, or a part's heading, `data-row-part`), lit as a calendar's day is while a row is over it. */
export const DROP_LIT = 'mf-drop-place data-[drop-hot]:text-foreground'

/** Whether rows here can be dragged at all: a list not in your own order never drags. */
const On = createContext(false)
/** Which way the rows go: down a list, or along a row of tabs. */
const Axis = createContext<'y' | 'x'>('y')
/**
 * From the lift until just after the drop: a row that glides to its new place
 * (moved from a menu) stays put then, since the drag has already carried it.
 */
const Sorting = createContext(false)
/** The row carried while its list sorts (null while none is, or where the list does not say which). */
const SortingWhich = createContext<string | null>(null)
/** The list's order, as one string: a row glides only when this changes, never when a row above it grows or folds. */
const Order = createContext<string | undefined>(undefined)

/** A row rested on another's middle: what may happen there. `refused` says why it cannot. */
export type NestCheck = (carried: string, target: string) => true | { refused: string } | false

/** What a lifted row's card says, read as it is picked up: the row itself may scroll away under the pointer. */
const carriedOf = (id: string, event: Event): Lift | null => {
  const row = `[data-sortable-id="${CSS.escape(id)}"]`
  // The row the press was on: two lists on the page can hold the same thing (two panes).
  const node = (event.target instanceof Element ? event.target.closest<HTMLElement>(row) : null) ?? document.querySelector<HTMLElement>(row)
  if (!node) return null
  const box = node.getBoundingClientRect()
  const [x, y] = event instanceof PointerEvent ? [event.clientX, event.clientY] : [box.left, box.top]
  // A task's card is its words alone (a subtask's too): its first picture is the tick's check, which would read as done.
  // A folder's card shows its drawing, a copy that carries its own ink (kept-groups.tsx `FolderMark`), set free of the
  // row's own placing: never its fold's chevron, nor a black square from a drawing whose colours lived on the row.
  // The look Settings › Folders shows (the others are there, hidden), so the card carries what the row showed.
  const look = [...node.querySelectorAll<Element>('[data-folder-look]')].find((one) => getComputedStyle(one).display !== 'none')
  // The Mac's folder is a picture coloured by what lies under it inside its mark (kept-groups.tsx `FolderMark`), so the
  // whole mark goes, at its own small size: the picture alone was drawn at its full 256px, grey, over the rows below
  // (the owner, 16 Dec: "what the fuck").
  const whole = look?.tagName === 'SPAN' ? look.closest<HTMLElement>('[data-folder-mark]') : null
  const mark = (whole ?? look)?.cloneNode(true) as SVGSVGElement | undefined
  if (!whole) mark?.removeAttribute('class')
  // A project's own icon (an emoji or a picture, not a drawing) is its card's mark too (side-folder-section.tsx `ProjectMark`).
  // So is a goal's dot in its table: the first drawing on that row is the + of its “Log”.
  const own = node.querySelector<HTMLElement>('[data-project-own], [data-goal-dot]')?.firstElementChild ?? undefined
  const icon = node.querySelector('[data-task-row], [data-subtask-row]') ? undefined : mark ?? own ?? [...node.querySelectorAll('svg')].find((one) => !one.closest('[data-grip], [data-folder-fold]'))
  // Its list's own part of the page: the nearest thing round it that holds another row. Rows of a list inside this row
  // (a task's own steps, sortable on their own) are not others: counted, a task with its steps open took its own box
  // for its list, found no row to land beside, and said nothing (26 Nov).
  let within = node.parentElement
  const others = (box: HTMLElement): boolean => [...box.querySelectorAll('[data-sortable-id]')].some((one) => one !== node && !node.contains(one))
  while (within && within !== document.body && !others(within)) within = within.parentElement
  // In the hand a row is its one line (carry.tsx marks it, main.css folds what hangs under it): how tall that is, read
  // here at the press, while nothing else on the page has changed, so the lift itself is drawn once and reads nothing.
  let folded = box.height
  // What folds with a glide (main.css `.mf-held-glide`) is read already folded: its glide held still while it is read.
  if (node.querySelector('.mf-held-folds')) {
    node.setAttribute('data-held-measure', '')
    node.setAttribute('data-held', '')
    folded = node.getBoundingClientRect().height
    node.removeAttribute('data-held')
    node.getBoundingClientRect()
    node.removeAttribute('data-held-measure')
  }
  // A sidebar row is carried as itself (carry.tsx RowFace), as wide as its rows and in line with them: its own line, never
  // what hangs open under a folder.
  const self = node.closest('aside') ? (node.querySelector<HTMLElement>('[data-side-row]') ?? node) : undefined
  return { id, title: titleOf(node), icon: icon?.outerHTML, marks: marksOf(node), grab: x - box.left, from: x, top: y - box.top, tall: box.height, folded, within, row: self }
}
/**
 * The row's own small marks (`data-carry-mark`, a task's "0/7" count), for its card: in the hand it is drawn as its
 * row folded, so a fold's chevron points shut, and nothing of it answers a press.
 */
const marksOf = (node: HTMLElement): string | undefined => {
  const marks = [...node.querySelectorAll<HTMLElement>('[data-carry-mark]')].filter((one) => one.closest('[data-sortable-id]') === node)
  if (!marks.length) return undefined
  return marks.map((mark) => {
    const copy = mark.cloneNode(true) as HTMLElement
    for (const one of [copy, ...copy.querySelectorAll<Element>('*')]) {
      for (const name of one.getAttributeNames()) if (/^(data-|aria-|role$|tabindex$)/.test(name)) one.removeAttribute(name)
      one.classList.remove('rotate-90', 'cursor-pointer', 'hover:bg-accent', 'hover:text-foreground')
    }
    return copy.outerHTML
  }).join('')
}
type Lift = { id: string; title: string; icon?: string; /** Its row's own small marks, drawn after its title on the card (marksOf). */ marks?: string; grab: number; from: number; /** How far down the row it was taken, how tall the row was then, and how tall it is folded in the hand. */ top: number; tall: number; folded: number; within: HTMLElement | null
  /**
   * The row itself, drawn as itself in the hand: a sidebar row. Carried as a small see-through card of its title there, a
   * page reordered among the loose pages was a 110px chip, or a dark card running 30px past the sidebar over the page
   * with its words faint (the lead's frames, 19 Dec); the Inbox's rows carried to the sidebar are drawn so already
   * (split-drop.tsx). Its list reads it only up and down, so it stays in line with the rows it goes between.
   */
  row?: HTMLElement }

function Lifted({ shot, axis = 'y', words, refused, at, shape = 'row', own = false, wide }: { shot: Lift; axis?: 'x' | 'y'; /** What letting go here does. */ words?: string | null; refused?: boolean; at?: number
  /** As wide as the rows of the place it is over (an icon turned into a sidebar row): never wider than that place. */ wide?: number
  /** What it is drawn as in the hand: its row's card, or an icon (over the ribbon or the top, places.shape). */ shape?: 'icon' | 'row'
  /** It is an icon where it was taken (the ribbon, the top): the picture in the hand is that icon itself, lifted where it stood. */ own?: boolean }): React.JSX.Element {
  const icon = shot.icon ? <span aria-hidden className="shrink-0 [&_svg]:block [&_svg]:size-4" dangerouslySetInnerHTML={{ __html: shot.icon }} /> : undefined
  // An icon taken from its own column or row of icons stays one in the hand until it is over a place that draws rows:
  // there it turns into that place's row, and back again once it leaves (a Dock's icon over a folder of the Finder).
  if (own) {
    return (
      <div className="relative size-full">
        <AnimatePresence initial={false}>
          {shape === 'icon' ? (
            <motion.div key="icon" className="absolute inset-0" exit={{ opacity: 0, transition: { duration: 0.1 } }}>
              <IconInHand icon={icon} words={words} refused={refused} />
            </motion.div>
          ) : (
            <motion.div key="row" className="absolute top-1/2 left-0 -translate-y-1/2" style={{ width: wide }} exit={{ opacity: 0, transition: { duration: 0.1 } }}>
              <CarriedCard attrs={{ 'data-lifted': '' }} className={wide ? 'w-full max-w-none' : undefined} title={shot.title} words={words} refused={refused} icon={icon} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    )
  }
  if (shot.row && shape === 'row') return <SideRowInHand shot={shot} row={shot.row} axis={axis} at={at} words={words} refused={refused} icon={icon} />
  return (
    <Hand grab={shot.grab} from={axis === 'x' ? null : shot.from} at={at}>
      {shape === 'icon'
        ? <div className="relative size-8"><IconInHand icon={icon} words={words} refused={refused} /></div>
        : <CarriedCard attrs={{ 'data-lifted': '' }} title={shot.title} marks={<Marks shot={shot} />} words={words} refused={refused} icon={icon} />}
    </Hand>
  )
}

/**
 * A sidebar row in the hand: itself, lying flat, held where it was taken (its near end where the row's was, while the hand
 * keeps to the column), and ending inside the sidebar, cut short as the hand goes right, never over the page beside it.
 */
function SideRowInHand({ shot, row, axis, at, words, refused, icon }: { shot: Lift; row: HTMLElement; axis: 'x' | 'y'; at?: number; words?: string | null; refused?: boolean; icon?: ReactNode }): React.JSX.Element {
  const fit = useMotionValue(Math.round(row.getBoundingClientRect().width))
  useLayoutEffect(() => {
    const box = row.getBoundingClientRect()
    const side = row.closest('aside')?.getBoundingClientRect()
    if (!side) return
    // Where its near end stands as the hand moves: the row's own, moved as far as the hand has.
    const size = (x: number): void => fit.set(Math.round(Math.max(GRIP_IN * 4, Math.min(box.width, side.right - 8 - (box.left + x - shot.from)))))
    size(shot.from)
    const follow = (event: PointerEvent): void => size(axis === 'x' ? shot.from : event.clientX)
    window.addEventListener('pointermove', follow, true)
    return () => window.removeEventListener('pointermove', follow, true)
  }, [row, shot.from, axis, fit])
  return (
    <Hand grab={0} from={axis === 'x' ? null : shot.from} at={at}>
      <CarriedCard attrs={{ 'data-lifted': '' }} row={row} under={row.closest('aside')} width={fit} tilt={FLAT} title={shot.title} words={words} refused={refused} icon={icon} />
    </Hand>
  )
}

/** How much bigger an icon is in the hand than in its place. */
const ICON_LIFT = 1.15
/**
 * An icon in the hand: itself on a tile of the float material, a little bigger, its shadow soft under it, and what
 * letting go would do (another home's name) on a small label beside it. Reordered among its own, it says nothing.
 */
function IconInHand({ icon, words, refused }: { icon?: ReactNode; words?: string | null; refused?: boolean }): React.JSX.Element {
  const calm = still()
  // A new showing each time the words come (carry.tsx useSaid): never a fading one revived half seen.
  const said = useSaid(words)
  return (
    <div data-lifted="" data-lifted-icon="" className="relative size-full">
      <motion.div data-icon-tile="" className="flex size-full cursor-grabbing items-center justify-center rounded-lg bg-popover text-foreground shadow-(--mf-shadow-lift) ring-1 ring-foreground/10"
        initial={calm ? false : { scale: 1, opacity: 1 }} animate={{ scale: ICON_LIFT, opacity: SEE }} transition={calm ? { duration: 0 } : spring.moderate}>
        {icon}
      </motion.div>
      <AnimatePresence initial={false}>
        {words && (
          <motion.span key={said} data-drag-label="" data-refused={refused ? '' : undefined}
            className={`absolute top-1/2 left-full ml-3 flex -translate-y-1/2 items-center gap-2 whitespace-nowrap ${CARD} px-2.5 py-1.5 font-medium`}
            initial={calm ? false : { opacity: 0, x: -4 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, transition: { duration: 0.08 } }} transition={calm ? { duration: 0 } : spring.fast}>
            <span className="size-1.5 shrink-0 rounded-full bg-muted-foreground" />{words}
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  )
}

/**
 * An icon let go settles into its place: the glide to it, and its lift easing back to its own size on the way, so it
 * lands the size it stands (dnd-kit's own settle moves the picture alone, and the tile shrank in one frame at the end).
 */
const ICON_SETTLE: DropAnimation = {
  ...SETTLE,
  sideEffects: (args) => {
    const undo = defaultDropAnimationSideEffects({ styles: { active: { opacity: '0' } } })(args)
    const tile = args.dragOverlay.node.querySelector<HTMLElement>('[data-icon-tile]')
    const shrink = tile?.animate([{ scale: String(ICON_LIFT) }, { scale: '1' }], { duration: SETTLE.duration, easing: SETTLE.easing, fill: 'forwards' })
    // Put back (Esc, or let go nowhere) from over another home, its name goes as it glides home: it is going nowhere new.
    const quiet = [...args.dragOverlay.node.querySelectorAll<HTMLElement>('[data-drag-label]')].map((one) => one.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 100, fill: 'forwards' }))
    return () => (undo?.(), shrink?.cancel(), quiet.forEach((one) => one.cancel()))
  }
}

/** The row's marks on its card, in the card's quiet small type. */
const Marks = ({ shot }: { shot: Pick<Lift, 'marks'> }): React.JSX.Element | null =>
  shot.marks ? <span aria-hidden data-card-marks="" className="flex shrink-0 items-center gap-1 text-xs tabular-nums text-muted-foreground [&_svg]:size-3" dangerouslySetInnerHTML={{ __html: shot.marks }} /> : null

/** The card let go with a move, and where it was on the page then: it glides from there into the row's new place. */
/**
 * A drop some place took, to land. `shot`: the thing as carried (its id is the id of the row it becomes); `box`: the card
 * where it was let go; `into`: the row or place it went into (a folder, a task, Favorites), aimed at until its own row is
 * drawn; `only`: its own row is looked for there alone, never anywhere else (its old row, still where it was taken from,
 * is not where it went).
 */
export type Land = { shot: Pick<Lift, 'id' | 'title' | 'icon' | 'marks' | 'folded' | 'within' | 'row'>; words: string | null; box: DOMRect; into?: string | HTMLElement | null; only?: HTMLElement
  /** How wide the row carried as itself was drawn in the hand (split-drop.tsx, the width of the place it went into). */
  wide?: number }
/** The cards a hand can hold: a list's lifted picture, and the sidebar's and the edges' card (split-drop.tsx). */
const HAND_CARDS = '.mf-drag-picture [data-lifted], [data-split-card]'
/**
 * The card in the hand as the person sees it, read just before letting go: where the landing starts. Whichever drag has
 * the carry, the other's card stands hidden elsewhere; read from that one, a landing began 130px off the hand.
 */
export const cardBox = (): DOMRect | undefined => {
  for (const one of document.querySelectorAll<HTMLElement>(HAND_CARDS)) {
    const box = one.getBoundingClientRect()
    let shown = box.width > 0 ? 1 : 0
    for (let at: HTMLElement | null = one; at && shown > 0.05; at = at.parentElement) shown *= Number(getComputedStyle(at).opacity)
    if (shown > 0.05) return box
  }
  return undefined
}
/** Where a drop on a place lands (a folder in the sidebar, a part): the place it went into, its row looked for there alone. */
const intoPlace = (aim: Aim): Pick<Land, 'into' | 'only'> => {
  const place = aim.act === 'place' ? document.querySelector<HTMLElement>(`[data-row-drop="${CSS.escape(aim.target)}"]`) : null
  return place ? { into: place, only: place } : {}
}

/** A row carried as itself lies flat: unturned, its own size, exactly over the rows it goes between. */
const FLAT = motionValue(0)

/** How long a landing waits for its row to be drawn (the save coming back) before it fades into the place it went. */
const LAND_WAIT = 700

/** The one landing on show: a new drop's takes the place of the last one's. */
let showLand: ((land: Land | null) => void) | null = null
/**
 * Lands a drop some place took (Landing), or with null puts away the one on show. Drawn by the window's one LandingHost,
 * never by the list it was let go in: a list a drop moves things out of may be drawn again from scratch (a folder put
 * into another, its tree laid out anew), and its landing went with it after one frame.
 */
export const setLand = (land: Land | null): void => {
  if (land) takenElsewhere()
  showLand?.(land)
}
/** Where every landing is drawn: once in every window (main.tsx). */
export function LandingHost(): React.JSX.Element | null {
  const [land, set] = useState<Land | null>(null)
  useEffect(() => {
    showLand = set
    return () => void (showLand === set && (showLand = null))
  }, [])
  return land && <Landing key={land.shot.id + land.box.top} land={land} done={() => set(null)} />
}

/**
 * Every drop some place took ends here, whichever drag carried it (a list's, the sidebar's and the edges' in
 * split-drop.tsx): the card, drawn where it was let go, settles until its words lie on the row it became, then that row
 * fades in under it as it fades away. Its row is looked for on every frame, since a row in another place (Favorites, a
 * folder) is drawn only once the save comes back: until then it settles onto the place it went into, as into a folder
 * on the Mac. Before, a drop ended four ways: a move glided, a row put into another vanished from the hand, and a drop on
 * the sidebar glided back home first and popped in later (the owner, item 32, and 17 Dec: "thinsg dont just settle
 * where you leave them ... i want cause fixes not patches").
 */
export function Landing({ land, done }: { land: Land; done: () => void }): React.JSX.Element {
  const card = useRef<HTMLDivElement>(null)
  const wide = useMotionValue(land.wide ?? 0)
  useLayoutEffect(() => {
    const el = card.current
    if (!el) return done()
    const seen = (one: HTMLElement | null | undefined): one is HTMLElement => { const box = one?.getBoundingClientRect(); return !!box && box.height > 0 && box.bottom > 0 && box.top < window.innerHeight }
    const sel = `[data-sortable-id="${CSS.escape(land.shot.id)}"], [data-drag-open="${CSS.escape(land.shot.id)}"], [data-drag-open$=":${CSS.escape(land.shot.id)}"], [data-side-folder="${CSS.escape(land.shot.id)}"]`
    const own = (): HTMLElement | null => {
      if (!land.shot.id) return null
      const one = land.only ? land.only.querySelector<HTMLElement>(sel) : (land.shot.within?.isConnected ? land.shot.within.querySelector<HTMLElement>(sel) : null) ?? document.querySelector<HTMLElement>(sel)
      return seen(one) ? one : null
    }
    const into = (): HTMLElement | null => {
      const one = typeof land.into === 'string' ? document.querySelector<HTMLElement>(`[data-sortable-id="${CSS.escape(land.into)}"]`) : land.into
      return seen(one) ? one : null
    }
    // A folder folded shut never draws its row: the card settles onto the folder and goes the moment it is there, as
    // into a folder on the Mac. It waited there for a row that never came, a copy of it lying over the folder's name for
    // most of a second (the lead's frames, 19 Dec).
    // Its own fold is the first in it: those after it are folders inside it.
    const shut = land.only?.querySelector(':is([data-folder-fold], [data-folder-page-fold], [data-side-folder])[aria-expanded]')?.getAttribute('aria-expanded') === 'false'
    // Words on words: the card's title onto the row's own (its slide left out), or its middle onto the row's first line.
    // Read again on every frame: the row's words settle into their new place after the drop is drawn (into Today's
    // three, the card stopped 12px short of them), so it lands on where they end.
    // The card's own words, read on the landing's first frame, before it has moved: read as the landing was put on the
    // page, in the very draw that took the row away and opened the next note, it made the window lay all that out there
    // and then, and again in the frame (13 to 16 ms of each let-go, 19 Dec plain profile).
    let mine: DOMRect | null = null
    const to = (row: HTMLElement): [number, number] => {
      mine ??= el.querySelector('.private-text')?.getBoundingClientRect() ?? el.getBoundingClientRect()
      const lift = new DOMMatrixReadOnly(getComputedStyle(row).transform).m42
      const theirs = row.querySelector('.private-text, [data-title]')?.getBoundingClientRect()
      if (theirs) return [theirs.left - mine.left, theirs.top + theirs.height / 2 - lift - (mine.top + mine.height / 2)]
      const box = row.getBoundingClientRect()
      return [box.left + 12 - land.box.left, box.top - lift + Math.min(land.shot.folded, box.height) / 2 - (land.box.top + land.box.height / 2)]
    }
    // From its first frame it is the one card: the hand's own, on its way out, is gone at once, never fading beside it.
    const gone = [...document.querySelectorAll<HTMLElement>(HAND_CARDS)].filter((one) => !el.contains(one))
    for (const one of gone) one.style.visibility = 'hidden'
    const anims: Animation[] = []
    let hidden: HTMLElement | null = null
    let over = false
    let frame = 0
    const fade = (row: HTMLElement | null): void => {
      if (row) (row.style.opacity = ''), anims.push(row.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, easing: OUT }))
      const out = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, easing: OUT, fill: 'forwards' })
      anims.push(out)
      out.onfinish = () => !over && done()
    }
    // With Motion off or Reduce motion, no glide: the row is there and the card goes.
    if (still()) return (fade(own()), () => void ((over = true), anims.forEach((one) => one.cancel()), gone.forEach((one) => (one.style.visibility = ''))))
    const start = performance.now()
    let last = start
    const at = [0, 0]
    let seenAt: { one: HTMLElement; x: number; y: number } | null = null
    const step = (now: number): void => {
      if (over) return
      const row = own()
      // Its row, drawn at last: hidden under the card, which lands on it.
      if (row && row !== hidden) ((hidden && (hidden.style.opacity = '')), (row.style.opacity = '0'), (hidden = row))
      const aim = row ?? into()
      // Eased toward its aim, its speed kept when the aim moves on (from the place to its row): never a jump. Aimed at
      // only once it stands where it stood a frame ago: a row just drawn into a tree laid out anew stood for a frame at
      // the list's top, and the card lurched 170px up toward it and back (a folder let go on “app ideas”).
      const read = aim && to(aim)
      const steady = !!read && !!seenAt && seenAt.one === aim && Math.hypot(read[0] - seenAt.x, read[1] - seenAt.y) < 2
      seenAt = read && aim ? { one: aim, x: read[0], y: read[1] } : null
      if (read && steady) {
        const [x, y] = read
        const k = 1 - Math.exp(-(now - last) / (LAND_MS / 4))
        at[0] += (x - at[0]) * k
        at[1] += (y - at[1]) * k
        el.style.transform = `translate(${at[0]}px, ${at[1]}px)`
        if ((row || shut) && Math.hypot(x - at[0], y - at[1]) < 0.5) return fade(row)
      }
      last = now
      if (now - start > LAND_MS + LAND_WAIT) return fade(row)
      frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => {
      over = true
      cancelAnimationFrame(frame)
      anims.forEach((one) => one.cancel())
      if (hidden) hidden.style.opacity = ''
      // The hand's own cards it hid are shown again as it ends: a card still on its way out and taken up again by the
      // next carry stayed hidden for all of it.
      for (const one of gone) one.style.visibility = ''
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return createPortal(
    <div ref={card} aria-hidden data-landing="" className="pointer-events-none fixed z-[80]" style={{ left: land.box.left, top: land.box.top, width: land.box.width }}>
      <CarriedCard settled row={land.shot.row?.isConnected ? land.shot.row : undefined} width={land.wide ? wide : undefined} tilt={FLAT} title={land.shot.title} marks={<Marks shot={land.shot} />} words={land.words} icon={land.shot.icon ? <span aria-hidden className="shrink-0 [&_svg]:block [&_svg]:size-4" dangerouslySetInnerHTML={{ __html: land.shot.icon }} /> : undefined} />
    </div>,
    document.body
  )
}

type ListProps<T> = {
  items: T[]
  /**
   * A row carried onto another's middle is made its
   * step: that row lights and the card says so; the edges still reorder.
   * `nests` says whether a row may take it (false: not offered; refused: said why).
   */
  onNest?: (id: string, target: string) => void
  nests?: NestCheck
  /** What the card says over a row it would go inside, given that row's name: a step (the usual), or a folder's "Move into". */
  nestSays?: (title: string) => string
  /**
   * How far right of where it was picked up the pointer must go for a row's middle to take it in (a task list: one
   * indent, as a tree is indented). Unset: a row's middle takes it in wherever the pointer is (a folder takes a note).
   */
  nestRight?: number
  /** Down a list (the usual), or along a row (tabs). */
  axis?: 'y' | 'x'
  /**
   * Its things are icons (the ribbon down the sidebar's edge, the top's tabs along it): each is carried as itself, a
   * little bigger, and the others glide apart to open its gap, as a Mac's Dock does; no card, no line. Over a place that
   * draws its things another way (places.shape) it turns into that place's shape.
   */
  icons?: boolean
  keyOf: (item: T) => string
  /** A row dropped onto another lands before it (going up) or after it (going down). */
  onMove?: (id: string, target: string, after: boolean, /** The row it goes under, where `moveSays` decided one (null: the top level). */ into?: string | null) => void
  /** The rows that go wherever this one goes (a task's subtasks): they wait, faded, in their places while it is carried, and land with it. */
  along?: (id: string) => string[]
  /** What the card adds for the rows carried along ("with 2 subtasks", "and 3 more"). */
  alongSays?: (id: string, n: number) => string
  /**
   * Whether the rows carried along with this one fold into it instead of waiting faded in their places (a task's
   * subtasks: one thing in the hand, its own row folded, the room one row tall). They open under it again where it lands.
   */
  folds?: (id: string) => boolean
  /**
   * What the card says for a move beside a row, where that is more than "Move here" (a tree's row carried to another
   * level: "Move into …", "Move out of …", its line `indent` in at that level), or why it cannot go there, refused
   * before letting go (side-projects.tsx).
   */
  moveSays?: (id: string, target: string, after: boolean, /** How far right of where it was picked up the pointer is: a tree reads its level by it. */ x: number, /** How far down the target row the pointer is, 0 to 1. */ down?: number) => { says: string; indent?: number; into?: string | null; /** The line goes before this row instead (a tree has no place for it here). */ before?: string; /** It lands just after the target whichever way the hand came (made its subtask from below). */ after?: true } | { refused: string }
  /**
   * Places on the page a row can be dropped on, as well as among its rows (a
   * tab, a card): any element marked `data-row-drop` with what it is. Lit
   * while the row is over one, and the card says what letting go there does.
   */
  places?: Places
  /**
   * Rows standing in parts under a heading each (Overdue, Today), where a rule
   * of the part's own says what is in it. Carried over another part's rows,
   * nothing opens: that part's heading (`data-row-part`) lights and the card
   * says what letting go does (`words`), or why it cannot go there (`refused`).
   */
  parts?: Parts
  /**
   * Rows that stand in fixed places of their own (Tasks' today's three, each a slot marked `data-row-drop`): they never
   * slide while a row is carried, are never a row to land beside (a carried row is dropped on them instead), and one
   * carried out of them leaves its place standing empty, the room opening only where it lands.
   */
  anchored?: string[]
  /**
   * The group each row stands in, where a list is grouped by something the row is (its kind, its day): a row moves only
   * among its own group's rows. Over another group's rows or heading nothing opens and letting go puts it back, and at
   * its group's end the line stays close under its last row, never on the next group's heading (the owner, 20 Dec: a
   * Note carried in the Inbox grouped by kind drew the line through “Quotes 4”).
   */
  groupOf?: (id: string) => string | undefined
  /** What the card says for a plain move among the rows: "Move here", or that it also changes the list's sort ("Move here · Your order"). */
  here?: string
  children: (items: T[]) => ReactNode
}

/**
 * A list whose rows can be dragged into a new order. It holds the new order
 * itself from the moment you let go until the saved one comes back, so the
 * row never jumps back to where it was while the save is on its way.
 */
export function SortableList<T>(props: ListProps<T>): React.JSX.Element {
  return props.axis === 'x' || props.icons ? <TabRow {...props} /> : <Rows {...props} />
}

/** The new order, held from the drop until the saved one arrives, and the lift's own state. */
/** A held order let go of when anything is undone (ui.tsx `undone`): what the book says is drawn again. */
export function useLetGoOnUndo(letGo: () => void): void {
  const latest = useRef(letGo)
  latest.current = letGo
  useEffect(() => {
    const on = (): void => latest.current()
    window.addEventListener('haligtree:undone', on)
    return () => window.removeEventListener('haligtree:undone', on)
  }, [])
}

function useHeld<T>(items: T[], keyOf: (item: T) => string): { shown: T[]; keys: string[]; setHeld: (ids: string[]) => void; sorting: boolean; which: string | null; lifting: (id: string) => void; landed: () => void } {
  const [held, setHeld] = useState<string[] | null>(null)
  // Sorting, and the row carried: null when sorting is over.
  const [which, setWhich] = useState<string | null>(null)
  const sorting = which !== null
  const settle = useRef<ReturnType<typeof setTimeout>>(undefined)
  const incoming = items.map(keyOf).join('\n')
  // The saved order (or anything else) has arrived: it is the truth again.
  useAsRead(incoming, held, () => setHeld(null))
  useLetGoOnUndo(() => setHeld(null))
  // The same list from one draw to the next unless the rows or their held order change: what is drawn from it is kept (Rows).
  const shown = useMemo(() => {
    if (!held) return items
    const byId = new Map(items.map((item) => [keyOf(item), item]))
    return held.map((id) => byId.get(id)).filter((one): one is T => !!one)
  }, [held, items]) // eslint-disable-line react-hooks/exhaustive-deps
  const keys = useMemo(() => shown.map(keyOf), [shown]) // eslint-disable-line react-hooks/exhaustive-deps
  return {
    shown, keys, setHeld, sorting, which,
    lifting: (id) => (clearTimeout(settle.current), setWhich(id)),
    // A row gliding to a new place from a menu stays put until the drop has settled (Sorting).
    landed: () => (clearTimeout(settle.current), void (settle.current = setTimeout(() => setWhich(null), 320)))
  }
}

function Rows<T>({ items, keyOf, onMove, moveSays, along, alongSays, folds, onNest, nests, nestSays, nestRight, places, parts, anchored, groupOf, here = 'Move here', children }: ListProps<T>): React.JSX.Element {
  const sensors = useSensors(useSensor(RowSensor, { activationConstraint: { distance: 5 } }))
  // Nothing to move or nest (several picked, a sort of its own): the same list, with no hand to lift a row. Drawn bare
  // instead, the list was a different tree and was made again from nothing, and its scroll went with it: a ⌘-click that
  // picked one task threw the page to its top or foot (the owner, 30 Nov: "why does cmd+click select the item BUT then
  // scroll me to the very bottom?").
  const none = useSensors()
  const { shown, keys: every, setHeld, sorting, which, lifting, landed } = useHeld(items, keyOf)
  // The rows carried along that fold into the one in hand (a task's subtasks), and how tall they stood: their places
  // shut while it is carried, the list keeping that height at its foot (KeptHeight), and it is aimed at as if they
  // were not there.
  const [tucked, setTucked] = useState<{ ids: string[]; tall: number }>({ ids: [], tall: 0 })
  const keys = useMemo(() => (tucked.ids.length ? every.filter((one) => !tucked.ids.includes(one)) : every), [every, tucked])
  const [shot, setShot] = useState<Lift | null>(null)
  const carrying = useRef<Lift | null>(null)
  // Where the pointer stood when the row was picked up, across: a task is taken in by another only once carried right.
  const liftX = useRef(0)
  // The room the carried row takes: its own height, folded to its one line.
  const [span, setSpan] = useState(0)
  // Let go with a drop: until the next lift, rows go straight to their places. `quiet`: the card has nowhere to fly back to.
  const [snap, setSnap] = useState(false)
  const [quiet, setQuiet] = useState(false)
  // Let go with a move: the card gliding into the row's new place.
  // What letting go would do, with the tick and tap of each new place.
  const { aim, aimed, start, point: pointNow } = useAim()
  // A grace while the hand travels: the rows stay still, and room opens only where it slows (still for REST_MS) or is
  // let go. Opening a room at every row passed shuffled the whole list under a moving hand (the owner, 1 Dec: "everything
  // starts jumping around ... perhaps we need some kind of grace period ... so that what moves out the way is more
  // intentional"). An aim with no room (a place, a nest, a refusal, off the list) is shown at once.
  const calm = useRef(true)
  const point = (next: Parameters<typeof pointNow>[0], own = false): void => {
    const was = aimed.current
    if (!calm.current && next && next.gap !== null && (next.gap !== (was?.gap ?? null) || next.part !== was?.part)) return
    pointNow(next, own)
  }
  const read = useRef((): void => undefined)
  const { undwell } = useRest(() => read.current())
  // The rows carried along with the one in hand (a task's subtasks), read at the lift.
  const [alongIds, setAlongIds] = useState<string[]>([])
  // A place on the page, or another part's heading, lit while the carried row would go there (carry.tsx, one for every list).
  const targets = useTargets(places, parts, !!shot, () => read.current())
  // A place aimed at is told so, and told again when it is left or the row let go: it may draw the carried one in itself.
  const placeAimed = aim?.act === 'place' ? aim.target : null
  const tell = useRef(places?.aimed)
  tell.current = places?.aimed
  // Before the frame is painted, so the slot's ghost and the gap's stand-in come and go together.
  useLayoutEffect(() => tell.current?.(placeAimed, placeAimed ? carrying.current?.id ?? null : null), [placeAimed])
  // The rows' names, once a draw: asked on every move of the pointer.
  const known = useMemo(() => new Set(keys), [keys])
  // The rows as the page draws them, drawn again only when the page or their order changes. Each new place while carrying
  // draws this list again; drawing every row's own contents with it (a task's menu, marks and steps) cost frames in a long
  // list. Each row's slide still reaches it, through carry.tsx's own context.
  const drawn = useMemo(() => children(shown), [children, shown])
  // The parts' headings as the list lay when the row was taken, and that row's own top: carried into another part, the
  // headings between slide with the rows, so room opens where it lands as it does among rows, and no row slides over a
  // heading (the user, 23 and 24 Nov: one look for every drag).
  // Kept by name, each heading found afresh at every slide: a list that draws its rows again while one is carried (Tasks'
  // VirtualList) hands a new heading element, and one slid by a kept element stayed put while the rows slid over it
  // (the user, 26 Nov: Today's third row on the "Today 7" heading).
  // Every heading is found afresh at every slide, and read where it stands at rest (its own slide left out), as the
  // carried row's own place is: kept from the lift, a heading the list drew later (scrolled into view, a long list's
  // rows drawn as they come) never moved, and the rows slid over it ("No date 10" under “devise solution …”, 30 Nov);
  // and places read at the lift were wrong by however far the list had scrolled since.
  const within = useRef<HTMLElement | null>(null)
  const slid = useRef(new Set<HTMLElement>())
  const slideHeads = (to: number | null, height: number): void => {
    const lift = carrying.current
    const all = within.current ? [...within.current.querySelectorAll<HTMLElement>('[data-row-part]')] : []
    const me = lift ? within.current?.querySelector<HTMLElement>(`[data-sortable-id="${CSS.escape(lift.id)}"]`) : null
    const from = me ? restBox(me).top : 0
    // Carried out of a fixed place, its place stays: every heading under the room moves down by it, none closes up.
    const stays = !!lift && !!anchored?.includes(lift.id)
    for (const el of all) {
      const top = restBox(el).top
      const between = to !== null && !!me && (stays ? top > to : to > from ? top > from && top < to : top > to && top < from)
      const shift = between ? `translateY(${stays || to! < from ? height : -height}px)` : ''
      if (!shift && !slid.current.has(el)) continue
      el.style.transition = 'transform 200ms cubic-bezier(0.42, 0, 0.58, 1)'
      el.style.transform = shift
      if (shift) slid.current.add(el)
    }
  }
  const restHeads = (): void => {
    for (const el of slid.current) (el.style.transform = '', el.style.transition = '')
    slid.current.clear()
  }
  read.current = (): void => {
    const lift = carrying.current
    if (!lift) return
    const id = lift.id
    const { y } = pointerAt()
    // Out of the window, nothing is aimed at, and letting go puts it back.
    if (offWindow()) return (undwell(), targets.dim(), point(null))
    // One of the fixed places' rows (a task in today's three) aimed at right of its tree line, as every tree reads a
    // subtask (half an indent right of where it was picked up, as Tasks' moveSays reads it): that task's subtask. Its
    // left part stays the place, a swap. The place alone took it, so nothing in the three could be given a subtask by
    // a drag (the owner, 3 Dec: "it would still be a weird issue that i cant just drag").
    const fixed = anchored?.length && onNest && nestRight !== undefined ? rowAt(known, y, lift.within) : null
    if (fixed && fixed.id !== id && y >= fixed.top && y <= fixed.top + fixed.height && anchored?.includes(fixed.id) && !alongIds.includes(fixed.id)) {
      // Once going in it holds on until the hand is back nearer the line, so a drift at the edge never flips the card.
      const held = aimed.current?.act === 'step' && aimed.current.target === fixed.id
      const may = pointerAt().x - liftX.current >= nestRight! / (held ? 4 : 2) ? (nests ? nests(id, fixed.id) : true) : false
      if (may) {
        undwell(), targets.dim(), slideHeads(null, 0)
        return point(may === true
          ? { target: fixed.id, how: 'join', into: fixed.id, label: nestSays ? nestSays(titleOf(fixed.node)) : `Make it a subtask of “${titleOf(fixed.node)}”`, gap: null, around: [], act: 'step' }
          : { target: fixed.id, how: 'join', into: null, label: may.refused, gap: null, around: [], refused: true })
      }
    }
    // A place on the page: it lights, and the card says what letting go there does.
    const spot = targets.place(id)
    if (spot) return (undwell(), point(spot))
    // The row whose place the pointer is over, as the list lies before anything slid aside (level with a part's heading, that part's first row).
    const head = headRow(parts, () => keys, y, lift.within)
    // Level with a heading over many parts (no part of its own): nothing is aimed at, as off the list.
    if (head === false) return (undwell(), targets.dim(), point(null))
    const over = head ?? rowAt(known, y, lift.within)
    // A fixed place's row is dropped on (a place, above), never landed beside: over its own, nothing is aimed at.
    if (over && anchored?.includes(over.id)) return (undwell(), targets.dim(), slideHeads(null, 0), point(null, true))
    // A row carried along with it (a subtask of the task in hand) is no place to land: it goes where the hand goes.
    // Over its own place: carried right or left there, a tree reads a new level in place (one indent right, a subtask of
    // the task above; back left, a task of its own), as an outline indents a line where it stands (the owner, 1 Dec,
    // Todoist beside it). Anything else there is no move.
    if (over && over.id === id && moveSays && onMove && keys.indexOf(id) > 0) {
      const above = keys[keys.indexOf(id) - 1]
      // How far under its own row the hand is, counted as under the row before it (a tree's end reads it: past half a
      // row below the last subtask, a task of its own).
      const says = moveSays(id, above, true, pointerAt().x - liftX.current, 1 + Math.max(0, y - over.top - over.height) / over.height)
      if (says && !('refused' in says) && !says.before && says.says !== 'Move here') {
        undwell(), targets.dim(), slideHeads(null, 0)
        return point({ target: above, how: 'after', into: says.into ?? null, label: says.says, indent: says.indent, gap: keys.indexOf(id) - 1, around: [] })
      }
    }
    if (!over || over.id === id || alongIds.includes(over.id)) return (undwell(), targets.dim(), slideHeads(null, 0), point(null, true))
    // Another group's row: no place for it, as off the list.
    if (groupOf && groupOf(over.id) !== groupOf(id)) return (undwell(), targets.dim(), slideHeads(null, 0), point(null, true))
    const target = over.id
    const at = (y - over.top) / over.height
    // Aimed at a row's middle: its step (or a folder's inside), or the reason it cannot be, said by the card at once and
    // nothing opening. A rest anywhere on the row used to turn a move into a nest the hand never asked for (the owner,
    // 30 Nov: held over “marinate …” it became "Make it a subtask"). Once going in, it stays going in until the pointer
    // nears the row's very edges, so a hand that drifts a little never flips it back (kept-groups.tsx `sided`'s dead band).
    // Only a nest it may make holds on: a refusal held on too, and near a subtask's edge, where a move among the
    // subtasks was meant, the card said "A subtask holds no subtasks of its own" and nothing moved (zz-drag-tasks 1).
    // An open folder's edges are as deep as its own row's, however many rows stand open in it: cut from its whole height,
    // the first and last pages of a folder of seven were its edges, and a folder let go on them only moved beside it (25 Dec).
    const edge = Math.min(1, (over.node.querySelector<HTMLElement>('[data-side-folder]')?.offsetHeight ?? over.height) / over.height)
    const inside = (deep: number): boolean => at > deep * edge && at < 1 - deep * edge
    const going = aimed.current?.act === 'step' && aimed.current.target === target && inside(0.12)
    // In a task list a row's middle passed on the way up or down is no aim: a move went in as a subtask (one-drag, 1 Dec).
    // Carried one indent right, as a tree reads it, it is: the card says so before anything is let go.
    // A task list makes a subtask one way, by carrying it one indent right (its line steps in, moveSays): a row's middle
    // said the same words with a lit box and no line, flipping between the two as the hand moved (1 Dec). Only a row of
    // another part (a Maybe task onto a task), or of a list that does not reorder, still takes it on its middle.
    // A list that does not reorder (sorted by date, not your own order) has no line to step in: there the middle still takes it.
    const right = nestRight === undefined || ((!onMove || (!!parts && parts.of(target) !== parts.of(id))) && pointerAt().x - liftX.current >= nestRight)
    const may = onNest && right && (going || inside(0.3)) ? (nests ? nests(id, target) : true) : false
    undwell()
    if (may) {
      targets.dim()
      slideHeads(null, 0)
      return point(may === true
        ? { target, how: 'join', into: target, label: nestSays ? nestSays(titleOf(over.node)) : `Make it a subtask of “${titleOf(over.node)}”`, gap: null, around: [], act: 'step' }
        : { target, how: 'join', into: null, label: may.refused, gap: null, around: [], refused: true })
    }
    if (!onMove) return (targets.dim(), point(null, true))
    // Among the rows, the one under the pointer makes way: up if the carried row came from above it, down if from below.
    const [from, to] = [keys.indexOf(id), keys.indexOf(target)]
    const gap = from < to ? to : to - 1
    // Another part of the list, whose own rule says what is in it: taken in, room opens where it lands, as among rows,
    // with the headings between sliding along with the rows; the card says what letting go does there ("Move to Today").
    // Refused, nothing opens and the card says why.
    const part = targets.part(id, target, lift.within)
    if (part && part.refused) return (slideHeads(null, 0), point(part))
    if (part) {
      // Into another part, the half of the row under the pointer says which side it lands: its top half, before it, even
      // coming from above (25 Nov: a Today task let go on the top edge of Tomorrow's first row landed after it).
      const after = at >= 0.5
      targets.dim()
      slideHeads(over.top + (after ? over.height : 0), lift.folded || lift.tall)
      return point({ ...part, part: part.target, target, how: after ? 'after' : 'before', into: null, gap: after ? to : to - 1, around: [] })
    }
    slideHeads(null, 0)
    targets.dim()
    // A row that would take the carried one in (a folder) never flees the hand: the half of it the hand comes in by lands
    // the carried one beside it on that side, so it stays put and its middle, which takes it in, is still under the
    // pointer. The row under the pointer made way at once, so a folder moved off as it was reached and there was no
    // way to put a folder into it (the owner, 16 Dec: "if i try to activate a folder into folder drop, it moves away
    // immediately").
    if (!moveSays && onNest && (nests ? nests(id, target) === true : true) && (from < to ? at < 0.5 : at >= 0.5)) {
      const lands = from < to ? to - 1 : to
      const beside = from < to ? lands : lands + 1
      if (beside === from) return point(null, true)
      const then = keys[lands + 1]
      return point({ target: keys[beside], how: from < to ? 'after' : 'before', into: null, label: 'Move here', gap: lands, around: [], snug: then === undefined || (!!parts && parts.of(then) !== parts.of(id)) || (!!groupOf && groupOf(then) !== groupOf(id)) })
    }
    // Beside a row of another level of a tree: its words say where it goes, or why it cannot, and then nothing opens.
    // How far right of where it was picked up the hand has gone (a tree reads its level from it, as an outline does): the
    // pointer's place on the row was only where the row happened to be grabbed.
    const says = moveSays?.(id, target, from < to, pointerAt().x - liftX.current, at)
    if (says && 'refused' in says) return point({ target, how: 'join', into: null, label: says.refused, gap: null, around: [], refused: true })
    // Its words may move the line to where a tree lets it go (between a task and its first subtask, not indented: before the task).
    if (says && says.before) {
      const at = keys.indexOf(says.before)
      // Moved there, the row in hand stands where it already is (it was the row just over that task, or only its own
      // subtasks lie between): no move, as over its own place. Aimed at its own place as a gap, the room slid down past
      // itself, onto the task under it: its place stood open above a task with subtasks and the band and line lay over
      // that task, the card saying "Move here" (the owner, 1 Dec, item 298).
      if (at > from && keys.slice(from + 1, at).every((one) => alongIds.includes(one))) return point(null, true)
      return point({ target: says.before, how: 'before', into: null, label: says.says, indent: 0, gap: at - 1, around: [] })
    }
    // Last of its part (a heading comes next), the room sits close under the row before it.
    const label = says?.says ?? here
    const more = alongIds.length ? alongSays?.(id, alongIds.length) ?? '' : ''
    // Made the subtask of the row it is on, from below: it lands just under that row, the line there too.
    const under = !!says && 'after' in says && !!says.after && from > to
    const lands = under ? to : gap
    const then = keys[lands + 1]
    point({ target, how: under || from < to ? 'after' : 'before', into: says?.into ?? null, label: label + more, indent: says?.indent, gap: lands, around: [], snug: then === undefined || (!!parts && parts.of(then) !== parts.of(id)) || (!!groupOf && groupOf(then) !== groupOf(id)) })
  }
  const end = (): void => {
    restHeads()
    if (carrying.current) places?.lifted?.(null)
    carrying.current = null
    setShot(null)
    setAlongIds([])
    setTucked({ ids: [], tall: 0 })
    undwell()
    targets.dim()
    point(null)
    landed()
  }
  const onDragStart = ({ active, activatorEvent }: DragStartEvent): void => {
    const started = performance.now()
    // Timed with the split's pick-up (split-drop.tsx): which of the two, or the render after them, holds a slow lift.
    queueMicrotask(() => performance.measure('carry: list lift', { start: started }))
    const lift = carriedOf(String(active.id), activatorEvent)
    chime('lift')
    lifting(String(active.id))
    setSnap(false)
    setQuiet(false)
    setLand(null)
    start(String(active.id), null)
    carrying.current = lift
    places?.lifted?.(String(active.id))
    liftX.current = pointerAt().x
    within.current = lift?.within ?? null
    setShot(lift)
    const others = lift ? (along?.(lift.id) ?? []).filter((one) => every.includes(one)) : []
    setAlongIds(others)
    // Read now, before they shut: how tall they stood, room the list keeps at its foot while they are folded.
    const tuck = lift && folds?.(lift.id) ? others : []
    const tall = tuck.reduce((sum, one) => {
      const row = (lift?.within ?? document).querySelector<HTMLElement>(`[data-sortable-id="${CSS.escape(one)}"]`)
      return sum + (row ? placeOf(row).getBoundingClientRect().height : 0)
    }, 0)
    setTucked({ ids: tuck, tall })
    setSpan(lift?.folded ?? 0)
  }
  // A tree reads its level from how far right the pointer is (moveSays' `x`): going sideways alone moves nothing dnd-kit
  // reports (its rows go up and down only), so the aim is read again on every move of the pointer while carrying.
  useEffect(() => {
    if (!shot) return
    let at = pointerAt()
    let since = performance.now()
    let timer = 0
    calm.current = false
    // What folds into it as it lifts (a task's subtasks, its question) glides shut first: no room opens before that, so
    // the rows are never read where they stood mid-fold.
    const shutBy = performance.now() + (tucked.ids.length || shot.tall > shot.folded ? FOLD_MS + 20 : 0)
    const rest = (): number => window.setTimeout(() => ((calm.current = true), read.current()), Math.max(REST_MS, shutBy - performance.now()))
    const look = (): void => {
      const now = pointerAt()
      const far = Math.hypot(now.x - at.x, now.y - at.y)
      if (far > 4) {
        // Carried slowly, a row at a time, the hand never stood still for REST_MS, so no room opened and no line was drawn
        // until it stopped: past the end of a task's subtasks "Move here" never showed on the way down (6 Dec). Slow is
        // calm; only a hand travelling fast keeps the rows still.
        const slow = (far / Math.max(1, performance.now() - since)) * 1000 < SLOW_PX_S && performance.now() >= shutBy
        at = now
        since = performance.now()
        window.clearTimeout(timer)
        calm.current = slow
        if (!slow) timer = rest()
      }
      if (moveSays) read.current()
    }
    timer = rest()
    window.addEventListener('pointermove', look)
    return () => {
      window.removeEventListener('pointermove', look)
      window.clearTimeout(timer)
      calm.current = true
    }
  }, [shot, !!moveSays]) // eslint-disable-line react-hooks/exhaustive-deps
  // Drawn in the frame it is let go in (flushSync, at the DndContext): dnd-kit hands the drop over from the pointer's own
  // listener, outside React's events, so React drew it as work spread over frames, and Tasks, slow to draw on a busy
  // Mac, showed the old order for a frame or more after the drop (57 ms at load 12; one-drag part 5 on the stack).
  const onDragEnd = ({ active }: DragEndEvent): void => {
    // Let go mid-travel: where the hand is now, not where the room last opened.
    calm.current = true
    read.current()
    const now = aimed.current
    const id = String(active.id)
    const lift = carrying.current
    const box = itself ? undefined : cardBox()
    end()
    // Let go, the card never flies off on dnd-kit's own: a move lands it here (Landing), anything else lets it go at once.
    setQuiet(true)
    if (!now) return chime('stay')
    // Rows go straight to where the drop leaves them in the very frame the new order is drawn: a drop into another part
    // (Today into Today's three) kept its slide and eased it away on the new layout, so for a frame every row stood a
    // room's height off, on a heading or under it (item 32's frames).
    if (!now.refused) setSnap(true)
    if (lift && box && !still() && !now.refused && ((now.gap !== null && (now.act === 'part' || !now.act)) || now.act === 'place')) setLand({ shot: lift, words: now.label, box, ...intoPlace(now) })
    const done = targets.drop(id, now)
    // Gone to a place that takes it out of this list: held out from now, so it never stands in its old place first.
    if (now.act === 'place' && !now.refused && places?.leaves) setHeld(every.filter((one) => one !== id))
    if (done) return void (done.said !== undefined && refuse(done.said))
    if (now.act === 'step') return (lift && box && !still() && setLand({ shot: lift, words: now.label, box, into: now.target }), setHeld(every.filter((one) => one !== id)), onNest?.(id, now.target))
    // Which side of its target it lands on is the aim's own (a line moved above a task, or a row indented in its own
    // place, lands on the side it says, whichever way the hand came). What goes with it (a task's subtasks) is held
    // landing right under it: held where they were, they stood under whatever row came next until the save came back.
    const after = now.how === 'after'
    const block = [id, ...(along?.(id) ?? []).filter((one) => every.includes(one) && one !== id)]
    const rest = every.filter((one) => !block.includes(one))
    const put = rest.indexOf(now.target) + (after ? 1 : 0)
    setHeld([...rest.slice(0, put), ...block, ...rest.slice(put)])
    onMove?.(id, now.target, after, now.into)
  }
  // A row taller in the list than in the hand (a task with its steps open): the card rides where it was taken.
  const folded = shot ? shot.tall - span : 0
  // A list that only reorders carries the row itself, under the pointer where it was taken (taken on its folded steps,
  // by its middle): the others part for it, and nothing fills a place, as a book slides along its shelf (ShelfList).
  // A list that also takes a row in (a step, a place, another part) carries the card, which says what letting go does.
  const itself = !onNest && !places && !parts
  const grab = itself && shot ? (shot.top < span ? shot.top : span / 2) : null
  return (
    // Its screen-reader lines go to the page's foot, never among the rows (a tree of rows counts its children).
    // Where each row slides is worked out once, for them all (Shaped): dnd-kit moves none itself, and reads no row as under the card.
    <DndContext accessibility={dragWords} sensors={onMove || onNest ? sensors : none} collisionDetection={nothing} modifiers={[upDown]} autoScroll={OWN_SCROLL} onDragStart={onDragStart} onDragMove={() => read.current()} onDragEnd={(event) => flushSync(() => onDragEnd(event))} onDragCancel={() => (end(), chime('stay'))}>
      <SortableContext items={every} strategy={stayPut}>
        <Axis.Provider value="y"><Sorting.Provider value={sorting}><SortingWhich.Provider value={which}><On.Provider value><Order.Provider value={every.join('\n')}>
          <Shaped aim={aim} keys={keys} hand={shot?.id ?? null} stays={!!shot && !!anchored?.includes(shot.id)} many={shot ? [shot.id, ...alongIds.filter((one) => !tucked.ids.includes(one))] : []} tuck={tucked.ids} span={span} inset={0} row={span} snap={snap} blocks={[]} footRoom={false} within={shot?.within} grab={grab}>
            {drawn}
            {/* Folded in the hand, the list keeps the height it had: one scrolled to its end does not jump. */}
            {/* So do its subtasks folded into it: the list stays as tall as it was, on the folds' own glide. */}
            <KeptHeight height={shot ? Math.max(0, folded) + tucked.tall : 0} />
          </Shaped>
        </Order.Provider></On.Provider></SortingWhich.Provider></Sorting.Provider></Axis.Provider>
      </SortableContext>
      {/* Carried as itself, nothing is drawn in the hand: the overlay is kept for the closed hand and Esc alone. */}
      <Overlay dropAnimation={still() || quiet || itself ? null : SETTLE}>
        {shot && !itself && <Lifted shot={shot} words={aim?.label ?? null} refused={!!aim?.refused} at={folded > 0.5 ? shot.top : undefined} />}
      </Overlay>
    </DndContext>
  )
}

/**
 * Room kept at a list's foot while what is carried has folded into it (its question, its subtasks), so the list stays
 * as tall as it was. Shorter than its window, the page scrolled under the hand at the lift: a task with seven subtasks,
 * lifted near the end of a short Today, sent the list 304px down in one step and the hand was over "Overdue" (3 Dec).
 * It grows and shrinks on the folds' own length and curve (lib/row-folds.ts FOLD_EASING), so the list's height never changes.
 */
function KeptHeight({ height }: { height: number }): React.JSX.Element | null {
  const el = useRef<HTMLDivElement>(null)
  const was = useRef(0)
  // Drawn only while it holds room or is giving it back: an empty box at every list's foot was one more child in it.
  const [on, setOn] = useState(height > 0.5)
  if (height > 0.5 && !on) setOn(true)
  useLayoutEffect(() => {
    const from = was.current
    was.current = height
    if (!el.current || still() || Math.abs(from - height) < 0.5) return void (height <= 0.5 && setOn(false))
    const glide = el.current.animate([{ height: `${from}px` }, { height: `${height}px` }], { duration: FOLD_MS, easing: FOLD_EASING })
    if (height <= 0.5) glide.onfinish = () => setOn(false)
    return () => glide.cancel()
  }, [height, on])
  return on ? <div ref={el} aria-hidden data-kept-height="" style={{ height }} /> : null
}

/** A row of tabs, carried side to side: they slide along to make room, the carried one's place kept quiet where it will land. */
/** The nearest tab to the one carried; none out of the window, so a tab let go there goes back (quick capture's small window). */
const inWindow: CollisionDetection = (args) => (offWindow() ? [] : byHand(closestCenter)(args))

/** How far either side of a row of icons the hand may stray and still be among them; past it, it eases out over EASE_OUT. */
const BAND = 14
const EASE_OUT = 48
/** How far out of its row of icons the pointer is, across the row (0 inside its band). */
const outOf = (band: DOMRect | null, axis: 'x' | 'y'): number => {
  if (!band) return 0
  const { x, y } = pointerAt()
  return axis === 'y' ? Math.max(0, band.left - BAND - x, x - band.right - BAND) : Math.max(0, band.top - BAND - y, y - band.bottom - BAND)
}

/** The icons are tabs too: Tab draws no quiet room for an icon, whose gap is the place itself. */
const Icons = createContext(false)

function TabRow<T>({ items, keyOf, onMove, places, icons = false, axis: along, children }: ListProps<T>): React.JSX.Element {
  const axis = icons ? along ?? 'y' : 'x'
  const sensors = useSensors(useSensor(RowSensor, { activationConstraint: { distance: 5 } }))
  const { shown, keys, setHeld, sorting, which, lifting, landed } = useHeld(items, keyOf)
  const [shot, setShot] = useState<Lift | null>(null)
  // Over another tab's place: letting go moves it there, and the card says so.
  const [onto, setOnto] = useState(false)
  // A soft tick as the lifted tab comes over each new place in the row.
  const ticks = useRef(slotTicker()).current
  // With places off the row (another home for a tab), the tab is carried anywhere, not only along: over a place, that
  // place lights and the card says what letting go does; the tabs stand still meanwhile.
  const read = useRef((): void => undefined)
  const targets = useTargets(places, undefined, !!shot, () => read.current())
  const [spot, setSpot] = useState<Aim | null>(null)
  // The width of the place lit just now, read once as it is reached: an icon turned into its row is drawn that wide.
  const [wide, setWide] = useState<number | undefined>(undefined)
  const away = useRef<Aim | null>(null)
  read.current = (): void => {
    if (!shot) return
    const next = offWindow() ? null : targets.place(shot.id)
    if (!next) targets.dim()
    if ((next?.target ?? null) !== (away.current?.target ?? null)) {
      setSpot(next)
      places?.aimed?.(next?.target ?? null, next ? shot.id : null)
      const lit = icons && next ? document.querySelector<HTMLElement>('[data-drop-hot]') : null
      setWide(lit ? lit.clientWidth - 16 : undefined)
    }
    away.current = next
  }
  // Icons: the row's own box, read at the lift. Among them the one carried keeps to their line, following the pointer
  // along it alone; carried out across it, it eases off the line over a short way and then follows the hand anywhere,
  // never a jump. Out of the band nothing among them is aimed at: let go there, it glides back to its place.
  const band = useRef<DOMRect | null>(null)
  const keepToLine: Modifier = ({ transform }) => {
    const free = Math.min(1, outOf(band.current, axis) / EASE_OUT)
    return axis === 'y' ? { ...transform, x: transform.x * free } : { ...transform, y: transform.y * free }
  }
  const amongIcons: CollisionDetection = (args) => {
    if (offWindow() || outOf(band.current, axis) > 0) return []
    // The icon whose middle is nearest the pointer along the line, read from where each stood at the lift.
    const at = pointerAt()[axis]
    let best: { id: string | number; far: number } | null = null
    for (const one of args.droppableContainers) {
      const box = args.droppableRects.get(one.id)
      if (!box) continue
      const far = Math.abs((axis === 'y' ? box.top + box.height / 2 : box.left + box.width / 2) - at)
      if (!best || far < best.far) best = { id: one.id, far }
    }
    return best ? [{ id: best.id, data: { value: best.far } }] : []
  }
  const collide: CollisionDetection = (args) => (away.current ? [] : icons ? amongIcons(args) : inWindow(args))
  if (!onMove) return <>{children(items)}</>
  const finish = (): void => (setShot(null), setOnto(false), setSpot(null), targets.dim(), (away.current = null), places?.lifted?.(null), places?.aimed?.(null, null), landed())
  const onDragEnd = ({ active, over }: DragEndEvent): void => {
    read.current()
    const aim = away.current
    const box = aim ? cardBox() : null
    const id = String(active.id)
    finish()
    if (aim) {
      if (aim.refused) return void refuse(aim.label ?? '')
      if (shot && box && !still()) setLand({ shot, words: aim.label, box, ...intoPlace(aim) })
      if (places?.leaves) setHeld(keys.filter((one) => one !== id))
      return void targets.drop(id, aim)
    }
    if (!over || over.id === active.id) return chime('stay')
    const [from, to] = [keys.indexOf(id), keys.indexOf(String(over.id))]
    setHeld(arrayMove(keys, from, to))
    onMove(id, String(over.id), to > from)
  }
  return (
    <DndContext accessibility={dragWords} sensors={sensors} collisionDetection={collide} modifiers={icons ? [keepToLine] : places ? [] : [sideways]} autoScroll={icons ? OWN_SCROLL : undefined}
      onDragStart={({ active, activatorEvent }) => {
        chime('lift'); lifting(String(active.id)); setLand(null); ticks.start(String(active.id))
        const lift = carriedOf(String(active.id), activatorEvent)
        band.current = lift?.within?.getBoundingClientRect() ?? null
        setShot(lift); places?.lifted?.(String(active.id))
      }}
      onDragMove={() => read.current()}
      onDragOver={({ active, over }) => (ticks(over?.id), setOnto(!!over && over.id !== active.id))} onDragEnd={(event) => flushSync(() => onDragEnd(event))} onDragCancel={() => (finish(), chime('stay'))}>
      <SortableContext items={keys} strategy={axis === 'y' ? verticalListSortingStrategy : horizontalListSortingStrategy}>
        <Icons.Provider value={icons}><Axis.Provider value={icons ? axis : 'x'}><Sorting.Provider value={sorting}><SortingWhich.Provider value={which}><On.Provider value><Order.Provider value={keys.join('\n')}>{children(shown)}</Order.Provider></On.Provider></SortingWhich.Provider></Sorting.Provider></Axis.Provider></Icons.Provider>
      </SortableContext>
      <Overlay dropAnimation={still() ? null : icons ? ICON_SETTLE : SETTLE}>
        {shot && (icons
          // An icon among its own says nothing: the gap they open is where it goes. Over another home, that home's name.
          ? <Lifted shot={shot} own wide={wide} shape={spot ? places?.shape?.(spot.target) ?? 'row' : 'icon'} words={spot ? spot.label : null} refused={!!spot?.refused} />
          : <Lifted shot={shot} axis="x" words={spot ? spot.label : onto ? 'Move here' : null} refused={!!spot?.refused} />)}
      </Overlay>
    </DndContext>
  )
}

/**
 * How a row with `glide` glides: on a change of order made some other way than carrying (a menu's Move up, shown and
 * hidden between two lists), never with a carry. Its layout is measured only when that order changes outside a carry:
 * the order a carry leaves (read while sorting) is taken as it is, so the end of a carry measures nothing. Before, every
 * row's layout was switched off for the carry and on again 320 ms after the drop, and switched back on every row in the
 * list measured itself at once: some 50 ms of forced layout in the frames after a let-go (keep-walk's profile, 19 Dec).
 * Only the row carried has no `layoutId` while it is: a layoutId glides on any change of place, so a row let go in a
 * folder list slid from where it stood before the lift (item 32's frames, Writing's folders and the sidebar).
 */
function useGlide(id: string, glide: string): { layout: false | 'position'; layoutDependency: number; layoutId: string | undefined } {
  const sorting = useContext(Sorting)
  const which = useContext(SortingWhich)
  // Folding a group of rows above it (the sidebar's folders) moves it at once, in the same frame: only a change of order glides.
  const order = useContext(Order)
  const [seen, setSeen] = useState({ order, moves: 0 })
  if (order !== seen.order) setSeen({ order, moves: sorting ? seen.moves : seen.moves + 1 })
  return { layout: still() ? false : 'position', layoutDependency: seen.moves, layoutId: sorting && (which === null || which === id) ? undefined : glide }
}

/**
 * One row of a SortableList. With `glide` (a name unique on the page), a row
 * moved some other way (a menu's Move up, or shown and hidden between two
 * lists) slides to its new place on a spring rather than jumping there.
 */
export function SortableRow({ id, glide, grip = true, className, children }: { id: string; glide?: string; /**
   * The quiet grip in the margin on hover: every row that can be carried shows the same one, in the same place, in
   * every task and note list (item 266: a folder's notes in your order showed none, Gems sorted Newest showed one).
   * Off only where the row draws its own (places, the queue) or has no margin for it (the sidebar).
   */ grip?: boolean; className?: string; children: ReactNode }): React.JSX.Element {
  const on = useContext(On)
  const axis = useContext(Axis)
  const glides = useGlide(id, glide ?? '')
  // Down a list, the row every list carries (carry.tsx), with its grip.
  const icons = useContext(Icons)
  const row = !on ? <div className={className}>{children}</div> : axis === 'x' || icons ? <Tab id={id} className={className}>{children}</Tab> : <CarryRow id={id} grip={grip}>{children}</CarryRow>
  if (!glide) return row
  return <motion.div {...glides} transition={spring.moderate} className={className}>{row}</motion.div>
}

function Tab({ id, className, children }: { id: string; className?: string; children: ReactNode }): React.JSX.Element {
  const { setNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({ id, transition: still() ? null : { duration: 220, easing: EASING } })
  const icons = useContext(Icons)
  const down = useContext(Axis) === 'y'
  return (
    <div
      ref={setNodeRef}
      data-sortable-id={id}
      data-icon-held={icons && isDragging ? '' : undefined}
      {...attributes}
      {...listeners}
      // The tab's own button keeps the focus and the keys; this is only the grip.
      tabIndex={-1}
      role={undefined}
      className={`${className ?? ''} ${isDragging ? HELD : ''} rounded-md`}
      style={{ transform: transform ? (down ? `translate3d(0, ${Math.round(transform.y)}px, 0)` : `translate3d(${Math.round(transform.x)}px, 0, 0)`) : undefined, transition }}
    >
      {/* Its own place slides along to where it will land: the quiet band every list draws there (carry.tsx). An icon's
          is the gap the others leave, with nothing in it, as a Dock's. */}
      {isDragging && !icons && <OwnRoom />}
      {children}
    </div>
  )
}

/** A row's new place: the block it goes into, and the row it goes before (null: that block's end). */
type BlockDrop = { block: string; before: string | null }
type Slot = BlockDrop & { y: number; left: number; width: number }
/** dnd-kit slides no row itself. */
const stayPut = (): null => null
/** Nor reads any row as under the card: where it would land is read off the page. */
const nothing = (): never[] => []

/**
 * Rows in blocks with gaps between, dragged as one list: a row carried
 * anywhere goes there, into whichever block the line is in. The line sits
 * where it will land, at a block's end or the next one's start, so the two
 * places either side of a gap are told apart. Over a part that is not these
 * rows (`refuse`: where, and what to say), there is no line, the pointer and
 * the card say it cannot go there, and letting go puts it back. Holds
 * the new blocks itself until the saved ones come back.
 */
export function BlockList<T>({ blocks, keyOf, onMove, refuse, places, row, around }: {
  blocks: { key: string; items: T[] }[]
  keyOf: (item: T) => string
  onMove?: (id: string, drop: BlockDrop) => void
  refuse?: { selector: string; said: string }
  /** Places off the list a row can be let go on (`data-row-drop`), as a list's (ListProps `places`): over one, it lights, no room opens, and the card says what letting go does. */
  places?: Places
  /** One row; `among` is its block's rows. */
  row: (item: T, among: string[]) => ReactNode
  /** A block's box of rows, with whatever goes around it (a gap before, a part after). */
  around: (block: string, at: number, box: ReactNode, items: T[]) => ReactNode
}): React.JSX.Element {
  const sensors = useSensors(useSensor(RowSensor, { activationConstraint: { distance: 5 } }))
  const list = useId()
  const [held, setHeld] = useState<{ key: string; ids: string[] }[] | null>(null)
  const [shot, setShot] = useState<Lift | null>(null)
  const [slot, setSlot] = useState<Slot | null>(null)
  const [refused, setRefused] = useState(false)
  const [sorting, setSorting] = useState(false)
  const now = useRef<{ slot: Slot | null; refused: boolean }>({ slot: null, refused: false })
  const settle = useRef<ReturnType<typeof setTimeout>>(undefined)
  const done = (): void => (clearTimeout(settle.current), void (settle.current = setTimeout(() => setSorting(false), 320)))
  const ticks = useRef(slotTicker()).current
  const lifted = useRef<string | null>(null)
  // The same, drawn: the row carried, which alone has no layoutId while the list sorts (useGlide).
  const [liftedId, setLiftedId] = useState<string | null>(null)
  // Where the room is, while the rows make way for it; let go with a move, until the new order is drawn; the row's own place, closed over.
  const [room, setRoom] = useState<Spot | null>(null)
  const landing = useRef(false)
  // Let go with a move: the card gliding into the row's new place (Landing).
  const hid = useRef<HTMLElement | null>(null)
  // Over a place off the list: what letting go there does.
  const read = useRef((): void => undefined)
  const targets = useTargets(places, undefined, !!shot, () => read.current())
  const [spot, setSpot] = useState<Aim | null>(null)
  const away = useRef<Aim | null>(null)
  const incoming = blocks.map((one) => `${one.key}:${one.items.map(keyOf).join(',')}`).join('\n')
  useAsRead(incoming, held, () => setHeld(null))
  useLetGoOnUndo(() => setHeld(null))
  const byId = new Map(blocks.flatMap((one) => one.items.map((item): [string, T] => [keyOf(item), item])))
  const shown = held ? held.map((one) => ({ key: one.key, items: one.ids.map((id) => byId.get(id)).filter((item): item is T => !!item) })) : blocks
  // The new order drawn after a drop: everything at once where it now stands, nothing sliding back first.
  const order = shown.map((one) => one.key + ':' + one.items.map(keyOf).join(',')).join('\n')
  useLayoutEffect(() => {
    if (!landing.current) return
    landing.current = false
    clearWay(true)
    if (hid.current) hid.current.style.visibility = ''
  }, [order])
  // Each row in a box of its own that makes way for the room while a row is carried (carry.tsx, makeWay).
  const draw = (one: { key: string; items: T[] }, at: number): ReactNode => {
    const ids = one.items.map(keyOf)
    return <Fragment key={one.key}>{around(one.key, at, <div data-drop-list={list} data-drop-block={one.key} className="flex flex-col gap-px">{one.items.map((item) => <div key={keyOf(item)} data-carry-way={keyOf(item)}>{row(item, ids)}</div>)}</div>, one.items)}</Fragment>
  }
  if (!onMove) return <>{shown.map(draw)}</>
  const rowOf = (id: string): HTMLElement | null => document.querySelector<HTMLElement>(`[data-drop-list="${CSS.escape(list)}"] [data-carry-way="${CSS.escape(id)}"]`)
  // Where the pointer is: over a part that refuses, or the nearest place between rows, all read where they rest (their slides left out).
  const where = (y: number): Slot | 'refused' | null => {
    for (const part of refuse ? document.querySelectorAll<HTMLElement>(refuse.selector) : []) {
      const box = restBox(part)
      if (box.height > 0 && y >= box.top && y <= box.top + box.height) return 'refused'
    }
    let best: Slot | null = null
    for (const block of document.querySelectorAll<HTMLElement>(`[data-drop-list="${CSS.escape(list)}"]`)) {
      const rows = [...block.querySelectorAll<HTMLElement>('[data-carry-way]')].map((one) => ({ id: one.dataset.carryWay ?? null, ...restBox(one) }))
      const box = block.getBoundingClientRect()
      // A block emptied by a drag still takes one back, where it sits.
      const marks = !rows.length ? [{ y: box.top, before: null }] : [...rows.map((one) => ({ y: one.top, before: one.id })), { y: rows[rows.length - 1].top + rows[rows.length - 1].height, before: null }]
      for (const mark of marks)
        if (!best || Math.abs(mark.y - y) < Math.abs(best.y - y)) best = { block: block.dataset.dropBlock ?? '', before: mark.before, y: mark.y, left: box.left, width: box.width }
    }
    return best
  }
  /** Every piece round the rows of every block, in the part of the page that holds them all: what makes way for the room. */
  const pieces = (): HTMLElement[] => {
    const all = [...document.querySelectorAll<HTMLElement>(`[data-drop-list="${CSS.escape(list)}"]`)]
    let holder = all[0]?.parentElement ?? null
    while (holder && !all.every((one) => holder!.contains(one))) holder = holder.parentElement
    const of = (node: Element): HTMLElement[] => [...node.children].flatMap((child) => {
      if (!(child instanceof HTMLElement) || !child.offsetHeight || /^(fixed|absolute)$/.test(getComputedStyle(child).position)) return []
      if (child.hasAttribute('data-carry-way')) return [child]
      return child.querySelector('[data-carry-way]') ? of(child) : [child]
    })
    return holder ? of(holder) : []
  }
  /** The rows make way where it would land and the room opens there; over its own place, or refused, everything stays home. */
  const way = (next: Slot | null): void => {
    const id = lifted.current
    const me = id ? rowOf(id) : null
    if (!me || !id || landing.current) return setRoom(null)
    const home = !next || stays(id, next)
    const all = pieces()
    const laid = all.map((el) => ({ el, top: restBox(el).top })).sort((a, b) => a.top - b.top)
    const at = (el: HTMLElement | null): number => laid.findIndex((one) => one.el === el)
    const block = next ? [...document.querySelectorAll<HTMLElement>(`[data-drop-list="${CSS.escape(list)}"][data-drop-block="${CSS.escape(next.block)}"] [data-carry-way]`)] : []
    // An empty block (the sidebar's last, under Tags) takes one where it sits: the room opens after the last piece above
    // it. Left without a gap, it drew no line, and a row let go there landed with nothing having said so.
    const emptyTop = (): number => document.querySelector<HTMLElement>(`[data-drop-list="${CSS.escape(list)}"][data-drop-block="${CSS.escape(next!.block)}"]`)?.getBoundingClientRect().top ?? -Infinity
    const above = (): number | null => { const top = emptyTop(); const last = laid.findLastIndex((one) => one.top < top); return last >= 0 ? last : null }
    const gap = home || !next ? null : next.before !== null ? at(rowOf(next.before)) - 1 : block.length ? at(block[block.length - 1]) : above()
    const spot = makeWay(all, me, gap, me.offsetHeight)
    // Its own place is the list row's own quiet band (carry.tsx's CarryRow): away from it, that place is closed over.
    me.style.visibility = spot && !spot.own ? 'hidden' : ''
    hid.current = me
    setRoom(spot && !spot.own ? spot : null)
  }
  const mark = (next: Slot | null, no: boolean): void => {
    now.current = { slot: next, refused: no }
    setSlot(next)
    setRefused(no)
    way(no ? null : next)
    if (no) document.documentElement.dataset.dragRefused = ''
    else delete document.documentElement.dataset.dragRefused
    // Both lines round its own place are one place: no tick or tap for staying put.
    ticks(no ? 'refused' : next ? (lifted.current && stays(lifted.current, next) ? 'stay' : `${next.block}:${next.before}`) : null)
  }
  // The place it already has: the line just above it, or just under it.
  const stays = (id: string, drop: BlockDrop): boolean => {
    const ids = shown.find((one) => one.key === drop.block)?.items.map(keyOf) ?? []
    const at = ids.indexOf(id)
    return at >= 0 && (drop.before === id || drop.before === (ids[at + 1] ?? null))
  }
  const onDragStart = ({ active, activatorEvent }: DragStartEvent): void => {
    chime('lift')
    clearTimeout(settle.current)
    setSorting(true)
    setLiftedId(String(active.id))
    lifted.current = String(active.id)
    setLand(null)
    ticks.start('stay')
    setShot(carriedOf(String(active.id), activatorEvent))
    places?.lifted?.(String(active.id))
  }
  // The pointer as it is on the page: the drag's delta takes in the list's scroll too (kept-groups.tsx says how it hurt).
  const onDragMove = (): void => {
    const id = lifted.current
    const there = id && !offWindow() ? targets.place(id) : null
    if ((there?.target ?? null) !== (away.current?.target ?? null)) (setSpot(there), places?.aimed?.(there?.target ?? null, there ? id : null))
    away.current = there
    if (there) return mark(null, false)
    targets.dim()
    // Out of the window it is over no place: let go there, it goes back.
    const found = offWindow() ? null : where(pointerAt().y)
    mark(found === 'refused' ? null : found, found === 'refused')
  }
  read.current = onDragMove
  const leave = (): void => (setSpot(null), targets.dim(), (away.current = null), places?.lifted?.(null), places?.aimed?.(null, null))
  const onDragEnd = ({ active }: DragEndEvent): void => {
    const aim = away.current
    const id = String(active.id)
    if (aim) {
      // Let go on a place: it goes there, out of these rows at once where the place takes it away, the card fading where it was let go.
      const box = cardBox()
      leave()
      mark(null, false)
      clearWay(false)
      if (shot && box && !still() && !aim.refused) setLand({ shot, words: aim.label, box, ...intoPlace(aim) })
      setShot(null)
      done()
      if (aim.refused) return void sayNo(aim.label ?? '')
      if (places?.leaves) setHeld(shown.map((one) => ({ key: one.key, ids: one.items.map(keyOf).filter((other) => other !== id) })))
      return void targets.drop(id, aim)
    }
    leave()
    const { slot: drop, refused: no } = now.current
    // A move: the rows hold where they made way until the new order is drawn (above), so nothing slides back first.
    landing.current = !no && !!drop && !stays(id, drop) && shown.some((one) => one.key === drop.block)
    const box = cardBox()
    if (landing.current && shot && box && !still()) setLand({ shot, words: 'Move here', box })
    mark(null, false)
    // Not a move: everything goes home now, and the pieces are pieces no more.
    if (!landing.current) clearWay(false)
    setShot(null)
    done()
    if (no) return chime('nope')
    if (!drop || stays(id, drop)) return chime('stay')
    const next = shown.map((one) => ({ key: one.key, ids: one.items.map(keyOf).filter((other) => other !== id) }))
    const into = next.find((one) => one.key === drop.block)
    if (!into) return chime('stay')
    into.ids.splice(drop.before ? into.ids.indexOf(drop.before) : into.ids.length, 0, id)
    setHeld(next)
    onMove(id, { block: drop.block, before: drop.before })
  }
  // Round its own place nothing would change: the card says nothing, as a list's does.
  const moves = !!slot && !!shot && !stays(shot.id, slot)
  return (
    <DndContext accessibility={dragWords} sensors={sensors} collisionDetection={closestCenter} modifiers={[upDown]} autoScroll={OWN_SCROLL} onDragStart={onDragStart} onDragMove={onDragMove} onDragEnd={onDragEnd} onDragCancel={() => (leave(), mark(null, false), clearWay(false), setShot(null), done())}>
      <SortableContext items={shown.flatMap((one) => one.items.map(keyOf))} strategy={stayPut}>
        <Axis.Provider value="y"><Sorting.Provider value={sorting}><SortingWhich.Provider value={sorting ? liftedId : null}><On.Provider value><Order.Provider value={shown.map((one) => one.key + ':' + one.items.map(keyOf).join(',')).join('\n')}>{shown.map(draw)}</Order.Provider></On.Provider></SortingWhich.Provider></Sorting.Provider></Axis.Provider>
      </SortableContext>
      {/* Where it will land: the rows make way and the room opens there, the line every list draws through it, in whichever block that is. */}
      {slot && moves && room && <RoomAt at={room} how={`${slot.block}:${slot.before ?? ''}`} />}
      <Overlay dropAnimation={still() || refused ? null : SETTLE}>
        {shot && <Lifted shot={shot} shape={spot ? places?.shape?.(spot.target) ?? 'row' : 'row'} words={spot ? spot.label : refused && refuse ? refuse.said : moves ? 'Move here' : null} refused={refused || !!spot?.refused} />}
      </Overlay>
    </DndContext>
  )
}

/**
 * A row whose things are carried as themselves, never as a card (a book slid along its shelf, books.tsx): no picture
 * follows the pointer and no quiet room is drawn. The one held moves itself under the pointer (`useCarried` says it is
 * the one), and the others part to open its place. Its own list and rows, so no other list is touched by any of it.
 */
export function ShelfList<T>({ items, keyOf, onMove, room, children }: { items: T[]; keyOf: (item: T) => string; onMove?: (id: string, target: string) => void; /** The gap the others open for the one carried, its own room in the hand and the gap beside it (a spine's, however wide it was when taken). */ room: number; children: (items: T[]) => ReactNode }): React.JSX.Element {
  const sensors = useSensors(useSensor(RowSensor, { activationConstraint: { distance: 5 } }))
  const { shown, keys, setHeld, sorting, which, lifting, landed } = useHeld(items, keyOf)
  const ticks = useRef(slotTicker()).current
  if (!onMove) return <>{children(items)}</>
  const onDragEnd = ({ active, over }: DragEndEvent): void => {
    landed()
    if (!over || over.id === active.id) return chime('stay')
    const [from, to] = [keys.indexOf(String(active.id)), keys.indexOf(String(over.id))]
    setHeld(arrayMove(keys, from, to))
    onMove(String(active.id), String(over.id))
  }
  return (
    <DndContext accessibility={dragWords} sensors={sensors} collisionDetection={nearPointer} modifiers={[sideways]}
      onDragStart={({ active }) => (chime('lift'), lifting(String(active.id)), ticks.start(String(active.id)))}
      onDragOver={({ over }) => ticks(over?.id)} onDragEnd={onDragEnd} onDragCancel={() => (landed(), chime('stay'))}>
      <SortableContext items={keys} strategy={partFor(room)}>
        <Sorting.Provider value={sorting}><SortingWhich.Provider value={which}><Order.Provider value={keys.join('\n')}>{children(shown)}</Order.Provider></SortingWhich.Provider></Sorting.Provider>
      </SortableContext>
      {/* Nothing is drawn in the hand: the overlay is kept for the closed hand and Esc alone. */}
      <Overlay dropAnimation={null} />
    </DndContext>
  )
}

/**
 * Carried as itself, whose middle follows the pointer rather than the place it was taken: the place whose middle is
 * nearest the pointer. Each place is read as it stands now in the row, their partings left out (offsetLeft, counted
 * from the carried one's own room, which never moves): the carried one changes width under the hand (a book turning
 * back to its spine), so places measured as it was taken stood 80px off and the others piled up (the lead's frames).
 */
const nearPointer: CollisionDetection = ({ active, droppableContainers }) => {
  if (offWindow()) return []
  const { x } = pointerAt()
  const mine = droppableContainers.find((one) => one.id === active.id)?.node.current
  if (!mine) return []
  const left = mine.getBoundingClientRect().left - mine.offsetLeft
  let best: { id: string | number; far: number } | null = null
  for (const one of droppableContainers) {
    const node = one.node.current
    if (!node) continue
    const far = Math.abs(left + node.offsetLeft + node.offsetWidth / 2 - x)
    if (!best || far < best.far) best = { id: one.id, far }
  }
  return best ? [{ id: best.id, data: { value: best.far } }] : []
}
/**
 * The others part by just the carried one's room, read from the list, never from its width as it was taken (a book
 * pulled out is 112 wide, a spine in the hand 32): those between where it was and where it will go slide over by that.
 */
const partFor = (room: number): SortingStrategy => ({ activeIndex, overIndex, index }) => {
  const x = index > activeIndex && index <= overIndex ? -room : index < activeIndex && index >= overIndex ? room : 0
  return { x, y: 0, scaleX: 1, scaleY: 1 }
}
/** Whether this row's own child is the one carried (ShelfRow): it moves itself, under the pointer. */
const Carried = createContext(false)
export const useCarried = (): boolean => useContext(Carried)
/** The one held glides to its new place on its own (books.tsx): dnd-kit's slide from where it was taken would jump. */
const ownGlide = (): boolean => false

/** One thing of a ShelfList. With `glide`, moved some other way (⌥← and ⌥→), it slides to its new place on a spring. */
export function ShelfRow({ id, glide, className, children }: { id: string; glide?: string; className?: string; children: ReactNode }): React.JSX.Element {
  const glides = useGlide(id, glide ?? '')
  const { setNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({ id, transition: still() ? null : { duration: 220, easing: EASING }, animateLayoutChanges: ownGlide })
  // The one carried is moved by its own child, under the pointer; the rest part as ever.
  const row = (
    <div ref={setNodeRef} data-sortable-id={id} {...attributes} {...listeners} tabIndex={-1} role={undefined} className={`${className ?? ''} rounded-md`}
      style={{ transform: transform && !isDragging ? `translate3d(${Math.round(transform.x)}px, 0, 0)` : undefined, transition: isDragging ? undefined : transition }}>
      <Carried.Provider value={isDragging}>{children}</Carried.Provider>
    </div>
  )
  if (!glide) return row
  return <motion.div {...glides} transition={spring.moderate} className={className}>{row}</motion.div>
}

/**
 * Tiles in a grid (Review's decks), carried the way every list carries (item 32, 5 Dec): the tile lifts into the hand
 * as a picture of itself, the others slide aside to open its place, and let go it glides from under the pointer into
 * that place before the tile there shows again. Before, the decks used the browser's own drag: the picture in the hand
 * was the system's, which vanished the instant it was let go while the tile popped in at its place.
 * `lifted` draws the picture in the hand; `onMove` gets the new order of the tiles in this grid.
 */
export function TileGrid<T>({ items, keyOf, onMove, lifted, children }: { items: T[]; keyOf: (item: T) => string; onMove?: (order: string[]) => void; lifted: (id: string) => ReactNode; children: (items: T[]) => ReactNode }): React.JSX.Element {
  const sensors = useSensors(useSensor(RowSensor, { activationConstraint: { distance: 5 } }))
  const { shown, keys, setHeld, sorting, which, lifting, landed } = useHeld(items, keyOf)
  const [held, setHolding] = useState<string | null>(null)
  if (!onMove) return <>{children(items)}</>
  const onDragEnd = ({ active, over }: DragEndEvent): void => {
    landed()
    setHolding(null)
    if (!over || over.id === active.id) return chime('stay')
    const order = arrayMove(keys, keys.indexOf(String(active.id)), keys.indexOf(String(over.id)))
    // Kept in the new order until the saved one comes back, so it never stands in the old order for a frame.
    setHeld(order)
    onMove(order)
  }
  return (
    <DndContext accessibility={dragWords} sensors={sensors} collisionDetection={tiles} autoScroll={OWN_SCROLL}
      onDragStart={({ active }) => (chime('lift'), lifting(String(active.id)), setHolding(String(active.id)))} onDragEnd={onDragEnd} onDragCancel={() => (landed(), setHolding(null), chime('stay'))}>
      <SortableContext items={keys} strategy={rectSortingStrategy}>
        <Sorting.Provider value={sorting}><SortingWhich.Provider value={which}>{children(shown)}</SortingWhich.Provider></Sorting.Provider>
      </SortableContext>
      <Overlay dropAnimation={still() ? null : SETTLE}>{held && <div data-tile-lifted="" className="pointer-events-none">{lifted(held)}</div>}</Overlay>
    </DndContext>
  )
}

/** A tile lands by the one under the hand (carry.tsx byHand). */
const tiles = byHand(closestCenter)

/** While a carry in a grid is under way or settling: what glides by itself (motion's layout) stays still. */
export const useSorting = (): boolean => useContext(Sorting)

/** One tile of a TileGrid: its place, which slides aside as another is carried over it, faint while it is in the hand. */
export function TileCell({ id, className, children }: { id: string; className?: string; children: ReactNode }): React.JSX.Element {
  const { setNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({ id, transition: still() ? null : { duration: 220, easing: EASING } })
  return (
    <div ref={setNodeRef} data-sortable-id={id} {...attributes} {...listeners} tabIndex={-1} role={undefined} data-tile-held={isDragging || undefined}
      className={`min-w-0 self-start ${isDragging ? 'opacity-30' : ''} ${className ?? ''}`}
      style={{ transform: transform ? `translate3d(${Math.round(transform.x)}px, ${Math.round(transform.y)}px, 0)` : undefined, transition }}>
      {children}
    </div>
  )
}
