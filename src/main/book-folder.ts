import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { copyFile, mkdir, readFile, readdir, rename, rm, rmdir, writeFile } from 'node:fs/promises'
import { basename, dirname, join, resolve, sep } from 'node:path'
import { isRealFolder } from './real-folder.ts'

/**
 * Each book is also a real folder (work list part 2, item 13), one way: the
 * app writes ~/Documents/Haligtree/<book>/ (or the folder chosen with
 * "Change…") as you write, and the book stays the one to trust. The files come
 * from the export's own layout (premium-export.ts, `layoutBook` with `folder`).
 * Only what changed is written, each file under a temporary name first and
 * renamed into place, so another app never reads half a note. A note renamed or
 * moved has its file renamed on disk (Obsidian keeps its links and history);
 * a binned one leaves; a file deleted here is written again; a picture gone
 * from the book leaves Attachments. Only files this app wrote (listed in
 * MANIFEST) are ever changed or removed; anything else here is left alone.
 */

export const MANIFEST = '.haligtree-folder.json'
/** The list the retired "Keep a Markdown copy" kept of the files it wrote (one a note, at the top of its folder). */
const OLD_MANIFEST = '.haligtree-copy.json'

const under = (path: string, top: string): boolean => {
  const a = resolve(path).toLowerCase()
  const t = resolve(top).toLowerCase()
  return a === t || a.startsWith(t + sep)
}

/**
 * The book's folder, or why none may be written. `chosen` is the folder picked
 * with "Change…"; otherwise ~/Documents/Haligtree/<book>. Under test
 * (HALIGTREE_QA_AWAY) the folder of books must be given (HALIGTREE_BOOK_FOLDER),
 * and no folder may be the real ~/Documents/Haligtree, a folder holding it, or
 * inside the real data folder.
 */
export function bookFolder(env: Record<string, string | undefined>, home: string, appData: string, book: string, chosen: string | null): { dir: string } | { refused: string } {
  const real = join(home, 'Documents', 'Haligtree')
  const given = env.HALIGTREE_BOOK_FOLDER?.trim()
  const test = env.HALIGTREE_QA_AWAY !== undefined
  if (test && !given && !chosen) return { refused: 'a test run has no book folder of its own (HALIGTREE_BOOK_FOLDER)' }
  const dir = resolve(chosen || join(given || real, folderName(book)))
  if (test && (under(dir, real) || under(real, dir))) return { refused: `under test, never the real book folder (${dir})` }
  if (isRealFolder(dir, appData) || under(appData, dir)) return { refused: `the app's own data folder is never written to (${dir})` }
  return { dir }
}

