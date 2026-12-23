/**
 * The room a row leaves in its list, kept and closed where it can be seen, the
 * one way for every list. A row moved to the Bin (or sent to Writing, Gems,
 * Tasks) is gone from its list at once; drawn at once, the next row jumped into
 * its place in a single frame, under the paper still crumpling there, and
 * nothing said the list had closed up.
 *
 * So: the room stays open while the paper is on it, and nothing below moves.
 * As the paper lifts off, everything below glides up together on the clock
 * rows already move on when a carried row makes room (carry.tsx, SLIDE). By a
 * key nothing travels, and the rows close up at once on the same short clock.
 * Undo runs it backwards: the rows part, then the row is in its place. With
 * Motion off or Reduce motion the row is simply gone and the rows simply there.
 *
 * How: nothing is asked of a list. `keepRoom` is told the row while it is
 * still on screen and notes where everything after it stands. The moment the
 * row leaves the page, what held it keeps its height (padding at its foot) and
 * each thing after it is set back where it stood by the CSS `translate`
 * property, which moves a row without touching its `transform` (a list's own:
 * carry.tsx slides its rows by theirs). To close, each `translate` runs to
 * nothing on the compositor, and the padding with it, so a box round the rows,
 * what comes after it and the end of the scroll all move as one. Web
 * Animations only: no style or node of the list's is written, so React, the
 * virtual list and the drag helper never see it.
 */
import { faceOf } from './face-of'
import { EASE, still } from './motion'
import { scrollerOf } from './note-place'
import { ROWS_MOVING } from './row-folds'
import { holdOut } from '@/lib/held-out'

/** The rows' slide in carry.tsx (SLIDE): its length and curve. Kept the same by test/room-clock.test.ts. */
export const ROOM_MS = 220
export const ROOM_EASE = 'cubic-bezier(0.42, 0, 0.58, 1)'
/**
 * What a line or block over a list (the day's progress, the week's strip, one bar in it) wears to open and shut on a
 * row's clock, so everything under it moves as one: drawn or taken away at once, the whole list jumped by its height in
 * a single frame. For a `motion` element inside an `AnimatePresence`. `gap` is the room over it, `height` its height
 * where its own words do not give it one.
 */
export const opens = (gap = '0rem', height = 'auto') => {
  const shut = { height: still() ? height : 0, opacity: 0, marginTop: '0rem', overflow: 'hidden' }
  return { initial: shut, exit: shut, animate: { height, opacity: 1, marginTop: gap, transitionEnd: { overflow: 'visible' } }, transition: { duration: still() ? 0 : ROOM_MS / 1000, ease: EASE } }
}
/**
 * How long a room is held with no word from its paper, and how long rows told
 * of are waited for. Nothing here waits on the paper for ever: a flight that
 * never lifts (a write that failed with nobody told) must not leave a list
 * standing open, nor the page watched.
 */
const LATEST = 2500
const WATCHED = 15000
/**
 * A ball that lifts off starts slowly (its flight eases in and out), and rows on their own short clock were home
 * before it had visibly left: read in frames, the rows went first. They start this far into the flight instead (a
 * fifth of it: the ball is then a few pixels on its way and picking up speed), so the two go in one breath.
 */
const UNDER_WAY = 0.2
/** How many rows may join a list at once and still ease in among the rest; more is the list drawn again (note-list.tsx useArrivals too). */
export const FEW_BACK = 3

/** A row's room: `close` once its paper lifts off, told how long that flight is (or with no paper, at once); `drop` when the row stays after all. */
export type Room = { close: (flight?: number) => void; drop: () => void }

type Kind = 'translate' | 'pad'
/**
 * One thing set off its place or padded: how much is held on it, the run it is
 * on (from, to) and the animation doing it. `add`: laid on top of what it has
 * of its own (padding always; a `translate` only where the thing already has
 * one, as a plain one alone can run on the compositor).
 */
type Ride = { add: boolean; hold: number; from: number; to: number; anim: Animation | null }
const rides: Record<Kind, Map<HTMLElement, Ride>> = { translate: new Map(), pad: new Map() }

const frame = (kind: Kind, value: number): Keyframe => (kind === 'translate' ? { translate: `0 ${value}px` } : { paddingBottom: `${Math.max(0, value)}px` })
/** How far a thing is off its own place (or padded) just now, mid-glide too: worked out from its run, never read off the page. */
const offBy = (kind: Kind, el: HTMLElement): number => {
  const one = rides[kind].get(el)
  if (!one?.anim) return 0
  return one.from + (one.to - one.from) * (one.anim.effect?.getComputedTiming().progress ?? 1)
}

/** A thing's run, begun with nothing held on it. It reads the page, so it is asked for all of them before any is moved. */
const rideOf = (kind: Kind, el: HTMLElement): Ride => {
  const map = rides[kind]
  let one = map.get(el)
  if (!one) map.set(el, (one = { add: kind === 'pad' || getComputedStyle(el).translate !== 'none', hold: 0, from: 0, to: 0, anim: null }))
  return one
}

/**
 * Set a thing `jump` further off at once, and hold `more` on it from now on:
 * `(by, by)` holds it there, `(0, -by)` lets that much go on the clock,
 * `(-by, 0)` sets it back and lets it glide home. One animation a thing, begun
 * again from where it is now, so a second change mid-glide never jumps (the way
 * a CSS transition turns).
 */
