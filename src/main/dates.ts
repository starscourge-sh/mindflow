import dayjs, { type ConfigType, type Dayjs, type OpUnitType } from 'dayjs'
import updateLocale from 'dayjs/plugin/updateLocale.js'

/**
 * Every date the app says or counts, in one place, on Day.js: shared by the
 * main process and the windows, so "4mo", "Today 15:00", "Tue 15:00" and
 * "13 Oct" read the same everywhere. Days are counted on the calendar, never
 * as 24 hours, so a clock change never repeats or skips one. (Reading dates
 * out of typed words is chrono's job, in task-words.ts.)
 */

dayjs.extend(updateLocale)
// Weeks start on Monday, and the months are said the British way the app
// has always shown them ("5 Sept"), whatever the machine's own language.
dayjs.updateLocale('en', { weekStart: 1, monthsShort: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec'] })

export { dayjs }
export type { Dayjs }

// Times on the Mac's own clock: 12-hour ("9:05 PM") when it is set so. The
// main process asks the Mac (mac-clock.ts) and tells each window through its
// preload (window.api.twelveHour), so every time Haligtree writes reads the same.
let twelveHour = (globalThis as { api?: { twelveHour?: boolean } }).api?.twelveHour === true
/** Set once by the main process as it starts, from the Mac's setting. */
export const useTwelveHour = (on: boolean): void => void (twelveHour = on)
/** A time of day: "15:00", "9:05", or "3:00 PM" on a 12-hour Mac. `twelve`: read the other way, for a name kept before the Mac's clock was changed. */
export const clock = (date: ConfigType, twelve = twelveHour): string => dayjs(date).format(twelve ? 'h:mm A' : 'H:mm')
/** The same time in a file's name, where a colon cannot stand: "15.28", "3.28 PM". */
export const clockInName = (date: ConfigType): string => clock(date).replace(':', '.')
/**
 * Now, a Date, or a moment written out in full ("2026-10-05T09:30:00.000Z"), as a Date; null for
 * anything else (a day alone, a Day.js), which Day.js reads. Day.js took a tenth of a millisecond
 * for each, and a goal's thousands of logs and a big book's thousands of tasks are each placed by day.
 */
const asDate = (date: ConfigType): Date | null => {
  const at = date === undefined ? new Date() : date instanceof Date ? date : typeof date === 'string' && /^\d{4}-\d\d-\d\dT/.test(date) ? new Date(date) : null
  return at && !Number.isNaN(at.getTime()) ? at : null
}
/** "2026-10-05": a day as the database files it, the local calendar's date. */
export const dayKey = (date?: ConfigType): string => {
  const at = asDate(date)
  if (!at) return dayjs(date).format('YYYY-MM-DD')
  return `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}`
}
/** A "2026-10-05" day as a moment: its noon, safe from any clock change at midnight. */
export const noon = (day: string): Dayjs => dayjs(day).hour(12)
/** Midnight, `offset` days from today (or from `from`), as a number to compare. */
export const startOfDay = (offset = 0, from?: ConfigType): number => {
  // Read straight off the clock for a Date, now or a moment in full, as dayKey is: thousands of tasks are each placed by it.
  const at = asDate(from)
  if (!at) return dayjs(from).startOf('day').add(offset, 'day').valueOf()
  return new Date(at.getFullYear(), at.getMonth(), at.getDate() + offset).getTime()
}
/** The day a moment falls on as a number, one more for the day after it, whatever the clocks did between them. */
const dayNumber = (date?: ConfigType): number => {
  const at = asDate(date) ?? dayjs(date).toDate()
  return Date.UTC(at.getFullYear(), at.getMonth(), at.getDate()) / 86_400_000
}
/** Whole calendar days from one moment's day to another's: Sunday 23:00 to Monday 01:00 is 1. Never a difference over 24 hours, which is a day short all summer. */
export const daysApart = (from: ConfigType, to?: ConfigType): number => dayNumber(to) - dayNumber(from)
/** Whole calendar days from today to a date: 0 today, 1 tomorrow, -1 yesterday. */
export const daysFromToday = (date: ConfigType): number => daysApart(undefined, date)
const thisYear = (date: Dayjs): boolean => date.year() === dayjs().year()

/** "13 Oct", with the year once it is not this one: "13 Oct 2025". */
export const dayMonth = (date: ConfigType, year: 'auto' | 'never' | 'always' = 'auto'): string => {
  const at = dayjs(date)
  return at.format(year === 'always' || (year === 'auto' && !thisYear(at)) ? 'D MMM YYYY' : 'D MMM')
}
/** "Monday 5 October", and "Monday, 5 October 2025" once it is not this year. */
export const dayName = (date: ConfigType, year: 'auto' | 'never' = 'auto'): string => {
  const at = dayjs(date)
  return at.format(year === 'auto' && !thisYear(at) ? 'dddd, D MMMM YYYY' : 'dddd D MMMM')
}
/**
 * A date in `format`, with the year added once it is not this year: "Mon 5 Oct",
 * but "Mon 5 Oct 2025". The one place a shown date learns it needs its year.
 */
export const dated = (date: ConfigType, format = 'D MMM'): string => {
  const at = dayjs(date)
  return at.format(thisYear(at) ? format : `${format} YYYY`)
}
/** "Mon 5 Oct, 15:00": a moment in a list of moments ("Mon 5 Oct 2025, 15:00" in another year). */
export const moment = (date: ConfigType, weekday: 'ddd' | 'dddd' = 'ddd'): string => `${dated(date, `${weekday} D MMM`)}, ${clock(date)}`
/** A day of the week by its number, 0 for Sunday: "Thursday". */
export const weekdayName = (day: number): string => dayjs().day(day).format('dddd')
/** A month by its number, 0 for January: "October". */
export const monthName = (month: number): string => dayjs().month(month).format('MMMM')

/** "today", "tomorrow", "Monday", "6 Oct", with " 15:00" unless all day: a date the way a list says it. */
export function when(iso: string | null, allDay = true): string {
  if (!iso) return ''
  const days = daysFromToday(iso)
  const time = allDay ? '' : ` ${clock(iso)}`
  if (days === 0) return `Today${time}`
  if (days === 1) return `Tomorrow${time}`
  if (days === -1) return `Yesterday${time}`
  if (days > 1 && days < 7) return `${dayjs(iso).format('dddd')}${time}`
  return `${dated(iso)}${time}`
}
/** `when` inside a sentence: "moved to tomorrow", but "moved to Saturday" and "6 Oct" keep their capitals. */
export const whenInLine = (iso: string | null, allDay = true): string => when(iso, allDay).replace(/^(Today|Tomorrow|Yesterday)/, (word) => word.toLowerCase())
/** A date the way a chip says it, shorter still: "Today 15:00", "Tue", "15 Oct". */
export function short(iso: string, allDay: boolean): string {
  const days = daysFromToday(iso)
  const day = days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : days > 1 && days < 7 ? dayjs(iso).format('ddd') : dated(iso)
  return allDay ? day : `${day} ${clock(iso)}`
}

const UNIT = { year: 'y', month: 'mo', week: 'w', day: 'd', hour: 'h', minute: 'm' } as const
/**
 * How many of a unit lie between two moments. Months and years go by the
 * calendar ("1mo" is the same date a month on, however long the month); days
 * and weeks are time gone by, so a clock change never makes "23h" read "1d".
 */
const span = (from: Dayjs, to: Dayjs, unit: keyof typeof UNIT): number =>
  unit === 'day' || unit === 'week' ? to.diff(from, 'hour', true) / (unit === 'day' ? 24 : 168) : to.diff(from, unit as OpUnitType, true)
/** The biggest of `units` that fits whole between two moments, and how many of it. */
const fits = (from: Dayjs, to: Dayjs, units: (keyof typeof UNIT)[]): [number, keyof typeof UNIT] | null => {
  for (const unit of units) {
    const n = span(from, to, unit)
    if (n >= 1) return [n, unit]
  }
  return null
}
/** How long since: "4mo", "3d", "12m", or "now" inside the first minute. Whole units, rounded down. */
export function age(at: ConfigType): string {
  // Counting months by the calendar is slow, and a list works this out for
  // every row it draws: under 28 days no month can fit, under 365 no year
  // (with a day spare for a clock change).
  // From a day old on, by the calendar, as `ago` and `heldFor` say it: thirty hours read “1d” in a list and “2 days” on
  // the thing's own page (24 Dec).
  const now = dayjs()
  const from = now.diff(at, 'hour') >= 24 ? dayjs(at).startOf('day') : dayjs(at)
  const days = now.diff(from, 'day')
  const found = fits(from, now, [...(days < 364 ? [] : ['year' as const]), ...(days < 27 ? [] : ['month' as const]), 'day', 'hour', 'minute'])
  return found ? `${Math.floor(found[0])}${UNIT[found[1]]}` : 'now'
}
/** How far off a review is: "10m", "1d", "3w". From now, or from another moment. Rounded. */
export function interval(iso: string, from: ConfigType = Date.now()): string {
  const found = fits(dayjs(from), dayjs(iso), ['year', 'month', 'week', 'day', 'hour', 'minute'])
  return found ? `${Math.round(found[0])}${UNIT[found[1]]}` : '1m'
}
/** Days since a moment, with the fraction: for thresholds like "older than a month". */
export const daysSince = (at: ConfigType): number => span(dayjs(at), dayjs(), 'day')
/** Whole calendar days since a moment: 0 today, 1 yesterday, however few hours ago it was. */
export const daysAgo = (at: ConfigType): number => -daysFromToday(at)
/** "3 days", "2 weeks", "6 months", "2 years": how long since, said in words, or null for today. Days go by the calendar. */
function spoken(at: ConfigType): { n: number; unit: string } | null {
  const days = daysAgo(at)
  if (days < 1) return null
  const [n, unit] = dayjs().diff(at, 'year') >= 1 ? [dayjs().diff(at, 'year'), 'year'] : days >= 60 ? [dayjs().diff(at, 'month'), 'month'] : days >= 14 ? [Math.floor(days / 7), 'week'] : [days, 'day']
  return { n, unit: `${unit}${n === 1 ? '' : 's'}` }
}
/** "today", "yesterday", "3 days ago", "6 months ago": how long ago, the way you would say it, by calendar days. */
export function ago(at: ConfigType): string {
  const said = spoken(at)
  if (!said) return 'today'
  if (said.unit === 'day') return 'yesterday'
  return `${said.n} ${said.unit} ago`
}
/**
 * How long a question has been open: "open since today", "open since yesterday", then always "open for 3 days", "open
 * for 2 weeks": a list of questions read "Open since Tuesday" beside "Open for 9 days", two ways that cannot be
 * compared at a glance (13 Dec, read in a test's frames).
 */
export function heldFor(at: ConfigType): string {
  const days = daysAgo(at)
  if (days < 1) return 'open since today'
  if (days === 1) return 'open since yesterday'
  if (days < 7) return `open for ${days} days`
  const said = spoken(at)!
  return `open for ${said.n} ${said.unit}`
}

const NUMBER = new Intl.NumberFormat('en')
/** A number with its thousands marked: "27,029". Never for a year or an ID like V-560. */
export const num = (n: number): string => NUMBER.format(n)
/** A count with its word: "1 note", "1,204 notes". */
export const plural = (n: number, one: string, many = `${one}s`): string => `${num(n)} ${n === 1 ? one : many}`
const SPELLED = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve']
/** A small count as a sentence says it, "no" and "one" to "twelve", then in figures: "13", "1,204". */
export const spelled = (n: number): string => SPELLED[n] ?? num(n)
/** An hour said as the Mac's clock says it: "midnight", "9:00", "noon", "15:00", or "9 am" and "3 pm" on a 12-hour Mac (never "around 12:00", work list 303). */
export const hourWords = (hour: number): string => (hour === 0 ? 'midnight' : hour === 12 ? 'noon' : !twelveHour ? `${hour}:00` : hour < 12 ? `${hour} am` : `${hour - 12} pm`)
/** The same hour as an axis marks it, every hour in one form: "0:00" and "15:00", or "12 am" and "3 pm". */
export const hourMark = (hour: number): string => (twelveHour ? `${hour % 12 || 12} ${hour < 12 ? 'am' : 'pm'}` : `${hour}:00`)
/** An hour from its start to its end: "9:00 to 10:00", "10 to 11 pm", "11 pm to midnight". */
export const hourSpan = (hour: number): string => {
  const [from, to] = [hourWords(hour), hourWords((hour + 1) % 24)]
  return `${/ [ap]m$/.test(from) && from.slice(-3) === to.slice(-3) ? from.slice(0, -3) : from} to ${to}`
}
/**
 * The number of the week a day is in, Monday to Sunday, as the Mac's Calendar counts it (ISO 8601): the week that holds
 * the year's first Thursday is week 1. The one count: the Calendar, the month's page, the digest and Milestones all read it.
 */
export const weekNumber = (day: ConfigType): number => {
  const thursday = dayjs(day).startOf('week').add(3, 'day')
  return Math.floor(thursday.diff(thursday.startOf('year'), 'day') / 7) + 1
}
// Rounded down, so a badge never says more than there is: 19,999 is "19k".
const SHORT = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 0, roundingMode: 'floor' })
const SHORT_M = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1, roundingMode: 'floor' })
/**
 * A count for a small badge or pill, the Mac's way: whole up to 9,999, then
 * "12k" and "1.4M". Where it is shortened, the whole number goes in its tip.
 * Sentences and headlines say the whole number (`num`).
 */
