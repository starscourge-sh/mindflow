import type { FromKind, WeekHours } from './book-charts.ts'
import type { Period } from './span-before.ts'
import type { AboutYou, Feeling } from './span-words.ts'

/**
 * The plain report of a week, a month or a year, as the page draws it (report.ts counts it). Nothing in it is a sentence:
 * the page says what each number means. A part with nothing in it is null or an empty list, and a count of 0 keeps what
 * stood there before, so the page can say in words what did not happen. A private thing is counted and has no name.
 */

/** One thing counted: by the report's columns (`Report.cols`), in all, and in the span before (`Report.prior`). `since`: the first day the app kept this, when that is after the span before began: no “none the week before” can be said then. */
export type Counted = { by: number[]; n: number; before: number; since?: string }

/** The kinds of note, in the report's order. Any note that is none of the others is a raw note. */
export const REPORT_KINDS = ['note', 'quote', 'passage', 'word', 'question', 'link'] as const
export type ReportKind = (typeof REPORT_KINDS)[number]

/** Where a note came from: `you` wrote it, `older` was picked out of a note of yours, `private` is not said, `none` says nothing of it was recorded; else a source outside (book-charts.ts `sourceOf`). */
export type CameKind = 'you' | 'older' | 'private' | Exclude<FromKind, 'own'>
/** `fresh`: nothing was ever saved from it before this span. */
export type Came = { kind: CameKind; name: string; n: number; fresh: boolean }
export type CameFrom = {
  rows: Came[]
  /** The sources not listed: how many, how many of them fresh, and what they gave. */
  rest: { sources: number; fresh: number; n: number } | null
}
/** A note named: by its title or its first line, and where it came from. `name` is null for a private one. */
export type Named = { id: string; name: string | null; from: { kind: CameKind; name: string }; /** When it was added. */ added: string }
/** A note gone back to, on how many days. */
export type BackTo = Named & { days: number }
/** Those not listed, and their days. */
export type BackRest = { notes: number; days: number } | null

/** What a name of “Your kind of curious” is read from; the names are in the report's order. */
export const CURIOUS = [
  { key: 'chain', name: 'The Rabbit-Hole Diver', what: 'Notes in a row, each linking to the next' },
  { key: 'quotes', name: 'The Quote Keeper', what: 'Quotes you added' },
  { key: 'cross', name: 'The Connector', what: 'Links between notes with different tags' },
  { key: 'tags', name: 'The Wanderer', what: 'Tags you put on two notes or more' },
  { key: 'gems', name: 'The Jeweller', what: 'Gems you made' },
  { key: 'review', name: 'The Rememberer', what: 'Days you studied cards' },
  { key: 'journal', name: 'The Chronicler', what: 'Days you wrote in your Journal' },
  { key: 'words', name: 'The Wordsmith', what: 'Words you wrote' },
  { key: 'pages', name: 'The Reader', what: 'Pages you read' },
  { key: 'opened', name: 'The Rereader', what: 'Older notes you opened' },
  { key: 'asked', name: 'The Asker', what: 'Questions you added' },
  { key: 'fresh', name: 'The Explorer', what: 'Sources you saved from for the first time' },
  { key: 'night', name: 'The Night Owl', what: 'Notes you added between 9 pm and midnight' },
  { key: 'tasks', name: 'The Finisher', what: 'Tasks you finished' },
  { key: 'added', name: 'The Collector', what: 'Notes you added, of any kind' },
  { key: 'inbox', name: 'The Hoarder', what: 'New notes you haven’t sorted yet' }
] as const
export type CuriousKey = (typeof CURIOUS)[number]['key']
/** A name needs at least this many of its thing. */
export const CURIOUS_LEAST = 3
/** `usual`: the middle one of the spans before (a year's: the year before), over `of` of them; null with none to go by. `times`: `had` over it. */
export type Curious = { key: CuriousKey; name: string; what: string; had: number; usual: number | null; of: number; times: number | null }