function ride(kind: Kind, el: HTMLElement, jump: number, more: number, wait = 0): Promise<unknown> {
  const map = rides[kind]
  const one = rideOf(kind, el)
  const from = offBy(kind, el) + jump
  one.hold += more
  const to = one.hold
  const settled = Math.abs(from - to) < 0.5
  const was = one.anim
  // Held where it is, or on its way to what is still held on it.
  // Held where it is through any wait, then on its way.
  const anim = el.animate([frame(kind, settled ? to : from), frame(kind, to)], { duration: settled ? 1 : ROOM_MS, delay: settled ? 0 : wait, easing: settled ? 'linear' : ROOM_EASE, fill: 'both', composite: one.add ? 'add' : 'replace' })
  ;[one.anim, one.from, one.to] = [anim, settled ? to : from, to]
  was?.cancel()
  // Home, with nothing held on it: it is the list's own again.
  const home = (): void => void (map.get(el)?.anim === anim && Math.abs(to) < 0.5 && (anim.cancel(), map.delete(el)))
  if (settled) home()
  return settled ? Promise.resolve() : anim.finished.then(home, () => undefined)
}

/** Where a thing after the rows stood, and the row it is or holds, by name: a list that draws its rows afresh is asked for it again by that. */
type Stood = { top: number; scroller: HTMLElement | null; name?: string }
/** Not a list's own rows: the sidebar's, a menu's, the paper's copy of a row. */
const OUTSIDE = '[data-side-row], [role="menu"], [data-crumple]'
const nameOf = (el: Element): string | undefined => (el as HTMLElement).dataset?.id ?? el.querySelector<HTMLElement>('[data-id]')?.dataset.id
/** The row drawn now under a name, in the list it was in. */
const rowNamed = (name: string, within?: HTMLElement | null): HTMLElement | null =>
  [...document.querySelectorAll<HTMLElement>(`[data-id="${CSS.escape(name)}"]`)].find((one) => !one.closest(OUTSIDE) && (!within?.isConnected || within.contains(one))) ?? null
type Batch = {
  /** The rows told of, those whose paper has not lifted yet, and how many have left the page. */
  rows: Set<HTMLElement>
  waiting: Set<HTMLElement>
  gone: number
  /** Everything after them, at every level up to what scrolls: where each stood. */
  after: Map<HTMLElement, Stood>
  /** What holds each row, innermost first, and how tall each stood. */
  paths: HTMLElement[][]
  tall: Map<HTMLElement, number>
  /** What is held for it now: how far each thing is set back, how much each holder is padded. */
  moved: Map<HTMLElement, number>
  padded: Map<HTMLElement, number>
  /** Rows the list drew anew among them (it fills up again from below): out of sight until the rooms have closed. */
  fresh: Map<HTMLElement, Animation>
  /** Where each scroller was last, so a list at its end is not thrown as it shortens. */
  scrolled: Map<HTMLElement, { top: number; heard: () => void }>
  holding: boolean
  over: boolean
  /** How long after the lift-off the rows start: nothing with no ball. */
  wait: number
  watch: MutationObserver
  latest?: ReturnType<typeof setTimeout>
  giveUp?: ReturnType<typeof setTimeout>
}
/** The rooms kept in this one run of code (the four that fly and the rest of what was picked): they close as one move. */
let gathering: Batch | null = null

/**
 * A row told of, the place it had, and the row after it as the list was drawn: the one that takes its place.
 * Kept while its list closes up, and after that until the pointer next moves.
 */
type Left = { row: HTMLElement; place: DOMRect; heir: HTMLElement | null; batch: Batch; settled: boolean }
let lefts: Left[] = []
if (typeof window !== 'undefined') {
  // Moved, with the list at rest, the pointer is on what it shows again; scrolled, the places are no longer where they were.
  window.addEventListener('pointermove', (event) => void ((event.movementX || event.movementY) && lefts.length && (lefts = lefts.filter((one) => !one.settled))), { capture: true, passive: true })
  window.addEventListener('wheel', () => void (lefts.length && (lefts = [])), { capture: true, passive: true })
}
/** These stayed after all (the move did not happen): each is pointed at as itself again. */
export const stays = (ids: string[]): void => void (lefts = lefts.filter((one) => !ids.includes(one.row.dataset.id ?? '')))
/** The row after this one in its list, as drawn: the next thing down the page with a name of its own, not inside it. */
function heirOf(row: HTMLElement): HTMLElement | null {
  const all = [...document.querySelectorAll<HTMLElement>('[data-id]')].filter((one) => !one.closest(OUTSIDE))
  const at = all.indexOf(row)
  if (at < 0) return null
  for (const next of all.slice(at + 1)) if (!row.contains(next) && next.dataset.id !== row.dataset.id) return next
  return null
}
/**
 * What a key pressed here means while a list closes up. The pointer in the place a row just left (or still on that
 * row, its list not yet told): the row that takes the place, and if that one has left too, the one after it. Null
 * where nothing takes it; undefined where no row has left, and the page's own idea of what is pointed at stands.
 */
export function heirAt(x: number, y: number, on?: HTMLElement): HTMLElement | null | undefined {
  const left = (on && lefts.find((one) => one.row === on || (one.row.contains(on) && one.row.dataset.id === on.dataset.id)))
    || lefts.find((one) => !one.row.isConnected && x >= one.place.left && x <= one.place.right && y >= one.place.top && y <= one.place.bottom)
  if (!left) return undefined
  for (let heir = left.heir; heir; ) {
    const also = lefts.find((one) => one.row === heir)
    // Still on the page, or drawn afresh under the same name.
    if (!also) return heir.isConnected ? heir : heir.dataset.id ? rowNamed(heir.dataset.id) : null
    heir = also.heir
  }
  return null
}

/** Where a thing stands in what scrolls it, its own slide left out: the same however far the list is scrolled. */
const topOf = (el: HTMLElement, scroller: HTMLElement | null): number =>
  el.getBoundingClientRect().top - offBy('translate', el) - (scroller ? scroller.getBoundingClientRect().top - scroller.scrollTop : 0)
const tallOf = (el: HTMLElement): number => el.getBoundingClientRect().height - offBy('pad', el)

/**
 * Told of a row about to leave its list, while it is still on screen. Nothing
 * is held until it has left; then its room stays open until `close`.
 */
