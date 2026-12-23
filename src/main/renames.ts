import { BrowserWindow, ipcMain, type WebContents } from 'electron'
import { randomUUID } from 'crypto'

import { KINDS, LABEL, atomically, changed, database } from './captures'
import { NOTE_KEY } from './name'
import { dropEmptyGroups } from './groups'
import { writeMarkdown } from './backup'
import { markdown } from './haligtree'
import { changeLinks, resolveLinks, type LinkLook } from './link-rename'
import { nameLineIn } from './blocks'
import { ask } from './reader'

/**
 * A note's name is its first line, so it changes as you type. Once it has
 * rested a moment under a new name, every link to it in every note is written
 * again with that name (link-rename.ts), and the window that renamed it is
 * told how many, for one notice with one Undo.
 */
const REST = 2500
type Pending = { from: string; timer: ReturnType<typeof setTimeout>; sender?: WebContents }
const pending = new Map<string, Pending>()
type Undo = { table: 'captures' | 'nuggets'; id: string; before: string; after: string }
const undos = new Map<string, Undo[]>()

/**
 * Where a link points: a note's id alone (a gem's and a question's too, since kept things, 19 Dec), or a goal's or a
 * card's tier (`goal:`, `card:`, or `nugget:` as windows link a card) and its id. Questions' own page still links a
 * question as `question:<id>`: a note's row too.
 */
const partsOf = (link: string): { table: 'captures' | 'nuggets'; id: string } => {
  if (!link.includes(':')) return { table: 'captures', id: link }
  const tier = link.slice(0, link.indexOf(':'))
  const id = link.slice(link.indexOf(':') + 1)
  return { table: tier === 'question' ? 'captures' : 'nuggets', id }
}

/** The name a note goes by now, '' when it is gone or in the Bin. */
function nameNow(link: string): string {
  const { table, id } = partsOf(link)
  const row = (table === 'captures'
    ? database().prepare(`select ${LABEL} as name from captures where id = ? and status != 'discarded'`).get(id)
    : database().prepare("select gem_name(title, body) as name from nuggets where id = ? and binned_at is null").get(id)) as { name: string } | undefined
  return (row?.name ?? '').trim()
}

/** The way a link names a thing: a note (a gem, a question) by its id alone, a goal or a card by its tier and id. */
export const linkOf = (table: 'captures' | 'nuggets', id: string): string => {
  if (table === 'captures') return id
  const tier = (database().prepare('select tier from nuggets where id = ?').get(id) as { tier: string } | undefined)?.tier
  return tier ? `${tier}:${id}` : id
}

/** A note was saved, and was called `before` until then: if its name changed, its links follow once it rests. */
export function watchName(link: string, before: string, sender?: WebContents): void {
  const was = pending.get(link)
  // Unchanged, but a note just made still answers links waiting for its name.
  if (!was && nameNow(link) === before.trim()) {
    if (!before.trim()) void resolveWaiting(link)
    return
  }
  if (was) clearTimeout(was.timer)
  pending.set(link, { from: was?.from ?? before.trim(), sender: sender ?? was?.sender, timer: setTimeout(() => void settle(link), REST) })
}

async function settle(link: string): Promise<void> {
  const was = pending.get(link)
  pending.delete(link)
  if (!was) return
  const to = nameNow(link)
  if (!to) return
  // Links typed to this name before the note had it now point at it.
  await resolveWaiting(link)
  if (!was.from || to === was.from) return
  const { count, token } = await rewrite(link, was.from, to)
  // Told to the window it was renamed in, or the one in front.
  const tell = was.sender && !was.sender.isDestroyed() ? was.sender : BrowserWindow.getFocusedWindow()?.webContents
  if (count) tell?.send('links:renamed', { token, count, from: was.from, to })
}

