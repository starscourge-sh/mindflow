import { app, BrowserWindow, globalShortcut, ipcMain, session } from 'electron'
import { spawn, type ChildProcess } from 'child_process'
import { randomUUID } from 'crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'fs'
import { copyFile, mkdir, readFile, rename, rm, stat, writeFile } from 'fs/promises'
import { join } from 'path'

import { changed, database, holdOutside, shutDatabase } from './captures'
import { retireKinds } from './kinds'
import { readTheDays } from './day-moods'
import { dayKey, dayjs, startOfDay } from './dates'
import { plain } from './haligtree'
import { endRunning, type LeftRunning } from './overrun'
import { PDF_PAGES, readUpTo } from './pdf-highlights'
import { addWords, journaled, wordsOf } from './word-count'
import { refuseRun } from './real-folder'
import { moveOldIn } from './old-data'
import type { SandboxLay } from './reading-store'

/**
 * The sandbox: someone else's book, full of examples, kept apart from
 * your notes by its folder alone. It is a second data folder,
 * `<your data>/sandbox/`, opened by starting the app again with `--sandbox`.
 * Everything the app writes (the database, pictures, stickies, the windows'
 * own storage, drafts) lives under the data folder, so moving that one folder
 * before the app is ready moves all of it, and nothing in the running app has
 * to be swapped or cleared. Your notes are never opened by the sandbox.
 *
 * Information only ever goes one way at a time, through a file: your look in
 * (`sandbox/carry.json`, written by your own app before it restarts), and
 * what you caught while practising out (`sandbox-carry-out.json`, written by
 * the sandbox as it leaves, read by your own app when it starts).
 */

/** This run is the sandbox. Only ever set by the restart: a normal launch is always your own notes. */
export const SANDBOX = process.argv.includes('--sandbox')

/** Your own data folder: a test run's, or the one the app has always used. */
export const realRoot = (): string => process.env.HALIGTREE_USER_DATA ?? join(app.getPath('appData'), 'haligtree')
/** The sandbox's folder, inside yours, which never reads it. */
export const sandboxRoot = (): string => join(realRoot(), 'sandbox')

/**
 * Books: more than one Haligtree of your own, each a data folder like the
 * sandbox's. Your first one, "My book", is the folder Haligtree has always used
 * and never moves; every other lives in `<your data>/books/<id>/`. Which
 * books there are, their names and the one last open are kept in
 * `<your data>/books.json`, read here before the app is ready.
 */
/** A book's colour, Arc's way with its spaces: one of the theme's hues for its accent and sidebar, or none for the theme's own. */
/** `ended`: what was running in the book just left and ended with it, for the book now open to say once. */
/** `opened`: when each book was last opened ("default" for My book), so every list of books puts the one you were just in first among the others. */
export type Shelf = { defaultName?: string; defaultColor?: string; /** My book was deleted: it is on no list and never opened. */ defaultGone?: boolean; /** The book being deleted once this run has left it (it was open when asked), and when it was asked: the next run deletes it, if the ask is fresh. */ deleting?: { id: string; at: number } | string; /** The books in the order the person dragged them into (ids, My book as "default"); unset until they first do. */ order?: string[]; last?: string; ended?: LeftRunning & { book: string }; opened?: Record<string, number>; books: { id: string; name: string; createdAt: string; color?: string }[] }
const SHELF = 'books.json'
export const isBookId = (id: unknown): id is string => typeof id === 'string' && /^b-[a-z0-9]{6,24}$/.test(id)
export const bookRoot = (id: string): string => join(realRoot(), 'books', id)
export function readShelf(): Shelf {
  try {
    const shelf = JSON.parse(readFileSync(join(realRoot(), SHELF), 'utf8')) as Shelf
    return { ...shelf, books: Array.isArray(shelf.books) ? shelf.books.filter((one) => isBookId(one?.id) && typeof one.name === 'string') : [] }
  } catch {
    return { books: [] }
  }
}
/** Written whole to a new file, then moved over the old, so a crash never leaves half a list. */
export function writeShelf(shelf: Shelf): void {
  mkdirSync(realRoot(), { recursive: true })
  const temp = join(realRoot(), `${SHELF}.${process.pid}.tmp`)
  writeFileSync(temp, JSON.stringify(shelf, null, 2))
  renameSync(temp, join(realRoot(), SHELF))
}
/** Leaving this book for another (or the sandbox, or back from it): what runs here ends here, and the next one says so. */
export function endHere(): void {
  const ended = endRunning(database())
  writeShelf({ ...readShelf(), ended: ended ? { ...ended, book: SANDBOX ? 'sandbox' : (BOOK ?? 'default') } : undefined })
}
/** The book this run opens: the one asked for by the restart, or the one last open. Null is My book. */
function pickBook(): string | null {
  if (SANDBOX) return null
  const asked = process.argv.find((arg) => arg.startsWith('--book='))?.slice('--book='.length)
  const shelf = readShelf()
  const want = asked ?? shelf.last
  if (isBookId(want) && shelf.books.some((one) => one.id === want)) return want
  // My book deleted: the first of the others opens in its place.
  return shelf.defaultGone ? (shelf.books[0]?.id ?? null) : null
}
// The first launch after the rename brings in the notes from the old folder
// (old-data.ts), before anything reads this one: the book last open is in it.
moveOldIn(app.getPath('appData'), realRoot(), process.env, SANDBOX)
/** This run's book, or null for My book (and for the sandbox). */
export const BOOK = pickBook()
/** Where this run keeps everything. */
/** Where Haligtree's own paintings are written: always the book's own folder now, wherever an older one was. */
/** Haligtree's own paintings taken out of the set: Birch Grove (2 Nov 2026, the user asked). */
const RETIRED_PAINTINGS = ['birch-grove.webp']