export function keepRoom(row: HTMLElement | null): Room | undefined {
  if (!row?.isConnected || still()) return undefined
  const batch = (gathering ??= begin())
  if (!batch.rows.has(row)) {
    batch.rows.add(row)
    batch.waiting.add(row)
    note(batch, row)
    lefts = [...lefts.slice(-40), { row, place: row.getBoundingClientRect(), heir: heirOf(row), batch, settled: false }]
  }
  return { close: (flight = 0) => lifted(batch, row, flight * UNDER_WAY), drop: () => (batch.rows.delete(row), (lefts = lefts.filter((one) => one.row !== row)), lifted(batch, row)) }
}

function begin(): Batch {
  const batch: Batch = {
    rows: new Set(), waiting: new Set(), gone: 0, after: new Map(), paths: [], tall: new Map(), moved: new Map(), padded: new Map(), fresh: new Map(), scrolled: new Map(),
    holding: false, over: false, wait: 0, watch: new MutationObserver((changes) => look(batch, changes))
  }
  // Heard as the page changes, before that change is painted: the frame a row leaves in is the frame its room is held in.
  batch.watch.observe(document.body, { childList: true, subtree: true })
  queueMicrotask(() => void (gathering === batch && (gathering = null)))
  // Not a wait for anything: only so the page is never watched for ever for rows that stayed (see WATCHED).
  batch.giveUp = setTimeout(() => end(batch), WATCHED)
  return batch
}

/** Where everything after the row stands, and how tall each thing that holds it is. */
function note(batch: Batch, row: HTMLElement): void {
  const scroller = scrollerOf(row)
  if (scroller && !batch.scrolled.has(scroller)) {
    const kept = { top: scroller.scrollTop, heard: (): void => void (kept.top = scroller.scrollTop) }
    scroller.addEventListener('scroll', kept.heard, { passive: true })
    batch.scrolled.set(scroller, kept)
  }
  const path: HTMLElement[] = []
  for (let at: HTMLElement = row; at.parentElement && at !== scroller && at !== document.body; at = at.parentElement) {
    for (let next = at.nextElementSibling; next; next = next.nextElementSibling)
      if (next instanceof HTMLElement && !batch.after.has(next)) batch.after.set(next, { top: topOf(next, scroller), scroller, name: nameOf(next) })
    const box = at.parentElement
    if (box === scroller || box === document.body) break
    path.push(box)
    if (!batch.tall.has(box)) batch.tall.set(box, tallOf(box))
  }
  batch.paths.push(path)
}

/** A row's paper has lifted off (or it has none, or it stays): with every paper up, the rooms close. */
function lifted(batch: Batch, row: HTMLElement, wait = 0): void {
  batch.waiting.delete(row)
  batch.wait = Math.max(batch.wait, wait)
  if (batch.waiting.size || batch.over) return
  if (batch.holding) return shut(batch)
  if (!batch.rows.size) return end(batch)
  // Not left yet (the write is still on its way): its room closes the moment it does. Waited for a little, no longer.
  clearTimeout(batch.giveUp)
  batch.giveUp = setTimeout(() => end(batch), LATEST)
}

/** The page changed: a row gone from it has its room held in the same frame, and a row drawn anew under it stands off with the rest. */
function look(batch: Batch, changes: MutationRecord[]): void {
  if (batch.over) return
  let gone = 0
  for (const row of batch.rows) if (!row.isConnected) gone += 1
  if (gone > batch.gone) {
    batch.gone = gone
    hold(batch)
  // The list drew its rows afresh under the hold (Tasks, as the pick clears, a moment after the rows left; a long
  // list made anew is empty for one draw, then has its rows): held again, on the new ones, as they come.
  } else if (batch.holding && changes.some((one) => one.addedNodes.length) && [...batch.after.keys()].some((el) => !el.isConnected && !batch.rows.has(el))) hold(batch)
  else if (batch.holding && changes.some((one) => one.addedNodes.length && one.target instanceof HTMLElement && [...one.target.children].some((child) => batch.moved.has(child as HTMLElement)))) drawnAnew(batch)
  else return
  if (!batch.waiting.size) return shut(batch)
  // The paper's own word is what closes it; this is only the latest it is waited for.
  batch.latest ??= setTimeout(() => shut(batch), LATEST)
}

/**
 * Everything drawn where it stood before the rows left. Read whole, then
 * written whole, twice: once for what holds the rows (so nothing outside it
 * moves at all), once for what is inside.
 */
function hold(batch: Batch): void {
  batch.holding = true
  // What holds the rows keeps its height: the room is padding at its foot, on the innermost box that shortened.
  // Worked out afresh each time from how tall each stood, so it is right again after a list has drawn itself anew
  // (for a moment it is empty, and the box round it is held whole; then its rows are back, and only their room is).
  const boxes = [...batch.tall].filter(([box]) => box.isConnected).map(([box, tall]) => [box, tall, tallOf(box), depthOf(box)] as const).sort((a, b) => b[3] - a[3])
  const turned = new Map<HTMLElement, number>()
  for (const [box, tall, now] of boxes) {
    // Less what was just made up (or given back) inside it: a group's room, inside a list's.
    let inside = 0
    for (const [other, by] of turned) if (box.contains(other)) inside += by
    const want = Math.max(0, tall - now - inside)
    const had = batch.padded.get(box) ?? 0
    if (Math.abs(want - had) > 0.5) turned.set(box, want - had)
  }
  for (const [box, by] of turned) {
    ride('pad', box, by, by)
    batch.padded.set(box, (batch.padded.get(box) ?? 0) + by)
  }
  // A list scrolled to its end was pulled down as it shortened: with its height back, it is put back where it was.
  for (const [scroller, kept] of batch.scrolled) if (scroller.isConnected && scroller.scrollTop < kept.top - 0.5) scroller.scrollTop = kept.top
  // Then each thing after them, back where it stood: found again first, where the list drew its rows afresh.
  refind(batch)
  const off: [HTMLElement, number][] = []
  for (const [el, stood] of batch.after) {
    if (!el.isConnected) continue
    // What scrolled it may have been drawn afresh too: the one that scrolls it now stands in the same place.
    if (stood.scroller && !stood.scroller.isConnected) stood.scroller = scrollerOf(el)
    const by = stood.top - topOf(el, stood.scroller)
    if (Math.abs(by) > 0.5) off.push([el, by])
  }
  // Each read between two moves made the window work out its styles again: once a row, 20 times as a note was let go.
  for (const [el] of off) rideOf('translate', el)
  for (const [el, by] of off) {
    ride('translate', el, by, by)
    batch.moved.set(el, (batch.moved.get(el) ?? 0) + by)
    // Where it stands now is where it stood: read the same from here on.
    batch.after.get(el)!.top -= by
  }
  drawnAnew(batch)
}

