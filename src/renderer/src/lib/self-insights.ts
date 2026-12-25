import { dayjs, num, plural } from '../../../main/dates.ts'
import { habitOf } from '../../../main/habit.ts'

/**
 * A few plain sentences about you from your own notes and tasks over a week or a month: when you add notes, which day had
 * the most, what you finish against what you carry, and when you tick things off. Each says the numbers behind it. A time
 * of day is called a habit only where luck would hardly do it (main/habit.ts); until then the line tells what happened and
 * says that it is no habit yet. A day of the week never is one here: a month has four or five of each. Worked out from what
 * the page already read: nothing is guessed, and no model is asked. It knows when a note was added, not when it was written.
 */
export type SelfLine = { id: string; line: string; numbers: string }

type Dated = { status: string; dueAt: string | null }

/** The parts of a day, by the hour they start. */
const PARTS = [
  { name: 'the early morning', from: 5, to: 9, said: '5 and 9 am' },
  { name: 'the morning', from: 9, to: 12, said: '9 am and noon' },
  { name: 'the afternoon', from: 12, to: 17, said: 'noon and 5 pm' },
  { name: 'the evening', from: 17, to: 21, said: '5 and 9 pm' },
  { name: 'the night', from: 21, to: 29, said: '9 pm and 5 am' }
] as const
const partOf = (hour: number): number => PARTS.findIndex((one) => (hour < 5 ? hour + 24 : hour) >= one.from && (hour < 5 ? hour + 24 : hour) < one.to)
/** The one with the most; a tie has none. */
const leader = (list: string[], key: (one: string) => number): { key: number; count: number } | null => {
  const counts = new Map<number, number>()
  for (const one of list) counts.set(key(one), (counts.get(key(one)) ?? 0) + 1)
  const [first, second] = [...counts].sort((a, b) => b[1] - a[1])
  return first && first[1] > (second?.[1] ?? 0) ? { key: first[0], count: first[1] } : null
}
const pct = (part: number, whole: number): string => `${Math.round((part / whole) * 100)}%`
const many = plural

/**
 * `written` and `finished`: when each note was added and each task done in the stretch, as main counts them for every
 * page (counts.ts whenDone); `tasks` for what is still open. `from` and `to` as ISO days (to not included); `now` for
 * what is already past.
 */
export function selfLines({ notes: written, tasks: finished }: { notes: string[]; tasks: string[] }, tasks: Dated[], from: string, to: string, now = new Date()): SelfLine[] {
  const inside = (day: string): boolean => day >= from && day < to
  const today = dayjs(now).format('YYYY-MM-DD')
  // Dated in the stretch, its day gone by, and still open: carried, not done.
  const carried = tasks.filter((one) => one.status === 'open' && one.dueAt && inside(dayjs(one.dueAt).format('YYYY-MM-DD')) && dayjs(one.dueAt).format('YYYY-MM-DD') < today)
  const lines: SelfLine[] = []

  const about = (at: string[], id: string, usual: (part: string) => string, now: (part: string) => string, count: (n: number, of: number) => string): void => {
    if (at.length < 5) return
    const part = leader(at, (one) => partOf(dayjs(one).hour()))
    if (!part) return
    const { name, said } = PARTS[part.key]
    const habit = habitOf(at, partOf, PARTS.length)
    const numbers = `${count(part.count, at.length)} between ${said}`
    lines.push(habit?.part === part.key
      ? { id, line: usual(name), numbers: `${numbers}, on ${num(habit.days)} of ${many(habit.of, 'day')}.` }
      : { id, line: now(name), numbers: `${numbers}. Not enough days yet to call it a habit.` })
  }
  about(written, 'when', (part) => `You usually add notes in ${part}.`, (part) => `More new notes came in ${part} than at any other time.`, (n, of) => `${num(n)} of ${many(of, 'new note')} were added`)
  if (written.length >= 5) {
    const day = leader(written, (one) => dayjs(one).day())
    const days = new Set(written.map((one) => dayjs(one).format('YYYY-MM-DD'))).size
    if (day && days > 1) {
      const name = dayjs().day(day.key).format('dddd')
      lines.push({ id: 'day', line: `More of your new notes came on a ${name} than on any other day.`, numbers: `${num(day.count)} of ${many(written.length, 'new note')}. You added some on ${many(days, 'day')}.` })
    }
  }
  const dealt = finished.length + carried.length
  if (dealt >= 3) {
    const ahead = finished.length >= carried.length
    lines.push({
      id: 'carry',
      line: finished.length === carried.length ? 'You finished as many tasks as you carried over.' : ahead ? 'You finished more tasks than you carried over.' : 'You carried over more tasks than you finished.',
      numbers: `${many(finished.length, 'task')} done, ${num(carried.length)} dated in it and still open: ${pct(finished.length, dealt)} finished.`
    })
  }
  about(finished, 'done', (part) => `You usually tick tasks off in ${part}.`, (part) => `More tasks were ticked off in ${part} than at any other time.`, (n, of) => `${num(n)} of ${many(of, 'task')} were ticked off`)
  return lines
}
