import { ipcMain } from 'electron'
import { database } from './captures'
import { similar, type Doc } from './likeness'

/** Notes like the one open, for its side panel (likeness.ts). */
export function registerSimilar(): void {
  const db = database()
  ipcMain.handle('haligtree:like-notes', (_event, id: unknown) => {
    const docs = db.prepare(
      `select 'capture' as type, id, label(title, body, named) as title, kind, words(id, body) as text from captures where status != 'discarded' and private = 0 and (archived_at is null or id = ?1)
       union all
       select tier, id, coalesce(nullif(nullif(trim(title), 'Untitled'), ''), label('', body)), kind, words(id, body) from nuggets where tier not in ('card', 'deck') and private = 0 and binned_at is null and (archived_at is null or id = ?1)`
    ).all(String(id)) as Doc[]
    return similar(docs, String(id))
  })
}