/**
 * A list that draws its rows afresh as these leave (Tasks, when the pick clears: its rows change kind) has thrown
 * away every thing that was noted. Each is found again: a row by its name, in the box that takes the old one's
 * place; what stood between rows (a heading) by its place beside the same row. What was held on the old one is
 * asked of the new one from the start, so it is drawn where the old one was.
 */
function refind(batch: Batch): void {
  const gone: [HTMLElement, Stood][] = []
  for (const [el, stood] of batch.after) {
    if (el.isConnected) continue
    // One of the rows that left is not looked for again.
    if (batch.rows.has(el)) batch.after.delete(el)
    else gone.push([el, stood])
  }
  if (!gone.length) return
  const twin = new Map<Element, HTMLElement>()
  for (const [old, stood] of gone) {
    const row = stood.name ? rowNamed(stood.name, stood.scroller) : null
    if (row) twin.set(old, unitLike(row, old))
  }
  // None drawn yet (a long list made anew draws its rows a moment later): asked again as they come (look).
  if (!twin.size) return
  // What has no name: the thing drawn just before the same row now, or just after it, counting the other nameless things between.
  const beside = (old: HTMLElement, way: 'nextElementSibling' | 'previousElementSibling', back: 'nextElementSibling' | 'previousElementSibling'): Element | null => {
    let between = 0
    for (let at = old[way]; at; at = at[way]) {
      let now: Element | null | undefined = twin.get(at)
      if (now) {
        for (let i = 0; i <= between && now; i++) now = now[back]
        return now ?? null
      }
      if (!nameOf(at)) between += 1
    }
    return null
  }
  for (const [old, stood] of gone) {
    let now: Element | null = twin.get(old) ?? null
    if (!now && !stood.name) {
      now = beside(old, 'nextElementSibling', 'previousElementSibling') ?? beside(old, 'previousElementSibling', 'nextElementSibling')
      if (now && (nameOf(now) || !(now instanceof HTMLElement))) now = null
    }
    const held = batch.moved.get(old) ?? 0
    batch.after.delete(old)
    batch.moved.delete(old)
    lost('translate', old)
    if (now instanceof HTMLElement && !batch.after.has(now) && !batch.rows.has(now)) batch.after.set(now, { ...stood, top: stood.top + held })
  }
}

/** The box that takes an old one's place round a row drawn afresh: the same kind of box (a long list's own, known by its marks), else the outermost one that holds this row alone. */
function unitLike(row: HTMLElement, old: HTMLElement): HTMLElement {
  const marks = [...old.attributes].map((one) => one.name).filter((name) => name.startsWith('data-'))
  if (marks.length) for (let at: HTMLElement | null = row; at && at !== document.body; at = at.parentElement) if (at.tagName === old.tagName && marks.every((name) => at!.hasAttribute(name))) return at
  return unitOf(row)
}
/** The outermost box that holds a row alone (a long list wraps each row in one, with a sliver of room under it; a carried row's own box holds its grip too). */
function unitOf(row: HTMLElement): HTMLElement {
  const alone = (box: HTMLElement): boolean => {
    let rows = 0
    for (const child of box.children) if (nameOf(child) && ++rows > 1) return false
    return true
  }
  let unit = row
  while (unit.parentElement && unit.parentElement !== document.body && alone(unit.parentElement)) unit = unit.parentElement
  return unit
}

/**
 * A row the list drew anew after the ones set back (a list that shows so many fills up again from below, a long one
 * draws what came into view): it has no place to be held in, and where the list puts it is where a held row is still
 * drawn. So it waits out of sight, and is in its place once the rooms have closed.
 */
function drawnAnew(batch: Batch): void {
  const boxes = new Set<HTMLElement>()
  for (const el of batch.moved.keys()) if (el.parentElement) boxes.add(el.parentElement)
  for (const box of boxes) {
    let off = false
    for (const child of box.children) {
      if (!(child instanceof HTMLElement)) continue
      if (batch.after.has(child)) off ||= !!batch.moved.get(child)
      else if (off && !batch.fresh.has(child)) batch.fresh.set(child, holdOut(child, { duration: WATCHED, easing: 'cubic-bezier(0.42, 0, 0.58, 1)' }))
    }
  }
}

/** The rooms close: every thing glides home on the one clock, and the padding goes with it. */
function shut(batch: Batch): void {
  if (batch.over) return
  const runs: Promise<unknown>[] = []
  for (const [el, by] of batch.moved) el.isConnected ? runs.push(ride('translate', el, 0, -by, batch.wait)) : lost('translate', el)
  for (const [box, by] of batch.padded) box.isConnected ? runs.push(ride('pad', box, 0, -by, batch.wait)) : lost('pad', box)
  // What the list drew anew shows as the glide ends.
  for (const [el, hidden] of batch.fresh) (holdOut(el, { duration: ROOM_MS + batch.wait, easing: 'cubic-bezier(0.42, 0, 0.58, 1)' }), hidden.cancel())
  end(batch, Promise.allSettled(runs))
}

