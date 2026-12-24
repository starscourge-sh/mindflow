import { ipcMain } from 'electron'
import { middle } from './book-cards'
import { database } from './captures'
import { ADDED_NOTE, sessionMs, sinceFresh } from './counts'
import { goalWork } from './goal-work'
import { dayKey, dayjs } from './dates'
import { OWN_NOTE } from './kept-things'

/**
 * Stats read from what the book really keeps, never guessed (the user, 19 Nov: "i dont want fake metrics"). Each
 * says what it reads, so its card can say what counts:
 * - tasks: a task's day (`due_at`), when it was done (`completed_at`), when it was made (`created_at`), how often its
 *   day was changed (`reschedules`, one each change) and how many days it was carried past its day (`rollovers`).
 * What each counts over is the last 30 days, or from “Start fresh…”, whichever is later (counts.ts): a calendar month is the
 * month's digest to tell.
 */
const lately = (): string => sinceFresh(database(), dayjs().subtract(30, 'day').toISOString())
/** The days from one moment to another, for each pair, the one in the middle. */
const wait = (pairs: [from: string, to: string][]): number | null => middle(pairs.map(([from, to]) => (Date.parse(to) - Date.parse(from)) / 86_400_000).filter((n) => n >= 0))

export function registerStatsMore(): void {
  const db = database()
  // The one-off tasks done: on their day or before it, or after; how long they waited from being made; the time they were
  // given beside the time they took; and the open ones moved most.
  ipcMain.handle('haligtree:stats:tasks', () => {
    const done = db.prepare(`select created_at as made, completed_at as at, due_at as due from tasks
      where status = 'done' and completed_at is not null and completed_at >= ? and recurrence is null`).all(lately()) as { made: string; at: string; due: string | null }[]
    const dated = done.filter((one) => one.due)
    const onTime = dated.filter((one) => dayKey(one.at) <= dayKey(one.due!)).length
    // Only tasks both given a time and worked on in a session: one with no session took no measured time, and summing its
    // estimate said "2 h 30 min took under a minute" (work list 303). A repeating task's length is for one time of it, its
    // sessions all of them: left out.
    const estimates = db.prepare(`select count(*) n, coalesce(sum(estimate), 0) given, coalesce(sum(spent), 0) took from (select t.estimate, (select sum(${sessionMs('s.')}) / 60000.0
        from sessions s where s.task_id = t.id and s.ended_at is not null and s.abandoned_at is null) spent
      from tasks t where t.estimate is not null and t.recurrence is null and t.status = 'done' and t.completed_at >= ?) where spent >= 1`).get(lately()) as { n: number; given: number; took: number }
    // Not one on hold, nor one in an archived project (“From before”): “Start fresh…” holds every open task of the old book there, its moves with it.
    const moved = db.prepare(`select id, title, reschedules, rollovers from tasks where status = 'open' and held_at is null
      and (project_id is null or project_id not in (select id from note_groups where list = 'projects' and archived_at is not null)) and (reschedules + rollovers) >= 2
      order by (reschedules + rollovers) desc, created_at limit 6`).all() as { id: string; title: string; reschedules: number; rollovers: number }[]
    return { done: done.length, dated: dated.length, onTime, late: dated.length - onTime, waitedDays: wait(done.map((one) => [one.made, one.at])), estimates, moved }
  })

  // The Inbox: what waits in it (open, not archived) and waited there a week ago; what left it in the last 30 days and since
  // Monday; and how long those had waited, from `captured_at` to `exited_at`, when each left it.
  ipcMain.handle('haligtree:stats:captures', () => {
    const waiting = (db.prepare("select count(*) n from captures where status = 'open' and archived_at is null").get() as { n: number }).n
    const weekAgo = dayjs().subtract(7, 'day').toISOString()
    const waited = (db.prepare("select count(*) n from captures where archived_at is null and captured_at < ? and (status = 'open' or exited_at >= ?)").get(weekAgo, weekAgo) as { n: number }).n
    const sorted = db.prepare("select captured_at as at, exited_at as out from captures where exited_at is not null and exited_at >= ? and status != 'open' and archived_at is null").all(lately()) as { at: string; out: string }[]
    const monday = dayjs().startOf('week').toISOString()
    return { waiting, weekAgo: waited, sorted: sorted.length, sortedWeek: sorted.filter((one) => one.out >= monday).length, waitedDays: wait(sorted.map((one) => [one.at, one.out])) }
  })

  // Writing: the notes started here and never changed again after their first day (`captured_at` and `edited_at` on one day,
  // or never edited), two weeks old or more. Never a passage or a quote (a line kept, not a page written), nor what an
  // import brought in: a whole vault's notes would all read as given up.
  ipcMain.handle('haligtree:stats:untouched', () => {
    const before = dayjs().subtract(14, 'day').toISOString()
    const pages = `from captures where status = 'filed' and ${OWN_NOTE} and ${ADDED_NOTE} and captured_at < ?`
    const never = "date(coalesce(edited_at, captured_at), 'localtime') = date(captured_at, 'localtime')"
    const { all, untouched } = db.prepare(`select count(*) as "all", coalesce(sum(${never}), 0) as untouched ${pages}`).get(before) as { all: number; untouched: number }
    // Only the ones named are read for their names.
    return { all, untouched, pages: db.prepare(`select id, label(title, body, named) as title, private from (select * ${pages} and ${never} order by captured_at desc limit 6)`).all(before) as { id: string; title: string; private: number }[] }
  })

  // Goals: each open goal's steps (its logs, and what the tasks and habits that are part of it came to, as its page lists
  // them) in each of the last four weeks, and its day.
  ipcMain.handle('haligtree:stats:goals', () => {
    const goals = db.prepare("select id, title, goal_at as day from nuggets where tier = 'goal' and closed_at is null and binned_at is null and archived_at is null order by goal_at is null, goal_at").all() as { id: string; title: string; day: string | null }[]
    const steps = db.prepare(`select * from (select created_at as at from glosses where item_id = ?1 union all select at from (${goalWork('?1')})) where at >= ?2`)
    const from = Date.now() - 28 * 86_400_000
    return goals.map((goal) => {
      const weeks = [0, 0, 0, 0]
      for (const one of steps.all(goal.id, new Date(from).toISOString()) as { at: string }[]) weeks[Math.min(3, Math.floor((Date.parse(one.at) - from) / (7 * 86_400_000)))] += 1
      return { ...goal, weeks }
    })
  })
}
