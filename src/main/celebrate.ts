import { BrowserWindow, app, dialog, ipcMain, webContents, type WebContents } from 'electron'
import { createHash } from 'crypto'
import { readdir, realpath, stat } from 'fs/promises'
import { basename, extname, isAbsolute, join } from 'path'
import { LABEL, database } from './captures'
import { QUESTION_NOTE } from './kept-things'
import { plain } from './card-words'
import { readKept, textOf, type Kept } from './kept-words'
import { dayjs, dayKey, num, startOfDay } from './dates'
import { celebrationPrefs, gate, openGoals } from './haligtree'
import { daysBetween, daysLeft, wayThrough } from './goal-days'
import { TAKE_BACK } from './waits'
import { RESTING } from './goal-plan'
import { isSprite } from './sprite'
import { sourceOf } from './moment-source'
import { daysInARow } from './study'
import { awayDays } from './away'
import { sinceFresh } from './counts'
import { giphyFile, giphyList, giphyNow, giphyOne, giphyPick, giphyPinned, giphySearch, keepPins, warmGiphy } from './giphy'
import { unreached } from './outside'

/**
 * Celebrations: a small card for the rare milestones (a 100th capture, an
 * inbox emptied, a week of capturing in a row with rest days allowed), never
 * for everyday saves.
 * What plays comes from a folder you choose, read in place and never changed.
 * GIFs are served as they are, so they keep moving; nothing is copied.
 * A sprite (a figure on a see-through background) walks on by itself
 * instead of being cropped into the card.
 */

/** The kinds of milestone, each of which can have files of its own to play. */
export const MOMENTS = ['kept', 'streak', 'inbox', 'tasks', 'year', 'answered', 'goalHalf', 'goal30', 'goal7', 'goalDay', 'checkpoint', 'goalMade', 'stickyDone', 'started', 'taskDone'] as const
export type MomentKind = (typeof MOMENTS)[number]
/** A milestone, as the window shows it. `rank` decides between two at once. */
export type Moment = { id: string; kind: MomentKind; rank: number; headline: string; line?: string; mark: string; tint: string
  /** Steps passed along with it, marked shown with it so none comes after. */
  also?: string[] }
export type Media = { url: string; video: boolean; name: string; sprite?: boolean
  /** For a pick, the path it was saved as, so Settings can tell which one it is. */
  path?: string }

const KINDS: Record<string, 'image' | 'video'> = {
  '.gif': 'image', '.png': 'image', '.jpg': 'image', '.jpeg': 'image', '.webp': 'image', '.svg': 'image',
  '.mp4': 'video', '.mov': 'video', '.webm': 'video'
}
/** Bigger than this is skipped: a card is no place for a film. */
const LARGEST = 25 * 1024 * 1024
// Whether each file is a sprite, kept while its size and date stay the same.
const sprites = new Map<string, { key: string; sprite: boolean }>()
async function spriteAt(path: string, facts: { size: number; mtimeMs: number }): Promise<boolean> {
  const key = `${facts.size}:${facts.mtimeMs}`
  const known = sprites.get(path)
  if (known?.key === key) return known.sprite
  const sprite = await isSprite(path)
  sprites.set(path, { key, sprite })
  return sprite
}

/** One celebration in this long, whatever else happens. */
const APART = 10 * 60000

// What the windows may load, by the name they ask for: only files found in
// the saved folder, and the files picked for a moment, ever get a name. A
// pick is a path in the settings, so it is only played once it has been
// followed to a real picture or clip of a size a card can hold.
let served = new Map<string, string>()
let picked = new Map<string, string>()
let listed: { folder: string; at: number; items: Media[]; names: Map<string, string> } | null = null

/**
 * The files in a folder, by name alone: one listing of the folder, looked at
 * again after a minute, and one listing at a time however many windows ask.
 * Nothing is opened here, so a folder of thousands answers at once; a file's
 * size and whether it is a sprite are looked at only when it is about to play
 * (one()). Only the saved folder's can be loaded.
 */
