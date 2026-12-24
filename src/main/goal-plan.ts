import type { DatabaseSync } from 'node:sqlite'
import { randomUUID } from 'node:crypto'
import { noteBeforeBin } from './before-bin.ts'
import { sessionMs } from './counts.ts'
import { dayKey, noon } from './dates.ts'
import { firstPicture } from './first-pictures.ts'
import { mondayOf, nextSession, placed, plusDays, ruleOn, type Checkpoint, type Did, type GoalLog, type GoalPlan, type Practice, type Rule } from './plan-days.ts'
import { ruleDays } from './practice-rules.ts'
import { daysRule } from './properties.ts'

/**
 * A goal's plan, kept in the book: its checkpoints (a table of their own), the steps under them (tasks, `checkpoint_id`)
 * and its practices (repeating tasks with “Practise it” on). “The goal says why, the practice says when, the task says
 * what”, so nothing here is kept twice: a step ticked in Today is ticked under its checkpoint, a practice moved here has
 * moved in Tasks and on the Calendar. What the days come to is plan-days.ts. No Electron, so node's test runner reads it
 * as it is (test/goal-plan.test.ts).
 */
export function goalPlanTables(db: DatabaseSync): void {
  const column = (table: string, name: string, type: string): void => {
    if (!db.prepare('select 1 from pragma_table_info(?) where name = ?').get(table, name)) db.exec(`alter table ${table} add column ${name} ${type}`)
  }
  db.exec(`create table if not exists checkpoints (
    id text primary key, goal_id text not null, name text not null, day text, reached_at text, place real not null default 0, created_at text not null
  ); create index if not exists checkpoints_by_goal on checkpoints(goal_id)`)
  // The checkpoint a step is under, the practice it is done in ('' for none on purpose), and its own order there.
  column('tasks', 'checkpoint_id', 'text')
  column('tasks', 'step_in', 'text')
  column('tasks', 'step_place', 'real')
  // Its icon (a line icon's name, an emoji or a picture's address), what will be true on the day, and why it was given up.
  column('nuggets', 'goal_icon', 'text')
  column('nuggets', 'goal_done', 'text')
  column('nuggets', 'closed_why', 'text')
  // The checkpoint or step a log is about.
  column('glosses', 'about', 'text')
  // Marked days tied to a goal are its checkpoints now, each moved once: it leaves the one table as it enters the other.
  if (db.prepare("select 1 from sqlite_master where type = 'table' and name = 'milestones'").get()) {
    for (const one of db.prepare("select id, day, title, substr(note, 6) as goal, created_at as at from milestones where note like 'goal:%' order by day, created_at").all() as { id: string; day: string; title: string; goal: string; at: string }[]) {
      const last = (db.prepare('select max(place) as n from checkpoints where goal_id = ?').get(one.goal) as { n: number | null }).n ?? 0
      db.prepare('insert or ignore into checkpoints (id, goal_id, name, day, place, created_at) values (?, ?, ?, ?, ?, ?)').run(one.id, one.goal, one.title, one.day, last + 1, one.at)
      db.prepare('delete from milestones where id = ?').run(one.id)
    }
  }
}

/** The practices' own columns, made with their table (practices.ts). */
export function planPracticeColumns(db: DatabaseSync): void {
  for (const [name, type] of [['odd', 'text'], ['was', 'text'], ['goes', 'integer not null default 0'], ['stopped_on', 'text']])
    if (!db.prepare("select 1 from pragma_table_info('practices') where name = ?").get(name)) db.exec(`alter table practices add column ${name} ${type}`)
}

/**
 * A practice whose goal is over, on ice or in the Bin, as SQL on a row of `tasks` read unaliased: it is not asked for, so no list of
 * what there is to do holds it, unless it is kept going after its goal. Taken back, its days go on from that day (`wake`).
 */
export const RESTING = `(tasks.goal_id is not null and tasks.recurrence is not null and tasks.status = 'open'
  and exists (select 1 from nuggets g where g.id = tasks.goal_id and coalesce(g.closed_at, g.binned_at, g.archived_at) is not null)
  and exists (select 1 from practices p where p.task_id = tasks.id and p.off = 0 and p.goes = 0 and p.binned_at is null))`

const now = (): string => new Date().toISOString()
const parsed = <T>(json: string | null | undefined, none: T): T => {
  try {
    return json ? (JSON.parse(json) as T) : none
  } catch {
    return none
  }
}

