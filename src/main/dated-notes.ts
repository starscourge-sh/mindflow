import { ipcMain } from 'electron'

import { LABEL, database } from './captures'
import { readDated } from './dated'

/**
 * Notes by when they are dated (their `dated` property, dated.ts): "Dated this day" on the Day page, the notes dated
 * to this day of the year in any year, the oldest first.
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
  ipcMain.handle('haligtree:dated:day', (_event, day: unknown): DatedNote[] =>
    typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day) ? all().filter((one) => one.day && one.from.slice(5) === day.slice(5)).sort((a, b) => a.from.localeCompare(b.from)) : [])
}
