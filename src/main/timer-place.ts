import { NOTCH } from './notch-place.ts'

/**
 * Where the session timer sits: floating free, in the Mac's notch, or at the top of the strip at the screen's edge
 * (index.ts keeps it, timer-shell.tsx draws each). `notch` and `notchWidth` are the Mac's notch as it says it, 0 for none.
 */
export type TimerWhere = 'free' | 'notch' | 'strip'
export type TimerPlace = { where: TimerWhere; notch: number; notchWidth: number }
type Box = { x: number; y: number; width: number; height: number }

/** How near the top of the screen, and the notch's middle, the hand drops it into the notch. */
const INTO = { down: 44, aside: 150 }
/** How far above or under the strip still counts as beside it. */
const NEAR = 24

/**
 * Where a timer carried by the hand would go if it were let go now: into the Mac's notch with the pointer at it, onto the
 * strip once its own edge has reached it, anywhere along it, else where it is: above and under the strip the screen's
 * edge is still a place to leave it floating.
 */
export function timerDrop(hand: { x: number; y: number }, pill: Box, notch: { middle: number; top: number } | null, strip: { side: 'left' | 'right'; area: Box; top: number; bottom: number } | null): TimerWhere {
  if (notch && hand.y - notch.top < INTO.down && hand.y >= notch.top && Math.abs(hand.x - notch.middle) < INTO.aside) return 'notch'
  if (strip && hand.x >= strip.area.x && hand.x <= strip.area.x + strip.area.width) {
    const reaches = strip.side === 'right' ? pill.x + pill.width > strip.area.x + strip.area.width - NOTCH.wide : pill.x < strip.area.x + NOTCH.wide
    if (reaches && pill.y + pill.height > strip.top - NEAR && pill.y < strip.bottom + NEAR) return 'strip'
  }
  return 'free'
}
