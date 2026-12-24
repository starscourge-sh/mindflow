import { ipcMain } from 'electron'
import { database } from './captures'
import { dayjs, dayKey } from './dates'
import { ADDED_NOTE, bookOf as workOf, keptFrom as keptFromGems, SITE, sinceFresh, type KeptFrom } from './counts'
import { tagsIn, withoutTags } from './tag-words'
import { tagsBeside } from './property-tags'
import { gate, plain, settings } from './haligtree'
import { ask } from './reader'
import { ownPictures } from './own-pictures'
import type { Report } from './report-shape'
import { timesShown } from './shown-days'
import { LEARN_TAG } from './name'
import { LINK_ADDRESS } from './link-facts'
import { clip } from './clip'
import { ownWords } from './kept-things'
import { aboutYou, counted, feelingsIn, firstLine, journalDays, lastLine, linksIn, linksOf, mine, parse, stillKnew, wordsIn, type AboutYou, type Links } from './span-words'
import { feltIn } from './feeling-words'
import { wordsBetween, wordsOf, writtenBetween } from './word-count'

/** What a site gave a line from, said as a kind, never its address: "a video", "a thread", "a web page". */
const kindOfSite = (words: string): string => (/youtu/i.test(words) ? 'From a video' : /reddit|forum|news\.ycombinator/i.test(words) ? 'From a thread' : /podcast|spotify/i.test(words) ? 'From a podcast' : 'From a web page')

/**
 * Wrapped, read as a book: what a month or a year of your own book held, from the book itself. Lines you kept and
 * where they came from, a thought of yours beside the passage that sparked it, the sources you drew on, the themes you
 * came back to, the words you wrote and used most, the longest note, the run of days you wrote, and the journal's own
 * figures and its first and last lines. Private things are counted in totals and never named or quoted.
 *
 * `from` and `to` are local days ("2026-11-01", "2026-11-30"), both inside the span.
 */

