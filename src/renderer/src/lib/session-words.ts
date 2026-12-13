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
