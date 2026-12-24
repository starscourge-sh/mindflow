import { app, BrowserWindow, dialog, ipcMain, shell, systemPreferences } from 'electron'
import { named as timed } from './stalls'
import { LABEL, changed, database, whenAnyChanged } from './captures'
import { dayName } from './dates'
import { copyFile, mkdir, open, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { constants, createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { createHash, randomUUID } from 'node:crypto'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { basename, extname, join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import { assetsDir, lookAhead } from './pictures'
import { wordsOfPicture } from './picture-words'
import { IN_PICTURE } from './picture-lines'
import { BOOK_END, MEDIA_ADDED as ADDED, PDF_TITLES, addedRows, bookTitle, kindByEnd } from './find-files'
import { wordsOf } from './blocks'
import { turnsInto } from './mac-convert'
import { unnamedSound, wordless } from './sound-words'
import { AUDIO_END, VIDEO_END, sniff, type AddResult, type MediaKind, type Taken } from './media-words'

/**
 * Media: every picture, GIF, PDF, recording, video and document kept in the book's notes, found
 * where the notes hold them (a capture, a gem, a page, a Journal day), with
 * the note each lives in and the words around it, so a search can find it.
 * Only files in the book's own store count: a picture linked from the web is
 * not kept here, and could not be copied.
 *
 * A file can also be added here with no note at all: it goes in the same store
 * as any note's, named by its bytes, and `media_added` remembers that it was
 * added, under what name and when. A note that later holds it is a use of the
 * one file; nothing is copied. Each file is one tile, however many notes hold it.
 */

export type { MediaKind } from './media-words'
/** A note that holds a file. */
export type MediaUse = { type: string; id: string; title: string; private: boolean }
export type Media = {
  /** The stored file, as the note points at it. */
  src: string
  kind: MediaKind
  /** The name a file came in under; a picture has none of its own. */
  name: string
  /** A file's size in bytes, as its card says it; 0 for a picture. */
  size: number
  /** The newest note it lives in; '' when no note holds it. */
  type: string
  id: string
  title: string
  /** Its note is private: blurred until pointed at, as in every list. */
  private: boolean
  /** The words just before and after it, and its caption. */
  near: string
  /** When the note was made, for the order: newest first. */
  at: string
  /** It belongs to a shared deck: a line in the ⋯ of Files, “Deck pictures”, never in its folders. */
  deck?: boolean
  /** Every note that holds it, newest first; none when it was added to Media and is used nowhere yet. */
  uses: MediaUse[]
  /** It was added to Media, so it stays here whatever happens to the notes. */
  added: boolean
  /** Its file is no longer in the book's store. */
  gone: boolean
  /**
   * How it came: 'library' when added on purpose (Files, Finder, "Keep in Files", and every file a book held before
   * this was kept), 'attachment' when pasted or dropped straight into a note. A library file outlives its notes; an
   * attachment no note holds any more waits under Files' "Unlinked" until it is moved to the Bin. Nothing is deleted by itself.
   */
  how: 'library' | 'attachment'
  /** When the last note let it go; only for one no note holds. */
  letGoAt?: string
  /** A recording's length in seconds, once its waveform has been worked out (kept beside it as `.peaks`); a video's once a player has read it. */
  seconds?: number
  /** A recording a note holds with no words under it yet: what Files' “Transcribe” is for. */
  wordless?: boolean
  /** When it was last opened as itself (looked at, read, played), from any window. */
  openedAt?: string
  /** A video: where it was left, in seconds, and when (Files' "Carry on watching"). */
  played?: number
  playedAt?: string
}

/**
 * How each file in a note came, and when the last note let it go. A file is written here the first time a note is
 * seen holding it: as 'attachment' (pasted or dropped in), except the very first time this table is made, when every
 * file the book already holds is written as 'library', so nothing a person already has is ever offered for clean-up.
 */
const HOW = "create table if not exists media_how (src text primary key, how text not null, name text not null default '', size integer not null default 0, kind text not null default '', seen_at text not null, let_go_at text)"
type HowRow = { src: string; how: 'library' | 'attachment'; name: string; size: number; kind: string; let_go_at: string | null }

/** Written down: files seen in notes for the first time, and the ones the last note just let go. */
function settle(db: DatabaseSync, held: Map<string, Media>): Map<string, HowRow> {
  const fresh = !db.prepare("select 1 from sqlite_master where type = 'table' and name = 'media_how'").get()
  db.exec(HOW)
  // When this record began: a file already in the store by then (held by a note in the Bin, say, and brought back
  // later) came before it, and is a library file too, never an attachment to clean up.
  db.exec('create table if not exists media_how_since (at real not null)')
  if (fresh) db.prepare('insert into media_how_since (at) values (?)').run(Date.now())
  const since = Number((db.prepare('select min(at) as at from media_how_since').get() as { at: number | null } | undefined)?.at ?? 0)
  const store = assetsDir()
  const before = (src: string): boolean => {
    const at = statSync(join(store, src.slice(src.lastIndexOf('/') + 1)), { throwIfNoEntry: false })?.birthtimeMs
    return !!since && at !== undefined && at < since
  }
  const rows = new Map((db.prepare('select src, how, name, size, kind, let_go_at from media_how').all() as HowRow[]).map((one) => [one.src, one]))
  const now = new Date().toISOString()
  const writes: (() => void)[] = []
  for (const tile of held.values()) {
    if (tile.deck) continue
    const was = rows.get(tile.src)
    if (!was) {
      const row: HowRow = { src: tile.src, how: fresh || tile.kind === 'pdf' || before(tile.src) ? 'library' : 'attachment', name: tile.name, size: tile.size, kind: tile.kind, let_go_at: null }
      rows.set(tile.src, row)
      writes.push(() => void db.prepare('insert or ignore into media_how (src, how, name, size, kind, seen_at) values (?, ?, ?, ?, ?, ?)').run(row.src, row.how, row.name, row.size, row.kind, now))
    } else if (was.let_go_at || (!was.name && tile.name)) {
      was.let_go_at = null
      was.name ||= tile.name
      writes.push(() => void db.prepare("update media_how set let_go_at = null, name = case when name = '' then ? else name end, size = case when size = 0 then ? else size end where src = ?").run(tile.name, tile.size, tile.src))
    }
  }
  for (const row of rows.values()) {
    if (row.let_go_at || held.has(row.src)) continue
    row.let_go_at = now
    writes.push(() => void db.prepare('update media_how set let_go_at = ? where src = ? and let_go_at is null').run(now, row.src))
  }
  if (writes.length) {
    db.exec('begin')
    try {
      writes.forEach((write) => write())
      db.exec('commit')
    } catch (error) {
      db.exec('rollback')
      throw error
    }
  }
  return rows
}

/** A file made a library file ("Keep in Files", or added through Files), or back to an attachment. */
export function keepInFiles(src: string, on: boolean): void {
  const db = database()
  db.exec(HOW)
  db.exec(ADDED)
  db.prepare("insert into media_how (src, how, seen_at) values (?, ?, ?) on conflict(src) do update set how = excluded.how").run(src, on ? 'library' : 'attachment', new Date().toISOString())
  // Added through Files and now let go of: the name it came under is kept, and it is an attachment like any other.
  if (!on) {
    const added = db.prepare('select name, size from media_added where src = ? and binned_at is null').get(src) as { name: string; size: number } | undefined
    if (added) {
      db.prepare("update media_how set name = case when name = '' then ? else name end, size = case when size = 0 then ? else size end where src = ?").run(added.name, added.size, src)
      db.prepare('delete from media_added where src = ? and binned_at is null').run(src)
    }
  }
}

type Doc = { type?: string; text?: string; attrs?: Record<string, unknown>; content?: Doc[] }

const STORED = /^(haligtree|mindflow):\/\/assets\/[a-f0-9]{64}\.[a-z0-9]+$/

/** What a stored file is, by its ending; null for one outside the book's store (a picture linked from the web). */
export function kindOf(node: 'image' | 'attachment', src: string, name: string): MediaKind | null {
  if (!STORED.test(src)) return null
  if (node === 'image') return /\.gif$/i.test(src) ? 'gif' : 'picture'
  // An EPUB is a book the reader opens, as a PDF is.
  if (/\.(pdf|epub)$/i.test(name) || /\.(pdf|epub)$/i.test(src)) return 'pdf'
  if (AUDIO_END.test(name) || AUDIO_END.test(src)) return 'audio'
  // As the note's own block decides it (attachment-view.tsx): a video plays, anything else is a file's card.
  if (VIDEO_END.test(name)) return 'video'
  return 'document'
}

const cut = (text: string, room: number): string => (text.length > room ? text.slice(0, room) : text)

/** The media in one stored body, each with the words around it. */
function mediaIn(body: string | null): Found[] {
  if (!body) return []
  let doc: unknown
  try {
    doc = JSON.parse(body)
  } catch {
    return []
  }
  type Part = { words: string; timed?: boolean } | { node: 'image' | 'attachment'; src: string; name: string; size: number; caption: string; /** A recording's words, as kept on it (renderer lib/transcribe.ts). */ said?: string; wordless?: boolean }
  const parts: Part[] = []
  if (typeof doc === 'string') {
    // Words kept as Markdown (an import never opened): a picture is ![..](src), a file [name](src).
    for (const line of doc.split('\n')) {
      // A link back into a PDF (a gem's "Book, p. 12", with its #page) points at a place in the book, not at the file: never a card of its own.
      const found = [...line.matchAll(/(!?)\[([^\]]*)\]\(((?:haligtree|mindflow):\/\/assets\/[a-f0-9]{64}\.[a-z0-9]+)([^)]*)\)/g)].filter((one) => !one[4].startsWith('#'))
      if (!found.length) {
        if (line.trim()) parts.push({ words: line.trim() })
        continue
      }
      for (const [, bang, label, src] of found) parts.push({ node: bang ? 'image' : 'attachment', src, name: bang ? '' : label, size: 0, caption: bang ? label : '' })
    }
  } else if (doc && typeof doc === 'object') {
    const walk = (node: Doc, at = 0, beside: Doc[] = [node]): void => {
      if (node.type === 'image' || node.type === 'attachment') {
        const attrs = node.attrs ?? {}
        const said = Array.isArray(attrs.transcript) ? (attrs.transcript as { text?: unknown }[]).map((one) => String(one?.text ?? '')).join('\n') : ''
        parts.push({ node: node.type, src: String(attrs.src ?? ''), name: String(attrs.name ?? ''), size: Number(attrs.size) || 0, caption: [attrs.caption, attrs.alt, attrs.title].filter((one) => typeof one === 'string' && one).join(' '), ...(said ? { said } : {}), ...(node.type === 'attachment' && AUDIO_END.test(String(attrs.src)) && wordless(beside, at) ? { wordless: true } : {}) })
        return
      }
      if (node.type === 'paragraph' || node.type === 'heading' || node.type === 'codeBlock') {
        const words = wordsOf(node).trim()
        if (words) parts.push({ words, timed: TIMED.test(words) })
        return
      }
      node.content?.forEach((one, at) => walk(one, at, node.content))
    }
    walk(doc as Doc)
  }
  const found: Found[] = []
  const seen = new Set<string>()
  parts.forEach((part, at) => {
    if ('words' in part) return
    const kind = kindOf(part.node, part.src, part.name)
    if (!kind || seen.has(part.src)) return
    seen.add(part.src)
    const before = parts.slice(0, at).reverse().find((one) => 'words' in one) as { words: string } | undefined
    const after = parts.slice(at + 1).find((one) => 'words' in one) as { words: string } | undefined
    // A recording's transcript: its words as kept on it, or (written before 5 Dec) the lines under it that start with a time ("[0:12] …").
    const said: string[] = part.said ? [part.said] : []
    if (kind === 'audio' && !said.length) for (let next = at + 1; next < parts.length; next++) {
      const line = parts[next]
      if (!('words' in line) || !line.timed) break
      said.push(line.words)
    }
    found.push({ src: part.src, kind, name: part.name, size: part.size, near: [part.caption, before && cut(before.words, 200), after && cut(after.words, 200)].filter(Boolean).join(' · '), ...(said.length ? { said: said.join('\n') } : {}), ...(part.wordless ? { wordless: true } : {}) })
  })
  return found
}

type Found = Pick<Media, 'src' | 'kind' | 'name' | 'size' | 'near' | 'wordless'> & { /** A recording's transcript, for Files' search only: never sent with the list. */ said?: string }
/** A transcript's line, as transcribe.ts writes it: a time first. */
const TIMED = /^\[(?:\d{1,2}:)?\d{1,2}:[0-5]\d\]/

/**
 * Files' search index: each file's words in lower case (its name, its note, the words around it, the words the
 * Mac read in a picture, a recording's transcript), so a search is one pass over it in memory, never a reading of any
 * picture. Made when a search first asks for it, from the list as it was last read: made with the list, it was put
 * together again after every save for a search nobody had typed (25 ms of main on a book of 4,300 pictures).
 */
let findIndex: { of: Media[]; words: Map<string, string> } | null = null
const indexed = (): Map<string, string> => {
  if (!media) allMedia()
  const { all, transcripts } = media!
  if (findIndex?.of !== all) findIndex = { of: all, words: new Map(all.map((one) => {
    const key = keyOf(one)
    const seen = isPicture(one) ? wordsOfPicture(one.src).split(IN_PICTURE).join('') : ''
    return [key, `${one.title} ${one.name} ${one.near} ${one.uses.map((use) => use.title).join(' ')} ${seen} ${transcripts.get(key) ?? ''}`.toLowerCase()]
  })) }
  return findIndex.words
}
const keyOf = (one: Media): string => `${one.deck ? 'deck:' : ''}${one.src}`
const isPicture = (one: Media): boolean => !one.deck && (one.kind === 'picture' || one.kind === 'gif')
/** Each recording's length, read once from its `.peaks` (the store names files by their bytes, so it never goes stale). */
const lengths = new Map<string, number | null>()
const lengthOf = (src: string): number | null => {
  if (lengths.has(src)) return lengths.get(src)!
  let seconds: number | null = null
  try {
    seconds = Number((JSON.parse(readFileSync(join(assetsDir(), `${src.slice(src.lastIndexOf('/') + 1)}.peaks`), 'utf8')) as { seconds?: unknown }).seconds) || null
  } catch {
    // Not worked out yet: the player works it out the first time it is shown, and says so here.
  }
  lengths.set(src, seconds)
  return seconds
}
const sizes = new Map<string, number>()
const sizeOfStored = (src: string): number => {
  let size = sizes.get(src)
  if (size === undefined) sizes.set(src, (size = statSync(join(assetsDir(), src.slice(src.lastIndexOf('/') + 1)), { throwIfNoEntry: false })?.size ?? 0))
  return size
}
/** The Mac's icon for each ending, as a data URL, asked for once. */
const icons = new Map<string, string>()
/** When each file was last opened as itself. */
const OPENED = 'create table if not exists media_opened (src text primary key, at text not null)'
/** Each video's length once read, and where it was left and when ('' until it is first played). */
const PLACES = "create table if not exists media_place (src text primary key, seconds real not null, at real not null default 0, played_at text not null default '')"

/** What holds a file: a note, a goal, a shared deck's question or a Journal day, and the files in its words. */
type Holder = { type: string; id: string; title: string; private: number; at: string; deck?: number; archived?: number; found: Found[] }
/** Every one of them, kept from read to read, and the book they are of: a big book is read once, then only what was written to. */
let holders: { db: DatabaseSync; rows: Map<string, Holder> } | null = null

export function registerMedia(): void {
  // A note saved: once the saving settles, what it took in or let go of is written down, so a picture pasted and
  // deleted before Files is next opened still waits under Unlinked, with the moment it went.
  let settling: NodeJS.Timeout | null = null
  whenAnyChanged(() => {
    if (settling) clearTimeout(settling)
    settling = setTimeout(() => { settling = null; try { timed('media: what notes took in, after a save', allMedia) } catch { /* the book is closing */ } }, 1200)
    settling.unref?.()
  })
  // Before a voice note: macOS asks once, with the sentence in electron-builder.yml, and remembers.
  // True when the microphone may be used; elsewhere than a Mac, Chromium asks for itself.
  // Whether it may, without asking (the welcome's Permissions step shows it live). A probe's stand-in microphone
  // reads as not asked until mic:ask is called, then as allowed.
  let standInAsked = false
  ipcMain.handle('haligtree:mic:status', () => {
    if (process.platform !== 'darwin' || app.commandLine.hasSwitch('use-fake-device-for-media-stream')) return standInAsked ? 'granted' : 'unasked'
    const now = systemPreferences.getMediaAccessStatus('microphone')
    return now === 'granted' ? 'granted' : now === 'not-determined' ? 'unasked' : 'denied'
  })
  ipcMain.handle('haligtree:mic:ask', async () => {
    // Chromium's stand-in microphone (a probe's) is no device of the Mac's: nothing to ask.
    if (process.platform !== 'darwin' || app.commandLine.hasSwitch('use-fake-device-for-media-stream')) return (standInAsked = true)
    const now = systemPreferences.getMediaAccessStatus('microphone')
    if (now === 'granted') return true
    if (now === 'denied' || now === 'restricted') return false
    return systemPreferences.askForMediaAccess('microphone')
  })
  // A recording's waveform (lib/waveform.ts), worked out once from its sound and kept beside the file as
  // `<file>.peaks`: the store names each file by the hash of its bytes, so what is kept never goes stale.
  const peaksFile = (src: unknown): string | null => {
    const found = /^(?:haligtree|mindflow):\/\/assets\/([a-f0-9]{64}\.[a-z0-9]+)$/.exec(String(src ?? ''))
    return found && AUDIO_END.test(found[1]) ? join(assetsDir(), `${found[1]}.peaks`) : null
  }
  ipcMain.handle('haligtree:media:peaks', async (_event, src: unknown) => {
    const file = peaksFile(src)
    return file ? readFile(file, 'utf8').then((text) => JSON.parse(text), () => null) : null
  })
  ipcMain.handle('haligtree:media:keep-peaks', async (_event, src: unknown, kept: unknown) => {
    const file = peaksFile(src)
    const { peaks, seconds } = (kept ?? {}) as { peaks?: unknown; seconds?: unknown }
    if (!file || !Array.isArray(peaks) || peaks.length > 4096 || !peaks.every((one) => Number.isInteger(one) && one >= 0 && one <= 255) || !(Number(seconds) > 0)) return false
    // Written beside and renamed in, so a half-written one is never read.
    const temporary = `${file}.${process.pid}.tmp`
    await writeFile(temporary, JSON.stringify({ peaks, seconds: Number(seconds) }))
    await rename(temporary, file)
    lengths.set(String(src), Number(seconds))
    return true
  })
  // The Mac's own page for it, from any "No microphone" message (ui.tsx, refuseMic).
  ipcMain.handle('haligtree:mic:privacy', () => void shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone'))
  ipcMain.handle('haligtree:media:list', () => allMedia())
  // A document's face when Quick Look draws none: the Mac's own icon for its kind (Finder's), once per ending.
  ipcMain.handle('haligtree:media:icon', async (_event, src: unknown) => {
    const found = /^(?:haligtree|mindflow):\/\/assets\/([a-f0-9]{64}\.([a-z0-9]+))$/.exec(String(src ?? ''))
    if (!found) return ''
    let made = icons.get(found[2])
    if (made === undefined) {
      const icon = await app.getFileIcon(join(assetsDir(), found[1]), { size: 'normal' }).catch(() => null)
      made = icon && !icon.isEmpty() ? icon.toDataURL({ scaleFactor: 2 }) : ''
      icons.set(found[2], made)
    }
    return made
  })
  // A Markdown or text file's own words, for Files' preview to set as text (file-look.tsx): its first 200,000
  // letters, and whether there was more. Only those kinds, from the app's own store.
  ipcMain.handle('haligtree:media:text', async (_event, src: unknown) => {
    const found = /^(?:haligtree|mindflow):\/\/assets\/([a-f0-9]{64}\.(md|markdown|txt|text))$/.exec(String(src ?? ''))
    if (!found) return null
    const text = await readFile(join(assetsDir(), found[1]), 'utf8').catch(() => null)
    return text === null ? null : { text: text.slice(0, 200_000), more: text.length > 200_000 }
  })
  // Files' search: every file whose words hold every word asked for, from the index the list keeps.
  ipcMain.handle('haligtree:media:find', (_event, query: unknown) => {
    const words = String(query ?? '').toLowerCase().split(/\s+/).filter(Boolean).slice(0, 16)
    if (!words.length) return []
    const out: string[] = []
    for (const [key, text] of indexed()) if (words.every((word) => text.includes(word))) out.push(key)
    return out
  })
  // A file opened as itself (a picture looked at, a book read, a recording played), for Files' "Last opened".
  ipcMain.handle('haligtree:media:opened', (_event, src: unknown) => {
    if (typeof src !== 'string' || !STORED.test(src)) return false
    const db = database()
    db.exec(OPENED)
    db.prepare('insert into media_opened (src, at) values (?, ?) on conflict(src) do update set at = excluded.at').run(src, new Date().toISOString())
    return true
  })
  // A video's length as a player or a tile read it, and, once played, where it stopped (`at`; none when only its length is told).
  ipcMain.handle('haligtree:media:place', (_event, src: unknown, seconds: unknown, at: unknown) => {
    const length = Number(seconds)
    if (typeof src !== 'string' || !STORED.test(src) || !(length > 0) || !Number.isFinite(length)) return false
    const db = database()
    db.exec(PLACES)
    if (at === undefined || at === null) db.prepare('insert into media_place (src, seconds) values (?, ?) on conflict(src) do update set seconds = excluded.seconds').run(src, length)
    else db.prepare('insert into media_place (src, seconds, at, played_at) values (?, ?, ?, ?) on conflict(src) do update set seconds = excluded.seconds, at = excluded.at, played_at = excluded.played_at')
      .run(src, length, Math.min(length, Math.max(0, Number(at) || 0)), new Date().toISOString())
    return true
  })
  ipcMain.handle('haligtree:media:pick', async (event) => {
    const owner = BrowserWindow.fromWebContents(event.sender)
    const options: Electron.OpenDialogOptions = {
      title: 'Add to Files',
      properties: ['openFile', 'multiSelections'],
      // Any file at all: a picture, a video, a Word or Pages file, a spreadsheet, a ZIP.
    }
    const { filePaths } = await (owner ? dialog.showOpenDialog(owner, options) : dialog.showOpenDialog(options))
    return Promise.all(filePaths.map(async (path) => ({ path, size: (await stat(path).catch(() => null))?.size ?? 0 })))
  })
  ipcMain.handle('haligtree:media:add', (_event, items: unknown) => addMedia(Array.isArray(items) ? items : []))
  // "Undo" on a batch: what was new is let go (the file stays in the store until Settings clears unused ones), what came out of the Bin goes back.
  ipcMain.handle('haligtree:media:add:undo', (_event, kept: { added?: string[]; revived?: string[] }) => {
    const db = database()
    for (const src of kept?.added ?? []) db.prepare('delete from media_added where src = ?').run(String(src))
    for (const src of kept?.revived ?? []) db.prepare('update media_added set binned_at = ? where src = ?').run(new Date().toISOString(), String(src))
    changed()
    return true
  })
  // To the Bin, only what no note holds: a note keeps its picture, so a file a note uses stays where it is, and is said back.
  ipcMain.handle('haligtree:media:bin', (_event, srcs: unknown) => {
    const db = database()
    const tiles = new Map(allMedia().filter((one) => !one.deck).map((one) => [one.src, one]))
    const binned: string[] = [], stayed: { src: string; name: string; notes: number }[] = []
    const now = new Date().toISOString()
    for (const src of Array.isArray(srcs) ? srcs.map(String) : []) {
      const one = tiles.get(src)
      if (!one) continue
      if (one.uses.length) stayed.push({ src, name: one.name || one.title, notes: one.uses.length })
      else (toBin(db, one, now), binned.push(src))
    }
    if (binned.length) changed()
    return { binned, stayed }
  })
  // A picture taken out of a note (lib/media-files.tsx, pictureLeft): out of its last note, its file goes to the Bin by
  // itself (cut list #89, the owner 18 Dec). `note`: the note it left, whose saved words may hold it until its next save.
  // Another note holding it, or a file kept in Files on purpose, keeps it where it is.
  ipcMain.handle('haligtree:media:let-go', (_event, src: unknown, note: unknown) => {
    const one = String(src ?? '')
    if (!STORED.test(one)) return { binned: false }
    const tile = allMedia().find((it) => !it.deck && it.src === one)
    const others = tile?.uses.filter((use) => use.id !== String(note ?? '')).length ?? 0
    if (others) return { binned: false, others }
    const db = database()
    db.exec(ADDED)
    db.exec(HOW)
    if (tile?.how === 'library' || db.prepare("select 1 from media_how where src = ? and how = 'library'").get(one) || db.prepare('select 1 from media_added where src = ? and binned_at is null').get(one)) return { binned: false }
    toBin(db, tile ?? { src: one, kind: kindByEnd(one), name: '', size: 0 } as Media, new Date().toISOString())
    changed()
    return { binned: true }
  })
  // "Keep in Files", from a note's picture or file and from Files: on, it is a library file and outlives its notes.
  ipcMain.handle('haligtree:media:keep', (_event, src: unknown, on: unknown) => (keepInFiles(String(src), !!on), changed(), true))
  ipcMain.handle('haligtree:media:kept', () => keptFiles())
  // "Move all to the Bin" on Unlinked: every attachment no note holds, and only those; Undo puts them back under Unlinked.
  ipcMain.handle('haligtree:media:bin-unlinked', () => {
    const db = database()
    const now = new Date().toISOString()
    const binned = allMedia().filter((one) => !one.deck && one.how === 'attachment' && !one.uses.length).map((one) => (toBin(db, one, now), one.src))
    if (binned.length) changed()
    return binned
  })
  ipcMain.handle('haligtree:media:unbin', (_event, srcs: unknown) => {
    for (const src of Array.isArray(srcs) ? srcs.map(String) : []) mediaFromBin(src)
    changed()
    return true
  })
}

/**
 * To the Bin: an added file is marked so; one never added (an attachment, or a file a note let go of) is written in
 * the Bin's list with the same moment as its "added", which says, when it comes back, to go back where it was.
 */
const toBin = (db: DatabaseSync, one: Media, now: string): void => {
  const was = db.prepare('select 1 from media_added where src = ?').get(one.src)
  // One pasted a moment ago and not yet written down is an attachment, so it comes back from the Bin as one.
  if (!was) db.prepare('insert or ignore into media_how (src, how, name, size, kind, seen_at, let_go_at) values (?, ?, ?, ?, ?, ?, ?)').run(one.src, 'attachment', one.name, one.size, one.kind, now, now)
  if (was)db.prepare('update media_added set binned_at = ? where src = ?').run(now, one.src)
  else db.prepare('insert into media_added (src, name, size, added_at, binned_at) values (?, ?, ?, ?, ?)').run(one.src, one.name || basename(one.src), one.size, now, now)
}
/** Out of the Bin, back where it was: an added file to Files, a let-go one to Unlinked (or "In no note"). */
export const mediaFromBin = (src: string): void => {
  const db = database()
  db.exec(HOW)
  const row = db.prepare('select added_at as at, binned_at as binned from media_added where src = ?').get(src) as { at: string; binned: string | null } | undefined
  if (row?.binned && row.at === row.binned && db.prepare('select 1 from media_how where src = ?').get(src)) db.prepare('delete from media_added where src = ?').run(src)
  else db.prepare('update media_added set binned_at = null where src = ?').run(src)
}
/** Let go for good: the file itself is cleared with the rest of the unused ones (unused.ts), as a deleted note's are. */
export const mediaForget = (src?: string): number => {
  const db = database()
  db.exec(ADDED)
  db.exec(HOW)
  // Gone for good from the Bin: what said how it came goes too, or it would come back under Unlinked.
  if (src) db.prepare('delete from media_how where src = ? and src in (select src from media_added where binned_at is not null)').run(src)
  else db.prepare('delete from media_how where src in (select src from media_added where binned_at is not null)').run()
  return Number((src ? db.prepare('delete from media_added where src = ? and binned_at is not null').run(src) : db.prepare('delete from media_added where binned_at is not null').run()).changes)
}
/**
 * What the Bin lists of Media. A file binned and then dropped into a note is
 * in use again: it comes out by itself, rather than being in both places.
 */
export function mediaInBin(): { type: string; id: string; title: string; kind: string; at: string; line: null }[] {
  const db = database()
  db.exec(ADDED)
  const rows = db.prepare('select src, name, binned_at as at from media_added where binned_at is not null').all() as { src: string; name: string; at: string }[]
  if (!rows.length) return []
  const used = new Set(allMedia().filter((one) => one.uses.length).map((one) => one.src))
  return rows.filter((one) => {
    if (used.has(one.src)) mediaFromBin(one.src)
    return !used.has(one.src)
  }).map((one) => ({ type: 'media', id: one.src, title: named(db, one.src, one.name), kind: kindByEnd(one.src) ?? 'file', at: one.at, line: null }))
}
/** A file's name in the Bin: a book's is its title, as everywhere else a book is listed. */
const named = (db: DatabaseSync, src: string, name: string): string => {
  if (!BOOK_END.test(src)) return name
  db.exec(PDF_TITLES)
  return bookTitle(db, src, name)
}
/** One in the Bin as its preview shows it: the block it would be in a note. */
export function mediaPeek(src: string): { type: string; id: string; title: string; kind: string; body: unknown; private: boolean; madeAt: string; binnedAt: string | null; attribution: null; tags: string[] } | null {
  const db = database()
  db.exec(ADDED)
  const one = db.prepare('select name, size, added_at as at, binned_at as binned from media_added where src = ?').get(src) as { name: string; size: number; at: string; binned: string | null } | undefined
  if (!one) return null
  const kind = kindByEnd(src)
  const block = kind === 'picture' || kind === 'gif' ? { type: 'image', attrs: { src, alt: one.name } } : { type: 'attachment', attrs: { src, name: one.name, size: one.size } }
  return { type: 'media', id: src, title: named(db, src, one.name), kind: kind ?? 'file', body: { type: 'doc', content: [block] }, private: false, madeAt: one.at, binnedAt: one.binned, attribution: null, tags: [] }
}

/**
 * What allMedia reads, counted as it is written to: notes' words, names and places, the days' pages, pictures' words and
 * Files' own records. A grade, a reminder or a setting moves the book's stamp but none of these: keyed on the book's
 * stamp, every grade in Review had the whole read done again 1.2 s later (35 ms on a 30,000-card deck, 400 ms on a big
 * book of notes), 500 times in a day's reviews, for an answer that could not have changed. Kept by temp triggers of the
 * book's own connection; a table not made yet is looked for again on the next ask.
 */
const IN_STORE = "like '%://assets/%'"
const MEDIA_WRITES: { table: string; columns?: string; /** A table whose own rows hold files: what each is called by, and the words that can. A write to one that holds none, before or after, is no news here. */ holds?: { id: string; words: string[] } }[] = [
  // Only what is read of a note here: when it was last opened, or its place in a list, changes no file.
  { table: 'captures', columns: ' of title, body, named, private, captured_at, archived_at, status', holds: { id: 'id', words: ['body'] } },
  { table: 'day_pages', holds: { id: 'day', words: ['body'] } },
  { table: 'nuggets', columns: ' of tier, title, body, prompt, fields, private, created_at, archived_at, binned_at, superseded_by', holds: { id: 'id', words: ['body', 'prompt', 'fields'] } },
  ...['picture_words', 'media_added', 'media_how', 'media_how_since', 'media_opened', 'media_place', 'media_smaller'].map((table) => ({ table }))
]
type MediaStamp = { db: DatabaseSync; n: number }
const watched = new WeakMap<DatabaseSync, Set<string>>()
function mediaStamp(): MediaStamp {
  const db = database()
  let done = watched.get(db)
  if (!done) {
    // `media_written`: which of them were written to since the last read, so only those are read again.
    db.exec('create temp table if not exists media_stamp (n integer not null); insert into media_stamp select 0 where not exists (select 1 from media_stamp); create temp table if not exists media_written (of text not null, id text not null)')
    watched.set(db, (done = new Set()))
  }
  if (done.size < MEDIA_WRITES.length) {
    const tables = new Set((db.prepare("select name from sqlite_master where type = 'table'").all() as { name: string }[]).map((row) => row.name))
    for (const { table, columns = '', holds } of MEDIA_WRITES) {
      if (done.has(table) || !tables.has(table)) continue
      for (const [op, sides] of [['insert', ['new']], ['delete', ['old']], ['update', ['old', 'new']]] as const) {
        const held = holds && sides.flatMap((side) => holds.words.map((words) => `${side}.${words} ${IN_STORE}`)).join(' or ')
        db.exec(`create temp trigger if not exists media_stamp_${table}_${op} after ${op}${op === 'update' ? columns : ''} on main.${table}${held ? ` when ${held}` : ''} begin
          ${holds ? `insert into media_written values ('${table}', ${sides.at(-1)}.${holds.id});` : ''} update media_stamp set n = n + 1; end`)
      }
      done.add(table)
      // Made since the last ask: what it holds may be new.
      db.exec('update media_stamp set n = n + 1')
    }
  }
  return { db, n: (db.prepare('select n from media_stamp').get() as { n: number }).n }
}
const sameStamp = (kept: MediaStamp | null | undefined): boolean => {
  if (!kept) return false
  const now = mediaStamp()
  return kept.db === now.db && kept.n === now.n
}

/**
 * What holds files, each read as one kind of thing. Only words that point into the store are read at all.
 * Notes in the Bin are read too, as put away: after "Start fresh" the owner's Files still said 355 files and Unlinked
 * 293, 286 of them pictures from notes in the Bin (the owner, 18 Dec: "ive just started afresh...?"). A note in the Bin
 * still holds its pictures, and brings them back with it; until it is deleted for good they are not "unlinked".
 */
const HOLDERS: { type: string; table: string; id: string; read: string }[] = [
  // Gems and questions are notes (kept-things.ts); of the rest of nuggets only goals and shared decks hold pictures of their own.
  { type: 'capture', table: 'captures', id: 'id', read: `select 'capture' as type, id, ${LABEL} as title, body, private, captured_at as at, (archived_at is not null or status = 'discarded') as archived from captures where body ${IN_STORE}` },
  { type: 'goal', table: 'nuggets', id: 'id', read: `select tier as type, id, gem_name(title, body) as title, body, private, created_at as at, (archived_at is not null or binned_at is not null) as archived from nuggets where tier = 'goal' and body ${IN_STORE}` },
  // A shared deck's pictures sit on its questions: read from the question and the answer together, and marked as the deck's.
  // A picture chosen for a card's face ("Choose picture…") is held by that card. One reading for both, as a card is one row here.
  { type: 'card', table: 'nuggets', id: 'id', read: `select 'card' as type, id, gem_name(title, body) as title, json_quote(iif(tier = 'deck', coalesce(prompt, '') || char(10) || coalesce(json_extract(body, '$'), ''), '') || coalesce(char(10) || '![](' || json_extract(fields, '$.art') || ')', '')) as body, private, created_at as at, tier = 'deck' as deck from nuggets where binned_at is null and (tier = 'deck' and (prompt ${IN_STORE} or body ${IN_STORE}) or fields like '%"art":"haligtree:%')` },
  { type: 'day', table: 'day_pages', id: 'day', read: `select 'day' as type, day as id, day as title, body, 0 as private, day as at from day_pages where body ${IN_STORE}` }
]
/**
 * Everything that holds a file, as it is now. The first ask of a book reads them all; after it, only the ones written to
 * since (`media_written`). Every body was read again after each save, a note binned or a thought sent, whether or not it
 * held a file: 60 ms of main on a book of 1,091 notes and 230 to 450 on one with 4,300 pictures, which every window
 * waits for, 1.2 s after the words were typed (23 Dec).
 */
function holding(db: DatabaseSync): Holder[] {
  const whole = holders?.db !== db
  const rows = whole ? new Map<string, Holder>() : holders!.rows
  for (const { type, table, id, read } of HOLDERS) {
    const written = whole ? [] : (db.prepare('select distinct id from media_written where of = ?').all(table) as { id: string }[]).map((one) => one.id)
    if (!whole && !written.length) continue
    const now = db.prepare(whole ? read : `${read} and ${id} in (select value from json_each(?))`).all(...(whole ? [] : [JSON.stringify(written)])) as (Omit<Holder, 'found'> & { body: string })[]
    const still = new Set(now.map((row) => row.id))
    for (const one of written) if (!still.has(one)) rows.delete(`${type}:${one}`)
    for (const { body, ...row } of now) rows.set(`${type}:${row.id}`, { ...row, found: mediaIn(body) })
  }
  db.exec('delete from media_written')
  holders = { db, rows }
  return [...rows.values()]
}

/** Every file in the book, one tile each: what notes hold, then what was added with no note, newest first. */
export function allMedia(): Media[] {
  // Nothing it reads written since the last read: the same answer (Files, the Calendar and Home each ask as they open).
  const now = mediaStamp()
  if (media && media.at.db === now.db && media.at.n === now.n) return [...media.all]
  const db = now.db
  const rows = holding(db)
  // Notes put away in the Archive or the Bin: their files still count as used (never let go, never cleared as unused), but
  // Files lists them no more, and a click on one never opens an empty page (the owner, 29 Nov, item 235).
  const archived = new Set(rows.filter((row) => row.archived).map((row) => `${row.type}:${row.id}`))
  // Each note's own date, so a file is dated by the newest note still in sight, never by one put away.
  const dated = new Map(rows.map((row) => [`${row.type}:${row.id}`, row.at]))
  const addedAt = new Map<string, string>()
  const tiles = new Map<string, Media>()
  const transcripts = new Map<string, string>()
  // Newest note first, so a file's tile speaks for the newest note holding it.
  for (const row of rows.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0))) {
    const title = row.type === 'day' ? dayName(row.id) : row.title
    for (const { said, ...one } of row.found) {
      const tile = `${row.deck ? 'deck:' : ''}${one.src}`
      if (said) transcripts.set(tile, transcripts.has(tile) ? `${transcripts.get(tile)}\n${said}` : said)
      const use = { type: row.type, id: row.id, title, private: !!row.private }
      const was = tiles.get(tile)
      if (was) {
        was.uses.push(use)
        was.private ||= use.private
        was.name ||= one.name
        was.size ||= one.size
        if (one.wordless) was.wordless = true
        if (one.near) was.near = `${was.near} · ${one.near}`
      } else tiles.set(tile, { ...one, type: row.type, id: row.id, title, private: !!row.private, at: row.at, ...(row.deck ? { deck: true } : {}), uses: [use], added: false, gone: false, how: 'attachment' })
    }
  }
  const hows = settle(db, tiles)
  for (const row of addedRows(db)) {
    addedAt.set(row.src, row.at)
    const was = tiles.get(row.src)
    const kind = kindByEnd(row.src)
    if (was) {
      was.added = true
      was.name = row.name
      was.size = row.size
      if (row.at > was.at) was.at = row.at
    } else if (kind) {
      // A picture's own words, read by the Mac as any kept picture's are, so Media's search finds it by them.
      const words = wordsOfPicture(row.src).split(IN_PICTURE).join('').trim()
      tiles.set(row.src, { src: row.src, kind, name: row.name, size: row.size, type: '', id: '', title: '', private: false, near: words, at: row.at, uses: [], added: true, gone: false, how: 'library' })
    }
  }
  // What notes let go of and nobody added or binned: an attachment under Unlinked, a library file under "In no note".
  const anyAdded = new Set((db.prepare('select src from media_added').all() as { src: string }[]).map((one) => one.src))
  for (const row of hows.values()) {
    const kind = (row.kind || kindByEnd(row.src)) as MediaKind | null
    if (tiles.has(row.src) || anyAdded.has(row.src) || !kind || !row.let_go_at) continue
    const words = kind === 'picture' || kind === 'gif' ? wordsOfPicture(row.src).split(IN_PICTURE).join('').trim() : ''
    tiles.set(row.src, { src: row.src, kind, name: row.name, size: row.size, type: '', id: '', title: '', private: false, near: words, at: row.let_go_at, uses: [], added: false, gone: false, how: row.how, letGoAt: row.let_go_at })
  }
  for (const one of tiles.values()) {
    if (one.deck) continue
    const how = hows.get(one.src)?.how
    one.how = one.added || how === 'library' ? 'library' : 'attachment'
  }
  const store = assetsDir()
  const all = [...tiles.values()].flatMap((one) => {
    if (!one.uses.some((use) => archived.has(`${use.type}:${use.id}`))) return [one]
    const uses = one.uses.filter((use) => !archived.has(`${use.type}:${use.id}`))
    if (!uses.length && !one.added) return []
    // Spoken for by the newest note still in sight, or by the library when only archived notes held it.
    const first = uses[0]
    const at = [first && dated.get(`${first.type}:${first.id}`), addedAt.get(one.src)].filter((when): when is string => !!when).sort().at(-1) ?? one.at
    return [{ ...one, uses, at, ...(first ? { type: first.type, id: first.id, title: first.title, private: uses.some((use) => use.private) } : { type: '', id: '', title: '', private: false }) }]
  })
  db.exec(OPENED)
  const opened = new Map((db.prepare('select src, at from media_opened').all() as { src: string; at: string }[]).map((one) => [one.src, one.at]))
  db.exec(PLACES)
  const places = new Map((db.prepare('select src, seconds, at, played_at from media_place').all() as { src: string; seconds: number; at: number; played_at: string }[]).map((one) => [one.src, one]))
  for (const one of all) {
    one.gone = !existsSync(join(store, one.src.slice(one.src.lastIndexOf('/') + 1)))
    const at = opened.get(one.src)
    if (at) one.openedAt = at
    const place = one.kind === 'video' ? places.get(one.src) : undefined
    if (place) {
      one.seconds = place.seconds
      if (place.played_at) (one.played = place.at, (one.playedAt = place.played_at))
    }
    // A picture in a note has no size of its own: its file's, read once (the store names files by their bytes, so it holds).
    if (!one.size && !one.gone) one.size = sizeOfStored(one.src)
    if (one.kind === 'audio' && !one.gone) {
      const seconds = lengthOf(one.src)
      if (seconds) one.seconds = seconds
    }
    // A picture the Mac has not read yet is asked for now, in the background, as search asks: its words are there to be found.
    if (isPicture(one)) wordsOfPicture(one.src)
  }
  // Said with the stamp after this read's own writes: until something it reads is written again, the answer stands.
  library = { at: mediaStamp(), srcs: all.filter((one) => one.how === 'library').map((one) => one.src) }
  media = { at: library.at, all: all.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0)), transcripts }
  return [...media.all]
}
/** The last answer of allMedia, with the stamp (mediaStamp) it holds for, and the recordings' words for Files' search (`indexed`). */
let media: { at: MediaStamp; all: Media[]; transcripts: Map<string, string> } | null = null

