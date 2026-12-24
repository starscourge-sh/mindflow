import { ipcMain } from 'electron'
import type { DatabaseSync } from 'node:sqlite'
import { changed, database, whenAnyChanged } from './captures'
import { writeMarkdown } from './backup'
import { markdown } from './haligtree'
import { PLACES } from './saved-words'
import { MEDIA_ADDED } from './find-files'
import { namesIn, renamedIn, soundFile, unnamedSound, wordedIn, type Spoken } from './sound-words'

/**
 * A recording's name and words in the book itself, for notes no window has open: written here straight into each note,
 * page and description holding it. A note that is open takes them through its own editor instead (lib/transcribe.ts,
 * lib/sound-names.ts), so nothing being typed is ever written over.
 *
 * The name is kept on every use of the recording (the block's `name`, which the note, search and a saved copy read) and
 * on Files' own record of it, all the same one.
 */

type Row = { table: string; key: string; column: string; id: string; number?: number; body: string }
/** Everything that holds the recording, a note in the Bin or the Archive too: it comes back with the name it has now. */
function* holding(db: DatabaseSync, src: string): Generator<Row> {
  for (const { table, key, column } of Object.values(PLACES))
    for (const row of db.prepare(`select ${table === 'captures' ? 'number, ' : ''}${key} as id, ${column} as body from ${table} where instr(${column}, ?) > 0`).all(src) as Omit<Row, 'table' | 'key' | 'column'>[])
      yield { table, key, column, ...row }
}
const read = (body: string): unknown => { try { return JSON.parse(body) } catch { return null } }

/** `how` run over every document holding the recording; the ones it changes are written, but for the notes in `open`, whose editors take it themselves. How many. */
function rewrite(src: string, how: (doc: unknown) => unknown | null, open: string[] = []): number {
  const db = database()
  let wrote = 0
  for (const row of [...holding(db, src)]) {
    if (open.includes(row.id)) continue
    const next = how(read(row.body))
    if (!next) continue
    db.prepare(`update ${row.table} set ${row.column} = ? where ${row.key} = ?`).run(JSON.stringify(next), row.id)
    if (row.number !== undefined) void writeMarkdown(row.number, typeof next === 'string' ? next : markdown(next as Parameters<typeof markdown>[0]))
    wrote++
  }
  return wrote
}

/** The names it has now, on every use and in Files. */
function names(src: string): string[] {
  const db = database()
  db.exec(MEDIA_ADDED)
  const added = db.prepare('select name from media_added where src = ?').get(src) as { name: string } | undefined
  return [...[...holding(db, src)].flatMap((row) => namesIn(read(row.body), src)), ...(added ? [added.name] : [])]
}
/** Its name as Files says it; `''` when nothing holds it. */
export const soundNow = (src: string): string => names(src)[0] ?? ''
/** Whether the app may name it by itself: no use of it has a name someone gave, and none is in a private note. */
export const mayName = (src: string): boolean =>
  names(src).every(unnamedSound) && ![...holding(database(), src)].some((row) => row.table === 'captures' && (database().prepare('select private from captures where id = ?').get(row.id) as { private: number }).private)

/** The recording called `title` everywhere; the file name it had before, or null when nothing changed. */
export function nameSound(src: string, title: string, open?: string[]): string | null {
  const was = soundNow(src)
  const name = soundFile(title, was, src)
  if (!name) return null
  const db = database()
  let wrote = rewrite(src, (doc) => renamedIn(doc, src, name), open)
  db.exec(MEDIA_ADDED)
  wrote += Number(db.prepare('update media_added set name = ? where src = ? and name is not ?').run(name, src, name).changes)
  // Files' record of a file no note holds any more (media.ts), made the first time Files is read.
  if (db.prepare("select 1 from sqlite_master where type = 'table' and name = 'media_how'").get())
    wrote += Number(db.prepare('update media_how set name = ? where src = ? and name is not ?').run(name, src, name).changes)
  if (!wrote) return null
  changed()
  return was
}

const held = (src: string): boolean => !holding(database(), src).next().done
/** Recordings whose note is on its way into the book (quick capture's box, emptied at once): what waits for each to land. */
const landing = new Map<string, (() => void)[]>()
export const whenHeld = (src: string): Promise<void> =>
  held(src) ? Promise.resolve() : new Promise((landed) => landing.set(src, [...(landing.get(src) ?? []), landed]))

export function registerSounds(): void {
  whenAnyChanged(() => {
    for (const [src, all] of [...landing]) {
      if (!held(src)) continue
      landing.delete(src)
      for (const landed of all) landed()
    }
  })
  // Its words, for a recording no open note holds (none, `null`: they are not coming). Answered once they are in the book.
  ipcMain.handle('haligtree:sounds:words', async (_event, given: unknown, spoken: unknown, bare: unknown) => {
    const src = String(given ?? '')
    if (!src) return
    await whenHeld(src)
    if (rewrite(src, (doc) => wordedIn(doc, src, Array.isArray(spoken) ? (spoken as Spoken[]) : null, !!bare))) changed()
  })
  ipcMain.handle('haligtree:sounds:name', (_event, src: unknown, title: unknown, open: unknown) => nameSound(String(src ?? ''), String(title ?? ''), Array.isArray(open) ? open.map(String) : []))
}
