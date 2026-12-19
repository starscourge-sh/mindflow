import { APP_NAME } from '../../../main/name.ts'

/**
 * The words of the tips a first-timer reads once (page-hint.tsx draws them): each page's line, and the lines said once
 * near their thing. One fact or one next step each, said on one page only (the owner, 13 Dec: less text, never the same
 * tip twice). test/page-tips.test.ts holds them to it.
 */

/** The one way a note goes: said on the Inbox's example only, where it starts (it was said on three pages), so "here" is the Inbox. */
export const LIFECYCLE = 'Catch it here, keep the best as gems, write it out as a page.'

/** Each page's line: its bold lead says what the page is for (⌘K's "Go to" rows read it), the rest the next step. */
export const HINTS: Record<string, string> = {
  inbox: '**What you catch waits here.** Keep the best as gems, and write them out as pages.',
  review: '**A card comes back as you start to forget it: then it is due.** “Study now” goes through them.',
  day: '**Write a line a day.** What you catch, finish and review gathers under it.',
  today: `**Type a task the way you would say it.** ${APP_NAME} reads the when in ‘call Mum friday 6pm’.`,
  goals: '**A day you are aiming for, and the road to it.** Log each step as you take it.',
  nuggets: '**Gems are the notes you marked to remember.** Right-click “Gems” in the sidebar for ready lists, like Overheard.',
  queue: '**What you mean to read next, in order.** Drag a note onto “Queue” in the sidebar.',
  reading: '**The books and papers you read.** Right-click a cover for Want to Read, a collection or finished.',
  tags: '**Every #tag has a page.** Give it a colour, or a date to be ready by.',
  home: '**What is coming back to you today.** Under it, shelves of what you kept.',
  matrix: '**Your tasks by urgent and important.** Drag one to another square to change it.',
  routines: '**What you do again and again.** Write ‘every week’ as you type a task, and it comes round.',
  later: '**For what has no day yet.** Say ‘this month’ or ‘someday’ as you type it, and it waits here.',
  upcoming: '**Every task after today, day by day.** T, M or W moves one to today, tomorrow or next week.',
  map: '**Every note you linked, as dots joined by lines.** Type @ in a note to link it.',
  feed: '**Your own notes, coming back as a feed.** A new mix each day from what you kept.',
  calendar: '**Double-click a day to add a task to it.** Or drag one from “Unscheduled”, at the left edge.',
  sources: '**The people and books your notes cite.** Type @ and a name in a note to add one.',
  discarded: '**What you moved to the Bin.** “Restore” puts a note back; “Hold to empty” deletes them for good.',
  archived: '**Notes kept out of sight, never deleted.** Right-click any note and choose “Archive” to send it here.',
  articles: '**Pages are longer pieces in your own words, one idea each.** Start one with “New page”.'
}

/** The pages with no line of their own above, said as briefly: for ⌘K's "Go to" rows only. Stats has no line: a tip
 *  saying what its figures are told nothing its tabs do not (13 Dec). */
export const ALSO: Record<string, string> = {
  stats: `How you have been using ${APP_NAME}, in plain figures`,
  questions: 'What you keep wondering about, each one collecting clues',
  lookups: 'The terms you marked to remember, with their meanings',
  weekpage: 'This week on one page: what you wrote, did and kept',
  monthpage: 'This month on one page: what you wrote, did and kept',
  yearpage: 'Each month’s story, month by month',
  media: 'Every picture, PDF and recording your notes keep',
  alltasks: 'Every task, with a day or not, in one list',
  newtasks: 'Every task taken in the last two days, the newest first',
  powers: `Every power ${APP_NAME} keeps out of sight, with a way to try it`
}

/** What a page is for, in one short sentence: its line's bold lead, for ⌘K's “Go to” rows. */
export const pageSaid = (page: string): string => HINTS[page]?.match(/\*\*(.+?)\.?\*\*/)?.[1] ?? ALSO[page] ?? ''

/**
 * Lines said once in place, near what they explain rather than under a page's title: shown the first time their thing
 * is on screen. `after`: another line that must have been put away first, so the page never speaks twice at once.
 * (What "due" means is said by Review's own line: a second card line said it again, 13 Dec.)
 */
export const ONCE: Record<string, { text: string; after?: string }> = {
  // The first project: how it differs from a folder, said where projects are made (the owner, 25 Nov).
  'projects-folders': { text: '**Folders keep your notes.** Projects get things done, with tasks and a date when they’re finished.' },
  // The first board: what its lists and cards are, and its keys, which nothing else on it shows.
  board: { text: '**Each heading is a list, each bullet under it a card.** Arrows or H J K L pick a card, X ticks it, ↵ edits it, N adds one, ⌥ and an arrow carries it, ⌫ deletes it; R renames a list, F folds it, ⌥⇧ and an arrow moves it. Right-click a card or a list for the rest.' }
}
