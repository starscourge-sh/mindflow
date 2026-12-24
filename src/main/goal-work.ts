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
  select 'done' as kind, t.id || ':done' as id, t.id as taskId, t.title as title, t.completed_at as at, null as body, null as ms
    from tasks t where t.goal_id = ${goal} and t.status = 'done' and t.completed_at is not null
  union all select 'done', t.id || ':' || d.done_at, t.id, t.title, d.done_at, null, null
    from tasks t join task_done d on d.task_id = t.id where t.goal_id = ${goal} and t.status != 'dropped' and not (t.status = 'done' and d.done_at is t.completed_at)
  union all select 'thought', g.id, t.id, t.title, g.created_at, g.body, null
    from tasks t join glosses g on g.item_id = t.id where t.goal_id = ${goal} and t.status != 'dropped'
  union all select 'session', s.id, t.id, t.title, s.ended_at, nullif(trim(coalesce(s.recap, '')), ''), ${sessionMs('s.')}
    from tasks t join sessions s on s.task_id = t.id where t.goal_id = ${goal} and t.status != 'dropped' and s.ended_at is not null and s.abandoned_at is null
  union all select 'session', s.id, w.id, w.title, s.ended_at, nullif(trim(coalesce(s.recap, '')), ''), ${sessionMs('s.')}
    from tasks t join tasks w on w.step_of = t.id join sessions s on s.task_id = w.id
    where t.goal_id = ${goal} and w.goal_id is null and t.status != 'dropped' and w.status != 'dropped' and s.ended_at is not null and s.abandoned_at is null
  union all select 'session', s.id, t.id, t.title, s.ended_at, nullif(trim(coalesce(s.recap, '')), ''), ${sessionMs('s.')}
    from tasks t join practices p on p.task_id = t.id join sessions s on s.practice_id = p.id where t.goal_id = ${goal} and t.status != 'dropped' and s.ended_at is not null and s.abandoned_at is null`
