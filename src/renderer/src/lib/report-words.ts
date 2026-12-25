import { figuresOf, type Came, type CameKind, type Counted, type Named, type Report, type ReportKind } from '../../../main/report-shape'
import { dated, dayjs, dayKey, howLong, num, plural } from '../../../main/dates'

/**
 * The plain report's own words (components/haligtree/digest-page.tsx): its title, its days, and how it says the span
 * before. Every number is the report's (main/report-shape.ts); nothing is counted here.
 */

export const MANY = { week: 7, month: 4, year: 12 } as const
export const BY = { week: 'By day', month: 'By week', year: 'By month' } as const
export const NOW = { week: 'this week', month: 'this month', year: 'this year' } as const
export const cap = (words: string): string => words.charAt(0).toUpperCase() + words.slice(1)
export const andList = (list: string[]): string => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list.join(''))
export const times = (n: number): string => (n === 1 ? 'once' : n === 2 ? 'twice' : `${num(n)} times`)

/** The span still runs: only its days up to today are in the report. */
export const running = (r: Report): boolean => r.till < r.to
/** "14 to 20 December 2026", "28 December 2026 to 3 January 2027", "24 December 2026" for one day. */
const run = (from: string, to: string): string => {
  const [a, b] = [dayjs(from), dayjs(to)]
  if (from === to) return b.format('D MMMM YYYY')
  return `${a.format(a.isSame(b, 'month') ? 'D' : a.isSame(b, 'year') ? 'D MMMM' : 'D MMMM YYYY')} to ${b.format('D MMMM YYYY')}`
}
/** Whether its numbers are settled: kept as they were the day it was made, or still counted each time it is opened (main/kept-reports.ts). */
export const madeSays = (r: Report): string =>
  r.made ? `Kept as it was on ${dated(r.made, 'dddd D MMMM')}, the day it was made. What you change or delete later changes nothing here.`
    : r.to >= dayKey() ? `The ${r.period} is still running, so this is counted again each time you open it. It is kept for good from ${dated(dayjs(r.to).add(1, 'day').format('YYYY-MM-DD'), 'dddd D MMMM')}.` : ''
/** The days it counts, as its title and its boxes say them. */
export const datesOf = (r: Report): string =>
  r.period === 'week' ? run(r.from, r.till)
    : r.period === 'month' ? (running(r) ? run(r.from, r.till) : dayjs(r.from).format('MMMM YYYY'))
      : running(r) ? `${dayjs(r.from).format('YYYY')} to ${dayjs(r.till).format('D MMMM')}` : dayjs(r.from).format('YYYY')
export const titleOf = (r: Report): string => `Your ${r.first ? 'first ' : ''}${r.period}, ${datesOf(r)}`

/** The span's own name, and the one before it: "November", "2026"; a month of another year with its year. */
const nameOf = (r: Report, day: string): string => (r.period === 'year' ? dayjs(day).format('YYYY') : dayjs(day).format(dayjs(day).isSame(dayjs(r.from), 'year') ? 'MMMM' : 'MMMM YYYY'))
const lastDay = (r: Report, month = 'MMMM'): string => dayjs(r.prior.till).format(r.period === 'year' ? `D ${month} YYYY` : `D ${month}`)
/** What a number is set beside: "the week before", "in October", "in 2025"; "by 17 December" while this one still runs, as only as many days of the one before are counted. */
export const thenOf = (r: Report): string => (!r.prior.whole ? `by ${lastDay(r)}` : r.period === 'week' ? 'the week before' : `in ${nameOf(r, r.prior.from)}`)
/** The same over a column. */
export const thenHead = (r: Report): string => (!r.prior.whole ? `By ${lastDay(r, 'MMM')}` : r.period === 'week' ? 'Week before' : nameOf(r, r.prior.from))
/** Both, over the two ends of a line. */
export const ends = (r: Report): [string, string] =>
  !r.prior.whole ? [`By ${lastDay(r)}`, `By ${dayjs(r.till).format('D MMMM')}`] : r.period === 'week' ? ['The week before', 'This week'] : [nameOf(r, r.prior.from), nameOf(r, r.from)]
export const besideOf = (r: Report): string => {
  const [now, then] = r.period === 'week' ? ['This week', 'the week before'] : [nameOf(r, r.from), nameOf(r, r.prior.from)]
  return r.prior.whole ? `${now} beside ${then}` : `${now} so far, beside the same days of ${then}`
}

/** A column's name: "Mon 14", "1 to 7", "Jan". */
export const columnsOf = (r: Report): string[] =>
  r.cols.map(({ from, to }) => (r.period === 'week' ? dayjs(from).format('ddd D') : r.period === 'year' ? dayjs(from).format('MMM') : `${dayjs(from).format('D')} to ${dayjs(to).format('D')}`))