let listing: { folder: string; going: Promise<Media[]> } | null = null
function media(folder: string): Promise<Media[]> {
  if (!folder || !isAbsolute(folder)) return Promise.resolve([])
  const saved = folder === celebrationPrefs().folder
  if (listed?.folder === folder && Date.now() - listed.at < 60000) {
    if (saved) served = listed.names
    return Promise.resolve(listed.items)
  }
  if (listing?.folder === folder) return listing.going
  const going = (async () => {
    const items: Media[] = []
    const names = new Map<string, string>()
    for (const entry of await readdir(folder, { withFileTypes: true }).catch(() => [])) {
      const ext = extname(entry.name).toLowerCase()
      if (!entry.isFile() || entry.name.startsWith('.') || !KINDS[ext]) continue
      const name = nameFor(join(folder, entry.name))
      names.set(name, join(folder, entry.name))
      items.push({ url: `haligtree://celebrate/${name}`, video: KINDS[ext] === 'video', name: entry.name })
    }
    // Another folder (Settings counting one) is only counted, so a card
    // showing now keeps its file.
    if (folder === celebrationPrefs().folder) served = names
    listed = { folder, at: Date.now(), items, names }
    return items
  })().finally(() => void (listing = null))
  listing = { folder, going }
  return going
}

/** One file from the saved folder, about to play: still there, small enough for a card, and whether it is a sprite. Null: pass it over. */
async function one(url: unknown): Promise<Media | null> {
  const name = typeof url === 'string' ? url.split('/').pop() ?? '' : ''
  const path = served.get(name)
  if (!path) return null
  const facts = await stat(path).catch(() => null)
  if (!facts?.isFile() || !facts.size || facts.size > LARGEST) return null
  const ext = extname(path).toLowerCase()
  return { url: `haligtree://celebrate/${name}`, video: KINDS[ext] === 'video', name: basename(path), sprite: await spriteAt(path, facts) }
}

/** The name a file is asked for by: a hash of where it is, and its kind of file. */
const nameFor = (path: string): string => `${createHash('sha1').update(path).digest('hex').slice(0, 32)}${extname(path).toLowerCase()}`

/** The files picked for each moment, those still there and still playable. */
async function picks(): Promise<Partial<Record<MomentKind, Media[]>>> {
  const chosen = celebrationPrefs().picks
  const out: Partial<Record<MomentKind, Media[]>> = {}
  const names = new Map<string, string>()
  for (const kind of MOMENTS) {
    const list: Media[] = []
    for (const asked of chosen[kind] ?? []) {
      if (typeof asked !== 'string' || !isAbsolute(asked)) continue
      // Followed to where it really is, so a link named .gif is judged by what it points at.
      const path = await realpath(asked).catch(() => '')
      const ext = extname(path).toLowerCase()
      if (!path || !KINDS[ext]) continue
      const facts = await stat(path).catch(() => null)
      if (!facts?.isFile() || !facts.size || facts.size > LARGEST) continue
      const name = nameFor(path)
      names.set(name, path)
      list.push({ url: `haligtree://celebrate/${name}`, video: KINDS[ext] === 'video', name: basename(path), sprite: await spriteAt(path, facts), path: asked })
    }
    if (list.length) out[kind] = list
  }
  picked = names
  return out
}

/** Where a name the protocol was asked for lives, if it came from the folder or a pick. */
export const celebrationFile = (name: string): string | null => served.get(name) ?? picked.get(name) ?? giphyFile(name) ?? null

// The windows that can show one: the box and the main window. A milestone
// reached anywhere else (a note in its own window, a sticky) waits for one of
// these, rather than being spent where nothing can show it.
const hosts = new Set<number>()

// --- the milestones -------------------------------------------------------

const TINT = { blue: 'var(--tt-color-text-blue)', orange: 'var(--tt-color-text-orange)', green: 'var(--tt-color-text-green)', purple: 'var(--tt-color-text-purple)', yellow: 'var(--tt-color-text-yellow)' }
const count = (sql: string, ...args: (string | number)[]): number => (database().prepare(sql).get(...args) as { n: number }).n
const fired = (id: string): boolean => !!database().prepare('select 1 from celebrations where id = ?').get(id)
const today = (): string => new Date(startOfDay()).toISOString()
/** Typed into Haligtree, not brought in by an import. */
// A passage is a line lifted from somewhere, not something out of your head: never a capture kept here.
const TYPED = "coalesce(source, '') = '' and kind != 'passage'"

