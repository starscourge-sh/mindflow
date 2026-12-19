import { ipcMain } from 'electron'
import { database } from './captures'
import { dayjs, dayKey } from './dates'
import { bookOf as workOf, keptFrom as keptFromGems, SITE, sinceFresh, type KeptFrom } from './counts'
import { tagsIn, withoutTags } from './tag-words'
import { tagsBeside } from './property-tags'
import { gate, plain } from './haligtree'
import { ask } from './reader'
import { keyIds } from './book-feed'
import { LEARN_TAG } from './name'
import { ownLines } from './gem-worth'
import { LINK_ADDRESS } from './link-facts'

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

/** Words too common to say anything about a month: never "the word that came most". */
const STOP = new Set(`the and for are but not you all any can had her was one our out has his how its may new now old see two way who did get let put say she too use that with have this will your from they know want been good much some time very when come here just like long make many more only over such take than them well were what into also each then there their about would these other which could after first never where those being while again under might every because before should thing things think really still going today tomorrow yesterday something nothing anything everything though through without within around another always often once even back away down made said says does done doing came come went goes gone onto upon just maybe perhaps quite rather same seem seems whose whom whether itself myself yourself himself herself ourselves themselves cannot could would should shall must ought last next little less least most much lots enough every both either neither none several few week weeks month months year years days day morning evening night tonight one two three four five six seven eight nine ten first second third left right line lines kept keep part parts page pages note notes`.split(/\s+/))

export type WrapBook = {
  /** Words in everything you wrote in the span (notes caught, gems, pages, journal days, your thoughts on gems); quotes of other people's words left out. */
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
  /** The season's habits ticked in the span, most ticked first: each with the days it was ticked (journal.ts habit_days). */
  habits: { name: string; days: string[] }[]
  /** What your own journal and tasks show about you over time (work list 9), counted on this Mac; null when turned off or nothing to say. */
  about: AboutYou | null
  /**
   * How the things kept in the span link to one another (a note's own links to other notes), counted, never inferred:
   * the longest chain of notes each linking on to the next, with their names; how many notes link on to another; and
   * where two themes met, the two that are linked together most ("your #sistine notes linked to your #word-origins
   * notes 6 times") and how many times themes crossed in all. For "Your kind of curious" and the index of themes.
   */
  links: { chain: { n: number; names: string[] }; linked: number; meeting: { a: string; b: string; n: number } | null; crossings: number }
  /** The same idea written several times in the span (book-repeats.ts), the notes oldest first: null with fewer than two. */
  again: { n: number; notes: { id: string; title: string; at: string }[] } | null
  /** The one note put in front of you most in the span, by the app (a hint, the Feed) or by you opening it: null under three. */
  back: { id: string; title: string; shown: number; opened: number; kept: string } | null
  /** What you still knew: the card you got right after the longest gap in the span, and how many you got right after a week or more. */
  known: { card: { prompt: string; days: number }; kept: number; of: number } | null
}

/**
 * Patterns in your own words, each counted from the entries and shown with the lines it rests on, so you can check it
 * (the owner, 7 Dec). No diagnoses and no labels, and no model writes any of it: words counted, weeks counted, tasks counted.
 */
export type AboutYou = {
  /** Words your journal came back to in three or more different weeks, with the weeks counted and a line each came from. */
  returning: { word: string; weeks: number; days: number; line: string; day: string }[]
  /** Words written on three or more days of the span against the tasks closed (and still open) with that word in them. */
  doing: { word: string; wrote: number; closed: number; open: string | null; line: string; day: string }[]
  /** The same weeks a year before against now: days written a week and words an entry; and a line from then. */
  lastYear: { then: { days: number; perWeek: number; words: number }; now: { days: number; perWeek: number; words: number }; line: string; day: string } | null
}

const parse = (text: string | null): unknown => {
  try {
    return JSON.parse(text ?? 'null')
  } catch {
    return null
  }
}
/**
 * The person's own words in a text: none from the app's own lessons (tagged #learn-haligtree), and never the guide's
 * teaching lines (its opening lines up to its first "Try it:", and every "Try it" line), the rule the gem picker keeps
 * (gem-worth.ts ownLines). Wrapped never copies out a line the app wrote to teach itself.
 */
