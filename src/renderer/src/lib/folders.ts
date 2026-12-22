import { useMemo } from 'react'
import { CAPTURES, KEPT_NOTES, call, haligtree, landing, liveAll, liveNow, useLive, type KeptNote, type Landing, type Settings } from '@/lib/haligtree'
import { leaveFading } from '@/lib/room'
import { useKept } from '@/lib/groups'
import { chime } from '@/lib/sound'
import { num } from '../../../main/dates'
import { refuse, toast } from '@/components/haligtree/ui'
import { askTag } from './ask-tag'

/**
 * Folders, one tree for the whole book (src/main/folders.ts): where a thing lives, of any kind. Every way of filing
 * something (a row's menu, right-click, ⌘K, the note's bar, a key, quick capture's `>name`, a drag) ends in `keepIn`,
 * so each says the same notice, plays the same sound and is undone the same way.
 */

/** What a folder holds: notes (gems and questions are notes) and tasks. */
export type FolderKind = 'capture' | 'task'
export type Thing = { type: FolderKind; id: string }
export type Was = Thing & { folder: string | null; status?: string }
/**
 * Which page a folder belongs to: Writing's, the only one since kept things (19 Dec). A gem is a note marked to
 * remember, kept in a Writing folder like any note; Gems is a view of the marks and keeps groups, never folders.
 */
export type Side = 'writing'
export type Folder = {
  id: string; name: string; icon: string | null; color: string | null; parent: string | null; starred: number; archived: number
  side: Side
  notes: number; tasks: number; hidden: number
  /** Frecency: keeps counted, less as they age (folders.ts `listFolders`). */
  used: number
  /** When something was last kept in it (folders.ts `listFolders`): the picker's “Used lately”. */
  lastUsed: string | null
  /** When anything in it last changed. */
  edited: string | null
  /** Its front over its list: a cover picture's address, and its words with link cards (a page's stored shape). */
  cover: string | null
  front: string | null
}
export type FolderItem = { type: FolderKind; id: string; title: string; at: string; archived: number
  /** Private (1): its name blurred until pointed at, in the sidebar's fold as in every list. */
  private?: number
  /** When it was made, and what it is and whose (a page or gem): for its row on a folder's page, drawn as a list's own. */
  made?: string; kind?: string; attribution?: string | null; medium?: string | null }

export const FOLDER_DEPTH = 6

export const folders = {
  list: () => call<Folder[]>('folders'),
  items: (id: string) => call<FolderItem[]>('folders:items', id),
  /** The Anki decks filed here, with how many cards each. */
  decks: (id: string) => call<{ deck: string; cards: number }[]>('folders:decks', id),
  make: (name: string, parent: string | null = null) => call<string>('folders:make', name, parent, 'writing'),
  file: (things: Thing[], folder: string | null) => call<Was[]>('folders:file', things, folder),
  unfile: (was: Was[]) => call<void>('folders:unfile', was),
  of: (table: 'captures' | 'tasks') => call<Record<string, string>>('folders:of', table),
  set: (id: string, patch: { name?: string; icon?: string | null; color?: string | null; starred?: boolean; archived?: boolean; cover?: string | null; front?: string | null }) => call<boolean>('folders:set', id, patch),
  nest: (id: string, parent: string | null) => call<true | string>('folders:nest', id, parent),
  place: (id: string, target: string, after: boolean) => call<{ ids: string[]; parent: string | null } | null>('folders:place', id, target, after),
  arrange: (id: string, was: { ids: string[]; parent: string | null }) => call<boolean>('folders:arrange', id, was),
  remove: (id: string) => call<FolderGone | null>('folders:remove', id),
  /** The passages a folder holds at any depth: asked about before it goes, and binned with it (the Passages folder above all). */
  passages: (id: string) => call<string[]>('folders:passages', id),
  restore: (was: FolderGone) => call<boolean>('folders:restore', was),
  moved: () => call<{ folders: number; things: number } | { failed: string } | null>('folders:moved'),
  offers: () => call<{ id: string; name: string; n: number }[]>('folders:offers'),
  archiveInstead: (id: string) => call<(FolderGone & { things: Thing[] }) | null>('folders:archive-instead', id),
  unarchive: (was: FolderGone & { things: Thing[] }) => call<boolean>('folders:unarchive', was),
  // What a folder offers out of its own notes (main/folder-gems.ts).
  gemIdeas: (id: string) => call<{ by: 'ai' | 'rules'; lines: GemIdea[]; offered: boolean }>('folders:gem-ideas', id),
  gemsOffered: (id: string) => call<boolean>('folders:gems-offered', id),
  gemIdea: (id: string, idea: GemIdea, keep: boolean) => call<string | null>('folders:gem-idea', id, idea, keep),
  gemIdeaUndo: (id: string, line: string) => call<boolean>('folders:gem-idea-undo', id, line),
  writeFrom: (id: string) => call<string | null>('folders:write-from', id)
}
export type { GemIdea, FolderQuote } from '../../../main/folder-gems'
import type { GemIdea, WrittenFrom } from '../../../main/folder-gems'
import type { FolderGone } from '../../../main/folder-gone'

