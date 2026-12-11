/**
 * The hidden properties a note's page looks keep (components/haligtree/page-looks.tsx), one per look, and the two a
 * word keeps for its dictionary entry (its sound and part of speech). Never shown as a note's properties nor offered
 * as one to sort by (property-strip.tsx); property-sorts.ts, main/notes.ts and main/book-find.ts name the same keys in their own lists
 * (they are read where this file cannot be imported).
 */
export const LOOK_FIELD = { form: '_form', margin: '_margin', furniture: '_furniture', palette: '_palette', entry: '_entry', width: '_width' } as const
export const PAGE_LOOK_KEYS: string[] = [...Object.values(LOOK_FIELD), 'phonetic', 'part']
