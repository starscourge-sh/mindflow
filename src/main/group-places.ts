/**
 * Where a list's groups keep their notes (groups.ts): the table, the columns naming a note's group and its place in
 * it, how it says a note is still in use (not in the Bin), when a row was made, and what a window opens it as.
 * Pure, so a test reads it without the app.
 */

/** Writing's list: its notes are captures. 'article', its name until every note became one kind (18 Dec), is read as it. */
export const WRITING = 'writing'
export const listName = (list: string): string => (list === 'article' ? WRITING : list)

/** The three places a group's notes may be kept, one set of columns each: Writing's, Gems' and goals'. */
export const PLACES = [
  { list: WRITING, table: 'captures', group: 'group_id', order: 'group_order', alive: "status != 'discarded'", made: 'captured_at', type: "'capture'" },
  { list: 'nugget', table: 'captures', group: 'gem_group_id', order: 'gem_group_order', alive: "status != 'discarded'", made: 'captured_at', type: "'capture'" },
  { list: 'goal', table: 'nuggets', group: 'group_id', order: 'group_order', alive: 'binned_at is null', made: 'created_at', type: 'tier' }
] as const

/**
 * The Questions list's: Gems and Questions are both views over notes (kept things, 19 Dec), a note shown on Questions
 * by its kind and on Gems by its mark. Each note has one view group, the group it sits in on its view, beside its
 * Writing group; a question has only its view group, held in Questions, never in Writing (the owner, 20 Dec). Not one of
 * PLACES, which are each a set of columns read once: these are Gems'.
 */
export const QUESTION_PLACE = { ...PLACES[1], list: 'question' } as const

export type Place = (typeof PLACES)[number] | typeof QUESTION_PLACE

/** Where a list's notes say their group: Writing's, Gems' and Questions' in notes, goals' in `nuggets`. */
export const placeOf = (list: string): Place => (list === 'question' ? QUESTION_PLACE : (PLACES.find((one) => one.list === listName(list)) ?? PLACES[2]))
