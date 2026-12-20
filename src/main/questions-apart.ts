import { existsSync, mkdirSync } from 'fs'
import { join } from 'path'
import type { DatabaseSync } from 'node:sqlite'

/**
 * Questions are their own section, as tasks are (the owner, 20 Dec: "treat questions like tasks in that they are not
 * notes"): a question is held in Questions, never in Writing's tree or the Inbox. Its status says so, 'asked', the way
 * 'filed' says Writing and 'open' the Inbox, so every list that reads a status leaves it out with no filter of its own.
 *
 * Once a book, at start: every question kept in Writing or waiting in the Inbox becomes asked, out of its folder and
 * group. One in the Bin stays there, and comes back from it asked. A copy of the book is made first; if it cannot be,
 * nothing changes and the next start tries again.
 */
export const QUESTIONS_APART = 'questionsApartOnce'

export type QuestionsApartResult = { moved: number; backup: string | null } | { moved: 0; why: string }

const today = (): string => new Date().toLocaleDateString('sv')

export function questionsApart(db: DatabaseSync, { backupDir }: { backupDir: string | null }): QuestionsApartResult {
  if (db.prepare('select 1 from settings where key = ?').get(QUESTIONS_APART)) return { moved: 0, why: 'already moved' }
  const loose = "kind = 'question' and status in ('filed', 'open')"
  // One in the Bin comes back from it asked: the status it was to go back to (Writing, the Inbox) is 'asked' now; a
  // question moved from a gem keeps its marks there and gains the status (before-bin.ts reads both).
  const marks = "json_valid(binned_was) and json_type(binned_was) = 'object'"
  const binned = `kind = 'question' and status = 'discarded' and (binned_was in ('filed', 'open') or (${marks} and coalesce(json_extract(binned_was, '$.status'), '') != 'asked'))`
  const waiting = (db.prepare(`select count(*) as n from captures where (${loose}) or (${binned})`).get() as { n: number }).n

  let backup: string | null = null
  if (waiting && backupDir) {
    try {
      mkdirSync(backupDir, { recursive: true })
      const base = `haligtree-before-questions-apart-${today()}`
      backup = join(backupDir, `${base}.db`)
      for (let n = 2; existsSync(backup) && n < 100; n++) backup = join(backupDir, `${base}-${n}.db`)
      db.prepare('vacuum into ?').run(backup)
    } catch (error) {
      const code = (error as NodeJS.ErrnoException | undefined)?.code ?? ''
      return { moved: 0, why: code === 'ENOSPC' ? 'The backup failed: the disk is full' : `The backup failed: ${(error as Error)?.message ?? 'unknown'}` }
    }
  }

  // Where each one was is kept on it (`question_was`), as a note made a question has it: made a note again, it goes back.
  const was = (status: string): string => `question_was = json_set(coalesce(case when json_valid(question_was) then question_was end, '{}'),
    '$.status', ${status}, '$.folder', folder_id, '$.group', group_id, '$.order', group_order)`
  db.exec('begin')
  try {
    const moved = Number(db.prepare(`update captures set ${was('status')}, status = 'asked', folder_id = null, group_id = null, group_order = null where ${loose}`).run().changes)
    db.prepare(`update captures set ${was(`case when ${marks} then coalesce(json_extract(binned_was, '$.status'), 'filed') else binned_was end`)}, binned_was = case when ${marks} then json_set(binned_was, '$.status', 'asked') else 'asked' end, folder_id = null, group_id = null, group_order = null where ${binned}`).run()
    db.prepare('insert or replace into settings (key, value) values (?, ?)').run(QUESTIONS_APART, 'true')
    db.exec('commit')
    return { moved, backup }
  } catch (error) {
    db.exec('rollback')
    return { moved: 0, why: `Not moved: ${(error as Error)?.message ?? 'unknown'}` }
  }
}

/** How a note stood before it was made a question: kept on it, so made a note again it goes back there. */
export type QuestionWas = { status?: string; named?: number; title?: string | null; folder?: string | null; group?: string | null; order?: number | null }

export const questionWas = (raw: string | null | undefined): QuestionWas | null => {
  try {
    const was = raw ? JSON.parse(raw) as unknown : null
    return was && typeof was === 'object' ? was as QuestionWas : null
  } catch { return null }
}

/**
 * A note made a question: its kind changes and it is held in Questions ('asked'), out of the Inbox and Writing's tree,
 * as a note made a task leaves them. How it stood is kept on it. False when it is in the Bin or a question already.
 */
export function askIt(db: DatabaseSync, id: string, at: string): boolean {
  const note = db.prepare('select kind, status, named, title, folder_id as folder, group_id as "group", group_order as "order" from captures where id = ?').get(id) as
    { kind: string; status: string; named: number; title: string | null; folder: string | null; group: string | null; order: number | null } | undefined
  if (!note || note.status === 'discarded' || note.kind === 'question') return false
  const was: QuestionWas = { status: note.status, named: note.named, title: note.title, folder: note.folder, group: note.group, order: note.order }
  db.prepare("update captures set kind = 'question', kind_was = ?, question_was = ?, status = 'asked', folder_id = null, group_id = null, group_order = null, edited_at = ? where id = ?")
    .run(note.kind, JSON.stringify(was), at, id)
  return true
}

/**
 * A question made a note again (another kind picked, or its making undone): back where it stood before it was asked,
 * the Inbox or its place in Writing; one asked from nothing goes to Writing's top. `kind`: what it becomes, else the
 * kind it was. `name`: its name as it was too, for an undo. False when it is not a question.
 */
export function unaskIt(db: DatabaseSync, id: string, { kind, name = false }: { kind?: string; name?: boolean } = {}): boolean {
  const row = db.prepare("select status, kind_was, question_was from captures where id = ? and kind = 'question'").get(id) as { status: string; kind_was: string | null; question_was: string | null } | undefined
  if (!row) return false
  const was = questionWas(row.question_was)
  const back = was?.status === 'open' || was?.status === 'filed' ? was.status : 'filed'
  const inBin = row.status === 'discarded'
  // A folder or group gone since leaves it at Writing's top.
  const still = (group: string | null | undefined): string | null => (group && db.prepare('select 1 from note_groups where id = ?').get(group) ? group : null)
  const group = back === 'open' ? null : still(was?.group)
  const place = { folder: back === 'open' ? null : still(was?.folder), group, order: group ? was?.order ?? null : null }
  // In the Bin, the status it comes back to is what changes: a moved gem's marks stay in its record (before-bin.ts).
  const status = inBin ? "binned_was = case when json_valid(binned_was) and json_type(binned_was) = 'object' then json_set(binned_was, '$.status', ?1) else ?1 end" : 'status = ?1'
  db.prepare(`update captures set kind = ?2, kind_was = null, question_was = null, ${status}, folder_id = ?3, group_id = ?4, group_order = ?5 where id = ?6`)
    .run(back, kind ?? row.kind_was ?? 'note', place.folder, place.group, place.order, id)
  if (name && was) db.prepare('update captures set named = coalesce(?, named), title = coalesce(?, title) where id = ?').run(was.named ?? null, was.title ?? null, id)
  return true
}