export const packFolder = (): string => (SANDBOX ? join(sandboxRoot(), 'Sandbox scenery') : join(dataRoot(), 'Scenery'))
/**
 * Whether a chosen folder is Haligtree's own paintings (any copy of them, under this app's support folder, by its
 * old name or new), not a folder of the user's own. A book renamed, moved or carried over kept the path of an old
 * copy, which never got the paintings added since; it is read as the pack wherever it was. The example book's own
 * folder ("Sandbox scenery", a name only Haligtree gives) is its pack wherever the book was copied from.
 */
export const isPack = (folder: string): boolean => /\/Application Support\/(haligtree|mindflow|vigil)\/.*\/?(Scenery|Sandbox scenery)$/i.test(folder) || /\/Sandbox scenery$/.test(folder)
export const dataRoot = (): string => (SANDBOX ? sandboxRoot() : BOOK ? bookRoot(BOOK) : realRoot())
/** A test run or the sandbox: no iCloud, no login item, no copies anywhere else. */
/**
 * Where a picture copied from another of your books (or the sandbox) still is: every store but this one's, which
 * already said it has none. Stored by the hash of their bytes, so a file of that name anywhere is the same picture.
 * Notes copied from the sandbox and pasted into a book of yours said "A picture isn't here": its file was only in
 * the sandbox's store (the user's 48bff0c1).
 */
export function assetElsewhere(name: string): string | null {
  let books: string[] = []
  try {
    books = readShelf().books.map((one) => bookRoot(one.id))
  } catch {
    // No shelf: your own folder and the sandbox's.
  }
  const here = dataRoot()
  for (const root of [realRoot(), sandboxRoot(), ...books]) {
    if (root === here) continue
    const file = join(root, 'assets', name)
    if (existsSync(file)) return file
  }
  return null
}
export const apart = (): boolean => SANDBOX || !!process.env.HALIGTREE_USER_DATA

const CARRY = 'carry.json'
const OUT = 'sandbox-carry-out.json'

/**
 * Point the app at its data folder, before it is ready. A reset clears the
 * sandbox's folder here, while nothing has it open, keeping only the look
 * that was carried in. Gives back whether this run holds the one-copy lock
 * (always, for a test run), taken on your own folder so a normal launch while
 * the sandbox runs comes to the sandbox rather than starting a second Haligtree.
 */
export function useDataFolder(): boolean {
  // A test run never opens your real data folder (real-folder.ts says why).
  const refused = refuseRun(process.env, app.getPath('appData'))
  if (refused) {
    console.error(`Refused to start: ${refused}`)
    process.exit(1)
  }
  if (SANDBOX && process.argv.includes('--sandbox-reset')) {
    let carried: string | null = null
    try {
      carried = readFileSync(join(sandboxRoot(), CARRY), 'utf8')
    } catch {
      // Nothing was carried in.
    }
    // The run before is still up (its window shows until this one's does) and
    // still writes into the folder, so deleting it in place can fail half
    // done ("Directory not empty"). Moved aside in one step, it is gone from
    // this run's way at once; the moved copy is deleted after, and any left
    // by an earlier reset with it.
    const gone = `${sandboxRoot()}-gone-${Date.now()}`
    try {
      renameSync(sandboxRoot(), gone)
    } catch {
      // No sandbox yet, or it could not move: deleted where it is.
      rmSync(sandboxRoot(), { recursive: true, force: true, maxRetries: 10, retryDelay: 100 })
    }
    for (const old of readdirSync(realRoot()).filter((name) => name.startsWith('sandbox-gone-'))) {
      try {
        rmSync(join(realRoot(), old), { recursive: true, force: true, maxRetries: 10, retryDelay: 100 })
      } catch {
        // Still in use by the run before: the next reset takes it.
      }
    }
    if (carried) {
      mkdirSync(sandboxRoot(), { recursive: true })
      writeFileSync(join(sandboxRoot(), CARRY), carried)
    }
  }
  app.setPath('userData', realRoot())
  const locked = !!process.env.HALIGTREE_USER_DATA || app.requestSingleInstanceLock()
  app.setPath('userData', dataRoot())
  // A run with a data folder of its own (a test run's, or the sandbox's) keeps its logs (a freeze log, with what the
  // main process had in hand) inside that folder: never written among your own in ~/Library/Logs.
  if (process.env.HALIGTREE_USER_DATA || SANDBOX) app.setAppLogsPath(join(dataRoot(), 'logs'))
  return locked
}

let relaunched = false

/**
 * Start again, into the sandbox or back to your notes, without a gap: this run
 * lets go of what only one Haligtree may hold (the menu bar icon, the keys, the
 * one-copy lock) but keeps its windows up, showing the moment,
 * until the new run says its main window is on screen. Only then does this
 * one go, so the main window is never simply gone for a while.
 */
