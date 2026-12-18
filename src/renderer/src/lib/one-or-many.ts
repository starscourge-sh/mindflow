import { num } from '../../../main/dates.ts'

/**
 * One menu for one thing or many (the owner, 12 Dec: "why the inconsistency"). A row right-clicked on its own and a row
 * right-clicked among several picked get their menu from the same builder, which is handed what it acts on: the row,
 * or every picked row (`actsOn`). The lines every list shares (Favorites, a folder, a tag, private, Archive, tasks, the
 * selection) are made here, so one line has one set of words and one place in its island on every list, said for one
 * ("Archive") or with the count ("Archive 3"). A line that only makes sense for one (Change kind) is left out for
 * several here, never by each list. Pure: no window, no React, so test/one-or-many.test.ts reaches it directly.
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
  /** One only: a kind is picked for one note at a time. */
  kind?: () => void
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
export const archiveLine = (n: number, { on, run }: Toggle): Line => ({ id: 'archive', label: on ? say(n, 'Unarchive', (c) => `Unarchive ${c}`) : say(n, 'Archive', (c) => `Archive ${c}`), hint: on ? 'Back in sight' : 'Kept, out of sight', run })

/**
 * The "Keep" island's lines, in the one order every list keeps them: Favorites, a folder, a tag, the kind, private,
 * the lock, Archive. `folder: undefined` where a list files elsewhere in its menu (the Inbox files under "Deal with it").
 */
export const keepLines = (n: number, keeping: Keeping): Line[] => ([
  keeping.pin && pinLine(n, keeping.pin),
  keeping.folder && folderLine(n, keeping.folder),
  keeping.tag && tagLine(n, keeping.tag),
  n === 1 && keeping.kind && { id: 'kind', label: 'Change kind…', run: keeping.kind },
  keeping.private && privateLine(n, keeping.private),
  keeping.lock && lockLine(n, keeping.lock),
  keeping.archive && archiveLine(n, keeping.archive)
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
