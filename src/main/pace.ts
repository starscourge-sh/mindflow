/**
 * Your pace through a book: from the pages you read for the first time on each day, the pages a day you go at, and the
 * day you would finish at that pace. A page is read once it stayed on the screen a few seconds (pdf-highlights.ts
 * `pdf_pages`), so a jump to the index at the back is one page read, not the whole book. Said only once there are two
 * days of reading to go by, and never for a book already finished. Every Mac; nothing but your own reading.
 */
export type Day = { day: string; /** Pages read for the first time that day. */ pages: number; /** The first of them. */ from: number }

const DAY = 86_400_000

/** The day you finish, "YYYY-MM-DD", or null when there is not enough to say. `page`: where you are, the last page when it is finished. */
export function finishBy(days: Day[], page: number, pages: number, today: string): string | null {
  if (page >= pages) return null
  const read = [...days].sort((a, b) => a.day.localeCompare(b.day))
  if (read.length < 2) return null
  const first = read[0]
  const span = Math.max(1, (Date.parse(`${today}T12:00:00Z`) - Date.parse(`${first.day}T12:00:00Z`)) / DAY)
  const all = read.reduce((sum, one) => sum + one.pages, 0)
  // Pages read since the first day (that day's own pages counted once it is over).
  const perDay = (all - first.pages) / span
  if (perDay <= 0) return null
  // Left are the pages not read yet, from the one you began on: what comes before it you skipped, or read before this was kept.
  const left = Math.ceil((pages - first.from + 1 - all) / perDay)
  // Further than a year off says nothing useful.
  if (left <= 0 || left > 365) return null
  return new Date(Date.parse(`${today}T12:00:00Z`) + left * DAY).toISOString().slice(0, 10)
}
