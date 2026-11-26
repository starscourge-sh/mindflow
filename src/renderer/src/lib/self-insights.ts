import { dayjs } from '../../../main/dates'

/**
 * A few true, plain sentences about you from your own notes and tasks over a week or a month: when you write most,
 * which day, what you finish against what you carry, and when you finish things. Each says the numbers behind it, and
 * none is said on too little to mean anything (a part of the day from fewer than five notes, say). Worked out here
 * from what the page already read: nothing is guessed, and no model is asked.
 */
export type SelfLine = { id: string; line: string; numbers: string }

type Note = { capturedAt: string; status?: string }
type Done = { status: string; dueAt: string | null; completedAt: string | null }

/** The parts of a day, by the hour they start. */
const PARTS = [
  { name: 'the early morning', from: 5, to: 9, said: '5 and 9 am' },
  { name: 'the morning', from: 9, to: 12, said: '9 am and noon' },
  { name: 'the afternoon', from: 12, to: 17, said: 'noon and 5 pm' },
  { name: 'the evening', from: 17, to: 21, said: '5 and 9 pm' },
  { name: 'the night', from: 21, to: 29, said: '9 pm and 5 am' }
] as const
const partOf = (iso: string): (typeof PARTS)[number] => {
  const hour = dayjs(iso).hour()
  const h = hour < 5 ? hour + 24 : hour
  return PARTS.find((one) => h >= one.from && h < one.to) ?? PARTS[4]
}
const most = <T>(list: T[], key: (one: T) => string): { key: string; count: number } | null => {
  const counts = new Map<string, number>()
  for (const one of list) counts.set(key(one), (counts.get(key(one)) ?? 0) + 1)
  let best: { key: string; count: number } | null = null
  for (const [k, count] of counts) if (!best || count > best.count) best = { key: k, count }
  return best
}
const pct = (part: number, whole: number): string => `${Math.round((part / whole) * 100)}%`
const many = (n: number, one: string, more = `${one}s`): string => `${n} ${n === 1 ? one : more}`

/** `from` and `to` as ISO days (to not included); `now` for what is already past. */
export function selfLines(notes: Note[], tasks: Done[], from: string, to: string, now = new Date()): SelfLine[] {
  const inside = (iso: string | null): boolean => !!iso && iso.slice(0, 10) >= from && iso.slice(0, 10) < to
  const written = notes.filter((one) => one.status !== 'discarded' && inside(dayjs(one.capturedAt).format('YYYY-MM-DD')))
  const finished = tasks.filter((one) => one.status === 'done' && one.completedAt && inside(dayjs(one.completedAt).format('YYYY-MM-DD')))
  const today = dayjs(now).format('YYYY-MM-DD')
  // Dated in the stretch, its day gone by, and still open: carried, not done.
  const carried = tasks.filter((one) => one.status === 'open' && one.dueAt && inside(dayjs(one.dueAt).format('YYYY-MM-DD')) && dayjs(one.dueAt).format('YYYY-MM-DD') < today)
  const lines: SelfLine[] = []

  if (written.length >= 5) {
    const part = most(written, (one) => partOf(one.capturedAt).name)!
    const said = PARTS.find((one) => one.name === part.key)!
    // Said only when one part of the day stands out: at least two in five.
    if (part.count / written.length >= 0.4) lines.push({ id: 'when', line: `You write most in ${part.key}.`, numbers: `${part.count} of your ${written.length} notes (${pct(part.count, written.length)}) were caught between ${said.said}.` })
  }
  if (written.length >= 3) {
    const day = most(written, (one) => dayjs(one.capturedAt).format('dddd'))!
    const days = new Set(written.map((one) => dayjs(one.capturedAt).format('YYYY-MM-DD'))).size
    if (day.count >= 2) lines.push({ id: 'day', line: `${day.key} is your day for writing.`, numbers: `${many(day.count, 'note')} on ${day.key}s, of ${written.length} over ${many(days, 'day')} you wrote on.` })
  }
  const dealt = finished.length + carried.length
  if (dealt >= 3) {
    const ahead = finished.length >= carried.length
    lines.push({
      id: 'carry',
      line: ahead ? `You finish more than you carry over.` : `You carry over more than you finish.`,
      numbers: `${many(finished.length, 'task')} done, ${carried.length} dated in it and still open: ${pct(finished.length, dealt)} finished.`
    })
  }
  if (finished.length >= 5) {
    const part = most(finished, (one) => partOf(one.completedAt!).name)!
    if (part.count / finished.length >= 0.4) lines.push({ id: 'done', line: `You get things done in ${part.key}.`, numbers: `${part.count} of the ${many(finished.length, 'task')} you finished (${pct(part.count, finished.length)}) were ticked off between ${PARTS.find((one) => one.name === part.key)!.said}.` })
  }
  return lines
}
