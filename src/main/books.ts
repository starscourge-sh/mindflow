import { pathToFileURL } from 'node:url'
import { app, BrowserWindow, dialog, ipcMain } from 'electron'
import { randomBytes, randomUUID } from 'crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'fs'
import { copyFile, cp, mkdir, readdir, readFile, rename, rm, writeFile } from 'fs/promises'
import { keepNewest } from './keep-days'
import { DatabaseSync } from 'node:sqlite'
import { Worker } from 'node:worker_threads'
import { join } from 'path'
import copyThread from './copy-worker?modulePath'
import type { Checked } from './copy-worker'

import { atomically, changed, database } from './captures'
import { deleteNoteForGood, itemIntoBin, noteBeforeBin, putBackFromBin } from './before-bin'
import { LIFTED_NOTE, isLifted, passagesFolder } from './kept-things'
import { dayKey } from './dates'
import { BOOK, SANDBOX, bookRoot, dataRoot, isBookId, readShelf, realRoot, relaunch, sandboxRoot, writeShelf } from './sandbox'
import { cut } from './clip'
import { NOTES_IN_BOOK } from './counts'

/**
 * Books, as the app uses them: the list, a new one, a name changed, one
 * deleted (a full copy kept first), the switch from one to
 * another, and a note copied into another book.
 *
 * A book is only ever written by the run that has it open. A note copied
 * into another book is written down as a file in that book's `arriving/`
 * folder, with its pictures and files copied into that book's store, and
 * the book takes it in the next time it opens, after its own database is
 * ready. The book it came from is only read.
 */

/**
 * Another book's file, looked into without touching it: no lock taken and no lock file written beside it, so a peek
 * from the sandbox leaves your own folder byte for byte as it was. Only for a book not open anywhere, whose last
 * close folded every save into the file.
 */
const peek = (file: string): DatabaseSync => new DatabaseSync(pathToFileURL(file).href + '?immutable=1', { readOnly: true })

export const DEFAULT_NAME = 'My book'
/** "default" for My book, a book's id, or "sandbox": what the renderer and the menus pass around. */
type BookId = string

export const here = (): BookId => (SANDBOX ? 'sandbox' : (BOOK ?? 'default'))
export const nameOf = (id: BookId): string => {
  const shelf = readShelf()
  if (id === 'sandbox') return 'Sandbox'
  if (id === 'default') return shelf.defaultName?.trim() || DEFAULT_NAME
  return shelf.books.find((one) => one.id === id)?.name ?? 'A book'
}
/** The hues a book can wear: the theme's own, so each one suits every theme. */
export const HUES = ['blue', 'purple', 'pink', 'red', 'orange', 'yellow', 'green', 'gray'] as const
const hueOf = (color: unknown): string | null => (HUES as readonly unknown[]).includes(color) ? (color as string) : null
/**
 * Every book, each with its colour or null, in the one order every list of them keeps (the shelf, Settings › Books,
 * ⌘K). Once you have dragged them into an order of your own, yours, a book made since at its end (the user, 22 Nov:
 * "I'd love to be able to reorder the books"). Until then the open one first, then the others by when each was last
 * opened, so the first of the others is the book you were just in. One never opened since that was kept comes after
 * those, My book before the rest, as they were made.
 */
export const books = (): { id: BookId; name: string; createdAt: string | null; current: boolean; color: string | null; openedAt: number | null }[] => {
  const shelf = readShelf()
  const at = (id: BookId): number => (typeof shelf.opened?.[id] === 'number' ? shelf.opened[id] : 0)
  return [
    ...(shelf.defaultGone ? [] : [{ id: 'default', name: nameOf('default'), createdAt: null, current: here() === 'default', color: hueOf(shelf.defaultColor) }]),
    ...shelf.books.map((one) => ({ id: one.id, name: one.name, createdAt: one.createdAt, current: here() === one.id, color: hueOf(one.color) }))
  ].map((one, made) => ({ ...one, openedAt: at(one.id) || null, made }))
    .sort((a, b) => {
      if (shelf.order?.length) {
        const [x, y] = [shelf.order.indexOf(a.id), shelf.order.indexOf(b.id)]
        if (x !== y) return x < 0 ? 1 : y < 0 ? -1 : x - y
        return a.made - b.made
      }
      return Number(b.current) - Number(a.current) || (b.openedAt ?? 0) - (a.openedAt ?? 0) || a.made - b.made
    })
    .map(({ made: _made, ...one }) => one)
}
const folderOf = (id: BookId): string | null => (id === 'default' ? (readShelf().defaultGone ? null : realRoot()) : isBookId(id) && readShelf().books.some((one) => one.id === id) ? bookRoot(id) : null)
const cleanName = (name: unknown): string => cut(String(name ?? '').replace(/\s+/g, ' ').trim(), 60)

