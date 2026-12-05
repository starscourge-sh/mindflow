import { interval } from './dates.ts'

/**
 * Review and reading with Apple Intelligence (native/understand.swift "judge",
 * "hint" and "cards"): the plain rules around what the model says, kept here
 * so they are the same on every surface and can be tested without a model.
 */

/** What the model says of a typed answer, by its meaning. */
export type Verdict = 'same' | 'close' | 'partly' | 'off'

/** The grade a verdict suggests: the grade is still yours; this only says where it points. */
export function meaningGrade(verdict: Verdict): 1 | 2 | 3 {
  return verdict === 'off' ? 1 : verdict === 'partly' ? 2 : 3
}

/**
 * What the model fills when it checks a typed answer (understand.ts "ai:judge"), in this order, so a small model
 * reasons before it decides: the card's key idea, what the student actually said, whether that is vague, whether it
 * states the key idea, and only then the verdict and what is missing.
 */
export type JudgeFill = { key?: unknown; named?: unknown; vague?: unknown; has_key?: unknown; verdict?: unknown; missing?: unknown }

const RANK: Verdict[] = ['off', 'partly', 'close', 'same']
/** The kindest verdict each answer to "does it state the key idea?" allows, and the harshest that still agrees with it. */
const KINDEST = { no: 1, partly: 2, yes: 3 } as const
const HARSHEST = { no: 0, partly: 0, yes: 1 } as const

/**
 * The verdict a check by meaning stands by, from the model's own reasoning (5 Dec: "Change of some sort" for
 * skeuomorphism was called "Close enough", the small model being generous). A vague answer, one that names nothing
 * from the card, is off. The verdict is never kinder than "does it state the key idea?" allows: one step kinder is
 * brought down to it; two steps, or a verdict harsher than a yes allows, is the model contradicting itself, and then
 * nothing is suggested (an error naming why) rather than a guess.
 */
export function settleVerdict(fill: JudgeFill): { verdict: Verdict; missing: string } | { error: string } {
  const verdict = RANK.find((one) => one === fill.verdict)
  const has = fill.has_key === 'yes' || fill.has_key === 'partly' || fill.has_key === 'no' ? fill.has_key : null
  if (!verdict || !has) return { error: 'Hal AI gave no verdict' }
  const said = String(fill.missing ?? '').trim().slice(0, 160)
  const named = String(fill.named ?? '').trim()
  const vague = fill.vague === 'yes' || !named || /^nothing\b/i.test(named)
  if (vague && has === 'yes') return { error: 'Hal AI contradicted itself: it called the answer vague, then said it names the key idea' }
  if (vague) return { verdict: 'off', missing: said || 'Too vague: it names nothing from the card' }
  const rank = RANK.indexOf(verdict)
  if (rank > KINDEST[has] + 1 || rank < HARSHEST[has]) return { error: `Hal AI contradicted itself: it said the answer ${has === 'no' ? 'lacks' : has === 'yes' ? 'states' : 'partly states'} the key idea, then called it ${VERDICT_SAID[verdict].toLowerCase()}` }
  const settled = RANK[Math.min(rank, KINDEST[has])]
  return { verdict: settled, missing: settled === 'partly' || settled === 'off' ? said : '' }
}

/** The words for a verdict, said before "you said …, the card says …". */
export const VERDICT_SAID: Record<Verdict, string> = {
  same: 'The same in meaning',
  close: 'Close enough',
  partly: 'Partly there',
  off: 'Not the same in meaning'
}

