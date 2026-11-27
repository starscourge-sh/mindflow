import { performance } from 'node:perf_hooks'
import { screen, type BrowserWindow } from 'electron'
import { buttonDown } from './haptic'

/**
 * When a window dragged by hand has been let go.
 *
 * On a Mac, Electron sends 'move' at every step of a drag (the same event as
 * 'moved' there) and nothing when the drag ends. Settling a sticky on 'moved'
 * therefore snapped it, set it down and saved it on every step, while the Mac
 * was still moving it under your hand: it jumped and shook.
 *
 * So each step comes from the window's own 'move', and the drop waits until
 * the window has stood still for a moment, then asks whether the button is up
 * (NSEvent's pressedMouseButtons, read in the app itself: native/haptic.mm).
 * Held still with the button down, it asks again a little later; nothing is
 * asked while the window moves. A window held against the menu bar stops
 * while the pointer goes on, so only the button says it was let go. When the
 * Mac cannot say, the pointer gone from the spot it held the window by, or a
 * while without moving, is taken as let go. Elsewhere 'moved' comes once, at
 * the end, and only that lets go: no watch starts as the drag does.
 *
 * Why not a mouse-up event: a window carried by its draggable region is moved
 * by the Mac's window server, which keeps the button's release to itself, so
 * the app's own event monitors never hear it; a system-wide event tap would,
 * but needs the Input Monitoring permission, too much to ask for a sticky.
 */
const watching = new WeakMap<BrowserWindow, () => void>()
const grips = new WeakMap<BrowserWindow, { x: number; y: number }>()

/** Where the pointer holds the window, from its top left: said as the drag starts ('will-move'). */
export function grab(win: BrowserWindow): void {
  const p = screen.getCursorScreenPoint()
  const b = win.getBounds()
  grips.set(win, { x: p.x - b.x, y: p.y - b.y })
}

/** Still this long after its last step, the window is asked about; held still with the button down, this often again. */
const STILL = 60
const HELD = 120

/** `done` once the hand has let `win` go, and `step` at each place it is carried to on the way; asked again mid-drag it keeps the one watch. */
export function whenLetGo(win: BrowserWindow, done: () => void, step?: (at: Electron.Rectangle) => void): void {
  if (process.platform !== 'darwin') return done()
  if (watching.has(win)) return
  if (!grips.has(win)) grab(win)
  let last = win.getBounds()
  let since = performance.now()
  let timer: ReturnType<typeof setTimeout> | undefined
  const stop = (): void => {
    clearTimeout(timer)
    win.off('move', moved)
    win.off('moved', moved)
    watching.delete(win)
    grips.delete(win)
  }
  const finish = (): void => (stop(), done())
  const look = (): void => {
    if (win.isDestroyed()) return stop()
    const at = win.getBounds()
    if (at.x !== last.x || at.y !== last.y) return moved()
    const down = buttonDown()
    if (down === false) return finish()
    if (down === null) {
      // Could not ask: the pointer off its grip, or a while without moving, is taken as let go.
      const grip = grips.get(win) ?? { x: 0, y: 0 }
      const p = screen.getCursorScreenPoint()
      const off = Math.abs(p.x - at.x - grip.x) > 2 || Math.abs(p.y - at.y - grip.y) > 2
      if (off || performance.now() - since > 400) return finish()
    }
    timer = setTimeout(look, HELD)
  }
  function moved(): void {
    if (win.isDestroyed()) return stop()
    const b = win.getBounds()
    if (b.x !== last.x || b.y !== last.y) ((last = b), (since = performance.now()), step?.(b))
    clearTimeout(timer)
    timer = setTimeout(look, STILL)
  }
  // Both: a Mac says each step as either, and a test run's parked window moves without saying 'move' at all, so the
  // look below also reads the place itself whenever it comes round.
  win.on('move', moved)
  win.on('moved', moved)
  timer = setTimeout(look, STILL)
  watching.set(win, stop)
}
