import { join } from 'path'
import { changed, database } from './captures'
import { backupDir, writeMarkdown } from './backup'
import { markdown } from './haligtree'
import { readKept } from './kept-words'
import { settleSides } from './folders'
import { versionTriggers } from './version-rule'
import { oneNote } from './one-note'
import { plural } from './dates'

/**
 * One kind of note, at start (one-note.ts): run once every table and column is there and before any window asks for a
 * note. After the move, each moved note that may have one gets its Markdown copy, and Folders settle which page each
 * folder belongs to. A move that could not be made is logged; the book stays as it was and the next start tries again.
 */
export function oneNoteAtStart(): void {
  const db = database()
  const told = oneNote(db, { backupDir: join(backupDir(), 'database'), versionTriggers })
  if (!told.moved) {
    if (told.why !== 'already one kind of note') console.error('One kind of note: not moved.', told.why)
    return
  }
  if (!told.done.ids.length) return
  const read = db.prepare("select number, body from captures where id = ? and private = 0 and status != 'discarded'")
  for (const id of told.done.ids) {
    const row = read.get(id) as { number: number; body: string | null } | undefined
    if (row) void writeMarkdown(row.number, markdown(readKept(row.body)))
  }
  settleSides()
  changed()
  console.log(`One kind of note: ${plural(told.done.ids.length, 'page')} are notes now; the book before is ${told.done.backup}`)
}