// Each milestone is the highest one reached, not an exact count, so one held
// back (by the ten minutes, by a window that cannot show it, by a bigger one
// at the same time) still shows on a later save.
const KEPT: Record<number, number> = { 1: 10, 10: 20, 100: 60, 500: 80, 1000: 100 }
const STREAK: Record<number, number> = { 7: 30, 30: 65, 100: 90 }
/** The highest of these that `n` has reached, or 0. */
const reached = (steps: Record<number, number>, n: number): number => Math.max(0, ...Object.keys(steps).map(Number).filter((step) => step <= n))
// Counted from “Start fresh…” on (counts.ts `sinceFresh`): the old book's captures and days are no milestone of the new one.
const keptCount = (): number => count(`select count(*) as n from captures where ${TYPED} and captured_at >= ?`, sinceFresh(database(), ''))
const answeredCount = (): number => count(`select count(*) as n from captures where ${QUESTION_NOTE} and closed_how = 'answered'`)
/** The first answer, then each tenth reached. */
const answeredStep = (n: number): number => (n < 10 ? Math.min(n, 1) : n - (n % 10))

/** Only lines of words, and no words in them but its name: a note made empty (a page a `[[name]]` link made). */
const BARE = new Set(['doc', 'paragraph', 'heading', 'text', 'hardBreak'])
function madeEmpty(id: unknown): boolean {
  const row = database().prepare('select title, body from captures where id = ?').get(String(id)) as { title: string; body: Kept | null } | undefined
  if (!row) return false
  const body = readKept(row.body === null ? null : textOf(row.body))
  const bare = (node: { type?: string; content?: unknown[] }): boolean => BARE.has(node.type ?? '') && (node.content ?? []).every((one) => bare(one as typeof node))
  if (body && typeof body === 'object' && !bare(body as { type?: string })) return false
  return plain(body).replace(row.title, '').trim() === ''
}

/** The 1st, 10th, 100th, 500th and 1,000th capture, as it is kept. */
function kept(): Moment | null {
  const n = reached(KEPT, keptCount())
  const rank = KEPT[n]
  if (!rank || fired(`kept:${n}`)) return null
  return n === 1
    ? { id: 'kept:1', kind: 'kept', rank, headline: 'Your first capture', line: 'Out of your head, and kept.', mark: '1', tint: TINT.blue }
    : { id: `kept:${n}`, kind: 'kept', rank, headline: `${n.toLocaleString('en')} captures kept`, line: 'Each one out of your head.', mark: n.toLocaleString('en'), tint: TINT.blue }
}

/**
 * The days in a row with a capture, and the day the run began, counted as
 * Review counts its days: a week in a row banks a rest day (three at most),
 * a day off spends one instead of ending the run, and a day the Mac was away
 * neither counts nor costs. So a run is something you did, never a thing to
 * keep alive: no day is "missed".
 */
function run(): { n: number; from: string } {
  const days = (database().prepare(`select distinct date(captured_at, 'localtime') as day from captures where ${TYPED} and captured_at >= ?`).all(sinceFresh(database(), '')) as { day: string }[]).map((row) => row.day)
  const { run: n, since } = daysInARow(days, dayKey(), awayDays())
  return { n, from: since }
}

/** Capturing on 7, 30 or 100 days in a row, rest days allowed: once a run, so a new run after a break counts again. */
function streak(): Moment | null {
  const { n: days, from } = run()
  const n = reached(STREAK, days)
  const rank = STREAK[n]
  const id = `streak:${from}:${n}`
  if (!rank || fired(id)) return null
  const line = { 7: 'A week of keeping what crossed your mind.', 30: 'A month of keeping what crossed your mind, rest days and all.', 100: 'A hundred days of keeping things. It is yours now.' }[n as 7 | 30 | 100]
  return { id, kind: 'streak', rank, headline: `${num(n)} days in a row`, line, mark: num(n), tint: TINT.orange }
}