/**
 * The library's files (added on purpose or kept in Files), as every window asks for them: on each right-click, and
 * after a file is added, kept or binned. Read again only once the book was written to since: reading means every note body that
 * holds a file (about 100 ms of this thread on a big book), and three windows asking after one write, or a window
 * come back to, asked it again for an answer that could not have changed.
 */
let library: { at: MediaStamp; srcs: string[] } | null = null
const keptFiles = (): string[] => (library && sameStamp(library.at) ? library.srcs : (allMedia(), library!.srcs))

/** The voice notes with their words in and no name of their own yet, newest first, for Settings' “Name 12 recordings…” (long-names.ts). */
export const voicesToName = (): { src: string; name: string; said: string }[] =>
  allMedia().flatMap((one) => {
    const said = one.kind === 'audio' && !one.deck && !one.private && !one.gone && unnamedSound(one.name) && media!.transcripts.get(one.src)
    return said ? [{ src: one.src, name: one.name, said }] : []
  })

const HASHED = /assets\/([a-f0-9]{64})\./
const hashOf = (src: string): string => HASHED.exec(src)?.[1] ?? ''

/** A file's bytes as their hash, read a piece at a time: a 500 MB book never sits in memory. */
const hashFile = (path: string): Promise<string> => new Promise((done, fail) => {
  const hash = createHash('sha256')
  createReadStream(path).on('data', (piece) => hash.update(piece)).on('error', fail).on('end', () => done(hash.digest('hex')))
})

