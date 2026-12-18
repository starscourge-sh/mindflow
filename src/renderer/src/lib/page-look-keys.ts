/**
 * The hidden properties a note's page looks keep (components/haligtree/page-looks.tsx), one per look, its lock (read
 * only until unlocked, lib/notes.ts `setNoteLock`), and the two a
 * word keeps for its dictionary entry (its sound and part of speech). Never shown as a note's properties nor offered
 * as one to sort by (property-strip.tsx); property-sorts.ts, main/notes.ts and main/book-find.ts name the same keys in their own lists
 * (they are read where this file cannot be imported).
 */
export const LOOK_FIELD = { margin: '_margin', palette: '_palette', entry: '_entry', width: '_width', locked: '_locked' } as const
/** Whether a note's properties as stored (a row's `fields`, JSON) say it is locked: a list's row menu reads it there. */
export const lockedIn = (fields: string | null | undefined): boolean => {
  if (!fields?.includes(LOOK_FIELD.locked)) return false
  try { return !!(JSON.parse(fields) as Record<string, unknown>)[LOOK_FIELD.locked] } catch { return false }
}
export const PAGE_LOOK_KEYS: string[] = [...Object.values(LOOK_FIELD), 'phonetic', 'part']
