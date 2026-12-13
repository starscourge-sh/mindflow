import type { Sky } from './sky'

/**
 * MET Norway's Locationforecast names the weather with a symbol code ("lightrainshowers_day", "partlycloudy_night"),
 * from the metno/weathericons set; this reads one as the Journal's five skies. Pure, so a unit test reads it straight.
 * The set has two misspelt codes of its own (lightssleetshowersandthunder, lightssnowshowersandthunder): they read
 * as storm like the rest, since thunder is looked for first.
 */
export function metSky(code: unknown): Sky | null {
  if (typeof code !== 'string') return null
  const kind = code.toLowerCase().replace(/_(day|night|polartwilight)$/, '')
  if (kind.includes('thunder')) return 'storm'
  if (kind.includes('snow')) return 'snow'
  if (/rain|sleet|showers/.test(kind)) return 'rain'
  if (kind === 'clearsky' || kind === 'fair') return 'sun'
  if (kind === 'partlycloudy' || kind === 'cloudy' || kind === 'fog') return 'cloud'
  return null
}

type Hours = { summary?: { symbol_code?: string } }

/** The sky for the hour ahead in a Locationforecast 2.0 "compact" answer (the next six hours when the hour has none). */
export function forecastSky(answer: unknown): Sky | null {
  const now = (answer as { properties?: { timeseries?: { data?: { next_1_hours?: Hours; next_6_hours?: Hours } }[] } } | null)?.properties?.timeseries?.[0]?.data
  return metSky(now?.next_1_hours?.summary?.symbol_code ?? now?.next_6_hours?.summary?.symbol_code)
}
