/**
 * A light subtask (item 286, what a step was), as SQL on a row of `tasks` read unaliased: under a task, or under a goal's
 * checkpoint (goal-plan.ts), with no day, priority, repeat, due-by date, plan or project of its own. It is listed only
 * under its task or checkpoint and counted nowhere as a task; given any of those it is a task like any other.
 */
export const LIGHT = `((tasks.step_of is not null or tasks.checkpoint_id is not null) and tasks.due_at is null and tasks.priority = 0 and tasks.recurrence is null
  and tasks.deadline_at is null and tasks.plan_for is null
  and (tasks.project_id is null or tasks.project_id is (select p.project_id from tasks p where p.id = tasks.step_of)))`
/** One of those under a goal's checkpoint, never under a task: no list of tasks holds it, only its goal's page. */
export const LONE_STEP = `(tasks.checkpoint_id is not null and tasks.step_of is null and ${LIGHT})`