/**
 * "Write from this folder" (its menu, its page): a new page in Writing with the folder's gems and highlights in its
 * margin to quote from (marginalia.tsx `WrittenFrom`); the folder stays a folder, the page in none.
 */
export async function writeFrom(folder: { id: string; name: string }): Promise<void> {
  const id = await folders.writeFrom(folder.id)
  if (!id) return refuse(`${folder.name} is gone, so there is nothing to write from`)
  chime('promote')
  toast(`A note in Writing, with what ${folder.name} keeps beside it to quote from`)
  window.api.openInHome('capture', id)
}

/** "Write from this question" (its row's menu and its page's “⋯”), or from the one clue: the same page, with its clues in its margin. */
export async function writeFromQuestion(question: string, clue?: string): Promise<void> {
  const id = await call<string | null>('questions:write-from', question, clue)
  if (!id) return refuse(clue ? 'That clue is gone, so there is nothing to write from' : 'That question is gone, so there is nothing to write from')
  chime('promote')
  toast(`A note in Writing, with ${clue ? 'the clue' : 'the question’s clues'} beside it to quote from`)
  window.api.openInHome('capture', id)
}

/** What stands beside a page written from a folder, a question or a clue; null for any other page. */
export const writtenFrom = (page: string): Promise<WrittenFrom | null> => call<WrittenFrom | null>('written-from', page)

/**
 * The folders that fit what was typed, best first: a name that starts so, then one with a word that does, then one
 * that holds it, then a path that does; how much each is used (frecency) breaks ties, and orders all of them before
 * anything is typed. The one picker's matching, and quick capture's `>name` (lib/box-tokens.ts).
 */
/** `among`: the ones that may be offered (the rest still name the paths). */
export function matchFolders(all: Folder[], typed: string, among: Folder[] = all): { one: Folder; path: string; fit: number }[] {
  // A dash or _ reads as a space on both sides: ">agentic-work" is the folder "agentic-work" as much as "Agentic work"
  // (the owner, 2 Dec: the box said "no folder matches 'agentic-work'" of a folder of that very name).
  const plain = (words: string): string => words.toLowerCase().replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim()
  const words = plain(typed)
  const fit = (one: Folder, path: string): number => {
    if (!words) return 1
    const named = plain(one.name)
    return named.startsWith(words) ? 4 : named.split(/[\s/·:-]+/).some((word) => word.startsWith(words)) ? 3 : named.includes(words) ? 2 : plain(path).includes(words) ? 1 : 0
  }
  return among.map((one) => { const path = pathOf(all, one.parent).map((up) => up.name).join(' › '); return { one, path, fit: fit(one, path) } })
    .filter((one) => one.fit > 0)
    .sort((a, b) => b.fit - a.fit || b.one.used - a.one.used)
}

/**
 * Every folder in sight, drawn from the first frame from what it last said (as the sidebar's groups are). An archived
 * one (and all inside it) lives only on the Archive page (lib/archive.ts). The book's Passages folder (and all inside
 * it) is in sight only while Writing's menu shows it (`showPassages`): one place, so the sidebar, Writing's page, the
 * folder picker, ⌘K and quick capture's `>name` all hide it alike.
 */
