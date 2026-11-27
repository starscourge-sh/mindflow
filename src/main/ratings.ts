import { ipcMain } from 'electron'

import { LABEL, changed, database } from './captures'

/**
 * A 1 to 7 rating on anything you keep (a capture, a gem, a page, a question): 7 changed your life, 4 neither way,
 * 1 did you harm. Kept apart from the note's words, by what it is and its id, so rating never touches what you wrote.
 * "Everything rated" reads them all back, highest first, with each one's name.
 */
export type Rated = { type: string; id: string; score: number; at: string; title: string; kind: string }

export function registerRatings(): void {
  const db = database()
  db.exec('create table if not exists ratings (type text not null, id text not null, score integer not null, at text not null, primary key (type, id))')
  const tableOf = (type: string): 'captures' | 'nuggets' => (type === 'capture' ? 'captures' : 'nuggets')

  ipcMain.handle('haligtree:rating', (_event, type: unknown, id: unknown): number | null => {
    if (typeof type !== 'string' || typeof id !== 'string') return null
    return (db.prepare('select score from ratings where type = ? and id = ?').get(tableOf(type), id) as { score: number } | undefined)?.score ?? null
  })

  /** A score from 1 to 7, or null to take the rating off. */
  ipcMain.handle('haligtree:rating:set', (_event, type: unknown, id: unknown, score: unknown): boolean => {
    if (typeof type !== 'string' || typeof id !== 'string') return false
    if (score === null) db.prepare('delete from ratings where type = ? and id = ?').run(tableOf(type), id)
    else if (Number.isInteger(score) && (score as number) >= 1 && (score as number) <= 7)
      db.prepare('insert into ratings (type, id, score, at) values (?, ?, ?, ?) on conflict(type, id) do update set score = excluded.score, at = excluded.at').run(tableOf(type), id, score as number, new Date().toISOString())
    else return false
    changed()
    return true
  })

  /** Everything rated and still kept (not in the Bin), highest first, the newest first within a score. */
  ipcMain.handle('haligtree:ratings', (): Rated[] => [
    ...db.prepare(`select 'capture' as type, c.id, r.score, r.at, ${LABEL} as title, c.kind from ratings r join captures c on c.id = r.id where r.type = 'captures' and c.status != 'discarded'`).all(),
    ...db.prepare(`select n.tier as type, n.id, r.score, r.at, coalesce(nullif(nullif(trim(n.title), 'Untitled'), ''), label('', n.body)) as title, n.kind from ratings r join nuggets n on n.id = r.id where r.type = 'nuggets' and n.binned_at is null`).all()
  ].map((one) => one as Rated).sort((a, b) => b.score - a.score || b.at.localeCompare(a.at)))
}
