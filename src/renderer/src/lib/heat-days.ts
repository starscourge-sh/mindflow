/**
 * The layout of days as a grid of squares, read by the shared heatmap (components/haligtree/activity-heatmap.tsx) and
 * its unit test. Pure. Two ways in: the last weeks ending today (heatGrid: Stats, Review's year), or any range a caller
 * lays out itself (a goal's road, from goal-days' journey: a square a day or a week, ahead of today as well as gone).
 *
 * Shaped after uiarc's Activity heatmap (MIT, https://uiarc.dev/components/activity-heatmap, Copyright (c) uiarc).
 */

/** One square: the day it stands for and the last day it covers (the same day, or a week's Sunday), and its place. */
export type HeatSpot = {
  day: string
  last: string
  col: number
  row: number
  /** A day still to come: drawn hollow, never as data, never counted in the key. */
  ahead: boolean
}
export type HeatModel = {
  /** Every square, with how much its days hold together. */
  spots: (HeatSpot & { n: number })[]
  cols: number
  rows: number
  /** Level 0 to 4 per square: none, then quarters of the busiest square. */
  levels: number[]
  /** How many squares gone sit at each level. */
  perLevel: number[]
  /** The most a square at levels 1, 2 and 3 holds; above the last is level 4. */
  bounds: [number, number, number]
}

const DAY = 86_400_000
const iso = (time: number): string => new Date(time).toISOString().slice(0, 10)
const utc = (day: string): number => Date.parse(`${day}T00:00:00Z`)

/** Levels, the key's counts and its bounds for squares already laid out. `amount` maps YYYY-MM-DD to a count. */
export function heatModel(given: HeatSpot[], amount: Record<string, number>): HeatModel {
  const spots = given.map((one) => {
    let n = 0
    if (!one.ahead) for (let time = utc(one.day); time <= utc(one.last); time += DAY) n += Math.max(0, amount[iso(time)] ?? 0)
    return { ...one, n }
  })
  const most = spots.reduce((top, one) => Math.max(top, one.n), 0)
  const bounds: [number, number, number] = [
    Math.max(1, Math.ceil(most * 0.25)),
    Math.max(2, Math.ceil(most * 0.5)),
    Math.max(3, Math.ceil(most * 0.75))
  ]
  const levels = spots.map((one) =>
    one.n <= 0 ? 0 : one.n <= bounds[0] ? 1 : one.n <= bounds[1] ? 2 : one.n <= bounds[2] ? 3 : 4
  )
  const perLevel = [0, 0, 0, 0, 0]
  spots.forEach((one, at) => {
    if (!one.ahead) perLevel[levels[at]]++
  })
  const cols = spots.reduce((top, one) => Math.max(top, one.col + 1), 0)
  const rows = spots.reduce((top, one) => Math.max(top, one.row + 1), 0)
  return { spots, cols, rows, levels, perLevel, bounds }
}

/** `weeks` whole weeks ending on today's week, Monday on top, up to today: no square for a day not come yet. */
export function heatGrid(amount: Record<string, number>, today: string, weeks: number): HeatModel {
  const end = utc(today)
  // Monday of today's week, then back to the first Monday shown.
  const monday = end - ((new Date(end).getUTCDay() + 6) % 7) * DAY
  const start = monday - (weeks - 1) * 7 * DAY
  const spots: HeatSpot[] = []
  for (let at = 0, time = start; time <= end; at++, time += DAY) {
    spots.push({ day: iso(time), last: iso(time), col: Math.floor(at / 7), row: at % 7, ahead: false })
  }
  return { ...heatModel(spots, amount), cols: weeks, rows: 7 }
}

/**
 * Columns too many for the room wrap into even bands of whole columns (a year into two half-years), never cut and
 * never a short last row: `fits` is how many columns one line has room for.
 */
export function heatBands(cols: number, fits: number): { bands: number; per: number } {
  const room = Math.max(1, fits)
  if (cols <= room) return { bands: 1, per: Math.max(1, cols) }
  const bands = Math.ceil(cols / room)
  return { bands, per: Math.ceil(cols / bands) }
}

/**
 * A month's name over the first column that starts in it, given each column's first day. A name needs three columns
 * before the next name or the edge, or it is cut ("Ju" for "Jun"): read from the right, so the newest months win.
 */
export function heatMonths(firstDays: string[]): { col: number; month: number }[] {
  const starts: { col: number; month: number }[] = []
  firstDays.forEach((day, col) => {
    const month = Number(day.slice(5, 7)) - 1
    if (!col || day.slice(0, 7) !== firstDays[col - 1].slice(0, 7)) starts.push({ col, month })
  })
  const kept: { col: number; month: number }[] = []
  for (let at = starts.length - 1, next = firstDays.length; at >= 0; at--) {
    if (next - starts[at].col < 3) continue
    kept.unshift(starts[at])
    next = starts[at].col
  }
  return kept
}

// The five steps of ink, here outside any component so every chart and the notch read them with no loop between
// files: through mono-card, the notch read inkShade before mono-card had run (the dev app, 20 Dec).
/**
 * A heatmap's five steps of ink, as GitHub's and Anki's have: none (faint, not data), then four by share of the busiest
 * day, the lightest still 3:1 against its card on every theme and finish. Every day grid in the app shades from these.
 */
export const INK_STEPS = [9, 62, 75, 88, 100]
/** A day grid's square: none is a faint ink, a day with something in it the theme's own accent, by the same four steps. */
// The theme's heat colour (its accent, unless it names one: GitHub's green) for the lightest, then drawn toward the ink
// for busier days. In a dark theme the lightest is lifted a little toward the ink, to keep 3:1 on the card (main.css).
export const inkShade = (step: number): string => (step ? `color-mix(in oklab, var(--mf-heat, var(--primary)), var(--foreground) calc(var(--mf-heat-lift, 0%) + ${(step - 1) * 15}%))` : `color-mix(in oklab, var(--foreground) ${INK_STEPS[0]}%, transparent)`)