type Task = {
  id: string; goal: string; title: string; status: string; private: number; due: string | null; by: string | null; allDay: number; rule: string | null; ends: string | null; completed: string | null; held: string | null
  made: string; linked: string | null; checkpoint: string | null; stepIn: string | null
  practice: string | null; min: number | null; odd: string | null; was: string | null; goes: number | null; stopped: string | null; begun: string | null
}
const TASKS = `select t.id, t.goal_id as goal, t.title, t.status, t.private, t.due_at as due, t.deadline_at as by, t.all_day as allDay, t.recurrence as rule, t.repeat_until as ends, t.completed_at as completed, t.held_at as held,
    t.created_at as made, t.goal_linked_at as linked, t.checkpoint_id as checkpoint, t.step_in as stepIn,
    p.id as practice, p.target_min as min, p.odd, p.was, p.goes, p.stopped_on as stopped, p.created_at as begun
  from tasks t left join practices p on p.rowid = (select min(q.rowid) from practices q where q.task_id = t.id and q.off = 0 and q.binned_at is null)
  where t.goal_id is not null and (t.status != 'dropped' or p.stopped_on is not null)`
const ORDER = ' order by coalesce(t.step_place, 1e12), t.due_at is null, t.due_at, t.created_at'

const timeOf = (due: string | null): string => {
  const at = new Date(due ?? '')
  return Number.isNaN(at.getTime()) ? '' : `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`
}
const dayOr = (at: string | null): string | null => at && dayKey(at)
/** A repeating task with “Practise it” on, as the goal's plan reads it. */
const practiceOf = (one: Task): Practice => {
  const over = one.status === 'dropped' ? 'stopped' : one.status === 'done' ? 'finished' : one.held ? 'maybe' : null
  const last = over === 'stopped' ? one.stopped! : over === 'finished' ? dayKey(one.completed ?? one.made) : over === 'maybe' ? dayKey(one.held!) : one.ends && dayKey(one.ends)
  return {
    id: one.id, practice: one.practice!, name: one.title, days: ruleDays(one.rule, one.due ? new Date(one.due) : null), min: one.min ?? 30,
    at: one.allDay || !one.due ? null : timeOf(one.due), odd: parsed<Record<string, Rule>>(one.odd, {}), was: parsed<Practice['was']>(one.was, []), goes: !!one.goes,
    // An old practice made part of a goal is the goal's from that day: the days before were not missed for it.
    since: [dayKey(one.begun ?? one.made), dayKey(one.linked ?? one.made)].sort()[1], until: last, over
  }
}

type LogRow = { id: string; at: string; words: string; doc: string | null }
const LOG = 'id, created_at as at, body as words, doc'
const logOf = ({ id, at, words, doc }: LogRow): GoalLog => ({ id, at, words, picture: (doc && firstPicture(doc)) || null })
/** Every goal's plan, by its id: one read, for the list and for each of the pages over the days. */
export function plansOf(db: DatabaseSync, goal?: string): Record<string, GoalPlan> {
  const out: Record<string, GoalPlan> = {}
  const of = (id: string): GoalPlan => (out[id] ??= { checkpoints: [], steps: [], practices: [] })
  const points = db.prepare(`select id, goal_id as goal, name, day, reached_at as reached from checkpoints ${goal ? 'where goal_id = ?' : ''} order by place, created_at`)
  const said = new Map((db.prepare(`select about, ${LOG}, max(created_at) from glosses where about is not null${goal ? ' and item_id = ?' : ''} group by about`).all(...(goal ? [goal] : [])) as (LogRow & { about: string })[]).map((one) => [one.about, logOf(one)]))
  const known = new Set<string>()
  for (const { goal: mine, reached, ...one } of (goal ? points.all(goal) : points.all()) as unknown as (Checkpoint & { goal: string })[]) {
    known.add(one.id)
    of(mine).checkpoints.push({ ...one, reached: reached && dayKey(reached), ...(said.has(one.id) ? { log: said.get(one.id) } : {}) })
  }
  const tasks = db.prepare(`${TASKS}${goal ? ' and t.goal_id = ?' : ''}${ORDER}`)
  for (const one of (goal ? tasks.all(goal) : tasks.all()) as Task[]) {
    if (one.practice && one.rule) of(one.goal).practices.push(practiceOf(one))
    else if (one.status !== 'dropped') of(one.goal).steps.push({
      id: one.id, checkpoint: one.checkpoint && known.has(one.checkpoint) ? one.checkpoint : null, title: one.title, private: !!one.private, day: dayOr(one.due ?? one.by),
      done: one.status === 'done' ? dayKey(one.completed ?? one.made) : null, session: one.stepIn, repeats: !!one.rule
    })
  }
  for (const one of db.prepare(`select item_id as goal, ${LOG}, max(created_at) from glosses where item_id ${goal ? '= ?' : "in (select id from nuggets where tier = 'goal')"} group by item_id`).all(...(goal ? [goal] : [])) as (LogRow & { goal: string })[]) of(one.goal).last = logOf(one)
  return out
}

