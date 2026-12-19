import type { DatabaseSync } from 'node:sqlite'

/** Old file name to new, as “Make pictures smaller” turns a PNG to its WebP (and its Undo turns it back). */
export type Turned = Record<string, string>

/** The tables a note's words live in: every one but a search index's own (written by the database from the others). */
function tables(db: DatabaseSync): string[] {
  const all = db.prepare("select name, sql from sqlite_master where type = 'table' and name not like 'sqlite_%'").all() as { name: string; sql: string | null }[]
  const virtual = all.filter((one) => /^create virtual/i.test(one.sql ?? '')).map((one) => one.name)
  return all.map((one) => one.name).filter((name) => !virtual.some((index) => name === index || name.startsWith(`${index}_`)))
}

/**
 * Every mention of a name in `turned`'s keys, in any table and column of the book, written as its value. The caller
 * runs it inside one write, so it lands or rolls back whole. Returns how many rows changed.
 *
 * A column that is its table's key (picture_looks, picture_words, picture_sight: one row about each file, by its name)
 * is not a mention but the record of that file: it follows the file to its new name, and where the new name already has
 * one (its look measured the moment the WebP was stored, or two PNGs turned into the same WebP) the one moved in takes
 * its place, as both are about the same picture. A plain update stopped the whole run on “UNIQUE constraint failed:
 * picture_looks.name” (the owner, 19 Dec).
 */
export function repointRows(db: DatabaseSync, turned: Turned): { rows: number; places: Place[] } {
  const names = Object.keys(turned)
  const places: Place[] = []
  if (!names.length) return { rows: 0, places }
  const swap = swapper(turned)
  const shared = sharedOf(turned)
  // Only text that holds the ending being swapped away is read (".png", or ".webp" on an Undo): the rest is left alone.
  const ending = `%${names[0].slice(names[0].lastIndexOf('.'))}%`
  let rows = 0
  for (const table of tables(db)) {
    const quoted = `"${table.replace(/"/g, '""')}"`
    const columns = db.prepare('select name, pk from pragma_table_info(?)').all(table) as { name: string; pk: number }[]
    for (const { name: column, pk } of columns) {
      const col = `"${column.replace(/"/g, '""')}"`
      const hits = db.prepare(`select rowid as at, ${col} as value from ${quoted} where typeof(${col}) = 'text' and ${col} like ?`).all(ending) as { at: number; value: string }[]
      const update = db.prepare(`update ${pk ? 'or replace ' : ''}${quoted} set ${col} = ? where rowid = ?`)
      for (const { at, value } of hits) {
        const next = swap(value)
        if (next === value) continue
        update.run(next, at)
        rows++
        const was = sharedIn(value, turned, shared)
        if (!pk && was.length) places.push({ table, column, at, names: was })
      }
    }
  }
  return { rows, places }
}

/**
 * Where two old names became one new name (two PNGs of one picture, one WebP), the old names a text held, in order:
 * kept with the run's Undo so each note gets its own PNG back, never both the same one with the other left pointed at
 * by nothing. A row by its table, column and rowid; one of the book's .json files by its name.
 */
export type Place = { table: string; column: string; at: number; names: string[] } | { file: string; names: string[] }

/** The new names more than one old name became. */
export function sharedOf(turned: Turned): Set<string> {
  const seen = new Set<string>()
  const twice = new Set<string>()
  for (const name of Object.values(turned)) (seen.has(name) ? twice : seen).add(name)
  return twice
}

const patternOf = (names: string[]): RegExp => new RegExp(names.map((name) => name.replace(/\./g, '\\.')).join('|'), 'g')

/** The old names in `text` whose new name is shared, in the order the text holds them. */
export function sharedIn(text: string, turned: Turned, shared = sharedOf(turned)): string[] {
  if (!shared.size) return []
  return (text.match(patternOf(Object.keys(turned))) ?? []).filter((name) => shared.has(turned[name]))
}

/**
 * `text` with each shared new name given back the old name it was at that place, in order (`turned` old to new, as the
 * run wrote it). Null when the text no longer matches what was kept (a note changed since), or an old name is not in
 * `back` (its file could not be brought back): then the plain swap back decides.
 */
export function giveBack(text: string, names: string[], turned: Turned, back: Set<string>): string | null {
  const shared = sharedOf(turned)
  if (!shared.size) return null
  const pattern = patternOf([...shared])
  const found = text.match(pattern) ?? []
  if (found.length !== names.length || names.some((name, at) => turned[name] !== found[at] || !back.has(name))) return null
  let at = 0
  return text.replace(pattern, () => names[at++])
}

/** Every kept row place given back its own old names (see `giveBack`). The caller runs it inside one write. */
export function giveBackRows(db: DatabaseSync, places: Place[], turned: Turned, back: Set<string>): void {
  for (const place of places) {
    if (!('table' in place)) continue
    const quoted = `"${place.table.replace(/"/g, '""')}"`
    const col = `"${place.column.replace(/"/g, '""')}"`
    const row = db.prepare(`select ${col} as value from ${quoted} where rowid = ?`).get(place.at) as { value: unknown } | undefined
    const next = typeof row?.value === 'string' ? giveBack(row.value, place.names, turned, back) : null
    if (next !== null) db.prepare(`update ${quoted} set ${col} = ? where rowid = ?`).run(next, place.at)
  }
}

/** Every mention of a name in `turned`'s keys in a text written as its value: a row's words, or one of the book's .json files. */
export function swapper(turned: Turned): (text: string) => string {
  const names = Object.keys(turned)
  if (!names.length) return (text) => text
  const pattern = patternOf(names)
  return (text) => text.replace(pattern, (name) => turned[name])
}
