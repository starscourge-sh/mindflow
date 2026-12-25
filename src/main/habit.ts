import { dayjs } from './dates.ts'

/**
 * Whether a time of day is a habit or only luck (the owner, 25 Dec: "how are you really telling that i write more between
 * certain times, have you actually validated every single claim?"). Every place that tells a person when they do a thing
 * asks here, so none says it on less than another.
 *
 * What counts is the days a time was used on, never how many things were done in it: ten notes in one sitting are one
 * evening. A time is a habit when its days are so far ahead of the next one's that a coin tossed for each would do it less
 * than once in twenty, over every time that could have led.
 */
export function habitOf(at: string[], partOf: (hour: number) => number, parts: number): { part: number; days: number; of: number } | null {
  const days = Array.from({ length: parts }, () => new Set<string>())
  const all = new Set<string>()
  for (const one of at) {
    const when = dayjs(one)
    const day = when.format('YYYY-MM-DD')
    all.add(day)
    days[partOf(when.hour())].add(day)
  }
  const [lead, next] = days.map((one, part) => ({ part, days: one.size })).sort((a, b) => b.days - a.days)
  return lead && lead.days > 0 && luck(lead.days, lead.days + (next?.days ?? 0)) * parts < 0.05 ? { ...lead, of: all.size } : null
}

/** How likely at least `heads` of `tosses` fair coins are. */
function luck(heads: number, tosses: number): number {
  let [one, all] = [0.5 ** tosses, 0]
  for (let n = 0; n <= tosses; n++) {
    if (n >= heads) all += one
    one = (one * (tosses - n)) / (n + 1)
  }
  return all
}
