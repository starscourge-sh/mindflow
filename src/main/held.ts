import type { DatabaseSync } from 'node:sqlite'

import { LIGHT } from './light-subtask.ts'

/** The archived projects. */
export const ARCHIVED = "select id from note_groups where list = 'projects' and archived_at is not null"

/**
 * An archived project's open tasks go out of sight with it, on hold from the moment it was archived. Left as they were,
 * only Tasks hid them: they still rang, counted on the Dock and stood on the Calendar and Home (22 Dec).
 */
export const holdArchived = (db: DatabaseSync): void =>
  void db.prepare(`update tasks set held_at = (select archived_at from note_groups g where g.id = tasks.project_id)
    where status = 'open' and held_at is null and not ${LIGHT} and project_id in (${ARCHIVED})`).run()

/** The project brought back, archived since `at`: the tasks that went on hold with it are off it; one already in Maybe stays there. */
export const freeWith = (db: DatabaseSync, project: string, at: string): void =>
  void db.prepare('update tasks set held_at = null where project_id = ? and held_at = ?').run(project, at)

/**
 * Run each time the task list is read, for `today` ("2026-10-17", the local
 * day; given in, so a test can say which day it is):
 * - each day an open one-off task is left undone past its day is one carry
 *   over, counted once a day (a task that runs over days, past its last day);
 * - a task held by a fresh start comes back by itself once a day after the
 *   fresh start comes that it is for, or must be ready by. Late ones stay
 *   held until opened. One in an archived project stays put away with it: after
 *   Start fresh the old book's tasks came back on their days, each with its
 *   reminder, in projects nobody could see (22 Dec).
 */
export function rollOver(db: DatabaseSync, today: string): void {
  db.prepare(`update tasks set rollovers = rollovers + 1, rolled_on = ?1 where status = 'open' and recurrence is null and held_at is null
      and due_at is not null and date(due_at, 'localtime') < ?1 and coalesce(span_end, '') < ?1 and coalesce(rolled_on, '') < ?1`).run(today)
  db.prepare(`update tasks set held_at = null where held_at is not null and coalesce(project_id, '') not in (${ARCHIVED}) and (
      (due_at is not null and date(due_at, 'localtime') <= ?1 and date(due_at, 'localtime') > date(held_at, 'localtime'))
      or (deadline_at is not null and date(deadline_at, 'localtime', '-' || coalesce(get_ready, 0) || ' days') <= ?1
        and date(deadline_at, 'localtime', '-' || coalesce(get_ready, 0) || ' days') > date(held_at, 'localtime')))`).run(today)
}
