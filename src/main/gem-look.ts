/**
 * How a gem is printed on its stamp (daily-gem.ts picks it, the renderer's lib/gem-stamp.ts draws it). Six kinds, and which
 * ink and which drawing a gem gets comes from the gem's own id, never from the day: the same gem always comes back looking
 * the same, and main can tell two that would look alike without drawing either.
 */
export type StampKind = 'own' | 'quote' | 'word' | 'question' | 'passage' | 'picture'

export const INKS: Record<StampKind, Record<string, string>[]> = {
  own: [{ ground: '#1f5130' }, { ground: '#134b4f' }, { ground: '#4b5518' }],
  quote: [{ ink: '#1d2cab', disc: '#f0541f', stock: '#f6efe2' }, { ink: '#1b1815', disc: '#dd3b2c', stock: '#efe8da' }, { ink: '#143f49', disc: '#e3a130', stock: '#f3ead6' }],
  word: [{ ink: '#9d1512' }, { ink: '#6f173e' }, { ink: '#9c360a' }],
  question: [{ stock: '#cb9d52' }, { stock: '#de7c48' }, { stock: '#dcb943' }],
  passage: [{ stock: '#2e281a', mid: '#7f97d8', top: '#efe6cf' }, { stock: '#18223d', mid: '#cf8748', top: '#f3e3c0' }, { stock: '#331c2e', mid: '#77ab9c', top: '#efe2cf' }],
  // A picture brings its own colours.
  picture: [{}]
}
/** The landscapes a passage is printed under, each cut in two blocks (assets/gem). */
export const VIEWS = ['ice', 'lake', 'harbour', 'rye'] as const

/** One of `n`, by the gem's id: the same one every time. */
export function chosen(id: string, n: number, salt = ''): number {
  let h = 2166136261
  for (const c of salt + id) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0
  h ^= h >>> 15
  return (Math.imul(h, 2246822519) >>> 0) % n
}
export const inkOf = (kind: StampKind, id: string): number => chosen(id, INKS[kind].length, '9dz')
/** Your own words are drawn over the year as a circle, or over the day as an arc. */
export const yearDrawn = (id: string): boolean => chosen(id, 2, 'drawing') === 0
/** How the moon stands before a question's sun: whole, or with a sliver left on one side. */
export const moonOf = (id: string): number => chosen(id, 3, 'moon')
export const viewOf = (id: string): (typeof VIEWS)[number] => VIEWS[chosen(id, VIEWS.length, 'view')]

/** Two gems with the same look would be taken for one another at a glance. A picture's look is the picture. */
export const lookOf = (kind: StampKind, id: string, shot = ''): string =>
  [kind, kind === 'picture' ? shot || id : inkOf(kind, id), kind === 'own' ? yearDrawn(id) : kind === 'passage' ? viewOf(id) : ''].join(' ')
