/**
 * The weather as five plain kinds, so a Calendar day, a Journal page and the digest can draw it and count it
 * (the owner, 8 Dec: "add to list"). A capture keeps the weather as words ("12°C, light rain"); the person can also
 * pick the day's own, and today's can be asked of MET Norway (main/day-sky.ts, main/met-sky.ts). Nothing here asks an
 * outside service: the kinds are read from words already kept, or chosen.
 */
export const SKIES = ['sun', 'cloud', 'rain', 'storm', 'snow'] as const
export type Sky = (typeof SKIES)[number]

/** What each kind is called, in a sentence and on a tip. */
export const SKY_WORD: Record<Sky, string> = { sun: 'sunny', cloud: 'cloudy', rain: 'rainy', storm: 'stormy', snow: 'snowy' }

/** The kind of weather in words kept with a capture ("12°C, light rain" is rain), or null when they say none of the five. */
export function skyOf(said: string | null | undefined): Sky | null {
  const text = (said ?? '').toLowerCase()
  if (!text) return null
  if (/thunder|storm|lightning/.test(text)) return 'storm'
  if (/snow|sleet|blizzard|ice pellets|freezing/.test(text)) return 'snow'
  if (/rain|drizzle|shower/.test(text)) return 'rain'
  if (/sunny|clear|sun\b|fair/.test(text)) return 'sun'
  if (/cloud|overcast|fog|mist|haze|partly/.test(text)) return 'cloud'
  return null
}

export const isSky = (value: unknown): value is Sky => typeof value === 'string' && (SKIES as readonly string[]).includes(value)

/**
 * One day's weather: the person's own pick, else MET Norway's for that day (met), else the first a capture kept that day
 * (said: that capture's own words).
 */
export type DaySky = { day: string; sky: Sky; said: string | null; own: boolean; met?: boolean }