export function relaunch(into: 'sandbox' | 'real' | { book: string }, reset = false): void {
  // Once a run: asked twice in the moment before it goes (two clicks, two windows), it would start two runs, each with the book's stickies up.
  if (relaunched) return
  relaunched = true
  const to: Target = typeof into === 'object' ? `book:${into.book}` : into === 'real' ? 'real' : reset ? 'reset' : 'sandbox'
  release()
  // Handed over by the dev runner: tell it which book is next. When that runner has gone (its channel closed, as when
  // the dev command was stopped), say so and start the next book here instead of throwing ERR_IPC_CHANNEL_CLOSED.
  // Gone between the check and the send, it is the same: the next book starts here.
  if (HANDED && process.connected) return void process.send?.({ next: to }, (error: Error | null) => error && (console.warn(`[haligtree] the dev runner could not be told, so the next book starts from here: ${error.message}`), start(to)))
  if (HANDED) console.warn('[haligtree] the dev runner has gone, so the next book starts from here')
  if (DEV) return start(to)
  const marker = arrival()
  // Under test it stays in the test's own process group, so the run's clean-up stops it with everything else: detached,
  // a reset's new copy outlived its test by 17 hours (15 Dec, the site's seed run). For a person it is detached, to
  // outlive this run.
  spawn(process.execPath, argsFor(to), { detached: !process.env.HALIGTREE_QA_AWAY, stdio: 'ignore', env: { ...process.env, HALIGTREE_ARRIVAL: marker } }).unref()
  // app.exit skips will-quit, so the book left is shut here: no -wal left beside it.
  whenArrived(marker, () => (shutDatabase(), app.exit(0)))
}

/**
 * Start again at once, without closing anything first (a restore, whose
 * database is already shut). Packaged, the app simply starts itself again.
 */
export function restartNow(): void {
  if (!DEV) {
    app.relaunch()
    shutDatabase()
    app.exit(0)
  } else if (HANDED && process.connected) app.exit(CODES.real)
  // The dev runner gone (the dev command stopped), exiting would leave nothing to start the book again: it starts here.
  else {
    for (const win of BrowserWindow.getAllWindows()) if (!win.isDestroyed()) win.destroy()
    release()
    start('real')
  }
}

/*
 * Under `electron-vite dev` the dev server ends the moment the first app
 * process ends, and a new one would find no pages to load. So in dev the first
 * process stays alive and starts each run itself (see `start`); a run started
 * that way asks it for the next one instead of starting it.
 */
type Target = 'real' | 'sandbox' | 'reset' | `book:${string}`
const DEV = !app.isPackaged && !!process.env.ELECTRON_RENDERER_URL
const HANDED = process.env.HALIGTREE_DEV_RELAUNCHED === '1'
const CODES: Record<'real' | 'sandbox' | 'reset', number> = { real: 75, sandbox: 76, reset: 77 }
const letGo: (() => void)[] = []
/** Something only the app itself holds (the menu bar icon), let go of before a dev restart. */
export const onHandOff = (run: () => void): void => void letGo.push(run)

function argsFor(to: Target): string[] {
  const base = process.argv.slice(1).filter((arg) => !arg.startsWith('--sandbox') && !arg.startsWith('--book=') && arg !== '--show-home')
  // A book by name; Back to my notes, with none, opens the book last open.
  if (to.startsWith('book:')) return [...base, '--show-home', `--book=${to.slice(5)}`]
  return [...base, '--show-home', ...(to === 'real' ? [] : ['--sandbox', ...(to === 'reset' ? ['--sandbox-reset'] : [])])]
}

/**
 * The database is shut and this run is only waiting to end: its own timers
 * (the menu bar, reminders, beacons) may still fire once or twice and find
 * no database. Those are let go quietly, never shown as an error box.
 */
export function windingDown(): void {
  process.on('uncaughtException', (error) => {
    if (/database is not open/.test(String(error?.message))) return
    console.error(error)
  })
}

/** Let go of everything only one Haligtree may hold, keeping the windows. */
let released = false
/**
 * This run has handed the desktop to the next (the sandbox, your notes or
 * another book): its own book's stickies, cards and notifications may no
 * longer come out, even though its clocks still tick until it ends (and, in
 * development, the first run never ends).
 */
export const handedOff = (): boolean => released
function release(): void {
  if (released) return
  released = true
  for (const run of letGo) run()
  // What the windows keep in their own storage (the box's draft) is written to disk now, not at the end.
  session.defaultSession?.flushStorageData()
  globalShortcut.unregisterAll()
  windingDown()
  // Its database stays open until it ends: the windows still up may ask it
  // for a list, and the new run works in a folder of its own (a reset clears
  // the sandbox's files, which this run's open copy does not mind).
  app.releaseSingleInstanceLock()
}

/** A fresh file for a new run to write once its main window shows. */
const arrival = (): string => join(app.getPath('temp'), `haligtree-arrived-${randomUUID()}`)
/** Called by a run started this way, once its main window is on screen. */
export function arrived(): void {
  const file = process.env.HALIGTREE_ARRIVAL
  if (!file) return
  delete process.env.HALIGTREE_ARRIVAL
  try {
    writeFileSync(file, '')
  } catch {
    // The run before gives up waiting on its own.
  }
}
/** Once the new run is up (or after fifteen seconds, whatever happened: a development run may take nine to draw), then. */
function whenArrived(file: string, then: () => void): void {
  const start = Date.now()
  const look = setInterval(() => {
    if (!existsSync(file) && Date.now() - start < 15_000) return
    clearInterval(look)
    rmSync(file, { force: true })
    then()
  }, 80)
}

/**
 * The dev process's runs, one after another. Each asks for the next by
 * message; the next starts while it is still up, and it is ended once the
 * next has its window on screen. A run that simply ends ends this process.
 */
