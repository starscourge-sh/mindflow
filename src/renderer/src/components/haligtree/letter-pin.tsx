import { useEffect, useId, useRef } from 'react'
import { motion, type Transition } from 'motion/react'

import { still as calmNow } from '@/lib/motion'
import { FLOWN, W as CARD_W } from './postcard'

/**
 * Where the plane's run ends, from the day's point on the line: its nose at the pin's needle, from where it goes into the
 * pin and is gone (the owner, 18 Dec: "plan should disappear into pin"). `em` is the card's.
 */
export const RESTS = (em: number): [number, number] => [-(CARD_W / 2) * FLOWN * em, -0.9 * em]
/** Pins sent from one digest all go in at its day: each after the first a little to one side, then the other. */
export const nudgeOf = (n: number): number => (n === 0 ? 0 : (n % 2 ? -1 : 1) * Math.ceil(n / 2) * 0.75)

/**
 * One pin's drawing, in its own units: the needle's tip is 0,0, where it goes into the paper; 1 unit is this many em. A
 * real map pin's size beside the day it marks, its head as large as the words under it (the owner, 18 Dec: "dont like the
 * fact that the pin is so tine").
 */
const PIN_U = 0.1
/** It leans this far from upright, toward the top right, away from the plane resting short of it. */
const PIN_LEAN = 24
/** The head's middle, from the tip, as it stands pushed home; and how far the press takes it down the needle. */
const PIN_HEAD = [25 * Math.sin((PIN_LEAN * Math.PI) / 180), -25 * Math.cos((PIN_LEAN * Math.PI) / 180)] as const
const PIN_PRESS = 2.4
/** Along the needle, toward the tip, `by` units. */
const toTip = (by: number): [number, number] => [-Math.sin((PIN_LEAN * Math.PI) / 180) * by, Math.cos((PIN_LEAN * Math.PI) / 180) * by]

/**
 * A pin leans a little away from the pointer as it comes near, and springs back when it goes: the needle stays where it
 * went in, its head keeps to the side it was pushed to until the pointer has gone right past it. One listener for every pin.
 */
type Leaning = { pin: HTMLElement; shade: HTMLElement; tip: HTMLElement; /** Where its tip is in the window and how long it is, read as the pointer comes. */ x: number; y: number; long: number; turn: number; speed: number }
const pins = new Set<Leaning>()
const [NEAR, MOST] = [84, 17]
/** The head's middle, from the tip, for a pin turned `turn` from how it stands: 1 long. */
const headAt = (turn: number): [number, number] => [Math.sin(((PIN_LEAN + turn) * Math.PI) / 180), -Math.cos(((PIN_LEAN + turn) * Math.PI) / 180)]
let hand: [number, number] | null = null
let [turning, last, measured] = [0, 0, false]
function lean(now: number): void {
  const dt = Math.min(0.034, (now - last) / 1000 || 0.016)
  last = now
  let busy = false
  for (const one of pins) {
    const [rx, ry] = headAt(0)
    const far = hand ? Math.hypot(hand[0] - one.x - rx * one.long, hand[1] - one.y - ry * one.long) : Infinity
    const k = Math.max(0, 1 - far / NEAR)
    const want = hand && k ? (one.x + headAt(one.turn)[0] * one.long >= hand[0] ? 1 : -1) * MOST * k * (2 - k) : 0
    one.speed += (210 * (want - one.turn) - 17 * one.speed) * dt
    one.turn += one.speed * dt
    if (Math.abs(want - one.turn) < 0.02 && Math.abs(one.speed) < 0.05) (one.turn = want, one.speed = 0)
    else busy = true
    one.pin.style.transform = one.turn ? `rotate(${one.turn.toFixed(3)}deg)` : ''
    // The shadow's tip stays under the needle's; its head goes as far to the side as the pin's own does.
    one.shade.style.transform = one.turn ? `matrix(1, 0, ${((25 * (headAt(one.turn)[0] - rx)) / (PIN_HEAD[1] + 13)).toFixed(4)}, 1, 0, 0)` : ''
  }
  turning = busy ? requestAnimationFrame(lean) : 0
}
const measure = (): void => {
  measured = true
  for (const one of pins) {
    const { x, y } = one.tip.getBoundingClientRect()
    Object.assign(one, { x, y, long: 25 * PIN_U * parseFloat(getComputedStyle(one.tip).fontSize) })
  }
}
const move = (event: PointerEvent): void => {
  hand = event.type === 'pointermove' && event.pointerType === 'mouse' ? [event.clientX, event.clientY] : null
  // Read as it sets off, never while it swings: a side bar opened moves the line with no scroll to tell of it.
  if (!turning || !measured) measure()
  if (!turning) (last = performance.now(), turning = requestAnimationFrame(lean))
}
/** The page has moved under the pointer: where they are is read again at its next move. */
const moved = (): void => void (measured = false)
const hear = (how: 'addEventListener' | 'removeEventListener'): void => {
  for (const type of ['pointermove', 'pointerout'] as const) window[how](type, move as EventListener, { capture: true, passive: true })
  for (const type of ['scroll', 'resize'] as const) window[how](type, moved, { capture: true, passive: true })
}
function useLean(on: boolean): { tip: React.RefObject<HTMLSpanElement | null>; pin: React.RefObject<HTMLDivElement | null>; shade: React.RefObject<HTMLDivElement | null> } {
  const tip = useRef<HTMLSpanElement>(null), pin = useRef<HTMLDivElement>(null), shade = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!on) return
    const one: Leaning = { pin: pin.current!, shade: shade.current!, tip: tip.current!, x: 0, y: 0, long: 1, turn: 0, speed: 0 }
    if (!pins.size) hear('addEventListener')
    pins.add(one)
    // One more pin, or one fewer, and the line they stand on may have moved.
    measured = false
    return () => {
      pins.delete(one)
      if (pins.size) return
      hear('removeEventListener')
      cancelAnimationFrame(turning)
      turning = 0
    }
  }, [on])
  return { tip, pin, shade }
}

