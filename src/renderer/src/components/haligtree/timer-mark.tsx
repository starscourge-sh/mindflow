import { memo } from 'react'
import { SAT_INK, SAT_SCARF, STRIP_INK, STRIP_SCARF, type BarStyle } from './progress-bar'

/** What the timer is drawn as: a ring of ticks, or one of Settings' progress bars. */
export type TimerMark = 'ring' | BarStyle
/** As Settings has it (“Your timer is drawn as”): not chosen, your own bar, and the ring while that is the plain line. */
export const markOf = (settings: { timerMark?: 'ring' | 'bar' | null; progressBars: BarStyle } | null): TimerMark =>
  !settings || settings.timerMark === 'ring' || (!settings.timerMark && settings.progressBars === 'line') ? 'ring' : settings.progressBars

/**
 * Each progress bar of Settings bent into a circle, so the small timer and the open one are the same thing: the
 * lightsaber's blade runs round from its hilt until the tip reaches the pommel, the dinosaur runs on the spot while the
 * ground closes under it. Drawn on a 40 by 40 grid. `bold` is for the pill and the Mac's notch, where it is 22 points
 * across. `share` is how much of the time is gone; its colour is the timer's own (timer.css, --timer-lit and --timer-blade).
 */
const point = (angle: number, r: number): string => {
  const a = (angle * Math.PI) / 180
  return `${(20 + r * Math.sin(a)).toFixed(2)} ${(20 - r * Math.cos(a)).toFixed(2)}`
}
/** An arc at this radius from one angle round to another, both from the top, clockwise. */
const turn = (r: number, from: number, to: number): string => `M${point(from, r)}A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${point(to, r)}`
const spoke = (angle: number, from: number, to: number): string => `M${point(angle, from)}L${point(angle, to)}`

/** A tick for each stretch of the time: those gone lit, the one it is in now in the ink. */
export const Ticks = memo(function Ticks({ n, lit, outer, inner }: { n: number; lit: number; outer: number; inner: number }): React.JSX.Element {
  return <>{Array.from({ length: n }, (_, at) => (
    <path key={at} data-tick={at < lit ? 'gone' : at === lit ? 'now' : undefined} d={spoke(((at + 0.5) / n) * 360, outer, inner)} />
  ))}</>
})

/** How many ticks a length is drawn as: one a minute, twenty for one under ten minutes, never more than there is room for. */
export const ticksOf = (ms: number | null, most: number): number => {
  const minutes = ms === null ? 60 : Math.round(ms / 60_000)
  return Math.min(most, minutes < 10 ? 20 : minutes)
}

const Saber = ({ bold }: { bold: boolean }): React.JSX.Element => {
  const r = bold ? 15.2 : 16.6, half = bold ? 33 : 25, w = bold ? 7.4 : 5, tip = bold ? 9 : 6
  const blade = turn(r, half - 3, 360 - half + 2)
  const metal = (at: number, ink: string, wide: number, from = -half, to = half): React.JSX.Element => <path fill="none" d={turn(at, from, to)} stroke={ink} strokeWidth={wide} />
  return (
    <>
      <path data-way d={turn(r, half, 360 - half)} strokeWidth={bold ? 1.8 : 1} />
      <path data-arc="glow" pathLength={100} d={blade} strokeWidth={w * 1.5} />
      <path data-arc="blade" pathLength={100} d={blade} strokeWidth={w * 0.74} />
      <path data-arc="core" pathLength={100} d={blade} strokeWidth={w * 0.4} />
      {/* The hilt: its steel in four turns of light, its grip's ribs, the emitter, the pommel and the button. */}
      {metal(r, '#6d747d', w)}{metal(r + w * 0.2, '#c9cfd6', w * 0.36)}{metal(r + w * 0.33, '#f4f6f8', w * 0.1)}{metal(r - w * 0.36, '#3b4047', w * 0.28)}
      {(bold ? [7.5, 16.5] : [5, 11, 17]).map((at) => <path key={at} fill="none" d={spoke(at - half, r - w * 0.5, r + w * 0.5)} stroke="#1c2026" strokeWidth={bold ? 1.9 : 1.05} />)}
      {metal(r, '#2a2e34', w * 1.16, half - tip, half)}{metal(r + w * 0.28, '#9aa2ab', w * 0.16, half - tip, half)}{metal(r, '#2a2e34', w * 1.16, -half - 1, -half + (bold ? 3 : 2))}
      <path fill="none" d={`M${point(6, r)}h.01`} stroke="#e0452e" strokeWidth={bold ? 2.5 : 1.7} strokeLinecap="round" />
    </>
  )
}

