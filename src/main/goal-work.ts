import type { DatabaseSync } from 'node:sqlite'

import { sessionMs } from './counts.ts'

/**
 * What a goal's steps came to, as SQL for the goal whose id is `goal`: every time a task that is part of it was done (each
 * tick of one that repeats, not only the last of one that ends), every thought in such a task's log, and every focus
 * session kept on one, on a subtask of it (24 Dec) or as its practice's minutes. Read from the tasks themselves, no
 * copies kept. The goal's page, the digest's goals and “last log” all read this one list: a habit kept every day for a
 * goal left nothing on it, since only a task closed for good was counted, and a practice's session names its practice,
 * not its task (22 Dec).
 */
export const goalWork = (goal: string): string => `
  select 'done' as kind, t.id || ':done' as id, t.id as taskId, t.title as title, t.completed_at as at, null as body, null as ms, t.completed_at as began
    from tasks t where t.goal_id = ${goal} and t.status = 'done' and t.completed_at is not null
  union all select 'done', t.id || ':' || d.done_at, t.id, t.title, d.done_at, null, null, d.done_at
    from tasks t join task_done d on d.task_id = t.id where t.goal_id = ${goal} and t.status != 'dropped' and not (t.status = 'done' and d.done_at is t.completed_at)
  union all select 'thought', g.id, t.id, t.title, g.created_at, g.body, null, g.created_at
    from tasks t join glosses g on g.item_id = t.id where t.goal_id = ${goal} and t.status != 'dropped'
  union all select 'session', s.id, t.id, t.title, s.ended_at, nullif(trim(coalesce(s.recap, '')), ''), ${sessionMs('s.')}, s.started_at
    from tasks t join sessions s on s.task_id = t.id where t.goal_id = ${goal} and t.status != 'dropped' and s.ended_at is not null and s.abandoned_at is null
  union all select 'session', s.id, w.id, w.title, s.ended_at, nullif(trim(coalesce(s.recap, '')), ''), ${sessionMs('s.')}, s.started_at
    from tasks t join tasks w on w.step_of = t.id join sessions s on s.task_id = w.id
    where t.goal_id = ${goal} and w.goal_id is null and t.status != 'dropped' and w.status != 'dropped' and s.ended_at is not null and s.abandoned_at is null
  union all select 'session', s.id, t.id, t.title, s.ended_at, nullif(trim(coalesce(s.recap, '')), ''), ${sessionMs('s.')}, s.started_at
    from tasks t join practices p on p.task_id = t.id join sessions s on s.practice_id = p.id where t.goal_id = ${goal} and t.status != 'dropped' and s.ended_at is not null and s.abandoned_at is null`

/**
 * When a goal was last worked on, as SQL for the goal whose id is `id`: its own newest log, or the newest thing done on a
 * task that is a step toward it (made a step, a thought in its log, a focus session ended on it, ticked done). Its
 * tasks' updates are its logs (the owner, 6 Dec), so a goal worked on only through its tasks is never called untouched.
 */
export const goalTouched = (id: string): string => `nullif(max(
    coalesce((select max(created_at) from glosses where item_id = ${id}), ''),
    coalesce((select max(coalesce(goal_linked_at, created_at)) from tasks where goal_id = ${id} and status != 'dropped'), ''),
    coalesce((select max(at) from (${goalWork(id)})), '')), '')`

/** A goal in a span, with what it got there: `done`, `added`, `sessions`, `ms` and `logs`. `touched`: when it was last worked on at all. */
export type GoalInSpan = { id: string; title: string; private: number; goalAt: string | null; createdAt: string; closedHow: string | null; closedAt: string | null; done: number; added: number; steps: number; sessions: number; ms: number; logs: number; touched: string | null }
/**
 * Each goal under way in a span, with what it got in it, its own logs and its steps' work alike, and when it was last
 * touched at all. Under way: not settled, or reached within the span. A session is counted by when it began (`began`), as
 * every total of focus is (counts.ts), so what the goals got is never more than there was: one over midnight on a
 * month's last day was in both months' goals.
 */
export const goalsInSpan = (db: DatabaseSync, from: string, to: string): GoalInSpan[] => db.prepare(`select n.id, n.title, n.private, n.goal_at as goalAt, n.created_at as createdAt, n.closed_how as closedHow, n.closed_at as closedAt,
      (select count(*) from (${goalWork('n.id')}) where kind = 'done' and at between ?1 and ?2) as done,
      (select count(*) from tasks t where t.goal_id = n.id and t.status != 'dropped' and coalesce(t.goal_linked_at, t.created_at) between ?1 and ?2) as added,
      (select count(*) from tasks t where t.goal_id = n.id and t.status != 'dropped') as steps,
      (select count(*) from (${goalWork('n.id')}) where kind = 'session' and began between ?1 and ?2) as sessions,
      (select coalesce(sum(ms), 0) from (${goalWork('n.id')}) where kind = 'session' and began between ?1 and ?2) as ms,
      (select count(*) from glosses g where g.item_id = n.id and g.created_at between ?1 and ?2)
        + (select count(*) from (${goalWork('n.id')}) where kind = 'thought' and at between ?1 and ?2) as logs,
      ${goalTouched('n.id')} as touched
    from nuggets n where n.tier = 'goal' and n.archived_at is null and n.created_at <= ?2
      and (n.closed_at is null or (n.closed_how = 'made it' and n.closed_at between ?1 and ?2))
    order by n.goal_at is null, n.goal_at, n.created_at`).all(from, to) as GoalInSpan[]