/** A thing the list took off the page while it was held: nothing is kept on it. */
const lost = (kind: Kind, el: HTMLElement): void => void (rides[kind].get(el)?.anim?.cancel(), rides[kind].delete(el))
const depthOf = (el: HTMLElement): number => {
  let depth = 0
  for (let up = el.parentElement; up; up = up.parentElement) depth += 1
  return depth
}

function end(batch: Batch, closed?: Promise<unknown>): void {
  if (batch.over) return
  batch.over = true
  // A row that stayed after all is pointed at as itself again; the rest, once the list has closed up (and then until the pointer moves).
  lefts = lefts.filter((one) => one.batch !== batch || !one.row.isConnected)
  const settle = (): void => lefts.forEach((one) => one.batch === batch && (one.settled = true))
  closed ? void closed.then(settle) : settle()
  batch.watch.disconnect()
  clearTimeout(batch.latest)
  clearTimeout(batch.giveUp)
  for (const [scroller, kept] of batch.scrolled) scroller.removeEventListener('scroll', kept.heard)
  if (gathering === batch) gathering = null
}

/**
 * Said on a long list's row box while it folds or opens (`data-folding`, its whole height): the list keeps that height
 * for it throughout (ui.tsx VirtualList's measure), so it is not drawn again on every frame of the motion.
 */
export const FOLDING = 'folding'
/** A row ticked off, shutting by its own style (main.css): its list keeps its whole height the same way until it has gone. */
export const SHUTTING = '.mf-tick-leave'

/** What of the page is not a box round one row: where climbing from a row stops. */
const UNIT_STOP = '[data-vlist], [data-island], [data-page], [data-pane], [data-keeps]'
/** How many things a box lays side by side: a grid's columns, or a wrapping row of things. */
function across(box: HTMLElement): number {
  const style = getComputedStyle(box)
  if (style.display.includes('grid')) return style.gridTemplateColumns.split(' ').filter(Boolean).length
  return style.display.includes('flex') && style.flexWrap === 'wrap' && !style.flexDirection.startsWith('column') ? 2 : 1
}
/**
 * The box that is a row's place and nothing else: the row, and each box round it that holds only it and is no taller
 * than it and a sliver of room (a long list's own box, a menu's, a drag's), up to the list round it, a line of tiles, a
 * scroller or a page. A lone row never takes its list, island or page with it.
 */
function ownBox(row: HTMLElement): HTMLElement {
  const scroller = scrollerOf(row)
  let unit = row
  for (let up = row.parentElement; up && up !== scroller && up !== document.body && !up.matches(UNIT_STOP); up = up.parentElement) {
    if (up.childElementCount !== 1 || across(up) > 1 || up.offsetHeight > unit.offsetHeight + 4) break
    unit = up
  }
  return unit
}
/**
 * The tiles a tile is laid out among, in order, when it is one (its box lays several side by side): in a long list,
 * every line's tiles from the group's heading to the next (ui.tsx VirtualList draws a grid as lines of tiles, the first
 * line of a group with its heading); elsewhere, its box's own. Null for a row.
 */
function tilesOf(unit: HTMLElement): HTMLElement[] | null {
  const box = unit.parentElement
  if (!box || across(box) < 2) return null
  const line = box.closest<HTMLElement>('[data-index]')
  const lines = line?.parentElement?.parentElement?.hasAttribute('data-vlist') ? ([...line.parentElement.children] as HTMLElement[]) : null
  if (!line || !lines) return [...box.children] as HTMLElement[]
  let from = lines.indexOf(line)
  while (from > 0 && lines[from].childElementCount === 1) from -= 1
  let to = lines.indexOf(line) + 1
  while (to < lines.length && lines[to].childElementCount === 1) to += 1
  return lines.slice(from, to).flatMap((one) => [...(one.lastElementChild?.children ?? [])] as HTMLElement[])
}
/** The rows named, on the page in its lists (never the sidebar, a menu, a copy), the outermost of each, with what is drawn under each (a task's subtasks). */
function rowsNamed(ids: Set<string>): HTMLElement[] {
  const named = [...document.querySelectorAll<HTMLElement>('[data-id]')].filter((one) => (ids.has(one.dataset.id ?? '') || ids.has(one.dataset.subtaskOf ?? '')) && !one.closest(OUTSIDE) && one.getClientRects().length)
  return named.filter((one) => !named.some((other) => other !== one && other.contains(one) && other.dataset.id === one.dataset.id))
}
/** Whether the list a row is in keeps what becomes `becomes` (its `data-keeps`: the states it still shows, as Everything keeps what is dealt with). */
const keeps = (row: HTMLElement, becomes?: string): boolean => !!becomes && !!row.closest<HTMLElement>('[data-keeps]')?.dataset.keeps?.split(' ').includes(becomes)
/** The gap a list sets after a row's place, closed and opened with it: left out, the rows under it stepped by it as the row went. */
const gapOf = (unit: HTMLElement): number => {
  const box = unit.parentElement && getComputedStyle(unit.parentElement)
  return box && /flex|grid/.test(box.display) && unit.parentElement!.childElementCount > 1 ? parseFloat(box.rowGap) || 0 : 0
}
/** The long list's own box round a row's place, told its whole height while it moves. */
const markOf = (unit: HTMLElement): HTMLElement | null => unit.closest<HTMLElement>('[data-index]') ?? unit.querySelector<HTMLElement>('[data-index]')
const rowOfUnit = (unit: HTMLElement): string | undefined => (unit.dataset.id ? unit.dataset.id : unit.querySelector<HTMLElement>('[data-id]')?.dataset.id)

/** Rows leaving their lists (`leaveRows`): `done` once they are out of sight; `back` opens them all again, `stay` those named; `landed` once the write is made. */
export type Leaving = { done: Promise<void>; back: () => void; stay: (ids: string[]) => void; landed: () => void; rest: string[] }

