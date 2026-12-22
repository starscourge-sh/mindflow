import { ipcMain } from 'electron'
import { createHash, randomUUID } from 'crypto'
import { copyFile, readdir, readFile, rename, rm, stat, writeFile } from 'fs/promises'
import { existsSync } from 'fs'
import { join } from 'path'
import { atomically, changed, database } from './captures'
import { backUpWatched, backupDir, backupStatus } from './backup'
import { assetsDir, lookAhead } from './pictures'
import { inPage, isShot, smaller } from './webp'
import { keepShot } from './own-pictures'
import { giveBack, giveBackRows, repointRows, sharedIn, sharedOf, swapper, type Place, type Turned } from './repoint-names'

/**
 * “Make pictures smaller” (Settings, item 313): the book's PNGs (pictures pasted before new ones were kept as WebP)
 * written again as WebP, about a fifth of the size. Never run by itself: Settings asks for it.
 *
 *   1. `measure`: how many there are and about how much it saves, from a sample of them encoded for real.
 *   2. `run`: a fresh backup first (backup.ts: the database and every picture, which the backup never removes), then
 *      each PNG turned, every mention of its name in the book (any table, any column, as unused.ts finds them, and the
 *      book's own .json files) pointed at the WebP, and only then the PNG removed. What was turned is written beside the
 *      backup (`smaller-pictures.json`), so:
 *   3. `undo`: the PNGs copied back from the backup and every mention pointed back at them.
 */

const PNG = /^([a-f0-9]{64})\.png$/
/** Where the run writes what it turned into what, for its Undo. */
const ledger = (): string => join(backupDir(), 'smaller-pictures.json')
/** The ledger: what was turned into what, and where two PNGs became one WebP, which PNG each place held (repoint-names.ts). */
type Ledger = { turned: Turned; places: Place[] }
const readLedger = async (): Promise<{ text: string | null; ledger: Ledger }> => {
  const text = await readFile(ledger(), 'utf8').catch(() => null)
  const kept = JSON.parse(text ?? '{}') as Partial<Ledger> | Turned
  // Written by an earlier build: only what was turned, as a plain map.
  return { text, ledger: 'turned' in kept && typeof kept.turned === 'object' ? { turned: kept.turned as Turned, places: (kept.places as Place[]) ?? [] } : { turned: kept as Turned, places: [] } }
}

const pngs = async (): Promise<{ name: string; size: number }[]> => {
  const names = (await readdir(assetsDir()).catch(() => [] as string[])).filter((name) => PNG.test(name))
  const sized = await Promise.all(names.map(async (name) => ({ name, size: (await stat(join(assetsDir(), name)).catch(() => null))?.size ?? 0 })))
  return sized.filter((one) => one.size > 0)
}

/** The share a sample kept, by the sample's names: Settings opened again asks no page to encode the same pictures. */
let judged: { names: string; share: number } | null = null

/** How many PNGs, their bytes, and the bytes a run would save, judged on up to 24 of them spread from small to large. */
async function measure(): Promise<{ count: number; bytes: number; saves: number; undo: boolean }> {
  const all = (await pngs()).sort((a, b) => a.size - b.size)
  const bytes = all.reduce((sum, one) => sum + one.size, 0)
  const sample = all.length <= 24 ? all : Array.from({ length: 24 }, (_, at) => all[Math.floor(((at + 0.5) * all.length) / 24)])
  const names = sample.map((one) => one.name).join()
  if (sample.length && judged?.names !== names) {
    let before = 0
    let after = 0
    await inPage(async (encode) => {
      for (const one of sample) {
        const original = await readFile(join(assetsDir(), one.name))
        before += original.byteLength
        after += (await smaller(original, encode))?.byteLength ?? original.byteLength
      }
    })
    judged = { names, share: before ? after / before : 1 }
  }
  return { count: all.length, bytes, saves: sample.length && judged ? Math.round(bytes * (1 - judged.share)) : 0, undo: existsSync(ledger()) }
}

/** Every mention of a name in `turned`'s keys written as its value in the database, in one write that lands or rolls back whole. */
const repoint = (turned: Turned): Place[] => atomically(() => repointRows(database(), turned)).places

/**
 * The same in the book's own .json files, once the database has them; on an Undo (`undoing`), each file kept in the
 * ledger's places first gets its own PNGs back. Returns the files' places where two PNGs became one WebP.
 */
