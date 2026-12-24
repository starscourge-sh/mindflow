import { num } from '../../../main/dates.ts'

/**
 * One menu for one thing or many (the owner, 12 Dec: "why the inconsistency"). A row right-clicked on its own and a row
 * right-clicked among several picked get their menu from the same builder, which is handed what it acts on: the row,
 * or every picked row (`actsOn`). The lines every list shares (Favorites, a folder, a tag, private, Archive, tasks, the
 * selection) are made here, so one line has one set of words and one place in its island on every list, said for one
 * ("Archive") or with the count ("Archive 3"). Pure: no window, no React, so test/one-or-many.test.ts reaches it directly.
 */

/** A menu line as row-menu.tsx draws it. `id` names the shared line, so a test can match one menu against another. */
export type Line = { id: string; label: string; hint?: string; keys?: string; danger?: boolean; about?: 'list'; run: () => void }

/**
 * What a row's menu acts on, as Finder decides it: every picked row when the one right-clicked is among two or more
 * picked, else that row alone (a row outside the picks acts on itself, the picks left as they are).
 */
export const actsOn = <T>(row: T, picked: readonly T[], same: (a: T, b: T) => boolean = (a, b) => a === b): T[] =>
  picked.length > 1 && picked.some((one) => same(one, row)) ? [...picked] : [row]

/** For one, its own words; for several, the same line with the count in it. */
const say = (n: number, one: string, many: (count: string) => string): string => (n === 1 ? one : many(num(n)))

/** A two-way line (Favorites, private, Archive): `on` is whether every one acted on has it now. */
export type Toggle = { on: boolean; run: () => void }

/** The lines a list keeps things in order with. Each is offered only where the list passes it. */
export type Keeping = {
  pin?: Toggle
  folder?: () => void
  tag?: () => void
  private?: Toggle
  /** Read only until unlocked (lib/notes.ts `setNoteLock`). */
  lock?: Toggle
  archive?: Toggle
}

export const pinLine = (n: number, { on, run }: Toggle): Line => ({ id: 'pin', label: on ? say(n, 'Remove from Favorites', (c) => `Remove ${c} from Favorites`) : say(n, 'Add to Favorites', (c) => `Add ${c} to Favorites`), run })
/** Into a folder or Writing's top, through the one folder picker (folder-picker.tsx): “Move to…”, ⇧⌘M. */
export const folderLine = (n: number, run: () => void): Line => ({ id: 'folder', label: say(n, 'Move to…', (c) => `Move ${c} to…`), keys: '⇧⌘M', run })
export const tagLine = (n: number, run: () => void): Line => ({ id: 'tag', label: say(n, 'Add a tag…', (c) => `Add a tag to ${c}…`), run })
export const privateLine = (n: number, { on, run }: Toggle): Line => ({ id: 'private', label: on ? say(n, 'Make it not private', (c) => `Make ${c} not private`) : say(n, 'Make it private', (c) => `Make ${c} private`), run })
export const lockLine = (n: number, { on, run }: Toggle): Line => ({ id: 'lock', label: on ? say(n, 'Unlock this note', (c) => `Unlock ${c}`) : say(n, 'Lock this note', (c) => `Lock ${c}`), hint: on ? 'You can write in it again' : 'Read only until you unlock it', run })
export const archiveLine = (n: number, { on, run }: Toggle): Line => ({ id: 'archive', label: on ? say(n, 'Bring back', (c) => `Bring back ${c}`) : say(n, 'Archive', (c) => `Archive ${c}`), hint: on ? 'Back where it came from' : 'Out of sight, back any time', run })

/**
 * The islands a question's and a task's menus share (questions-view.tsx, tasks-view.tsx), each named for what is in it
 * (the owner, 19 Dec: "the group names lie"). A note's own menu has its own (`NOTE_ISLANDS`).
 */
export const ISLANDS = { make: 'Make it', kind: 'Its kind', where: 'Where it goes', mark: 'Mark it', own: 'This note', share: 'Share' } as const

