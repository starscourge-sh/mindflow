/**
 * Which piece of music a digest plays (assets/score, LICENCES.txt), chosen from its span alone so a digest always
 * plays the same piece and the next one along plays another. Each cadence draws from its own pool: calm pieces for a
 * week, a wider mix for a month, the grandest for a year. Every piece is in at least one pool.
 */
export type Track = 'domine-jesu' | 'confutatis' | 'rex-tremendae' | 'figaro' | 'rondo-alla-turca' | 'bach-a-minor' | 'fur-elise'
  | 'moonlight' | 'fifth-symphony' | 'morning-mood' | 'esthers-waltz' | 'johnny' | 'darkness' | 'cinematic-journey'

export const POOLS: Record<'week' | 'month' | 'year', Track[]> = {
  week: ['fur-elise', 'morning-mood', 'domine-jesu', 'esthers-waltz', 'moonlight'],
  month: ['rondo-alla-turca', 'moonlight', 'bach-a-minor', 'esthers-waltz', 'figaro', 'morning-mood', 'johnny', 'confutatis'],
  year: ['fifth-symphony', 'cinematic-journey', 'rex-tremendae', 'darkness', 'confutatis']
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)
const mod = (a: number, n: number): number => ((a % n) + n) % n

/**
 * The span's place in its own run: years by number, months counted from year 0, weeks counted from 1970. Neighbours
 * differ by exactly one.
 */
export function ordinalOf(span: string): number {
  const [period, at = ''] = span.split(':')
  const [y, m = 1, d = 1] = at.split('-').map(Number)
  if (period === 'year') return y
  if (period === 'month') return y * 12 + (m - 1)
  return Math.floor(Date.UTC(y, m - 1, d) / (7 * 86400000) + 0.5)
}

/**
 * The span's piece ("month:2026-11", "week:2026-11-16", "year:2026"). The run steps through its pool by a stride that
 * shares no factor with the pool's size, so it reaches every piece in the pool and never lands on the same one twice
 * in a row.
 */
export function trackOf(span: string): Track {
  const period = span.split(':')[0]
  const pool = POOLS[period === 'year' || period === 'month' ? period : 'week']
  let stride = 3
  while (gcd(stride, pool.length) !== 1) stride++
  return pool[mod(ordinalOf(span) * stride, pool.length)]
}
