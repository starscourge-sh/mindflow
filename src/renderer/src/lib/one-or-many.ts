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
export const folderLine = (n: number, run: () => void): Line => ({ id: 'folder', label: say(n, 'Keep in folder…', (c) => `Keep ${c} in folder…`), keys: '⇧⌘M', run })
export const tagLine = (n: number, run: () => void): Line => ({ id: 'tag', label: say(n, 'Add a tag…', (c) => `Add a tag to ${c}…`), run })
export const privateLine = (n: number, { on, run }: Toggle): Line => ({ id: 'private', label: on ? say(n, 'Make it not private', (c) => `Make ${c} not private`) : say(n, 'Make it private', (c) => `Make ${c} private`), run })
export const lockLine = (n: number, { on, run }: Toggle): Line => ({ id: 'lock', label: on ? say(n, 'Unlock this note', (c) => `Unlock ${c}`) : say(n, 'Lock this note', (c) => `Lock ${c}`), hint: on ? 'You can write in it again' : 'Read only until you unlock it', run })
export const archiveLine = (n: number, { on, run }: Toggle): Line => ({ id: 'archive', label: on ? say(n, 'Bring back', (c) => `Bring back ${c}`) : say(n, 'Archive', (c) => `Archive ${c}`), hint: on ? 'Back where it came from' : 'Kept, out of sight', run })

/**
 * The islands every note's menu shares, each named for what is in it (the owner, 19 Dec: "the group names lie": a
 * "Keep" island held Archive, private, the kind and the date, none of them keeping). "Make it": what it becomes (each
 * list adds its own). "Where it goes": where it is put and when, a folder and Archive among them. "Mark it": marks on
 * it that change nothing of where it is: Favorites, a tag, private, the lock. "This note", unnamed: its copies (Duplicate,
 * its web links), apart from "Share", whose two copy lines would otherwise fold into a “Copy” of their own for one note
 * and not for several (row-menu.tsx `nest`), so one and several read alike.
 */
export const ISLANDS = { make: 'Make it', kind: 'Its kind', where: 'Where it goes', mark: 'Mark it', own: 'This note', share: 'Share' } as const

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

/**
 * A list's own lines for a note, split at the rule it set between them (inside-folders.tsx `placeLines`): where it is
 * kept above, for "Where it goes"; its copies below (Duplicate, its web links), for "This note".
 */
export const splitAtRule = <T>(lines: T[]): [T[], T[]] => {
  const at = lines.indexOf('separator' as T)
  return at < 0 ? [lines, []] : [lines.slice(0, at), lines.slice(at + 1)]
}

/**
 * A line under "Make it" says only what it becomes, as the island's name says the rest: "Make it a task" reads "A
 * task", "Make 3 tasks" "3 tasks", "Make one task" "One task".
 */
export const madeLine = <T extends { label: string }>(line: T): T => ({ ...line, label: line.label.replace(/^Make (it )?(.)/, (_, __, first: string) => first.toUpperCase()) })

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