/** A note as it is kept now, with the links a look was after changed in it. */
type Changed = { tab: 'captures' | 'nuggets'; id: string; number: number | null; was: string; body: unknown; count: number }
/**
 * Every note that holds the links a look is after, changed as it asks and saved: gives back those that were. Every
 * note's words are gone through for them, so the reading thread looks, and only the notes it finds are read here: here,
 * it held every window 20 to 360 ms each time a note was made, named or renamed, and nearly always no link was
 * waiting (23 Dec).
 */
async function throughout(look: LinkLook, still: () => LinkLook = () => look): Promise<Changed[]> {
  const found = await ask('links:in', [look])
  if (!found.length) return []
  const db = database()
  // Asked for again: a note may be gone, or called something else, since it was looked for.
  const now = still()
  const done: Changed[] = []
  atomically(() => {
    for (const { tab, id } of found) {
      const row = db.prepare(`select ${tab === 'captures' ? 'number' : 'null as number'}, body from ${tab} where id = ?`).get(id) as { number: number | null; body: string | null } | undefined
      if (!row?.body) continue
      const { body, count } = changeLinks(row.body, now, pointedAs)
      if (!count) continue
      db.prepare(`update ${tab} set body = ? where id = ?`).run(JSON.stringify(body), id)
      done.push({ tab, id, number: row.number, was: row.body, body, count })
      if (row.number) void writeMarkdown(row.number, typeof body === 'string' ? body : markdown(body))
    }
  })
  if (done.length) changed()
  return done
}

/** Every link to the note, in every note, renamed in one go. */
export async function rewrite(link: string, from: string, to: string): Promise<{ count: number; token: string }> {
  // A link that calls it by another of its names (picked from @ by an alias) keeps it; one saying the old name follows.
  const keep = namesOf(link).slice(1).filter((name) => name.toLowerCase() !== from.trim().toLowerCase())
  const done = await throughout({ renamed: { ids: [link], from, to, keep } })
  const token = randomUUID()
  if (done.length) {
    undos.set(token, done.map(({ tab, id, was, body }) => ({ table: tab, id, before: was, after: JSON.stringify(body) })))
    // A handful of Undos kept, the newest: a notice lasts seconds.
    for (const old of [...undos.keys()].slice(0, -20)) undos.delete(old)
  }
  return { count: done.reduce((sum, one) => sum + one.count, 0), token }
}

/**
 * The names a link may call the note by: its name now, its other names, the aliases an import kept in its fields,
 * and for a note brought in from a vault its path there from any folder up, as Obsidian reads a link naming its
 * folder ("Archive/Twice page" for Archive/Twice page.md).
 */
function namesOf(link: string): string[] {
  const { table, id } = partsOf(link)
  const row = database().prepare(`select aliases, fields, source from ${table} where id = ?`).get(id) as { aliases: string | null; fields: string | null; source: string | null } | undefined
  const parts = row?.source && /\.md$/i.test(row.source) ? row.source.replace(/\.md$/i, '').split('/') : []
  const read = (text: string | null | undefined): unknown => {
    try {
      return JSON.parse(text ?? 'null')
    } catch {
      return null
    }
  }
  const listed = (value: unknown): string[] => Array.isArray(value) ? value.map(String) : typeof value === 'string' ? value.split(',') : []
  const fields = read(row?.fields) as { aliases?: unknown } | null
  return [nameNow(link), ...listed(read(row?.aliases)), ...listed(fields?.aliases), ...parts.slice(0, -1).map((_, at) => parts.slice(at).join('/'))].map((name) => name.trim()).filter(Boolean)
}

/**
 * A waiting link pointed at its note the way an editor points one (findCaptures in lib/capture-links.tsx): its id,
 * its short key and its kind. The book is the one place a waiting link is pointed, so a note open on it is shown
 * what is kept, never pointed again by its editor, and the two never differ.
 */
function pointedAs(link: string): Record<string, string> {
  const { table, id } = partsOf(link)
  if (table === 'nuggets') {
    return { id: link, key: '', kind: link.slice(0, link.indexOf(':')) }
  }
  const row = database().prepare('select kind, number from captures where id = ?').get(id) as { kind: string | null; number: number | null } | undefined
  return { id: link, key: row?.number ? `${NOTE_KEY}-${row.number}` : '', kind: (KINDS as readonly string[]).includes(row?.kind ?? '') ? row!.kind! : 'note' }
}