/** Every window's open editors write what is waiting, then the switch. */
async function flushWindows(): Promise<void> {
  await Promise.all(BrowserWindow.getAllWindows().filter((win) => !win.isDestroyed()).map((win) =>
    win.webContents.executeJavaScript("window.dispatchEvent(new Event('pagehide'))").catch(() => undefined)))
  // Each save is a message on its way: a moment for them to land.
  await new Promise((done) => setTimeout(done, 250))
}

/** What comes along into a book: your look, the same as into the sandbox. Applied once there. */
const CARRY = 'carry.json'
/** What to do once there: an import, asked for by Import into…. */
const NEXT = 'next.json'
const ARRIVING = 'arriving'

/** The switch: remembered as the book last open, then the gapless restart into it. */
async function switchTo(id: BookId, carry: unknown, then?: unknown): Promise<boolean> {
  const folder = folderOf(id)
  if (!folder || id === here() || SANDBOX) return false
  await mkdir(folder, { recursive: true })
  if (carry && typeof carry === 'object') await writeFile(join(folder, CARRY), JSON.stringify(carry))
  // What to import once there: a kind, or a vault already chosen (a test book made for it), not asked for again.
  const root = then && typeof then === 'object' && typeof (then as { root?: unknown }).root === 'string' ? (then as { root: string }).root : undefined
  if (then === 'vault' || then === 'files' || root) await writeFile(join(folder, NEXT), JSON.stringify({ import: root ? 'vault' : then, root }))
  await flushWindows()
  writeShelf({ ...readShelf(), last: id })
  setTimeout(() => relaunch({ book: id }), 60)
  return true
}

// --- copying into another book --------------------------------------------------------------

type Row = Record<string, unknown>
/**
 * One thing written for another book: its row, its clues, and its review history. `carried`: it came along with a note
 * asked for (a passage kept from it, a card made of it or of one of its passages), not asked for itself.
 */
type Item = { table: 'captures' | 'nuggets'; row: Row; glosses: Row[]; reviews?: Row[]; carried?: boolean }
type Parcel = { from: string; at: string; items: Item[] }
const ASSET = /haligtree:\/\/assets\/([a-f0-9]{64}\.[a-z0-9]+)/g

/** Copies of these notes, written down for another book with their pictures and files. The count copied, and the parcel's file (for an Undo while the book has not taken it in). */
async function copyInto(refs: unknown, id: BookId): Promise<number> {
  return (await parcelInto(refs, id))?.count ?? 0
}
async function parcelInto(refs: unknown, id: BookId): Promise<{ count: number; file: string; items: Item[] } | null> {
  const folder = folderOf(id)
  // The sandbox never writes into your own books' folders, as it never restores into them.
  if (SANDBOX || !folder || id === here() || !Array.isArray(refs)) return null
  const db = database()
  const items: Item[] = []
  // Each thing with what belongs to it: a note's passages (`origin_id`, each still a gem, its mark on its own row) and
  // the cards made of the note or of them (`capture_id`), each with its clues and its review history. A note (a gem
  // and a question too) is in captures, a card in nuggets, as the window that sent it says.
  const add = (thing: string, table: 'captures' | 'nuggets', carried: boolean): void => {
    if (items.some((one) => one.row.id === thing)) return
    const row = db.prepare(`select * from ${table} where id = ?`).get(thing) as Row | undefined
    if (!row) return
    const glosses = db.prepare('select * from glosses where item_id = ? order by created_at').all(thing) as Row[]
    const reviews = db.prepare('select * from review_log where item_id = ? order by reviewed_at').all(thing) as Row[]
    items.push({ table, row, glosses, reviews, ...(carried ? { carried } : {}) })
    if (table !== 'captures') return
    for (const card of db.prepare("select id from nuggets where capture_id = ? and tier = 'card' and binned_at is null").all(thing) as { id: string }[]) add(card.id, 'nuggets', true)
    for (const passage of db.prepare(`select id from captures where origin_id = ? and ${LIFTED_NOTE} and status != 'discarded'`).all(thing) as { id: string }[]) add(passage.id, 'captures', true)
  }
  for (const ref of refs as { table?: unknown; id?: unknown }[]) add(String(ref?.id), ref?.table === 'nuggets' ? 'nuggets' : 'captures', false)
  if (!items.length) return null
  // Pictures and files are named by their contents: one already there is the same file.
  const store = join(app.getPath('userData'), 'assets')
  const to = join(folder, 'assets')
  await mkdir(to, { recursive: true })
  for (const [, name] of JSON.stringify(items).matchAll(ASSET)) {
    // Copied beside and renamed in, so one cut short is never taken for the whole file.
    if (existsSync(join(store, name)) && !existsSync(join(to, name))) await copyFile(join(store, name), join(to, `${name}.part`)).then(() => rename(join(to, `${name}.part`), join(to, name)))
  }
  await mkdir(join(folder, ARRIVING), { recursive: true })
  const parcel: Parcel = { from: nameOf(here()), at: new Date().toISOString(), items }
  // Written whole under another name, then named: a book opening now never reads half of one.
  const file = join(folder, ARRIVING, `${Date.now()}-${randomUUID()}`)
  await writeFile(`${file}.part`, JSON.stringify(parcel))
  await rename(`${file}.part`, `${file}.json`)
  return { count: items.filter((one) => !one.carried).length, file: `${file}.json`, items }
}