/** The inbox emptied, on a day it held five or more: once a day. */
function emptied(): Moment | null {
  const id = `inbox:${dayKey()}`
  if (fired(id) || count("select count(*) as n from captures where status = 'open' and archived_at is null")) return null
  // Dealt with, or put away in the archive, today; the Bin is neither.
  const cleared = count("select count(*) as n from captures where status != 'discarded' and (exited_at >= ? or archived_at >= ?)", today(), today())
  if (cleared < 5) return null
  return { id, kind: 'inbox', rank: 40, headline: 'Inbox empty', line: `${cleared} captures dealt with today.`, mark: '0', tint: TINT.green }
}

/** Every task due today done, on a day with three or more done: once a day. One in Maybe (held) is never late, so never in the way. */
function finished(): Moment | null {
  const id = `tasks:${dayKey()}`
  const end = new Date(startOfDay(1)).toISOString()
  if (fired(id) || count(`select count(*) as n from tasks where status = 'open' and held_at is null and not ${RESTING} and due_at is not null and due_at < ?`, end)) return null
  const done = count("select count(distinct task_id) as n from task_done where done_at >= ? and task_id not in (select id from tasks where status = 'dropped')", today())
  // Only a day that had something due counts, not a quiet one with odd jobs done.
  const due = count('select count(*) as n from tasks where due_at >= ? and due_at < ?', today(), end) +
    count("select count(*) as n from tasks t join task_done d on d.task_id = t.id where d.done_at >= ? and t.recurrence is not null", today())
  if (done < 3 || !due) return null
  return { id, kind: 'tasks', rank: 35, headline: "Today's tasks, all done", line: `${num(done)} done today.`, mark: `${done}`, tint: TINT.green }
}

/** A note back in review that was kept a year or more ago: once a note, once a day. */
function longAgo(itemId: unknown): Moment | null {
  if (typeof itemId !== 'string') return null
  const row = database().prepare('select title, created_at as createdAt, private from nuggets where id = ?').get(itemId) as { title: string; createdAt: string; private: number } | undefined
  if (!row) return null
  const years = dayjs().diff(dayjs(row.createdAt), 'year')
  const day = `year:${dayKey()}`
  if (years < 1 || fired(`year:${itemId}`) || fired(day)) return null
  const onTheDay = dayjs(row.createdAt).format('MM-DD') === dayjs().format('MM-DD')
  const headline = onTheDay ? `${years === 1 ? 'A year' : `${years} years`} ago today you saved this` : `Saved ${years === 1 ? 'a year' : `${years} years`} ago`
  // A private note is never named on a card that might be on a shared screen.
  return { id: `year:${itemId}`, kind: 'year', rank: 55, headline, line: row.private || gate().hidePrivate ? undefined : row.title, mark: `${years}y`, tint: TINT.purple }
}

/** A question answered: the first, then every tenth. */
function answered(id: unknown): Moment | null {
  const had = answeredCount()
  const n = answeredStep(had)
  // “Your first” only for the first: a book that came with answered questions (the example one) said it of its fourth.
  if (!n || fired(`answered:${n}`) || (n === 1 && had > 1)) return null
  const row = typeof id === 'string' ? (database().prepare(`select ${LABEL} as title, private from captures where id = ?`).get(id) as { title: string; private: number } | undefined) : undefined
  return {
    id: `answered:${n}`, kind: 'answered', rank: n === 1 ? 45 : 50,
    headline: n === 1 ? 'Your first question answered' : `${num(n)} questions answered`,
    line: row && !row.private && !gate().hidePrivate ? row.title : undefined, mark: num(n), tint: TINT.yellow
  }
}

