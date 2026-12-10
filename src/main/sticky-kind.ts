/**
 * What a sticky on the desktop is, in one word: the card's tip and its right-click menu's heading say it, so a card
 * never leaves you asking "a note? a task? a goal?" (the owner, 7 Dec). The "+" in the stack makes a Note.
 */
const CAPTURE_KINDS: Record<string, string> = {
  note: 'Note', todo: 'Task', task: 'Task', quote: 'Quote', word: 'Term', link: 'Link', checkback: 'Check back'
}

/** The word for a sticky of this type (and, for a note or a gem, its kind). */
export function stickyKindWord(type: string, kind?: string | null): string {
  if (type === 'capture') return CAPTURE_KINDS[kind ?? 'note'] ?? 'Note'
  if (type === 'nugget') return kind === 'quote' ? 'Quote' : 'Gem'
  if (type === 'article') return 'Article'
  if (type === 'goal' || type === 'goals') return 'Goal'
  if (type === 'today') return 'Today'
  return 'Note'
}
