/**
 * Whether a note of this kind is the person's own words, a page of theirs: never a quote or a passage, which are lines
 * somebody else wrote. The one answer for every count of what was written and every “line you wrote” (the digest took a
 * passage for the person's own words, and Stats a quote for a page they wrote). `OWN_NOTE` asks it of a row.
 * In a file of its own, since the pages count by it too and nothing of the Mac's (files, folders) may come with it.
 */
export const ownWords = (kind: string): boolean => kind !== 'quote' && kind !== 'passage'
export const OWN_NOTE = "kind not in ('quote', 'passage')"
