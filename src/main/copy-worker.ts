import { parentPort, workerData } from 'node:worker_threads'
import { DatabaseSync } from 'node:sqlite'
import { rmSync } from 'node:fs'

/**
 * A book's copy for the day (backup.ts, books.ts `copyBook`), written on a thread of its own: `vacuum into` reads
 * the whole book and writes it out again, and on main's one thread it held every window for as long as that took,
 * on the first start of each day, while the main window was coming up. Its own connection, read-only, as the
 * reading thread's is: main stays the book's one writer. No Electron here.
 *
 * Then the copy is checked before it counts: opened on its own, read through by SQLite (`quick_check`), and every
 * table's rows counted against the book's. The book is counted just before the copy is taken and asked again just
 * after whether anyone wrote to it in between (`data_version`); when someone did, the counts could differ for a good
 * reason, so the copy is taken again, up to three times. A copy that will not open, is not whole, or holds fewer or
 * more rows than the book had is a failed backup, never a kept one.
 */
const { from, to } = workerData as { from: string; to: string }

/** The tables a copy must hold row for row: every stored table (a virtual one's rows live in its own stored tables). */
const counts = (db: DatabaseSync): Record<string, number> => {
  const tables = db.prepare("select name from sqlite_master where type = 'table' and name not like 'sqlite_%' and coalesce(sql, '') not like 'create virtual%'").all() as { name: string }[]
  return Object.fromEntries(tables.map(({ name }) => [name, Number((db.prepare(`select count(*) as n from "${name.replace(/"/g, '""')}"`).get() as { n: number }).n)]))
}
const version = (db: DatabaseSync): number => Number((db.prepare('pragma data_version').get() as { data_version: number }).data_version)
const one = (db: DatabaseSync, sql: string): number => {
  try { return Number((db.prepare(sql).get() as { n: number } | undefined)?.n ?? 0) } catch { return 0 }
}

export type Checked = { at: number; ok: true; matched: boolean; tables: number; rows: number; notes: number; pages: number; gems: number; cards: number }

const db = new DatabaseSync(from, { readOnly: true })
// The one moment the book can be shut to a reader is while main folds its log into the file: waited out here.
db.exec('pragma busy_timeout = 2000')
try {
  let checked: Checked | null = null
  for (let turn = 0; turn < 3 && !checked; turn++) {
    // A turn before this one left its copy: `vacuum into` will not write over a file.
    rmSync(to, { force: true })
    const before = version(db)
    const book = counts(db)
    db.prepare('vacuum into ?').run(to)
    const still = version(db) === before
    const copy = new DatabaseSync(to, { readOnly: true })
    try {
      const health = String(Object.values((copy.prepare('pragma quick_check').get() as Record<string, unknown>) ?? {})[0] ?? '')
      if (health !== 'ok') throw Object.assign(new Error(`the copy was not whole when read back (${health})`), { code: 'EBADCOPY' })
      const held = counts(copy)
      const names = Object.keys(book)
      const short = names.filter((name) => held[name] !== book[name])
      const matched = still && !short.length
      // Written to while copied: taken again, unless this was the last turn, when what was proven is said as it is.
      if (!matched && !still && turn < 2) continue
      if (!matched && still) throw Object.assign(new Error(`the copy did not hold every row of the book (${short.slice(0, 3).map((name) => `${name}: ${held[name] ?? 0} of ${book[name]}`).join(', ')})`), { code: 'EBADCOPY' })
      checked = {
        at: Date.now(), ok: true, matched, tables: names.length, rows: Object.values(held).reduce((sum, n) => sum + n, 0),
        // Every note is a capture: those kept in Writing are its pages, the rest (the Inbox, and those gone on as
        // tasks) its notes, so the two never count one note twice. A gem is a note marked to remember; the copy made
        // just before kept things moved a book's gems (19 Dec) still holds them as gems of their own.
        notes: one(copy, "select count(*) as n from captures where status not in ('discarded', 'filed')"),
        pages: one(copy, "select count(*) as n from captures where status = 'filed'"),
        gems: one(copy, copy.prepare("select 1 from pragma_table_info('captures') where name = 'remembered_at'").get()
          ? "select count(*) as n from captures where remembered_at is not null and status != 'discarded'"
          : "select count(*) as n from nuggets where tier = 'nugget' and binned_at is null"),
        cards: one(copy, "select count(*) as n from nuggets where tier = 'card' and binned_at is null")
      }
    } finally {
      copy.close()
    }
  }
  parentPort!.postMessage({ checked })
} catch (error) {
  // Said as it was: the backup's own words for it are chosen on main (backup.ts `why`).
  parentPort!.postMessage({ message: error instanceof Error ? error.message : String(error), code: (error as { code?: unknown }).code })
} finally {
  db.close()
}