export const brief = (n: number): string => (Math.abs(n) < 10_000 ? num(n) : (Math.abs(n) < 1_000_000 ? SHORT : SHORT_M).format(n).replace('K', 'k'))
/** "45 min", "11 h 20 min", "2,300 h": a length said plainly, never "680:00". Past a hundred hours, whole hours,
 *  but never on a printed sum (`full`): a receipt's four rows came to 41 h 30 min over a total of "42 h" (24 Dec). */
export function howLong(minutes: number, full = false): string {
  const m = Math.max(0, Math.round(minutes))
  const [h, rest] = [Math.floor(m / 60), m % 60]
  if (!h) return `${rest} min`
  if (h >= 100 && !full) return `${num(Math.round(m / 60))} h`
  return rest ? `${num(h)} h ${rest} min` : `${num(h)} h`
}

/**
 * The wrap that is now's, one rule for Home's arrival, ⌘K in both windows and the Sunday notice: the span just ended
 * while it is fresh (the week until Tuesday, the month until the 7th, the year until 14 January), else the one under
 * way. "week:2026-11-23", "month:2026-10", "year:2026".
 */
export const justEnded = (period: 'week' | 'month' | 'year', now = dayjs()): boolean =>
  period === 'week' ? now.day() === 1 || now.day() === 2 : period === 'month' ? now.date() <= 7 : now.month() === 0 && now.date() <= 14
export const wrapNow = (period: 'week' | 'month' | 'year', now = dayjs()): string => {
  const at = justEnded(period, now) ? now.subtract(1, period) : now
  return period === 'week' ? `week:${dayKey(at.startOf('week'))}` : period === 'month' ? `month:${at.format('YYYY-MM')}` : `year:${at.year()}`
}