/** What was done of every goal's practices from a day to a day: ticked, and what its timer counted, on whichever it ran. */
export function didsOf(db: DatabaseSync, from: string, to: string): Did[] {
  const [a, z] = [noon(from).startOf('day').toISOString(), noon(to).endOf('day').toISOString()]
  const out = new Map<string, Did>()
  const put = (id: string, at: string): Did => {
    const day = dayKey(at)
    const key = `${id}/${day}`
    if (!out.has(key)) out.set(key, { id, day, ticked: false, min: 0 })
    return out.get(key)!
  }
  for (const one of db.prepare(`select d.task_id as id, d.done_at as at from task_done d join tasks t on t.id = d.task_id
      where t.goal_id is not null and t.recurrence is not null and d.done_at between ? and ?`).all(a, z) as { id: string; at: string }[]) put(one.id, one.at).ticked = true
  const ran = `s.ended_at is not null and s.abandoned_at is null and t.goal_id is not null and t.recurrence is not null and s.started_at between ?1 and ?2`
  for (const one of db.prepare(`select t.id, s.started_at as at, ${sessionMs('s.')} as ms from tasks t join sessions s on s.task_id = t.id where ${ran}
      union all select t.id, s.started_at, ${sessionMs('s.')} from tasks t join practices p on p.task_id = t.id join sessions s on s.practice_id = p.id where ${ran}`).all(a, z) as { id: string; at: string; ms: number }[]) put(one.id, one.at).min += one.ms / 60_000
  return [...out.values()].map((one) => ({ ...one, min: Math.round(one.min) }))
}

/* --- Undo: what a change to a plan was before it, row by row, only the words and days it changed. ------------------- */

type Row = Record<string, string | number | null>
/** `cols` null: the row was not there. `whole`: it was, and is gone. Else what these columns held. */
export type Was = { table: string; key: string | number; cols: Row | null; whole?: boolean }[]
const UNDER = 'select id from tasks where goal_id = ?1'
const MINE: [table: string, key: string, where: string][] = [
  ['nuggets', 'id', 'id = ?1'],
  ['checkpoints', 'id', 'goal_id = ?1'],
  ['tasks', 'id', `goal_id = ?1 or step_of in (${UNDER})`],
  ['practices', 'id', `task_id in (${UNDER})`],
  ['task_done', 'rowid', `task_id in (${UNDER} union all select id from tasks where step_of in (${UNDER}))`]
]
const rowsOf = (db: DatabaseSync, goal: string): Map<string, { table: string; key: string | number; row: Row }> =>
  new Map(MINE.flatMap(([table, key, where]) => (db.prepare(`select ${key === 'rowid' ? 'rowid as _key, ' : `${key} as _key, `}* from ${table} where ${where}`).all(goal) as Row[])
    .map(({ _key, ...row }) => [`${table} ${_key}`, { table, key: _key as string | number, row }] as const)))