type Node = { type?: string; text?: string; attrs?: Record<string, unknown>; content?: Node[]; marks?: unknown[] }
/** Links to what came along point at the copies; links to anything else become their words. */
function relink(body: unknown, ids: Map<string, string>): unknown {
  if (typeof body !== 'string') return body
  let doc: unknown
  try {
    doc = JSON.parse(body)
  } catch {
    return body
  }
  const walk = (node: Node): Node | null => {
    if (node?.type === 'noteLink') {
      const now = ids.get(String(node.attrs?.id ?? ''))
      if (now) return { ...node, attrs: { ...node.attrs, id: now, key: '' } }
      const words = String(node.attrs?.label || node.attrs?.text || '')
      return words ? { type: 'text', text: words } : null
    }
    return Array.isArray(node?.content) ? { ...node, content: node.content.map(walk).filter((one): one is Node => !!one) } : node
  }
  return doc && typeof doc === 'object' ? JSON.stringify(walk(doc as Node)) : body
}

/** What has arrived for this book from another, taken in as its own notes. */
async function takeArrivals(): Promise<number> {
  const dir = join(dataRoot(), ARRIVING)
  const files = existsSync(dir) ? (await readdir(dir)).filter((name) => name.endsWith('.json')).sort() : []
  if (!files.length) return 0
  const db = database()
  const columns = (table: string): Set<string> => new Set((db.prepare(`pragma table_info(${table})`).all() as { name: string }[]).map((one) => one.name))
  const have = { captures: columns('captures'), nuggets: columns('nuggets'), glosses: columns('glosses'), review_log: columns('review_log') }
  const put = (table: 'captures' | 'nuggets' | 'glosses' | 'review_log', row: Row): void => {
    const keys = Object.keys(row).filter((key) => have[table].has(key))
    db.prepare(`insert into ${table} (${keys.join(', ')}) values (${keys.map(() => '?').join(', ')})`).run(...(keys.map((key) => row[key]) as never[]))
  }
  let made = 0
  for (const name of files) {
    let parcel: Parcel
    try {
      parcel = JSON.parse(await readFile(join(dir, name), 'utf8')) as Parcel
    } catch {
      continue
    }
    const ids = new Map(parcel.items.map((one) => [String(one.row.id), randomUUID()]))
    // What came along points at what it came with: a passage at its note, a card at its note. One whose note stayed
    // behind points at nothing.
    const along = (id: unknown): string | null => (typeof id === 'string' ? ids.get(id) ?? null : null)
    atomically(() => {
      for (const { table, row, glosses, reviews, carried } of parcel.items) {
        const copy: Row = { ...row, id: ids.get(String(row.id)), body: relink(row.body, ids) }
        if (table === 'captures') {
          copy.number = (db.prepare('select coalesce(max(number), 0) + 1 as n from captures').get() as { n: number }).n
          copy.origin_id = along(copy.origin_id)
        } else copy.capture_id = along(copy.capture_id)
        // Its folder and group were the other book's: one this book does not have is left, so a kept note lands at
        // Writing's top (still kept) and a gem loose on Gems, never in a place nothing shows. A passage goes into this
        // book's own Passages folder (kept-things.ts `passagesFolder`).
        const here = (id: unknown): boolean => typeof id === 'string' && !!db.prepare('select 1 from note_groups where id = ?').get(id)
        if (table === 'captures' && isLifted(copy)) copy.folder_id = passagesFolder(db)
        else if ('folder_id' in copy && !here(copy.folder_id)) copy.folder_id = null
        if ('group_id' in copy && !here(copy.group_id)) (copy.group_id = null, copy.group_order = null)
        if ('gem_group_id' in copy && !here(copy.gem_group_id)) (copy.gem_group_id = null, copy.gem_group_order = null)
        put(table, copy)
        for (const gloss of glosses ?? []) put('glosses', { ...gloss, id: randomUUID(), item_id: copy.id })
        for (const review of reviews ?? []) put('review_log', { ...review, item_id: copy.id })
        if (!carried) made++
      }
    })
    await rm(join(dir, name), { force: true })
  }
  if (made) changed()
  return made
}

/**
 * Notes moved out of this book (Move to book ▸), each kept in this book's Bin as a copy until the book they went to has
 * taken them in: its parcel gone from that book's arriving folder. Kept in this book's own folder, read and settled as
 * the book opens. Undo takes a move off the list (and its parcel back).
 */