/**
 * Rows about to leave their lists by a key (⌫ on what is picked or on the row under the cursor, P, W, R, H, D), taken
 * out in one motion BEFORE the write. A row fades as its place folds shut, all of them at once, and the rows under them
 * glide up with them, the page laying itself out as they go, so no frame shows an empty gap and none a jump; a tile
 * fades where it stands while the tiles after it glide to the places they will have. The write is made once `done`, so
 * the lists are read again, and every count changes, once the motion is over (the owner, 19 Dec, "fram drpping when
 * backspace deleting multiple notes": the rows stood lit while the write went and every list was read again, then
 * left an empty gap, and the rows under it jumped up in one frame as the glide ran under that work). Each stays out of
 * sight until its list lets go of it. A row whose list keeps what it becomes (`becomes`, read off the list's
 * `data-keeps`: Everything keeps what is dealt with) is left be: it stays, changed. `rest`: named rows not on the page.
 */
export function leaveRows(ids: string[], becomes?: string): Leaving {
  const none: Leaving = { done: Promise.resolve(), back: () => undefined, stay: () => undefined, landed: () => undefined, rest: ids }
  if (still() || !ids.length) return none
  const rows = rowsNamed(new Set(ids))
  const found = new Set(rows.map((row) => row.dataset.subtaskOf && !ids.includes(row.dataset.id ?? '') ? row.dataset.subtaskOf : row.dataset.id))
  const going = rows.filter((row) => !keeps(row, becomes))
  // Read first, every place, then written: the page is laid out once.
  type Fold = { id: string; unit: HTMLElement; mark: HTMLElement | null; tall: number; own: number; pad: string; gap: number; run?: Animation }
  type Fade = { id: string; unit: HTMLElement; run?: Animation }
  type Slide = { id: string; unit: HTMLElement; to: DOMRect; dx: number; dy: number; run?: Animation }
  type Group = { tiles: HTMLElement[]; fades: Fade[]; slides: Slide[] }
  const folds: Fold[] = []
  const groups = new Map<HTMLElement, Group>()
  const units = new Set<HTMLElement>()
  for (const row of going) {
    const unit = ownBox(row)
    if (units.has(unit)) continue
    units.add(unit)
    const tiles = tilesOf(unit)
    if (tiles) {
      const key = tiles[0]
      const group = groups.get(key) ?? { tiles, fades: [], slides: [] }
      groups.set(key, group)
      group.fades.push({ id: row.dataset.id!, unit })
      continue
    }
    const mark = markOf(unit)
    folds.push({ id: row.dataset.id!, unit, mark, tall: (mark ?? unit).offsetHeight, own: unit.offsetHeight, pad: getComputedStyle(unit).paddingBottom, gap: gapOf(unit) })
  }
  // One inside another that folds (a subtask's place in its task's) folds with it.
  const outer = folds.filter((one) => !folds.some((other) => other !== one && other.unit.contains(one.unit)))
  for (const group of groups.values()) {
    const leaving = new Set(group.fades.map((one) => one.unit))
    const rects = group.tiles.map((one) => one.getBoundingClientRect())
    group.tiles.filter((one) => !leaving.has(one)).forEach((tile, k) => {
      const at = rects[group.tiles.indexOf(tile)]
      const to = rects[k]
      const id = rowOfUnit(tile)
      if (id && (Math.abs(to.left - at.left) > 0.5 || Math.abs(to.top - at.top) > 0.5)) group.slides.push({ id, unit: tile, to, dx: to.left - at.left, dy: to.top - at.top })
    })
  }
  if (!outer.length && !groups.size) return { ...none, rest: ids.filter((id) => !found.has(id)) }
  const timing: KeyframeAnimationOptions = { duration: ROOM_MS, easing: ROOM_EASE, fill: 'forwards' }
  for (const one of outer) {
    if (one.mark) one.mark.dataset[FOLDING] = String(one.tall)
    one.unit.style.overflow = 'clip'
    // Faded by the time it is half shut, so no squeezed words show through its last sliver.
    one.run = one.unit.animate([{ height: `${one.own}px`, paddingBottom: one.pad, opacity: 1 }, { opacity: 0, offset: 0.5 }, { height: '0px', paddingBottom: '0px', opacity: 0, ...(one.gap && { marginBottom: `${-one.gap}px` }) }], timing)
  }
  for (const group of groups.values()) {
    for (const one of group.fades) one.run = one.unit.animate([{ opacity: 1, scale: '1' }, { opacity: 0, scale: '0.94' }], timing)
    for (const one of group.slides) one.run = one.unit.animate([{ translate: '0px 0px' }, { translate: `${one.dx}px ${one.dy}px` }], { ...timing, composite: 'add' })
  }
  const runs = [...outer.map((one) => one.run!), ...[...groups.values()].flatMap((group) => [...group.fades, ...group.slides].map((one) => one.run!))]
  const done = Promise.all(runs.map((one) => one.finished.catch(() => undefined))).then(() => undefined)
  // Said to the lists round them: a task's tree lines and the list's keyboard row follow the rows as they move (lib/row-folds.ts).
  for (const one of outer) one.unit.dispatchEvent(new CustomEvent<Promise<void>>(ROWS_MOVING, { bubbles: true, detail: done }))
  const freeFold = (one: Fold): void => void (one.run?.cancel(), one.unit.style.removeProperty('overflow'), one.mark && delete one.mark.dataset[FOLDING])
  const settled = new Set<Group>()
  // A group of tiles its list has drawn anew without the ones that left: each that slid is let go, and where the list put
  // it is not where it was seen (a list drawn in two steps), it glides on from there.
  const settle = (group: Group): void => {
    settled.add(group)
    const seen = group.slides.map((one) => [one, one.unit.isConnected ? one.unit.getBoundingClientRect() : one.to] as const)
    for (const one of [...group.slides, ...group.fades]) one.run?.cancel()
    for (const [one, was] of seen) {
      const row = rowsNamed(new Set([one.id]))[0]
      if (!row) continue
      const unit = ownBox(row)
      const now = unit.getBoundingClientRect()
      const [dx, dy] = [was.left - now.left, was.top - now.top]
      if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) unit.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0px 0px' }], { duration: ROOM_MS, easing: ROOM_EASE, composite: 'add' })
    }
  }
  const watch = new MutationObserver(() => {
    for (const one of outer) if (!one.unit.isConnected && one.run?.playState !== 'idle') freeFold(one)
    for (const group of groups.values()) if (!settled.has(group) && group.fades.every((one) => !one.unit.isConnected)) settle(group)
    if (outer.every((one) => !one.unit.isConnected) && settled.size === groups.size) stop()
  })
  watch.observe(document.body, { childList: true, subtree: true })
  let giveUp: ReturnType<typeof setTimeout> | undefined
  const stop = (): void => (watch.disconnect(), clearTimeout(giveUp))
  // Opened again from where it is now, on the same clock: the rows under it glide down, the tiles back to their places.
  const reopen = (run: Animation | undefined, then: () => void): void => {
    if (!run || run.playState === 'idle') return
    run.reverse()
    void run.finished.then(then, () => undefined)
  }
  const stay = (names: string[]): void => {
    const back = new Set(names)
    for (const one of outer) if (back.has(one.id) && one.unit.isConnected) reopen(one.run, () => freeFold(one))
    for (const group of groups.values()) {
      if (settled.has(group) || !group.fades.some((one) => back.has(one.id))) continue
      settled.add(group)
      for (const one of [...group.fades, ...group.slides]) reopen(one.run, () => one.run?.cancel())
    }
  }
  return {
    done,
    back: () => (stop(), stay([...outer.map((one) => one.id), ...[...groups.values()].flatMap((group) => group.fades.map((one) => one.id))])),
    stay,
    // Not a wait for anything: only so a row whose list kept it after all (and said nothing) is never left folded.
    landed: () => void (giveUp ??= setTimeout(() => stay(ids), LATEST)),
    rest: ids.filter((id) => !found.has(id))
  }
}