/** Runs a change to a goal's plan, and gives back what it made and what it all was before. */
export function noted<T>(db: DatabaseSync, goal: string, run: () => T): { made: T; was: Was } {
  const before = rowsOf(db, goal)
  const made = run()
  const after = rowsOf(db, goal)
  const was: Was = []
  for (const [at, { table, key, row }] of after) {
    const old = before.get(at)?.row
    if (!old) was.push({ table, key, cols: null })
    else {
      const cols = Object.fromEntries(Object.keys(row).filter((name) => old[name] !== row[name]).map((name) => [name, old[name]]))
      if (Object.keys(cols).length) was.push({ table, key, cols })
    }
  }
  for (const [at, { table, key, row }] of before) if (!after.has(at)) was.push({ table, key, cols: row, whole: true })
  return { made, was }
}
export function putBack(db: DatabaseSync, was: Was): void {
  for (const { table, key, cols, whole } of was) {
    const [, id] = MINE.find((one) => one[0] === table) ?? []
    if (!id) continue
    const names = Object.keys(cols ?? {}).filter((name) => /^\w+$/.test(name))
    if (!cols) {
      if (table === 'tasks') db.prepare('delete from task_done where task_id = ?').run(key)
      db.prepare(`delete from ${table} where ${id} = ?`).run(key)
    } else if (whole) db.prepare(`insert or replace into ${table} (${names.join(', ')}) values (${names.map(() => '?').join(', ')})`).run(...names.map((name) => cols[name]))
    else db.prepare(`update ${table} set ${names.map((name) => `${name} = ?`).join(', ')} where ${id} = ?`).run(...names.map((name) => cols[name]), key)
  }
}

/* --- What can be done to a plan. ------------------------------------------------------------------------------------ */

const isDay = (day: unknown): day is string => typeof day === 'string' && /^\d{4}-\d\d-\d\d$/.test(day)
const words = (text: unknown, most = 300): string => String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, most)
const taskAt = (db: DatabaseSync, id: string): Task | undefined => db.prepare(`${TASKS} and t.id = ?`).get(id) as Task | undefined
const practiceAt = (db: DatabaseSync, id: string): Practice | undefined => {
  const one = taskAt(db, id)
  return one?.practice && one.rule ? practiceOf(one) : undefined
}
const doneOn = (db: DatabaseSync, id: string, day: string): boolean =>
  !!db.prepare('select 1 from task_done where task_id = ? and done_at between ? and ?').get(id, noon(day).startOf('day').toISOString(), noon(day).endOf('day').toISOString())

/** A practice's task put on its next day from today (from tomorrow when it is done today), at its own time. */
export function toNextSession(db: DatabaseSync, id: string): void {
  const mine = practiceAt(db, id)
  const goal = mine && (db.prepare('select n.goal_from as "from" from tasks t join nuggets n on n.id = t.goal_id where t.id = ?').get(id) as { from: string | null } | undefined)
  if (!mine) return
  const today = dayKey()
  const first = [doneOn(db, id, today) ? plusDays(today, 1) : today, goal?.from ?? ''].sort()[1]
  const day = nextSession(mine, first)
  if (!day) return
  const [hour, minute] = (mine.at ?? '09:00').split(':').map(Number)
  db.prepare('update tasks set due_at = ?, notified_at = null where id = ?').run(noon(day).hour(hour).minute(minute).startOf('minute').toISOString(), id)
}
/**
 * The next day a practice ticked today is for, where a week of its own says otherwise than its usual days: null when no
 * coming week is different, and the task's own repeat says it.
 */
export function sessionAfter(db: DatabaseSync, id: string, day: string): string | null {
  const mine = practiceAt(db, id)
  return mine && Object.keys(mine.odd).some((week) => week >= mondayOf(day)) ? nextSession(mine, plusDays(day, 1)) : null
}
/**
 * Kept as its days or minutes change, wherever that is done (here, its task's repeat, “Practise it”): the rule of the days
 * gone by, so a week is never judged by one made after it. Called before the change; what it gives back, after.
 */
export function ruleKept(db: DatabaseSync, id: string): () => void {
  const before = practiceAt(db, id)
  return () => {
    const after = before && practiceAt(db, id)
    const yesterday = plusDays(dayKey(), -1)
    if (!after || before.since > yesterday || (after.min === before.min && after.days.join() === before.days.join())) return
    if (before.was.some((one) => one.to === yesterday)) return
    db.prepare('update practices set was = ? where id = ?').run(JSON.stringify([...before.was, { to: yesterday, days: before.days, min: before.min }]), before.practice)
  }
}
/** A goal taken off ice or opened again: its practices ask from today, never for the days it rested. */
export function wake(db: DatabaseSync, goal: string): void {
  for (const one of plansOf(db, goal)[goal]?.practices ?? []) if (!one.over) toNextSession(db, one.id)
}
/** Its checkpoints still ahead moved out by days, as its own day is when it comes off ice. */
export function pushCheckpoints(db: DatabaseSync, goal: string, days: number): void {
  if (days) for (const one of plansOf(db, goal)[goal]?.checkpoints ?? []) if (one.day && !one.reached) db.prepare('update checkpoints set day = ? where id = ?').run(plusDays(one.day, days), one.id)
}