export const useFolders = (_side?: Side): Folder[] => {
  const all = useKept('folders', folders.list, [] as Folder[], [])
  const { id: passages, shown } = usePassages()
  return useMemo(() => {
    const hidden = new Set(passages && !shown ? [passages] : [])
    for (let grew = hidden.size > 0; grew; ) {
      grew = false
      for (const one of all) if (one.parent && hidden.has(one.parent) && !hidden.has(one.id)) (hidden.add(one.id), (grew = true))
    }
    return all.filter((one) => !one.archived && !hidden.has(one.id))
  }, [all, passages, shown])
}
/**
 * The book's Passages folder (main/kept-things.ts `passagesFolder`): the lines kept from notes, PDFs and web pages, a
 * note each, kept by the app. `id` null until the first passage is kept; `shown`, Writing's menu's switch.
 */
export function usePassages(): { id: string | null; shown: boolean } {
  const settings = useLive(haligtree.settings, null as Settings | null)
  return { id: settings?.passagesFolder ?? null, shown: !!settings?.showPassages }
}
/** Writing's menu's switch: the Passages folder shown in Writing, or hidden again. */
export async function showPassages(on: boolean): Promise<void> {
  await haligtree.setSettings({ showPassages: on })
  chime(on ? 'on' : 'off')
  toast(on ? 'Passages shows in Writing' : 'Passages is hidden from Writing', () => void haligtree.setSettings({ showPassages: !on }).then(() => chime('undo')))
}
/** Writing's menus' switch for it ("…" on its page, its space in the sidebar): there once a passage has made the folder. */
export const passagesItem = ({ id, shown }: { id: string | null; shown: boolean }): { label: string; hint: string; run: () => void } | false =>
  !!id && { label: shown ? 'Hide Passages' : 'Show Passages', hint: 'The lines you kept from notes, PDFs and web pages, a note each', run: () => void showPassages(!shown) }
/** Where each note lives (a gem and a question are notes), when it was kept in a folder: its folder's id. */
export const useCaptureFolderOf = (): Record<string, string> => useLive(() => folders.of('captures'), {} as Record<string, string>, [], undefined, 'folders:of:captures')

/** What a folder holds itself, every kind, in sight. */
export const heldIn = (one: Folder): number => one.notes + one.tasks

/** A folder's path, outermost first: "Work / Clients / Acme". */
export function pathOf(all: Folder[], id: string | null): Folder[] {
  const byId = new Map(all.map((one) => [one.id, one]))
  const path: Folder[] = []
  for (let at = id ? byId.get(id) : undefined, steps = 0; at && steps < 12; at = at.parent ? byId.get(at.parent) : undefined, steps++) path.unshift(at)
  return path
}
export const pathSaid = (all: Folder[], id: string | null): string => pathOf(all, id).map((one) => one.name).join(' / ')

/** What these things are, said: "the page", "3 notes", "5 things" when they are of several kinds. */
const said = (things: Thing[]): string => {
  const kinds = { capture: ['the note', 'notes'], task: ['the task', 'tasks'] } as const
  if (things.length === 1) return kinds[things[0].type][0]
  return `${num(things.length)} ${things.every((one) => one.type === things[0].type) ? kinds[things[0].type][1] : 'things'}`
}

/**
 * These things kept in a folder (null: in none), with the notice, sound and Undo every move has. A note from the Inbox
 * leaves it ("out of the Inbox"); taken out of every folder, it stays in Writing, at its top (one kind of note, 18 Dec).
 */