/**
 * A note's menu, in the islands the owner approved (19 Dec, "all good now", the mockup in artifact
 * 5UWbV67tNXT4R4v8uJ6LtG): one builder for a note's right-click, its card's “⋯”, its page's “⋯” and several picked, so
 * each reads alike. In the Inbox a note is not settled: only what it is and where it goes, the Bin last ("why would i
 * have the option to keep an inbox item i may delete, as a gem?").
 * Kept, it depends where the menu opens (the owner, 20 Dec: "some options should not be this easy to access once an
 * item has moved from inbox", "e.g the conversion ... or lock etc"; the rare lines live "only on note page"):
 * - `row`, a kept note's right-click and its card's “⋯” anywhere: only the everyday lines. Remembering it, Favorites and
 *   a copy of it; where it goes (“Move to…”); opening it elsewhere and the reading queue. With several picked, Archive
 *   too: tidying many at once is a real bulk job.
 * - `page`, the open note's own “⋯”: everything but its kind, which stands on the page itself, first of its properties
 *   (property-strip.tsx). The lock and private with the rest of the note itself, Archive, study cards and clues, its web
 *   links and Export.
 * Nowhere for a kept note: hiding it until a day, or “Take out of” its folder ("why the heck does an obsidian user need
 * this...?"): “Move to…” offers Writing's top.
 */
export const NOTE_ISLANDS = { what: 'What it is', note: 'This note', where: 'Where it goes', study: 'Study and questions', look: 'Open and look', copy: 'Keep a copy' } as const

/** Where a note's menu opens: in the Inbox; kept, on its row (or card); kept, on its own page. */
export type MenuStage = 'inbox' | 'row' | 'page'

/** “Move to Writing” (W): an Inbox note kept for good, at Writing's top. */
export const toWritingLine = (n: number, run: () => void): Line => ({ id: 'writing', label: say(n, 'Move to Writing', (c) => `Move ${c} to Writing`), hint: 'Keeps it for good, at Writing’s top', keys: 'W', run })
/** The folder picker from the Inbox: “Move to folder in Writing…” (⇧⌘M). */
export const inboxFolderLine = (n: number, run: () => void): Line => ({ id: 'folder', label: say(n, 'Move to folder in Writing…', (c) => `Move ${c} to a folder in Writing…`), hint: 'Find a folder, or pick a recent one', keys: '⇧⌘M', run })
/** A note added under a question it helps answer, staying the note it is (questions-view.tsx `addToQuestion`). */
export const clueLine = (n: number, run: () => void): Line => ({ id: 'clue', label: say(n, 'Add to a question as a clue…', (c) => `Add ${c} to a question as clues…`), hint: 'Stays a note, linked under the question', run })
/** A copy of each beside its own (inside-folders.tsx `copiesOf`). */
export const duplicateLine = (n: number, run: () => void): Line => ({ id: 'duplicate', label: say(n, 'Duplicate', (c) => `Duplicate ${c} notes`), run })
/** The web links written in them, copied (inside-folders.tsx `copiesOf`). */
export const linksLine = (n: number, run: () => void): Line => ({ id: 'links', label: say(n, 'Copy its web links', (c) => `Copy web links from ${c}`), run })
/** Drafted study cards from the note open (note-questions.tsx `makeQuestions`). */
export const STUDY = { label: 'Make study cards from it', hint: 'Drafts cards to keep or drop; kept ones go into Review' } as const
/** Remembering a note, one or several: the mark that puts it on Gems. */
export const REMEMBER_HINT = 'Shows on Gems. With a question on it, it comes back in Review'

/** One island of a note's menu: its name and its lines, as row-menu.tsx draws a `{ island }`. */
export type NoteIsland<T> = { island: string; rows: (T | Line | false | null | undefined)[] }

/** A note's copy and its web links, made for what the menu acts on (inside-folders.tsx `copiesOf`). */
export type Copies = { duplicate: () => void; links: () => void }

type Rows<T> = (T | false | null | undefined)[]

/**
 * The islands of a note's menu, for one or `n` picked, by `stage` (above). Each part is offered only where the list
 * passes it; the list's picking lines and the Bin are the caller's, last.
 */