const mine = (text: string, title: string | null = ''): string => (tagsIn(`${title ?? ''} ${text}`).includes(LEARN_TAG) ? '' : ownLines(text.split('\n')).join('\n'))
const wordsIn = (text: string): string[] => text.split(/\s+/).filter((word) => /\p{L}|\p{N}/u.test(word))
/** A sentence's worth of a page: its first line with words in it, cut at a sentence's end where one falls early. */
const firstLine = (text: string): string => {
  const line = text.split('\n').map((one) => one.trim()).find((one) => /\p{L}/u.test(one)) ?? ''
  const stop = line.search(/[.!?](\s|$)/)
  return (stop > 24 && stop < 200 ? line.slice(0, stop + 1) : line).trim()
}
/** The last sentence with words in it. */
const lastLine = (text: string): string => {
  const lines = text.split('\n').map((one) => one.trim()).filter((one) => /\p{L}/u.test(one))
  const line = lines.at(-1) ?? ''
  const sentences = line.match(/[^.!?]+[.!?]+(\s|$)/g)
  return (sentences && sentences.length > 1 && line.length > 200 ? sentences.at(-1)! : line).trim()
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
/**
 * The words of the app itself and of keeping notes in it, never what the person thinks about (the 3 Dec critique:
 * "book", "read", "list", "open", "look" and "tasks" came top, the app's own vocabulary).
 */
const TOOLING = new Set(['book', 'books', 'read', 'reads', 'reading', 'list', 'lists', 'open', 'opened', 'look', 'looks', 'looking', 'task', 'tasks', 'todo', 'todos', 'review', 'reviews', 'card', 'cards', 'gem', 'gems', 'inbox', 'capture', 'captures', 'captured', 'journal', 'digest', 'haligtree', 'app', 'apps', 'link', 'links', 'click', 'clicked', 'button', 'page', 'want', 'wants', 'need', 'needs', 'used', 'using', 'add', 'added', 'adding', 'make', 'makes', 'made', 'file', 'files', 'folder', 'folders', 'save', 'saved', 'tag', 'tags', 'item', 'items', 'write', 'wrote', 'written', 'writing', 'thing', 'stuff', 'idea', 'ideas', 'also'])
/** One key for the forms of a word ("reading", "reads" and "read"; "books" and "book"), so they are counted together. */
const stemOf = (word: string): string => word.replace(/(?:ings?|ed|es|s)$/, '') || word
const counted = (words: string[]): { word: string; n: number }[] => {
  const counts = new Map<string, number>()
  // Each stem's forms and how often each came, so the word shown is the form you wrote most.
  const forms = new Map<string, Map<string, number>>()
  for (const raw of words) {
    const word = raw.toLowerCase().replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '').replace(/['’]s$/, '')
    if (word.length < 4 || STOP.has(word) || TOOLING.has(word) || !/^\p{L}+$/u.test(word)) continue
    const stem = word.length > 5 ? stemOf(word) : word
    counts.set(stem, (counts.get(stem) ?? 0) + 1)
    const seen = forms.get(stem) ?? new Map<string, number>()
    seen.set(word, (seen.get(word) ?? 0) + 1)
    forms.set(stem, seen)
  }
  const said = (stem: string): string => [...(forms.get(stem) ?? [])].sort((a, b) => b[1] - a[1])[0]?.[0] ?? stem
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([stem, n]) => ({ word: said(stem), n }))
}

/**
 * The words people use for how they feel, as plain words to look for (no model, nothing inferred): the ones that lift
 * and the ones that weigh, so the page can say which way the month leaned, with the line each came from.
 */
const LIFTS = ['glad', 'grateful', 'thankful', 'happy', 'calm', 'proud', 'excited', 'hopeful', 'rested', 'content', 'joy', 'relieved', 'loved', 'peaceful', 'good']
const WEIGHS = ['tired', 'anxious', 'worried', 'stressed', 'sad', 'angry', 'lonely', 'frustrated', 'overwhelmed', 'afraid', 'bored', 'exhausted', 'restless', 'low']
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
  const feelings = new Map<string, { n: number; line: string; day: string }>()
  for (const one of entries) {
    for (const sentence of one.text.split(/(?<=[.!?])\s+|\n+/)) {
      for (const word of new Set(sentence.toLowerCase().match(/\p{L}+/gu) ?? [])) {
        if (!LIFTS.includes(word) && !WEIGHS.includes(word)) continue
        const was = feelings.get(word)
        feelings.set(word, { n: (was?.n ?? 0) + 1, line: was?.line ?? sentence.trim().slice(0, 160), day: was?.day ?? one.day })
      }
    }
  }
  const felt = [...feelings].map(([word, one]) => ({ word, ...one, lifts: LIFTS.includes(word) })).sort((a, b) => b.n - a.n).filter((one) => (one.word !== 'good' && one.word !== 'low') || one.n >= 3)
  const lean = { lifts: felt.filter((one) => one.lifts).reduce((n, one) => n + one.n, 0), weighs: felt.filter((one) => !one.lifts).reduce((n, one) => n + one.n, 0) }
  // The same span a year before, read the same way.
  const [then0, then1] = [dayjs(from).subtract(1, 'year').format('YYYY-MM-DD'), dayjs(to).subtract(1, 'year').format('YYYY-MM-DD')]
  const before = (db.prepare(`select day, body from day_pages where day >= ? and day <= ? and coalesce(body, '') not in ('', 'null', '""')`).all(then0, then1) as { day: string; body: string }[])
    .map((one) => mine(plain(parse(one.body)))).filter((text) => /\p{L}/u.test(text))
  const thenWords = before.flatMap((text) => text.toLowerCase().match(/\p{L}+/gu) ?? []).filter((word) => LIFTS.includes(word) || WEIGHS.includes(word))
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
    moods: entries.map((one) => {
      // "good" and "low" mean too many other things to count a day by.
      const words = (one.text.toLowerCase().match(/\p{L}+/gu) ?? []).filter((word) => word !== 'good' && word !== 'low')
      return { day: one.day, lifts: words.filter((word) => LIFTS.includes(word)).length, weighs: words.filter((word) => WEIGHS.includes(word)).length }
    })
  }
}