export type Report = {
  id: string; period: Period; from: string; to: string
  /** The last day counted: today while the span still runs. */
  till: string
  /** When it was made and kept (kept-reports.ts): its span was over, and nothing in it has been counted again since. None while the span runs, and with too little in it to keep. */
  made?: string
  /** The span before, over as many days as this one has had (span-before.ts). */
  prior: { from: string; till: string; whole: boolean }
  /** Nothing was added or written before this span: there is no “before” to say. */
  first: boolean
  /** Each day of a week, each week of a month (1 to 7, 8 to 14, 15 to 21, 22 to its end), each month of a year. */
  cols: { from: string; to: string }[]
  /** On how many of its days you wrote a word. `since`: the first day the app counted them, when that is after the span began: `of` counts from there, and is 0 when all of it was before. */
  wrote: { on: number; of: number; since: string | null }

  /** Words you typed or spoke. `on` lists the notes they are in, the most first, the Journal as one; they add up to `words` with `rest`, and with `gone`, the words in notes no longer there. */
  words: Counted
  on: { rows: { id: string | null; journal: boolean; name: string | null; /** When the note was added. */ begun: string | null; /** The Journal's days. */ days: number; words: number }[]; rest: { notes: number; words: number } | null; gone: number }
  /** The words used most, at most twelve, and in how many notes of the span each stands together with each other (`ties[i][j]`). `since`: the first day the words themselves were kept, when that is after the span began. */
  used: { words: { word: string; n: number }[]; ties: number[][]; since: string | null }

  journal: {
    /** The days with a page of words, or an answer to Close the day. */
    days: number
    /** How those days felt, 1 low to 5 bright: a column's days averaged, null with none; `of` them had a mood at all. */
    felt: { by: (number | null)[]; mean: number; before: number | null; of: number } | null
    feelings: Feeling[]
    returning: AboutYou['returning']
    lastYear: AboutYou['lastYear']
  } | null

  /** New notes, and the same by kind: the six add up to it. */
  added: Counted
  kinds: ({ kind: ReportKind } & Counted)[]
  /** The same notes by where they came from. `sources`: how many outside ones, and how many of those were new. */
  came: CameFrom & { sources: { n: number; fresh: number } }
  tags: { top: { name: string; n: number }[]; untagged: number; /** How often a note with one links to a note with the other. */ pair: { a: string; b: string; n: number } | null }
  /** Who said the span's quotes; `unnamed` say nobody, or are private. */
  people: { rows: { name: string; n: number; fresh: boolean }[]; rest: { people: number; n: number } | null; unnamed: number }
  /** Your own pictures (own-pictures.ts), the newest first; `left` the Mac has still to look at. Null with list pictures off. */
  pictures: { n: number; left: number; newest: { src: string; title: string; id: string; at: string }[] } | null

  gems: {
    /** Any made at all, in this span or before. */
    ever: boolean
    made: Counted
    /** Gone back to on a later day: open for ten seconds, its question answered, a thought written on it, or liked in the Feed; once a day each. */
    back: Counted
    wentTo: BackTo[]; wentRest: BackRest
    from: CameFrom
    /** Those made, the newest first, at most six; `made` counts them all. */
    newest: (Named & { made: string })[]
  }
  older: {
    /** Notes from an earlier day, open for ten seconds; and those the app put on your screen. Once a day each. */
    opened: Counted
    shown: Counted
    wentTo: BackTo[]; wentRest: BackRest
    /** All the notes you have, by kind: opened this span, on how many days in all (`opened` adds up to `opened.n`), and never opened since the day each was added. */
    kinds: { kind: ReportKind; opened: number; all: number; never: number }[]
    /** Different notes opened in this span, of all you have. */
    different: number
  }

  pages: Counted
  /** `reached`: the furthest page read by the span's end; `finished`: the day its last page was read, by then. */
  books: { src: string; kind: 'pdf' | 'book'; name: string; n: number; reached: number; pages: number | null; finished: string | null }[]

  /** Answers in Review, those right (all but “Again”), and deck by deck: every answer is in one row. A card of yours with no deck, and one since deleted, have a row each. */
  cards: Counted
  right: Counted
  decks: { kind: 'deck' | 'none' | 'gone'; name: string; n: number; right: number; before: { n: number; right: number } }[]
  knew: { kept: number; of: number; longest: { prompt: string; days: number } | null } | null

  tasks: Counted
  /** In whole minutes. */
  focus: Counted
  /** Times each blocked site was tried while focusing. */
  sites: { site: string; n: number }[]
  goals: {
    /** Every goal under way: what it got, and since when it has had nothing. */
    rows: { id: string; name: string | null; tasks: number; minutes: number; logs: number; /** Tasks made a step on it. */ added: number; reached: string | null; touched: string | null }[]
    /** Finished tasks and focus on no goal, and on goals no longer under way: with the rows, they add up to `tasks` and `focus`. */
    none: { tasks: number; minutes: number }
    past: { tasks: number; minutes: number }
  }

  /** The week hour by hour (book-charts.ts), and the new notes by hour of the day. `top`: the hour that leads, from eight notes up; `habit`: whether it leads by more than luck (habit.ts). */
  field: WeekHours
  hours: { weekdays: number[]; weekend: number[]; top: number | null; habit?: boolean }

  /** Every name with its number beside its usual, the furthest above it first. `lead` is yours: the first that is above its usual with enough of its thing. Null in a first span. */
  curious: { lead: CuriousKey | null; names: Curious[] } | null

  /** As of the moment it was read, not the span's end. */
  waiting: { inbox: number; oldest: string | null; questions: { n: number; newest: { id: string; name: string | null; asked: string }[] } }
}

/** What the ticket, its stamp and the calendar print: the six counts, in one order, a nothing left out. */
export const figuresOf = (report: Report): { what: 'words' | 'notes' | 'gems' | 'pages' | 'tasks' | 'cards'; n: number }[] =>
  ([['words', report.words], ['notes', report.added], ['gems', report.gems.made], ['pages', report.pages], ['tasks', report.tasks], ['cards', report.cards]] as const)
    .flatMap(([what, { n }]) => (n ? [{ what, n }] : []))

/** A digest is said to be out, and is kept, only with something to tell: at least two kinds of thing, and five in all. */
export const enough = (r: Report): boolean => {
  const done = [r.added.n, r.gems.made.n, Math.max(r.wrote.on, r.journal?.days ?? 0), r.pages.n, r.tasks.n, r.cards.n].filter((n) => n > 0)
  return done.length >= 2 && done.reduce((all, n) => all + n, 0) >= 5
}