let current: ChildProcess | null = null
function start(to: Target): void {
  console.log(`[haligtree] dev restart: ${to}`)
  const before = current
  const marker = arrival()
  // The waiting process keeps its debugging ports; the new run must not ask for them again.
  const args = argsFor(to).filter((arg) => !/^--(inspect|remote-debugging-port)/.test(arg))
  const run = spawn(process.execPath, args, { stdio: ['inherit', 'inherit', 'inherit', 'ipc'], env: { ...process.env, HALIGTREE_DEV_RELAUNCHED: '1', HALIGTREE_ARRIVAL: marker } })
  current = run
  // The run waiting behind it has no windows: out of the Dock, so one app shows, not two.
  if (process.platform === 'darwin') app.dock?.hide()
  run.on('message', (message: { next?: Target }) => message?.next && start(message.next))
  run.on('exit', (status) => {
    if (current !== run) return
    // Ended asking for a restart by its code (a restore), or for good.
    const next = (Object.keys(CODES) as (keyof typeof CODES)[]).find((one) => CODES[one] === status)
    if (next) start(next)
    else app.exit(status ?? 0)
  })
  whenArrived(marker, () => {
    if (before) before.kill()
    // The first time, the windows going are this process's own.
    else for (const win of BrowserWindow.getAllWindows()) if (!win.isDestroyed()) win.destroy()
  })
}

const read = <T>(path: string, fallback: T): T => {
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as T
  } catch {
    return fallback
  }
}
/**
 * The sandbox opened to play the welcome (lib/onboarding.ts tryWelcome: Settings' “Show it”, ⌘K's “Show the welcome in
 * the sandbox”): its main window is made see-through from the start, so the welcome arrives out of the desktop from it,
 * once, never a window of its own first and then one made in its place (index.ts makeHome).
 */
export const carriesWelcome = (): boolean => SANDBOX && !!read<{ welcome?: unknown } | null>(join(sandboxRoot(), CARRY), null)?.welcome
/** The style of bar this run's book draws, for the window's first frame: its own, or the one carried in for a book not yet set out. */
export const barsHere = (): string => {
  const own = setting('progressBars')
  const carried = read<{ settings?: { progressBars?: string } } | null>(join(dataRoot(), CARRY), null)
  return String(own ?? carried?.settings?.progressBars ?? 'line')
}
const setting = (key: string): unknown => {
  const row = database().prepare('select value from settings where key = ?').get(key) as { value: string } | undefined
  try {
    return row ? JSON.parse(row.value) : undefined
  } catch {
    return undefined
  }
}
const isIso = (value: unknown): value is string => typeof value === 'string' && !Number.isNaN(Date.parse(value)) && /^\d{4}-\d\d-\d\d/.test(value)

/** What a sandbox capture carries home: its words as they are, and what kind it was. */
type Carried = { body: unknown; kind: string; capturedAt: string; title: string; attribution: string | null; private: number }

/** One move of a date into the past, from the fixed list the seed may ask for. */
type Age =
  | { glossAt: string; id: string }
  | { done: string; at: string }
  | { reviewedAt: string; itemId: string; nth: number }
  | { dueAt: string; gemId: string }
  | { createdAt: string; gemId: string }
  | { exitedAt: string; captureId: string }
  | { openedAt: string }
  | { usedAt: string; captureId: string }
  | { closedAt: string; gemId: string }
  | { sessionAt: string; endedAt: string; taskId: string; pausedMs?: number; plannedMs?: number | null; abandoned?: boolean; recap?: string; blocked?: Record<string, number> }
  | { breakAt: string; ms: number }

/** This run began setting the examples out; and whether it has asked to start over because a seed was cut short. */
let seedClaimed = false
let resetting = false

/** The look a book keeps in its windows' own storage: its theme, the themes imported into it, and its style. */
const LOOK = ['theme', 'custom-themes', 'style'] as const
/**
 * Leaving the sandbox: the look you came in with (carried in, `sandbox/carry.json`) is handed to the book you go back
 * to, which wears it as it opens (books.ts `carried`, the main window's useCarried), as a book switched to wears yours.
 * The sandbox wears its own theme (Paper, or one picked there), and that one stayed on in your book after "Back to my
 * notes" (the owner, 9 Dec: "when i go back to my notes from sandbox, sandbox's theme is maintained").
 */
async function lookBack(): Promise<void> {
  const carry = read<{ local?: Record<string, string> } | null>(join(sandboxRoot(), CARRY), null)
  const look = Object.fromEntries(LOOK.filter((key) => typeof carry?.local?.[key] === 'string').map((key) => [key, carry!.local![key]]))
  // A plain look (nothing chosen) is the default theme: said outright, so no theme worn in the sandbox is left on.
  const local = { theme: 'paper', ...look }
  // The book the next run opens (pickBook): the one asked for from the sandbox, else the last open, else My book.
  const shelf = readShelf()
  const id = isBookId(shelf.last) && shelf.books.some((one) => one.id === shelf.last) ? shelf.last : shelf.defaultGone ? shelf.books[0]?.id : null
  const folder = id ? bookRoot(id) : realRoot()
  const file = join(folder, CARRY)
  // Anything already waiting for that book keeps its settings; the look is the one you came in with.
  const waiting = read<{ local?: Record<string, string>; settings?: Record<string, unknown> } | null>(file, null)
  try {
    await mkdir(folder, { recursive: true })
    await writeFile(file, JSON.stringify({ ...(waiting ?? {}), local: { ...(waiting?.local ?? {}), ...local } }))
  } catch (error) {
    // Not handed back: your book opens with whatever look its windows kept.
    console.warn(`[haligtree] your look could not be handed back from the sandbox: ${(error as Error).message}`)
  }
}