/** The start of a file, enough to tell what it is. */
async function headOf(path: string): Promise<Uint8Array> {
  const file = await open(path, 'r')
  try {
    const head = Buffer.alloc(1024)
    const { bytesRead } = await file.read(head, 0, 1024, 0)
    return head.subarray(0, bytesRead)
  } finally {
    await file.close()
  }
}

/**
 * A picture as a PNG or a JPEG, made by the Mac's own `sips` in a process of its own (the way scenery.ts turns a WebP), never
 * on main's thread: the copy's path, to be removed once used, or null when the Mac cannot read it. A HEIC or TIFF added
 * here (nativeImage, asked before, read neither, so each was kept as an unreadable file with no picture), and a picture
 * copied with "Copy image" (index.ts): qa/main-holds.mjs.
 */
export async function turnedCopy(path: string, bytes: Uint8Array | null, name: string, into: 'jpeg' | 'png' = 'png'): Promise<string | null> {
  if (process.platform !== 'darwin') return null
  const out = join(app.getPath('temp'), `haligtree-turned-${randomUUID()}`)
  const given = path || `${out}${extname(name)}`
  const made = `${out}.${into}`
  try {
    if (!path) await writeFile(given, bytes!)
    await promisify(execFile)('sips', ['-s', 'format', into, given, '--out', made], { timeout: 60_000 })
    return (await stat(made)).size ? made : null
  } catch {
    await rm(made, { force: true })
    return null
  } finally {
    if (!path) await rm(given, { force: true })
  }
}

