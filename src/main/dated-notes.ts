import { ipcMain } from 'electron'

import { LABEL, database } from './captures'
import { readDated } from './dated'

/**
 * Notes by when they are dated (their `dated` property, dated.ts): "This day in other years" on the Day page, the notes dated
 * to this day of the year in any year, and the Journal's pages for this date in earlier years, the oldest first.
 */
type DatedNote = { type: string; id: string; title: string; kind: string; dated: string; from: string; to: string; day: boolean }

export function registerDated(): void {
  const db = database()
  const all = (): DatedNote[] => {
    const rows = [
      ...db.prepare(`select 'capture' as type, id, ${LABEL} as title, kind, json_extract(fields, '$.dated') as dated from captures where status != 'discarded' and json_valid(fields) and json_extract(fields, '$.dated') is not null`).all(),
      ...db.prepare(`select tier as type, id, coalesce(nullif(nullif(trim(title), 'Untitled'), ''), label('', body)) as title, kind, json_extract(fields, '$.dated') as dated from nuggets where binned_at is null and json_valid(fields) and json_extract(fields, '$.dated') is not null`).all()
    ] as Omit<DatedNote, 'from' | 'to' | 'day'>[]
    return rows.flatMap((row) => {
      const read = readDated(String(row.dated))
      return read ? [{ ...row, ...read }] : []
    })
  }
  /** `day` as "2026-11-27": every note dated to the 27th of November, in any year, the oldest first. */
  /** The Journal's own pages for this date in earlier years, written in (the five-year journal's "same day, other
   * years", from the Audience page, 2 Dec): a few words from a year ago beside today's. */
  const pagesBefore = (day: string): DatedNote[] =>
    (db.prepare(`select day from day_pages where substr(day, 6) = ? and day < ? and coalesce(body, '') not in ('', 'null') order by day`).all(day.slice(5), day) as { day: string }[])
      .map((row) => ({ type: 'day', id: row.day, title: 'Your page that day', kind: 'day', dated: row.day, from: row.day, to: row.day, day: true }))
  ipcMain.handle('haligtree:dated:day', (_event, day: unknown): DatedNote[] =>
    typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day)
      ? [...all().filter((one) => one.day && one.from.slice(5) === day.slice(5)), ...pagesBefore(day)].sort((a, b) => a.from.localeCompare(b.from))
      : [])
}
