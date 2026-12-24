import { ipcMain, powerMonitor } from 'electron'
import type { DatabaseSync } from 'node:sqlite'

import { changed, database } from './captures'
import { allRunning, dueAt, type Running } from './running'

/**
 * Time's up, and you kept working (owner, 3 Dec: "timer ended, but i kept
 * working and became blind to it"). A session with a length counts up to its
 * end; the minutes after it are its overrun, counted only while the Mac was
 * in use (each minute, idle under 2 minutes, not locked, not asleep), and
 * kept apart on the session:
 * - `over_ms`: the active minutes past the end, so far;
 * - `over_to`: the last moment counted, where the overrun's dashed bar ends;
 * - `over_state`: null while it runs, then 'draft' (asked and not answered),
 *   'counted' (in every total, through counts.ts) or 'left' (in none).
 * A draft not decided by the day's turn is left out.
 */

/** Idle this long or more (seconds), a minute is not counted. */
const IDLE_S = 120
/** Untouched this long past the end, the session closes itself, drafting only its active part. */
const GIVE_UP = 2 * 3600_000
const TICK = 60_000
/** An overrun under a minute is no question worth asking. */
const KEPT = 60_000

type Row = { id: string; started_at: string; planned_ms: number; paused_ms: number; paused_at: string | null; over_ms: number; over_to: string | null }
/** A session that can run over: a focus session with a length, never a timer, a break or a practice. */
const OVERRUNS = "planned_ms > 0 and practice_id is null and (task_id != '' or kind = 'focus')"

/**
 * Where a running session ends if closed at `at`: at its planned end when it
 * ran past it (its pauses, the one going now too, moving that end on), the
 * active minutes after it kept as a draft. Null when it did not run past its
 * end, or is not one that can (the caller's own end stands). Call it before
 * the update that sets `ended_at`.
 */
export function settleOver(db: DatabaseSync, id: string, at: number): string | null {
  const row = db.prepare(`select started_at, planned_ms, paused_ms, paused_at, over_ms from sessions where id = ? and ended_at is null and ${OVERRUNS}`).get(id) as Row | undefined
  if (!row) return null
  const paused = row.paused_ms + (row.paused_at ? Math.max(0, at - Date.parse(row.paused_at)) : 0)
  const due = dueAt(row.started_at, paused, row.planned_ms)
  if (at <= due) return null
  const kept = (row.over_ms ?? 0) >= KEPT
  db.prepare('update sessions set over_state = ?, over_ms = ? where id = ?').run(kept ? 'draft' : null, kept ? row.over_ms : 0, id)
  return new Date(due).toISOString()
}

/** What was running in a book as another was opened, for that one to say: `share` of its planned time gone, whole with none. */
export type LeftRunning = { goal: string; what: 'session' | 'timer' | 'break'; minutes: number; share: number }
/**
 * Another book opened: whatever runs in this one ends there and then, its minutes kept here (the owner, 24 Dec: "it
 * should end there if that happens"). A plain timer, rounds or a break keep nothing, so they go. Null with nothing running.
 */
export function endRunning(db: DatabaseSync): LeftRunning | null {
  const at = Date.now()
  const ended = (db.prepare(allRunning()).all() as (Running & { id: string; taskId: string; goal: string; kind: string | null })[]).map((row) => {
    const session = row.taskId !== '' || row.kind === 'focus'
    const paused = row.pausedMs + (row.pausedAt ? Math.max(0, at - Date.parse(row.pausedAt)) : 0)
    const end = (session && settleOver(db, row.id, at)) || new Date(at).toISOString()
    if (session) db.prepare('update sessions set ended_at = ?, paused_ms = ?, paused_at = null where id = ?').run(end, Math.round(paused), row.id)
    else db.prepare('delete from sessions where id = ?').run(row.id)
    const ran = Date.parse(end) - Date.parse(row.startedAt) - paused
    return { goal: row.goal, what: session ? 'session' as const : row.kind === 'break' ? 'break' as const : 'timer' as const, minutes: Math.round(ran / 60_000), share: row.plannedMs ? Math.min(1, ran / row.plannedMs) : 1 }
  })
  // One is said: the session, where a timer ran beside it.
  return ended.find((one) => one.what === 'session') ?? ended[0] ?? null
}

/**
 * “+10 min” pressed after time is up: the active overrun so far is counted at
 * once (the idle part goes in with the pauses) and the ten minutes run from
 * now. Gives back the time worked as it now counts, for the new length.
 */