export function registerSandbox(): void {
  const handle = (channel: string, run: (...args: never[]) => unknown): void =>
    void ipcMain.handle(`haligtree:sandbox:${channel}`, (_event, ...args) => run(...(args as never[])))

  handle('state', () => ({
    on: SANDBOX,
    seeded: SANDBOX && !!setting('sandboxSeededOn'),
    seededOn: SANDBOX ? ((setting('sandboxSeededOn') as string | undefined) ?? null) : null
  }))

  // In the sandbox: the look carried in from your own app, to wear on its first start.
  handle('carry', () => (SANDBOX ? read<Record<string, unknown> | null>(join(sandboxRoot(), CARRY), null) : null))

  // From your own app: your look written down for the sandbox, then the restart.
  // The sandbox's folder is only written here, never read by your app.
  handle('enter', async (carry: unknown) => {
    if (SANDBOX) return false
    await mkdir(sandboxRoot(), { recursive: true })
    if (carry && typeof carry === 'object') await writeFile(join(sandboxRoot(), CARRY), JSON.stringify(carry))
    endHere()
    setTimeout(() => relaunch('sandbox'), 60)
    return true
  })

  // From the sandbox: anything caught for real while practising is written
  // down for your app to offer, then back to your notes.
  handle('leave', async () => {
    if (!SANDBOX) return false
    const since = setting('sandboxSeededAt')
    const rows = isIso(since)
      ? (database().prepare("select body, kind, captured_at as capturedAt, title, attribution, private from captures where captured_at > ? and status != 'discarded' and coalesce(source, '') = '' order by captured_at").all(since) as Carried[])
      : []
    const mine = rows.map((row) => ({ ...row, body: JSON.parse(String(row.body ?? 'null')) }))
    if (mine.length) {
      // Added to any not yet brought home from an earlier visit.
      const earlier = read<Carried[]>(join(realRoot(), OUT), [])
      const known = new Set(earlier.map((one) => `${one.capturedAt}|${JSON.stringify(one.body)}`))
      const all = [...earlier, ...mine.filter((one) => !known.has(`${one.capturedAt}|${JSON.stringify(one.body)}`))]
      await writeFile(join(realRoot(), OUT), JSON.stringify(all))
    }
    await lookBack()
    endHere()
    setTimeout(() => relaunch('real'), 60)
    return mine.length
  })

  handle('reset', () => {
    if (!SANDBOX) return false
    setTimeout(() => relaunch('sandbox', true), 60)
    return true
  })

  // The seed is finished: the sandbox is set out, and anything caught from now on is yours.
  // Asked once, just before the examples go in: whether to set them out now.
  // A seed already begun and never finished (the window reloaded, as a dev
  // build's hot reload does, or Haligtree quit midway) left half a book, and
  // seeding again over it made two of everything (two of Dune's goal cards on
  // the desktop): the sandbox is cleared and set out again instead.
  handle('laying', (on: boolean) => holdOutside(SANDBOX && on))
  handle('local-library', () => localLibrary())
  handle('reading', (lay: SandboxLay[]) => layReading(lay))

  handle('seed:claim', () => {
    if (!SANDBOX || setting('sandboxSeededOn')) return 'seeded'
    if (seedClaimed || setting('sandboxSeedBegun')) {
      if (!resetting) (resetting = true, setTimeout(() => relaunch('sandbox', true), 60))
      return 'reset'
    }
    seedClaimed = true
    database().prepare('insert or replace into settings (key, value) values (?, ?)').run('sandboxSeedBegun', JSON.stringify(new Date().toISOString()))
    return 'go'
  })

  handle('seeded', () => {
    if (!SANDBOX) return false
    const put = database().prepare('insert or replace into settings (key, value) values (?, ?)')
    put.run('sandboxSeededOn', JSON.stringify(dayKey()))
    put.run('sandboxSeededAt', JSON.stringify(new Date().toISOString()))
    // Past the Feed's goal already: its real page, with no "ready" moment.
    put.run('readyShown', JSON.stringify(['feed']))
    // The book's owner kept a few favourite tags, so the sidebar shows what one looks like; a new book has none.
    put.run('sideTags', JSON.stringify(['learn-haligtree', 'reading', 'renaissance', 'history', 'greek-myth']))
    // The book's owner wrote before you came, though: a few weeks of their
    // writing days, all before today, so Stats' Writing reads lived in and
    // today's count is only what you write here. Only in the sandbox's own file.
    try {
      const db = database()
      const notes = (db.prepare("select id, body from captures where kind = 'note' and status != 'discarded' and length(coalesce(body, '')) > 200 order by captured_at desc limit 6").all() as { id: string; body: string }[])
        .map((one) => ({ id: one.id, words: wordsOf(plain(JSON.parse(one.body))).map(({ word }) => word) }))
      if (notes.length) {
        // So many of a note's own words, from the start again when it runs out.
        const put = (ago: number, note: (typeof notes)[number], words: number): void =>
          addWords(db, { at: dayjs().subtract(ago, 'day').toDate(), id: note.id, kind: 'capture', typed: Array.from({ length: words }, (_, at) => note.words[(ago * 31 + at) % note.words.length]).join(' ') })
        for (let ago = 1; ago <= 28; ago++) {
          // Most days, not every day: a rest now and then, and a run of a few without.
          if (ago % 5 === 3 || (ago >= 16 && ago <= 18)) continue
          const words = 90 + ((ago * 137) % 520)
          const first = notes[ago % notes.length]
          put(ago, first, Math.round(words * 0.7))
          put(ago, notes[(ago + 2) % notes.length], words - Math.round(words * 0.7))
        }
      }
      // Their journal, most nights before bed and now and then with the morning's coffee.
      const pages = db.prepare('select day from day_pages where day < ? order by day').all(dayKey()) as { day: string }[]
      pages.forEach(({ day }, i) => journaled(db, dayjs(day).hour([21, 22, 21, 7][i % 4]).toDate()))
    } catch {
      // Not counted yet.
    }
    // The example Journal days' moods, asked of the Mac's own model now they are all laid down (day-moods.ts): in the
    // background, never held up for. A test run asks only when it stands the model in (HALIGTREE_QA_CAPS) or says so (HALIGTREE_QA_REAL_MOODS), so no probe waits on a real one unasked.
    if (!process.env.HALIGTREE_QA_AWAY || process.env.HALIGTREE_QA_CAPS || process.env.HALIGTREE_QA_REAL_MOODS) void readTheDays()
    changed()
    return true
  })

  // The one write the app has nowhere else: a few dates moved into the past,
  // so the examples look lived in. Only in the sandbox, only these moves.
  handle('age', (moves: unknown) => {
    if (!SANDBOX || !Array.isArray(moves)) return 0
    const db = database()
    let done = 0
    for (const move of moves as Age[]) {
      if ('glossAt' in move && isIso(move.glossAt)) done += Number(db.prepare('update glosses set created_at = ? where id = ?').run(move.glossAt, String(move.id)).changes)
      else if ('done' in move && isIso(move.at)) done += Number(db.prepare('insert into task_done (task_id, done_at) select id, ? from tasks where id = ?').run(move.at, String(move.done)).changes)
      else if ('reviewedAt' in move && isIso(move.reviewedAt)) {
        const row = db.prepare('select rowid from review_log where item_id = ? order by reviewed_at, rowid limit 1 offset ?').get(String(move.itemId), Math.max(0, Number(move.nth) || 0)) as { rowid: number } | undefined
        if (row) done += Number(db.prepare('update review_log set reviewed_at = ? where rowid = ?').run(move.reviewedAt, row.rowid).changes)
      } else if ('dueAt' in move && isIso(move.dueAt)) done += Number(db.prepare('update nuggets set due_at = ? where id = ?').run(move.dueAt, String(move.gemId)).changes)
      // A note (a gem among them: marked then too), or a goal or card: made then, and last written then.
      else if ('createdAt' in move && isIso(move.createdAt)) done += Number(db.prepare('update nuggets set created_at = ?, updated_at = ? where id = ?').run(move.createdAt, move.createdAt, String(move.gemId)).changes)
        + Number(db.prepare(`update captures set captured_at = ?1, edited_at = case when edited_at is null then null else ?1 end,
            remembered_at = case when remembered_at is null then null else ?1 end where id = ?2`).run(move.createdAt, String(move.gemId)).changes)
      // Left the Inbox then, and so first used by then too, not on the day the seed ran.
      else if ('exitedAt' in move && isIso(move.exitedAt)) done += Number(db.prepare('update captures set exited_at = ?, first_used_at = min(coalesce(first_used_at, ?), ?) where id = ?').run(move.exitedAt, move.exitedAt, move.exitedAt, String(move.captureId)).changes)
      // First opened or acted on then: what Stats' time to first use reads.
      else if ('usedAt' in move && isIso(move.usedAt)) done += Number(db.prepare('update captures set first_used_at = ? where id = ?').run(move.usedAt, String(move.captureId)).changes)
      // A day the app was opened, for Stats' days-opened squares: a row added, never one changed.
      else if ('openedAt' in move && isIso(move.openedAt)) done += Number(db.prepare("insert into app_opens (opened_at, surface) values (?, 'home')").run(move.openedAt).changes)
      // A question (a note) or a goal settled some while ago: only one already closed.
      else if ('closedAt' in move && isIso(move.closedAt)) done += Number(db.prepare('update captures set closed_at = ? where id = ? and closed_at is not null').run(move.closedAt, String(move.gemId)).changes)
        + Number(db.prepare('update nuggets set closed_at = ? where id = ? and closed_at is not null').run(move.closedAt, String(move.gemId)).changes)
      // A focus session worked some while ago, for a task's numbers and Stats': a row added, on a task that is there.
      else if ('sessionAt' in move && isIso(move.sessionAt) && isIso(move.endedAt)) {
        const id = randomUUID()
        const added = Number(db.prepare('insert into sessions (id, task_id, started_at, ended_at, recap, paused_ms, planned_ms, abandoned_at) select ?, id, ?, ?, ?, ?, ?, ? from tasks where id = ?')
          .run(id, move.sessionAt, move.endedAt, move.recap || null, Math.max(0, Number(move.pausedMs) || 0), Number(move.plannedMs) || null, move.abandoned ? move.endedAt : null, String(move.taskId)).changes)
        done += added
        // The sites it sent away, and how often, as a session's own blocking keeps them (site-block.ts).
        if (added && move.blocked && typeof move.blocked === 'object')
          for (const [site, count] of Object.entries(move.blocked))
            if (typeof site === 'string' && site && Number(count) > 0) db.prepare('insert into session_blocks (session_id, site, count) values (?, ?, ?)').run(id, site, Math.round(Number(count)))
      }
      // A break taken between them.
      else if ('breakAt' in move && isIso(move.breakAt)) done += Number(db.prepare('insert into focus_breaks (at, ms) values (?, ?)').run(move.breakAt, Math.max(0, Number(move.ms) || 0)).changes)
    }
    changed()
    return done
  })

  // The bundled landscapes, written into the sandbox's own folder for
  // Scenery to read like any folder of yours. Only plain names, only webp.
  // Haligtree's own landscapes, written where this run keeps its things: the
  // sandbox's, or yours on a first start with no folder of your own chosen.
  handle('scenery', async (files: unknown) => {
    if (!Array.isArray(files)) return ''
    const folder = packFolder()
    await mkdir(folder, { recursive: true })
    for (const file of files as { name: unknown; bytes: unknown }[]) {
      if (typeof file?.name !== 'string' || !/^[a-z-]+\.webp$/.test(file.name) || !(file.bytes instanceof Uint8Array)) continue
      // Written once: on later starts only a painting not there yet is added.
      if ((await stat(join(folder, file.name)).catch(() => null))?.size === file.bytes.length) continue
      await writeFile(join(folder, file.name), file.bytes)
    }
    // Paintings no longer shipped leave the folder too, or a book set up before keeps showing them.
    for (const gone of RETIRED_PAINTINGS) await rm(join(folder, gone), { force: true })
    return folder
  })

  // In your own app: what was caught in the sandbox, waiting to be brought home.
  handle('carried', () => {
    if (SANDBOX) return []
    return read<Carried[]>(join(realRoot(), OUT), []).map((one) => ({ title: one.title, kind: one.kind, capturedAt: one.capturedAt }))
  })
  // Brought in as captures of your own, kept as they were written and when;
  // their pictures copied over from the sandbox's store. Or left: either way
  // the file goes.
  handle('carried:take', async (bring: unknown) => {
    if (SANDBOX) return 0
    const file = join(realRoot(), OUT)
    const all = read<Carried[]>(file, [])
    let made = 0
    if (bring === true) {
      const db = database()
      for (const one of all) {
        const body = JSON.stringify(one.body ?? null)
        for (const [, name] of body.matchAll(/haligtree:\/\/assets\/([a-f0-9]{64}\.[a-z0-9]+)/g)) {
          const from = join(sandboxRoot(), 'assets', name)
          // Into whichever book you came back to.
          const to = join(dataRoot(), 'assets', name)
          if (existsSync(from) && !existsSync(to)) await mkdir(join(dataRoot(), 'assets'), { recursive: true }).then(() => copyFile(from, `${to}.part`)).then(() => rename(`${to}.part`, to)).catch(() => undefined)
        }
        db.prepare(`insert into captures (id, number, title, kind, body, captured_at, source, private, attribution)
          values (?, (select coalesce(max(number), 0) + 1 from captures), ?, ?, ?, ?, '', ?, ?)`)
          .run(randomUUID(), one.title ?? '', String(one.kind || 'note'), body, isIso(one.capturedAt) ? one.capturedAt : new Date().toISOString(), one.private ? 1 : 0, one.attribution ?? null)
        made++
      }
      // Carried by an older Haligtree, a bit, an excerpt or a book: what it is now.
      if (made) (retireKinds(db), changed())
    }
    await rm(file, { force: true })
    return made
  })
}

