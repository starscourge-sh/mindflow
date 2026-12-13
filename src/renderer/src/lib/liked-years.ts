import dayjs from 'dayjs'

/** How many weeks apart two year labels must be for both to fit side by side ("2025" is about five weeks wide). */
const ROOM = 6

/**
 * Which weeks of Liked's strip carry a year under them: each week a new year starts in, and the strip's first week when
 * the next new year is far enough off. Two weeks before a January, "2025" and "2026" were printed over each other
 * (keep-walk frames 128 to 130, 13 Dec). A week counts as the year its Thursday is in.
 */
export const yearMarks = (starts: string[]): number[] => {
  const yearOf = (at: number): number => dayjs(starts[at]).add(3, 'day').year()
  const turns = starts.map((_, at) => at).filter((at) => at > 0 && yearOf(at) !== yearOf(at - 1))
  return starts.length && (turns[0] === undefined || turns[0] >= ROOM) ? [0, ...turns] : turns
}
