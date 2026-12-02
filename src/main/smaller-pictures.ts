import { ipcMain } from 'electron'
import { createHash, randomUUID } from 'crypto'
import { copyFile, readdir, readFile, rename, rm, stat, writeFile } from 'fs/promises'
import { existsSync } from 'fs'
import { join } from 'path'
import { atomically, changed, database } from './captures'
import { backUpWatched, backupDir, backupStatus } from './backup'
import { assetsDir, lookAhead } from './pictures'
import { inPage, smaller } from './webp'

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
type Turned = Record<string, string>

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

/** The tables a note's words live in: every one but a search index's own (written by the database from the others). */
function tables(): string[] {
  const all = database().prepare("select name, sql from sqlite_master where type = 'table' and name not like 'sqlite_%'").all() as { name: string; sql: string | null }[]
  const virtual = all.filter((one) => /^create virtual/i.test(one.sql ?? '')).map((one) => one.name)
  return all.map((one) => one.name).filter((name) => !virtual.some((index) => name === index || name.startsWith(`${index}_`)))
}

/** Every mention of a name in `turned`'s keys written as its value, in one go: the database, then the book's .json files. */
async function repoint(turned: Turned): Promise<number> {
  const names = Object.keys(turned)
  if (!names.length) return 0
  const pattern = new RegExp(names.map((name) => name.replace('.', '\\.')).join('|'), 'g')
  const swap = (text: string): string => text.replace(pattern, (name) => turned[name])
  const db = database()
  // Only text that holds the ending being swapped away is read (".png", or ".webp" on an Undo): the rest is left alone.
  const ending = `%${names[0].slice(names[0].lastIndexOf('.'))}%`
  let rows = 0
  atomically(() => {
    for (const table of tables()) {
      const quoted = `"${table.replace(/"/g, '""')}"`
      const columns = (db.prepare(`select name from pragma_table_info(?)`).all(table) as { name: string }[]).map((one) => one.name)
      for (const column of columns) {
        const col = `"${column.replace(/"/g, '""')}"`
        const hits = db.prepare(`select rowid as at, ${col} as value from ${quoted} where typeof(${col}) = 'text' and ${col} like ?`).all(ending) as { at: number; value: string }[]
        const update = db.prepare(`update ${quoted} set ${col} = ? where rowid = ?`)
        for (const { at, value } of hits) {
          const next = swap(value)
          if (next !== value) (update.run(next, at), rows++)
        }
      }
    }
  })
  const book = join(assetsDir(), '..')
  for (const file of (await readdir(book).catch(() => [] as string[])).filter((name) => name.endsWith('.json'))) {
    const text = await readFile(join(book, file), 'utf8').catch(() => null)
    if (!text) continue
    const next = swap(text)
    if (next === text) continue
    const temporary = join(book, `${file}.${randomUUID()}.part`)
    await writeFile(temporary, next)
    await rename(temporary, join(book, file))
  }
  return rows
}

/** Every PNG turned to WebP, after a fresh backup. The PNG is removed only once its copy is in the backup. */
async function run(): Promise<{ turned: number; before: number; after: number } | { error: string }> {
  await backUpWatched(true)
  const status = await backupStatus()
  if (status.failing) return { error: `The backup did not work, so nothing was changed: ${status.failing}` }
  const kept = join(backupDir(), 'assets')
  const turned: Turned = {}
  let before = 0
  let after = 0
  await inPage(async (encode) => {
    for (const { name, size } of await pngs()) {
      if (!existsSync(join(kept, name))) continue
      const small = await smaller(await readFile(join(assetsDir(), name)), encode)
      if (!small) continue
      const webp = `${createHash('sha256').update(small).digest('hex')}.webp`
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
  const earlier: Turned = JSON.parse(await readFile(ledger(), 'utf8').catch(() => '{}'))
  await writeFile(ledger(), JSON.stringify({ ...earlier, ...turned }))
  await repoint(turned)
  for (const name of Object.keys(turned)) await rm(join(assetsDir(), name), { force: true })
  changed()
  return { turned: Object.keys(turned).length, before, after }
}

/** Every picture the run turned back as it was: the PNG copied in from the backup, every mention pointed back at it. */
async function undo(): Promise<{ restored: number } | { error: string }> {
  const turned: Turned = JSON.parse(await readFile(ledger(), 'utf8').catch(() => '{}'))
  const kept = join(backupDir(), 'assets')
  const back: Turned = {}
  for (const [png, webp] of Object.entries(turned)) {
    const ok = await copyFile(join(kept, png), join(assetsDir(), png)).then(() => true, () => false)
    if (ok) back[webp] = png
  }
  if (Object.keys(turned).length && !Object.keys(back).length) return { error: `The backup's pictures could not be read at ${kept}, so nothing was changed.` }
  await repoint(back)
  for (const webp of Object.keys(back)) await rm(join(assetsDir(), webp), { force: true })
  const left = Object.fromEntries(Object.entries(turned).filter(([, webp]) => !back[webp]))
  if (Object.keys(left).length) await writeFile(ledger(), JSON.stringify(left))
  else await rm(ledger(), { force: true })
  changed()
  return { restored: Object.keys(back).length }
}

export function registerSmallerPictures(): void {
  ipcMain.handle('haligtree:pictures:smaller:measure', () => measure())
  ipcMain.handle('haligtree:pictures:smaller:run', () => run())
  ipcMain.handle('haligtree:pictures:smaller:undo', () => undo())
}
