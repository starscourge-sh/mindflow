import type { DatabaseSync } from 'node:sqlite'

/**
 * A task's status set outright (its circle pressed again, a card carried out of “Done”, an Undo), with what was counted
 * for it kept true: Stats, a digest and a day's page count its ticks (`task_done`), so a task opened again takes back
 * the tick it was done by, whichever window opened it, and one put back as it was done gets it back. A task ticked by
 * mistake on Home and opened again there still counted as finished in Stats and the week's digest (the owner, 22 Dec).
 *
 * `completedAt` is given only by an Undo, putting back when it was ticked. A task made already ticked (a pasted list's
 * done lines) gives none and is no tick of today's (`gotDone`, lib/tasks.ts).
 */
export function setStatus(db: DatabaseSync, id: string, status: string, completedAt?: string | null): void {
  const was = db.prepare('select status, completed_at as at from tasks where id = ?').get(id) as { status: string; at: string | null } | undefined
  if (!was) return
  if (was.status === 'done' && status === 'open') db.prepare('delete from task_done where task_id = ? and done_at = ?').run(id, was.at)
  if (was.status !== 'done' && status === 'done' && completedAt)
    db.prepare('insert into task_done (task_id, done_at) select ?1, ?2 where not exists (select 1 from task_done where task_id = ?1 and done_at = ?2)').run(id, completedAt)
  db.prepare('update tasks set status = ?, completed_at = ? where id = ?').run(status, status === 'done' ? (completedAt ?? new Date().toISOString()) : null, id)
}