/**
 * Notes made, renamed, or brought in by a later import: every link in every
 * note still waiting for one of their names (no id, drawn grey and dashed) is
 * given its note's id, so it turns solid and opens it. No Undo: nothing was
 * lost. The first note named wins, as the import's own links do.
 */
export async function resolveWaiting(...links: string[]): Promise<void> {
  const named = (): { waiting: [string, string][] } => {
    const byName = new Map<string, string>()
    for (const link of links) for (const name of namesOf(link)) if (!byName.has(name.toLowerCase())) byName.set(name.toLowerCase(), link)
    return { waiting: [...byName] }
  }
  const look = named()
  if (look.waiting.length) await throughout(look, named)
}

/** A note gone: every link pointed at it waits again for a note by its name (unresolveLinks). */
const forget = async (link: string): Promise<void> => void (await throughout({ gone: link }))

/**
 * The other way round: links inside notes just brought in that wait for a note
 * already here (one made by hand before the import) point at it. Every note's
 * name and aliases are read once, so this is for the end of an import, not a keystroke.
 */
export function resolveWithin(...links: string[]): number {
  if (!links.length) return 0
  const db = database()
  const byName = new Map<string, string>()
  const every = [
    ...(db.prepare("select id from captures where status != 'discarded'").all() as { id: string }[]).map((row) => linkOf('captures', row.id)),
    ...(db.prepare('select id from nuggets where binned_at is null').all() as { id: string }[]).map((row) => linkOf('nuggets', row.id))
  ]
  for (const link of every) for (const name of namesOf(link)) if (!byName.has(name.toLowerCase())) byName.set(name.toLowerCase(), link)
  const count = pointIn(links, byName)
  if (count) changed()
  return count
}

/** The waiting links in these notes whose names `byName` knows, pointed as an editor points one (pointedAs); how many. */
function pointIn(links: string[], byName: Map<string, string>): number {
  const db = database()
  let count = 0
  atomically(() => {
    for (const link of links) {
      const { table, id } = partsOf(link)
      const row = db.prepare(`select body${table === 'captures' ? ', number' : ''} from ${table} where id = ?`).get(id) as { body: string | null; number?: number } | undefined
      if (!row?.body) continue
      let body: unknown
      try {
        body = JSON.parse(row.body)
      } catch {
        body = row.body
      }
      const out = resolveLinks(body, byName, pointedAs)
      if (!out.count) continue
      db.prepare(`update ${table} set body = ? where id = ?`).run(JSON.stringify(out.body), id)
      count += out.count
      if (table === 'captures' && row.number) void writeMarkdown(row.number, typeof out.body === 'string' ? out.body : markdown(out.body))
    }
  })
  return count
}

