import { BrowserWindow, dialog, ipcMain, nativeImage, screen } from 'electron'
import { copyFile, mkdir, readFile, rm, stat, writeFile } from 'fs/promises'
import { existsSync } from 'fs'
import { begin, end } from './jobs'
import { join } from 'path'

import { LABEL, atomically, bookStamp, changed, database } from './captures'
import { ask } from './reader'
import { versionTriggers } from './version-rule'
import { celebrateAfter, watches } from './celebrate'
import { assetsDir, known, smallCopy } from './pictures'
import { gate, markdown, tellGoals } from './haligtree'
import { ADDED_NOTE } from './counts'
import { writeMarkdown } from './backup'
import { syncLineCards } from './line-cards'
import { wroteDay } from './day-sky'
import { centredOn, glide, stillNow } from './glide'

/** How far a note's own window rises into place as it opens. */
const RISE = 14
import { cut } from './clip'
import { termCard } from './kept-things'
import { askIt, unaskIt } from './questions-apart'
import { keepLinkFacts } from './link-facts'
import { NOTE_KEY } from './name'
import { fileLink } from './pdf-highlights'
import { clueCount, linkedAmong, mentionsIn } from './links-in'
import { pageColour, wearsPage } from './page-colour'
import { closeSmall, isSmall, liftSmall, putDownSmall, showSmall } from './small-window'
import { broughtBack } from './start-fresh'
import { foldersBackFor } from './archive'
import { TAGS_KEY, foldTagFields, isTagsName } from './property-tags'
import { keptTagsDo } from './kept-tags-do'
import { KEPT_SQL, foldOwnNames, ownName } from './property-words'
import { PLACES, placeOf, saveWords, stillThere, versionKey } from './saved-words'
import { readKept, type SavedWords } from './kept-words'
import { PICTURE_END } from './media-words'
import { RESTING } from './goal-plan'
import { isKey } from './key-press'

/**
 * What a note carries beyond its words, for captures and gems alike: its
 * picture for the lists, its place in your own order, the fields its kind
 * asks for, whether it is archived, the versions it has been, its links as a
 * small map, its files to take away, and the page each day keeps.
 *
 * Every channel here starts `haligtree:`, so the preload passes it through
 * without a line of its own.
 */

const now = (): string => new Date().toISOString()
const table = (name: unknown): 'captures' | 'nuggets' => (name === 'nuggets' ? 'nuggets' : 'captures')
const parse = (text: string | null | undefined): unknown => {
  try {
    return JSON.parse(text ?? 'null')
  } catch {
    return text
  }
}
/**
 * A stored file's name in the store, from its address, or null: only a bare
 * hash and extension, so an address cannot lead anywhere outside the store.
 */