export type WrapBook = {
  /** Words you typed or spoke in the span, in any note, quick capture or page of the Journal (word-log.ts); a paste, a quote and an import left out. */
  words: number
  /** The longest thing you wrote in it, by words; null with nothing written. */
  longest: { title: string; words: number } | null
  /** Your own words used most (four letters or more, common words left out), most first: at most twelve. */
  used: { word: string; n: number }[]
  /** One sentence of yours with the word used most in it, and what it was written in: the word shown where you used it. */
  usedLine: { text: string; title: string } | null
  /** The longest run of days with anything written, and where it began and ended. */
  streak: { n: number; from: string; to: string }
  /** Days with anything written. */
  wroteOn: string[]
  /** How many things were written on each of those days, so each day on the calendar is drawn as full as it was. */
  perDay: Record<string, number>
  /** A line of your own from each day written: the journal's first line that day, else a thought, a page or a note of yours from it. Private ones are never read. */
  dayLines: Record<string, string>
  /** The hour things were written most (0 to 23) and how many came in it; null with fewer than eight. */
  hour: { hour: number; n: number } | null
  /** Writing pages begun in it, and books set to Finished in it. */
  pages: number
  finished: { title: string; by: string | null }[]
  /** Gems kept in it; quotes among them, and how many different people said them. */
  kept: number
  quotes: number
  hands: number
  /** Lines you kept: quotes, best first (one with a thought of yours, then the shortest that still says something). */
  lines: { id: string; /** The note it was kept from. */ note: string | null; text: string; who: string | null; from: string | null; thought: string | null; /** Times it was put in front of you again (a hint, the Feed, you opening it): the one you went back to most leads. */ back: number; /** Kept from a website: never the span's closing line. */ site?: boolean }[]
  /** Thoughts you wrote beside a gem's passage in it (private ones counted, never shown). */
  margins: number
  /** One thought of yours, written beside the passage that sparked it. */
  thought: { text: string; passage: string; who: string | null; from: string | null; at: string } | null
  /** Where the lines came from, as a reading list: the work, its author, how many lines kept from it. */
  sources: { title: string; by: string | null; n: number }[]
  /** Where the quotes kept in the span came from, only from what was really kept: the person most quoted, the site whose pages gave most, and the lines from works (item 55). */
  keptFrom: KeptFrom
  /** Themes you came back to: tags, with how many notes and gems carried each, most first. */
  themes: { name: string; n: number; /** The notes and gems it is on. */ ids: string[] }[]
  /** The journal: days written, the longest run, the word that came most, its first and last lines. */
  journal: { days: number; run: { n: number; from: string; to: string }; word: { word: string; n: number } | null; first: { day: string; line: string } | null; last: { day: string; line: string } | null; written: string[]
    /** What the journal says about its writer (work list 131 and the owner's 20, 22 and 27 Nov asks), each read only from the entries and shown with the line it came from; never a diagnosis. */
    insight: JournalInsight }
  /**
   * Close the day's two answers in the span ("What went well today?", "What did you learn today?"), each with its
   * night, oldest first: the person's own lines, quoted as written (journal.ts).
   */
  nights: { well: { day: string; text: string }[]; learned: { day: string; text: string }[] }
  /** What your own journal and tasks show about you over time (work list 9), counted on this Mac; null when turned off or nothing to say. */
  about: AboutYou | null
  /**
   * How the things kept in the span link to one another (a note's own links to other notes), counted, never inferred:
   * the longest chain of notes each linking on to the next, with their names; how many notes link on to another; and
   * where two themes met, the two that are linked together most ("your #sistine notes linked to your #word-origins
   * notes 6 times") and how many times themes crossed in all. For "Your kind of curious" and the index of themes.
   */
  links: Links
  /** The same idea written several times in the span (book-repeats.ts), the notes oldest first: null with fewer than two. */
  again: { n: number; notes: { id: string; title: string; at: string }[] } | null
  /** The one note put in front of you most in the span, by the app (a hint, the Feed) or by you opening it: null under three. */
  back: { id: string; title: string; shown: number; opened: number; kept: string } | null
  /** What you still knew: the card you got right after the longest gap in the span, and how many you got right after a week or more. */
  known: { card: { prompt: string; days: number }; kept: number; of: number } | null
}

/** The longest run of days in `days` (sorted day keys), and its first and last day. */
const runOf = (days: string[]): { n: number; from: string; to: string } => {
  let best = { n: 0, from: days[0] ?? '', to: days[0] ?? '' }
  let n = 0
  let from = ''
  for (let i = 0; i < days.length; i++) {
    n = i && dayjs(days[i]).diff(dayjs(days[i - 1]), 'day') === 1 ? n + 1 : 1
    if (n === 1) from = days[i]
    if (n > best.n) best = { n, from, to: days[i] }
  }
  return best
}
export type JournalInsight = {
  /** The weekday written on most, and on how many of the days written. */
  weekday: { name: string; n: number } | null
  /** Words an entry, on average, and the fullest day. */
  perDay: number
  fullest: { day: string; words: number } | null
  /** The feeling words that came most, each with a line it came from; which way they leaned, lifts against weighs. */
  feelings: { word: string; n: number; line: string; day: string; lifts: boolean }[]
  lean: { lifts: number; weighs: number }
  /** The same span a year before: days written then, and the feeling word that came most then. */
  yearAgo: { days: number; word: string | null } | null
  /** Each day written, with how many words that lift and that weigh it held: the span's weather, day by day, nothing inferred. */
  moods: { day: string; lifts: number; weighs: number }[]
}
function journalInsight(entries: { day: string; text: string }[], from: string, to: string): JournalInsight {
  const db = database()
  const tally = new Map<number, number>()
  for (const one of entries) tally.set(dayjs(one.day).day(), (tally.get(dayjs(one.day).day()) ?? 0) + 1)
  const [best] = [...tally].sort((a, b) => b[1] - a[1])
  const sizes = entries.map((one) => ({ day: one.day, words: wordsIn(one.text).length }))
  const fullest = [...sizes].sort((a, b) => b.words - a.words)[0] ?? null
  const days = entries.map((one) => ({ day: one.day, felt: feltIn(one.text) }))
  const felt = feelingsIn(entries)
  const lean = { lifts: felt.filter((one) => one.lifts).reduce((n, one) => n + one.n, 0), weighs: felt.filter((one) => !one.lifts).reduce((n, one) => n + one.n, 0) }
  // The same span a year before, read the same way.
  const [then0, then1] = [dayjs(from).subtract(1, 'year').format('YYYY-MM-DD'), dayjs(to).subtract(1, 'year').format('YYYY-MM-DD')]
  const before = journalDays(db, then0, then1)
  const thenWords = before.flatMap(({ text }) => feltIn(text).map((one) => one.word))
  const thenTally = new Map<string, number>()
  for (const word of thenWords) thenTally.set(word, (thenTally.get(word) ?? 0) + 1)
  const thenWord = [...thenTally].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
  return {
    // A day of the week only when it really stands out: three or more entries, and a third of them or more.
    weekday: best && entries.length >= 4 && best[1] >= 3 && best[1] * 3 >= entries.length ? { name: dayjs().day(best[0]).format('dddd'), n: best[1] } : null,
    perDay: entries.length ? Math.round(sizes.reduce((n, one) => n + one.words, 0) / entries.length) : 0,
    fullest: fullest && fullest.words ? fullest : null,
    feelings: felt.slice(0, 4),
    lean,
    yearAgo: before.length ? { days: before.length, word: thenWord } : null,
    moods: days.map((one) => {
      // "good" and "low" mean too many other things to count a day by.
      const words = one.felt.filter(({ word }) => word !== 'good' && word !== 'low')
      return { day: one.day, lifts: words.filter((word) => word.lifts).length, weighs: words.filter((word) => !word.lifts).length }
    })
  }
}