/** Words cut at a word, for "the card says “…”". */
export function cutWords(text: string, most = 60): string {
  const one = text.replace(/\s+/g, ' ').trim()
  if (one.length <= most) return one
  const cut = one.slice(0, most)
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), most / 2)).replace(/[,;:.]$/, '')}…`
}

/** How long a time reads, in minutes, as Review says it ("24h" and "1d" read the same). */
const MINUTES: Record<string, number> = { m: 1, h: 60, d: 1440, w: 10080, mo: 43800, y: 525600 }
function shown(iso: string, now: number): number {
  const [, n, unit] = /^(\d+)(\D+)$/.exec(interval(iso, now)) ?? []
  return Number(n) * (MINUTES[unit] ?? 1)
}

/** How much of its time away a card keeps for each hint taken: two hints, about a third. */
export const HINT_KEEPS = 0.6

/**
 * When each grade brings a card back after hints, from when it would have
 * (Review's four times): Again as it is, the others sooner by the same share.
 * Where shortening would make a grade read the same as the one before it
 * ("in 1 day" twice), it is moved on a unit at a time, never past its own
 * time, so the four stay four and in order. What you pressed is what the log keeps.
 */
export function hintedTimes(times: Record<number, string>, now: number, hints: number): Record<number, string> {
  if (hints <= 0) return times
  const out: Record<number, string> = { 1: times[1] }
  for (const grade of [2, 3, 4]) {
    const due = Date.parse(times[grade])
    const before = Date.parse(out[grade - 1])
    let at = now + (due - now) * HINT_KEEPS ** Math.min(hints, 2)
    // Reading the same as the grade before: one of its units later (a day, an hour, a minute), never past its own time.
    const step = before - now >= 864e5 ? 864e5 : before - now >= 36e5 ? 36e5 : 60e3
    while ((at <= before || shown(new Date(at).toISOString(), now) <= shown(out[grade - 1], now)) && at < due) at = Math.min(due, at + step)
    out[grade] = new Date(at).toISOString()
  }
  return out
}

export type OutlineRow = { title: string; depth: number; page: number }

/** The most pages the cards read across whole: past it, the reading skips pages (chapter-cards.tsx reads 120 at most). */
const READ_ACROSS = 120

/** A title with a word in it, not only a number or a mark: "(71)", "12." and "*" are not chapters a person names. */
export const named = (title: string): boolean => /\p{L}/u.test(title)

/**
 * The part of a book to make cards from: the section being read, the outline's last heading at or before the page
 * (the deepest of those on that page), running to the next heading at its level or above; the headings inside it are
 * its headings. A section of one page is read with the one it is in, so it has words enough. With no outline, the
 * pages on screen. (17 Nov: the reader was in "Planning AI Applications" and the cards came from "Table of Contents",
 * pages v to x: the top level of that book's outline held its contents page and the parts its chapters sit in.)
 * A part longer than the reading can take whole (READ_ACROSS pages, past which it skips pages) gives way to the
 * smallest entry holding the page, and on a part's title page to its first chapter (5 Dec: on the title page of
 * "The Twelve Caesars" the cards came from pages 10 to 1116).
 */
export function chapterRange(outline: OutlineRow[], page: number, pages: number, onScreen: [number, number]): { from: number; to: number; title: string | null; headings: OutlineRow[] } {
  // Only entries a person would call a chapter: a title with words. Some books list each numbered note or section
  // mark, "(71)", in their contents, and the cards came from "(71)" instead of "Augustus" (5 Dec).
  const rows = outline.filter((row) => named(row.title)).sort((a, b) => a.page - b.page || a.depth - b.depth)
  const end = (at: number): number => {
    const next = rows.slice(at + 1).find((row) => row.page > rows[at].page && row.depth <= rows[at].depth)
    return Math.max(rows[at].page, Math.min(pages, (next?.page ?? pages + 1) - 1))
  }
  let at = rows.findLastIndex((row) => row.page <= page)
  if (at < 0) return { from: onScreen[0], to: onScreen[1], title: null, headings: [] }
  // Of one page: the section it is in (the nearest heading above it at a higher level).
  while (end(at) === rows[at].page) {
    const up = rows.slice(0, at).findLastIndex((row) => row.depth < rows[at].depth)
    if (up < 0) break
    at = up
  }
  for (;;) {
    const last = end(at)
    if (last - rows[at].page + 1 <= READ_ACROSS) break
    let inside = -1
    for (let n = at + 1; n < rows.length && rows[n].page <= last; n++) if (rows[n].depth > rows[at].depth && (rows[n].page <= page || inside < 0)) inside = n
    if (inside < 0) break
    at = inside
  }
  const from = rows[at].page
  const to = end(at)
  return { from, to, title: rows[at].title, headings: rows.filter((row, n) => n !== at && row.depth > rows[at].depth && row.page >= from && row.page <= to) }
}

/**
 * The words the model reads, at most `budget` letters (its whole window is
 * about 4,000 tokens): your own highlights first, then the headings, then each
 * page's opening lines, an even share a page, so an 80-page chapter is read
 * across, not only its first pages. Each line carries its page, "[p. 12]".
 */
/**
 * A page's lines as sentences: a short line with no stop of its own, before a
 * line that starts afresh (a heading, "Page 7", a running head), ends with a full stop, so it is never read into the
 * sentence after it; the lines of a paragraph join with a space.
 */
export function pageWords(text: string): string {
  const lines = text.split(/\n+/).map((line) => line.replace(/\s+/g, ' ').trim()).filter(Boolean)
  // A heading: short, no stop of its own, and the next line starts afresh (a capital or a number), not mid-sentence.
  return lines.map((line, n) => (line.length < 60 && !/[.!?:;,]$/.test(line) && /^[\p{Lu}\p{N}"“]/u.test(lines[n + 1] ?? 'A') ? `${line}.` : line)).join(' ')
}

export function chapterText(parts: { pages: { page: number; text: string }[]; highlights: { page: number; text: string }[]; headings: { page: number; title: string }[] }, budget = 9000): string {
  const lines: string[] = []
  let left = budget
  const put = (line: string): boolean => {
    if (line.length > left) return false
    lines.push(line)
    left -= line.length + 1
    return true
  }
  for (const one of parts.highlights) if (!put(`[p. ${one.page}] Highlighted: ${one.text.replace(/\s+/g, ' ').trim().slice(0, 400)}`)) break
  for (const one of parts.headings) if (!put(`[p. ${one.page}] Heading: ${one.title.trim()}`)) break
  const pages = parts.pages.filter((one) => one.text.trim())
  if (!pages.length || left <= 0) return lines.join('\n')
  // More pages than room for a useful line each (about 120 letters): every few pages, evenly, across the whole chapter.
  const step = Math.max(1, Math.ceil((pages.length * 130) / left))
  const taken = pages.filter((_, n) => n % step === 0)
  const room = Math.floor(left / taken.length) - 10
  for (const one of taken) {
    const words = pageWords(one.text)
    const cut = words.length > room ? `${words.slice(0, words.lastIndexOf(' ', room) > 0 ? words.lastIndexOf(' ', room) : room)}` : words
    if (!put(`[p. ${one.page}] ${cut}`)) break
  }
  return lines.join('\n')
}
