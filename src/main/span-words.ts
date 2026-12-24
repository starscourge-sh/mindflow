import type { DatabaseSync } from 'node:sqlite'
import { plain } from './card-words.ts'
import { clip } from './clip.ts'
import { sinceFresh } from './counts.ts'
import { dayjs, dayKey } from './dates.ts'
import { feltIn } from './feeling-words.ts'
import { ownLines } from './gem-worth.ts'
import { LEARN_TAG } from './name.ts'
import { tagsIn, withoutTags } from './tag-words.ts'

/**
 * What a span's own words say, read one way by the digest (wrap-book.ts) and the plain report (report.ts): the words you
 * used most, the days you wrote in your Journal, the feelings named on them, what you keep coming back to, the same days
 * a year before, how your notes link to one another, and the cards you still knew. No Electron in it, so it is read on
 * the reading thread and by a test alone.
 */

/** Words too common to say anything about a month: never "the word that came most". */
const STOP = new Set(`the and for are but not you all any can had her was one our out has his how its may new now old see two way who did get let put say she too use that with have this will your from they know want been good much some time very when come here just like long make many more only over such take than them well were what into also each then there their about would these other which could after first never where those being while again under might every because before should thing things think really still going today tomorrow yesterday something nothing anything everything though through without within around another always often once even back away down made said says does done doing came come went goes gone onto upon just maybe perhaps quite rather same seem seems whose whom whether itself myself yourself himself herself ourselves themselves cannot could would should shall must ought last next little less least most much lots enough every both either neither none several few week weeks month months year years days day morning evening night tonight one two three four five six seven eight nine ten first second third left right line lines kept keep part parts page pages note notes`.split(/\s+/))