const hasTable = (name: string): boolean => !!database().prepare("select 1 from sqlite_master where type = 'table' and name = ?").get(name)

/** How many times a note was put in front of you again in all its life: a day the app showed it (shown-days.ts), a day you opened it. */
function backCounter(db: ReturnType<typeof database>): (id: string) => number {
  const times = new Map<string, number>()
  const add = (id: string, n = 1): void => void times.set(id, (times.get(id) ?? 0) + n)
  try {
    for (const [id, n] of timesShown(db)) add(id, n)
    if (hasTable('note_open_days')) for (const row of db.prepare('select id, count(*) as n from note_open_days group by id').all() as { id: string; n: number }[]) add(row.id, row.n)
  } catch { /* an older book without them: no one went back to anything */ }
  return (id) => times.get(id) ?? 0
}

export async function wrapBook(asked: string, to: string): Promise<WrapBook> {
  const db = database()
  // From “Start fresh…” at the earliest (counts.ts `sinceFresh`): Journal days kept from the old book stay to read, but
  // feed no digest; its notes, words, hours and reviews count for nothing (the owner, 18 Dec: "ive just started afresh...?").
  const from = sinceFresh(db, asked)
  const [since, until] = [sinceFresh(db, dayjs(from).startOf('day').toISOString()), dayjs(to).endOf('day').toISOString()]
  const notes = db.prepare(`select id, title, body, kind, private, status, captured_at as at, fields from captures
    where ${ADDED_NOTE} and captured_at >= ? and captured_at <= ?`).all(since, until) as { id: string; title: string | null; body: string | null; kind: string; private: number; status: string; at: string; fields: string | null }[]
  // Gems: notes marked to remember in the span (kept-things.ts), a passage opened at the note it came from. A gem is a note too: it is written once below, never as a note and again as a gem.
  const gems = db.prepare(`select id, coalesce(origin_id, id) as note, title, body, kind, private, attribution, medium, remembered_at as at, fields,
      coalesce(nullif(page_url, ''), ${LINK_ADDRESS}, (select page_url from captures c where c.id = captures.origin_id)) as url from captures
    where remembered_at >= ? and remembered_at <= ? and status != 'discarded' and archived_at is null and superseded_by is null`).all(since, until) as { id: string; fields: string | null; note: string | null; title: string | null; body: string | null; kind: string; private: number; attribution: string | null; medium: string | null; at: string; url: string | null }[]
  const inNotes = new Set(notes.map((one) => one.id))
  const gemsOnly = gems.filter((one) => !inNotes.has(one.id))
  const glosses = db.prepare(`select g.item_id as item, g.body, g.created_at as at, n.title, n.body as passage, n.attribution, n.medium, n.private from glosses g join captures n on n.id = g.item_id
    where g.author = 'user' and n.remembered_at is not null and n.status != 'discarded' and n.archived_at is null and g.created_at >= ? and g.created_at <= ? order by g.created_at`).all(since, until) as { item: string; body: string; at: string; title: string | null; passage: string | null; attribution: string | null; medium: string | null; private: number }[]
  const days = db.prepare(`select day, body from day_pages where day >= ? and day <= ? and coalesce(body, '') not in ('', 'null', '""') order by day`).all(from, to) as { day: string; body: string }[]

  // Every written thing once, with its own words: a quote's or a passage's words are someone else's and count nowhere here.
  type Written = { title: string; text: string; at: string; open: boolean; own: boolean }
  const written: Written[] = [
    ...notes.map((one) => ({ title: (one.title ?? '').trim(), text: mine(plain(parse(one.body)), one.title), at: one.at, open: !one.private, own: ownWords(one.kind) })),
    ...gemsOnly.map((one) => ({ title: (one.title ?? '').trim(), text: mine(plain(parse(one.body)), one.title), at: one.at, open: !one.private, own: ownWords(one.kind) })),
    ...glosses.map((one) => ({ title: '', text: mine(one.body), at: one.at, open: !one.private, own: true })),
    ...days.map((one) => ({ title: dayjs(one.day).format('D MMMM'), text: mine(plain(parse(one.body))), at: dayjs(one.day).hour(12).toISOString(), open: true, own: true }))
  ].filter((one) => one.text.trim() || one.title)
  const own = written.filter((one) => one.own)
  // The words you wrote, and where: only those you typed or spoke (word-count.ts), the one count Stats and Today's line read
  // too. A note's own text can hold pasted words, so it is never counted for them.
  const mostWritten = writtenBetween(db, from, to).filter((one) => !one.private)
    .map((one) => ({ ...one, text: mine(plain(parse(one.body)), one.title) }))
    .map((one) => ({ ...one, title: one.kind === 'day' ? dayjs(one.id).format('D MMMM') : (one.title ?? '').trim() || clip(firstLine(one.text), 80) }))
  const long = mostWritten.find((one) => one.title)
  const wroteOn = [...new Set(written.map((one) => dayKey(one.at)))].filter((day) => day >= from && day <= to).sort()
  // `own` runs notes, gems, thoughts, then the journal, so read from its end the journal's line is the day's, where it has one.
  const dayLines: Record<string, string> = {}
  for (const one of own.filter((each) => each.open).reverse()) {
    const day = dayKey(one.at)
    const line = withoutTags(firstLine(one.text) || one.title).replace(/\s+/g, ' ').trim()
    if (day >= from && day <= to && line) dayLines[day] ??= clip(line, 200)
  }
  const hours = Array<number>(24).fill(0)
  for (const one of [...notes, ...gemsOnly]) hours[new Date(one.at).getHours()] += 1
  const order = hours.map((n, hour) => ({ hour, n })).sort((a, b) => b.n - a.n)
  const total = hours.reduce((sum, n) => sum + n, 0)

  // Lines: quotes kept, never private. One with a thought of yours first, then the most quotable length.
  const backOf = backCounter(db)
  const thoughtOf = new Map(glosses.filter((one) => !one.private).map((one) => [one.item, one.body.trim()]))
  const said = gems.filter((one) => !one.private && (one.kind === 'quote' || one.attribution))
    .map((one) => {
      const body = plain(parse(one.body))
      const text = tagsIn(`${one.title ?? ''} ${body}`).includes(LEARN_TAG) ? '' : withoutTags(mine(body) || one.title || '').replace(/\s+/g, ' ').trim()
      return { id: one.id, note: one.note, text, who: one.attribution?.trim() || null, from: workOf(one.medium), thought: thoughtOf.get(one.id) ?? null, back: backOf(one.id) }
    })
  const quotes = said.filter((one) => one.text.length >= 12 && one.text.length <= 320)
  const fit = (n: number): number => Math.abs(n - 90)
  // A website is never a voice or a work (the owner, 3 Dec: "Who said them: youtube.com, claude.ai"): a line from a
  // person or a work comes first; one a site gave stands only when there are too few others, and names no one.
  const fromSite = (one: { who: string | null; from: string | null }): boolean => (!!one.who && SITE.test(one.who)) || (!!one.from && SITE.test(one.from))
  // The line you went back to most leads (the owner, 8 Dec), a voice or a work still before a site; then the rest as before.
  const lines = [...quotes].sort((a, b) => Number(fromSite(a)) - Number(fromSite(b)) || b.back - a.back || Number(!!b.thought) - Number(!!a.thought) || Number(!!b.who) - Number(!!a.who) || fit(a.text.length) - fit(b.text.length)).slice(0, 8)
    .map((one) => (fromSite(one) ? { ...one, who: null, from: kindOfSite(`${one.who ?? ''} ${one.from ?? ''}`), site: true } : one))

  const sparked = glosses.filter((one) => !one.private && mine(one.body).trim())
    .map((one) => ({ text: mine(one.body).trim(), passage: (mine(plain(parse(one.passage))) || one.title || '').replace(/\s+/g, ' ').trim(), who: one.attribution?.trim() || null, from: workOf(one.medium), at: one.at }))
    .filter((one) => one.passage.length >= 12 && one.passage.length <= 360)
    .sort((a, b) => Number(!!b.who) - Number(!!a.who) || Math.abs(a.passage.length - 120) - Math.abs(b.passage.length - 120))[0] ?? null

  // The reading list: every work a kept line names, with its author, most lines first.
  const works = new Map<string, { title: string; by: string | null; n: number }>()
  for (const one of gems.filter((gem) => !gem.private && gem.medium)) {
    const title = workOf(one.medium)!
    // A website is not a work you read from: never a spine on the shelf.
    if (SITE.test(title)) continue
    const known = works.get(title.toLowerCase()) ?? { title, by: one.attribution?.trim() || null, n: 0 }
    known.n += 1
    known.by ??= one.attribution?.trim() || null
    works.set(title.toLowerCase(), known)
  }
  const sources = [...works.values()].sort((a, b) => b.n - a.n || a.title.localeCompare(b.title)).slice(0, 8)
  // Who the span's quotes were by, and which site's pages gave most: the one reading Stats shares (counts.ts keptFrom).
  const keptFrom = keptFromGems(gems)

  const tagCounts = new Map<string, number>()
  // The notes each tag is on, for a picture of its own (the digest's tag stamp prints one of them).
  const tagNotes = new Map<string, string[]>()
  for (const one of [...notes, ...gemsOnly].filter((item) => !item.private)) for (const tag of tagsBeside(tagsIn(`${one.title ?? ''} ${plain(parse(one.body))}`), one.fields)) {
    tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1)
    ;(tagNotes.get(tag) ?? tagNotes.set(tag, []).get(tag)!).push(one.id)
  }
  // The app's own lessons (#learn-haligtree) explain the app: never one of the person's themes.
  const themes = [...tagCounts].filter(([name, n]) => n >= 2 && name !== LEARN_TAG).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 12).map(([name, n]) => ({ name, n, ids: tagNotes.get(name) ?? [] }))

  // Books set to Finished in it: a book's status changed while the span ran (its last edit inside it).
  const finished = (db.prepare(`select label(title, body, named) as title, attribution as by from captures where status != 'discarded' and archived_at is null and private = 0 and json_valid(fields) and json_extract(fields, '$.status') = 'Finished' and coalesce(edited_at, captured_at) >= ? and coalesce(edited_at, captured_at) <= ?
    union all select title, attribution from nuggets where tier = 'goal' and binned_at is null and archived_at is null and private = 0 and json_valid(fields) and json_extract(fields, '$.status') = 'Finished' and coalesce(updated_at, created_at) >= ? and coalesce(updated_at, created_at) <= ?`).all(since, until, since, until) as { title: string | null; by: string | null }[])
    .map((one) => ({ title: withoutTags(one.title ?? '').trim(), by: one.by?.trim() || null })).filter((one) => one.title)

  // Close the day's answers, read only if their table is there (journal.ts makes it at start).
  const table = (name: string): boolean => !!db.prepare("select 1 from sqlite_master where type = 'table' and name = ?").get(name)
  const answers = table('journal') ? db.prepare('select day, question, answer from journal where day >= ? and day <= ? order by day').all(from, to) as { day: string; question: string; answer: string }[] : []
  const journaled = journalDays(db, from, to)
  const journalWord = counted(journaled.flatMap((one) => wordsIn(one.text))).find((one) => one.n >= 2) ?? null
  const used = counted(mostWritten.flatMap((one) => one.typed.split(' '))).filter((one) => one.n >= 2).slice(0, 12)
  // The sentence the top word sits in, nearest a quotable length (about ninety letters), from something open: every word of it one you wrote.
  const usedLine = used[0] ? mostWritten.flatMap((one) => {
    const typed = new Set(one.typed.split(' '))
    return one.text.split(/(?<=[.!?])\s+|\n+/).map((text) => ({ text: withoutTags(text).trim(), title: one.title })).filter((line) => wordsOf(line.text).every(({ word }) => typed.has(word)))
  })
    .filter((one) => one.text.length >= 30 && one.text.length <= 180 && new RegExp(`\\b${used[0].word}\\b`, 'i').test(one.text))
    .sort((a, b) => Math.abs(a.text.length - 90) - Math.abs(b.text.length - 90))[0] ?? null : null
  const nightly = (question: string): { day: string; text: string }[] => answers.filter((one) => one.question === question && /\p{L}/u.test(one.answer)).map((one) => ({ day: one.day, text: one.answer.trim() }))
  // How what was kept links together, from the notes' own links; never a private note's.
  const nameOf = (one: { title: string | null; body: string | null }): string => clip(withoutTags((one.title ?? '').trim()), 80) || clip(firstLine(plain(parse(one.body))), 80)
  const shared = [...notes, ...gemsOnly].filter((one) => !one.private)
  const links = linksOf(shared.map((one) => ({ id: one.id, name: nameOf(one), to: linksIn(parse(one.body)) })), themes)

  // The same idea written again and again (book-repeats.ts, asked of the reading thread): the span's own notes that say
  // nearly the same as two or more others. The biggest run of the span's own, shown oldest first.
  const mineNow = notes.filter((one) => !one.private && ownWords(one.kind) && (one.title ?? '').trim().length >= 12).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 80)
  const inSpan = new Map(mineNow.map((one) => [one.id, one.at]))
  let again: WrapBook['again'] = null
  if (inSpan.size >= 2 && !gate().blackout) {
    const repeats = await ask('repeats', [[...inSpan.keys()]]).catch(() => ({}))
    const best = Object.values(repeats).map((one) => ({ ...one, here: one.ids.filter((note) => inSpan.has(note.id)) })).filter((one) => one.here.length >= 2).sort((a, b) => b.here.length - a.here.length)[0]
    if (best) again = { n: best.here.length, notes: best.here.map((note) => ({ id: note.id, title: note.title, at: inSpan.get(note.id)! })).sort((a, b) => a.at.localeCompare(b.at)).slice(0, 4) }
  }

  // The note put in front of you most in the span: the days the app showed it (on your screen, read or not: shown-days.ts) and the days you opened it.
  const came = new Map<string, { shown: number; opened: number }>()
  const comes = (id: string, key: 'shown' | 'opened', n = 1): void => void came.set(id, { shown: 0, opened: 0, ...came.get(id), [key]: (came.get(id)?.[key] ?? 0) + n })
  try {
    for (const [id, n] of timesShown(db, from, to)) comes(id, 'shown', n)
    if (hasTable('note_open_days')) for (const row of db.prepare('select id, count(*) as n from note_open_days where day >= ? and day <= ? group by id').all(from, to) as { id: string; n: number }[]) comes(row.id, 'opened', row.n)
  } catch { /* an older book: nothing came back */ }
  let back: WrapBook['back'] = null
  for (const [id, one] of [...came].sort((a, b) => b[1].shown + b[1].opened - (a[1].shown + a[1].opened))) {
    if (one.shown + one.opened < 3) break
    const row = (db.prepare("select label('', body) as title, coalesce(remembered_at, captured_at) as made, private from captures where id = ? and status != 'discarded' and archived_at is null and superseded_by is null").get(id)
      ?? db.prepare("select gem_name(title, body) as title, created_at as made, private from nuggets where id = ? and binned_at is null and archived_at is null and tier = 'goal'").get(id)) as { title: string | null; made: string; private: number } | undefined
    const title = clip(withoutTags((row?.title ?? '').trim()), 90)
    if (!row || row.private || !title) continue
    back = { id, title, shown: one.shown, opened: one.opened, kept: row.made }
    break
  }

  // What you still knew: the card you got right after the longest wait in the span, and how many you got right after a week or more.
  const { card, kept, of } = stillKnew(db, since, until)
  const known: WrapBook['known'] = card && { card, kept, of }
  return {
    links, again, back, known,
    nights: { well: nightly('well'), learned: nightly('learned') },
    kept: gems.length,
    margins: glosses.length,
    quotes: said.length,
    hands: new Set(said.map((one) => one.who?.toLowerCase()).filter(Boolean)).size,
    words: wordsBetween(db, from, to),
    longest: long ? { title: long.title, words: long.words } : null,
    used,
    usedLine,
    streak: runOf(wroteOn),
    wroteOn,
    perDay: written.reduce<Record<string, number>>((all, one) => { const day = dayKey(one.at); if (day >= from && day <= to) all[day] = (all[day] ?? 0) + 1; return all }, {}),
    dayLines,
    hour: total >= 8 && order[0].n > order[1].n ? order[0] : null,
    // Notes begun in the span and kept in Writing, as Stats counts them (counts.ts `pages`).
    pages: notes.filter((one) => one.status === 'filed' && ownWords(one.kind)).length,
    finished: finished.slice(0, 6),
    lines,
    thought: sparked,
    sources,
    keptFrom,
    themes,
    journal: {
      days: journaled.length,
      run: runOf(journaled.map((one) => one.day)),
      word: journalWord,
      first: journaled[0] ? { day: journaled[0].day, line: firstLine(journaled[0].text) } : null,
      last: journaled.length > 1 ? { day: journaled.at(-1)!.day, line: lastLine(journaled.at(-1)!.text) } : null,
      written: journaled.map((one) => one.day),
      insight: journalInsight(journaled, from, to)
    },
    about: aboutYou(db, from, to)
  }
}

export function registerWrapBook(): void {
  ipcMain.handle('haligtree:wrap:book', (_event, from: string, to: string) => wrapBook(String(from).slice(0, 10), String(to).slice(0, 10)))
  // The plain report (report.ts), counted on the reading thread. Your pictures are added here, since telling a photo from
  // a screenshot needs the Mac's own eye; none with Settings' list pictures off.
  ipcMain.handle('haligtree:report', async (_event, id: unknown): Promise<Report> => {
    const report = await ask('report', [String(id), dayKey()])
    const own = settings().thumbnails === false ? null : await ownPictures(report.from, report.till, false)
    return { ...report, pictures: own && { n: own.pictures.length, left: own.left, newest: own.pictures.slice(-4).reverse().map(({ src, title, id, at }) => ({ src, title, id, at })) } }
  })
}
