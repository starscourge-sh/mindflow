/**
 * What comes back, and how often: one switch and one dial (Rarely, Sometimes, Often) for each kind of thing the app
 * brings back to you (Settings' "What comes back" island, the owner, 28 Nov: "dial up how often different kinds of
 * resurfacing work and also pick and choose what gets to resurface"). Pure, so main, the reading thread and the
 * renderer read the same rules.
 *
 * Not on the dial: cards due in Review (their spacing is the memory), and the Feed's learning from likes (the dial
 * sets how much of each kind; likes still pick which).
 */
export const BACK_KINDS = ['gems', 'notes', 'quotes', 'highlights', 'pages', 'questions', 'captures', 'goals'] as const
export type BackKind = (typeof BACK_KINDS)[number]
export type BackLevel = 'rarely' | 'sometimes' | 'often'
export type BackDial = { on: boolean; level: BackLevel }
export type BackDials = Partial<Record<BackKind, Partial<BackDial>>>

/** As a new book starts: everything on at Sometimes, but Pages off (a Feed of short things reads best) and someday goals at Rarely. */
export const BACK_START: Record<BackKind, BackDial> = {
  gems: { on: true, level: 'sometimes' },
  notes: { on: true, level: 'sometimes' },
  quotes: { on: true, level: 'sometimes' },
  highlights: { on: true, level: 'sometimes' },
  pages: { on: false, level: 'sometimes' },
  questions: { on: true, level: 'sometimes' },
  captures: { on: true, level: 'sometimes' },
  goals: { on: true, level: 'rarely' }
}

export const backOf = (dials: BackDials | undefined, kind: BackKind): BackDial => ({ ...BACK_START[kind], ...dials?.[kind] })
export const backAll = (dials: BackDials | undefined): Record<BackKind, BackDial> =>
  Object.fromEntries(BACK_KINDS.map((kind) => [kind, backOf(dials, kind)])) as Record<BackKind, BackDial>

/** How much of the Feed's day a kind's notes get, against Sometimes. */
export const LEVEL_WEIGHT: Record<BackLevel, number> = { rarely: 0.35, sometimes: 1, often: 2.5 }
/** Old captures offered to tidy at the top of the Inbox, at a time. */
export const ROT_AT_ONCE: Record<BackLevel, number> = { rarely: 1, sometimes: 2, often: 4 }
/** A someday goal asks "Still want this?" once in this many days. */
export const SOMEDAY_DAYS: Record<BackLevel, number> = { rarely: 30, sometimes: 14, often: 7 }

/** Which dial a note of the Feed's pool answers to: its own kind (a quote, a highlight), else what it is. */
export function backKindOf(row: { type: string; kind: string; page?: boolean; gem?: boolean }): BackKind {
  if (row.type === 'highlight') return 'highlights'
  if (row.kind === 'question') return 'questions'
  if (row.kind === 'quote') return 'quotes'
  // A note marked to remember is a gem, wherever it is kept.
  if (row.gem) return 'gems'
  // A note kept in Writing (at its top or in a folder) is one of its pages; the Inbox's are notes.
  if (row.page) return 'pages'
  return 'notes'
}

/**
 * A note of a kind the dial keeps back is passed over by this share of the time: a kind at Often is never passed
 * over, the others in proportion. `at` is a number from 0 to 1 fixed for the note and the day, so a reload passes
 * over the same ones.
 */
export function backTakes(dials: Record<BackKind, BackDial>, kind: BackKind, at: number): boolean {
  const one = dials[kind]
  if (!one.on) return false
  const most = Math.max(...BACK_KINDS.filter((each) => dials[each].on).map((each) => LEVEL_WEIGHT[dials[each].level]))
  return at < LEVEL_WEIGHT[one.level] / most
}

/** A number from 0 to 1 for a word: the same word, the same number. */
export function backSpin(word: string): number {
  let hash = 2166136261
  for (let n = 0; n < word.length; n++) hash = Math.imul(hash ^ word.charCodeAt(n), 16777619)
  return (hash >>> 0) / 4294967296
}

/**
 * About how many of each kind come back in a week, worked out from the book's real counts (`counts`: notes the
 * Feed may show of each kind; captures: old ones in the Inbox; goals: someday goals). The Feed is a day of about
 * `room` notes, opened once a day; each note shown rests two weeks, so a kind never brings back more than half of
 * its notes a week. Goals are once in SOMEDAY_DAYS; captures, ROT_AT_ONCE a day.
 */
export function backPerWeek(dials: Record<BackKind, BackDial>, counts: Record<BackKind, number>, room = 20): Record<BackKind, number> {
  const feed = BACK_KINDS.filter((kind) => kind !== 'captures' && kind !== 'goals')
  const share = (kind: BackKind): number => (dials[kind].on ? counts[kind] * LEVEL_WEIGHT[dials[kind].level] : 0)
  const all = feed.reduce((sum, kind) => sum + share(kind), 0)
  const out = {} as Record<BackKind, number>
  for (const kind of feed) out[kind] = all ? Math.min(Math.ceil(counts[kind] / 2), (7 * room * share(kind)) / all) : 0
  out.captures = dials.captures.on ? Math.min(counts.captures, ROT_AT_ONCE[dials.captures.level] * 7) : 0
  out.goals = dials.goals.on && counts.goals ? 7 / SOMEDAY_DAYS[dials.goals.level] : 0
  return out
}

/**
 * "about 3 a week", "about 1 a month", "none yet": how a number from backPerWeek reads. Both kinds of nothing say
 * "none" and why, so they read as one wording: none kept yet, or none while its switch is off (a bare "none" stood
 * beside "none yet" in Settings as if they were two ideas).
 */
export function backSaid(perWeek: number, have: number): string {
  if (!have) return 'none yet'
  if (perWeek <= 0) return 'none while off'
  if (perWeek < 0.75) {
    const month = Math.max(1, Math.round((perWeek * 30) / 7))
    return `about ${month} a month`
  }
  return `about ${Math.round(perWeek)} a week`
}