export function noteIslands<T>(stage: MenuStage, n: number, parts: {
  /** “Kind ›”: the six kinds, the current one ticked. An Inbox row's only: an open note's is on its page. */ kind?: T | false
  /** “Shorten the name”: one whose name is long. Inbox and page. */ shorten?: T | false | null
  /** “Remember” or “Stop remembering” (P): kept notes only. */ remember?: T | false
  pin?: Toggle
  /** Page only. */ lock?: Toggle
  /** Page only. */ private?: Toggle
  /** The folder picker, Writing's top among its choices. */ move?: () => void
  /** Inbox only: kept at Writing's top. */ toWriting?: () => void
  /** Kept: its way back where it left the Inbox some other way (done with). */ back?: Rows<T>
  /** The list's own lines for where it is (Writing's groups, “Mark as sorted”). */ placed?: Rows<T>
  /** Page, or several on a row. */ archive?: Toggle
  /** Under a question as a clue: the Inbox and the page. */ clue?: () => void
  /** Page only: study cards drafted from it. */ study?: T | false
  /** The list's own lines for making something of it (quick capture's: a thought, a test). */ turn?: Rows<T>
  /** Kept: its other ways in (Open in…). */ open?: Rows<T>
  /** Kept: into the reading queue. */ queue?: T | false
  /** Kept: a copy of it, and (page only) its web links. */ copy?: Copies
  /** Page only: its other copies (Export, another book, a page from it). */ copies?: Rows<T>
}): NoteIsland<T>[] {
  const { what, note, where, study, look, copy } = NOTE_ISLANDS
  if (stage === 'inbox') return [
    { island: what, rows: [parts.kind, parts.shorten] },
    { island: where, rows: [parts.toWriting && toWritingLine(n, parts.toWriting), parts.move && inboxFolderLine(n, parts.move), parts.clue && clueLine(n, parts.clue)] }
  ]
  const moves = [...(parts.back ?? []), parts.move && folderLine(n, parts.move), ...(parts.placed ?? [])]
  const ways = { island: look, rows: [...(parts.open ?? []), parts.queue] }
  // On a row, the note's copy sits with the note itself: alone, "Keep a copy" would be a group of one line, folded
  // under whichever group stood above it (lib/menu-fold.ts), its name then a lie.
  if (stage === 'row') return [
    { island: note, rows: [parts.remember, parts.pin && pinLine(n, parts.pin), parts.copy && duplicateLine(n, parts.copy.duplicate)] },
    { island: where, rows: [...moves, n > 1 && parts.archive && archiveLine(n, parts.archive)] },
    { island: study, rows: parts.turn ?? [] },
    ways
  ]
  return [
    { island: note, rows: [parts.shorten, parts.remember, parts.pin && pinLine(n, parts.pin), parts.lock && lockLine(n, parts.lock), parts.private && privateLine(n, parts.private)] },
    { island: where, rows: [...moves, parts.archive && archiveLine(n, parts.archive)] },
    { island: study, rows: [...(parts.turn ?? []), parts.study, parts.clue && clueLine(n, parts.clue)] },
    ways,
    { island: copy, rows: [parts.copy && duplicateLine(n, parts.copy.duplicate), parts.copy && linksLine(n, parts.copy.links), ...(parts.copies ?? [])] }
  ]
}

/** "Where it goes"'s shared lines, in one order on every list: a folder, then Archive. */
export const whereLines = (n: number, keeping: Keeping): Line[] => ([
  keeping.folder && folderLine(n, keeping.folder),
  keeping.archive && archiveLine(n, keeping.archive)
] as (Line | false | undefined)[]).filter((one): one is Line => !!one)

/** "Mark it"'s lines, in one order on every list: Favorites, a tag, private, the lock. */
export const markLines = (n: number, keeping: Keeping): Line[] => ([
  keeping.pin && pinLine(n, keeping.pin),
  keeping.tag && tagLine(n, keeping.tag),
  keeping.private && privateLine(n, keeping.private),
  keeping.lock && lockLine(n, keeping.lock)
] as (Line | false | undefined)[]).filter((one): one is Line => !!one)

/** A task for each, said as one note's menu says it; and, for several, one task from all of them. */
export const taskLines = (n: number, each: () => void, together?: () => void): Line[] => [
  { id: 'task', label: say(n, 'Make it a task', (c) => `Make ${c} tasks`), run: each },
  ...(n > 1 && together ? [{ id: 'one-task', label: 'Make one task', hint: 'From all of them', run: together }] : [])
]

/** Selecting in the list, last before the Bin. */
export type Selecting = {
  /** The row right-clicked is picked already. */
  picked: boolean
  /** Every row in the list is picked: "Select all" has nothing left to do. */
  all: boolean
  toggle: () => void
  selectAll: () => void
  clear: () => void
}

/**
 * The selection's own lines: one row is picked or let go with X; several are let go with Esc. "Select all" either
 * way, until all are.
 */
export const pickLines = (n: number, picking: Selecting): Line[] => ([
  n === 1 && { id: 'select', label: picking.picked ? 'Unselect' : 'Select', about: 'list' as const, keys: 'X', run: picking.toggle },
  !picking.all && { id: 'select-all', label: 'Select all', about: 'list' as const, keys: '⌘A', run: picking.selectAll },
  n > 1 && { id: 'clear', label: 'Clear the selection', keys: 'Esc', run: picking.clear }
] as (Line | false)[]).filter((one): one is Line => !!one)
