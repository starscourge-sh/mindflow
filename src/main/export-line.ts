/**
 * What an export holds, in one line, as its readme and Settings' preview both say it: each kind with its count, and a
 * kind with none left out, never "0 questions". Pure, so the window and main say it alike.
 */
export const exportLine = (counts: { pages: number; gems: number; questions: number; notes: number; decks: number; highlights: number }): string => {
  const parts = ([[counts.pages, 'pages'], [counts.gems, 'gems'], [counts.questions, 'questions'], [counts.notes, 'notes'], [counts.decks, 'decks'], [counts.highlights, 'sources with highlights']] as const)
    .filter(([n]) => n > 0).map(([n, what]) => `${n} ${what}`)
  return parts.length ? `${parts.join(', ')}.` : 'Nothing written in it yet.'
}