/** A goal's steps on the road: halfway, 30 days left, a week left, the day itself. */
const STEPS = ['half', '30', '7', 'day'] as const
type Step = (typeof STEPS)[number]
/** The steps a goal has reached by now. Each only counts on a road long enough for it to mean something. */
function stepsReached(goal: { goalAt: string; goalFrom: string }): Step[] {
  const left = daysLeft(goal.goalAt)
  const total = daysBetween(goal.goalFrom, goal.goalAt)
  return STEPS.filter((step) =>
    step === 'half' ? total >= 14 && wayThrough(goal.goalFrom, goal.goalAt) >= 0.5 && left > 0
      : step === 'day' ? left === 0
        : left <= Number(step) && left > 0 && total > Number(step))
}
const STEP_MOMENT: Record<Step, { kind: MomentKind; rank: number; headline: string; tint: string }> = {
  half: { kind: 'goalHalf', rank: 42, headline: 'Halfway there', tint: TINT.orange },
  30: { kind: 'goal30', rank: 44, headline: '30 days to go', tint: TINT.orange },
  7: { kind: 'goal7', rank: 52, headline: 'One week to go', tint: TINT.orange },
  day: { kind: 'goalDay', rank: 70, headline: 'The day is here', tint: TINT.purple }
}
/** A goal's name on a card, unless it is private or the screen may be shared. */
const named = (goal: { title: string; private: number }): string | undefined => (goal.private || gate().hidePrivate ? undefined : goal.title)

/** The biggest step any open goal has reached and not yet shown, with its others passed along with it. */
function goalSteps(): Moment | null {
  const found: Moment[] = []
  for (const goal of openGoals()) {
    const fresh = stepsReached(goal).filter((step) => !fired(`goal:${goal.id}:${step}`))
    if (!fresh.length) continue
    const best = fresh.map((step) => ({ step, ...STEP_MOMENT[step] })).sort((a, b) => b.rank - a.rank)[0]
    const left = daysLeft(goal.goalAt)
    found.push({
      id: `goal:${goal.id}:${best.step}`, kind: best.kind, rank: best.rank, headline: best.headline, tint: best.tint,
      line: named(goal), mark: best.step === 'half' ? '½' : best.step === 'day' ? dayjs().format('D') : `${left}`,
      also: fresh.filter((step) => step !== best.step).map((step) => `goal:${goal.id}:${step}`)
    })
  }
  return found.sort((a, b) => b.rank - a.rank)[0] ?? null
}

/**
 * A goal just set, or its dates moved: the steps it has already passed are
 * marked shown, dated long ago, so a goal set halfway along does not open
 * with a card. Steps still ahead are left to come.
 */
export function goalPassed(id: string): void {
  try {
    const goal = database().prepare("select goal_at as goalAt, goal_from as goalFrom from nuggets where id = ? and tier = 'goal'").get(id) as { goalAt: string | null; goalFrom: string } | undefined
    // A someday goal has no road, so no steps along it.
    if (!goal?.goalAt) return
    const mark = database().prepare("insert or ignore into celebrations (id, at) values (?, '1970-01-01T00:00:00.000Z')")
    for (const step of stepsReached({ goalAt: goal.goalAt, goalFrom: goal.goalFrom })) mark.run(`goal:${id}:${step}`)
  } catch {
    // A milestone is never worth a failed save.
  }
}

/** The channels that can reach a milestone, and which ones each can reach. */
const WATCH: Record<string, (args: unknown[], result: unknown) => (Moment | null)[]> = {
  // A goal's steps come with time, so they show on the next save that can show one.
  // A note made with nothing in it is not a capture kept: no card for it (a page a link made, holding only its name).
  'captures:create': (_args, id) => (madeEmpty(id) ? [] : [kept(), streak(), goalSteps()]),
  'captures:save': (args, result) => {
    const status = (args[1] as { status?: string } | undefined)?.status
    // Moved to the Bin is not dealt with: no celebration for an inbox emptied that way.
    const took = status && status !== 'open' && status !== 'discarded' && (result as { was?: string; refused?: boolean })?.was === 'open' && !(result as { refused?: boolean }).refused
    return took ? [emptied()] : []
  },
  // Every other way a capture leaves the inbox.
  promote: () => [emptied()],
  'gem:from': () => [emptied()],
  clue: () => [emptied(), goalSteps()],
  'notes:archive': (args) => (args[2] && args[0] !== 'nuggets' ? [emptied()] : []),
  'notes:join': () => [emptied()],
  toTask: () => [emptied()],
  'tasks:from': () => [emptied()],
  'question:new': () => [emptied()],
  'capture:toWriting': () => [emptied()],
  'task:done': () => [finished(), goalSteps()],
  // A goal reached is not here, nor a checkpoint: each has its own choice, and waits until it can no longer be a slip (cheerSoon).
  'session:end': () => [finished()],
  'question:close': (args) => (args[1] === 'answered' && !args[2] ? [answered(args[0])] : []),
  'review:grade': (args) => [longAgo(args[0])]
}
export const watches = (channel: string): boolean => channel in WATCH

