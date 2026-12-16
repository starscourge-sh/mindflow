import dayjs from 'dayjs'

/**
 * The span before, as a digest compares with it: whole when this one is over, and while this one still runs only as many
 * days of it as have passed. Sixteen days of December against the whole of November called a good month a lighter haul
 * (16 Dec). `till` is the last day counted, `whole` whether that is all of it.
 */
export function spanBefore(period: 'week' | 'month' | 'year', from: string, to: string, today: string): { from: string; till: string; whole: boolean } {
  const start = dayjs(from).subtract(1, period)
  const last = dayjs(from).subtract(1, 'day')
  const gone = start.add(dayjs(today).diff(dayjs(from), 'day'), 'day')
  const whole = today >= to || !gone.isBefore(last)
  return { from: start.format('YYYY-MM-DD'), till: (whole ? last : gone).format('YYYY-MM-DD'), whole }
}
