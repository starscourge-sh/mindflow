import { afterLayout } from './after-layout'
import { glides } from './motion'

/**
 * Brings a row into its list's view the way a reader's sidebar follows the page: an eased glide,
 * never a snap. A row already in view moves nothing. A new row while gliding (pages turning fast)
 * bends the same glide toward it from where the list is now. The list is the person's: a wheel, a
 * press or a key on it stops the glide at once, and so does any scroll of it the glide did not make. With motion off or Reduce motion on, it goes
 * straight there.
 */

type Glide = { row: HTMLElement; centre: boolean; at: number; frame: number; stop: () => void }
const gliding = new WeakMap<HTMLElement, Glide>()

/** How quickly the gap closes: about two thirds of it each 90ms, settled in about a third of a second. */
const PACE = 90
/** Past this many views away, the glide starts this far short: the list never streams pages of rows past. */
const FAR = 1.5

/**
 * The list holding the row: the nearest box made to scroll, whether or not it has more than it shows just now. A list
 * that all fits has the row in view already, so nothing moves. Passed over for the next box that did scroll, a short
 * outline (the contents rail, set beside a note inside the note's own scroller) moved the note instead, toward the
 * outline's lit heading: a glide that never arrived, as the rail moved with the note, and that kept pulling the note
 * away from wherever the person, a link or a jump had just put it (windows-walk, 19 Dec: “The Turn” brought to the
 * middle of “Start here” and carried off the top 300 ms later).
 */
const listOf = (row: HTMLElement): HTMLElement | null => {
  for (let at = row.parentElement; at; at = at.parentElement) {
    const flow = getComputedStyle(at).overflowY
    if (flow === 'auto' || flow === 'scroll') return at
  }
  return null
}

/** How far the row's top stands below the list's top edge, as seen. */
const seenAt = (list: HTMLElement, row: HTMLElement): number => row.getBoundingClientRect().top - list.getBoundingClientRect().top

/**
 * Where the list's top must be for the row to show whole, the least move from now; read from the
 * row's place as it is now, so rows above it growing as they draw never send the glide astray.
 */
const wanted = (list: HTMLElement, row: HTMLElement, margin: number, centre = false): number => {
  const box = list.getBoundingClientRect()
  const it = row.getBoundingClientRect()
  const top = it.top - box.top
  const bottom = it.bottom - box.top
  let move = 0
  // Centred: the row's middle on the list's middle, as near as the list's ends allow.
  if (centre) move = (top + bottom) / 2 - list.clientHeight / 2
  else if (top < margin) move = top - margin
  else if (bottom > list.clientHeight - margin) move = Math.min(top - margin, bottom - list.clientHeight + margin)
  return Math.max(0, Math.min(list.scrollHeight - list.clientHeight, Math.round(list.scrollTop + move)))
}

/** `centre` keeps the row in the list's middle rather than only in view: the PDF rail's current page (pdf-rail.tsx). */
export function glideIntoView(row: HTMLElement | null | undefined, options: { jump?: boolean; margin?: number; centre?: boolean } = {}): void {
  // Where the row and its list are, read once the page is laid out, never while it is still being built (lib/after-layout.ts).
  if (row) afterLayout(row, () => glideNow(row, options))
}

function glideNow(row: HTMLElement, { jump = false, margin = 8, centre = false }: { jump?: boolean; margin?: number; centre?: boolean }): void {
  if (!row.isConnected) return
  const list = listOf(row)
  if (!list) return
  const glide = gliding.get(list)
  if (glide) return void ((glide.row = row), (glide.centre = centre))
  const target = wanted(list, row, margin, centre)
  if (target === list.scrollTop) return
  if (jump || !glides()) return void (list.scrollTop = target)
  const far = FAR * list.clientHeight
  if (Math.abs(target - list.scrollTop) > far) list.scrollTop = target - Math.sign(target - list.scrollTop) * far
  // Where the row was seen after the glide's last step: a scroll that moved it by as much as the list moved was
  // someone else's (a jump, a link, the keys), never the list keeping its view still.
  let seen = seenAt(list, row)
  const own: Glide = {
    row,
    centre,
    at: list.scrollTop,
    frame: 0,
    stop: () => {
      cancelAnimationFrame(own.frame)
      for (const way of HANDS) list.removeEventListener(way, own.stop)
      if (gliding.get(list) === own) gliding.delete(list)
    },
  }
  gliding.set(list, own)
  // The person's hand on the list wins.
  for (const way of HANDS) list.addEventListener(way, own.stop, { passive: true })
  let then = performance.now()
  const step = (now: number): void => {
    if (!own.row.isConnected) return own.stop()
    // The list moved under the glide. Rows above drawn taller, the browser keeping the view still: the row stands
    // where it was seen, and the glide carries on from there. Anything else that scrolled the list (a jump to a line,
    // a link to a heading, the page brought to a place, keys) moved the row with it: that scroll is the last word,
    // and the glide stops there, never pulling the list back from it.
    const moved = list.scrollTop - own.at
    if (Math.abs(moved) > 1.5) {
      if (Math.abs(seenAt(list, own.row) - seen + moved) < 1.5) return own.stop()
      own.at = list.scrollTop
    }
    const goal = wanted(list, own.row, margin, own.centre) - list.scrollTop + own.at
    own.at += (goal - own.at) * (1 - Math.exp(-(now - then) / PACE))
    then = now
    if (Math.abs(goal - own.at) < 0.5) own.at = goal
    list.scrollTop = own.at
    seen = seenAt(list, own.row)
    if (own.at === goal) return own.stop()
    own.frame = requestAnimationFrame(step)
  }
  own.frame = requestAnimationFrame(step)
}

const HANDS = ['wheel', 'pointerdown', 'keydown'] as const
