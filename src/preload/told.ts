import type { Change } from '../main/captures'

/**
 * A burst of changes told to the page as one (preload's 60 ms wait): `anything` once any of them said "anything may
 * have changed" (null), and every named change kept beside it either way. Folded into a bare null, a note join's
 * `whole` sent in the same moment as a plain write was lost: the open note was patched block by block instead of
 * opened again (same-words.ts `useWhole`). `beside`: one of them may have changed something beside tasks.
 */
export type Told = { anything: boolean; named: Change[]; beside: boolean }

export const toldNone: Told = { anything: false, named: [], beside: false }

/** `was` with one more message from main added: null, or the notes it names. `tasks`: a write to tasks and nothing else. */
export const toldMore = (was: Told, what: Change[] | null, tasks = false): Told => ({ anything: was.anything || !what, named: what ? [...was.named, ...what] : was.named, beside: was.beside || (!what && !tasks) })

/** What a listener hears: null for anything, else the notes named; and, beside it, every note named, null or not. */
export const heardOf = (told: Told): [Change[] | null, Change[]] => [told.anything ? null : told.named, told.named]

/** What a listener shows, so a save of something else leaves it be; 'no-tasks' beside them: nothing it shows comes from a task. */
export type Kinds = (Change['kind'] | 'no-tasks')[]

/**
 * Whether a listener is told. A task ticked is told as anything, for what it touches is on every page; what says it
 * shows no tasks (Gems, Questions, the cards due) is left be: read again for each tick, moved row and Undo, Gems alone
 * held main 40 to 130 ms a time while the row was still leaving (the owner, 23 Dec).
 */
export const hears = (told: Told, kinds?: Kinds): boolean =>
  !kinds || told.beside || (told.anything && !kinds.includes('no-tasks')) || told.named.some((one) => kinds.includes(one.kind))