/** The next span, as its last part names it, and what the target written there becomes. */
export const NEXT_SAYS = {
  week: { becomes: (dates: string) => `It becomes a task across next week, ${dates}.`, example: 'Finish chapter three' },
  month: { becomes: (name: string) => `It becomes a goal for ${name}.`, example: 'Read two books, start to end' },
  year: { becomes: (name: string) => `It becomes a goal for ${name}.`, example: 'Learn to draw a face' }
} as const

/** What stood there before, under a number: nothing in a first span, nor where the app did not keep it yet. */
export const beforeOf = (r: Report, { before, since }: Counted, say: (n: number) => string = num): string =>
  r.first ? '' : since ? `Counted since ${dated(since, 'D MMMM')}` : before ? `${say(before)} ${thenOf(r)}` : `None ${thenOf(r)}`

/** How one number stands to another, said one way on the whole page. */
export const against = (a: number, b: number): string => {
  const more = Math.round((a / b - 1) * 100)
  return a >= b * 2 ? `${(a / b).toFixed(1)} times` : more ? `${num(Math.abs(more))}% ${more > 0 ? 'more' : 'less'}` : 'The same'
}
const sum = (list: number[]): number => list.reduce((all, n) => all + n, 0)
/** Shares that add up to 100: the biggest leftovers are rounded up. */
export const shares = (list: number[]): string[] => {
  const all = sum(list) || 1
  const exact = list.map((n) => (n / all) * 100)
  const out = exact.map(Math.floor)
  for (const i of [...exact.keys()].sort((a, b) => exact[b] - out[b] - (exact[a] - out[a])).slice(0, sum(list) ? 100 - sum(out) : 0)) out[i]++
  return out.map((n, i) => (n || !list[i] ? `${n}%` : '<1%'))
}
export const percent = (n: number, whole: number): string => (n && n / whole < 0.005 ? '<1%' : `${Math.round((n / (whole || 1)) * 100)}%`)
/** Time on the focus timer, in the narrow columns: a week's in minutes, a longer span's in hours. */
export const timeIn = (r: Report) => (minutes: number): string => (r.period === 'week' ? num(minutes) : minutes < 30 ? '<1 h' : `${num(Math.round(minutes / 60))} h`)
export const hourLong = (minutes: number): string => howLong(minutes, true)

export const KIND_SAYS: Record<ReportKind, { name: string; what: string; one: string }> = {
  note: { name: 'Raw notes', what: 'any note you gave no other kind', one: 'raw note' },
  quote: { name: 'Quotes', what: 'something somebody else said', one: 'quote' },
  passage: { name: 'Passages', what: 'picked out of something longer', one: 'passage' },
  word: { name: 'Terms', what: 'a word and what it means', one: 'term' },
  question: { name: 'Questions', what: 'something you want to find out', one: 'question' },
  link: { name: 'Links', what: 'a web page you saved', one: 'link' }
}
/** A private thing is counted and has no name. */
export const PRIVATE = 'A private note'

const PLACES: Record<Exclude<CameKind, 'you'>, string> = { older: 'your older notes', pdf: 'books', book: 'books', web: 'websites', film: 'videos', person: 'people', private: 'other places', none: 'other places' }
/** The line under the title. */
export const summaryOf = (r: Report): string => {
  const { on, of, since } = r.wrote
  const after = since ? ` since ${dated(since, 'D MMMM')}` : ''
  const days = !of ? '' : !on ? 'You didn’t write on any day.' : on < of ? `You wrote on ${num(on)} of ${since ? 'the ' : ''}${num(of)} days${after}.` : of === 1 ? `You wrote on ${since ? dated(since, 'D MMMM') : 'its first day'}.` : `You wrote on all ${num(of)} days${after}.`
  const mine = r.came.rows.find((one) => one.kind === 'you')?.n ?? 0
  const rest = r.added.n - mine
  const places = [...new Set(r.came.rows.flatMap((one) => (one.kind === 'you' ? [] : [PLACES[one.kind]])))].sort((a, b) => Number(a === 'other places') - Number(b === 'other places'))
  // On a week with no word written, notes with nothing in them yet are never called your own beside “You didn’t write”.
  const notes = !r.added.n ? '' : mine && !on ? `You added ${plural(r.added.n, 'note')}${rest ? `, and ${num(rest)} came from ${andList(places)}` : ''}.`
    : !rest ? (mine === 1 ? 'The one note you added names no source.' : `None of the ${num(mine)} notes you added names a source.`)
    : mine ? `${num(mine)} of the notes ${mine === 1 ? 'names' : 'name'} no source, and ${num(rest)} came from ${andList(places)}.`
      : `${r.added.n === 1 ? 'The one note' : `All ${num(r.added.n)} notes`} came from ${andList(places)}.`
  return [days, notes, r.gems.back.n ? `You went back to your gems ${times(r.gems.back.n)}.` : ''].filter(Boolean).join(' ')
}

