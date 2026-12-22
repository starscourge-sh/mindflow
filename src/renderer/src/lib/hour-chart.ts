/**
 * The pure parts of the digest's hours chart (wrap-series.tsx HourDots): what each bar's count says and which hours the
 * axis names. A bar is about a twenty-fourth of the chart, so its count and the axis words must fit that.
 */
import { hourWords } from '../../../main/dates.ts'

/** An hour on the chart's axis, by the Mac's own clock (main/dates.ts hourWords): "Midnight", "6:00", "Noon", "18:00", or "6 am" and "6 pm". */
export const hourName = (h: number): string => hourWords(h).replace(/^[a-z]/, (one) => one.toUpperCase())

/**
 * A bar's count, short enough for its column: whole up to 999, then "1.2k" and "12k", rounded down so a bar never
 * says more than there is. Nothing for an empty hour.
 */
export const barCount = (n: number): string => {
  if (n <= 0) return ''
  if (n < 1000) return String(n)
  if (n < 10_000) return `${Math.floor(n / 100) / 10}k`
  return `${Math.floor(n / 1000)}k`
}

/**
 * The hours the axis names: every sixth (midnight, 6 am, noon, 6 pm) and the busiest. A sixth that stands within two
 * hours of the busiest gives way to it, or the two names print over each other ("Midnight" and "1 am").
 */
export const hourTicks = (busiest: number): number[] =>
  [0, 6, 12, 18, busiest].filter((h, i, all) => all.indexOf(h) === i && (h === busiest || Math.abs(h - busiest) > 2)).sort((a, b) => a - b)

/** How an axis name sits in its column: the first hours' from its left edge, the last hours' to its right, so none runs off the chart. */
export const tickAlign = (h: number): 'start' | 'center' | 'end' => (h <= 1 ? 'start' : h >= 22 ? 'end' : 'center')
