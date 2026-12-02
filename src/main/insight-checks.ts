/**
 * What an insight must pass in code before it is shown, and the Feed's "Check back" post: the app works out the facts,
 * the model only rewords, and what fails a check is dropped, never shown. No Electron and no database in it, so a unit
 * test runs it as it is (test/insight-checks.test.ts).
 */
import { lineNotWorth } from './worth.ts'

/** Words too common to say what a line is about. */
const STOP = new Set(('also about after again against always another anything because been before being both could does doing done each even ever every '
  + 'everything from have here into just like little made make many maybe might more most much must never nothing only other over perhaps really '
  + 'same seem should side since some someone something still such than that their them then there these they thing things this those through '
  + 'turn turned under very want what when where which while will with without would your yours idea ideas note notes word words instead quite').split(' '))

/** Lowercase, curly quotes straight, apostrophes gone, every other mark a space: "Jimmy’s rule," reads "jimmys rule". */
export const flat = (said: string): string => said.toLowerCase().replace(/['’`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
const wordsOf = (said: string): string[] => flat(said).split(' ').filter(Boolean)
/** A word's root, near enough: "silence" and "silent", "friend" and "friends" count as one. */
// The plural's s goes first, so "looks" and "look" count as one too (cut to five letters first, "looks" kept its s).
const root = (word: string): string => word.replace(/s$/, '').slice(0, 5)
/** The words that say what a line is about: four letters or more, not a stop word. */
export const meaningful = (said: string): Set<string> => new Set(wordsOf(said).filter((word) => word.length >= 4 && !STOP.has(word)).map(root))
const shares = (a: Set<string>, b: Set<string>): boolean => [...a].some((word) => b.has(word))
/** Said inside the text, word for word, case, marks and spaces aside. */
export const quotedIn = (quote: string, text: string): boolean => {
  const said = flat(quote)
  return !!said && ` ${flat(text)} `.includes(` ${said} `)
}
const clean = (said: string): string => said.replace(/\s+/g, ' ').trim().replace(/^["“”'‘]+|["“”'’]+$/g, '').trim()

/** A note that tells you to do something, not one that holds a view: it starts with what to do. */
const INSTRUCTION = /^(please\s+)?(look into|make sure|remember to|don'?t forget|delete|remove|add|send|check|fix|set( up)?|prep(are)?|call|email|buy|book|ask|update|install|create|move|clean|finish|start|try|read|watch|schedule|follow up|reply|pay|submit|turn (on|off))\b/i

/** Reframe: the view the note holds, quoted from it, and the other side of it. */
export type Reframe = { view: string; other: string }
/**
 * Kept only when it names what it turns around: `view` is in the note word for word (four words at least); `other` is
 * at most 20 words, shares a word that means something with the view or the note, and is no question that only says
 * the view again. Anything else: null, and the card is dropped.
 */
export const checkReframe = (view: string, other: string, note: string): Reframe | null => {
  const v = clean(view)
  const o = clean(other)
  if (wordsOf(v).length < 4 || !quotedIn(v, note)) return null
  // A to-do is no view to turn around ("Delete unused resources today" → "Keep unused resources today", the user, 22 Nov),
  // nor a bug, a line about the app, a link or a transcript's line ("pdf export looks like dogshit", 27 Nov: worth.ts).
  // A question is no view either ("why is it that the 'Note' kind cant get attribution?", 27 Nov).
  if (INSTRUCTION.test(v) || lineNotWorth(v) || /\?$/.test(v)) return null
  const count = wordsOf(o).length
  if (count < 3 || count > 20) return null
  const said = meaningful(o)
  if (!shares(said, meaningful(`${v} ${note}`))) return null
  // Only the view said again: its words, or the view whole inside it.
  if (quotedIn(v, o)) return null
  const fromView = meaningful(v)
  // The view said again in other words, question or not: half or more of what it says is the view's own words, so it
  // says nothing new ("pdf export looks like dogshit" turned "The pdf export is a mess, it does not look right").
  if ([...said].filter((word) => fromView.has(word)).length >= Math.max(1, said.size * 0.5)) return null
  return { view: v, other: o }
}

/** Stretch: a line of the note, quoted, and the question it raises and leaves open (or what follows from it, unsaid). */
export type Stretch = { line: string; open: string }
/**
 * Kept only when it names what it stretches: `line` is in the note word for word (four words at least, no to-do);
 * `open` is 4 to 24 words, shares a meaningful word with the line or the note, and does not only say the line again
 * (half or more of its words the line's own). Anything else: null, and the card is dropped.
 */
export const checkStretch = (line: string, open: string, note: string): Stretch | null => {
  const l = clean(line)
  const o = clean(open)
  if (wordsOf(l).length < 4 || !quotedIn(l, note) || INSTRUCTION.test(l) || lineNotWorth(l)) return null
  const count = wordsOf(o).length
  if (count < 4 || count > 24) return null
  const said = meaningful(o)
  if (!shares(said, meaningful(`${l} ${note}`)) || quotedIn(l, o)) return null
  const fromLine = meaningful(l)
  if ([...said].filter((word) => fromLine.has(word)).length >= Math.max(1, said.size * 0.5)) return null
  return { line: l, open: o }
}

/**
 * A word too plain to say what two notes share: any two notes "create" or "use" something, and any two things kept
 * were "saved" (the owner, 29 Nov: a Connect said only "Both notes say: “saved”"). Never a thread, nor the word a pair
 * is drawn on.
 */
const PLAIN = new Set(('create creating created made making build building built start started using used work working worked thing things '
  + 'people time times life good great better best need needs needed help today tomorrow later first last part kind type able going getting '
  + 'look looks looking feel feels world right wrong save saved saving keep kept keeping note notes noted link links linked read reading '
  + 'post posts posted comment comments chat chats message messages reply page pages list lists app apps free version paid share shared '
  + 'idea ideas think thinking thought write writing written video videos online website email point points place really thanks '
  + 'little small big large long short whole maybe never often still just well something someone everything nothing years months weeks').split(' '))
/** A word that says something: four letters or more, neither little nor plain. */
const telling = (word: string): boolean => word.length >= 4 && !STOP.has(word) && !PLAIN.has(word)
/**
 * A phrase of two or three words said in both texts, as written in the first, that holds a word that says something
 * and neither starts nor ends on a little word ("arguing about bread", "the long way home" is not one): none, null.
 * One word both say is no idea ("Both notes say: “walk”", the owner, 2 Dec), so a Connect is only asked of two notes
 * that share such a phrase.
 */
export const sharedPhrase = (a: string, b: string): string | null => {
  const mine = wordsOf(a)
  const theirs = ` ${wordsOf(b).join(' ')} `
  const little = (word: string): boolean => word.length < 4 || STOP.has(word)
  for (const size of [3, 2]) {
    for (let at = 0; at + size <= mine.length; at++) {
      const words = mine.slice(at, at + size)
      if (little(words[0]) || little(words[size - 1]) || !words.some(telling)) continue
      if (theirs.includes(` ${words.join(' ')} `)) return words.join(' ')
    }
  }
  return null
}

/** Connect: what both notes say, word for word, and one sentence on why they belong together. */
export type Connect = { thread: string; why: string }
/**
 * Kept only when it names the thread: `thread` is a phrase of two words or more, said in each note, holding a word
 * that is neither little nor plain (PLAIN), and `why` is at most 30 words and shares such a word with each note. Anything else: null.
 */
export const checkConnect = (thread: string, why: string, notes: [string, string]): Connect | null => {
  const t = clean(thread)
  const w = clean(why)
  // A phrase of two words or more, one of them telling: a single word both say is no idea.
  if (wordsOf(t).length < 2 || !wordsOf(t).some(telling)) return null
  if (!meaningful(t).size || wordsOf(t).length > 6 || !notes.every((one) => quotedIn(t, one))) return null
  const count = wordsOf(w).length
  if (count < 4 || count > 30) return null
  // The why names something from each note in a word that means something: "both were saved" names nothing.
  const said = meaningful(wordsOf(w).filter((word) => !PLAIN.has(word)).join(' '))
  if (!notes.every((one) => shares(said, meaningful(one)))) return null
  return { thread: t, why: w }
}

/** A note's properties, read whichever name they were saved under (a key, or the label a person typed). */
const field = (fields: Record<string, unknown>, ...keys: string[]): string | null => {
  for (const key of keys) {
    const value = fields[key]
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return null
}
const CALL = ['call', 'The call']
const REOPEN = ['reopen', 'Reopen only if']
const ASK = ['ask', 'Then ask']
const BACK = ['back', 'Check back on']

/** A decision: a note of that kind, or one holding a call (what was decided), what would reopen it, or decided as its status. */
export const isDecision = (kind: string | null | undefined, fields: Record<string, unknown> | null | undefined): boolean =>
  kind === 'decision' || (!!fields && (!!field(fields, ...CALL) || !!field(fields, ...REOPEN) || fields.state === 'Decided'))

/** What an insight may be made from: every passage but a decision (a Feed post, `resurface`, may still be one). */
export const forInsights = <T extends { decision?: boolean }>(pool: T[], level: 'resurface' | 'connect' | 'reframe' | 'stretch' | 'surprise'): T[] => (level === 'resurface' ? pool : pool.filter((one) => !one.decision))

/** The calendar day of a moment, where the person is: "2026-11-24". */
export const localDay = (at: string | Date): string => {
  const d = new Date(at)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const dayNumber = (day: string): number => Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10))) / 86_400_000

/** Days before its check-back date the post comes, and days after it stays. */
export const BACK_BEFORE = 2
export const BACK_AFTER = 7
/** A decision's check back, as the Feed shows it: only what the note holds. */
export type CheckBack = { back: string; call: string | null; ask: string | null; reopen: string | null; done?: 'held' | 'dismissed' }
/**
 * The Feed's "Check back" post for a decision, or null: shown from two days before its check-back date to a week after,
 * until it is reopened (a status other than Decided), decided again, answered or said to still hold in that time, or
 * dismissed (`dismissedOn`, the day it was dismissed for this date). Needs a call or a question to show. Said to hold
 * or dismissed today, it stays where it was for the rest of the day, saying so (`done`), so nothing under it moves.
 */
export const checkBackOf = (kind: string | null | undefined, fields: Record<string, unknown>, today: string, dismissedOn: string | null = null): CheckBack | null => {
  if (!isDecision(kind, fields)) return null
  const back = field(fields, ...BACK)
  if (!back || !/^\d{4}-\d\d-\d\dT/.test(back)) return null
  const held = field(fields, 'heldAt')
  const words = { call: field(fields, ...CALL), ask: field(fields, ...ASK), reopen: field(fields, ...REOPEN) }
  if (held && localDay(held) === today && (words.call || words.ask)) return { back, ...words, done: 'held' }
  if (dismissedOn) return dismissedOn === today && (words.call || words.ask) ? { back, ...words, done: 'dismissed' } : null
  const backDay = localDay(back)
  const from = dayNumber(backDay) - BACK_BEFORE
  const now = dayNumber(today)
  if (now < from || now > dayNumber(backDay) + BACK_AFTER) return null
  if (typeof fields.state === 'string' && fields.state && fields.state !== 'Decided') return null
  // Decided again, answered or said to hold since the window opened: done for this date.
  for (const key of ['decidedAt', 'answeredAt', 'heldAt']) {
    const at = fields[key]
    if (typeof at === 'string' && /^\d{4}-/.test(at) && dayNumber(localDay(at)) >= from) return null
  }
  if (!words.call && !words.ask) return null
  return { back, ...words }
}

/** Days a decision is asked about again when it had no interval of its own. */
export const HOLD_DAYS = 30
/**
 * "Still holds": its next check-back date, the same interval on (from when it was last decided or said to hold, else
 * made, to its date), or 30 days; counted from today when the date has passed. Noon, as every check-back date is.
 */
export const holdNext = (fields: Record<string, unknown>, made: string, now = new Date()): { back: string; heldAt: string } => {
  const back = field(fields, ...BACK)
  const since = field(fields, 'heldAt') ?? field(fields, 'decidedAt') ?? made
  const days = back ? Math.round(dayNumber(localDay(back)) - dayNumber(localDay(since))) : 0
  const step = days >= 1 ? days : HOLD_DAYS
  const start = back && dayNumber(localDay(back)) > dayNumber(localDay(now)) ? new Date(back) : now
  const next = new Date(start.getFullYear(), start.getMonth(), start.getDate() + step, 12)
  return { back: next.toISOString(), heldAt: now.toISOString() }
}