export type Tools = {
  /** A task from its words (haligtree.ts putTask): its id. */
  add: (text: string, plain: { from: number; to: number }[]) => string
  /** A task ticked, as its circle does. */
  finish: (id: string) => unknown
}
type Patch = { name?: string; days?: number[]; min?: number; at?: string | null; goes?: boolean }
const sortedDays = (days: unknown): number[] => (Array.isArray(days) ? [...new Set(days.map(Number).filter((day) => Number.isInteger(day) && day >= 0 && day <= 6))].sort() : [])
const minutes = (min: unknown): number => Math.min(600, Math.max(5, Math.round(Number(min) || 30)))

/** Each thing the pages can do to a goal's plan, by name. Run through `noted`, so each has its Undo. */
export const planActs = (db: DatabaseSync, tools: Tools) => {
  const order = (table: 'checkpoints' | 'tasks', ids: string[]): void => ids.forEach((id, n) => void db.prepare(`update ${table} set ${table === 'tasks' ? 'step_place' : 'place'} = ? where id = ?`).run(n + 1, id))
  const own = (goal: string, id: string): void => {
    const { hidden } = db.prepare('select private as hidden from nuggets where id = ?').get(goal) as { hidden: number | null }
    const last = (db.prepare('select max(step_place) as n from tasks where goal_id = ?').get(goal) as { n: number | null }).n ?? 0
    db.prepare('update tasks set goal_id = ?, goal_linked_at = ?, step_place = ?, private = max(private, ?) where id = ?').run(goal, now(), last + 1, hidden ?? 0, id)
  }
  const bin = (id: string): void => {
    noteBeforeBin(db, 'task', id)
    db.prepare("update tasks set status = 'dropped' where id = ?").run(id)
  }
  const place = (goal: string, id: string): void => {
    const points = plansOf(db, goal)[goal]?.checkpoints ?? []
    const one = points.find((point) => point.id === id)
    if (one) order('checkpoints', placed(points, one))
  }
  const acts = {
    addCheckpoint: (goal: string, name: string, day: string | null): string => {
      const id = randomUUID()
      const last = (db.prepare('select max(place) as n from checkpoints where goal_id = ?').get(goal) as { n: number | null }).n ?? 0
      db.prepare('insert into checkpoints (id, goal_id, name, day, place, created_at) values (?, ?, ?, ?, ?, ?)').run(id, goal, words(name) || 'Untitled', isDay(day) ? day : null, last + 1, now())
      if (isDay(day)) place(goal, id)
      return id
    },
    nameCheckpoint: (_goal: string, id: string, name: string): void => void db.prepare('update checkpoints set name = ? where id = ?').run(words(name) || 'Untitled', id),
    /** Its day given, moved or taken off. Moved, it stands where that day belongs; without one it stays where it is. */
    dayCheckpoint: (goal: string, id: string, day: string | null): void => {
      db.prepare('update checkpoints set day = ? where id = ?').run(isDay(day) ? day : null, id)
      if (isDay(day)) place(goal, id)
    },
    reach: (_goal: string, id: string, on: boolean): void => void db.prepare('update checkpoints set reached_at = ? where id = ?').run(on ? now() : null, id),
    /** Its own order, each with the day it takes there. */
    orderCheckpoints: (_goal: string, points: { id: string; day: string | null }[]): void => {
      order('checkpoints', points.map((one) => one.id))
      for (const one of points) db.prepare('update checkpoints set day = ? where id = ?').run(isDay(one.day) ? one.day : null, one.id)
    },
    /** Taken off: its open steps go to the Bin, one ticked stays the goal's own finished task. */
    dropCheckpoint: (_goal: string, id: string): void => {
      for (const one of db.prepare("select id from tasks where checkpoint_id = ? and status = 'open'").all(id) as { id: string }[]) bin(one.id)
      db.prepare('delete from checkpoints where id = ?').run(id)
    },
    /** A step under a checkpoint, or a task of the goal's own. */
    addStep: (goal: string, checkpoint: string | null, text: string, plain: { from: number; to: number }[] = []): string => {
      const id = tools.add(String(text ?? ''), plain)
      own(goal, id)
      if (checkpoint) db.prepare('update tasks set checkpoint_id = ? where id = ?').run(checkpoint, id)
      return id
    },
    orderSteps: (_goal: string, ids: string[]): void => order('tasks', ids),
    /** When a step is done: on a day (a task in Today then), in a practice, or neither: a plain tick. */
    whenStep: (_goal: string, id: string, to: { day?: string; session?: string }): void => {
      const one = taskAt(db, id)
      if (!one) return
      const [hour, minute] = (one.due && !one.allDay ? timeOf(one.due) : '09:00').split(':').map(Number)
      if (isDay(to.day)) db.prepare('update tasks set due_at = ?, all_day = ?, step_in = null, notified_at = null where id = ?').run(noon(to.day).hour(hour).minute(minute).startOf('minute').toISOString(), one.due ? one.allDay : 1, id)
      else db.prepare('update tasks set due_at = null, deadline_at = null, all_day = 0, span_end = null, step_in = ?, notified_at = null where id = ?').run(to.session ?? '', id)
    },
    addPractice: (goal: string, one: { name: string; days: number[]; min: number; at: string | null }): string => {
      const id = randomUUID()
      const at = /^\d\d:\d\d$/.test(one.at ?? '') ? one.at! : null
      const [hour, minute] = (at ?? '09:00').split(':').map(Number)
      db.prepare(`insert into tasks (id, number, title, status, due_at, all_day, recurrence, created_at) values (?, (select coalesce(max(number), 0) + 1 from tasks), ?, 'open', ?, ?, ?, ?)`)
        .run(id, words(one.name) || 'Untitled', noon(dayKey()).hour(hour).minute(minute).startOf('minute').toISOString(), at ? 0 : 1, daysRule(sortedDays(one.days)), now())
      db.prepare('insert into practices (id, name, created_at, task_id, target_min) values (?, ?, ?, ?, ?)').run(randomUUID(), words(one.name, 120) || 'Untitled', now(), id, minutes(one.min))
      own(goal, id)
      toNextSession(db, id)
      return id
    },
    /** A practice changed for good, or in one week alone (`week`, its Monday), which then asks for its own days and minutes. */
    setPractice: (_goal: string, id: string, patch: Patch, week?: string | null): void => {
      const one = practiceAt(db, id)
      if (!one) return
      if (week) {
        const { [week]: old, ...rest } = one.odd
        const usual = ruleOn({ ...one, odd: rest }, week)
        const rule: Rule = { days: patch.days ? sortedDays(patch.days) : (old ?? usual).days, min: patch.min === undefined ? (old ?? usual).min : minutes(patch.min) }
        const same = rule.min === usual.min && rule.days.join() === usual.days.join()
        db.prepare('update practices set odd = ? where id = ?').run(JSON.stringify(same ? rest : { ...rest, [week]: rule }), one.practice)
        return toNextSession(db, id)
      }
      const kept = ruleKept(db, id)
      if (patch.name !== undefined && words(patch.name)) {
        db.prepare('update tasks set title = ? where id = ?').run(words(patch.name), id)
        db.prepare('update practices set name = ? where id = ?').run(words(patch.name, 120), one.practice)
      }
      const days = sortedDays(patch.days)
      if (days.length) db.prepare('update tasks set recurrence = ?, repeat_day = null where id = ?').run(daysRule(days), id)
      if (patch.min !== undefined) db.prepare('update practices set target_min = ? where id = ?').run(minutes(patch.min), one.practice)
      if (patch.goes !== undefined) db.prepare('update practices set goes = ? where id = ?').run(patch.goes ? 1 : 0, one.practice)
      if (patch.at !== undefined) {
        const [hour, minute] = (patch.at ?? '09:00').split(':').map(Number)
        const due = (db.prepare('select due_at as due from tasks where id = ?').get(id) as { due: string | null }).due
        db.prepare('update tasks set due_at = ?, all_day = ?, notified_at = null where id = ?').run(noon(dayKey(due ?? undefined)).hour(hour).minute(minute).startOf('minute').toISOString(), patch.at ? 0 : 1, id)
      }
      kept()
      if (days.length || patch.goes) toNextSession(db, id)
    },
    /** One week as every week again. */
    normalWeek: (goal: string, week: string): void => {
      for (const one of plansOf(db, goal)[goal]?.practices ?? []) if (one.odd[week]) {
        const { [week]: _gone, ...rest } = one.odd
        db.prepare('update practices set odd = ? where id = ?').run(JSON.stringify(rest), one.practice)
        if (!one.over) toNextSession(db, one.id)
      }
    },
    /** Asked for no more: its task goes to the Bin, and the days it was kept stay the goal's. */
    stopPractice: (_goal: string, id: string): void => {
      const today = dayKey()
      db.prepare('update practices set stopped_on = ? where task_id = ?').run(doneOn(db, id, today) ? today : plusDays(today, -1), id)
      bin(id)
    },
    /** A practice's day ticked, or not after all: today through its task, a day gone by as done that day. */
    did: (_goal: string, id: string, day: string, on: boolean): void => {
      const one = taskAt(db, id)
      const today = dayKey()
      if (!one || !isDay(day) || day > today) return
      const due = one.due && dayKey(one.due)
      if (!on) {
        db.prepare('delete from task_done where task_id = ? and done_at between ? and ?').run(id, noon(day).startOf('day').toISOString(), noon(day).endOf('day').toISOString())
        if (day === today && practiceAt(db, id)) toNextSession(db, id)
        return
      }
      if (doneOn(db, id, day)) return
      if (day === today && due && due <= today && one.status === 'open') return void tools.finish(id)
      db.prepare('insert into task_done (task_id, done_at) values (?, ?)').run(id, day === today ? now() : noon(day).toISOString())
      // The missed day it still stood on is done now: it waits for its next.
      if (due && due <= day) toNextSession(db, id)
    },
    /** One session of a practice moved to another day of its week, that week alone; ticked, its tick goes along. */
    moveSession: (goal: string, id: string, from: string, to: string): void => {
      const one = practiceAt(db, id)
      if (!one || !isDay(to)) return
      const week = mondayOf(from)
      const of = (day: string): number => noon(day).day()
      const ticks = db.prepare('select rowid as at, done_at as done from task_done where task_id = ? and done_at between ? and ?').all(id, noon(from).startOf('day').toISOString(), noon(from).endOf('day').toISOString()) as { at: number; done: string }[]
      const by = noon(to).diff(noon(from), 'day')
      for (const tick of ticks) db.prepare('update task_done set done_at = ? where rowid = ?').run(new Date(new Date(tick.done).setDate(new Date(tick.done).getDate() + by)).toISOString(), tick.at)
      acts.setPractice(goal, id, { days: [...ruleOn(one, from).days.filter((day) => day !== of(from)), of(to)] }, week)
    },
    /** What the goal itself says: its icon, what will be true when it is reached, and its days as its line was drawn. */
    setGoal: (goal: string, patch: { icon?: string | null; done?: string; from?: string; to?: string; points?: { id: string; day: string }[] }): void => {
      if (patch.icon !== undefined) db.prepare('update nuggets set goal_icon = ? where id = ?').run(patch.icon || null, goal)
      if (patch.done !== undefined) db.prepare('update nuggets set goal_done = ? where id = ?').run(words(patch.done, 600) || null, goal)
      if (isDay(patch.from)) db.prepare('update nuggets set goal_from = ? where id = ?').run(patch.from, goal)
      if (isDay(patch.to)) db.prepare('update nuggets set goal_at = ? where id = ?').run(patch.to, goal)
      for (const one of patch.points ?? []) if (isDay(one.day)) db.prepare('update checkpoints set day = ? where id = ?').run(one.day, one.id)
      db.prepare('update nuggets set updated_at = ? where id = ?').run(now(), goal)
    },
    /** For some day: still wanted, with no days for now. Its practices wait in Maybe; its checkpoints keep their order. */
    someday: (goal: string): void => {
      db.prepare('update nuggets set goal_at = null, updated_at = ? where id = ?').run(now(), goal)
      db.prepare('update checkpoints set day = null where goal_id = ? and reached_at is null').run(goal)
      for (const one of plansOf(db, goal)[goal]?.practices ?? []) if (!one.over) db.prepare('update tasks set held_at = ? where id = ?').run(now(), one.id)
    },
    /** Its practices out of Maybe, from today. */
    takeUp: (goal: string): void => {
      for (const one of plansOf(db, goal)[goal]?.practices ?? []) if (one.over === 'maybe') {
        db.prepare('update tasks set held_at = null where id = ?').run(one.id)
        toNextSession(db, one.id)
      }
    }
  }
  return acts
}
export type PlanActs = ReturnType<typeof planActs>