/** The lines of a day's words that hold a word, as sentences (a stem of it, in any form). */
const lineWith = (text: string, stem: string): string => {
  const hit = text.split(/(?<=[.!?])\s+|\n+/).map((one) => withoutTags(one).trim()).filter((one) => one.length >= 20 && (one.toLowerCase().match(/\p{L}+/gu) ?? []).some((word) => word.length > 3 && (word.length > 5 ? stemOf(word) : word) === stem))
  return (hit.sort((a, b) => Math.abs(a.length - 90) - Math.abs(b.length - 90))[0] ?? '').slice(0, 180)
}
/** Words a journal is full of without being about them ("Read: chapter 15", "Glad of: the answer"): never a theme you keep returning to. */
const FILLER = new Set(['chapter', 'chapters', 'answer', 'answers', 'lecture', 'lectures', 'lecturer', 'before', 'early', 'later', 'started', 'finished', 'finish', 'began', 'begin', 'again', 'together', 'people', 'person', 'always', 'enough', 'actually', 'which', 'learnt', 'learned', 'wrote', 'writing', 'reading', 'coffee', 'minute', 'minutes', 'hour', 'hours'])
/** The words of a text worth counting: five letters or more, not the common words, the filler nor the app's own. */
const stems = (text: string, least = 5): Set<string> => {
  const out = new Set<string>()
  for (const raw of text.toLowerCase().match(/\p{L}+/gu) ?? []) {
    const word = raw.replace(/['’]s$/, '')
    if (word.length < least || STOP.has(word) || TOOLING.has(word) || FILLER.has(word)) continue
    out.add(word.length > 5 ? stemOf(word) : word)
  }
  return out
}

/**
 * Patterns across your journal and your tasks (work list 9, the owner's 7 Dec shape): what you keep coming back to, what
 * you write about against what you did, and this span against the same one a year ago. Journal days are the pages
 * you wrote; nothing here is private beyond the journal itself, which stays on this Mac and is read by no model and no
 * outside tool. Null when turned off in Settings, or when the book has too little to say.
 */
function aboutYou(from: string, to: string): AboutYou | null {
  const db = database()
  const on = db.prepare("select value from settings where key = 'aboutYou'").get() as { value: string } | undefined
  if (on && JSON.parse(on.value) === false) return null
  // Journal days from “Start fresh…” on only: a word the old book kept returning to is not one you return to now.
  const pages = (db.prepare(`select day, body from day_pages where day >= ? and day <= ? and coalesce(body, '') not in ('', 'null', '""') order by day`).all(sinceFresh(db, '0000-00-00'), to) as { day: string; body: string }[])
    .map((one) => ({ day: one.day, text: mine(plain(parse(one.body))) })).filter((one) => /\p{L}/u.test(one.text))
  const inSpan = pages.filter((one) => one.day >= from)

  // 1. What you keep returning to: a word in three or more different weeks of your journal, and in this span.
  const weeksOf = new Map<string, Set<string>>()
  const daysOf = new Map<string, string[]>()
  for (const one of pages) {
    const week = dayKey(dayjs(one.day).startOf('week'))
    for (const stem of stems(one.text)) {
      weeksOf.set(stem, (weeksOf.get(stem) ?? new Set()).add(week))
      ;(daysOf.get(stem) ?? daysOf.set(stem, []).get(stem)!).push(one.day)
    }
  }
  const nowStems = new Set(inSpan.flatMap((one) => [...stems(one.text)]))
  const returning = [...weeksOf].filter(([stem, weeks]) => weeks.size >= 3 && nowStems.has(stem))
    .sort((a, b) => b[1].size - a[1].size || (daysOf.get(b[0])?.length ?? 0) - (daysOf.get(a[0])?.length ?? 0) || a[0].localeCompare(b[0])).slice(0, 3)
    .flatMap(([stem, weeks]) => {
      const days = daysOf.get(stem) ?? []
      // The line is the latest one that holds it, so what you see is what you wrote most recently.
      const day = [...days].reverse().find((one) => lineWith(pages.find((page) => page.day === one)?.text ?? '', stem))
      const line = day ? lineWith(pages.find((page) => page.day === day)!.text, stem) : ''
      const shown = pages.flatMap((page) => (page.text.toLowerCase().match(/\p{L}+/gu) ?? []).filter((word) => word.length > 3 && (word.length > 5 ? stemOf(word) : word) === stem))
      const word = [...new Set(shown)].sort((a, b) => shown.filter((x) => x === b).length - shown.filter((x) => x === a).length)[0] ?? stem
      return line && day ? [{ word, weeks: weeks.size, days: days.length, line, day }] : []
    })

  // 2. What you wrote about against what you did: words on three or more journal days of the span, and the tasks closed with that word.
  const closed = db.prepare(`select t.title, count(*) n from task_done d join tasks t on t.id = d.task_id where date(d.done_at, 'localtime') between ? and ? and t.status != 'dropped' and t.private = 0 group by t.id`).all(from, to) as { title: string; n: number }[]
  // Not one in Maybe (held): after Start fresh the old book's tasks are put away, never "still open" in a digest.
  const open = db.prepare("select title from tasks where status = 'open' and held_at is null and private = 0").all() as { title: string }[]
  const closedBy = new Map<string, number>()
  for (const one of closed) for (const stem of stems(withoutTags(one.title), 4)) closedBy.set(stem, (closedBy.get(stem) ?? 0) + one.n)
  const openBy = new Map<string, string>()
  for (const one of open) for (const stem of stems(withoutTags(one.title), 4)) if (!openBy.has(stem)) openBy.set(stem, withoutTags(one.title).trim())
  const wroteBy = new Map<string, string[]>()
  for (const one of inSpan) for (const stem of stems(one.text, 4)) (wroteBy.get(stem) ?? wroteBy.set(stem, []).get(stem)!).push(one.day)
  const doing = [...wroteBy].filter(([stem, days]) => days.length >= 3 && (closedBy.has(stem) || openBy.has(stem)))
    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0])).slice(0, 3)
    .flatMap(([stem, days]) => {
      const day = [...days].reverse().find((one) => lineWith(inSpan.find((page) => page.day === one)?.text ?? '', stem))
      const line = day ? lineWith(inSpan.find((page) => page.day === day)!.text, stem) : ''
      const word = (line.toLowerCase().match(/\p{L}+/gu) ?? []).find((one) => one.length > 3 && (one.length > 5 ? stemOf(one) : one) === stem) ?? stem
      return line && day ? [{ word, wrote: days.length, closed: closedBy.get(stem) ?? 0, open: closedBy.has(stem) ? null : openBy.get(stem) ?? null, line, day }] : []
    })

  // 3. This time last year: the same span a year before, as days a week and words an entry.
  const [then0, then1] = [dayjs(from).subtract(1, 'year').format('YYYY-MM-DD'), dayjs(to).subtract(1, 'year').format('YYYY-MM-DD')]
  const before = pages.filter((one) => one.day >= then0 && one.day <= then1)
  const weeks = Math.max(1, dayjs(to).diff(dayjs(from), 'day') / 7 + 1 / 7)
  const figures = (list: { text: string }[]): { days: number; perWeek: number; words: number } => ({ days: list.length, perWeek: Math.round((list.length / weeks) * 10) / 10, words: list.length ? Math.round(list.reduce((n, one) => n + wordsIn(one.text).length, 0) / list.length) : 0 })
  const fullest = [...before].sort((a, b) => wordsIn(b.text).length - wordsIn(a.text).length)[0]
  const lastYear = fullest && inSpan.length ? { then: figures(before), now: figures(inSpan), line: firstLine(fullest.text).slice(0, 180), day: fullest.day } : null

  return returning.length || doing.length || lastYear ? { returning, doing, lastYear } : null
}

