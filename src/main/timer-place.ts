import { NOTCH } from './notch-place'

/**
 * Where the session timer sits: floating free, in the Mac's notch, or at the top of the strip at the screen's edge
 * (index.ts keeps it, timer-shell.tsx draws each). `notch` and `notchWidth` are the Mac's notch as it says it, 0 for none.
 */
export type TimerWhere = 'free' | 'notch' | 'strip'
export type TimerPlace = { where: TimerWhere; notch: number; notchWidth: number }
type Box = { x: number; y: number; width: number; height: number }

/** How near the top of the screen, and the notch's middle, the hand drops it into the notch. */
const INTO = { down: 44, aside: 150 }

/**
 * Where a timer carried by the hand would go if it were let go now: into the Mac's notch with the pointer at it, onto the
 * strip once its own edge has reached it, level with it or not (the strip has one place for it), else where it is.
 */
export function timerDrop(hand: { x: number; y: number }, pill: Box, notch: { middle: number; top: number } | null, strip: { side: 'left' | 'right'; area: Box } | null): TimerWhere {
  if (notch && hand.y - notch.top < INTO.down && hand.y >= notch.top && Math.abs(hand.x - notch.middle) < INTO.aside) return 'notch'
  if (strip && hand.x >= strip.area.x && hand.x <= strip.area.x + strip.area.width && hand.y >= strip.area.y - 40 && hand.y <= strip.area.y + strip.area.height + 40) {
    const reach = strip.side === 'right' ? pill.x + pill.width > strip.area.x + strip.area.width - NOTCH.wide : pill.x < strip.area.x + NOTCH.wide
    if (reach) return 'strip'
  }
  return 'free'
}
