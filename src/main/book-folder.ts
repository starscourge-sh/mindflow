import { existsSync } from 'node:fs'
import { mkdir, readFile, rename, rm, rmdir, writeFile } from 'node:fs/promises'
import { basename, dirname, join, resolve, sep } from 'node:path'
import { isRealFolder } from './real-folder.ts'

/**
 * Each book is also a real folder (work list part 2, item 13), one way: the
 * app writes ~/Documents/Haligtree/<book>/ as you write, and the book stays the
 * one to trust. The files come from the export's own layout (premium-export.ts,
 * `layoutBook` with `folder`). Only what changed is written, each file under a
 * temporary name first and renamed into place, so another app never reads half
 * a note. A note renamed, moved or binned leaves its old file; a file deleted
 * here is written again. Only files this app wrote (listed in MANIFEST) are
 * ever changed or removed; anything else in the folder is left alone.
 */

export const MANIFEST = '.haligtree-folder.json'

/**
 * The folder every book's folder sits in, or why none may be written. Under
 * test (HALIGTREE_QA_AWAY) it must be given (HALIGTREE_BOOK_FOLDER), and never
 * the real ~/Documents/Haligtree, a folder holding it, or the real data folder.
 */
export function shelfFolder(env: Record<string, string | undefined>, home: string, appData: string): { root: string } | { refused: string } {
  const real = join(home, 'Documents', 'Haligtree')
  const given = env.HALIGTREE_BOOK_FOLDER?.trim()
  if (env.HALIGTREE_QA_AWAY === undefined) return { root: given ? resolve(given) : real }
  if (!given) return { refused: 'a test run has no book folder of its own (HALIGTREE_BOOK_FOLDER)' }
  const root = resolve(given)
  const a = root.toLowerCase()
  const r = real.toLowerCase()
  if (a === r || a.startsWith(r + sep) || r.startsWith(a + sep)) return { refused: `HALIGTREE_BOOK_FOLDER is the real book folder (${given})` }
  if (isRealFolder(root, appData)) return { refused: `HALIGTREE_BOOK_FOLDER is inside the real data folder (${given})` }
  return { root }
}

/** A book's name as a folder name: no slashes or colons, never empty, never hidden. */
export const folderName = (name: string): string => name.replace(/[\\/:*?"<>|\n\r]+/g, ' ').replace(/\s+/g, ' ').replace(/^\.+/, '').trim().slice(0, 80).trim() || 'Book'

/** What this run has written: name to words, and the last full set (for writing back a deleted file). */
export type Kept = { written: Map<string, string>; last: Map<string, string> | null; dir: string | null }
export const kept = (): Kept => ({ written: new Map(), last: null, dir: null })

/** A path from the layout, only ever inside the folder. */
const inside = (dir: string, name: string): string | null => {
  const at = resolve(dir, name)
  return at.startsWith(resolve(dir) + sep) ? at : null
}

/** Written under a temporary name beside it, then renamed into place in one step. */
async function put(at: string, text: string): Promise<void> {
  await mkdir(dirname(at), { recursive: true })
  const part = join(dirname(at), `.${basename(at)}.${process.pid}.part`)
  try {
    await writeFile(part, text)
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

/** The folder brought in line with `files`: new and changed ones written, ones no longer in the book taken away. */
export async function keepFolder(dir: string, files: Map<string, string>, state: Kept): Promise<{ wrote: number; removed: number }> {
  if (state.dir !== dir) Object.assign(state, { written: new Map(), last: null, dir })
  await mkdir(dir, { recursive: true })
  let before: string[] = []
  try {
    before = (JSON.parse(await readFile(join(dir, MANIFEST), 'utf8')) as { files?: string[] }).files ?? []
  } catch {
    // Its first pass.
  }
  let wrote = 0
  let removed = 0
  for (const [name, text] of files) {
    const at = inside(dir, name)
    if (!at) continue
    if (state.written.get(name) === text && existsSync(at)) continue
    // After a restart: a file already as it should be is not written again.
    if (!state.written.has(name) && (await readFile(at, 'utf8').catch(() => null)) === text) {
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
    if (!at || !name.endsWith('.md')) continue
    await rm(at, { force: true })
    await prune(dir, at)
    removed += 1
  }
  const list = [...files.keys()].sort()
  if (wrote || removed || before.length !== list.length || before.some((name, at) => name !== list[at]))
    await put(join(dir, MANIFEST), JSON.stringify({ about: 'Kept by Haligtree as you write. Edits made here are not read back; a file deleted here is written again.', files: list }, null, 1))
  state.last = files
  return { wrote, removed }
}

/** Files of the last pass that are gone from the folder (deleted in Finder or another app), written again. */
export async function writeBack(state: Kept): Promise<number> {
  if (!state.dir || !state.last) return 0
  let wrote = 0
  for (const [name, text] of state.last) {
    const at = inside(state.dir, name)
    if (!at || existsSync(at)) continue
    await put(at, text)
    state.written.set(name, text)
    wrote += 1
  }
  return wrote
}