export type MediaItem = { path?: unknown; name?: unknown; bytes?: unknown; why?: unknown }

/**
 * A picture taken into a note is kept as a smaller WebP copy (index.ts storeImage), so its bytes are not the file's.
 * The file's own hash is written down beside the copy: Media's "Add" with the same file meets the copy, and a note
 * given a picture already added whole takes that file, so one picture is never two in Media.
 */
const SMALLER = 'create table if not exists media_smaller (original text primary key, src text not null)'
export function keptSmaller(original: string, src: string): void {
  const db = database()
  db.exec(SMALLER)
  db.prepare('insert or replace into media_smaller (original, src) values (?, ?)').run(original, src)
}
const smallerOf = (db: DatabaseSync, original: string): string | null => {
  db.exec(SMALLER)
  return (db.prepare('select src from media_smaller where original = ?').get(original) as { src: string } | undefined)?.src ?? null
}
/** The file added to Media with these very bytes, still there (not in the Bin): null when there is none. */
export function keptWhole(hash: string): string | null {
  const db = database()
  db.exec(ADDED)
  return (db.prepare('select src from media_added where src like ? and binned_at is null').get(`%/${hash}.%`) as { src: string } | undefined)?.src ?? null
}

/**
 * Files into Media, as they are: no note, nothing asked. By a path where there
 * is one (a drop from Finder, the picker, Finder's right-click) and by its
 * bytes where a file has none (a drag from another app). The same bytes already
 * here are met, not doubled, under whatever name and ending they came.
 */
