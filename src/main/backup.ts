import { BrowserWindow, app } from 'electron'
import { copyNew } from './copy-new'
import { existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'fs'
import { mkdir, readdir, rename, rm, stat, writeFile } from 'fs/promises'
import { homedir } from 'os'
import { join } from 'path'

import { database, setting } from './captures'
import { dayKey } from './dates'
import { backUpOthers, checkOf, clearCutCopies, copyBook } from './books'
import type { Checked } from './copy-worker'
import { keepNewest } from './keep-days'
import { BOOK, SANDBOX, apart, readShelf, realRoot, writeShelf, type Shelf } from './sandbox'
import { NOTE_KEY } from './name'
import { frontmatter, keptTags } from './premium-export'

/** The list of books, with the backup folder chosen in Settings beside them. */
type Kept = Shelf & { backupFolder?: string }

/**
 * Where copies of everything go: iCloud Drive when there is one, so the copies
 * leave this machine, and beside the app's data when there is not.
 *
 *   database/   a full copy of haligtree.db per day, the last KEEP_DAYS (5) kept
 *   assets/     every picture and file, copied once and never removed
 *   captures/   every capture as Markdown, readable without the app; never
 *               a private or discarded one, and off in Settings
 */
const ICLOUD = join(homedir(), 'Library/Mobile Documents/com~apple~CloudDocs')
/** Where My book's copies go; every other book's go in `books/<id>/` under it. */
export const backupBase = (): string =>
  // A folder you chose in Settings wins; otherwise a QA run, or the sandbox,
  // keeps its own data, and its backups with it, off iCloud.
  chosenFolder() ??
  (existsSync(ICLOUD) && !apart()
    ? join(ICLOUD, 'haligtree')
    : join(realRoot(), 'backups'))
/** The backup folder chosen in Settings, kept with the list of books so every book uses it; null for the usual place. */
const chosenFolder = (): string | null => {
  const chosen = (readShelf() as Kept).backupFolder
  return typeof chosen === 'string' && chosen ? chosen : null
}
/** Use another folder for the backups from now on, or null to go back to the usual place. */
export function chooseFolder(folder: string | null): void {
  const shelf: Kept = readShelf()
  writeShelf({ ...shelf, backupFolder: folder ?? undefined } as Kept)
}
/** One book's copies: null is My book. */
const backupDirFor = (book: string | null): string => (book ? join(backupBase(), 'books', book) : backupBase())
/** This run's: the sandbox keeps its own inside its folder. */
export const backupDir = (): string => (SANDBOX ? join(app.getPath('userData'), 'backups') : backupDirFor(BOOK))


/**
 * How the backups are going, for Settings to say ("Last backup 2 hours
 * ago") and for a warning once two runs in a row have failed: one failure
 * can be a blip (iCloud busy, a drive waking up), two is a folder that
 * cannot be written to.
 */
let last: { at: number | null; failures: number; reason: string } = { at: null, failures: 0, reason: '' }

/** Why a backup (or an export, into `folder`) failed, in plain words. */
export const why = (error: unknown, folder = 'the backup folder', what = 'the backup'): string => {
  const code = (error as NodeJS.ErrnoException | undefined)?.code ?? ''
  // SQLite says it in its own words (copy-worker.ts): a full disk, or a folder it may not write in.
  const said = error instanceof Error ? error.message : ''
  if (code === 'ENOSPC' || code === 'EDQUOT' || /disk is full|SQLITE_FULL/i.test(said)) return `the disk ${folder} is on is full`
  if (/unable to open database file|readonly|read-only/i.test(said)) return `${folder} can't be written to`
  if (code === 'EBADCOPY') return `the copy failed its check: ${said}`
  if (code === 'ENOENT') return `${folder} is gone (a drive unplugged, or the folder moved)`
  if (/^(EACCES|EPERM|EROFS|ENOTDIR|EEXIST|EISDIR)$/.test(code)) return `${folder} can't be written to`
  return `${what} couldn't be written`
}

/** Tells the main window, the only one that warns. */
const tellMain = (reason: string | null): void => {
  for (const win of BrowserWindow.getAllWindows()) if (!win.isDestroyed() && win.webContents.getURL().includes('view=home')) win.webContents.send('backup:trouble', reason)
}

/**
 * A backup run, remembered: the second failure in a row warns, and the first success after that says so. One at a
 * time, each after the one before: the copies run on a thread (books.ts `copyBook`), so "Back up now" pressed while
 * the start's run is copying would otherwise copy the same book into the same place beside it.
 */
let running: Promise<void> = Promise.resolve()
export function backUpWatched(fresh = false): Promise<void> {
  const run = running.then(async () => {
    try {
      await backUp(fresh)
      if (last.failures >= 2) tellMain(null)
      last = { at: Date.now(), failures: 0, reason: '' }
    } catch (error) {
      last = { ...last, failures: last.failures + 1, reason: why(error) }
      console.error('Backup failed:', error)
      if (last.failures === 2) tellMain(last.reason)
    }
  })
  running = run
  return run
}

/**
 * When the last copy was made (this run's last success, or the newest copy in the folder), whether it is failing now,
 * and what was proven about the newest copy when it was made (books.ts `copyBook`): null when it was never checked.
 */
export async function backupStatus(): Promise<{ at: number | null; failing: string | null; chosen: boolean; checked: Checked | null }> {
  const dir = join(backupDir(), 'database')
  const copies = existsSync(dir) ? (await readdir(dir).catch(() => [])).filter((name) => /^haligtree-\d{4}-\d{2}-\d{2}\.db$/.test(name)).sort() : []
  const newest = copies.at(-1)
  // When the newest copy on disk was written, not when a run last ended: an hourly run that found today's copy
  // already made said "Last backup just now" of a copy made that morning.
  const at = (newest ? (await stat(join(dir, newest)).catch(() => null))?.mtimeMs : null) ?? last.at
  return { at, failing: last.failures ? last.reason : null, chosen: !!chosenFolder() && !SANDBOX, checked: newest ? checkOf(join(dir, newest)) : null }
}

/**
 * Today's copy of the database, if there is none yet, and any new assets. `fresh` ("Back up now", a new folder):
 * today's copy made again, so it holds what was written since this morning's.
 */
async function backUp(fresh = false): Promise<void> {
  const dir = join(backupDir(), 'database')
  await mkdir(dir, { recursive: true })
  await clearCutCopies(dir)

  // `vacuum into` writes a clean, complete copy even while the app is using
  // the file, which copying the file itself does not promise; on a thread of
  // its own (books.ts `copyBook`). Local date, so a day is the day you lived: 2026-10-02.
  const today = join(dir, `haligtree-${dayKey()}.db`)
  // Made again when today's was never checked (made by an older build, or its check cut short), so the copy Settings
  // stands behind is always one that was read back and counted.
  if (fresh || !existsSync(today) || !checkOf(today)) await copyBook(join(app.getPath('userData'), 'haligtree.db'), today)

  await keepNewest(dir)

  // Every other book has its copy for today too, though it is not open.
  if (!SANDBOX) await backUpOthers(backupDirFor).catch((error) => console.error('Backup of the other books failed:', error))

  // Named by their contents, so a name already there is the same file. Test runs and the sandbox copy theirs too
  // (cloned, copy-new.ts), so a probe proves the pictures are in the backup, not only the words.
  const from = join(app.getPath('userData'), 'assets')
  const to = join(backupDir(), 'assets')
  await mkdir(to, { recursive: true })
  const have = new Set(await readdir(to))
  await copyNew(from, to, have)

  // A Markdown copy whose capture has since gone private, been discarded or
  // gone altogether is taken away: copies made before this rule go too.
  const captures = join(backupDir(), 'captures')
  for (const name of existsSync(captures) ? await readdir(captures) : []) {
    // A copy an earlier run was cut short in writing (never this run's, which may be in hand).
    const cut = /\.md\.(\d+)\.\d+\.part$/.exec(name)
    if (cut && Number(cut[1]) !== process.pid) await rm(join(captures, name), { force: true })
    // MF- and V- were the handle before: an old copy goes once its new one is there.
    const [, old, number] = /^(MF|V|H)-(\d+)\.md$/.exec(name) ?? []
    if (number && (!mayCopy(Number(number)) || (old !== NOTE_KEY && existsSync(fileOf(Number(number)))))) await rm(join(captures, name), { force: true })
  }
}

/** Plain-text copies beside the backups, unless "Book as a folder" already keeps the whole book as Markdown. */
const copiesOn = (): boolean => setting<unknown>('bookFolder', false) !== true
/** Whether a capture may have a Markdown copy: never a private or discarded one. */
const mayCopy = (number: number): boolean =>
  copiesOn() && !!database().prepare("select 1 from captures where number = ? and private = 0 and status != 'discarded'").get(number)
const fileOf = (number: number): string => join(backupDir(), 'captures', `${NOTE_KEY}-${number}.md`)
/**
 * A copy is written beside its file and renamed in, so it is never there half-written: a quit that cuts a write
 * short leaves the last whole copy, and two writes of one note (an editor's, and the one made as the app shuts)
 * each land whole.
 */
let parts = 0
const partOf = (number: number): string => `${fileOf(number)}.${process.pid}.${++parts}.part`

/**
 * A note's frontmatter over its words, as the export writes it (premium-export.ts `frontmatter`): its kind, when, who
 * and where, and its properties, so a link's copy keeps its address and a term's its meaning.
 */
function headed(number: number, markdown: string): string {
  const row = database().prepare(`select kind, captured_at as captured, attribution as who, medium as "where", fields, remembered_at is not null as gem
    from captures where number = ?`).get(number) as { kind: string; captured: string; who: string | null; where: string | null; fields: string | null; gem: number } | undefined
  return row ? frontmatter({ ...(row.gem ? { gem: true } : {}), kind: row.kind, captured: row.captured, who: row.who, where: row.where, tags: keptTags(row.fields) }, row.fields) + markdown : markdown
}

/** A capture as Markdown, under its handle, replacing the last version of it. */
export async function writeMarkdown(number: number, markdown: string): Promise<void> {
  // Asked before anything waits, so a capture made private in the same breath is never written.
  if (!mayCopy(number)) return void (await rm(fileOf(number), { force: true }).catch(() => undefined))
  // A copy that cannot be written (iCloud full, a folder made read-only) is
  // only a copy: the capture itself is already safe in the database.
  const part = partOf(number)
  await mkdir(join(backupDir(), 'captures'), { recursive: true })
    .then(() => writeFile(part, headed(number, markdown)))
    .then(() => rename(part, fileOf(number)))
    .catch((error) => console.error('Markdown copy failed:', error))
}

/** The same, written before this returns: for a copy still owed as the app shuts (captures.ts), when nothing waited for would be done. */
export function writeMarkdownNow(number: number, markdown: string): void {
  try {
    if (!mayCopy(number)) return rmSync(fileOf(number), { force: true })
    mkdirSync(join(backupDir(), 'captures'), { recursive: true })
    const part = partOf(number)
    writeFileSync(part, headed(number, markdown))
    renameSync(part, fileOf(number))
  } catch (error) {
    console.error('Markdown copy failed:', error)
  }
}

/** A capture just made private or discarded loses its copy now, not at the next hourly pass. */
export function checkMarkdown(id: string): void {
  const row = database().prepare('select number from captures where id = ?').get(id) as { number: number } | undefined
  if (row && !mayCopy(row.number)) void rm(fileOf(row.number), { force: true }).catch(() => undefined)
}