/** The motions of rows coming back (`expectBack`) still running. */
const opening = new Set<Promise<unknown>>()
const ending = (run: Animation): void => {
  const end = run.finished.catch(() => undefined)
  opening.add(end)
  void end.then(() => opening.delete(end))
}
/**
 * Once the rows coming back have opened, as of the next frame (they are drawn in by then): what follows them, the
 * list's cursor moved to one or its page opened again, waits for this. Done at once, it laid the whole list out again
 * inside the glide, a 56 ms task on Today's tasks (gestures, 19 Dec), where ⌫'s write waits for its fold.
 */
export const backOpened = (): Promise<void> =>
  new Promise((done) => requestAnimationFrame(() => void Promise.all([...opening]).then(() => done())))

/**
 * Undo, the same backwards: told of rows about to come back (by their `data-id`), before the write. Each row opens out
 * from nothing, fading in, and the rows under it glide down as it opens; a tile fades in at its place while the tiles
 * after it glide on to theirs; however many come back together (a whole pick), in any list.
 */
export function expectBack(ids: string[]): void {
  if (still() || !ids.length) return
  const due = new Set(ids)
  // Where each thing on screen stands now: tiles making way for one coming back glide on from there.
  const before = new Map<string, DOMRect>()
  for (const row of document.querySelectorAll<HTMLElement>('[data-id]')) {
    if (row.closest(OUTSIDE) || before.has(row.dataset.id!)) continue
    const at = row.getBoundingClientRect()
    if (at.height && at.bottom > 0 && at.top < innerHeight) before.set(row.dataset.id!, at)
  }
  // Most a screen holds: what comes back past these is out of sight (a list of hundreds drawn again).
  let opened = 0
  const watch = new MutationObserver((changes) => {
    const back: HTMLElement[] = []
    for (const change of changes) for (const node of change.addedNodes) {
      if (!(node instanceof HTMLElement)) continue
      for (const row of node.matches('[data-id]') ? [node] : node.querySelectorAll<HTMLElement>('[data-id]'))
        if (due.has(row.dataset.id ?? '') && row.isConnected && !row.closest(OUTSIDE)) (due.delete(row.dataset.id!), back.push(row))
    }
    if (!back.length) return
    // Read first, every place, then written: the page is laid out once.
    const opening: { unit: HTMLElement; mark: HTMLElement | null; tall: number; own: number; pad: string; gap: number }[] = []
    const fading: HTMLElement[] = []
    const making: { unit: HTMLElement; dx: number; dy: number }[] = []
    for (const row of back) {
      if (opened++ >= 60) break
      const unit = ownBox(row)
      const tiles = tilesOf(unit)
      if (!tiles) {
        const mark = markOf(unit)
        opening.push({ unit, mark, tall: (mark ?? unit).offsetHeight, own: unit.offsetHeight, pad: getComputedStyle(unit).paddingBottom, gap: gapOf(unit) })
        continue
      }
      fading.push(unit)
      for (const tile of tiles) {
        const id = rowOfUnit(tile)
        const was = id ? before.get(id) : undefined
        if (!was || tile === unit || making.some((one) => one.unit === tile)) continue
        const now = (tile.matches('[data-id]') ? tile : tile.querySelector('[data-id]') ?? tile).getBoundingClientRect()
        if (Math.abs(was.left - now.left) > 0.5 || Math.abs(was.top - now.top) > 0.5) making.push({ unit: tile, dx: was.left - now.left, dy: was.top - now.top })
      }
    }
    for (const { unit, mark, tall, own, pad, gap } of opening) {
      if (mark) mark.dataset[FOLDING] = String(tall)
      unit.style.overflow = 'clip'
      const run = unit.animate([{ height: '0px', paddingBottom: '0px', opacity: 0, ...(gap && { marginBottom: `${-gap}px` }) }, { opacity: 0, offset: 0.3 }, { height: `${own}px`, paddingBottom: pad, opacity: 1 }], { duration: ROOM_MS, easing: ROOM_EASE })
      const free = (): void => void (unit.style.removeProperty('overflow'), mark && delete mark.dataset[FOLDING])
      void run.finished.then(free, free)
      ending(run)
    }
    for (const unit of fading) ending(unit.animate([{ opacity: 0, scale: '0.94' }, { opacity: 1, scale: '1' }], { duration: ROOM_MS, easing: ROOM_EASE }))
    for (const { unit, dx, dy } of making) ending(unit.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0px 0px' }], { duration: ROOM_MS, easing: ROOM_EASE, composite: 'add' }))
    if (!due.size) stop()
  })
  // Not a wait for anything: the page is not watched for ever for a row that came back somewhere out of sight.
  const giveUp = setTimeout(() => stop(), LATEST)
  const stop = (): void => (watch.disconnect(), clearTimeout(giveUp))
  watch.observe(document.body, { childList: true, subtree: true })
}

/**
 * Rows a move takes out of their place in the frame it is let go (haligtree.ts `landing`): each fades where it stood
 * while the rows after it close up, never simply gone (the owner, 16 Dec: "it first disappears"). Told before the move
 * is drawn, by what each row stands for (`data-id`, a sidebar row's `data-side-thing`); a row that stays where it is
 * (a list that still holds it, a move refused) is left be. Motion off or Reduce motion: simply gone, and the rows
 * simply there, as every room here (a copy fading over the row that jumped into its place read as two at once). One
 * carried off by hand left its slot empty as it was taken (`data-carried-from`): the slot closes, and no copy of it
 * stands there again with the row itself still on its way to the folder (22 Dec, a row with no name and the card still in the air).
 */
export function leaveFading(ids: string[]): void {
  if (still() || !ids.length) return
  const want = new Set(ids)
  const found = [...document.querySelectorAll<HTMLElement>('[data-id], [data-side-thing]')]
    .filter((one) => want.has(one.dataset.id ?? one.dataset.sideThing ?? '') && !one.closest('[data-split-card], [data-crumple]') && one.getClientRects().length)
  // The outermost of each: a list wraps its row's button in a box with the same name.
  const rows = found.filter((one) => !found.some((other) => other !== one && other.contains(one)))
  if (!rows.length) return
  const going = rows.map((row) => {
    const scroller = scrollerOf(row)
    // Beside what scrolls the list, not in it: what closes the room counts the rows in it, and a copy there would be one.
    const into = (scroller ?? row.parentElement)?.parentElement ?? document.body
    const taken = '[data-carried-from]'
    const emptied = row.matches(taken) || !!row.querySelector(taken) || !!row.closest(taken)
    const name = row.dataset.id ? `[data-id="${CSS.escape(row.dataset.id)}"]` : `[data-side-thing="${CSS.escape(row.dataset.sideThing ?? '')}"]`
    return { row, name, box: row.parentElement, into, place: row.getBoundingClientRect(), copy: emptied ? null : copyOf(row), room: keepRoom(row), shown: false }
  })
  for (const one of going) one.room?.close()
  const watch = new MutationObserver(() => {
    for (const one of going) {
      if (one.shown || one.row.isConnected) continue
      one.shown = true
      // Drawn afresh in the same place (a list that draws its rows anew): it never left.
      if (one.box?.isConnected && one.box.querySelector(one.name)) continue
      if (one.copy) show(one.copy, one.into, one.place)
    }
    if (going.every((one) => one.shown)) stop()
  })
  // Not a wait for anything: only so the page is not watched for ever for rows that stayed.
  const giveUp = setTimeout(() => stop(), LATEST)
  const stop = (): void => (watch.disconnect(), clearTimeout(giveUp))
  watch.observe(document.body, { childList: true, subtree: true })
}

/** A row's look, with nothing that names it: no list, test or carry finds it as the row. */
function copyOf(row: HTMLElement): HTMLElement {
  const copy = row.cloneNode(true) as HTMLElement
  for (const one of [copy, ...copy.querySelectorAll<HTMLElement>('*')])
    for (const name of [...one.getAttributeNames()]) if (name === 'id' || name.startsWith('data-') || name.startsWith('aria-')) one.removeAttribute(name)
  const style = getComputedStyle(row)
  Object.assign(copy.style, { color: style.color, font: faceOf(row), letterSpacing: style.letterSpacing, margin: '0', transform: 'none', translate: 'none', transition: 'none' })
  copy.setAttribute('data-crumple', '')
  copy.setAttribute('aria-hidden', 'true')
  copy.inert = true
  return copy
}

/** The copy where the row stood, on top, fading out on the rows' clock, then gone. */
function show(copy: HTMLElement, into: HTMLElement, place: DOMRect): void {
  Object.assign(copy.style, { position: 'fixed', left: `${place.left}px`, top: `${place.top}px`, width: `${place.width}px`, height: `${place.height}px`, zIndex: '5', pointerEvents: 'none', boxSizing: 'border-box' })
  into.appendChild(copy)
  // Inside a box that moves or is filtered, fixed is laid out from that box: set back by however far it is off.
  const now = copy.getBoundingClientRect()
  if (Math.abs(now.left - place.left) > 0.5 || Math.abs(now.top - place.top) > 0.5) Object.assign(copy.style, { left: `${2 * place.left - now.left}px`, top: `${2 * place.top - now.top}px` })
  copy.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ROOM_MS, easing: ROOM_EASE, fill: 'forwards' }).finished.then(() => copy.remove(), () => copy.remove())
}