const FIGURE_SAYS = {
  words: { did: 'written', holds: 'what you wrote', weighs: 1 / 50 },
  notes: { did: 'added', holds: 'the notes you added', weighs: 1 },
  gems: { did: 'made', holds: 'your gems', weighs: 3 },
  pages: { did: 'read', holds: 'what you read', weighs: 1 },
  tasks: { did: 'finished', holds: 'your tasks', weighs: 1 },
  cards: { did: 'answered', holds: 'your cards', weighs: 1 / 2 }
} as const
/** "44 notes added", "1 gem made". */
export const figureSaid = ({ what, n }: ReturnType<typeof figuresOf>[number]): string => `${plural(n, what.slice(0, -1))} ${FIGURE_SAYS[what].did}`
/** The one figure its stamp prints, one of the ticket's own: "44 notes added". The biggest, a gem weighing three notes, and fifty words or two answers one. */
export const headlineOf = (r: Report): string => {
  const [top] = figuresOf(r).sort((a, b) => b.n * FIGURE_SAYS[b.what].weighs - a.n * FIGURE_SAYS[a.what].weighs)
  return top ? figureSaid(top) : ''
}
/** What is in it, in one line: "what you wrote, the notes you added and your gems, beside the week before". */
export const holdsOf = (r: Report): string => `${andList(figuresOf(r).slice(0, 4).map(({ what }) => FIGURE_SAYS[what].holds))}${r.first ? '' : `, beside the ${r.period} before`}`

/** The busiest day, week or month of notes, told in kinds: what the table under it holds. */
export const exampleOf = (r: Report): string => {
  const at = r.added.by.indexOf(Math.max(...r.added.by))
  const parts = r.kinds.flatMap(({ kind, by }) => (by[at] ? [plural(by[at], KIND_SAYS[kind].one)] : []))
  const { from, to } = r.cols[at]
  const when = r.period === 'week' ? `on ${dayjs(from).format('dddd')}` : r.period === 'year' ? `in ${dayjs(from).format('MMMM')}` : `from ${dayjs(from).format('D')} to ${dayjs(to).format('D MMMM')}`
  return `For example, ${when} you added ${plural(r.added.by[at], 'note')}: ${andList(parts)}.${r.kinds.some((one) => (one.n || one.before) && one.by.includes(0)) ? ' A dot means none.' : ''}`
}

/** Where some notes came from: a row's name, and what that is (`mine`, for the notes you wrote yourself). */
export const cameSays = (one: Came, mine: string): { name: string; what: string } => {
  const what = { pdf: 'PDF', book: 'Book', web: 'Website', film: 'Film or video', person: 'Person' } as const
  if (one.kind === 'you') return { name: 'No source named', what: mine }
  if (one.kind === 'older') return { name: 'Your older notes', what: 'words you picked out of them' }
  if (one.kind === 'private') return { name: 'Private notes', what: '' }
  if (one.kind === 'none') return { name: 'No source kept', what: 'nothing says where they are from' }
  return { name: one.name, what: `${what[one.kind]}${one.fresh ? ', first time' : ''}` }
}
/** Where a named note is from, in a line under it: "from Meditations", or the month it was added. */
export const fromSays = ({ from, added }: Named): string => {
  if (from.kind === 'older') return from.name ? `From your note “${from.name}”` : 'From an older note of yours'
  if (from.kind === 'you' || from.kind === 'none' || from.kind === 'private' || !from.name) return `Added ${dayjs(added).format('MMMM YYYY')}`
  return `From ${from.name}`
}
/** A day as a list's last column says it: "Sat 19" in a week, "19 Dec" in a longer span. */
export const dayIn = (r: Report, day: string): string => dayjs(day).format(r.period === 'week' ? 'ddd D' : 'D MMM')
/** Since when a goal has had nothing. */
export const nothingSince = (touched: string | null): string => (touched ? `Nothing since ${dated(touched, 'D MMMM')}` : 'Nothing yet')
/** When a note was begun, under its name: "Started this week", "Started 3 November", "Started in April". */
export const begunSays = (r: Report, day: string): string => {
  if (r.period === 'week' && day >= r.from) return 'Started this week'
  return dayjs(r.till).diff(dayjs(day), 'month') < 3 ? `Started ${dated(day, 'D MMMM')}` : `Started in ${dayjs(day).format(dayjs(day).isSame(dayjs(r.from), 'year') ? 'MMMM' : 'MMMM YYYY')}`
}

/** What a count of words leaves out, said true for the days it is over: pasted ones were counted until 22 December 2026 (main/word-count.ts). */
export const leftOut = (from: string): string => (from < '2026-12-22' ? 'Quotes and imports don’t count. Pasted words did until 22 December 2026, and don’t since.' : 'Pasted words, quotes and imports don’t count.')
