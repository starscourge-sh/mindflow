/**
 * The layout of a year of days as a grid: weeks as columns, Monday at the top, ending on the week of `today`. Pure, so
 * the shared heatmap (components/haligtree/activity-heatmap.tsx) and its unit test read the same rule.
 *
 * Shaped after uiarc's Activity heatmap (MIT, https://uiarc.dev/components/activity-heatmap, Copyright (c) uiarc).
 */

export type HeatDay = { day: string; n: number; later: boolean }
export type HeatGrid = {
  /** Every square, week after week, Monday first: days after today are `later` (drawn empty, not data). */
  days: HeatDay[]
  weeks: number
  /** Level 0 to 4 per square: none, then quarters of the busiest day. */
  levels: number[]
  /** How many shown days sit at each level. */
  perLevel: number[]
  /** The most a day at levels 1, 2 and 3 holds; above the last is level 4. */
  bounds: [number, number, number]
  /** A month's name over the first week that starts in it, only where it has room before the next one or the edge. */
  months: { week: number; month: number }[]
}

const DAY = 86_400_000
const iso = (time: number): string => new Date(time).toISOString().slice(0, 10)
const utc = (day: string): number => Date.parse(`${day}T00:00:00Z`)

/** `weeks` whole weeks ending on today's week. `amount` maps YYYY-MM-DD to a count. */
export function heatGrid(amount: Record<string, number>, today: string, weeks: number): HeatGrid {
  const end = utc(today)
  // Monday of today's week, then back to the first Monday shown.
  const monday = end - ((new Date(end).getUTCDay() + 6) % 7) * DAY
  const start = monday - (weeks - 1) * 7 * DAY
  const days = Array.from({ length: weeks * 7 }, (_, at) => {
    const time = start + at * DAY
    const day = iso(time)
    return { day, n: time > end ? 0 : Math.max(0, amount[day] ?? 0), later: time > end }
  })
  const most = days.reduce((top, one) => Math.max(top, one.n), 0)
  const bounds: [number, number, number] = [
    Math.max(1, Math.ceil(most * 0.25)),
    Math.max(2, Math.ceil(most * 0.5)),
    Math.max(3, Math.ceil(most * 0.75))
  ]
  const levels = days.map((one) =>
    one.n <= 0 ? 0 : one.n <= bounds[0] ? 1 : one.n <= bounds[1] ? 2 : one.n <= bounds[2] ? 3 : 4
  )
  const perLevel = [0, 0, 0, 0, 0]
  days.forEach((one, at) => {
    if (!one.later) perLevel[levels[at]]++
  })
  // A name needs three columns before the next name or the edge, or it is cut ("Ju" for "Jun").
  const months: HeatGrid['months'] = []
  for (let week = 0; week < weeks; week++) {
    const first = new Date(start + week * 7 * DAY)
    const month = first.getUTCMonth()
    const starts = week === 0 || month !== new Date(start + (week - 1) * 7 * DAY).getUTCMonth()
    if (starts) months.push({ week, month })
  }
  const roomy = months.filter((one, at) => (months[at + 1]?.week ?? weeks) - one.week >= 3)
  return { days, weeks, levels, perLevel, bounds, months: roomy }
}