/** Whether milestones are kept but not shown now (the welcome says so). */
let hushed = (): boolean => false
export const hushWhile = (check: () => boolean): void => void (hushed = check)

/**
 * After a watched channel's write: the biggest milestone it reached, if any,
 * to the window it came from. At most one in ten minutes; one held back by
 * that is not counted as shown.
 */
export function celebrateAfter(channel: string, sender: WebContents, args: unknown[], result: unknown): void {
  try {
    if (!WATCH[channel] || sender.isDestroyed() || !hosts.has(sender.id)) return
    const { on } = celebrationPrefs()
    if (!on || gate().blackout || gate().meeting) return
    const last = (database().prepare('select max(at) as at from celebrations').get() as { at: string | null }).at
    const best = last && Date.now() - new Date(last).getTime() < APART ? undefined
      : WATCH[channel](args, result).filter((one): one is Moment => !!one).sort((a, b) => b.rank - a.rank)[0]
    if (!best) {
      // No milestone: a task done gets a card of its own only when you chose what plays for it.
      const done = channel === 'task:done' ? taskDone(args[0]) : null
      if (done && !hushed()) sender.send('celebrate', done)
      return
    }
    const at = new Date().toISOString()
    database().prepare('insert or ignore into celebrations (id, at) values (?, ?)').run(best.id, at)
    for (const id of best.also ?? []) database().prepare('insert or ignore into celebrations (id, at) values (?, ?)').run(id, at)
    // A note from long ago is also the day's one.
    if (best.id.startsWith('year:')) database().prepare('insert or ignore into celebrations (id, at) values (?, ?)').run(`year:${dayKey()}`, at)
    // During the welcome it is kept as had, but not shown: the welcome is
    // already saying it, and a card over the box hid what was being written.
    if (!hushed()) sender.send('celebrate', { ...best, also: undefined })
  } catch {
    // A milestone is never worth a failed save.
  }
}

/** What is being waited for: one goal's or checkpoint's each. */
const soon = new Map<string, ReturnType<typeof setTimeout>>()
/**
 * A goal reached, or a checkpoint of one: celebrated once its notice's “Undo” has gone, and only if it is still reached
 * then, so a slip of the finger plays nothing (the owner, 24 Dec: "with a graceperiod if the completion was a misclick").
 * What plays is chosen under Goals' Display and in Settings: confetti over the screen, a card, or nothing. It waits for
 * no other card's ten minutes: nothing else says these.
 */
export function cheerSoon(what: 'goal' | 'checkpoint', id: string, sender: WebContents | null, /** Its “Undo” has already had its time, on the goal's own card. */ spent = false): void {
  clearTimeout(soon.get(id))
  soon.set(id, setTimeout(() => {
    soon.delete(id)
    try {
      cheer(what, id, sender)
    } catch {
      // A celebration is never worth an error.
    }
  }, spent ? 0 : TAKE_BACK))
}
function cheer(what: 'goal' | 'checkpoint', id: string, sender: WebContents | null): void {
  const { on, goalCheer, checkpointCheer } = celebrationPrefs()
  const plays = what === 'goal' ? goalCheer : checkpointCheer
  if (!on || plays === 'none' || gate().blackout || gate().meeting || hushed()) return
  const row = database().prepare(what === 'goal'
    ? "select title as name, title, private from nuggets where id = ? and closed_how = 'made it' and binned_at is null"
    // The last checkpoint and its goal ticked in one breath: the goal's is the one that plays.
    : `select c.name, g.title, g.private from checkpoints c join nuggets g on g.id = c.goal_id
        where c.id = ? and c.reached_at is not null and g.closed_at is null and g.binned_at is null`).get(id) as { name: string; title: string; private: number } | undefined
  if (!row) return
  if (plays === 'confetti') return void app.emit('haligtree:goal-made')
  const open = [...hosts].map((one) => webContents.fromId(one)).filter((one) => one && !one.isDestroyed())
  const host = open.find((one) => one === sender) ?? open.find((one) => one?.isFocused()) ?? open[0]
  // A card says the checkpoint and whose it is; a private goal is not named, as on every card.
  const hidden = row.private || gate().hidePrivate
  host?.send('celebrate', what === 'goal'
    ? { id: `made:${id}`, kind: 'goalMade', rank: 0, headline: 'You made it', line: hidden ? undefined : row.title, mark: '✓', tint: TINT.purple }
    : { id: `reached:${id}`, kind: 'checkpoint', rank: 0, headline: hidden ? 'Checkpoint reached' : row.name, line: hidden ? undefined : `A checkpoint of ${row.title}`, mark: '✓', tint: TINT.green })
}