const MOVED = 'moved-out.json'
/** `carried`: came along with a note asked for (its passages and cards), put in the Bin here by the move itself. */
type Moved = { parcel: string; book: string; refs: { table: 'captures' | 'nuggets'; id: string; carried?: boolean }[] }
const movedOut = (): Moved[] => {
  try {
    const list = JSON.parse(readFileSync(join(dataRoot(), MOVED), 'utf8')) as unknown
    return Array.isArray(list) ? (list as Moved[]) : []
  } catch {
    return []
  }
}
const keepMoved = (list: Moved[]): Promise<void> => writeFile(join(dataRoot(), MOVED), JSON.stringify(list))
/** Each move the other book has taken in: its notes let go from this book's Bin for good (only those still in the Bin: one brought back out is kept). */
async function settleMoves(): Promise<number> {
  const list = movedOut()
  if (!list.length) return 0
  // A book deleted before it opened never took them in: they stay in this Bin, the move forgotten.
  const waiting = list.filter((one) => existsSync(one.parcel))
  const taken = list.filter((one) => !existsSync(one.parcel) && folderOf(one.book) !== null)
  if (waiting.length === list.length) return 0
  const db = database()
  let gone = 0
  atomically(() => {
    for (const { table, id } of taken.flatMap((one) => one.refs)) {
      const binned = table === 'captures' ? db.prepare("select 1 from captures where id = ? and status = 'discarded'").get(id) : db.prepare('select 1 from nuggets where id = ? and binned_at is not null').get(id)
      if (!binned) continue
      if (table === 'captures') deleteNoteForGood(db, id)
      else {
        db.prepare('delete from glosses where item_id = ?').run(id)
        db.prepare('delete from task_links where item_id = ?').run(id)
        db.prepare('delete from nuggets where id = ?').run(id)
      }
      gone++
    }
  })
  await keepMoved(waiting)
  if (gone) changed()
  return gone
}

/** Once, as a book opens: your look as it came along, for the main window to wear. */
export const carried = (): unknown => {
  try {
    return JSON.parse(readFileSync(join(dataRoot(), CARRY), 'utf8'))
  } catch {
    return null
  }
}
/** The import asked for by Import into…, taken once. */
export async function nextImport(): Promise<{ what: 'vault' | 'files'; root?: string } | null> {
  const file = join(dataRoot(), NEXT)
  try {
    const asked = JSON.parse(await readFile(file, 'utf8')) as { import?: string; root?: string }
    await rm(file, { force: true })
    return asked.import === 'vault' || asked.import === 'files' ? { what: asked.import, root: typeof asked.root === 'string' ? asked.root : undefined } : null
  } catch {
    return null
  }
}

// --- backups of every book ------------------------------------------------------------------

/**
 * A whole copy of a book's file at `to` (`vacuum into`), written on a thread of its own (copy-worker.ts): made on
 * main, the first start of each day held every window while the books were copied, the longest hold of that start
 * on the user's book (qa/start-time.mjs, 16 Nov). Fails with SQLite's own words, as a copy made on main did.
 * The thread reads the copy back and counts it against the book before it is renamed in; what it proved is kept
 * beside the copy (`<copy>.checked.json`, `checkOf`), so Settings says when the last copy was checked, not only made.
 */
export function copyBook(from: string, to: string): Promise<void> {
  // Written beside its name and renamed in once whole: Haligtree quit while a copy is under way leaves no half copy
  // standing for the day (`clearCutCopies` takes it away at the next start).
  const part = `${to}.${process.pid}.part`
  return new Promise<Checked>((done, failed) => {
    const thread = new Worker(copyThread, { workerData: { from, to: part }, name: 'haligtree-copy' })
    thread.once('message', (said: { checked: Checked } | { message: string; code?: unknown }) => ('checked' in said ? done(said.checked) : failed(Object.assign(new Error(said.message), { code: said.code }))))
    thread.once('error', failed)
    thread.once('exit', (code) => failed(new Error(`the copy stopped (its thread ended with code ${code})`)))
  }).then(
    async (checked) => {
      // The record first, then the copy: a quit between the two leaves a copy without a record ("not checked"), never a record without its copy.
      const record = `${to}.checked.json`
      await writeFile(`${record}.${process.pid}.part`, JSON.stringify(checked))
      await rename(`${record}.${process.pid}.part`, record)
      await rename(part, to)
    },
    (error) => rm(part, { force: true }).then(() => Promise.reject(error))
  )
}

/** What was proven about a copy when it was made (`copyBook`), or null for a copy made before copies were checked. */
export function checkOf(copy: string): Checked | null {
  try {
    const kept = JSON.parse(readFileSync(`${copy}.checked.json`, 'utf8')) as Checked
    return kept?.ok ? kept : null
  } catch {
    return null
  }
}

/** Copies a quit cut short in a backup folder (never this run's): gone, so they never fill it. */
export async function clearCutCopies(dir: string): Promise<void> {
  for (const name of await readdir(dir)) {
    const pid = /\.(?:db|json)\.(\d+)\.part$/.exec(name)?.[1]
    if (pid && Number(pid) !== process.pid) await rm(join(dir, name), { force: true })
  }
}