export async function keepIn(things: Thing[], folder: { id: string; name: string } | null, { away = false, titles, box = false, onUndo }: { /** Kept from quick capture as it goes: said in the main window too, where it can be read, with the same Undo. */ away?: boolean; /** Once its Undo has put them back. */ onUndo?: () => void; /** What each is called, by id, as the drop that moves it shows it: its row is drawn in the folder at once. */ titles?: Record<string, string>
  /** Sent from quick capture, whose sound as it sent was this one: one sound, not two. */
  box?: boolean } = {}): Promise<boolean> {
  if (!things.length) return false
  // Tasks live in projects, never in folders (main/folders.ts `fileThings` refuses them): said, not silently dropped.
  if (folder && things.every((one) => one.type === 'task')) return (refuse('Tasks live in projects: use “Move to project…”'), false)
  // Drawn where it goes in this very frame, every list at once; the book catches up behind it (haligtree.ts `landing`).
  // Where it leaves, its row fades as the rows after it close up (room.ts `leaveFading`).
  const lands = landsFor(things, folder?.id ?? null, titles)
  if (lands.length) leaveFading(things.map((one) => one.id))
  const was = await landing(lands, () => folders.file(things, folder?.id ?? null), (was) => was.some((one) => one.folder !== (folder?.id ?? null))).catch((error: unknown) => {
    refuse(`Not moved: ${error instanceof Error ? error.message : String(error)}`)
    return null
  })
  if (!was) return false
  const moved = was.filter((one) => one.folder !== (folder?.id ?? null))
  if (!moved.length) return (refuse(folder ? `Already in “${folder.name}”` : 'Already in no folder'), false)
  const fromInbox = folder && was.some((one) => one.type === 'capture' && one.status === 'open')
  if (!box) chime(folder ? 'gather' : 'separate')
  const text = folder ? `Moved ${said(moved)} into “${folder.name}”${fromInbox ? ', out of the Inbox' : ''}${tasksStay(things)}` : `Took ${said(moved)} out of its folder, to the top of Writing`
  toast(text, () => void folders.unfile(was).then(() => (chime(folder ? 'separate' : 'gather'), onUndo?.())))
  if (away) window.api.sayInHome({ text, unfile: was, undo: [], open: null })
  return true
}

/** A new folder named `name` (in `parent`), and these things kept in it: one step, one notice, one Undo for both. */
export async function keepInNew(things: Thing[], name: string, parent: string | null = null, onUndo?: () => void): Promise<string> {
  const id = await folders.make(name, parent)
  chime('promote')
  if (!things.length) {
    toast(`Made the folder ${name}`, () => void folders.remove(id))
    return id
  }
  // The new folder is drawn with what went into it, at the end of what holds it as main makes it, so nothing leaves its
  // place for a folder not drawn yet.
  const made: Folder = { id, name: name.trim() || 'New folder', icon: null, color: null, parent, side: 'writing', starred: 1, archived: 0, notes: 0, tasks: 0, hidden: 0, used: 0, lastUsed: null, edited: null, cover: null, front: null }
  const lands = landsFor(things, id).map(([by, apply]): Landing => (by === 'folders' ? [by, (list: Folder[]) => (apply as (list: Folder[]) => Folder[])(list.some((one) => one.id === id) ? list : [...list, made])] : [by, apply]))
  if (lands.length) leaveFading(things.map((one) => one.id))
  const was = await landing(lands, () => folders.file(things, id))
  toast(`Moved ${said(was)} into the new folder “${name}”${tasksStay(things)}`, () => void folders.unfile(was).then(() => folders.remove(id)).then(() => onUndo?.()))
  return id
}

/**
 * How a move of these things into folder `to` (null: out of every folder) shows on each list that holds them, for
 * `landing`: where each lives (Writing's and the Inbox's loose rows leave), the folder it leaves, the folder it goes
 * into (its row drawn there, newest first, as main lists them), and both folders' counts. A thing whose name no list
 * has said yet waits for the book, as before, rather than show unnamed.
 */