const stored = (src: unknown): string | null => {
  const name = String(src ?? '').replace(/^haligtree:\/\/assets\//, '')
  return /^[a-f0-9]{64}\.[a-z0-9]+$/.test(name) ? name : null
}

type Doc = { type?: string; text?: string; attrs?: Record<string, unknown>; content?: Doc[] }

/**
 * A file's face from Quick Look, `tall` pixels at most on its longer side, as a data URL; '' when the Mac draws none
 * (it then shows its icon). Made once per file and size and kept in `thumbs` beside the store: the store names files
 * by their bytes, so a kept face never goes stale.
 */
async function quickLook(name: string, tall: number): Promise<string> {
  const folder = join(assetsDir(), '..', 'thumbs')
  const kept = join(folder, `${name.replace(/\.[a-z0-9]+$/, '')}-ql${tall}`)
  const had = await readFile(`${kept}.jpg`).catch(() => null)
  if (had) return `data:image/jpeg;base64,${had.toString('base64')}`
  if (existsSync(`${kept}.none`)) return ''
  const frame = await nativeImage.createThumbnailFromPath(join(assetsDir(), name), { width: tall, height: tall }).catch(() => null)
  await mkdir(folder, { recursive: true })
  if (!frame || frame.isEmpty()) return (await writeFile(`${kept}.none`, ''), '')
  const jpeg = frame.toJPEG(80)
  await writeFile(`${kept}.jpg`, jpeg)
  return `data:image/jpeg;base64,${jpeg.toString('base64')}`
}

/** Window helpers from index.ts, passed in so this file never imports it back. */
type Windows = {
  load: (win: BrowserWindow, query?: string) => void
  guard: (win: BrowserWindow) => void
  /** Open the main window on one note. */
  home: (type: string, id: string) => void
  /** The main window, when it has been made. */
  homeWindow: () => BrowserWindow | null
}
/** A box in a window's page, as the page measured it. */
type Box = { x: number; y: number; width: number; height: number }
/** Where a note was being read and written: the selection, and the place in the words at the top of the view. */
type Carry = { from: number; to: number; top: number | null }

// A note's links are read in links-in.ts (the reading thread reads them too); named here for the files that always found them here.
export { clueCount, linkedAmong, mentionsIn }
// The version triggers, made below each start and again after the one-time move of pages into notes (one-note.ts).
export { versionTriggers }

export function registerNotes({ load, guard, home, homeWindow }: Windows): void {
  const db = database()
  const column = (name: string, definition: string): void => {
    try {
      db.exec(`alter table ${name} add column ${definition}`)
    } catch {
      // Already there.
    }
  }
  // Archiving the last capture can empty the inbox, so a watched write is
  // looked at once it is done, as in haligtree.ts.
  const handle = (channel: string, run: (...args: never[]) => unknown): void =>
    void ipcMain.handle(`haligtree:${channel}`, (event, ...args) => {
      const result = run(...(args as never[]))
      if (watches(channel)) void Promise.resolve(result).then((done) => celebrateAfter(channel, event.sender, args, done), () => undefined)
      return result
    })

  // Archived: out of sight, never gone. Apart from the exits, so a note can be
  // put away whatever became of it, and come back as it was.
  column('captures', 'archived_at text')
  column('nuggets', 'archived_at text')
  // The pin and reminder a note had when it was archived: put away, it is not
  // pinned or due, and coming back it has them again.
  column('captures', 'archived_was text')
  column('nuggets', 'archived_was text')
  // The fields a kind asks for (a word's definition, a book's rating), as one
  // JSON object: which fields exist is the renderer's one table, not a column each.
  column('captures', 'fields text')
  column('nuggets', 'fields text')
  db.exec(`
    create table if not exists note_order (list text not null, id text not null, position real not null, primary key (list, id));
    create table if not exists versions (id integer primary key autoincrement, item_id text not null, body text, saved_at text not null);
    create index if not exists versions_by_item on versions(item_id, saved_at);
    create table if not exists day_pages (day text primary key, body text, reviewed integer not null default 0, updated_at text not null);
  `)
  // A version is the words as they were before a sitting's edits: kept by the
  // database, so every way a body changes is covered, and at most one every
  // ten minutes, so autosave does not keep a copy per keystroke. Fifty a note.
  // Except when a lot goes at once (under 60% of what it was, or a paragraph
  // or more cut, a paste over the lot, say): that is kept whatever the clock
  // says, or the words written since the last version would be gone for good.
  // A day's page keeps them too, as `day:` and its date. The rule itself, and
  // how "a lot" is counted, is version-rule.ts.
  versionTriggers(db)
  // A week's page and a task's description keep the words a save could not write as `period:` and `task:` (saved-words.ts).
  db.exec("delete from versions where item_id not like 'day:%' and item_id not like 'period:%' and item_id not like 'task:%' and item_id not in (select id from captures union all select id from nuggets)")

  // --- pictures in lists
  // The first stored picture in each note: every note that holds a file is read for it, so it is asked of the
  // reading thread (first-pictures.ts), never read here.
  handle('notes:thumbs', () => ask('thumbs', []))
  // The PDF a note's words link into (its book's map lights the note): asked for by itself, of the reading thread,
  // where the whole note was read back to its window after every save for it (pdf-in.ts).
  handle('notes:pdf', (id: string) => ask('note:pdf', [String(id)]))
  // "Are these still its words?", asked of the book where they lie (kept-words.ts): an editor that hears of a
  // change asks this first, and reads the words back only when they are no longer the ones it holds.
  // Any kind of writing an editor saves (saved-words.ts PLACES): a note, a day's page, a week's, a task's description.
  handle('notes:still', (name: string, id: string, kept: Uint8Array) => stillThere(db, placeOf(name), String(id), kept))
  // Small and kept: a list shows dozens at once, and the full picture is
  // often megabytes. Made once per picture per run.
  const small = new Map<string, string>()
  handle('notes:thumb', async (src: string, height = 96) => {
    // Three sizes: a row's, a grid tile's, which is drawn larger, and a file's preview (file-look.tsx), the window's.
    // Twice the size drawn, for Retina screens: a row's picture is about 48px, a tile's up to about 260px.
    const tall = height > 600 ? 1600 : height > 96 ? 560 : 112
    const key = `${tall}:${src}`
    const cached = small.get(key)
    if (cached !== undefined) return cached
    const name = stored(src)
    if (!name) return ''
    // A video's frame, a document's first page, as Finder's Quick Look draws it, made by the Mac outside the app and
    // kept on disk beside the store, so each file's is made once, ever. A file Quick Look draws nothing for is said
    // once too (an empty ".none"), and its card shows the Mac's icon for its kind (media.ts, media:icon).
    if (!PICTURE_END.test(name) && !name.endsWith('.pdf')) {
      const made = await quickLook(name, tall)
      small.set(key, made)
      return made
    }
    // A PDF's first page, as Quick Look draws it: no reader needed.
    if (/\.pdf$/.test(name)) {
      const frame = await nativeImage.createThumbnailFromPath(join(assetsDir(), name), { width: tall * 2, height: tall * 2 }).catch(() => null)
      const made = frame && !frame.isEmpty() ? `data:image/jpeg;base64,${frame.toJPEG(72).toString('base64')}` : ''
      small.set(key, made)
      return made
    }
    if (!PICTURE_END.test(name)) return ''
    // Its small copy, made once, ever, by the Mac (pictures.ts smallCopy): the original is never opened on this thread.
    const copy = await smallCopy(name, tall, true)
    const image = copy ? nativeImage.createFromPath(copy) : nativeImage.createEmpty()
    // A picture the system cannot shrink (an SVG, often a WebP) is shown as it
    // is; a small one as a data URL, so a canvas may still read its colour.
    const kind = name.match(/\.(\w+)$/)?.[1]
    const whole = image.isEmpty() && kind && kind !== 'svg' && ((await stat(join(assetsDir(), name)).catch(() => null))?.size ?? Infinity) < 2 * 1024 * 1024
      ? `data:image/${kind === 'jpg' ? 'jpeg' : kind};base64,${(await readFile(join(assetsDir(), name))).toString('base64')}`
      : src
    // Black bands baked into it (a YouTube thumbnail's) are cut away, so the row shows the picture.
    // Only when already known: a list never waits for pictures still being looked at.
    const look = image.isEmpty() ? null : known(name)
    const full = image.getSize()
    const cut = look && (look[3] || look[4]) ? image.crop({ x: 0, y: Math.round(look[3] * full.height), width: full.width, height: Math.round(full.height * (1 - look[3] - look[4])) }) : image
    const made = image.isEmpty() ? whole : `data:image/jpeg;base64,${cut.resize({ height: Math.min(tall, cut.getSize().height), quality: 'best' }).toJPEG(82).toString('base64')}`
    small.set(key, made)
    return made
  })
  // A card's first lines: only asked for while cards are shown. Every note's words are read for them, so on the
  // reading thread (reader-jobs.ts `glance`): on main, 20,000 notes held every window 650 to 750 ms at each ask.
  handle('notes:glance', (name: string) => ask('glance', [bookStamp(), table(name)]))

  // --- your own order, one per list
  handle('notes:order', (list: string) =>
    (db.prepare('select id from note_order where list = ? order by position').all(list) as { id: string }[]).map((row) => row.id))
  handle('notes:order:set', (list: string, ids: string[]) => {
    atomically(() => {
      db.prepare('delete from note_order where list = ?').run(list)
      // A row twice keeps its first place.
      const add = db.prepare('insert or ignore into note_order (list, id, position) values (?, ?, ?)')
      ids.forEach((id, at) => add.run(list, id, at))
    })
    changed()
    return true
  })

  // --- kind and the fields it asks for
  // Every property name in use, read across every note: kept until a property changes (or a minute, for imports and the like).
  let names: { at: number; list: unknown[] } | null = null
  const forgetNames = (): void => void (names = null)
  // `keep`: an empty value stays, as a property added with nothing in it yet.
  handle('notes:fields:set', (name: string, id: string, key: string, value: unknown, keep?: boolean) => {
    forgetNames()
    const row = db.prepare(`select fields from ${table(name)} where id = ?`).get(id) as { fields: string | null } | undefined
    if (!row) return false
    const had = { ...(parse(row.fields) as Record<string, unknown> | null) }
    // The tags set whole (the strip's "+" and ×): they already count any "tags" property's words, so that one goes.
    const fields = key === TAGS_KEY ? Object.fromEntries(Object.entries(had).filter(([one]) => !isTagsName(one))) : had
    if (keep && value === '') fields[key] = ''
    else if (value === null || value === '' || value === undefined || (Array.isArray(value) && !value.length)) delete fields[key]
    else fields[key] = value
    // A link's address changed: its card is the old page's, asked again (link-card.ts).
    if (key === 'url' && had.url !== fields.url) delete fields._card
    // A value given to "tags" or "tag", from any way in, is the note's tags (property-tags.ts), never a field of words.
    const kept = foldTagFields(fields) ?? fields
    db.prepare(`update ${table(name)} set fields = ? where id = ?`).run(Object.keys(kept).length ? JSON.stringify(kept) : null, id)
    // A tag put on in Properties does what it does typed: #bit makes it private, any sorts an imported note.
    keptTagsDo(db, table(name), id, had, kept)
    // Its Markdown copy says its properties at its top (backup.ts): written again with them.
    const copy = table(name) === 'captures' ? db.prepare('select number, body from captures where id = ?').get(id) as { number: number; body: string | null } | undefined : undefined
    if (copy) void writeMarkdown(copy.number, markdown(readKept(copy.body)))
    // A remembered term's card answers with its "Meaning or answer": in step with it as it is written (kept-things.ts).
    if (key === 'definition' && table(name) === 'captures' && db.prepare("select 1 from captures where id = ? and kind = 'word' and remembered_at is not null").get(id)) termCard(db, id)
    changed()
    return true
  })
  // Every note and page shown as a board (`kanban-plugin: board`, the field board-view.tsx reads): each row that draws
  // one wears the board sign (lib/boards.ts). Only fields that name it are parsed.
  handle('notes:boards', () => (db.prepare(`
    select id from captures where fields like '%kanban-plugin%' and case when json_valid(fields) then json_extract(fields, '$."kanban-plugin"') end = 'board'
    union all
    select id from nuggets where fields like '%kanban-plugin%' and case when json_valid(fields) then json_extract(fields, '$."kanban-plugin"') end = 'board'
  `).all() as { id: string }[]).map((one) => one.id))
  // Its #tags: #book brings a book's fields, whatever its kind.
  // A tag kept as plain text when it was sent does nothing: not counted here.
  // Read on the reading thread (book-tags.ts): a long note's every word is read for them, at each open and each save.
  handle('notes:tags', (name: string, id: string) => ask('note:tags', [table(name), id]))
  handle('notes:fields', (name: string, id: string) => {
    // Its words are not read with its fields: asked after every save of an open note, that would read a long note whole.
    const row = db.prepare(`select fields from ${table(name)} where id = ?`).get(id) as { fields: string | null } | undefined
    const fields = (parse(row?.fields ?? null) as Record<string, unknown> | null) ?? {}
    // A "tags" property made before it was read as tags: its words become the note's tags, once, as it is opened. One of
    // the app's own names kept in another spelling ("Author" beside a #book's empty author) is put right with it.
    const named = row ? foldOwnNames(fields) : null
    const folded = row ? foldTagFields(named ?? fields) ?? named : null
    if (folded) {
      db.prepare(`update ${table(name)} set fields = ? where id = ?`).run(Object.keys(folded).length ? JSON.stringify(folded) : null, id)
      changed()
      return folded
    }
    return fields
  })
  // A note made a question goes to Questions, and a question made another kind comes back where it stood
  // (questions-apart.ts): a question is held in its own section, as a task is, never in the Inbox or Writing's tree.
  const setKind = (name: string, id: string, from: string, kind: string): void => {
    const notes = table(name) === 'captures'
    if (notes && kind === 'question' && from !== 'question' && askIt(db, id, new Date().toISOString())) return
    if (notes && from === 'question' && kind !== 'question' && unaskIt(db, id, { kind })) return
    db.prepare(`update ${table(name)} set kind = ? where id = ?`).run(kind, id)
  }
  // A new kind loses nothing: every property stays the note's own and shows
  // (a field of the old kind is a plain property now). What was there is handed back whole for the undo.
  handle('notes:kind', (name: string, id: string, kind: string) => {
    const row = db.prepare(`select kind, fields, body from ${table(name)} where id = ?`).get(id) as { kind: string; fields: string | null; body: string | null } | undefined
    if (!row) return null
    setKind(name, id, row.kind, kind)
    // Made a link: its address goes out of its words into its properties (link-facts.ts); Undo puts its words back too.
    const moved = kind === 'link' && table(name) === 'captures' ? keepLinkFacts(db, id) : undefined
    changed()
    return { kind: row.kind, fields: row.fields, ...(moved ? { body: row.body } : {}) }
  })
  // --- properties: their types, and the tags that bring them (super tags)
  db.exec('create table if not exists properties (name text primary key, type text not null, options text)')
  column('tag_meta', 'fields text')
  // Every property name in use, with its type when one was given: what `name:value` filters on and the strip offers.
  // Read across every note, so kept until a property changes (or for a minute, for imports and the like).
  handle('props:names', () => {
    if (names && Date.now() - names.at < 60_000) return names.list
    const typed = new Map((db.prepare('select name, type, options from properties').all() as { name: string; type: string; options: string | null }[]).map((row) => [row.name.toLowerCase(), row]))
    const used = db.prepare(`select distinct key from (select j.key from captures, json_each(captures.fields) j where json_valid(captures.fields)
      union select j.key from nuggets, json_each(nuggets.fields) j where json_valid(nuggets.fields)) where key not in (${KEPT_SQL})`).all() as { key: string }[]
    const found = new Map<string, { name: string; type: string | null; options: string[] }>()
    for (const { key } of used) found.set(key.toLowerCase(), { name: ownName(key), type: typed.get(key.toLowerCase())?.type ?? null, options: [] })
    for (const row of typed.values()) found.set(row.name.toLowerCase(), { name: ownName(row.name), type: row.type, options: (parse(row.options) as string[] | null) ?? [] })
    names = { at: Date.now(), list: [...found.values()] }
    return names.list
  })
  handle('props:type', (prop: string, type: string | null, options?: string[]) => {
    names = null
    const clean = String(prop ?? '').trim()
    if (!clean) return false
    if (!type) db.prepare('delete from properties where lower(name) = lower(?)').run(clean)
    else db.prepare('insert into properties (name, type, options) values (?, ?, ?) on conflict(name) do update set type = excluded.type, options = excluded.options').run(clean, type, options?.length ? JSON.stringify(options) : null)
    changed()
    return true
  })
  // A property renamed on one note: its value moves to the new name, in place.
  handle('notes:fields:rename', (name: string, id: string, from: string, to: string) => {
    names = null
    const row = db.prepare(`select fields from ${table(name)} where id = ?`).get(id) as { fields: string | null } | undefined
    const next = String(to ?? '').trim()
    if (!row || !next || from === next) return false
    const fields = (parse(row.fields) as Record<string, unknown> | null) ?? {}
    const renamed = Object.fromEntries(Object.entries(fields).map(([key, value]) => [key === from ? next : key, value]))
    // Renamed to "tags": its words are the note's tags from now on.
    const kept = foldTagFields(renamed) ?? renamed
    db.prepare(`update ${table(name)} set fields = ? where id = ?`).run(Object.keys(kept).length ? JSON.stringify(kept) : null, id)
    keptTagsDo(db, table(name), id, fields, kept)
    changed()
    return true
  })
  // The tags you gave properties to: each tag's list of fields, as kind-fields.ts writes them.
  handle('tags:fields', () => Object.fromEntries((db.prepare('select tag, fields from tag_meta where fields is not null').all() as { tag: string; fields: string }[]).map((row) => [row.tag, parse(row.fields) ?? []])))
  handle('tags:fields:set', (tag: string, fields: unknown[]) => {
    const clean = String(tag ?? '').replace(/^#/, '').toLowerCase()
    if (!clean) return false
    db.prepare('insert or ignore into tag_meta (tag) values (?)').run(clean)
    db.prepare('update tag_meta set fields = ? where tag = ?').run(Array.isArray(fields) && fields.length ? JSON.stringify(fields) : null, clean)
    changed()
    return true
  })
  handle('notes:kind:undo', (name: string, id: string, was: { kind: string; fields: string | null; body?: string | null }) => {
    const now = db.prepare(`select kind from ${table(name)} where id = ?`).get(id) as { kind: string } | undefined
    if (now) setKind(name, id, now.kind, was.kind)
    db.prepare(`update ${table(name)} set fields = ? where id = ?`).run(was.fields, id)
    if (was.body !== undefined) db.prepare(`update ${table(name)} set body = ? where id = ?`).run(was.body, id)
    changed()
    return true
  })

  // --- archive
  handle('notes:archive', (name: string, ids: string[], on: boolean) => {
    const at = table(name)
    const away = db.prepare(`update ${at} set archived_at = ?, archived_was = json_object('pinned_at', pinned_at, 'remind_at', remind_at), pinned_at = null, remind_at = null where id = ? and archived_at is null`)
    const back = db.prepare(`update ${at} set archived_at = null, pinned_at = coalesce(pinned_at, ?), remind_at = coalesce(remind_at, ?), archived_was = null where id = ?`)
    for (const id of ids) {
      if (on) {
        // Archived by hand: outside any folder a run put it in before (Older captures holds only what went on its own).
        if (away.run(now(), id).changes && at === 'captures') db.prepare('delete from put_away where id = ?').run(id)
        continue
      }
      const was = parse((db.prepare(`select archived_was from ${at} where id = ?`).get(id) as { archived_was: string | null } | undefined)?.archived_was) as { pinned_at?: string | null; remind_at?: string | null } | null
      back.run(was?.pinned_at ?? null, was?.remind_at ?? null, id)
      // Archived by Start fresh: its record says it came back. Inside an archived folder: that folder back in sight too.
      broughtBack(at, id)
      if (at === 'nuggets' || at === 'captures') foldersBackFor(at, id)
    }
    changed()
    // A goal archived (or back) takes its desktop card with it at once, not on the next half-minute round.
    if (at === 'nuggets') tellGoals()
    return ids.length
  })

  // --- versions
  handle('notes:versions', (id: string) =>
    db.prepare('select id, saved_at as savedAt, length(body) as size from versions where item_id = ? order by id desc').all(id))
  handle('notes:version', (version: number) =>
    parse((db.prepare('select body from versions where id = ?').get(version) as { body: string } | undefined)?.body))
  // Back to an older version. What it says now is kept as a version first,
  // whatever the ten minutes say, so a restore never loses a word; its id is
  // the undo.
  handle('notes:version:restore', (name: string, id: string, version: number) => {
    // Kept as `versionKey` says (saved-words.ts): a day's page `day:` and its date, a week's `period:` and its name.
    const item = versionKey(name, String(id))
    const old = db.prepare('select body from versions where id = ? and item_id = ?').get(version, item) as { body: string } | undefined
    // A day's page or a week's, emptied, has no row; a restore makes it again.
    const page = name === 'day' || name === 'period' ? item.slice(item.indexOf(':') + 1) : null
    const place = placeOf(name)
    const current = (db.prepare(`select ${place.column} as body from ${place.table} where ${place.key} = ?`).get(page ?? id) ?? (page ? { body: 'null' } : undefined)) as { body: string } | undefined
    if (!old || !current) return null
    const { lastInsertRowid } = db.prepare('insert into versions (item_id, body, saved_at) values (?, ?, ?)').run(item, current.body, now())
    if (name === 'day') db.prepare('insert into day_pages (day, body, updated_at) values (?, ?, ?) on conflict (day) do update set body = excluded.body, updated_at = excluded.updated_at').run(page, old.body, now())
    else if (name === 'period') db.prepare("insert into period_pages (period, fields, body, updated_at) values (?, '{}', ?, ?) on conflict (period) do update set body = excluded.body, updated_at = excluded.updated_at").run(page, old.body, now())
    else db.prepare(`update ${place.table} set ${place.column} = ? where ${place.key} = ?`).run(old.body, id)
    changed()
    return Number(lastInsertRowid)
  })
  // Words that could not land because the note changed elsewhere first: kept
  // as a version, so the editor can show what is there now and lose nothing.
  handle('notes:version:keep', (name: string, id: string, body: unknown) => {
    const { lastInsertRowid } = db.prepare('insert into versions (item_id, body, saved_at) values (?, ?, ?)').run(versionKey(name, String(id)), JSON.stringify(body ?? null), now())
    return Number(lastInsertRowid)
  })
  // A note's words as stored, read without counting as an open: what an
  // editor checks when something else may have written them.
  handle('notes:body', (name: string, id: string) => {
    const place = placeOf(name)
    return parse((db.prepare(`select ${place.column} as body from ${place.table} where ${place.key} = ?`).get(String(id)) as { body: string } | undefined)?.body)
  })

  // The kinds of the notes a note links to, for links made before they kept
  // theirs: one question for all of a note's links, however many. A bare id is
  // a capture's, or a gem's or a page's own written with no kind in front: those
  // answer as a `nugget:` or `article:` link would (an idea, an article), never
  // as nothing, which drew them grey as links to no note.
  handle('notes:kinds', (ids: string[]) => {
    const asked = JSON.stringify(Array.isArray(ids) ? ids.map(String) : [])
    const rows = db.prepare(`select id, kind from captures where id in (select value from json_each(?))
      union all select id, case tier when 'nugget' then 'idea' else tier end from nuggets where id in (select value from json_each(?)) and binned_at is null`).all(asked, asked) as { id: string; kind: string }[]
    return Object.fromEntries(rows.map((row) => [row.id, row.kind]))
  })

  // --- the map of a note's links, one step each way
  type Node = { type: string; id: string; title: string; private: number }
  const nodeOf = (link: string): Node | undefined => {
    const [kind, id] = link.includes(':') ? link.split(':') : ['capture', link]
    // A PDF or a kept article: its own dot, opened in the reader.
    const file = kind === 'pdf' || kind === 'web' ? fileLink(db, link) : undefined
    if (file) return { ...file, private: 0 }
    return (kind === 'capture'
      ? db.prepare(`select 'capture' as type, id, ${LABEL} as title, private from captures where id = ?`).get(id)
      : db.prepare("select tier as type, id, gem_name(title, body) as title, private from nuggets where id = ?").get(id)) as Node | undefined
  }
  const linksIn = (body: string | null | undefined): Set<string> => new Set(mentionsIn(body).keys())
  handle('notes:graph', (id: string) => {
    const row = (db.prepare('select body from captures where id = ?').get(id) ?? db.prepare('select body from nuggets where id = ?').get(id)) as { body: string } | undefined
    // Out: the links written in it.
    const out = linksIn(row?.body)
    // In: every note whose words hold a link to this one.
    const into = db.prepare(`select 'capture' as type, id, ${LABEL} as title, private from captures where status != 'discarded' and (body like ? or body like ? or body like ? or body like ?)
      union all select tier, id, gem_name(title, body), private from nuggets where tier not in ('card', 'deck') and (body like ? or body like ? or body like ? or body like ?)`)
      .all(...[0, 1].flatMap(() => [`%"id":"${id}"%`, `%"id":"%:${id}"%`, `%[[@%${id}|%`, `%[[@%${id}#%`])) as Node[]
    return {
      out: [...out].map(nodeOf).filter((node): node is Node => !!node && node.id !== id),
      in: into.filter((node) => node.id !== id)
    }
  })

  // --- every note's links at once, for the map: each note with a link to or
  // from another, and each pair once. Private and discarded notes stay off it.
  // Each note's tags, worked out once per wording.
  // The Map is read on the reading thread (book-map.ts): it reads every note. The book's stamp goes with the ask.
  handle('notes:graph:all', () => ask('map', [bookStamp()]))
  // --- every picture and file, under the names they came with
  handle('notes:attachments', async (notes?: { table: string; id: string }[]) => {
    const rows = (notes?.length
      ? notes.map(({ table: name, id }) => db.prepare(`select id, ${table(name) === 'captures' ? `'${NOTE_KEY}-' || number || ' ' || ${LABEL}` : "gem_name(title, body)"} as name, body from ${table(name)} where id = ?`).get(id))
      : [...db.prepare(`select id, '${NOTE_KEY}-' || number || ' ' || ${LABEL} as name, body from captures where body like '%haligtree://assets/%'`).all(),
         ...db.prepare("select id, gem_name(title, body) as name, body from nuggets where body like '%haligtree://assets/%'").all()]
    ).filter(Boolean) as { id: string; name: string; body: string }[]
    // The store names each file by its hash; the note is what remembers what
    // it was called: an attachment's name, a picture's description.
    const files = rows.map((row) => {
      const found: { src: string; name: string }[] = []
      const walk = (node: Doc | string | null): void => {
        if (!node) return
        if (typeof node === 'string')
          return void [...node.matchAll(/!\[([^\]]*)\]\((haligtree:\/\/assets\/[^)\s]+)\)/g)].forEach(([, alt, src]) => found.push({ src, name: alt }))
        const src = String(node.attrs?.src ?? '')
        if (src.startsWith('haligtree://assets/') && (node.type === 'attachment' || node.type === 'image'))
          found.push({ src, name: String(node.attrs?.name || node.attrs?.alt || node.attrs?.title || '') })
        node.content?.forEach(walk)
      }
      walk(parse(row.body) as Doc | string | null)
      return { note: row.name, found }
    }).filter((one) => one.found.length)
    const total = files.reduce((n, one) => n + one.found.length, 0)
    if (!total) return 0
    const { filePaths } = await dialog.showOpenDialog({ title: 'Save the files to…', buttonLabel: 'Save here', properties: ['openDirectory', 'createDirectory'] })
    if (!filePaths[0]) return null
    const safe = (text: string): string => cut(text.replace(/[/\\:*?"<>|\n]+/g, ' ').trim(), 80)
    let saved = 0
    // Two notes with one name each get their own folder: "Untitled 2".
    const folders = new Set<string>()
    // “Stop” (main/jobs.ts): what this save made, files and folders, is taken away again.
    const signal = begin('attachments')
    const made: string[] = []
    const putBack = async (): Promise<{ stopped: true }> => {
      for (const path of made.reverse()) await rm(path, { recursive: true, force: true }).catch(() => undefined)
      return { stopped: true }
    }
    try {
    for (const { note, found } of files) {
      if (signal.aborted) return await putBack()
      // One note's files go straight in; every note's go in a folder each.
      let folder = filePaths[0]
      if (files.length > 1 || !notes?.length) {
        const base = safe(note) || 'Untitled'
        let one = base
        for (let k = 2; folders.has(one.toLowerCase()); k++) one = `${base} ${k}`
        folders.add(one.toLowerCase())
        folder = join(filePaths[0], one)
      }
      const first = await mkdir(folder, { recursive: true })
      if (first) made.push(first)
      const taken = new Set<string>()
      for (const [n, { src, name }] of found.entries()) {
        if (signal.aborted) return await putBack()
        // An address that does not name a file in the store is not followed.
        const file = stored(src)
        if (!file) continue
        const extension = file.split('.').pop()!
        const given = safe(name)
        const base = given ? (given.includes('.') ? given : `${given}.${extension}`) : `${n + 1}.${extension}`
        // Two files with one name each keep their own: "photo 2.jpg".
        let one = base
        for (let k = 2; taken.has(one.toLowerCase()); k++) one = base.replace(/(\.[^.]+)?$/, ` ${k}$1`)
        taken.add(one.toLowerCase())
        // A file of that name already there is written over, as before, and not taken away on “Stop”.
        const to = join(folder, one)
        const there = await stat(to).then(() => true, () => false)
        await copyFile(join(assetsDir(), file), to).then(() => (saved++, there || made.push(to)), () => undefined)
      }
    }
    if (signal.aborted) return await putBack()
    } finally {
      end('attachments', signal)
    }
    // What was written, out of how many: a file missing from the store is told, not counted.
    return { saved, total }
  })

  // --- a page a day
  // A day's page, and what the day held: captured, dealt with, reviewed, done.
  // Days are the local calendar's, as you lived them.
  handle('notes:day', (day: string) => {
    const page = db.prepare('select body, reviewed from day_pages where day = ?').get(day) as { body: string | null; reviewed: number } | undefined
    const on = (column: string): string => `date(${column}, 'localtime') = ?`
    return {
      day,
      exists: !!page,
      body: parse(page?.body),
      reviewed: !!page?.reviewed,
      // Everything caught that day stays listed, let go or not: the page shows it struck through. `added`: one of the
      // notes you added, as every count of them has it (counts.ts).
      captured: db.prepare(`select 'capture' as type, id, ${LABEL} as title, kind, status, private, captured_at as at, ${ADDED_NOTE} as added from captures where archived_at is null and ${on('captured_at')} order by captured_at`).all(day),
      resolved: db.prepare(`select 'capture' as type, id, ${LABEL} as title, kind, status, private, exited_at as at from captures where status != 'open' and archived_at is null and ${on('exited_at')} order by exited_at`).all(day),
      studied: db.prepare(`select n.tier as type, n.id, gem_name(n.title, n.body) as title, n.kind, n.private, min(r.reviewed_at) as at from review_log r join nuggets n on n.id = r.item_id where n.archived_at is null and n.tier not in ('card', 'deck') and ${on('r.reviewed_at')} group by n.id order by at`).all(day),
      done: db.prepare(`select 'task' as type, t.id, t.title, t.private, max(d.done_at) as at from task_done d join tasks t on t.id = d.task_id where ${on('d.done_at')} and t.status != 'dropped' group by t.id order by at`).all(day),
      // Tasks dated for the day, by when they were meant for or due by: the day's time log puts them at that hour. Never
      // one in Maybe (held, as Start fresh holds the old book's): it has no day until brought back, as on the Calendar.
      dated: db.prepare(`select 'task' as type, id, title, status, private, coalesce(case when ${on('due_at')} then due_at end, deadline_at) as at, all_day as allDay from tasks
        where status != 'dropped' and held_at is null and not ${RESTING} and (${on('due_at')} or ${on('deadline_at')}) order by at`).all(day, day, day)
    }
  })
  // The page exists once something is written in it (or it is ticked), and
  // goes again if it is emptied and unticked.
  handle('notes:day:save', (day: string, patch: SavedWords & { reviewed?: boolean }) => {
    const was = db.prepare('select body, reviewed from day_pages where day = ?').get(day) as { body: string | null; reviewed: number } | undefined
    const reviewed = patch.reviewed !== undefined ? (patch.reviewed ? 1 : 0) : was?.reviewed ?? 0
    // Empty is nothing but blank paragraphs: a page holding only a picture,
    // a drawing or a file has no words, and is still kept.
    const put = (body: string | null): boolean => {
      const doc = parse(body) as Doc | string | null
      const empty = !doc || (typeof doc === 'string' ? !doc.trim() : (doc.content ?? []).every((node) =>
        node.type === 'paragraph' && (node.content ?? []).every((part) => part.type === 'text' && !part.text?.trim())))
      if (empty && !reviewed) db.prepare('delete from day_pages where day = ?').run(day)
      // An update, not a replace, so the page's version trigger sees it.
      else db.prepare(`insert into day_pages (day, body, reviewed, updated_at) values (?, ?, ?, ?)
        on conflict (day) do update set body = excluded.body, reviewed = excluded.reviewed, updated_at = excluded.updated_at`).run(day, body, reviewed, now())
      if (!empty) wroteDay(day)
      return empty
    }
    // Its words only over the words it was made from (saved-words.ts): the same day open in the other window or
    // pane is never written over; that editor is told what is there now.
    const wrote: { text?: string; empty?: boolean } = {}
    const answer = saveWords(db, PLACES.day, day, patch, (text) => Object.assign(wrote, { text, empty: put(text) }))
    if ('conflict' in answer) return answer
    if (wrote.text === undefined) put(was?.body ?? null)
    // Its "question :: answer" lines kept as review cards.
    else syncLineCards(`day:${day}`, wrote.empty ? '' : JSON.parse(wrote.text))
    changed()
    // A page with no words is not kept: the editor is told so, and saves from there (lib/same-words.ts).
    return wrote.empty && !reviewed ? { saved: true, stored: null } : true
  })

  // --- a note in a window of its own: ⌘-click in any list, ⌘O on an open note
  //
  // The note moves between the main window and a small window of its own as
  // one page: going out, the small window grows from where the note (or its
  // row) was and glides to its size; coming back, it glides to where the note
  // will sit in the main window and fades into it there. Either way the caret
  // and the place in the words go along (`carried`).
  const open = new Map<string, BrowserWindow>()
  const carried = new Map<string, Carry>()
  /** Every window but `but` is told something about a note that moved. */
  const tell = (but: Electron.WebContents | null, what: 'closed' | 'carry' | 'promote', link: string): void => {
    for (const other of BrowserWindow.getAllWindows()) if (other.webContents !== but && !other.isDestroyed()) other.webContents.send('notes:apart', what, link)
  }
  /** A box in a window's page, on the screen. */
  const onScreenOf = (win: BrowserWindow | null, box: Box | null | undefined): Electron.Rectangle | null => {
    if (!win || win.isDestroyed() || !box || !(box.width > 0) || !(box.height > 0)) return null
    const page = win.getContentBounds()
    return { x: Math.round(page.x + box.x), y: Math.round(page.y + box.y), width: Math.round(box.width), height: Math.round(box.height) }
  }
  ipcMain.handle('haligtree:notes:window', (event, type: string, id: string, from?: Box | null, carry?: Carry | null) => {
    const link = `${type}:${id}`
    // Held by a small window (small-window.ts): this window takes it, and the small one puts it down, showing its
    // stand-in, as the main window does (it hears the notes:opened-apart sent below). One note, one window.
    const was = open.get(link)
    // Its own window open already, the note perhaps out in a small one since: back to that window, the small one closing.
    if (was && !was.isDestroyed()) return void (closeSmall(link), gate().blackout || was.focus())
    putDownSmall(link)
    if (carry) carried.set(link, carry)
    // Where it grows from: the note or its row in the window it left, else
    // a small square under the pointer.
    const sender = BrowserWindow.fromWebContents(event.sender)
    const point = screen.getCursorScreenPoint()
    const seed = onScreenOf(sender, from) ?? { x: point.x - 60, y: point.y - 40, width: 120, height: 80 }
    const size = centredOn(seed, 720, 640)
    const still = stillNow()
    // Made at its own size and never resized on the way: a window changing size lays its page out
    // again every frame, which is what made the move judder. It rises a little into place as it
    // fades in, position and opacity only, on the one display clock (glide.ts).
    const win = new BrowserWindow({
      ...size,
      show: false,
      title: 'Note',
      backgroundColor: pageColour(),
      autoHideMenuBar: true,
      titleBarStyle: 'hiddenInset',
      trafficLightPosition: { x: 16, y: 16 },
      webPreferences: { preload: join(__dirname, '../preload/index.js'), sandbox: false }
    })
    open.set(link, win)
    wearsPage(win)
    // Closed wherever else it is open: the box, the main window, the other.
    // The window that sent it closes it there itself, once it has lifted away.
    for (const other of BrowserWindow.getAllWindows()) if (other !== win && other.webContents !== event.sender) other.webContents.send('notes:opened-apart', id)
    win.on('closed', () => {
      if (open.get(link) === win) open.delete(link)
      // A small window that had put it down has it again (it hears 'closed' below and reads it afresh).
      liftSmall(link)
      // Back in its place wherever it had left.
      tell(null, 'closed', link)
    })
    // Made in safe mode, it waits hidden until safe mode ends. Otherwise it
    // shows where it grew from, and glides to its size.
    win.once('ready-to-show', () => {
      if (gate().blackout) return
      if (still) return win.show()
      win.setOpacity(0)
      win.setBounds({ ...size, y: size.y + RISE }, false)
      win.show()
      void glide(win, { x: size.x, y: size.y }, { ms: 240, opacity: 1 })
    })
    // ⌘W closes it: an accessory app has no menu to bind it.
    win.webContents.on('before-input-event', (event, input) => {
      if (input.type === 'keyDown' && isKey(input, '⌘W')) {
        event.preventDefault()
        win.close()
      }
    })
    guard(win)
    load(win, `?note=${encodeURIComponent(link)}`)
  })
  /** Where the caret and the words were, for the window the note has just reached; asked once. */
  handle('notes:carried', (link: string) => {
    const carry = carried.get(link) ?? null
    carried.delete(link)
    return carry
  })
  // ⌘O in a note's own window, "Open in Haligtree": the note goes back into the
  // main window as the same page. The small window stays on top while the
  // main window opens the note under it, glides to exactly where the note now
  // sits, and fades into it.
  let landing: { link: string; done: (box: Box | null) => void } | null = null
  ipcMain.handle('haligtree:notes:promote', async (event, carry?: Carry | null) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    const link = [...open].find(([, one]) => one === win)?.[0]
    if (!win || !link) return false
    const [type, id] = [link.slice(0, link.indexOf(':')), link.slice(link.indexOf(':') + 1)]
    open.delete(link)
    if (carry) carried.set(link, carry)
    win.setAlwaysOnTop(true, 'floating')
    // The main window lets go of the trace it kept, opens the note, and says where it landed.
    tell(event.sender, 'closed', link)
    const landed = new Promise<Box | null>((done) => {
      landing?.done(null)
      landing = { link, done }
      setTimeout(() => landing?.link === link && (landing.done(null), (landing = null)), 900)
    })
    tell(event.sender, 'carry', link)
    home(type, id)
    const box = onScreenOf(homeWindow(), await landed) ?? homeWindow()?.getContentBounds() ?? null
    // One move: toward where the note now sits, fading into it, its size kept (no page laid out again on the way).
    if (!win.isDestroyed()) {
      const now = win.getBounds()
      const over = box ? centredOn(box, now.width, now.height) : now
      await glide(win, { x: Math.round(now.x + (over.x - now.x) * 0.5), y: Math.round(now.y + (over.y - now.y) * 0.5) }, { ms: 240, opacity: 0 })
    }
    if (!win.isDestroyed()) win.destroy()
    return true
  })
  /** The main window, once the note it was sent is drawn: where it sits in the page. */
  handle('notes:landed', (link: string, box: Box | null) => {
    if (landing?.link !== link) return
    landing.done(box)
    landing = null
  })
  /**
   * "Bring it back", from the place a note left: its window carries it home, caret and all. A small window holding it
   * closes, its last words saved as it goes. Asked from a small window whose note this kind of window took, this one
   * closes, and the note is the small window's again.
   */
  ipcMain.handle('haligtree:notes:bring-back', (event, link: string) => {
    const asker = BrowserWindow.fromWebContents(event.sender)
    if (closeSmall(link, asker)) return true
    const win = open.get(link)
    if (!win || win.isDestroyed()) return false
    if (isSmall(asker)) return (win.close(), true)
    win.webContents.send('notes:apart', 'promote', link)
    return true
  })
  /** "Show its window", on a note's stand-in: whichever window has the note now, never the one asking. */
  ipcMain.handle('haligtree:notes:show', (event, link: string) => {
    const asker = BrowserWindow.fromWebContents(event.sender)
    if (showSmall(link, asker)) return true
    const win = open.get(link)
    if (!win || win.isDestroyed() || win === asker) return false
    if (!gate().blackout) win.focus()
    return true
  })
}
