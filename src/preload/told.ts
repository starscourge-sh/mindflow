import type { Change } from '../main/captures'

/**
 * A burst of changes told to the page as one (preload's 60 ms wait): `anything` once any of them said "anything may
 * have changed" (null), and every named change kept beside it either way. Folded into a bare null, a note join's
 * `whole` sent in the same moment as a plain write was lost: the open note was patched block by block instead of
 * opened again (same-words.ts `useWhole`).
 */
export type Told = { anything: boolean; named: Change[] }

export const toldNone: Told = { anything: false, named: [] }

/** `was` with one more message from main added: null, or the notes it names. */
export const toldMore = (was: Told, what: Change[] | null): Told => ({ anything: was.anything || !what, named: what ? [...was.named, ...what] : was.named })

/** What a listener hears: null for anything, else the notes named; and, beside it, every note named, null or not. */
export const heardOf = (told: Told): [Change[] | null, Change[]] => [told.anything ? null : told.named, told.named]