const Dino = ({ bold, done }: { bold: boolean; done: boolean }): React.JSX.Element => {
  const r = bold ? 11 : 13, y = bold ? 27.5 : 20, k = bold ? 1.12 : 0.56, w = bold ? 2.8 : 1.6
  const round = `M20 ${y - r}A${r} ${r} 0 1 1 19.98 ${y - r}`
  // Two poses of its run laid one on the other, seen in turn (timer.css); sat down once the time is up.
  const pose = (which: string, from: number, ink: string, scarf: string): React.JSX.Element => (
    <svg key={which} data-pose={which} x={20 - 8 * k} y={y - r - w / 2 - 12.7 * k} width={16 * k} height={13 * k} viewBox={`${from} 0 16 13`} shapeRendering="crispEdges">
      <path d={ink} fill="currentColor" /><path d={scarf} fill="var(--tt-color-text-red)" />
    </svg>
  )
  return (
    <>
      <path data-way d={round} strokeWidth={w} />
      <path data-arc="line" pathLength={100} d={round} strokeWidth={w} />
      {done ? pose('sat', 0, SAT_INK, SAT_SCARF) : [pose('one', 0, STRIP_INK, STRIP_SCARF), pose('two', 32, STRIP_INK, STRIP_SCARF)]}
    </>
  )
}

const Line = ({ bold, thick }: { bold: boolean; thick: boolean }): React.JSX.Element => {
  const d = turn(bold ? 15 : 17, 0, 359.9), w = (bold ? 3.6 : 2.2) + (thick ? 1.4 : 0)
  return <><path data-way d={d} strokeWidth={w} /><path data-arc="line" pathLength={100} d={d} strokeWidth={w} /></>
}

export const BentMark = memo(function BentMark({ kind, share, ms = null, bold = false, moving = true, className = '' }: {
  kind: TimerMark
  share: number
  /** The whole length, for a ring's ticks; none, an hour's. */
  ms?: number | null
  bold?: boolean
  /** Whether the dinosaur runs and the blade flickers: not while paused, nor with Motion off. */
  moving?: boolean
  className?: string
}): React.JSX.Element {
  const at = Math.min(1, Math.max(0, share))
  const n = bold ? Math.min(12, ticksOf(ms, 12)) : ticksOf(ms, 30)
  return (
    <svg aria-hidden data-timer-mark={kind} data-moving={moving ? '' : undefined} viewBox="0 0 40 40" className={`overflow-visible ${className}`}
      // To the four hundredth: finer than the eye can see at this size, so a mark at rest is not drawn again every second.
      style={{ '--p': Math.round(at * 400) / 400 } as React.CSSProperties}>
      {kind === 'ring' ? <g data-ticks={bold ? 'bold' : ''}><Ticks n={n} lit={at >= 1 ? n : Math.floor(at * n)} outer={bold ? 18 : 18.6} inner={bold ? 10 : 14.2} /></g>
        : kind === 'saber' ? <Saber bold={bold} />
          : kind === 'dino' ? <Dino bold={bold} done={at >= 1} />
            : <Line bold={bold} thick={kind === 'plain'} />}
    </svg>
  )
})
