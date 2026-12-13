const HOUR = 3600000

/**
 * The four grades' days, each later than the one before it: Hard after Again, Good after Hard, Easy after Good.
 * The scheduler brings a card back after a day at the least, so a card relearnt after a miss had Good and Easy both
 * "in 24 hours"; Easy then promised nothing more than Good. A grade that would not come back later than the one
 * under it (a day later, once that one is a day or more away, so the two buttons never read the same) comes back a
 * day after it, Anki's rule for Easy.
 */
export function gradesInOrder(days: Record<number, Date>, now: Date = new Date()): Record<number, Date> {
  const out: Record<number, Date> = { ...days }
  for (const grade of [2, 3, 4]) {
    const under = out[grade - 1]
    const mine = out[grade]
    if (!under || !mine) continue
    const need = under.getTime() - now.getTime() >= 20 * HOUR ? 20 * HOUR : 60000
    if (mine.getTime() - under.getTime() < need) out[grade] = new Date(under.getTime() + 24 * HOUR)
  }
  return out
}