/**
 * Today's copy of each book not open in this run, by `vacuum into` from a
 * read-only connection (`copyBook`), and only when the book has changed since its last
 * copy: a book left alone for a month is not opened at all.
 */
export async function backUpOthers(dirFor: (id: string | null) => string): Promise<void> {
  for (const book of books()) {
    if (book.current) continue
    const folder = folderOf(book.id)
    const file = folder && join(folder, 'haligtree.db')
    if (!file || !existsSync(file)) continue
    const dir = join(dirFor(book.id === 'default' ? null : book.id), 'database')
    const today = join(dir, `haligtree-${dayKey()}.db`)
    // Every book's old copies go, whether or not it has a new one today: before, a book not open was never pruned.
    await keepNewest(dir)
    if (existsSync(today)) continue
    await mkdir(dir, { recursive: true })
    await clearCutCopies(dir)
    const copies = (await readdir(dir)).filter((name) => /^haligtree-\d{4}-\d{2}-\d{2}\.db$/.test(name)).sort()
    const latest = copies.at(-1)
    // Saves not yet folded into the file wait in its log, so the newer of the
    // two says when it last changed; a log written before the last copy (or
    // an empty one, left by the read-only copy) holds nothing new.
    const wal = `${file}-wal`
    const lastSave = Math.max(statSync(file).mtimeMs, existsSync(wal) && statSync(wal).size > 0 ? statSync(wal).mtimeMs : 0)
    const changedSince = !latest || lastSave > statSync(join(dir, latest)).mtimeMs
    if (!changedSince) continue
    await copyBook(file, today).catch((error) => console.error(`Backup of ${book.name} failed:`, error))
  }
}

/** A book's reader card on the shelf (books.tsx ShelfBook, reader-card.tsx ShelfCover): its seed and the facts behind its stamps. */
type Card = { seed: number | null; facts: { notes: number; since: string | null; linked: boolean; journal: number; reviewed: boolean; arriving?: number } }
/**
 * How many things copied or moved in wait in a book's arriving folder, taken in the next time it opens: its card says
 * so, where "Nothing in it yet" stood under "Copied 3 into Apple Notes test" (R1, 13 Dec).
 */
function arrivingIn(folder: string): number {
  const dir = join(folder, ARRIVING)
  if (!existsSync(dir)) return 0
  let count = 0
  for (const name of readdirSync(dir)) {
    if (!name.endsWith('.json')) continue
    try {
      count += (JSON.parse(readFileSync(join(dir, name), 'utf8')) as Parcel).items?.length ?? 0
    } catch {
      // One that cannot be read is said by the book that takes it in, as it opens.
    }
  }
  return count
}
/** Each book's card, kept until its file changes: pointing along the shelf again asks nothing of any book. */
const cards = new Map<string, { stamp: number; card: Card | null }>()
/** Books whose card could not be read, said once each in the log. */
const cardTold = new Set<string>()

/**
 * The reader card another book wears on the shelf, read as Settings reads the open book's (haligtree.ts 'reader:card'):
 * the seed kept in its settings and the counts behind its stamps. Read from its file without opening it here (`peek`).
 * Each part asked on its own, so a book made by an older build, without the journal or the review log, still shows its
 * card with what it has. A file that cannot be read at all is said once in the log, with why, and gets no card.
 */
function cardOf(id: BookId): Card | null {
  const folder = folderOf(id)
  const file = folder && join(folder, 'haligtree.db')
  if (!folder || !file || !existsSync(file)) return null
  const wal = `${file}-wal`
  const waiting = join(folder, ARRIVING)
  const stamp = statSync(file).mtimeMs + (existsSync(wal) ? statSync(wal).mtimeMs : 0) + (existsSync(waiting) ? statSync(waiting).mtimeMs : 0)
  const kept = cards.get(id)
  if (kept?.stamp === stamp) return kept.card
  let other: DatabaseSync | null = null
  let card: Card | null = null
  try {
    other = id === here() ? null : peek(file)
    const db = other ?? database()
    const one = <T>(sql: string, or: T, read: (row: Record<string, unknown> | undefined) => T): T => {
      try {
        return read(db.prepare(sql).get() as Record<string, unknown> | undefined)
      } catch {
        return or
      }
    }
    const notes = {
      n: one(NOTES_IN_BOOK, one("select count(*) n from captures where status != 'discarded'", 0, (row) => Number(row?.n ?? 0)), (row) => Number(row?.n ?? 0)),
      first: one("select min(captured_at) first from captures where status != 'discarded'", null as string | null, (row) => (row?.first as string | null) ?? null)
    }
    const seed = one("select value from settings where key = 'readerSeed'", null as number | null, (row) => {
      const value = row ? JSON.parse(String(row.value)) : null
      return typeof value === 'number' ? value : null
    })
    card = {
      seed,
      facts: {
        notes: notes.n,
        since: notes.first,
        linked: one(`select 1 from captures where status != 'discarded' and (body like '%"noteLink"%' or body like '%[[@%') limit 1`, false, (row) => !!row),
        journal: one("select count(*) n from (select day from journal where answer != '' union select day from day_pages where body like '%\"text\":%')", 0, (row) => Number(row?.n ?? 0)),
        reviewed: one('select 1 from review_log limit 1', false, (row) => !!row),
        arriving: id === here() ? 0 : arrivingIn(folder)
      }
    }
  } catch (error) {
    if (!cardTold.has(id)) (cardTold.add(id), console.warn(`The shelf could not read the reader card of ${nameOf(id)} (${file}):`, error instanceof Error ? error.message : error))
  } finally {
    other?.close()
  }
  cards.set(id, { stamp, card })
  return card
}

