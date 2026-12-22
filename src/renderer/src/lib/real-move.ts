/**
 * Whether a mouse event came from the hand moving, or only from the page
 * changing under a hand at rest.
 *
 * Chromium fires mouseover and mousemove at a still pointer whenever new
 * content appears under it: ⌘K opening, a list filling in, a scroll. A list
 * that picks its row on hover then hands the choice to whatever row happens to
 * sit under the resting cursor, and keeps pulling it back there. Raycast and
 * cmdk let hover choose only once the pointer really moves, and so does every
 * list here: an event counts only if it is somewhere else than the last one of
 * its kind.
 */

type Seen = { x: number; y: number; event: Event; moved: boolean }
const last: Record<string, Seen> = {}

const note = (event: MouseEvent): void => {
  const was = last[event.type]
  last[event.type] = {
    x: event.clientX,
    y: event.clientY,
    event,
    moved: !!was && (was.x !== event.clientX || was.y !== event.clientY)
  }
}

if (typeof window !== 'undefined') {
  // Capture on the window, so it is noted before any list hears of it.
  for (const type of ['pointermove', 'mousemove']) window.addEventListener(type, note as EventListener, { capture: true, passive: true })
}

/** True when this mousemove or pointermove moved the pointer. */
export function realMove(event: Event | { nativeEvent: Event }): boolean {
  const native = 'nativeEvent' in event ? event.nativeEvent : event
  const seen = last[native.type]
  return seen?.event === native ? seen.moved : true
}

type Pointer = { nativeEvent: Event; clientX: number; clientY: number; preventDefault: () => void }

/**
 * For every Radix menu row, its pointer handlers: `{...onlyRealPointer(props)}` after its props. Radix leaves the
 * highlight and the focus alone once the event is prevented, so a pointer at rest neither takes a row nor leaves one.
 * Nothing left it: the page changed under it. A shelf book turned out beside it; or, by keys, a menu opened from
 * "Look" › "Pictures' palette" over the resting pointer, and Radix answered the leave by taking the focus back to the
 * first menu, which shut the two after it (22 Dec).
 */
export function onlyRealPointer<Move extends Pointer, Leave extends Pointer>(own: { onPointerMove?: (event: Move) => void; onPointerLeave?: (event: Leave) => void }): { onPointerMove: (event: Move) => void; onPointerLeave: (event: Leave) => void } {
  return {
    onPointerMove: (event) => {
      own.onPointerMove?.(event)
      if (!realMove(event)) event.preventDefault()
    },
    onPointerLeave: (event) => {
      own.onPointerLeave?.(event)
      const seen = last.pointermove
      if (seen && seen.x === event.clientX && seen.y === event.clientY) event.preventDefault()
    }
  }
}

/**
 * For a cmdk row, whose own pointermove handler cannot be wrapped: stopped on
 * the way down, a still pointer's event never reaches it.
 */
export function stopStillMoves(event: { nativeEvent: Event; stopPropagation: () => void }): void {
  if (!realMove(event)) event.stopPropagation()
}

/**
 * Where the last right click (or control-click) went down. A right click opens
 * its menu as the button goes down, so the menu can open under the pointer
 * (pushed up off the window's foot); Radix picks a row the pointer is let go
 * on, and the very release of that right click ticked "Done".
 */
let rightPress: { x: number; y: number } | null = null
if (typeof window !== 'undefined') window.addEventListener('pointerdown', (event) => void (rightPress = event.button === 2 || (event.button === 0 && event.ctrlKey) ? { x: event.clientX, y: event.clientY } : null), { capture: true, passive: true })

/**
 * For a Radix menu row's `onPointerUp`: the release of the right click that opened the menu picks nothing where
 * it went down. Pressed, carried onto a line and let go there, as a Mac menu allows, it still picks that line.
 */
export function notTheOpeningRelease<E extends { clientX: number; clientY: number; preventDefault: () => void }>(own?: (event: E) => void): (event: E) => void {
  return (event) => {
    own?.(event)
    if (rightPress && Math.hypot(event.clientX - rightPress.x, event.clientY - rightPress.y) < 6) event.preventDefault()
  }
}