/** Two tasks ticked in a breath get one card, not two. */
let taskAt = 0
/**
 * A task done in the main window or the box: just the tick, unless you chose
 * “Your file” or “Giphy” for “A task done” in Settings. Then a card of its
 * own, every time, never written down and never holding a milestone back.
 * Its name only when nothing private may show. A sticky's tasks never get
 * one each: the sticky celebrates its list all done.
 */
function taskDone(id: unknown): Moment | null {
  const { picks, pins, sources } = celebrationPrefs()
  if (sourceOf('taskDone', { celebrationPicks: picks, giphyPins: pins, celebrationSources: sources }) === 'drawing') return null
  if (Date.now() - taskAt < 3000) return null
  taskAt = Date.now()
  const row = typeof id === 'string' ? (database().prepare('select title, private from tasks where id = ?').get(id) as { title: string; private: number } | undefined) : undefined
  return { id: `task:${Date.now()}`, kind: 'taskDone', rank: 0, headline: 'Done', line: row && !row.private && !gate().hidePrivate ? row.title : undefined, mark: '✓', tint: TINT.green }
}

/** A sticky's list done shows every time it is finished; only a double firing (within 3 seconds) is stopped. */
// Untick by mistake and tick again, and it plays again.
const STICKY_APART = 3000
const stickyAt = new Map<string, number>()

/**
 * Every to-do on a sticky ticked: its own small celebration, in the sticky.
 * Not a milestone: it is never written down, never waits ten minutes, and
 * never holds a milestone back. Not in safe mode. Quiet hours keep private
 * words back, and this shows none, so it plays then too: you just ticked it.
 */
function stickyDone(id: unknown): Moment | null {
  if (typeof id !== 'string') return null
  const { on } = celebrationPrefs()
  if (!on || gate().blackout || gate().meeting) return null
  const last = stickyAt.get(id)
  if (last && Date.now() - last < STICKY_APART) return null
  stickyAt.set(id, Date.now())
  return { id: `sticky:${id}`, kind: 'stickyDone', rank: 0, headline: 'All done', mark: '✓', tint: TINT.green }
}

/**
 * Getting started, every step done: once ever, on the same terms as the
 * milestones (celebrations on, not in quiet hours, never over another card).
 * One held back is not marked, so the shelf asks again a little later.
 */
export function startedMoment(name = ''): Moment | null | false {
  try {
    // Already given: false, so nothing asks again.
    if (fired('started')) return false
    const { on } = celebrationPrefs()
    if (!on || gate().blackout || gate().meeting) return null
    const last = (database().prepare('select max(at) as at from celebrations').get() as { at: string | null }).at
    // Never on top of another card; but a minute apart, not ten: the checklist
    // is often finished within ten minutes of the first capture's own card.
    if (last && Date.now() - new Date(last).getTime() < 60000) return null
    database().prepare('insert or ignore into celebrations (id, at) values (?, ?)').run('started', new Date().toISOString())
    return { id: 'started', kind: 'started', rank: 90, headline: name ? `You are all set, ${name}.` : 'You are all set.', line: 'Press ⌘. whenever something crosses your mind.', mark: '✓', tint: TINT.orange }
  } catch {
    return null
  }
}

/**
 * Once, the milestones already passed are marked as shown, dated long ago so
 * they hold nothing back: someone with 150 captures gets no card for the 1st,
 * 10th or 100th the day this arrives. A table from before this is marked too.
 */
