import { ipcMain } from 'electron'

import { LABEL, database } from './captures'
import { readDated } from './dated'
import { linesIn } from './blocks'
import { dayjs } from './dates'

/**
 * "On this day" on the Day page: the Journal's own pages a week, a month and every year before, the newest first, each
 * with its first lines; then the notes dated (their `dated` property, dated.ts) to this day of the year, the oldest first.
 */
type DatedNote = { type: string; id: string; title: string; kind: string; dated: string; from: string; to: string; day: boolean; private?: number; /** A journal page's first two lines. */ excerpt?: string }

export function registerDated(): void {
  const db = database()
  const all = (): DatedNote[] => {
    // Gems and questions are notes (kept-things.ts); goals are the one kept thing still apart.
    const rows = [
      ...db.prepare(`select 'capture' as type, id, ${LABEL} as title, kind, private, json_extract(fields, '$.dated') as dated from captures where status != 'discarded' and json_valid(fields) and json_extract(fields, '$.dated') is not null`).all(),
      ...db.prepare(`select tier as type, id, coalesce(nullif(nullif(trim(title), 'Untitled'), ''), label('', body)) as title, kind, private, json_extract(fields, '$.dated') as dated from nuggets where tier = 'goal' and binned_at is null and json_valid(fields) and json_extract(fields, '$.dated') is not null`).all()
    ] as Omit<DatedNote, 'from' | 'to' | 'day'>[]
    return rows.flatMap((row) => {
      const read = readDated(String(row.dated))
      return read ? [{ ...row, ...read }] : []
    })
  }
  /** `day` as "2026-11-27": every note dated to the 27th of November, in any year, the oldest first. */
  /** The Journal's own pages for this date in earlier years, written in (the five-year journal's "same day, other
   * years", from the Audience page, 2 Dec): a few words from a year ago beside today's. */
  // And the page a week and a month before (the owner, 5 Dec: "user can see previous journal day logs"): "On this day",
  // each with its first two lines, the person's own words. Only pages with words in them; the newest first.
  const pagesBefore = (day: string): DatedNote[] => {
    const week = dayjs(day).subtract(1, 'week').format('YYYY-MM-DD')
    const month = dayjs(day).subtract(1, 'month').format('YYYY-MM-DD')
    const rows = db.prepare(`select day, body from day_pages where (substr(day, 6) = ? or day in (?, ?)) and day < ? and coalesce(body, '') not in ('', 'null') order by day desc`)
      .all(day.slice(5), week, month, day) as { day: string; body: string }[]
    return rows.flatMap((row) => {
      let body: unknown = row.body
      try { body = JSON.parse(row.body) } catch { /* plain words */ }
      const excerpt = linesIn(body).slice(0, 2).map((one) => one.text).join('\n')
      return excerpt ? [{ type: 'day', id: row.day, title: 'Your page that day', kind: 'day', dated: row.day, from: row.day, to: row.day, day: true, excerpt }] : []
    })
  }
  ipcMain.handle('haligtree:dated:day', (_event, day: unknown): DatedNote[] =>
    typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day)
      ? [...pagesBefore(day), ...all().filter((one) => one.day && one.from.slice(5) === day.slice(5)).sort((a, b) => a.from.localeCompare(b.from))]
      : [])
}