/** The ids a note's words link to (its `noteLink` chips), in order, each once. */
const linksIn = (body: unknown): string[] => {
  const found = new Set<string>()
  const walk = (node: unknown): void => {
    if (!node || typeof node !== 'object') return
    const one = node as { type?: string; attrs?: { id?: unknown }; content?: unknown[] }
    if (one.type === 'noteLink' && typeof one.attrs?.id === 'string') found.add(one.attrs.id)
    for (const kid of one.content ?? []) walk(kid)
  }
  walk(body)
  return [...found]
}

const hasTable = (name: string): boolean => !!database().prepare("select 1 from sqlite_master where type = 'table' and name = ?").get(name)

/** How many times a note was put in front of you again in all its life: a hint, a day of the Feed, a day you opened it. */
function backCounter(db: ReturnType<typeof database>): (id: string) => number {
  const times = new Map<string, number>()
  const add = (id: string, n = 1): void => void times.set(id, (times.get(id) ?? 0) + n)
  try {
    for (const row of db.prepare('select nugget_id as id, count(*) as n from hint_events group by nugget_id').all() as { id: string; n: number }[]) add(row.id, row.n)
    for (const row of db.prepare('select keys from feed_days').all() as { keys: string }[]) for (const key of (parse(row.keys) as string[] | null) ?? []) for (const id of keyIds(key)) add(id)
    if (hasTable('note_open_days')) for (const row of db.prepare('select id, count(*) as n from note_open_days group by id').all() as { id: string; n: number }[]) add(row.id, row.n)
  } catch { /* an older book without them: no one went back to anything */ }
  return (id) => times.get(id) ?? 0
}

