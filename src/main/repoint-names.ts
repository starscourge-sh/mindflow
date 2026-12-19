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
export function repointRows(db: DatabaseSync, turned: Turned): number {
  const names = Object.keys(turned)
  if (!names.length) return 0
  const swap = swapper(turned)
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
        if (next !== value) (update.run(next, at), rows++)
      }
    }
  }
  return rows
}

/** Every mention of a name in `turned`'s keys in a text written as its value: a row's words, or one of the book's .json files. */
export function swapper(turned: Turned): (text: string) => string {
  const names = Object.keys(turned)
  if (!names.length) return (text) => text
  const pattern = new RegExp(names.map((name) => name.replace('.', '\\.')).join('|'), 'g')
  return (text) => text.replace(pattern, (name) => turned[name])
}