export function landsFor(things: Thing[], to: string | null, titles: Record<string, string> = {}): Landing[] {
  // Every note lives in captures, a gem and a question too (kept things, 19 Dec): one map says where each is.
  const where = liveNow<Record<string, string>>('folders:of:captures')
  const from = (one: Thing): string | null => where?.[one.id] ?? null
  const rows: FolderItem[] = []
  for (const one of things) {
    if (one.type === 'task' || from(one) === to) continue
    const row = rowOf(one, titles[one.id])
    if (row) rows.push(row)
  }
  if (!rows.length) return []
  const ids = new Set(rows.map((one) => one.id))
  const lands: Landing[] = []
  // A note kept in a folder leaves the Inbox (main sets it 'filed'); taken out of every folder, it stays filed, at
  // Writing's top level: going back to the Inbox is a move of its own.
  const notes = new Set(to ? rows.filter((one) => one.type === 'capture').map((one) => one.id) : [])
  const [was, now] = ['open', 'filed']
  if (notes.size) lands.push([CAPTURES, (list: { id: string; status: string }[]) => list.map((one) => (notes.has(one.id) && one.status === was ? { ...one, status: now } : one))])
  lands.push(['folders:of:captures', (map: Record<string, string> | undefined) => {
    if (!map) return map
    const next = { ...map }
    for (const one of rows) void (to ? (next[one.id] = to) : delete next[one.id])
    return next
  }])
  // Writing's top level (a folder page's "unfiled") holds the loose notes, as main lists it.
  const loose = (one: FolderItem): boolean => one.type === 'capture'
  const left = new Set(rows.map((one) => from(one) ?? 'unfiled'))
  for (const old of left) lands.push([`folders:items:${old}`, (list: FolderItem[] | null) => list && list.filter((one) => !ids.has(one.id))])
  const into = to ?? 'unfiled'
  const coming = to ? rows : rows.filter(loose)
  if (coming.length) lands.push([`folders:items:${into}`, (list: FolderItem[] | null) => list && [...coming.filter((one) => !list.some((there) => there.id === one.id)), ...list].sort((a, b) => (a.at < b.at ? 1 : -1))])
  // Each folder's count, out of one and into the other.
  lands.push(['folders', (list: Folder[]) => list.map((folder) => {
    let next = folder
    for (const one of rows) {
      const by = (folder.id === to ? 1 : 0) - (folder.id === from(one) ? 1 : 0)
      if (by) next = { ...next, notes: Math.max(0, next.notes + by) }
    }
    return next
  })])
  return lands
}

/** What the captures' list says of a note that a folder's row needs. */
type CaptureRow = { id: string; label: string; kind: string; capturedAt: string; editedAt: string | null; archivedAt: string | null; private: number; status: string; pinnedAt: string | null; attribution: string | null }

/** A thing as a folder's list shows it, from what any list last said of it (a folder's, Writing's, the Inbox's) or the drop's own name for it. */
function rowOf(one: Thing, title?: string): FolderItem | null {
  const lists = [...(liveNow<Folder[]>('folders') ?? []).map((folder) => liveNow<FolderItem[] | null>(`folders:items:${folder.id}`)), liveNow<FolderItem[] | null>('folders:items:unfiled')]
  for (const list of lists) {
    const found = list?.find((row) => row.id === one.id)
    if (found) return { ...found, type: one.type }
  }
  // A note, from the captures' list (capture-list.tsx `useCaptures`), as main's folder list names it.
  const note = one.type === 'capture' ? liveAll<CaptureRow[]>(CAPTURES).flat().find((row) => row?.id === one.id) : undefined
  if (note) return { type: 'capture', id: one.id, title: note.label, at: note.editedAt ?? note.capturedAt, made: note.capturedAt, kind: note.kind, archived: note.archivedAt ? 1 : 0, private: note.private }
  // A gem or a question, from Gems' or Questions' list (items-view.tsx), when Writing's has not been read.
  const item = liveAll<KeptNote[]>(KEPT_NOTES).flat().find((row) => row?.id === one.id)
  if (item) return { type: one.type, id: one.id, title: item.title, at: item.updatedAt ?? item.createdAt, made: item.createdAt, kind: item.kind, attribution: item.attribution, medium: item.medium, archived: item.archivedAt ? 1 : 0, private: item.private }
  return title === undefined ? null : { type: one.type, id: one.id, title, at: new Date().toISOString(), archived: 0 }
}

/** Tasks among things put in a folder stay where they are, in Tasks (main skips them): said after the move, so none seems lost. */
const tasksStay = (things: Thing[]): string => {
  const tasks = things.filter((one) => one.type === 'task').length
  return tasks && tasks < things.length ? `. ${tasks === 1 ? 'The task stays' : `The ${num(tasks)} tasks stay`} in Tasks` : ''
}

