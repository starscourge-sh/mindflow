import { dayjs, dayKey } from './dates.ts'

export type Period = 'week' | 'month' | 'year'
/** A digest's days, both counted. */
export type Span = { period: Period; from: string; to: string }
/** A digest by its id: "week:2026-12-14" (any day of the week), "month:2026-11", "year:2026". */
export const spanOf = (id: string): Span => {
  const [period, at] = id.split(':') as [Period, string]
  const from = dayjs(period === 'month' ? `${at}-01` : period === 'year' ? `${at}-01-01` : at).startOf(period)
  return { period, from: dayKey(from), to: dayKey(from.endOf(period)) }
}

/**
 * The span before, as a digest compares with it: whole when this one is over, and while this one still runs only as many
 * days of it as have passed. Sixteen days of December against the whole of November called a good month a lighter haul
 * (16 Dec). `till` is the last day counted, `whole` whether that is all of it. `back`: how many spans before, for what is usual.
 */
export function spanBefore(period: Period, from: string, to: string, today: string, back = 1): { from: string; till: string; whole: boolean } {
  const start = dayjs(from).subtract(back, period)
  const last = dayjs(from).subtract(back - 1, period).subtract(1, 'day')
  const gone = start.add(dayjs(today).diff(dayjs(from), 'day'), 'day')
  const whole = today >= to || !gone.isBefore(last)
  return { from: start.format('YYYY-MM-DD'), till: (whole ? last : gone).format('YYYY-MM-DD'), whole }
}
