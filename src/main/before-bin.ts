import type { DatabaseSync } from 'node:sqlite'

/**
 * How a thing stood before the Bin: one record for every kind that the Bin changes more of than "in the Bin or not",
 * kept on the thing's own row (`binned_was`) as it goes in. Every way back (a notice's Undo, ⌘Z, the Bin's “Restore”,
 * a closed window's “Bring it back”) puts it back from that record and nothing else, so all of them agree.
 *
 *   capture  its place: open, filed, resolved (a gem, a question and a passage are notes, so these too)
 *   task     ticked or not, and when it was ticked (a done task comes back done, among that day's done lines)
 *   item     a goal, a card or a deck: pinned, and archived (the Bin archives it while it is there)
 *
 * Events, calendars, practices and files are in the Bin by their `binned_at` alone, with nothing else changed, so
 * they keep no record (events.ts, practices.ts, media.ts).
 *
 * A thing put in the Bin twice keeps its first record: the second would note how it stands in the Bin.
 */
export type Binnable = 'capture' | 'task' | 'item'

/** Notes how `id` stands now, just before it goes into the Bin (a capture, a task); an item is noted and put in at once (`itemIntoBin`). */
export function noteBeforeBin(db: DatabaseSync, kind: 'capture' | 'task', id: string): void {
  if (kind === 'capture') db.prepare("update captures set binned_was = status where id = ? and status != 'discarded'").run(id)
  else db.prepare("update tasks set binned_was = json_object('status', status, 'completed_at', completed_at) where id = ? and status != 'dropped'").run(id)
}

/** A goal, card or deck into the Bin: noted, archived while there, its pin taken off. How many rows changed. */
export function itemIntoBin(db: DatabaseSync, id: string, at = new Date().toISOString()): number {
  return Number(db.prepare(`update nuggets set
      binned_was = case when binned_at is null then json_object('pinned_at', pinned_at, 'archived_at', archived_at) else binned_was end,
      binned_at = ?, archived_at = coalesce(archived_at, ?), pinned_at = null
    where id = ?`).run(at, at, id).changes)
}

/**
 * Out of the Bin, as it stood when it went in, and the record forgotten. A subtask goes back under its task, which it
 * kept while binned; its task deleted for good meanwhile, it stands as a task of its own. True when it was in the Bin.
 */
export function putBackFromBin(db: DatabaseSync, kind: Binnable, id: string): boolean {
  if (kind === 'capture')
    return Number(db.prepare("update captures set status = coalesce(binned_was, 'open'), binned_was = null where id = ? and status = 'discarded'").run(id).changes) > 0
  if (kind === 'task') {
    freeOrphan(db, id)
    return Number(db.prepare(`update tasks set status = coalesce(json_extract(binned_was, '$.status'), 'open'), completed_at = json_extract(binned_was, '$.completed_at'), binned_was = null
      where id = ? and status = 'dropped'`).run(id).changes) > 0
  }
  return Number(db.prepare(`update nuggets set binned_at = null, archived_at = json_extract(binned_was, '$.archived_at'),
      pinned_at = coalesce(pinned_at, json_extract(binned_was, '$.pinned_at')), binned_was = null
    where id = ? and binned_at is not null`).run(id).changes) > 0
}

/** A subtask in the Bin whose task was deleted for good meanwhile: it comes out as a task of its own. */
export function freeOrphan(db: DatabaseSync, id: string): void {
  db.prepare("update tasks set step_of = null where id = ? and status = 'dropped' and step_of is not null and not exists (select 1 from tasks p where p.id = tasks.step_of)").run(id)
}

/** Taken out of the Bin by a status set outright (a task reopened by hand, a capture's Undo of the old shape): its record goes, never to be put back over a later state. */
export function forgetBeforeBin(db: DatabaseSync, kind: 'capture' | 'task', id: string): void {
  db.prepare(`update ${kind === 'capture' ? 'captures' : 'tasks'} set binned_was = null where id = ?`).run(id)
}

/**
 * A note deleted for good (the Bin emptied, Start fresh's highlight passages): with it go its mark (its own row), the
 * cards made of it (`nuggets` of the tier 'card' whose `capture_id` is the note), its clues and task links, and a PDF
 * highlight it was kept from stops pointing at it, so the highlight reads as a plain highlight again. A passage kept
 * from it stays: it reads "from <its name> (in the Bin)" while the note is there, and keeps its words after.
 */
export function deleteNoteForGood(db: DatabaseSync, id: string): void {
  for (const card of db.prepare("select id from nuggets where capture_id = ? and tier = 'card'").all(id) as { id: string }[]) {
    db.prepare('delete from glosses where item_id = ?').run(card.id)
    db.prepare('delete from nuggets where id = ?').run(card.id)
  }
  db.prepare('delete from glosses where item_id = ?').run(id)
  db.prepare('delete from task_links where item_id = ?').run(id)
  try {
    db.prepare('update pdf_highlights set gem_id = null where gem_id = ?').run(id)
  } catch {
    // A book from before highlights has no table of them.
  }
  db.prepare('delete from captures where id = ?').run(id)
}
