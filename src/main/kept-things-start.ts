import { join } from 'path'
import { changed, database } from './captures'
import { backupDir, writeMarkdown } from './backup'
import { markdown } from './haligtree'
import { readKept } from './kept-words'
import { versionTriggers } from './version-rule'
import { keptThingsStart } from './kept-things'
import { questionsApart } from './questions-apart'
import { plural } from './dates'

/**
 * Kept things, at start (kept-things.ts): run after one kind of note (one-note-start.ts), once every table and column is
 * there and before any window asks for a note; then the triggers that keep a note's cards with it. Each note the move made, or whose words it changed, gets its Markdown
 * copy. A move that could not be made is logged; the book stays as it was and the next start tries again.
 */
export function keptThingsAtStart(): void {
  const db = database()
  const told = keptThingsStart(db, { backupDir: join(backupDir(), 'database'), versionTriggers })
  if (!told.moved) {
    if (told.why !== 'already moved' && told.why !== 'no book') console.error('Kept things: not moved.', told.why)
    return
  }
  const touched = new Set(Object.values(told.done.moved))
  if (!touched.size) return
  const read = db.prepare("select number, body from captures where id = ? and private = 0 and status != 'discarded'")
  for (const id of touched) {
    const row = read.get(id) as { number: number; body: string | null } | undefined
    if (row) void writeMarkdown(row.number, markdown(readKept(row.body)))
  }
  changed()
  console.log(`Kept things: ${plural(touched.size, 'gem and question', 'gems and questions')} are notes now (${told.done.merged} folded into their notes, ${told.done.passages} passages, ${told.done.questions} questions, ${told.done.own ?? 0} notes of their own); the book before is ${told.done.backup}`)
}

/**
 * Questions apart, at start (questions-apart.ts): once a book, after kept things, every question kept in Writing or
 * waiting in the Inbox is held in Questions instead. Not moved, it is logged and the next start tries again.
 */
export function questionsApartAtStart(): void {
  const told = questionsApart(database(), { backupDir: join(backupDir(), 'database') })
  if ('why' in told) {
    if (told.why !== 'already moved') console.error('Questions apart: not moved.', told.why)
    return
  }
  changed()
  if (told.moved) console.log(`Questions apart: ${plural(told.moved, 'question is', 'questions are')} in Questions now, out of Writing and the Inbox; the book before is ${told.backup}`)
}
