import type { Overrun } from './haligtree'

/** What a session keeps of its time: when it began and ended, its pauses, and the minutes past its end (main/overrun.ts). */
type Timed = { startedAt: string; endedAt: string; pausedMs: number } & Overrun

/** Time worked in an ended session: its start to its end less its pauses, and the minutes past its end once you counted them (main/counts.ts sessionMs). */
export const sessionMs = (one: Timed): number =>
  Math.max(0, Date.parse(one.endedAt) - Date.parse(one.startedAt) - (one.pausedMs || 0)) + (one.overState === 'counted' ? one.overMs ?? 0 : 0)

/**
 * When an ended session's work stopped: its end, or the last of the minutes past it once counted. A session counted
 * to 24 min still read "14:10 to 14:11" (22 Dec frames).
 */
export const sessionTo = (one: Timed): string => (one.overState === 'counted' && one.overTo ? one.overTo : one.endedAt)

/**
 * How long a session worked, the way you would say it: "under a minute", "25 min", "1 h 20 min". A session ended in its
 * first minute read "1 min", beside "11:18 to 11:18" (focus-wave, 13 Dec frames).
 */
export const spentWords = (ms: number): string => {
  if (ms < 60_000) return 'under a minute'
  const minutes = Math.round(ms / 60_000)
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ''}`
}

/** From and to on a clock, then how it stands: one time when both are the same minute, never "11:18 to 11:18". */
export const spanWords = (from: string, to: string, tail: string): string => `${from === to ? from : `${from} to ${to}`} · ${tail}`