function seed(): void {
  if (fired('seeded:v2')) return
  const mark = database().prepare("insert or ignore into celebrations (id, at) values (?, '1970-01-01T00:00:00.000Z')")
  const kept = keptCount()
  const answers = answeredCount()
  const { n: days, from } = run()
  for (const step of Object.keys(KEPT).map(Number)) if (step <= kept) mark.run(`kept:${step}`)
  for (let step = answeredStep(answers); step > 0; step = step === 10 ? 1 : step - 10) mark.run(`answered:${step}`)
  for (const step of Object.keys(STREAK).map(Number)) if (step <= days) mark.run(`streak:${from}:${step}`)
  mark.run('seeded:v2')
}

export function registerCelebrations(): void {
  database().exec('create table if not exists celebrations (id text primary key, at text not null)')
  seed()
  ipcMain.on('celebrate:host', (event, on: unknown) => void (on ? hosts.add(event.sender.id) : hosts.delete(event.sender.id)))
  // One quick capture could not show as it went: the main window's to show, now or when it is next looked at.
  ipcMain.on('celebrate:home', (_event, moment: unknown) => {
    const home = [...hosts].map((id) => webContents.fromId(id)).find((one) => one && !one.isDestroyed() && one.getURL().includes('view=home'))
    home?.send('celebrate', moment)
  })
  // The files in a folder: the one asked about (Settings' count, never then
  // loadable unless it is the saved one), or the saved one.
  ipcMain.handle('haligtree:celebrations', (_event, folder?: unknown) =>
    media(typeof folder === 'string' ? folder : celebrationPrefs().folder))
  // One of them, checked as it is about to play.
  ipcMain.handle('haligtree:celebrations:one', (_event, url: unknown) => one(url))
  // The files picked for each moment, from the settings, each followed and checked by picks().
  ipcMain.handle('haligtree:celebrations:picks', () => picks())
  // A GIF from Giphy for a card now (null: play what it would anyway), the day's results to star, and one to see.
  ipcMain.handle('haligtree:celebrations:giphy', () => giphyNow().catch(() => null))
  ipcMain.handle('haligtree:celebrations:giphy:list', () => giphyList().catch(() => ({ gifs: [], why: 'failed' in unreached() ? 'failed' as const : 'offline' as const })))
  ipcMain.handle('haligtree:celebrations:giphy:one', (_event, id: unknown) => giphyOne(id).catch(() => null))
  warmGiphy()
  // One GIF pinned for a moment: searched for, picked, and played (from the cache, offline too).
  ipcMain.handle('haligtree:celebrations:giphy:search', (_event, words: unknown) => giphySearch(words).catch(() => ({ gifs: [], why: 'failed' in unreached() ? 'failed' as const : 'offline' as const })))
  ipcMain.handle('haligtree:celebrations:giphy:pick', (_event, id: unknown) => giphyPick(id).catch(() => null))
  ipcMain.handle('haligtree:celebrations:giphy:pinned', (_event, kind: unknown) => giphyPinned(kind).catch(() => null))
  keepPins()
  // Only for a card on the screen: one folded into its ring still follows its list, for the ring's count, and would take
  // the celebration, and its sound, from the card you ticked it on (Today open in the strip).
  ipcMain.handle('haligtree:celebrations:sticky', (event, id: unknown) => (BrowserWindow.fromWebContents(event.sender)?.isVisible() ? stickyDone(id) : null))
  ipcMain.handle('haligtree:celebrations:choose', async () => {
    const { filePaths } = await dialog.showOpenDialog({
      title: 'Choose what plays',
      buttonLabel: 'Use these',
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'GIFs, pictures, sprites and clips', extensions: Object.keys(KINDS).map((ext) => ext.slice(1)) }]
    })
    // The ones no card would play are named here, as they are picked (picks() would pass them over without a word).
    const files: string[] = []
    const big: { name: string; size: number }[] = []
    for (const path of filePaths) {
      const size = (await stat(path).catch(() => null))?.size ?? 0
      if (size > LARGEST) big.push({ name: basename(path), size })
      else files.push(path)
    }
    return { files, big, most: LARGEST }
  })
}