/**
 * How the things kept in the span link to one another, from their own links (`noteLink`). `chain`: the longest run of
 * notes each linking on to the next, followed one way and never round a loop. `meeting`: the two themes whose notes
 * linked across most. Names are the notes' own (private ones are never read in).
 */
function linksOf(items: { id: string; name: string; body: unknown }[], themes: { name: string; ids: string[] }[]): WrapBook['links'] {
  const ids = new Set(items.map((one) => one.id))
  const out = new Map(items.map((one) => [one.id, linksIn(one.body).filter((to) => to !== one.id)]))
  const named = new Map(items.map((one) => [one.id, one.name]))
  const memo = new Map<string, string[]>()
  const going = new Set<string>()
  const longest = (id: string): string[] => {
    const known = memo.get(id)
    if (known) return known
    if (going.has(id)) return []
    going.add(id)
    let best: string[] = []
    for (const to of out.get(id) ?? []) if (ids.has(to)) { const run = longest(to); if (run.length > best.length) best = run }
    going.delete(id)
    const run = [id, ...best]
    memo.set(id, run)
    return run
  }
  let chain: string[] = []
  if (items.length <= 5000) for (const one of items) { const run = longest(one.id); if (run.length > chain.length) chain = run }
  const themesOf = new Map<string, string[]>()
  for (const theme of themes) for (const id of theme.ids) (themesOf.get(id) ?? themesOf.set(id, []).get(id)!).push(theme.name)
  const met = new Map<string, number>()
  for (const [from, to] of out) for (const target of to) for (const a of themesOf.get(from) ?? []) for (const b of themesOf.get(target) ?? []) {
    if (a === b) continue
    const key = [a, b].sort().join('\u0000')
    met.set(key, (met.get(key) ?? 0) + 1)
  }
  const [top] = [...met].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]))
  return {
    chain: { n: chain.length >= 2 ? chain.length : 0, names: chain.length >= 2 ? chain.map((id) => named.get(id) ?? '').filter(Boolean) : [] },
    linked: [...out.values()].filter((to) => to.length > 0).length,
    meeting: top && top[1] >= 2 ? { a: top[0].split('\u0000')[0], b: top[0].split('\u0000')[1], n: top[1] } : null,
    crossings: [...met.values()].reduce((sum, n) => sum + n, 0)
  }
}