/**
 * A development build's sandbox only: a few books from `~/Documents/books` and
 * paintings from `~/Documents/img`, put into Files the way a file dropped on
 * Files goes in, so the shelf, covers and Continue reading look lived in.
 * These are the developer's own copies and never ship: a packaged app, or a
 * Mac without the folders, skips this and the bundled examples stand alone.
 */
const LOCAL_BOOKS: [match: RegExp, title: string, read?: number][] = [
  [/^9 - The Philosophy Book/, 'The Philosophy Book, DK', 142],
  [/^2 - The Math Book/, 'The Math Book, DK', 88],
  [/^7 - The Mythology Book/, 'The Mythology Book, DK'],
  [/^5 - The Astronomy Book/, 'The Astronomy Book, DK'],
  [/^17 - Frankenstein/, 'Frankenstein, Mary Shelley', 61],
  [/^18 - The Picture of Dorian Gray/, 'The Picture of Dorian Gray, Oscar Wilde'],
  [/^19 - Pride And Prejudice/, 'Pride and Prejudice, Jane Austen'],
  [/^20 - Carl Sagan/, 'The Demon-Haunted World, Carl Sagan and Ann Druyan', 37],
  [/^25 - Stephen Hawking/, 'A Brief History of Time, Stephen Hawking'],
  [/^Cosmos/, 'Cosmos, Carl Sagan'],
  [/^1984 The Graphic Novel/, 'Nineteen Eighty-Four, the graphic novel'],
  [/^12 - Beyond Good and Evil/, 'Beyond Good and Evil, Friedrich Nietzsche']
]
// Added in this order, so the last (Leonardo) leads Files' "Recent".
const LOCAL_PAINTINGS: [file: string, name: string][] = [
  ["Joseph_Karl_Stieler's_Beethoven_mit_dem_Manuskript_der_Missa_solemnis.jpg", 'Joseph Karl Stieler, Beethoven.jpg'],
  ['Jeune_Orpheline_au_cimetière_-_Eugène_Delacroix_-_Muse_du_Louvre_Peintures_RF_1652_-_photo_2.jpg', 'Eugène Delacroix, Orphan Girl at the Cemetery.jpg'],
  ['matthias-stom-the-judgment-of-solomon-70-15-museum-of-fine-arts-illustration-original.jpeg', 'Matthias Stom, The Judgment of Solomon.jpg'],
  ['-c4.jpg', 'Thomas Cole, The Voyage of Life, Youth.jpg'],
  ['-c3.jpg', 'John William Waterhouse, Hylas and the Nymphs.jpg'],
  ['Skull_with_a_Burning_Cigarette.jpg', 'Vincent van Gogh, Skull with a Burning Cigarette.jpg'],
  ['301510rgsdl.jpg', 'Alexandre Cabanel, The Fallen Angel.jpg'],
  ['Hugues_Merle_-_The_Lunatic_-_Arnot_Art_Museum.jpg', 'Hugues Merle, The Lunatic.jpg'],
  ['Leonardo_da_Vinci_-_Portrait_of_a_Musician_-_Pinacoteca_Ambrosiana.jpg', 'Leonardo da Vinci, Portrait of a Musician.jpg'],
  ['Leonardo_da_Vinci_-_Saint_John_the_Baptist_C2RMF_retouched.jpg', 'Leonardo da Vinci, Saint John the Baptist.jpg']
]