export async function addMedia(items: MediaItem[]): Promise<AddResult> {
  const db = database()
  db.exec(ADDED)
  const out: AddResult = { added: [], revived: [], met: [], refused: [] }
  // Whatever is in Media by now, by hash: every note's and every added file's.
  const here = new Set(allMedia().filter((one) => !one.deck).map((one) => hashOf(one.src)))
  const binned = new Map((db.prepare('select src, name from media_added where binned_at is not null').all() as { src: string; name: string }[]).map((one) => [hashOf(one.src), one]))
  const store = assetsDir()
  await mkdir(store, { recursive: true })
  for (const item of items) {
    const path = typeof item?.path === 'string' && item.path ? item.path : ''
    const name = typeof item?.name === 'string' && item.name ? item.name : path ? basename(path) : 'That file'
    const refuse = (why: string): void => void out.refused.push({ name, why })
    let turned: string | null = null
    try {
      if (typeof item?.why === 'string') { refuse(item.why); continue }
      let size0 = path ? await stat(path) : null
      if (size0?.isDirectory()) { refuse('a folder, so pick the files in it'); continue }
      let bytes = !path && item?.bytes instanceof Uint8Array ? item.bytes : null
      if (!path && !bytes) { refuse('it could not be read. Drag it in from Finder instead'); continue }
      // HEIC and TIFF come from the Mac's own apps and no window can draw them: the Mac turns them, a photo into a JPEG
      // and a scan into a PNG (mac-convert.ts), in a program of its own (`sips`), never on this thread, which answers every
      // window. A photo was kept here as a PNG, several times its size, and as a second file beside its pasted copy.
      // One the Mac cannot read either is kept as it came, as a plain file.
      const into = turnsInto(name)
      turned = into ? await turnedCopy(path, bytes, name, into) : null
      const from = turned ?? path
      if (turned) [bytes, size0] = [null, await stat(turned)]
      if ((bytes ? bytes.byteLength : size0!.size) === 0) { refuse('empty'); continue }
      const looked = sniff(bytes ? bytes.subarray(0, 1024) : await headOf(from), turned ?? name)
      const hash = bytes ? createHash('sha256').update(bytes).digest('hex') : await hashFile(from)
      // A picture a note keeps as its smaller WebP copy is this same file: met as that copy, never stored again beside it.
      const smaller = smallerOf(db, hash)
      if (smaller && here.has(hashOf(smaller))) {
        out.met.push({ src: smaller, name, size: bytes ? bytes.byteLength : size0!.size, kind: looked.kind })
        continue
      }
      const file = `${hash}.${looked.end}`
      const src = `haligtree://assets/${file}`
      const destination = join(store, file)
      // Beside it and renamed in, so a half-written file is never read. Already whole in the store: left alone.
      if (!existsSync(destination)) {
        const temporary = `${destination}.${randomUUID()}.tmp`
        await (bytes ? writeFile(temporary, bytes) : copyFile(from, temporary, constants.COPYFILE_FICLONE)).catch(async (error) => {
          await rm(temporary, { force: true })
          throw error
        })
        await rename(temporary, destination)
      }
      if (looked.kind === 'picture' || looked.kind === 'gif') lookAhead(file)
      const size = bytes ? bytes.byteLength : size0!.size
      const taken: Taken = { src, name, size, kind: looked.kind }
      const was = binned.get(hash)
      if (here.has(hash)) out.met.push(taken)
      else if (was) {
        mediaFromBin(was.src)
        out.revived.push({ ...taken, src: was.src, name: was.name })
      } else {
        db.prepare('insert or replace into media_added (src, name, size, added_at, binned_at) values (?, ?, ?, ?, null)').run(src, name, size, new Date().toISOString())
        out.added.push(taken)
      }
      here.add(hash)
      // Added on purpose: whichever way it came before, it is a library file now.
      db.exec(HOW)
      db.prepare("update media_how set how = 'library' where src like ?").run(`%/${hash}.%`)
    } catch (error) {
      refuse(error instanceof Error && 'code' in error && error.code === 'ENOENT' ? 'gone from where it was' : 'it could not be read')
    } finally {
      if (turned) await rm(turned, { force: true })
    }
  }
  if (out.added.length || out.revived.length) changed()
  return out
}