/**
 * A map pin in the paper, drawn while looking at one (the owner, 17 Dec: "make sure the pin looks more realistic than the
 * last one"; the last was a flat red map marker): a glass-bead head lit from the top left as the page is, with its bright
 * spot, a darker rim and a little warm light thrown back up from the paper; a short steel needle going in at a lean; and
 * its shadow on the paper, the needle's from the tip out to the head's soft round one, down and to the right as the
 * plane's falls. It comes down from above, larger and its shadow wide and soft, meets the paper, and is pushed in with a
 * small press: the head goes down the needle and its shadow draws in under it. `still`: simply in.
 */
export function LetterPin({ day, at, nudge = 0, delay = 0, still: calm }: { day: string; at: string; /** Ems to one side of the day's point. */ nudge?: number; /** Seconds until it comes down. */ delay?: number; still: boolean }): React.JSX.Element {
  const raw = useId().replace(/[^a-zA-Z0-9]/g, '')
  const id = (name: string): string => `pin-${raw}-${name}`
  const box = { position: 'absolute', left: `${-14 * PIN_U}em`, top: `${-36 * PIN_U}em`, width: `${48 * PIN_U}em`, height: `${40 * PIN_U}em`, overflow: 'visible' } as const
  const [hx, hy] = PIN_HEAD
  const [px, py] = toTip(PIN_PRESS)
  const [ox, oy] = toTip(PIN_PRESS * 1.3)
  // Its shadow: the head stands about 22 units over the paper; each unit of height throws it 0.34 right and 0.6 down.
  const [sx, sy] = [hx + 7.3, hy + 13]
  const time: Transition = { delay, duration: 0.8, times: [0, 0.55, 0.74, 1], ease: ['easeIn', 'easeOut', 'easeInOut'] }
  const go = calm ? false : undefined
  const { tip, pin, shade } = useLean(!calmNow())
  return (
    <span ref={tip} aria-hidden data-wrap-letter-pin data-day={day} className="pointer-events-none absolute size-0" style={{ left: `calc(${at} + ${nudge}em)`, top: 0 }}>
      <div ref={shade} className="absolute size-0" style={{ left: 0, top: 0, transformOrigin: '0 0' }}>
      <motion.svg viewBox="-14 -36 48 40" style={box} initial={go ?? { opacity: 0, x: '0.6em', y: '0.9em', filter: 'blur(3px)' }} animate={{ opacity: [0, 0.7, 1, 1], x: ['0.6em', '0em', '0em', '0em'], y: ['0.9em', '0em', '0em', '0em'], filter: ['blur(3px)', 'blur(0px)', 'blur(0px)', 'blur(0px)'] }} transition={time}>
        <defs>
          <filter id={id('soft')} x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="1" /></filter>
          <filter id={id('fine')} x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="0.5" /></filter>
        </defs>
        <g fill="rgb(28 16 6)">
          <line x1="0" y1="0" x2={sx + px * 1.6} y2={sy + py * 1.6} stroke="rgb(28 16 6)" strokeOpacity="0.32" strokeWidth="1.1" strokeLinecap="round" filter={`url(#${id('fine')})`} />
          <motion.ellipse cx={sx} cy={sy} rx="5.8" ry="5" opacity="0.3" filter={`url(#${id('soft')})`} initial={go ?? { x: 0, y: 0 }} animate={{ x: [0, 0, ox * 1.6, px * 1.6], y: [0, 0, oy * 1.6, py * 1.6] }} transition={time} />
          {/* Where it went in: the paper a touch darker round the needle. */}
          <motion.ellipse cx="0.3" cy="0.3" rx="1.6" ry="1.1" filter={`url(#${id('fine')})`} initial={go ?? { opacity: 0 }} animate={{ opacity: [0, 0, 0.45, 0.4] }} transition={time} />
        </g>
      </motion.svg>
      </div>
      <motion.div className="absolute size-0" style={{ left: 0, top: 0, transformOrigin: '0 0' }} initial={go ?? { scale: 1.22, opacity: 0 }} animate={{ scale: [1.22, 1, 1, 1], opacity: [0, 1, 1, 1] }} transition={time}>
        <div ref={pin} className="absolute size-0" style={{ left: 0, top: 0, transformOrigin: '0 0' }}>
        <svg viewBox="-14 -36 48 40" style={box}>
          <defs>
            <radialGradient id={id('lit')} cx="0.34" cy="0.3" r="0.75"><stop offset="0" stopColor="#fff" stopOpacity="0.55" /><stop offset="0.35" stopColor="#fff" stopOpacity="0.08" /><stop offset="0.6" stopColor="#fff" stopOpacity="0" /></radialGradient>
            <radialGradient id={id('rim')} cx="0.4" cy="0.36" r="0.7"><stop offset="0.55" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity="0.45" /></radialGradient>
            <radialGradient id={id('back')} cx="0.62" cy="0.82" r="0.4"><stop offset="0" style={{ stopColor: 'var(--wp-page, #f7f2e7)' }} stopOpacity="0.3" /><stop offset="1" style={{ stopColor: 'var(--wp-page, #f7f2e7)' }} stopOpacity="0" /></radialGradient>
            {/* Steel has no colour of the page's: bright on the side to the light, dark on the far one. */}
            <linearGradient id={id('steel')} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#eef0f2" /><stop offset="0.45" stopColor="#a7adb4" /><stop offset="1" stopColor="#5c6168" /></linearGradient>
            <filter id={id('glint')} x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="0.5" /></filter>
          </defs>
          <path d="M-0.25 0 L0.25 0 L0.8 -19 L-0.8 -19 Z" fill={`url(#${id('steel')})`} transform={`rotate(${PIN_LEAN})`} />
          <motion.g initial={go ?? { x: 0, y: 0 }} animate={{ x: [0, 0, ox, px], y: [0, 0, oy, py] }} transition={time}>
            <g transform={`translate(${hx.toFixed(2)} ${hy.toFixed(2)})`}>
              <circle data-pin-head r="7" style={{ fill: 'var(--wp-red, #9c3a2a)' }} />
              <circle r="7" fill={`url(#${id('rim')})`} />
              <circle r="7" fill={`url(#${id('lit')})`} />
              <circle r="7" fill={`url(#${id('back')})`} />
              <ellipse cx="-2.6" cy="-3" rx="1.7" ry="1.2" fill="#fff" opacity="0.85" transform="rotate(-35 -2.6 -3)" filter={`url(#${id('glint')})`} />
            </g>
          </motion.g>
        </svg>
        </div>
      </motion.div>
    </span>
  )
}