/**
 * The sandbox's reading shelf (src/renderer/src/lib/sandbox-reading.ts made the files and put them in Files): what each
 * says it is (title, author, cover, where the person is in it, how long ago they read it) and what the person keeps about it
 * (genre, year, original title, collections, a want-to-read mark). Only the sandbox ever lays this.
 */
async function layReading(lay: SandboxLay[]): Promise<number> {
  if (!SANDBOX || !Array.isArray(lay)) return 0
  // Asked for here, as media and pictures are: the reader's own module is not loaded by this one at start.
  const { assetsDir } = await import('./pictures')
  const { reading } = await import('./reading-shelf')
  const db = database()
  const keeping = reading()
  const collections = new Map<string, string>()
  let laid = 0
  for (const one of lay) {
    const hash = /assets\/([a-f0-9]{64})\.(?:pdf|epub)$/.exec(String(one?.src))?.[1]
    if (!hash) continue
    db.prepare('insert or replace into pdf_titles (src, title) values (?, ?)').run(one.src, one.title)
    // Its cover kept as the reader keeps one, beside the file; a book with none is a row with no file, drawn as a bound book.
    const file = one.cover ? `${hash}.cover.jpg` : ''
    if (one.cover) await writeFile(join(assetsDir(), file), one.cover)
    db.prepare('insert or replace into pdf_covers (src, file, author, pages) values (?, ?, ?, ?)').run(one.src, file, one.author, one.pages)
    if (one.page && one.pages) {
      db.prepare('insert or replace into pdf_reading (src, page, pages, read_at) values (?, ?, ?, ?)').run(one.src, one.page, one.pages, new Date(Date.now() - (one.ago ?? 0) * 86_400_000).toISOString())
      // Read a little most days for a fortnight before, so a pace is there for the books still in hand.
      for (const back of [12, 8, 5, 2, 0])
        readUpTo(one.src, Math.max(1, Math.round(one.page * (1 - back / 16))), dayKey(startOfDay(-(one.ago ?? 0) - back)))
    }
    if (one.want) keeping.setStatus(one.src, 'want')
    else if (one.said) keeping.setStatus(one.src, one.said)
    keeping.setGenre(one.src, one.genre)
    keeping.setDetails(one.src, { year: one.year, originalTitle: one.originalTitle })
    for (const name of one.collections) {
      const id = collections.get(name) ?? keeping.createCollection(name)
      if (!id) continue
      collections.set(name, id)
      keeping.addToCollection(id, one.src)
    }
    laid++
  }
  if (laid) changed()
  return laid
}