export const parse = (text: string | null): unknown => {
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
export const mine = (text: string, title: string | null = ''): string => (tagsIn(`${title ?? ''} ${text}`).includes(LEARN_TAG) ? '' : ownLines(text.split('\n')).join('\n'))
export const wordsIn = (text: string): string[] => text.split(/\s+/).filter((word) => /\p{L}|\p{N}/u.test(word))
/** A sentence's worth of a page: its first line with words in it, cut at a sentence's end where one falls early. */
export const firstLine = (text: string): string => {
  const line = text.split('\n').map((one) => one.trim()).find((one) => /\p{L}/u.test(one)) ?? ''
  const stop = line.search(/[.!?](\s|$)/)
  return (stop > 24 && stop < 200 ? line.slice(0, stop + 1) : line).trim()
}
/** The last sentence with words in it. */
export const lastLine = (text: string): string => {
  const lines = text.split('\n').map((one) => one.trim()).filter((one) => /\p{L}/u.test(one))
  const line = lines.at(-1) ?? ''
  const sentences = line.match(/[^.!?]+[.!?]+(\s|$)/g)
  return (sentences && sentences.length > 1 && line.length > 200 ? sentences.at(-1)! : line).trim()
}
/**
 * The words of the app itself and of keeping notes in it, never what the person thinks about (the 3 Dec critique:
 * "book", "read", "list", "open", "look" and "tasks" came top, the app's own vocabulary).
 */
const TOOLING = new Set(['book', 'books', 'read', 'reads', 'reading', 'list', 'lists', 'open', 'opened', 'look', 'looks', 'looking', 'task', 'tasks', 'todo', 'todos', 'review', 'reviews', 'card', 'cards', 'gem', 'gems', 'inbox', 'capture', 'captures', 'captured', 'journal', 'digest', 'haligtree', 'app', 'apps', 'link', 'links', 'click', 'clicked', 'button', 'page', 'want', 'wants', 'need', 'needs', 'used', 'using', 'add', 'added', 'adding', 'make', 'makes', 'made', 'file', 'files', 'folder', 'folders', 'save', 'saved', 'tag', 'tags', 'item', 'items', 'write', 'wrote', 'written', 'writing', 'thing', 'stuff', 'idea', 'ideas', 'also'])
/** One key for the forms of a word ("reading", "reads" and "read"; "books" and "book"), so they are counted together. */
const stemOf = (word: string): string => word.replace(/(?:ings?|ed|es|s)$/, '') || word
/** What a word is counted as: its forms as one, and null for one too short, too common or the app's own. */
export const wordKey = (raw: string): string | null => {
  const word = bare(raw)
  return word.length < 4 || STOP.has(word) || TOOLING.has(word) || !/^\p{L}+$/u.test(word) ? null : word.length > 5 ? stemOf(word) : word
}
const bare = (raw: string): string => raw.toLowerCase().replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '').replace(/['’]s$/, '')
export const counted = (words: string[]): { word: string; n: number }[] => {
  const counts = new Map<string, number>()
  // Each stem's forms and how often each came, so the word shown is the form you wrote most.
  const forms = new Map<string, Map<string, number>>()
  for (const raw of words) {
    const stem = wordKey(raw)
    if (stem === null) continue
    const word = bare(raw)
    counts.set(stem, (counts.get(stem) ?? 0) + 1)
    const seen = forms.get(stem) ?? new Map<string, number>()
    seen.set(word, (seen.get(word) ?? 0) + 1)
    forms.set(stem, seen)
  }
  const said = (stem: string): string => [...(forms.get(stem) ?? [])].sort((a, b) => b[1] - a[1])[0]?.[0] ?? stem
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([stem, n]) => ({ word: said(stem), n }))
}

/**
 * The days you wrote in your Journal, oldest first, each with your own words on it: its page, or its answers to Close
 * the day. A night that answered “What went well today?” was written in the Journal, so “You wrote in your journal on 8
 * days” never sits two pages from “22 nights of” it.
 */
export function journalDays(db: DatabaseSync, from: string, to: string): { day: string; text: string }[] {
  const byDay = new Map((db.prepare(`select day, body from day_pages where day >= ? and day <= ? and coalesce(body, '') not in ('', 'null', '""')`).all(from, to) as { day: string; body: string }[]).map((one) => [one.day, mine(plain(parse(one.body)))]))
  for (const one of db.prepare('select day, answer from journal where day >= ? and day <= ? order by day').all(from, to) as { day: string; answer: string }[])
    if (/\p{L}/u.test(one.answer)) byDay.set(one.day, `${byDay.get(one.day) ?? ''}\n${one.answer.trim()}`.trim())
  return [...byDay].sort(([a], [b]) => a.localeCompare(b)).map(([day, text]) => ({ day, text })).filter((one) => /\p{L}/u.test(one.text))
}

export type Feeling = { word: string; n: number; line: string; day: string; lifts: boolean }
/** The feeling words on some days of the Journal (feeling-words.ts), most first: in how many sentences, and the first of them. */
export function feelingsIn(entries: { day: string; text: string }[]): Feeling[] {
  const all = new Map<string, Feeling>()
  for (const { day, text } of entries)
    for (const { word, sentence, lifts } of feltIn(text)) {
      const was = all.get(word)
      all.set(word, was ? { ...was, n: was.n + 1 } : { word, n: 1, line: clip(sentence, 160), day, lifts })
    }
  // "good" and "low" mean too many other things to be told from one or two.
  return [...all.values()].sort((a, b) => b.n - a.n).filter((one) => (one.word !== 'good' && one.word !== 'low') || one.n >= 3)
}

/**
 * What you still knew in a span: how many different cards you studied, how many of those you got right after a week or
 * more without seeing them, and the one you had gone longest without. A private card is counted and never named, and one
 * you have since put away the same.
 */
export function stillKnew(db: DatabaseSync, since: string, until: string): { card: { prompt: string; days: number } | null; kept: number; of: number } {
  // Only the cards of the span are followed back, never every review the book holds.
  const gaps = `select item_id, grade, reviewed_at, julianday(reviewed_at) - julianday(lag(reviewed_at) over (partition by item_id order by reviewed_at)) as gap from review_log
    where item_id in (select item_id from review_log where reviewed_at >= ?1 and reviewed_at <= ?2)`
  const held = 'g.grade > 1 and g.gap >= 7 and g.reviewed_at >= ?1 and g.reviewed_at <= ?2'
  const long = db.prepare(`select n.prompt as prompt, gem_name(n.title, n.body) as title, label('', n.body) as answer, g.gap as gap from (${gaps}) g join nuggets n on n.id = g.item_id
    where ${held} and n.private = 0 and n.archived_at is null order by g.gap desc limit 1`).get(since, until) as { prompt: string | null; title: string; answer: string | null; gap: number } | undefined
  // A fill-in card is said by its whole sentence, never with the blank (as Review's "still knew it" does).
  const prompt = ((long?.prompt?.includes('_____') ? long.answer?.trim() || long.prompt : long?.prompt || long?.title) ?? '').replace(/\s+/g, ' ').trim()
  const count = (sql: string): number => (db.prepare(sql).get(since, until) as { n: number }).n
  return {
    card: long && prompt ? { prompt: clip(prompt, 200), days: Math.round(long.gap) } : null,
    kept: count(`select count(distinct g.item_id) as n from (${gaps}) g where ${held}`),
    of: count('select count(distinct item_id) as n from review_log where reviewed_at >= ? and reviewed_at <= ?')
  }
}

/** The lines of a day's words that hold a word, as sentences (a stem of it, in any form). */
const lineWith = (text: string, stem: string): string => {
  const hit = text.split(/(?<=[.!?])\s+|\n+/).map((one) => withoutTags(one).trim()).filter((one) => one.length >= 20 && (one.toLowerCase().match(/\p{L}+/gu) ?? []).some((word) => word.length > 3 && (word.length > 5 ? stemOf(word) : word) === stem))
  return clip(hit.sort((a, b) => Math.abs(a.length - 90) - Math.abs(b.length - 90))[0] ?? '', 180)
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
export function aboutYou(db: DatabaseSync, from: string, to: string): AboutYou | null {
  const on = db.prepare("select value from settings where key = 'aboutYou'").get() as { value: string } | undefined
  if (on && JSON.parse(on.value) === false) return null
  // Journal days from “Start fresh…” on only: a word the old book kept returning to is not one you return to now.
  const pages = journalDays(db, sinceFresh(db, '0000-00-00'), to)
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
  /** A word as you most often write it, its capital kept ("Dorian", never "dorian"); a tie goes to the small one. */
  const asWritten = (stem: string, among: { text: string }[]): string => {
    const forms = new Map<string, number>()
    for (const page of among) for (const word of page.text.match(/\p{L}+/gu) ?? []) {
      const low = word.toLowerCase()
      if (low.length > 3 && (low.length > 5 ? stemOf(low) : low) === stem) forms.set(word, (forms.get(word) ?? 0) + 1)
    }
    return [...forms].sort((a, b) => b[1] - a[1] || b[0].localeCompare(a[0], 'en', { caseFirst: 'upper' }))[0]?.[0] ?? stem
  }
  const nowStems = new Set(inSpan.flatMap((one) => [...stems(one.text)]))
  const returning = [...weeksOf].filter(([stem, weeks]) => weeks.size >= 3 && nowStems.has(stem))
    .sort((a, b) => b[1].size - a[1].size || (daysOf.get(b[0])?.length ?? 0) - (daysOf.get(a[0])?.length ?? 0) || a[0].localeCompare(b[0])).slice(0, 3)
    .flatMap(([stem, weeks]) => {
      const days = daysOf.get(stem) ?? []
      // The line is the latest one that holds it, so what you see is what you wrote most recently.
      const day = [...days].reverse().find((one) => lineWith(pages.find((page) => page.day === one)?.text ?? '', stem))
      const line = day ? lineWith(pages.find((page) => page.day === day)!.text, stem) : ''
      const word = asWritten(stem, pages)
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
      const word = asWritten(stem, inSpan)
      return line && day ? [{ word, wrote: days.length, closed: closedBy.get(stem) ?? 0, open: closedBy.has(stem) ? null : openBy.get(stem) ?? null, line, day }] : []
    })

  // 3. This time last year: the same span a year before, as days written on and words an entry.
  const [then0, then1] = [dayjs(from).subtract(1, 'year').format('YYYY-MM-DD'), dayjs(to).subtract(1, 'year').format('YYYY-MM-DD')]
  const before = pages.filter((one) => one.day >= then0 && one.day <= then1)
  const figures = (list: { text: string }[]): { days: number; words: number } => ({ days: list.length, words: list.length ? Math.round(list.reduce((n, one) => n + wordsIn(one.text).length, 0) / list.length) : 0 })
  const fullest = [...before].sort((a, b) => wordsIn(b.text).length - wordsIn(a.text).length)[0]
  const lastYear = fullest && inSpan.length ? { then: figures(before), now: figures(inSpan), line: clip(firstLine(fullest.text), 180), day: fullest.day } : null

  return returning.length || doing.length || lastYear ? { returning, doing, lastYear } : null
}

/** The ids a note's words link to (its `noteLink` chips), in order, each once. */
export const linksIn = (body: unknown): string[] => {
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
  lastYear: { then: { days: number; words: number }; now: { days: number; words: number }; line: string; day: string } | null
}

/** `chain`: the longest run of notes each linking on to the next, with their names; `linked`: how many link on to another; `meeting`: the two tags linked across most; `crossings`: every time two tags met; `joined`: the links between notes with different tags, each once. */
export type Links = { chain: { n: number; names: string[] }; linked: number; meeting: { a: string; b: string; n: number } | null; crossings: number; joined: number }
/**
 * How the things kept in the span link to one another, from their own links (`noteLink`). `chain`: the longest run of
 * notes each linking on to the next, followed one way and never round a loop. `meeting`: the two themes whose notes
 * linked across most. Names are the notes' own (private ones are never read in).
 */
export function linksOf(items: { id: string; name: string; /** The notes its words link to (`linksIn`). */ to: string[] }[], themes: { name: string; ids: string[] }[]): Links {
  const ids = new Set(items.map((one) => one.id))
  const out = new Map(items.map((one) => [one.id, one.to.filter((to) => to !== one.id)]))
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
  let joined = 0
  for (const [from, to] of out) for (const target of to) {
    // Each two tags once a link: two notes that both carried #paris and #light met twice in one link.
    const pairs = new Set<string>()
    for (const a of themesOf.get(from) ?? []) for (const b of themesOf.get(target) ?? []) if (a !== b) pairs.add([a, b].sort().join('\u0000'))
    for (const key of pairs) met.set(key, (met.get(key) ?? 0) + 1)
    if (pairs.size) joined++
  }
  const [top] = [...met].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]))
  return {
    chain: { n: chain.length >= 2 ? chain.length : 0, names: chain.length >= 2 ? chain.map((id) => named.get(id) ?? '').filter(Boolean) : [] },
    linked: [...out.values()].filter((to) => to.length > 0).length,
    meeting: top && top[1] >= 2 ? { a: top[0].split('\u0000')[0], b: top[0].split('\u0000')[1], n: top[1] } : null,
    crossings: [...met.values()].reduce((sum, n) => sum + n, 0),
    joined
  }
}