export function overIntoWorked(db: DatabaseSync, id: string, at: number): void {
  const row = db.prepare(`select started_at, planned_ms, paused_ms, paused_at, over_ms from sessions where id = ? and ended_at is null and ${OVERRUNS}`).get(id) as Row | undefined
  if (!row) return
  const worked = at - Date.parse(row.started_at) - row.paused_ms - (row.paused_at ? at - Date.parse(row.paused_at) : 0)
  const past = worked - row.planned_ms
  if (past <= 0) return
  const idle = Math.max(0, past - (row.over_ms ?? 0))
  db.prepare('update sessions set paused_ms = paused_ms + ?, over_ms = 0, over_to = null where id = ?').run(Math.round(idle), id)
}

/** Drafts from an earlier day than today (local), unanswered: left out. */
export function draftsTurn(db: DatabaseSync, now = new Date()): void {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString()
  db.prepare("update sessions set over_state = 'left' where over_state = 'draft' and ended_at < ?").run(today)
}

let last = Date.now()
let away = false

/**
 * One look at the running session, `now` with the Mac idle `idleS` seconds:
 * past its end and in use, the minutes since the last look count; untouched
 * two hours past its end, it closes itself. A long gap (asleep, or a clock
 * moved on) counts two minutes at most.
 */
export function overTick(now = Date.now(), idleS = powerMonitor.getSystemIdleTime()): void {
  const db = database()
  const elapsed = Math.max(0, Math.min(now - last, 2 * TICK))
  last = now
  draftsTurn(db, new Date(now))
  const row = db.prepare(`select id, started_at, planned_ms, paused_ms, paused_at, over_ms, over_to from sessions where ended_at is null and paused_at is null and ${OVERRUNS}
    order by started_at desc limit 1`).get() as Row | undefined
  if (!row) return
  const due = dueAt(row.started_at, row.paused_ms, row.planned_ms)
  if (now <= due) return
  const active = !away && idleS < IDLE_S
  if (active) {
    const counted = Math.min(elapsed, now - due)
    if (counted > 0) db.prepare('update sessions set over_ms = over_ms + ?, over_to = ? where id = ?').run(Math.round(counted), new Date(now).toISOString(), row.id)
    return
  }
  const lastActive = Math.max(due, row.over_to ? Date.parse(row.over_to) : 0, away ? 0 : now - idleS * 1000)
  if (now - lastActive < GIVE_UP) return
  db.prepare('update sessions set ended_at = ? where id = ?').run(settleOver(db, row.id, now) ?? new Date(now).toISOString(), row.id)
  changed()
}

export function registerOverrun(): void {
  const db = database()
  draftsTurn(db)
  const handle = (channel: string, run: (...args: never[]) => unknown): void =>
    void ipcMain.handle(`haligtree:${channel}`, (_event, ...args) => run(...(args as never[])))
  // The pill's “+14 min over”: the active minutes past the end so far.
  handle('session:over-ms', (id: string) => (db.prepare('select over_ms from sessions where id = ?').get(String(id)) as { over_ms: number } | undefined)?.over_ms ?? 0)
  handle('session:over-of', (id: string) => db.prepare('select over_state as state, over_ms as ms, over_to as "to" from sessions where id = ?').get(String(id)) ?? null)
  // Count it, leave it out, or back to a draft (Undo). Gives back what it was, for Undo.
  handle('session:over-choose', (id: string, state: string) => {
    if (!['counted', 'left', 'draft'].includes(state)) return null
    const was = (db.prepare('select over_state from sessions where id = ? and over_state is not null').get(String(id)) as { over_state: string } | undefined)?.over_state
    if (!was) return null
    db.prepare('update sessions set over_state = ? where id = ?').run(state, String(id))
    changed()
    return was
  })
  powerMonitor.on('lock-screen', () => void (away = true))
  powerMonitor.on('unlock-screen', () => void (away = false))
  powerMonitor.on('suspend', () => void (away = true))
  powerMonitor.on('resume', () => void ((away = false), (last = Date.now())))
  // A QA run drives the minutes itself, with made-up activity (qa/focus-overrun.mjs): the real Mac's idle never counts.
  if (process.env.HALIGTREE_QA_AWAY !== undefined) {
    handle('qa:over-active', (ms: number) => {
      const now = Date.now()
      last = now - Math.max(0, Number(ms) || 0)
      for (let at = last + TICK; at <= now; at += TICK) overTick(at, 0)
      return (db.prepare(`select over_ms from sessions where ended_at is null and ${OVERRUNS} order by started_at desc limit 1`).get() as { over_ms: number } | undefined)?.over_ms ?? 0
    })
    return
  }
  setInterval(() => overTick(), TICK)
}
