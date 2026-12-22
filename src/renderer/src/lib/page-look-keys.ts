/**
 * The hidden properties a note's page looks keep (components/haligtree/page-looks.tsx), one per look, and its lock (read
 * only until unlocked, lib/notes.ts `setNoteLock`). They stand with the rest the app keeps for itself in main/property-words.ts
 * `KEPT_KEYS`, never shown as a note's properties.
 */
export const LOOK_FIELD = { margin: '_margin', palette: '_palette', entry: '_entry', width: '_width', locked: '_locked' } as const
/** Whether a note's properties as stored (a row's `fields`, JSON) say it is locked: a list's row menu reads it there. */
export const lockedIn = (fields: string | null | undefined): boolean => {
  if (!fields?.includes(LOOK_FIELD.locked)) return false
  try { return !!(JSON.parse(fields) as Record<string, unknown>)[LOOK_FIELD.locked] } catch { return false }
}