/** What is My book's own in the app's folder (its notes, pictures, files and its windows' places), as a book's own folder holds them. */
const MY_BOOK_PARTS = /^(haligtree\..*db(-wal|-journal)?|assets|notes|thumbs|meetings|Scenery|scenery-cache|giphy-cache|site-icons|arriving|[^/]+\.json|[^/]+\.part)$/
/** What the app and every book share there: never My book's to delete. */
const SHARED = new Set(['books', 'books.json', 'sandbox', 'sandbox-carry-out.json'])
/** "… is deleted", owed to the window of the run that deleted a book it had left. */
let deletedNote: string | { text: string; folder: string } | null = null

export function registerBooks(backupBase: () => string, onChange: () => void): void {
  const handle = (channel: string, run: (...args: never[]) => unknown): void =>
    void ipcMain.handle(`haligtree:books:${channel}`, (_event, ...args) => run(...(args as never[])))
  const tell = (): void => {
    for (const win of BrowserWindow.getAllWindows()) if (!win.isDestroyed()) win.webContents.send('books:changed')
    // What hears of it (the menu's book list, read from the open book) never undoes a change already kept on the shelf:
    // read while the book is shut for a switch, it failed the save, and the order was said "Not saved" when it was.
    try {
      onChange()
    } catch (error) {
      console.warn(`[haligtree] the shelf changed, but what follows it could not be told: ${(error as Error)?.message ?? error}`)
    }
  }

  // A book opened for the first time has nothing in it: Getting started, not the whole welcome.
  if (BOOK) {
    const db = database()
    const welcomed = db.prepare("select 1 from settings where key = 'welcomed'").get()
    const empty = !db.prepare('select 1 from captures limit 1').get() && !db.prepare('select 1 from nuggets limit 1').get()
    if (!welcomed && empty) db.prepare("insert or replace into settings (key, value) values ('welcomed', ?)").run(JSON.stringify(new Date().toISOString()))
  }
  void takeArrivals().catch((error) => console.error('Copies from another book:', error))
  void settleMoves().catch((error) => console.error('Notes moved to another book:', error))
  // Opened now: kept on the shelf, for the order every list of books keeps. Never from the sandbox, which leaves your own folder as it was.
  if (!SANDBOX) {
    const shelf = readShelf()
    writeShelf({ ...shelf, opened: { ...shelf.opened, [here()]: Date.now() } })
  }

  handle('card', (id: unknown) => cardOf(String(id)))
  handle('list', () => ({ current: here(), name: nameOf(here()), books: books(), color: SANDBOX ? null : (books().find((one) => one.current)?.color ?? null) }))

  handle('create', async (name: unknown) => {
    if (SANDBOX) return null
    const named = cleanName(name) || 'New book'
    const id = `b-${randomBytes(5).toString('hex')}`
    await mkdir(bookRoot(id), { recursive: true })
    const shelf = readShelf()
    writeShelf({ ...shelf, books: [...shelf.books, { id, name: named, createdAt: new Date().toISOString() }] })
    tell()
    return id
  })

  handle('rename', (id: unknown, name: unknown) => {
    const named = cleanName(name)
    if (!named || SANDBOX) return false
    const shelf = readShelf()
    if (id === 'default') writeShelf({ ...shelf, defaultName: named })
    else if (shelf.books.some((one) => one.id === id)) writeShelf({ ...shelf, books: shelf.books.map((one) => (one.id === id ? { ...one, name: named } : one)) })
    else return false
    tell()
    return true
  })

  // Your books in the order you dragged them into: every id given that is a book, then any book not named, as they stood.
  handle('order', (ids: unknown) => {
    if (SANDBOX || !Array.isArray(ids)) return false
    const known = books().map((one) => one.id)
    const order = [...new Set(ids.map(String).filter((id) => known.includes(id)))]
    writeShelf({ ...readShelf(), order: [...order, ...known.filter((id) => !order.includes(id))] })
    tell()
    return true
  })

  // A book's colour, or null for the theme's own. Never the sandbox's: it is someone else's book.
  handle('color', (id: unknown, color: unknown) => {
    if (SANDBOX) return false
    const hue = hueOf(color) ?? undefined
    const shelf = readShelf()
    if (id === 'default') writeShelf({ ...shelf, defaultColor: hue })
    else if (shelf.books.some((one) => one.id === id)) writeShelf({ ...shelf, books: shelf.books.map((one) => (one.id === id ? { ...one, color: hue } : one)) })
    else return false
    tell()
    return true
  })
  // Once a run: whether this run began by switching into its book, so the window washes into its colour.
  let arrivalTold = false
  handle('arrived', () => {
    if (arrivalTold) return false
    arrivalTold = true
    return !SANDBOX && process.argv.some((arg) => arg.startsWith('--book='))
  })

  // Any book but your last one (the user, 22 Nov: "what if we just say you can't delete your last book"). The open one
  // is left first: this run opens another, and that run deletes it (a book is never deleted by the run that has it open).
  handle('delete', async (id: unknown): Promise<string | 'leaving' | null> => {
    if (SANDBOX || (id !== 'default' && !isBookId(id)) || books().length < 2 || !folderOf(String(id))) return null
    if (id === here()) {
      // The first of the others in the shelf's order: the one Settings names as opening first.
      const next = books().filter((one) => !one.current)[0]
      writeShelf({ ...readShelf(), deleting: { id: String(id), at: Date.now() } })
      return (await switchTo(next.id, null)) ? 'leaving' : (writeShelf({ ...readShelf(), deleting: undefined }), null)
    }
    return removeBook(String(id)).catch((error) => (console.error('Deleting a book failed:', error), null))
  })
  // A book asked to be deleted while it was open, deleted now that this run is in another, said once in its window.
  // Only a fresh ask (the switch it asked for, minutes ago): an old one, or one whose book is open again (the person
  // went back to it), is dropped, never carried out later by surprise. The ask is cleared whatever happens.
  const owed = readShelf().deleting
  if (owed && !SANDBOX) {
    writeShelf({ ...readShelf(), deleting: undefined })
    const fresh = typeof owed === 'object' && owed.id !== here() && Date.now() - owed.at < 10 * 60_000
    if (fresh) {
      const name = nameOf(owed.id)
      void removeBook(owed.id).catch((error) => (console.error('Deleting a book failed:', error), null)).then((kept) => {
        deletedNote = kept ? { text: `${name} is deleted. A whole copy of it is kept with your backups, under deleted books`, folder: kept.split(/[/\\]/).pop() ?? '' } : `${name} wasn't deleted: its copy couldn't be made with your backups, so it was left as it was`
        tell()
      })
    }
  }
  handle('deleted-note', () => { const note = deletedNote; deletedNote = null; return note })

  /** A book's files gone, once a whole copy of them is kept with the backups: the copy's folder, or null when it could not be made. */
  async function removeBook(id: BookId): Promise<string | null> {
    const folder = folderOf(id)
    // Never the folder this run is using, whatever the shelf says: a book is never deleted from under itself.
    if (!folder || folder === dataRoot() || folder === app.getPath('userData')) return null
    const name = nameOf(id)
    const kept = join(backupBase(), 'deleted books', `${name.replace(/[^\p{L}\p{N} _-]+/gu, '').trim() || id} ${dayKey()} ${id}`)
    // My book's files sit in the app's own folder, beside what every book and the app share: only its own go.
    const entries = existsSync(folder) ? await readdir(folder) : []
    const parts = id === 'default' ? entries.filter((entry) => MY_BOOK_PARTS.test(entry) && !SHARED.has(entry)) : null
    await mkdir(kept, { recursive: true })
    // The book's own things are copied, never the browser's caches beside them; a file gone while it is copied (a
    // database's -shm, a cache file) is passed over: one such file stopped the whole copy, and with it the delete.
    for (const entry of parts ?? entries.filter((one) => MY_BOOK_PARTS.test(one) || one === 'Local Storage')) {
      await cp(join(folder, entry), join(kept, entry), { recursive: true, force: true }).catch((error: NodeJS.ErrnoException) => {
        if (error.code !== 'ENOENT') throw error
      })
    }
    // Only once the copy holds its notes.
    if (existsSync(join(folder, 'haligtree.db')) && !existsSync(join(kept, 'haligtree.db'))) return null
    // Off the shelf first, its copy safe: a file written into the folder as it goes (the run that just left it, saving
    // its windows' places) made the removal fail, and the book stayed on the shelf with its notes gone (the user, 22 Nov).
    const shelf = readShelf()
    const { [id]: _gone, ...opened } = shelf.opened ?? {}
    const left = shelf.books.filter((one) => one.id !== id)
    writeShelf({ ...shelf, ...(id === 'default' ? { defaultGone: true } : { books: left }), order: shelf.order?.filter((one) => one !== id), last: shelf.last === id ? here() : shelf.last, opened })
    tell()
    // Then its files, tried again a few times while a closing window finishes writing; anything left is only logged.
    const away = (path: string): Promise<void> => rm(path, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
      .catch((error) => console.error(`A file of ${name} stayed behind (its copy is safe):`, error))
    if (parts) for (const entry of parts) await away(join(folder, entry))
    else await away(folder)
    return kept
  }

  handle('switch', (id: unknown, carry: unknown, then: unknown) => switchTo(String(id), carry, then))
  // A vault or export folder chosen before its test book is made (vault-picker.tsx): the path, or null.
  handle('pick-vault', async () => (await dialog.showOpenDialog({ title: 'Try a vault in a test book of its own: an Obsidian vault or a Notion export (unzipped)', properties: ['openDirectory'] })).filePaths[0] ?? null)
  // “Keep it running”, asked as you switch: this book's session goes on in its own database, and the next book's pill names it.
  handle('keep', () => void (SANDBOX || writeShelf({ ...readShelf(), kept: here() })))
  // The session left running in another book, read from that book's database
  // and never written: its book's name, for the pill, and the way back to it.
  // Back in that book, or with the session over, it is forgotten.
  handle('elsewhere', () => {
    const kept = readShelf().kept
    if (!kept) return null
    const forget = (): null => (writeShelf({ ...readShelf(), kept: undefined }), null)
    if (kept === here()) return forget()
    const folder = folderOf(kept)
    const file = folder && join(folder, 'haligtree.db')
    if (!file || !existsSync(file)) return forget()
    let other: DatabaseSync | null = null
    try {
      other = peek(file)
      const row = other.prepare(`select s.id, s.task_id as taskId, coalesce(s.goal, t.title, case s.kind when 'focus' then 'Focus' else 'Timer' end) as goal, s.started_at as startedAt, s.planned_ms as plannedMs,
        s.paused_ms as pausedMs, s.paused_at as pausedAt, s.rounds, s.kind, s.extended_ms as extendedMs from sessions s left join tasks t on t.id = s.task_id
        where s.ended_at is null and (t.id is not null or s.task_id = '') order by s.started_at desc limit 1`).get()
      return row ? { ...row, book: kept, bookName: nameOf(kept), color: books().find((one) => one.id === kept)?.color ?? null } : forget()
    } catch {
      return null
    } finally {
      other?.close()
    }
  })
  // The bars a book draws, read from its file without opening it here: the moment of going there wears them. Null: not set out yet, so it will wear yours.
  handle('bars', (id: unknown) => {
    const folder = id === 'sandbox' ? sandboxRoot() : folderOf(String(id ?? readShelf().last ?? 'default'))
    const file = folder && join(folder, 'haligtree.db')
    if (!file || !existsSync(file)) return null
    let other: DatabaseSync | null = null
    try {
      other = peek(file)
      const row = other.prepare("select value from settings where key = 'progressBars'").get() as { value: string } | undefined
      return row ? JSON.parse(row.value) : 'line'
    } catch {
      return null
    } finally {
      other?.close()
    }
  })
  // From the sandbox: the book to come back to, then the sandbox's own way out.
  handle('last', (id: unknown) => {
    if (!folderOf(String(id))) return false
    writeShelf({ ...readShelf(), last: String(id) })
    return true
  })
  handle('copy', (refs: unknown, id: unknown) => copyInto(refs, String(id)))
  // Move to book ▸: the copy written for that book; its parcel's name, so an Undo can take it back before the book opens.
  // Kept on this book's list of moves, so its Bin lets them go only once that book has taken them in (settleMoves).
  // What came along with the notes (their passages and cards) goes into this Bin here, as the notes do by the window's
  // hand, so nothing of them stays in sight or in Review; Undo brings it back with them.
  handle('move', async (refs: unknown, id: unknown) => {
    const made = await parcelInto(refs, String(id))
    if (!made) return null
    const db = database()
    atomically(() => {
      for (const one of made.items.filter((item) => item.carried)) {
        if (one.table === 'captures') (noteBeforeBin(db, 'capture', String(one.row.id)), db.prepare("update captures set status = 'discarded' where id = ?").run(String(one.row.id)))
        else itemIntoBin(db, String(one.row.id))
      }
    })
    changed()
    const listed = made.items.map((one) => ({ table: one.table, id: String(one.row.id), ...(one.carried ? { carried: true } : {}) }))
    await keepMoved([...movedOut(), { parcel: made.file, book: String(id), refs: listed }])
    return made.file
  })
  handle('unmove', async (id: unknown, file: unknown) => {
    const folder = folderOf(String(id))
    // Only a parcel still waiting in that book's own arriving folder: one it has taken in is its now.
    if (SANDBOX || !folder || typeof file !== 'string' || !file.startsWith(join(folder, ARRIVING) + '/')) return false
    const move = movedOut().find((one) => one.parcel === file)
    const db = database()
    atomically(() => {
      for (const one of move?.refs.filter((ref) => ref.carried) ?? []) putBackFromBin(db, one.table === 'captures' ? 'capture' : 'item', one.id)
    })
    changed()
    await keepMoved(movedOut().filter((one) => one.parcel !== file))
    return rm(file).then(() => true, () => false)
  })
  handle('carry', async () => {
    const carry = carried()
    await rm(join(dataRoot(), CARRY), { force: true })
    return carry
  })
}
