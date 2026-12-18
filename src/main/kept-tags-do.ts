import type { DatabaseSync } from 'node:sqlite'
import { checkMarkdown } from './backup'
import { plain } from './card-words'
import { tagsKept } from './property-tags'
import { tagsIn } from './tag-words'

/**
 * What a tag put on in Properties does, exactly as the same tag typed into the words does (captures.ts and
 * haligtree.ts saves): #bit makes the note private, once, and only where the words do not carry #bit already (taken
 * off again, the note stays private, as with a typed #bit); any new tag sorts an imported note. Called after every
 * write of a note's kept tags (the Tags row, an offer, a selection's “Tag”, Tidy), with its fields before and after.
 */
export function keptTagsDo(db: DatabaseSync, table: 'captures' | 'nuggets', id: string, was: unknown, now: unknown): void {
  const had = tagsKept(was)
  const added = tagsKept(now).filter((tag) => !had.includes(tag))
  if (!added.length) return
  if (table === 'nuggets') db.prepare('update nuggets set unsorted = 0 where id = ? and unsorted = 1').run(id)
  if (!added.includes('bit')) return
  const row = db.prepare(`select title, body, private from ${table} where id = ?`).get(id) as { title: string | null; body: string | null; private: number } | undefined
  if (!row || row.private) return
  let words = row.body ?? ''
  try { words = plain(JSON.parse(words)) } catch { /* Markdown, as it is */ }
  if (tagsIn(`${row.title ?? ''} ${words}`).includes('bit')) return
  db.prepare(`update ${table} set private = 1 where id = ?`).run(id)
  if (table === 'captures') checkMarkdown(id)
}