/** Asks the one folder picker to open for these things (folder-picker.tsx, mounted once in the main window). */
/** The folder picker asked to move a folder into another (the folder's "Move to…"), beside what asked. */
export const askFolderFor = (folder: Folder, at?: Element | null): void => void window.dispatchEvent(new CustomEvent('haligtree:keep-in-folder', { detail: { things: [], moving: folder, at } }))

/** One folder asked for, for something that is not a move (a calendar's notes): `what`, said at the picker's foot. */
export const pickFolder = (what: string, picked: (folder: { id: string; name: string }) => void): void => void window.dispatchEvent(new CustomEvent('haligtree:keep-in-folder', { detail: { things: [], pick: { what, picked } } }))

/** `at`: what it stands beside; left out, what was last pressed (picker-at.tsx `placeFor`). */
/** `name`: typed in its field to start with, so its last row offers that new folder ("app ideas" for #app-idea). */
/** `after`: told once they have moved, and once an Undo has put them back (sorting imports turns its pages by it). */
export const askFolder = (things: Thing[], at?: Element | null, name?: string, after?: { moved: () => void; undone: () => void }): void => void window.dispatchEvent(new CustomEvent('haligtree:keep-in-folder', { detail: { things, at, name, after } }))

/**
 * A tag's name as a folder's, in words: #app-idea is “app ideas”, a name of things made many. One word stays as it is
 * (#cooking, #history, #renaissance), and so does a last word that is never made many that way (#deep-reading, #book-notes).
 */
export const folderNameOf = (tag: string): string => {
  const words = tag.replace(/^#/, '').replace(/[-_/]+/g, ' ').trim()
  return !words.includes(' ') || /(s|y|ing|ism|ics|ure|ance|ence)$/i.test(words) ? words : `${words}s`
}

/**
 * Everything carrying #tag kept in a folder, in one move with one notice and one Undo (`keepIn`): into `folder`, or
 * the folder picker asked, named after the tag. Notes and captures go (out of the Inbox); tasks stay in Tasks and the
 * notice says so; the tag stays on them all. The tag page's "Keep all in a folder…", a folder's "Gather a tag into …"
 * and a tag dropped on a folder in the sidebar all end here (the owner, 28 Nov: "gather items from tags").
 */
export async function gatherTag(tag: string, folder?: { id: string; name: string } | null, at?: Element | null): Promise<void> {
  const things: Thing[] = (await haligtree.tagRead(tag)).flatMap((one) => (FOLDER_KINDS.includes(one.type as FolderKind) ? [{ type: one.type as FolderKind, id: one.id }] : []))
  if (!things.length) return refuse(`Nothing carries #${tag} now`)
  if (folder) return void (await keepIn(things, folder))
  askFolder(things, at, folderNameOf(tag))
}
const FOLDER_KINDS: FolderKind[] = ['capture', 'task']

/** A folder's "Gather a tag into …" (its menu, its page's): which tag is asked, tags offered as you type, then `gatherTag`. */
export const gatherItem = (folder: { id: string; name: string }): { label: string; hint: string; run: () => void } => ({
  // Names the folder: "here" read as no place at all when the menu was opened over a row (the owner, 11 Dec: "gather to where?").
  label: `Gather a tag into “${folder.name}”…`,
  hint: 'Everything carrying it moves in',
  run: () => void askTag(`Gather a tag into “${folder.name}”.`).then((tag) => (tag ? gatherTag(tag, folder) : undefined))
})

/** Finds a folder by its name or a path typed with "/" between levels, any case: quick capture's `>work/clients`. */
export function findFolder(all: Folder[], typed: string): Folder | undefined {
  const parts = typed.split('/').map((one) => one.trim().toLowerCase()).filter(Boolean)
  if (!parts.length) return undefined
  const last = parts.at(-1)!
  return all.find((one) => {
    if (one.name.toLowerCase() !== last) return false
    const path = pathOf(all, one.id).map((at) => at.name.toLowerCase())
    return parts.every((part, at) => path[path.length - parts.length + at] === part)
  }) ?? all.find((one) => one.name.toLowerCase().startsWith(last))
}