export async function wrapBook(asked: string, to: string): Promise<WrapBook> {
  const db = database()
  // From “Start fresh…” at the earliest (counts.ts `sinceFresh`): Journal days kept from the old book stay to read, but
  // feed no digest; its notes, words, hours and reviews count for nothing (the owner, 18 Dec: "ive just started afresh...?").
  const from = sinceFresh(db, asked)
  const [since, until] = [sinceFresh(db, dayjs(from).startOf('day').toISOString()), dayjs(to).endOf('day').toISOString()]
  const notes = db.prepare(`select id, title, body, case when kind = 'passage' then coalesce(kind_was, 'note') else kind end as kind, private, status, captured_at as at, fields from captures
    where status != 'discarded' and archived_at is null and captured_at >= ? and captured_at <= ?`).all(since, until) as { id: string; title: string | null; body: string | null; kind: string; private: number; status: string; at: string; fields: string | null }[]
  // Gems: notes marked to remember in the span (kept-things.ts), a passage by the kind it had before it was lifted and
  // opened at the note it came from. A gem is a note too: it is written once below, never as a note and again as a gem.
  const gems = db.prepare(`select id, coalesce(origin_id, id) as note, title, body, case when kind = 'passage' then coalesce(kind_was, 'note') else kind end as kind, private, attribution, medium, remembered_at as at, fields,
      coalesce(nullif(page_url, ''), ${LINK_ADDRESS}, (select page_url from captures c where c.id = captures.origin_id)) as url from captures
    where remembered_at >= ? and remembered_at <= ? and status != 'discarded' and archived_at is null and superseded_by is null`).all(since, until) as { id: string; fields: string | null; note: string | null; title: string | null; body: string | null; kind: string; private: number; attribution: string | null; medium: string | null; at: string; url: string | null }[]
  const inNotes = new Set(notes.map((one) => one.id))
  const gemsOnly = gems.filter((one) => !inNotes.has(one.id))
  const glosses = db.prepare(`select g.item_id as item, g.body, g.created_at as at, n.title, n.body as passage, n.attribution, n.medium, n.private from glosses g join captures n on n.id = g.item_id
    where g.author = 'user' and n.remembered_at is not null and n.status != 'discarded' and n.archived_at is null and g.created_at >= ? and g.created_at <= ? order by g.created_at`).all(since, until) as { item: string; body: string; at: string; title: string | null; passage: string | null; attribution: string | null; medium: string | null; private: number }[]
  const days = db.prepare(`select day, body from day_pages where day >= ? and day <= ? and coalesce(body, '') not in ('', 'null', '""') order by day`).all(from, to) as { day: string; body: string }[]

  // Every written thing once, with its own words: a quote's words are someone else's and count nowhere here.
  type Written = { title: string; text: string; at: string; open: boolean; own: boolean }
  const written: Written[] = [
    ...notes.map((one) => ({ title: (one.title ?? '').trim(), text: mine(plain(parse(one.body)), one.title), at: one.at, open: !one.private, own: one.kind !== 'quote' })),
    ...gemsOnly.map((one) => ({ title: (one.title ?? '').trim(), text: mine(plain(parse(one.body)), one.title), at: one.at, open: !one.private, own: one.kind !== 'quote' && one.kind !== 'word' })),
    ...glosses.map((one) => ({ title: '', text: mine(one.body), at: one.at, open: !one.private, own: true })),
    ...days.map((one) => ({ title: dayjs(one.day).format('D MMMM'), text: mine(plain(parse(one.body))), at: dayjs(one.day).hour(12).toISOString(), open: true, own: true }))
  ].filter((one) => one.text.trim() || one.title)
  const own = written.filter((one) => one.own)
  const words = own.reduce((sum, one) => sum + wordsIn(one.text).length, 0)
  const long = own.filter((one) => one.open).map((one) => ({ title: one.title || firstLine(one.text).slice(0, 80), words: wordsIn(one.text).length })).sort((a, b) => b.words - a.words)[0]
  const wroteOn = [...new Set(written.map((one) => dayKey(one.at)))].filter((day) => day >= from && day <= to).sort()
  // `own` runs notes, gems, thoughts, then the journal, so read from its end the journal's line is the day's, where it has one.
  const dayLines: Record<string, string> = {}
  for (const one of own.filter((each) => each.open).reverse()) {
    const day = dayKey(one.at)
    const line = withoutTags(firstLine(one.text) || one.title).replace(/\s+/g, ' ').trim()
    if (day >= from && day <= to && line) dayLines[day] ??= line.slice(0, 200)
  }
  const hours = Array<number>(24).fill(0)
  for (const one of [...notes, ...gemsOnly]) hours[new Date(one.at).getHours()] += 1
  const order = hours.map((n, hour) => ({ hour, n })).sort((a, b) => b.n - a.n)
  const total = hours.reduce((sum, n) => sum + n, 0)

  // Lines: quotes kept, never private. One with a thought of yours first, then the most quotable length.
  // Times a note was put in front of you again in all its life: a hint, a day of the Feed, a day you opened it.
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
  const finished = (db.prepare(`select title, attribution as by from captures where status != 'discarded' and archived_at is null and private = 0 and json_valid(fields) and json_extract(fields, '$.status') = 'Finished' and coalesce(edited_at, captured_at) >= ? and coalesce(edited_at, captured_at) <= ?
    union all select title, attribution from nuggets where tier = 'goal' and binned_at is null and archived_at is null and private = 0 and json_valid(fields) and json_extract(fields, '$.status') = 'Finished' and coalesce(updated_at, created_at) >= ? and coalesce(updated_at, created_at) <= ?`).all(since, until, since, until) as { title: string | null; by: string | null }[])
    .map((one) => ({ title: withoutTags(one.title ?? '').trim(), by: one.by?.trim() || null })).filter((one) => one.title)

  // Close the day's answers and the habits ticked, read only if their tables are there (journal.ts makes them at start).
  const table = (name: string): boolean => !!db.prepare("select 1 from sqlite_master where type = 'table' and name = ?").get(name)
  const answers = table('journal') ? db.prepare('select day, question, answer from journal where day >= ? and day <= ? order by day').all(from, to) as { day: string; question: string; answer: string }[] : []
  // A day in the journal is its page or its answers to Close the day: a night that answered "What went well today?" was
  // written in the journal, so "You wrote in your journal on 8 days" never sits two pages from "22 nights of" it.
  const byDay = new Map(days.map((one) => [one.day, mine(plain(parse(one.body)))]))
  for (const one of answers) if (/\p{L}/u.test(one.answer)) byDay.set(one.day, `${byDay.get(one.day) ?? ''}\n${one.answer.trim()}`.trim())
  const journalDays = [...byDay].sort(([a], [b]) => a.localeCompare(b)).map(([day, text]) => ({ day, text })).filter((one) => /\p{L}/u.test(one.text))
  const journalWord = counted(journalDays.flatMap((one) => wordsIn(one.text))).find((one) => one.n >= 2) ?? null
  const used = counted(own.filter((one) => one.open).flatMap((one) => wordsIn(one.text))).filter((one) => one.n >= 2).slice(0, 12)
  // The sentence the top word sits in, nearest a quotable length (about ninety letters), from something open.
  const usedLine = used[0] ? own.filter((one) => one.open).flatMap((one) => one.text.split(/(?<=[.!?])\s+|\n+/).map((text) => ({ text: withoutTags(text).trim(), title: one.title })))
    .filter((one) => one.text.length >= 30 && one.text.length <= 180 && new RegExp(`\\b${used[0].word}\\b`, 'i').test(one.text))
    .sort((a, b) => Math.abs(a.text.length - 90) - Math.abs(b.text.length - 90))[0] ?? null : null
  const nightly = (question: string): { day: string; text: string }[] => answers.filter((one) => one.question === question && /\p{L}/u.test(one.answer)).map((one) => ({ day: one.day, text: one.answer.trim() }))
  const ticks = table('habit_days') ? db.prepare('select day, habit from habit_days where day >= ? and day <= ? order by day').all(from, to) as { day: string; habit: string }[] : []
  const byHabit = new Map<string, string[]>()
  for (const one of ticks) (byHabit.get(one.habit) ?? byHabit.set(one.habit, []).get(one.habit)!).push(one.day)
  // How what was kept links together, from the notes' own links; never a private note's.
  const nameOf = (one: { title: string | null; body: string | null }): string => withoutTags((one.title ?? '').trim()).slice(0, 80) || firstLine(plain(parse(one.body))).slice(0, 80)
  const shared = [...notes, ...gemsOnly].filter((one) => !one.private)
  const links = linksOf(shared.map((one) => ({ id: one.id, name: nameOf(one), body: parse(one.body) })), themes)

  // The same idea written again and again (book-repeats.ts, asked of the reading thread): the span's own notes that say
  // nearly the same as two or more others. The biggest run of the span's own, shown oldest first.
  const mineNow = notes.filter((one) => !one.private && one.kind !== 'quote' && (one.title ?? '').trim().length >= 12).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 80)
  const inSpan = new Map(mineNow.map((one) => [one.id, one.at]))
  let again: WrapBook['again'] = null
  if (inSpan.size >= 2 && !gate().blackout) {
    const repeats = await ask('repeats', [[...inSpan.keys()]]).catch(() => ({}))
    const best = Object.values(repeats).map((one) => ({ ...one, here: one.ids.filter((note) => inSpan.has(note.id)) })).filter((one) => one.here.length >= 2).sort((a, b) => b.here.length - a.here.length)[0]
    if (best) again = { n: best.here.length, notes: best.here.map((note) => ({ id: note.id, title: note.title, at: inSpan.get(note.id)! })).sort((a, b) => a.at.localeCompare(b.at)).slice(0, 4) }
  }

  // The note put in front of you most in the span, by the app (a hint, a day of the Feed) or by you opening it.
  const came = new Map<string, { shown: number; opened: number }>()
  const comes = (id: string, key: 'shown' | 'opened', n = 1): void => void came.set(id, { shown: 0, opened: 0, ...came.get(id), [key]: (came.get(id)?.[key] ?? 0) + n })
  try {
    for (const row of db.prepare('select nugget_id as id, count(*) as n from hint_events where shown_at >= ? and shown_at <= ? group by nugget_id').all(since, until) as { id: string; n: number }[]) comes(row.id, 'shown', row.n)
    for (const row of db.prepare('select keys from feed_days where day >= ? and day <= ?').all(from, to) as { keys: string }[]) for (const key of (parse(row.keys) as string[] | null) ?? []) for (const id of keyIds(key)) comes(id, 'shown')
    if (hasTable('note_open_days')) for (const row of db.prepare('select id, count(*) as n from note_open_days where day >= ? and day <= ? group by id').all(from, to) as { id: string; n: number }[]) comes(row.id, 'opened', row.n)
  } catch { /* an older book: nothing came back */ }
  let back: WrapBook['back'] = null
  for (const [id, one] of [...came].sort((a, b) => b[1].shown + b[1].opened - (a[1].shown + a[1].opened))) {
    if (one.shown + one.opened < 3) break
    const row = (db.prepare("select label('', body) as title, coalesce(remembered_at, captured_at) as made, private from captures where id = ? and status != 'discarded' and archived_at is null and superseded_by is null").get(id)
      ?? db.prepare("select gem_name(title, body) as title, created_at as made, private from nuggets where id = ? and binned_at is null and archived_at is null and tier = 'goal'").get(id)) as { title: string | null; made: string; private: number } | undefined
    const title = withoutTags((row?.title ?? '').trim()).slice(0, 90)
    if (!row || row.private || !title) continue
    back = { id, title, shown: one.shown, opened: one.opened, kept: row.made }
    break
  }

  // What you still knew: the card you got right after the longest wait in the span, and how many you got right after a week or more.
  let known: WrapBook['known'] = null
  try {
    const gaps = 'select item_id, grade, reviewed_at, julianday(reviewed_at) - julianday(lag(reviewed_at) over (partition by item_id order by reviewed_at)) as gap from review_log'
    const long = db.prepare(`select n.prompt as prompt, gem_name(n.title, n.body) as title, label('', n.body) as answer, g.gap as gap from (${gaps}) g join nuggets n on n.id = g.item_id
      where g.grade > 1 and g.gap is not null and g.gap >= 7 and g.reviewed_at >= ? and g.reviewed_at <= ? and n.private = 0 and n.archived_at is null order by g.gap desc limit 1`).get(since, until) as { prompt: string | null; title: string; answer: string | null; gap: number } | undefined
    if (long) {
      const kept = (db.prepare(`select count(distinct g.item_id) as n from (${gaps}) g join nuggets n on n.id = g.item_id where g.grade > 1 and g.gap >= 7 and g.reviewed_at >= ? and g.reviewed_at <= ? and n.private = 0 and n.archived_at is null`).get(since, until) as { n: number }).n
      const of = (db.prepare('select count(distinct item_id) as n from review_log where reviewed_at >= ? and reviewed_at <= ?').get(since, until) as { n: number }).n
      // A fill-in card is said by its whole sentence, never with the blank (as Review's "still knew it" does).
      const prompt = (long.prompt?.includes('_____') ? long.answer?.trim() || long.prompt : long.prompt || long.title || '').replace(/\s+/g, ' ').trim()
      if (prompt) known = { card: { prompt: prompt.slice(0, 200), days: Math.round(long.gap) }, kept, of }
    }
  } catch { /* a book that never reviewed: nothing to know */ }
  return {
    links, again, back, known,
    nights: { well: nightly('well'), learned: nightly('learned') },
    habits: [...byHabit].map(([name, list]) => ({ name, days: list })).sort((a, b) => b.days.length - a.days.length || a.name.localeCompare(b.name)).slice(0, 6),
    kept: gems.length,
    margins: glosses.length,
    quotes: said.length,
    hands: new Set(said.map((one) => one.who?.toLowerCase()).filter(Boolean)).size,
    words,
    longest: long && long.words ? long : null,
    used,
    usedLine,
    streak: runOf(wroteOn),
    wroteOn,
    perDay: written.reduce<Record<string, number>>((all, one) => { const day = dayKey(one.at); if (day >= from && day <= to) all[day] = (all[day] ?? 0) + 1; return all }, {}),
    dayLines,
    hour: total >= 8 && order[0].n > order[1].n ? order[0] : null,
    // Notes begun in the span and kept in Writing.
    pages: notes.filter((one) => one.status === 'filed').length,
    finished: finished.slice(0, 6),
    lines,
    thought: sparked,
    sources,
    keptFrom,
    themes,
    journal: {
      days: journalDays.length,
      run: runOf(journalDays.map((one) => one.day)),
      word: journalWord,
      first: journalDays[0] ? { day: journalDays[0].day, line: firstLine(journalDays[0].text) } : null,
      last: journalDays.length > 1 ? { day: journalDays.at(-1)!.day, line: lastLine(journalDays.at(-1)!.text) } : null,
      written: journalDays.map((one) => one.day),
      insight: journalInsight(journalDays, from, to)
    },
    about: aboutYou(from, to)
  }
}

export function registerWrapBook(): void {
  ipcMain.handle('haligtree:wrap:book', (_event, from: string, to: string) => wrapBook(String(from).slice(0, 10), String(to).slice(0, 10)))
}