async function repointFiles(turned: Turned, undoing?: { ledger: Ledger; back: Set<string> }): Promise<Place[]> {
  const swap = swapper(turned)
  const shared = sharedOf(turned)
  const places: Place[] = []
  const book = join(assetsDir(), '..')
  for (const file of (await readdir(book).catch(() => [] as string[])).filter((name) => name.endsWith('.json'))) {
    const text = await readFile(join(book, file), 'utf8').catch(() => null)
    if (!text) continue
    const kept = undoing?.ledger.places.find((place) => 'file' in place && place.file === file)
    const next = swap((kept && giveBack(text, kept.names, undoing!.ledger.turned, undoing!.back)) ?? text)
    if (next === text) continue
    const was = sharedIn(text, turned, shared)
    if (was.length) places.push({ file, names: was })
    const temporary = join(book, `${file}.${randomUUID()}.part`)
    await writeFile(temporary, next)
    await rename(temporary, join(book, file))
  }
  return places
}

/** Every PNG turned to WebP, after a fresh backup. The PNG is removed only once its copy is in the backup. */
async function run(): Promise<{ turned: number; before: number; after: number } | { error: string }> {
  await backUpWatched(true)
  const status = await backupStatus()
  if (status.failing) return { error: `The backup did not work, so nothing was changed: ${status.failing}` }
  const kept = join(backupDir(), 'assets')
  const turned: Turned = {}
  /** WebPs this run wrote that were not in the book before: the only ones taken away again if the run cannot finish. */
  const fresh = new Set<string>()
  let before = 0
  let after = 0
  await inPage(async (encode) => {
    for (const { name, size } of await pngs()) {
      if (!existsSync(join(kept, name))) continue
      const original = await readFile(join(assetsDir(), name))
      const small = await smaller(original, encode)
      if (!small) continue
      // A screenshot says so in its PNG alone: written down, and it follows the picture to its new name (repoint).
      if (isShot(original)) keepShot(name)
      const webp = `${createHash('sha256').update(small).digest('hex')}.webp`
      if (!existsSync(join(assetsDir(), webp))) fresh.add(webp)
      const temporary = join(assetsDir(), `${webp}.${randomUUID()}.tmp`)
      await writeFile(temporary, small)
      await rename(temporary, join(assetsDir(), webp))
      lookAhead(webp)
      turned[name] = webp
      before += size
      after += small.byteLength
    }
  })
  // What was turned is written down before any link changes, so an Undo always knows the way back.
  const { text: had, ledger: earlier } = await readLedger()
  const write = (places: Place[]): Promise<void> => writeFile(ledger(), JSON.stringify({ turned: { ...earlier.turned, ...turned }, places: [...earlier.places, ...places] } satisfies Ledger))
  await write([])
  let places: Place[]
  try {
    places = repoint(turned)
  } catch (error) {
    // Rolled back whole, so no note points at a WebP: they go, and the ledger is as it was, so
    // “Put them back” is never offered for pictures that were not changed.
    for (const webp of fresh) await rm(join(assetsDir(), webp), { force: true })
    await (had === null ? rm(ledger(), { force: true }) : writeFile(ledger(), had))
    throw error
  }
  places.push(...(await repointFiles(turned)))
  if (places.length) await write(places)
  for (const name of Object.keys(turned)) await rm(join(assetsDir(), name), { force: true })
  changed()
  return { turned: Object.keys(turned).length, before, after }
}

/** Every picture the run turned back as it was: the PNG copied in from the backup, every mention pointed back at it. */
async function undo(): Promise<{ restored: number } | { error: string }> {
  const { ledger: kept } = await readLedger()
  const { turned } = kept
  const from = join(backupDir(), 'assets')
  // Each WebP back to a PNG that came back; where two PNGs became one WebP, the places kept give each its own first.
  const back: Turned = {}
  const came = new Set<string>()
  for (const [png, webp] of Object.entries(turned)) {
    const ok = await copyFile(join(from, png), join(assetsDir(), png)).then(() => true, () => false)
    if (ok) (came.add(png), (back[webp] ??= png))
  }
  if (Object.keys(turned).length && !Object.keys(back).length) return { error: `The backup's pictures could not be read at ${from}, so nothing was changed.` }
  atomically(() => (giveBackRows(database(), kept.places, turned, came), repointRows(database(), back)))
  await repointFiles(back, { ledger: kept, back: came })
  for (const webp of Object.keys(back)) await rm(join(assetsDir(), webp), { force: true })
  const left = Object.fromEntries(Object.entries(turned).filter(([, webp]) => !back[webp]))
  if (Object.keys(left).length) await writeFile(ledger(), JSON.stringify({ turned: left, places: [] } satisfies Ledger))
  else await rm(ledger(), { force: true })
  changed()
  return { restored: came.size }
}

export function registerSmallerPictures(): void {
  ipcMain.handle('haligtree:pictures:smaller:measure', () => measure())
  ipcMain.handle('haligtree:pictures:smaller:run', () => run())
  ipcMain.handle('haligtree:pictures:smaller:undo', () => undo())
}