/** A book's name as a folder name: no slashes or colons, never empty, never hidden. */
export const folderName = (name: string): string => name.replace(/[\\/:*?"<>|\n\r]+/g, ' ').replace(/\s+/g, ' ').replace(/^\.+/, '').trim().slice(0, 80).trim() || 'Book'

/**
 * Where a book goes in a folder someone picked or had: there, if it is this app's own book folder or holds nothing
 * (beyond hidden files and `ours`, files this app wrote there before); otherwise a folder of the book's own inside
 * it, so a vault or any folder of other things never has the book mixed into it.
 */
export function bookIn(picked: string, book: string, ours: Iterable<string> = []): string {
  if (existsSync(join(picked, MANIFEST))) return picked
  const mine = new Set(ours)
  let names: string[] = []
  try {
    names = readdirSync(picked)
  } catch {
    // Not there yet: it is made for the book alone.
  }
  return names.some((name) => !name.startsWith('.') && !mine.has(name)) ? join(picked, folderName(book)) : picked
}

/** The files the retired "Keep a Markdown copy" listed as its own in a folder (empty if it kept none there). */
export function oldCopyFiles(dir: string): string[] {
  try {
    const files = (JSON.parse(readFileSync(join(dir, OLD_MANIFEST), 'utf8')) as { files?: string[] }).files ?? []
    return files.filter((name) => name === basename(name))
  } catch {
    return []
  }
}

/** What this run has written: name to words, which note each file is, and the last full set (for writing back). */
export type Kept = { written: Map<string, string>; owner: Map<string, string>; last: Map<string, string> | null; dir: string | null }
export const kept = (): Kept => ({ written: new Map(), owner: new Map(), last: null, dir: null })

type Manifest = { files?: string[]; ids?: Record<string, string>; attachments?: string[] }

/** A path from the layout, only ever inside the folder. */
const inside = (dir: string, name: string): string | null => {
  const at = resolve(dir, name)
  return at.startsWith(resolve(dir) + sep) ? at : null
}

/** A name taken by someone else's file, made our own: "Foo.md" to "Foo (Haligtree).md", then "Foo (Haligtree 2).md". */
const ownName = (name: string, k: number): string => {
  const dot = name.toLowerCase().endsWith('.md') ? name.length - 3 : name.length
  return `${name.slice(0, dot)} (Haligtree${k > 1 ? ` ${k}` : ''})${name.slice(dot)}`
}

/**
 * The layout with every path that would land on a file this app did not write (in neither its list nor this run's)
 * moved to a name of its own beside it. An Obsidian note that happens to be called "Foo.md" is never written over.
 */
function besideOthers(dir: string, files: Map<string, string>, owners: Map<string, string>, ours: Set<string>): { files: Map<string, string>; owners: Map<string, string> } {
  const taken = (name: string): boolean => !ours.has(name) && existsSync(inside(dir, name) ?? '')
  if (![...files.keys()].some(taken)) return { files, owners }
  const nextFiles = new Map<string, string>()
  const nextOwners = new Map<string, string>()
  for (const [name, text] of files) {
    let at = name
    if (taken(name)) {
      for (let k = 1; k < 100; k++) {
        at = ownName(name, k)
        if (ours.has(at) || (!files.has(at) && !nextFiles.has(at) && !taken(at))) break
      }
    }
    nextFiles.set(at, text)
    const id = owners.get(name)
    if (id) nextOwners.set(at, id)
  }
  return { files: nextFiles, owners: nextOwners }
}

/** Written under a temporary name beside it, then renamed into place in one step. */
async function put(at: string, text: string | { from: string }): Promise<void> {
  await mkdir(dirname(at), { recursive: true })
  const part = join(dirname(at), `.${basename(at)}.${process.pid}.part`)
  try {
    if (typeof text === 'string') await writeFile(part, text)
    else await copyFile(text.from, part)
    await rename(part, at)
  } catch (error) {
    await rm(part, { force: true }).catch(() => undefined)
    throw error
  }
}

/** An emptied folder this app made goes too, up to the book's own folder; one holding anything else stays. */
async function prune(dir: string, at: string): Promise<void> {
  const top = resolve(dir)
  for (let up = dirname(at); up.startsWith(top + sep); up = dirname(up)) {
    if (!(await rmdir(up).then(() => true, () => false))) return
  }
}

/**
 * The folder brought in line with the book. `files`: path to words; `owners`: path to the note it is, so a note
 * renamed or moved has its file renamed rather than written anew; `pictures`: the book's own pictures and files
 * folder, mirrored into Attachments (only the ones listed here are ever removed).
 */
export async function keepFolder(dir: string, files: Map<string, string>, owners: Map<string, string>, pictures: string | null, state: Kept): Promise<{ wrote: number; moved: number; removed: number }> {
  if (state.dir !== dir) Object.assign(state, kept(), { dir })
  await mkdir(dir, { recursive: true })
  let manifest: Manifest = {}
  try {
    manifest = JSON.parse(await readFile(join(dir, MANIFEST), 'utf8')) as Manifest
  } catch {
    // Its first pass.
  }
  const before = manifest.files ?? []
  ;({ files, owners } = besideOthers(dir, files, owners, new Set([...before, ...state.written.keys()])))
  // Where each note's file was last: this run's own knowledge first, then the list left by an earlier run.
  const wasAt = new Map<string, string>()
  for (const [path, id] of Object.entries(manifest.ids ?? {})) wasAt.set(id, path)
  for (const [path, id] of state.owner) wasAt.set(id, path)
  let wrote = 0
  let moved = 0
  let removed = 0
  for (const [name, text] of files) {
    const at = inside(dir, name)
    if (!at) continue
    // Renamed or moved: the file goes with it, on disk, before anything is written.
    const id = owners.get(name)
    const old = id ? wasAt.get(id) : undefined
    const from = old && old !== name && !files.has(old) ? inside(dir, old) : null
    if (from && existsSync(from) && !existsSync(at)) {
      await mkdir(dirname(at), { recursive: true })
      await rename(from, at)
      await prune(dir, from)
      const words = state.written.get(old!)
      state.written.delete(old!)
      if (words !== undefined) state.written.set(name, words)
      moved += 1
    }
    if (state.written.get(name) === text && existsSync(at)) continue
    // After a restart, or a move: a file already as it should be is not written again.
    if ((await readFile(at, 'utf8').catch(() => null)) === text) {
      state.written.set(name, text)
      continue
    }
    await put(at, text)
    state.written.set(name, text)
    wrote += 1
  }
  for (const name of new Set([...before, ...state.written.keys()])) {
    if (files.has(name)) continue
    state.written.delete(name)
    const at = inside(dir, name)
    if (!at || !name.endsWith('.md') || !existsSync(at)) continue
    await rm(at, { force: true })
    await prune(dir, at)
    removed += 1
  }
  state.owner = new Map([...owners].filter(([path]) => files.has(path)))
  // Attachments: the book's pictures and files, new ones copied; one the book no longer keeps leaves, if listed here.
  const attachments: string[] = []
  if (pictures) {
    const have = existsSync(pictures) ? (await readdir(pictures, { recursive: true, withFileTypes: true })).filter((one) => one.isFile() && !/\.(tmp|part)$/.test(one.name)) : []
    for (const one of have) {
      const name = join(one.parentPath, one.name).slice(resolve(pictures).length + 1)
      const at = inside(join(dir, 'Attachments'), name)
      if (!at) continue
      attachments.push(name)
      if (!existsSync(at)) await put(at, { from: join(one.parentPath, one.name) })
    }
    const keep = new Set(attachments)
    for (const name of manifest.attachments ?? []) {
      const at = inside(join(dir, 'Attachments'), name)
      if (keep.has(name) || !at || !existsSync(at)) continue
      await rm(at, { force: true })
      await prune(dir, at)
      removed += 1
    }
  }
  const list = [...files.keys()].sort()
  attachments.sort()
  const same = (a: string[] = [], b: string[]): boolean => a.length === b.length && a.every((one, at) => one === b[at])
  if (wrote || moved || removed || !same(before, list) || !same(manifest.attachments, attachments))
    await put(join(dir, MANIFEST), JSON.stringify({ about: 'Kept by Haligtree as you write. Edits made here are not read back; a file deleted here is written again.', files: list, ids: Object.fromEntries(state.owner), attachments }, null, 1))
  state.last = files
  return { wrote, moved, removed }
}

/**
 * Files of the last pass that are gone from the folder (deleted in Finder or another app), written again. `touched`:
 * the paths the folder said changed (a file, or a whole folder taken away); only the files at or under them are
 * looked at. Without it, every one is.
 */
export async function writeBack(state: Kept, touched?: Iterable<string>): Promise<number> {
  if (!state.dir || !state.last) return 0
  const paths = touched ? [...touched].map((one) => one.split(sep).join('/')) : null
  const near = (name: string): boolean => !paths || paths.some((one) => name === one || name.startsWith(one + '/'))
  let wrote = 0
  for (const [name, text] of state.last) {
    if (!near(name)) continue
    const at = inside(state.dir, name)
    if (!at || existsSync(at)) continue
    await put(at, text)
    state.written.set(name, text)
    wrote += 1
  }
  return wrote
}

/**
 * The retired "Keep a Markdown copy" folder taken over once: the flat files it wrote (and only those, by its own
 * list) and its list are taken away, so the book's folder written there next is not doubled. Its assets/ copy
 * stays (something else may point at it), as does anything else in the folder.
 */
export async function clearOldCopy(dir: string): Promise<void> {
  let files: string[] = []
  try {
    files = (JSON.parse(await readFile(join(dir, OLD_MANIFEST), 'utf8')) as { files?: string[] }).files ?? []
  } catch {
    return
  }
  for (const name of files) if (name === basename(name) && name.endsWith('.md')) await rm(join(dir, name), { force: true })
  await rm(join(dir, OLD_MANIFEST), { force: true })
}