/** How many pages a PDF says it has: the largest count in its page tree, or none when it is packed too tightly to read. */
async function pageCount(path: string): Promise<number | null> {
  const text = (await readFile(path)).toString('latin1')
  let most = 0
  for (const one of text.matchAll(/\/Type\s*\/Pages\b[^>]*?\/Count\s+(\d+)|\/Count\s+(\d+)[^>]*?\/Type\s*\/Pages\b/g)) most = Math.max(most, Number(one[1] ?? one[2]))
  return most || null
}

async function localLibrary(): Promise<{ books: number; paintings: number }> {
  // Probes run in a folder of their own and stay quick and alike on every Mac: they skip it unless they ask (HALIGTREE_QA_LIBRARY=1).
  const probe = !!process.env.HALIGTREE_USER_DATA && process.env.HALIGTREE_QA_LIBRARY !== '1'
  if (!SANDBOX || app.isPackaged || probe) return { books: 0, paintings: 0 }
  const shelf = join(app.getPath('home'), 'Documents', 'books')
  const gallery = join(app.getPath('home'), 'Documents', 'img')
  const { addMedia } = await import('./media')
  const db = database()
  let books = 0
  if (existsSync(shelf)) {
    const names = readdirSync(shelf)
    const found = LOCAL_BOOKS.flatMap(([match, title, read]) => {
      const name = names.find((one) => match.test(one) && one.endsWith('.pdf'))
      return name ? [{ path: join(shelf, name), name, title, read }] : []
    })
    const result = await addMedia(found.map(({ path, title }) => ({ path, name: `${title}.pdf` })))
    db.exec('create table if not exists pdf_titles (src text primary key, title text not null)')
    db.exec('create table if not exists pdf_reading (src text primary key, page integer not null, pages integer not null, read_at text not null)')
    db.exec(PDF_PAGES)
    for (const one of result.added) {
      const book = found.find(({ title }) => `${title}.pdf` === one.name)
      if (!book) continue
      db.prepare('insert or replace into pdf_titles (src, title) values (?, ?)').run(one.src, book.title)
      const pages = book.read ? await pageCount(book.path) : null
      // Read a little most days for a fortnight, so Continue reading and its pace have something to show.
      if (book.read && pages && pages > book.read) {
        db.prepare('insert or replace into pdf_reading (src, page, pages, read_at) values (?, ?, ?, ?)').run(one.src, book.read, pages, new Date(Date.now() - books * 5 * 3600_000).toISOString())
        for (const back of [12, 8, 5, 2, 0])
          readUpTo(one.src, Math.round(book.read * (1 - back / 16)), dayKey(startOfDay(-back)))
      }
      books++
    }
  }
  let paintings = 0
  if (existsSync(gallery)) {
    const items = (await Promise.all(LOCAL_PAINTINGS.map(async ([file, name]) => {
      const bytes = await readFile(join(gallery, file)).catch(() => null)
      return bytes ? [{ name, bytes: new Uint8Array(bytes) }] : []
    }))).flat()
    paintings = (await addMedia(items)).added.length
  }
  if (books || paintings) changed()
  return { books, paintings }
}