export function registerRenames(): void {
  // A link made to one line of a note: that line is given its lasting name
  // where it lives, saved like any edit, and the name handed back.
  ipcMain.handle('haligtree:notes:anchor', (_event, link: string, index: number, text: string) => {
    const { table, id } = partsOf(String(link))
    const db = database()
    const row = db.prepare(`select body${table === 'captures' ? ', number' : ''} from ${table} where id = ?`).get(id) as { body: string | null; number?: number } | undefined
    let body: unknown
    try {
      body = JSON.parse(row?.body ?? 'null')
    } catch {
      return null
    }
    const named = nameLineIn(body, Number(index), String(text ?? ''))
    if (!named) return null
    if (named.body !== body) {
      db.prepare(`update ${table} set body = ? where id = ?`).run(JSON.stringify(named.body), id)
      if (table === 'captures' && row?.number) void writeMarkdown(row.number, markdown(named.body))
      changed({ kind: table === 'captures' ? 'capture' : 'item', id })
    }
    return named.id
  })
  // A page made by following a link to nothing, opened and left with nothing
  // but its name: not kept, as Obsidian keeps none. Anything written in it, a
  // tag, a picture, a second line, and it stays. A blank note (“New note”, ⌘T) the
  // same: it has no name and is kept in Writing (or the folder it was made in) from the start, so one named,
  // starred, pinned, or given a tag, a property, a kind or a reminder since stays.
  ipcMain.handle('haligtree:ghost:drop', (_event, id: string, name: string) => {
    const db = database()
    const row = db.prepare(`select body, status, (title <> '' or kind <> 'note' or coalesce(starred_at, pinned_at, remind_at, remembered_at, fields, plain_tags, aliases) is not null) as given from captures where id = ?`)
      .get(String(id)) as { body: string | null; status: string; given: number } | undefined
    if (!row || (name === '' ? row.status !== 'filed' || row.given : row.status !== 'open')) return false
    let body: { content?: { type?: string; content?: { text?: string }[] }[] } | null = null
    try {
      body = JSON.parse(row.body ?? 'null')
    } catch {
      return false
    }
    const blocks = (body?.content ?? []).filter((block) => (block.content ?? []).length || !['paragraph', 'heading'].includes(block.type ?? ''))
    const words = blocks.map((block) => (block.content ?? []).map((one) => one.text ?? '').join('')).join('\n').trim()
    const bare = blocks.length <= 1 && (!words || words === String(name).trim()) && blocks.every((block) => ['paragraph', 'heading'].includes(block.type ?? '') && (block.content ?? []).every((one) => one.text !== undefined))
    if (!bare) return false
    db.prepare('delete from captures where id = ?').run(String(id))
    // Its making pointed the links waiting for its name at it (resolveWaiting): they wait again, not point at nothing.
    void forget(String(id))
    changed()
    return true
  })

  // A note a link brought in from a vault, taken back by the notice's Undo: gone again, its links waiting for its name
  // once more. The vault still holds it, so it is not the Bin's to keep.
  // And the folders that bringing it in made, innermost first, each only once it holds nothing.
  ipcMain.handle('haligtree:vault:unbring', (_event, link: string, groups?: unknown) => {
    const { table, id } = partsOf(String(link))
    const db = database()
    if (!db.prepare(`select 1 from ${table} where id = ? and source != ''`).get(id)) return false
    db.prepare(`delete from ${table} where id = ?`).run(id)
    void forget(String(link))
    if (Array.isArray(groups)) dropEmptyGroups(groups.filter((one): one is string => typeof one === 'string').reverse())
    changed()
    return true
  })

  // A note open in an editor holds links waiting for notes that are here (read before the book pointed them, or never
  // pointed): pointed in the book, the one place a waiting link is pointed, each found by its editor as `[label, link]`
  // and checked here. The note is told of it either way, so an editor opened on words older than the book's catches up.
  ipcMain.handle('haligtree:links:point', (_event, note: unknown, found: unknown) => {
    if (typeof note !== 'string' || !note || !Array.isArray(found)) return 0
    const byName = new Map<string, string>()
    for (const pair of found)
      if (Array.isArray(pair) && typeof pair[0] === 'string' && typeof pair[1] === 'string' && namesOf(pair[1]).some((name) => name.toLowerCase() === pair[0].trim().toLowerCase()))
        byName.set(pair[0].trim().toLowerCase(), pair[1])
    const count = byName.size ? pointIn([note], byName) : 0
    const { table, id } = partsOf(note)
    changed({ kind: table === 'captures' ? 'capture' : 'item', id })
    return count
  })

  // Undo: each note put back as it was, unless it has been written since.
  ipcMain.handle('haligtree:links:rename:undo', (_event, token: string) => {
    const done = undos.get(String(token))
    undos.delete(String(token))
    if (!done) return 0
    const db = database()
    let back = 0
    atomically(() => {
      for (const one of done) back += Number(db.prepare(`update ${one.table} set body = ? where id = ? and body = ?`).run(one.before, one.id, one.after).changes)
    })
    if (back) changed()
    return back
  })
}
