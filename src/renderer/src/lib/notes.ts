import type { Field } from '@/components/capture-kinds/kind-fields'
import { kindOf } from '@/components/capture-kinds/capture-kind-picker'
import { readingNow, readToMe, stopReading } from './read-aloud'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { moveToBin } from './to-bin'
import { askVersions } from './versions-asked'

import { refuse, toast, waiting, quietly, whyFailed } from '@/components/haligtree/ui'
import type { Action } from '@/components/search'
import { chime } from '@/lib/sound'
import { detailsShown, fullWidth, setFullWidth, showDetails } from '@/lib/reading'
import { call, haligtree } from '@/lib/haligtree'
import { useKept } from '@/lib/groups'
import { captureWays, selectionWays } from '@/components/capture-list'
import { makeTask, picked } from '@/lib/tasks'
import { STUDY, clueLine } from '@/lib/one-or-many'
import { askFolder } from '@/lib/folders'
import { dayKey, num } from '../../../main/dates'
import { canSplit, frontPane, usePane } from '@/lib/split'
import { makeQuestions, questionsFit } from '@/components/haligtree/note-questions'
import { addToQuestion } from '@/components/haligtree/questions-view'
import { openApart, openSmall, smallHolds } from '@/lib/apart'
import { windowRow } from '@/lib/window-row'
import { bringBack, bringBackLine } from '@/lib/archive'
import { useMade } from '@/lib/decoded'
import { LOOK_FIELD } from '@/lib/page-look-keys'
import { seenFor } from '@/lib/seen-for'

/**
 * The main process's `notes:` channels, typed, and the actions built on them
 * that every list and properties column shares: a note's picture, your own
 * order, its kind and fields, the archive, its versions, its links, its
 * files, its own window, and the day's page.
 */

export type NoteTable = 'captures' | 'nuggets'
/** Every kind of writing an editor saves (src/main/saved-words.ts PLACES): a note, a day's page, a week's or month's, a task's description. */
export type WordsTable = NoteTable | 'day' | 'period' | 'tasks'
export type GraphNode = { type: string; id: string; title: string; private: number }
export type MapNode = {
  type: string; id: string; title: string; kind: string; links: number
  /** Its main tag, and that tag's colour on the map: the Tags page's, else one no other tag there has. */
  tag?: string; tint?: string
  /** With no tag, the top folder it is kept in, whose colour it wears then (main/book-map.ts). */
  folder?: string
  /** The first picture in it, and every one (for "Pictures as dots"). */
  picture?: string
  pictures?: string[]
  /** All its tags, for "Tags as dots" and the Map's colour groups. */
  tags?: string[]
  /** A picture's dot: the note it is in, opened when it is clicked. */
  from?: string
  /** Who it is from and the people it names as links, and the work it is from, for "Sources and people" (map-look.ts). */
  people?: string[]
  works?: string[]
  /** When it was caught (a gem: when its note was), for the Map's replay. */
  at?: string
}
/** Two linked notes, how many times either links to the other, and which way (1: first to second, 2: back, 3: both). */
export type MapEdge = [string, string, number?, number?]
export type NoteMap = { nodes: MapNode[]; edges: MapEdge[]; alone: number; /** The notes left off for having no links. */ lonely?: MapNode[] }
export type Version = { id: number; savedAt: string; size: number }
export type DayEntry = { type: string; id: string; title: string; kind?: string; status?: string; private: number; /** When it happened that day; a dated task's time. */ at?: string | null; allDay?: number }
export type Day = { day: string; exists: boolean; body: unknown; reviewed: boolean; captured: (DayEntry & { /** 1 for one of the notes you added (main/counts.ts `ADDED_NOTE`): not one binned since, brought in by an import or made a task. */ added: number })[]; resolved: DayEntry[]; studied: DayEntry[]; done: DayEntry[]; /** Tasks planned for or due by the day. */ dated?: DayEntry[] }

export const notes = {
  thumbs: () => call<Record<string, string>>('notes:thumbs'),
  thumb: (src: string, height?: number) => call<string>('notes:thumb', src, height),
  glance: (table: NoteTable) => call<Record<string, string>>('notes:glance', table),
  order: (list: string) => call<string[]>('notes:order', list),
  setOrder: (list: string, ids: string[]) => call('notes:order:set', list, ids),
  fields: (table: NoteTable, id: string) => call<Record<string, string | number>>('notes:fields', table, id),
  tags: (table: NoteTable, id: string) => call<string[]>('notes:tags', table, id),
  /** `keep` holds an empty value as a property with nothing in it yet; otherwise empty takes it off. */
  setField: (table: NoteTable, id: string, key: string, value: string | number | boolean | string[] | null, keep?: boolean) => call('notes:fields:set', table, id, key, value, keep),
  renameField: (table: NoteTable, id: string, from: string, to: string) => call<boolean>('notes:fields:rename', table, id, from, to),
  /** Every property name in use, and its type once one was given. */
  propNames: () => call<{ name: string; type: string | null; options: string[] }[]>('props:names'),
  setPropType: (name: string, type: string | null, options?: string[]) => call<boolean>('props:type', name, type, options),
  /** The tags given properties of their own: super tags made by you. */
  tagFields: () => call<Record<string, Field[]>>('tags:fields'),
  setTagFields: (tag: string, fields: Field[]) => call<boolean>('tags:fields:set', tag, fields),
  versions: (id: string) => call<Version[]>('notes:versions', id),
  version: (id: number) => call<unknown>('notes:version', id),
  restore: (table: WordsTable, id: string, version: number) => call<number | null>('notes:version:restore', table, id, version),
  /** Words that could not land, kept as a version: its id, for a Restore. */
  keep: (table: WordsTable, id: string, body: unknown) => call<number>('notes:version:keep', table, id, body),
  /** A note's words as stored now, without counting as an open. */
  body: (table: WordsTable, id: string) => call<unknown>('notes:body', table, id),
  /** Whether a note's stored words are still these, as kept (lib/same-words.ts): asked before reading them back. */
  still: (table: WordsTable, id: string, kept: Uint8Array) => call<boolean>('notes:still', table, id, kept),
  graph: (id: string) => call<{ out: GraphNode[]; in: GraphNode[] }>('notes:graph', id),
  /** Every note with a link, each pair of linked notes once, and how many notes have none. */
  map: () => call<NoteMap>('notes:graph:all'),
  day: (day: string) => call<Day>('notes:day', day),
  /** Its words say what they were made from (`base`, or an editor's `words` and `wordsBase`): src/main/saved-words.ts. */
  saveDay: (day: string, patch: { body?: unknown; base?: unknown; words?: Uint8Array; wordsBase?: Uint8Array; reviewed?: boolean }) =>
    call<true | { conflict: true; body: unknown }>('notes:day:save', day, patch)
}

/** A day as the database files it: the local calendar's date. */
export const dayOf = (date = new Date()): string => dayKey(date)

// --- pictures in lists, shared by every row: one read, not one per row

let thumbs: Record<string, string> = {}
let showThumbs = true
// Read once yet: until then a row cannot say whether it has a picture.
let thumbsIn = false
const listeners = new Set<() => void>()
let started = false
const loadThumbs = (): void =>
  void Promise.all([notes.thumbs(), haligtree.settings()]).then(([found, settings]) => {
    thumbs = found
    thumbsIn = true
    showThumbs = (settings as { thumbnails?: boolean }).thumbnails !== false
    listeners.forEach((listen) => listen())
  })
const subscribe = (listen: () => void): (() => void) => {
  if (!started) {
    started = true
    loadThumbs()
    window.api.captures.onChange(loadThumbs)
  }
  listeners.add(listen)
  return () => void listeners.delete(listen)
}
/** Whether the pictures have been read in this window: a page waits for it, so a picture never arrives after its row. */
export const thumbsRead = (): boolean => thumbsIn
/** The same, as a hook that draws again once they are read (asked for, it starts the read). */
export const useThumbsRead = (): boolean => useSyncExternalStore(subscribe, () => thumbsIn)
/** Whether a note has a picture of its own to show (read once the pictures are read: useThumbsRead). */
export const hasThumb = (id: string): boolean => showThumbs && !!thumbs[id]
/** The first picture in a note, or nothing; nothing too when the setting is off. */
export const useThumb = (id: string): string | undefined =>
  useSyncExternalStore(subscribe, () => (showThumbs ? thumbs[id] : undefined))

// Each picture made small once, by the main process, then kept here.
const small = new Map<string, Promise<string>>()
export const smallPicture = (src: string, large = false): Promise<string> => {
  const key = `${large}:${src}`
  let made = small.get(key)
  if (!made) small.set(key, (made = notes.thumb(src, large ? 320 : 96).then((url) => (smallNow.set(key, url), url))))
  return made
}
/** Each small copy once made, at hand without waiting a turn for its promise. */
const smallNow = new Map<string, string>()
/**
 * A picture made small for a row, in the row's first frame: made and decoded before its page first paints (150 ms at
 * most), and at once in every row after (lib/decoded.ts `useMade`). Null while it is not ready yet; '' when it cannot
 * be shown. Asked for as a row first drew and then faded in, every picture came two to four frames after its row.
 */
export const useSmallPicture = (src: string | null | undefined, large = false): string | null | undefined =>
  useMade(src ? `${large}:${src}` : null, () => smallPicture(src!, large), () => smallNow.get(`${large}:${src}`))

// --- your own order

/**
 * A list's own order, the one you drag rows into. Rows never placed come
 * first, newest at the top, so something new is never lost at the bottom.
 */
export function useOwnOrder(list: string): {
  /** Every row and group (`g:id`) placed, in order. */
  order: string[]
  compare: (a: string, b: string) => number
  /**
   * Move a row to just before (or after) another, among every row in `all`.
   * `shown`: the ids as on screen, passed when the list is sorted some other way.
   * `unsort`: given when the move switched the list to your own order; Undo puts the old sort back too.
   */
  move: (all: string[], id: string, target: string, after: boolean, quiet?: boolean, shown?: string[], unsort?: () => void) => void
} {
  // Kept by name, as the list's groups are (useGroups): read by an arrow made on each visit, it started every landing
  // on no order, so a group's notes were drawn newest first for a frame, then jumped to where you put them.
  const order = useKept('order', () => notes.order(list), [] as string[], [list])
  const rank = new Map(order.map((id, at) => [id, at]))
  const compare = (a: string, b: string): number => (rank.get(a) ?? -1) - (rank.get(b) ?? -1)
  const move = (all: string[], id: string, target: string, after: boolean, quiet = false, shown?: string[], unsort?: () => void): void => {
    if (id === target) return
    // Dragged while sorted some other way, the rows start from where you see
    // them (the rest after), not from an order you cannot see.
    const seen = new Set(shown)
    const start = shown ? [...shown, ...all.filter((one) => !seen.has(one)).sort(compare)] : [...all].sort(compare)
    const next = start.filter((one) => one !== id)
    const at = next.indexOf(target)
    if (at < 0) return
    next.splice(after ? at + 1 : at, 0, id)
    const was = order
    chime('shift')
    void notes.setOrder(list, next).then(() => {
      // A list that was sorted some other way says so, even from the keyboard, so its label never lies. Said as what was
      // done, so it is still true with another order picked while it is up (22 Dec).
      if (unsort) toast('Moved, into your own order', () => (unsort(), void notes.setOrder(list, was)))
      // A drop says so, as a drop in Writing does (“Moved”), with its Undo; a key's step is quick to step back.
      else if (!quiet) toast('Moved', () => void notes.setOrder(list, was))
    })
  }
  return { order, compare, move }
}

// --- where a note is in its life, which decides what its menus offer

/**
 * A note's stage, which every menu of it reads to offer only what fits (the owner, 19 Dec: "inbox items should not get
 * the options meant for permanent notes", "why am i getting such options on an archived item?"): unsorted in the Inbox
 * (what it is, where it goes); kept (everything); put away, archived or in the Bin (brought back, binned, read).
 */
export type NoteStage = 'inbox' | 'kept' | 'away'
export const stageOf = ({ status, archivedAt }: { status?: string | null; archivedAt?: string | null }): NoteStage =>
  archivedAt || status === 'discarded' ? 'away' : status === 'open' ? 'inbox' : 'kept'

// --- the note open now, for ⌘K to act on

export type OpenNote = { table: NoteTable; type: string; id: string; kind: string; archived: boolean; /** A capture's: in the Inbox still (open), or where it went. */ status?: string }
// One for each pane of a split page ('' outside the panes): ⌘K acts on the front pane's.
const opened = new Map<string, OpenNote>()
const currentNote = (): OpenNote | null => opened.get(frontPane() ?? '') ?? (frontPane() ? null : (opened.get('') ?? null))
/** The note open in a pane ('' outside the panes). */
export const openNoteIn = (pane: string): OpenNote | null => opened.get(pane) ?? null
/** How long a note is open in front of you before the day counts as one you went back to it. */
const STAYS = 10_000
/** Said by whichever view has a note open, for as long as it is open. */
export function useOpenNote(note: OpenNote | null): void {
  const pane = usePane() ?? ''
  useEffect(() => {
    if (note) opened.set(pane, note)
    else opened.delete(pane)
    window.dispatchEvent(new Event('haligtree:note-open'))
    // Home's "Jump back in" reads these.
    if (note) void call('home:opened', note.type, note.id)
    return () => void (opened.get(pane) === note && (opened.delete(pane), window.dispatchEvent(new Event('haligtree:note-open'))))
  }, [note?.id, note?.kind, note?.archived, note?.status]) // eslint-disable-line react-hooks/exhaustive-deps
  // Opened, looked at and left is no return to a note (the owner, 22 Dec: "i dont want me cycling through notes to count").
  const id = note?.id
  useEffect(() => (id ? seenFor(STAYS, () => void call('home:stayed', id)) : undefined), [id])
}

// --- a note's lock: read only until it is unlocked, kept with the note (its hidden `_locked` property), so it is locked
// in every window it opens in: its page, a split, the side pane, a peek, quick capture.

// As each open note's lock was last read (page-looks.tsx `useNoteLocked`), for ⌘K, which is drawn from what it knows now.
const locks = new Map<string, boolean>()
/** Whether a note open now is locked, as last read. */
export const noteLocked = (table: NoteTable, id: string): boolean => !!locks.get(`${table}:${id}`)
/** Said by `useNoteLocked` each time a note's lock is read. */
export const heardLock = (table: NoteTable, id: string, on: boolean): void => void locks.set(`${table}:${id}`, on)
/**
 * The note locked or unlocked, said with its Undo. `sound` false where the row that asked plays its own (⌘K's cue);
 * `said` false for a switch, which shows the change itself.
 */
export function setNoteLock(table: NoteTable, id: string, on: boolean, { sound = true, said = true }: { sound?: boolean; said?: boolean } = {}): Promise<void> {
  if (sound) chime(on ? 'on' : 'off')
  heardLock(table, id, on)
  const write = (to: boolean): Promise<unknown> => notes.setField(table, id, LOOK_FIELD.locked, to || null)
  return write(on).then(() => void (said && toast(on ? 'Note locked: read only' : 'Note unlocked', () => void write(!on).then(() => (heardLock(table, id, !on), chime('undo')))))).catch((error: unknown) => (heardLock(table, id, !on), refuse(`Could not ${on ? 'lock' : 'unlock'} the note: ${whyFailed(error)}`)))
}
/** Several notes locked or unlocked at once, from a list's right-click: one notice for all, with one Undo. */
export async function lockMany(table: NoteTable, ids: string[], on: boolean): Promise<void> {
  if (ids.length === 1) return setNoteLock(table, ids[0], on)
  const write = (to: boolean): Promise<unknown> => Promise.all(ids.map((id) => (heardLock(table, id, to), notes.setField(table, id, LOOK_FIELD.locked, to || null))))
  chime(on ? 'on' : 'off')
  await write(on)
  toast(on ? `${num(ids.length)} locked: read only` : `${num(ids.length)} unlocked`, () => void write(!on).then(() => chime('undo')))
}
/**
 * What a locked note says to anything that would change it (a key, a paste, a drop, a field beside it): once for a run
 * of tries, with the way to unlock it. A word typed is one notice, not one per letter; a pause of a few seconds between
 * tries is a new try, said again.
 */
let lockSaidAt = -Infinity
export function lockedNotice(unlock: () => void): void {
  readOnlyNotice('This note is locked', { label: 'Unlock', key: 'U', run: unlock })
}
/** Said once for a run of tries on words that cannot be changed: a locked note, an older version being read. */
export function readOnlyNotice(words: string, action?: { label: string; key: string; run: () => void }): void {
  const now = performance.now()
  const quiet = now - lockSaidAt > 4000
  lockSaidAt = now
  if (quiet) toast(words, undefined, 'info', action)
}
/** The note `table`/`id` says it is locked and refuses, when it is: true when refused. For a change from outside its words. */
export function refuseLocked(table: NoteTable, id: string, locked = noteLocked(table, id)): boolean {
  if (locked) lockedNotice(() => void setNoteLock(table, id, false))
  return locked
}
/** As `refuseLocked`, for a note not open here: its lock read from the book first. */
export const refuseIfLocked = (table: NoteTable, id: string): Promise<boolean> =>
  notes.fields(table, id).then((fields) => refuseLocked(table, id, !!fields[LOOK_FIELD.locked]), () => false)
/** A key that would write: a letter, ⏎, ⌫ or ⌦, without ⌘ or ⌃. */
export const writesKey = (event: { key: string; metaKey: boolean; ctrlKey: boolean }): boolean =>
  !event.metaKey && !event.ctrlKey && (event.key.length === 1 || event.key === 'Backspace' || event.key === 'Delete' || event.key === 'Enter')
/** ⌘K's row for a note's lock, the same words wherever it is offered. */
export const lockRow = (on: boolean, set: (on: boolean) => void): Action => ({
  label: on ? 'Unlock this note' : 'Lock this note', hint: on ? 'You can write in it again' : 'Read only until you unlock it', words: 'read only lock unlock protect freeze', cue: on ? 'off' : 'on', run: () => set(!on)
})

// Pages open over a list that are not notes (a task's): ⌘K does not act on them, but the list's hint steps aside for them too.
let over = 0
/** Said by a page that opens over a list, for as long as it is open. */
export function useOpenOver(): void {
  useEffect(() => {
    over += 1
    window.dispatchEvent(new Event('haligtree:note-open'))
    return () => void ((over -= 1), window.dispatchEvent(new Event('haligtree:note-open')))
  }, [])
}

/** Whether any pane has a note or a task open now: a list's hint is about the list, not the page over it (box-parity, 13 Dec: the Inbox's line under a task's page). */
export function useAnyNoteOpen(): boolean {
  const [open, setOpen] = useState(() => opened.size + over > 0)
  useEffect(() => {
    const read = (): void => setOpen(opened.size + over > 0)
    read()
    window.addEventListener('haligtree:note-open', read)
    return () => window.removeEventListener('haligtree:note-open', read)
  }, [])
  return open
}

// --- the actions, each with its sound and its way back

/** Ask for a kind, in the small list the Kind picker has. Null if let go. */
const pickKind = (current: string, id: string): Promise<string | null> =>
  new Promise((answer) => void window.dispatchEvent(new CustomEvent('haligtree:pick-kind', { detail: { current, id, answer } })))

/** A new kind for a note: every property it has stays, and the new kind's own are offered. Undoable. */
export async function changeKind(table: NoteTable, id: string, from: string, to?: string): Promise<void> {
  const kind = to ?? (await pickKind(from, id))
  if (!kind || kind === from) return
  // A note picked to be a task is made one, as "Make it a task" makes it, with its notice and Undo: a task is kept in
  // Tasks, never left in the Inbox as a note of the task kind (the owner, 19 Dec: "not even sure why i tasks in inbox").
  if (kind === 'todo' && table === 'captures') return void (await makeTask({ capture: id }))
  // A note picked to be a question goes to Questions, as one made a task goes to Tasks, with the same notice and Undo:
  // a question is held in its own section, never in the Inbox or Writing's tree (the owner, 20 Dec).
  if (kind === 'question' && table === 'captures') return askQuestion(id)
  const was = await call<{ kind: string; fields: string | null; body?: string | null } | null>('notes:kind', table, id, kind)
  if (!was) return refuse('That note no longer exists, so its kind was not changed')
  chime('retag')
  const undo = (): void => void call('notes:kind:undo', table, id, was)
  // A question leaves Questions for where it stood before: said, with the way to it, as one going there is (`askQuestion`).
  if (from === 'question') toast(`Now a ${kindOf(kind).label.toLowerCase()}`, undo, 'success', { label: 'Open', key: 'O', run: () => window.api.openInHome('capture', id) }, { type: 'capture', id })
  else quietly(undo)
}

/** A note made a question, said as a note made a task is: “Now a question”, with Open and Undo. */
async function askQuestion(id: string): Promise<void> {
  const question = await haligtree.newQuestion('', id)
  if (!question) return refuse('That note is already a question, or in the Bin')
  chime('hold')
  toast('Now a question', () => void haligtree.dropQuestion(question).then(() => chime('undo')), 'success', { label: 'Open', key: 'O', run: () => window.api.openInHome('question', question) }, { type: 'question', id: question })
}

/**
 * What a note can be made by kind, by name, whichever it is not: "Make it a note", "Make it a quote", "Make it a term"
 * (named as the Kind picker names them), one name in ⌘K and in every menu's “Make it”, where it reads "A quote". A link
 * is picked in its details' Kind (the owner, 19 Dec: a kind picker beside a submenu of what it becomes were two places).
 */
export const kindLines = (table: NoteTable, id: string, kind: string): { label: string; hint: string; run: () => void }[] =>
  ([['note', 'Your own words'], ['todo', 'A task linked to it; from the Inbox it becomes the task'], ['quote', 'Someone’s words, kept exact'], ['word', 'Its first line the term, its meaning in Properties'],
    ['link', 'Kept as a card, its address in Properties'],
    // A question goes to Questions, its own section, as a task goes to Tasks (the owner, 20 Dec).
    ...(table === 'captures' ? [['question', 'Held in Questions; its first line asks, the notes it links to are its clues']] as const : [])] as const)
    .filter(([one]) => one !== kind).map(([one, hint]) => ({ label: `Make it a ${kindOf(one).label.toLowerCase()}`, hint, run: () => void changeKind(table, id, kind, one) }))

/**
 * Several notes given one kind, as “Kind ›” does for several picked: each changed as one is, with one notice and one
 * Undo for them all. Task is made by its own way (capture-list.tsx `kindItem`), never here.
 */
export async function changeKinds(table: NoteTable, these: { id: string; kind: string }[], to: string): Promise<void> {
  const changing = these.filter((one) => one.kind !== to)
  if (!changing.length) return refuse(`All of them are ${kindOf(to).many.toLowerCase()} already`)
  const was = await Promise.all(changing.map((one) => call<{ kind: string; fields: string | null; body?: string | null } | null>('notes:kind', table, one.id, to)))
  const done = changing.flatMap((one, at) => (was[at] ? [{ id: one.id, was: was[at] }] : []))
  if (!done.length) return refuse('Those notes no longer exist, so no kind was changed')
  chime('retag')
  toast(`Made ${num(done.length)} ${(done.length === 1 ? kindOf(to).label : kindOf(to).many).toLowerCase()}`, () => void Promise.all(done.map((one) => call('notes:kind:undo', table, one.id, one.was))).then(() => chime('undo')))
}

/**
 * A term's meaning written in its "Meaning or answer" property, where a kind's facts live, never into its words, which
 * are the person's own (the owner, 19 Dec): the dictionary's offer taken, or a meaning asked for. Only where it has none yet. `said`: its notice, with Undo; left out, quietly undoable; null, written with a note just
 * made, whose own Undo takes it all. False when nothing was written.
 */
export async function writeMeaning(id: string, meaning: string, said?: string | null): Promise<boolean> {
  const done = await call<{ was: string | null } | null>('term:meaning', id, meaning)
  if (!done) return false
  const undo = (): void => void call('term:meaning:undo', id, done.was).then(() => chime('undo'))
  if (said) toast(said, undo)
  else if (said === undefined) quietly(undo)
  return true
}

/** Out of sight, not deleted; or back again. Undoable. */
export async function archive(table: NoteTable, ids: string[], on: boolean, quiet = false, onUndo?: () => void): Promise<void> {
  // Back out of it is “Bring back”, the Archive's own: where each came from, its folder with it, never left in a folder
  // still archived and so seen nowhere.
  if (!on) return bringBack(ids.map((id) => ({ kind: 'thing' as const, table, id })), ids.length === 1 ? 'this note' : `${num(ids.length)} things, each where it came from`, { quiet, onUndo })
  await call('notes:archive', table, ids, on)
  if (quiet) return
  chime(on ? 'shelve' : 'unshelve')
  const many = ids.length > 1 ? ` ${num(ids.length)}` : ''
  // `onUndo`: what the place it was done from puts back as well (a pass steps back to it).
  // Out of sight everywhere but the Archive page, where it is brought back (archive-view.tsx).
  toast(on ? `Archived${many}: only in Archive now` : `Back from the archive${many}`, () => void archive(table, ids, !on, true).then(() => onUndo?.()), 'success', on ? { label: 'Open Archive', key: 'V', run: () => window.api.openInHome('view', 'archived') } : undefined)
}

/**
 * Into Favorites or out of them, one or several at once (a menu built by lib/one-or-many.ts says which): one sound and,
 * for several, one notice with one Undo. One keeps the quiet Undo ui.tsx `pin` gives it.
 */
export async function pinMany(table: 'captures' | 'nuggets', ids: string[], on: boolean): Promise<void> {
  await Promise.all(ids.map((id) => haligtree.pin(table, id, on)))
  chime(on ? 'pin' : 'unpin')
  const undo = (): void => void Promise.all(ids.map((id) => haligtree.pin(table, id, !on))).then(() => chime('undo'))
  if (ids.length === 1) return void (on || quietly(undo))
  toast(on ? `${num(ids.length)} added to Favorites` : `${num(ids.length)} taken out of Favorites`, undo)
}

/** Private or not, one or several at once: one sound and one Undo. */
export async function privateMany(table: 'captures' | 'nuggets' | 'tasks', ids: string[], on: boolean): Promise<void> {
  await Promise.all(ids.map((id) => haligtree.setPrivate(table, id, on, true)))
  chime(on ? 'on' : 'off')
  // One: the blur comes or goes in front of you, so no notice; ⌘Z takes it back, as the box's “Private” does.
  if (ids.length === 1) return quietly(() => void haligtree.setPrivate(table, ids[0], !on, true).then(() => chime('undo')))
  toast(on ? `${num(ids.length)} made private` : `${num(ids.length)} no longer private`, () => void Promise.all(ids.map((id) => haligtree.setPrivate(table, id, !on, true))).then(() => chime('undo')))
}

/** Every picture and file in these notes (or every note), under its own name, to a folder. */
export async function saveAttachments(list?: { table: NoteTable; id: string }[]): Promise<void> {
  const done = await waiting('Saving files…', 'working', call<{ saved: number; total: number } | { stopped: true } | 0 | null>('notes:attachments', list), 'attachments')
  if (done === null) return
  // “Stop”: what it had saved is taken away again (main/notes.ts).
  if (done && 'stopped' in done) return toast('Stopped: no files were saved', undefined, 'info')
  if (!done) return refuse(list ? 'No pictures or files in this note' : 'No pictures or files anywhere yet')
  const { saved, total } = done
  if (!saved) return refuse(`Could not save ${total === 1 ? 'the file' : `any of the ${num(total)} files`}. Pick a folder you can write to and try again`, 'error')
  chime('saved')
  toast(`Saved ${saved < total ? `${saved} of ${total}` : saved} ${total === 1 ? 'file' : 'files'}, under their own names`)
}

/**
 * A note and the notes it links to (two steps out) as a small website: a
 * folder of web pages, picked where to go, then shown in Finder. A private
 * note is never published.
 */
export async function publishSite(id: string): Promise<void> {
  const parent = await call<string | null>('site:pick')
  if (!parent) return
  const made = await waiting('Publishing…', 'working', call<{ index: string; pages: number } | { failed: string } | 'private' | 'gone'>('site:publish', id, parent), 'site')
  if (made === 'private') return refuse('A private note is never published. Make it not private first.')
  if (made === 'gone' || !made) return refuse('This note is in the Bin or no longer there, so there is nothing to publish.')
  if ('failed' in made) return refuse(`${made.failed}. Pick another folder and try again.`, 'error')
  chime('saved')
  toast(`Published ${made.pages === 1 ? 'it as a web page' : `it and ${num(made.pages - 1)} linked ${made.pages === 2 ? 'note' : 'notes'} as a website`}: open index.html in any browser`)
}

/** Go to today's page, in the main window. */
const openToday = (): void => {
  chime('day')
  window.api.openInHome('view', 'day')
}

/** The page in front: its pane's, or the window's only one. */
const frontEditor = (): HTMLElement | null => (frontPane() ? document.querySelector(`[data-pane="${frontPane()}"]`)?.querySelector<HTMLElement>('.tiptap.ProseMirror') : null) ?? document.querySelector<HTMLElement>('.tiptap.ProseMirror')
/** "Read it to me", for ⌘K and a note's "…": the page in front, aloud. */
export const readFront = (): void => {
  const editor = frontEditor()
  if (editor) void readToMe(editor)
}

/**
 * What ⌘K offers for the note open now, and the day's page always: the same
 * in the box and the main window. The main window lists the page with its
 * sections already, so it passes `day: false`.
 */
export function noteActions({ day = true }: { day?: boolean } = {}): Action[] {
  const note = currentNote()
  const page: Action[] = day ? [{ label: 'Journal', hint: 'Today\'s writing, then its tasks', cue: null, run: openToday }] : []
  const all: Action = { label: 'Save all attachments', hint: 'Every picture and file, to a folder', cue: null, run: () => void saveAttachments() }
  // Notion's switch, for every page: the words in a reading column, or across the window.
  const width: Action = fullWidth()
    ? { label: 'Contained width', hint: 'The words in a reading column', cue: null, run: () => setFullWidth(false) }
    : { label: 'Full width', hint: 'The words across the whole window', cue: null, run: () => setFullWidth(true) }
  // The page in front, read aloud by the Mac's voice, a word lit at a time; the same line stops it.
  const read: Action[] = frontEditor()?.textContent?.trim()
    ? [readingNow() ? { label: 'Stop reading', hint: 'The voice stops where it is', keys: 'Esc', cue: null, run: stopReading } : { label: 'Read it to me', hint: 'Aloud, in your Mac\'s voice', cue: null, run: readFront }]
    : []
  // A capture's ways out, every one, from the list its details and its right-click menu draw from (capture-list.tsx),
  // each with its key: for the capture open now, or with none open the one the keys are on in the Inbox; with
  // several picked, the selection's, taken by the list that holds them as its own keys take them.
  // Put away (archived), the note open now is offered its way back, the Bin and reading it, as its “…” offers (`stageOf`).
  const stage = note && stageOf({ status: note.type === 'capture' ? note.status ?? 'open' : null, archivedAt: note.archived ? 'archived' : null })
  const lit = note?.type === 'capture' ? (stage === 'away' ? null : { id: note.id, kind: note.kind, status: note.status ?? 'open' }) : note ? null : picked.lit
  const ways: Action[] = picked.inbox.length > 1
    ? selectionWays(picked.inbox).map((way) => ({ label: way.label, hint: 'Every selected capture still in the Inbox', keys: way.keys, cue: null, own: true, run: () => void window.dispatchEvent(new CustomEvent('haligtree:exit-picked', { detail: way.id })) }))
    : lit ? captureWays(lit)
      .map((way) => ({ label: way.label, hint: way.hint ?? (note ? 'This note' : 'The highlighted capture'), keys: way.keys, cue: null, own: true, run: way.run }))
    : []
  if (!note) return [...page, ...ways, ...read, width, all]
  if (stage === 'away') return [
    ...page,
    ...([
      { ...bringBackLine(note.table, note.id), cue: null },
      { label: 'Move to the Bin', hint: 'This note', cue: null, run: () => void moveToBin([{ type: note.type, id: note.id, status: note.status }]) },
      windowRow(() => openApart(note.type, note.id), smallHolds(note.type) ? () => openSmall(note.type, note.id) : null, { hint: smallHolds(note.type) ? 'This note, in its own window or a small one' : 'This note, in its own window', ...(canSplit() ? { keys: '⌘O' } : {}), cue: null }),
      ...read,
      { label: detailsShown(frontPane()) ? "Hide this note's details" : "Show this note's details", cue: null, run: () => showDetails(!detailsShown(frontPane()), frontPane()) }
    ] as (Action | false)[]).filter((one): one is Action => !!one).map((one) => ({ ...one, own: true })),
    width,
    all
  ]
  // A capture still in the Inbox is not settled: ⌘K offers it what its menus do, never the lock, a window of its own or
  // its files sent out, which are for kept notes (the owner, 19 Dec). A lock it already carries can still come off.
  const kept = !(note.type === 'capture' && (note.status ?? 'open') === 'open')
  const locked = noteLocked(note.table, note.id)
  // Marked as this note's own, so search ranks them above going somewhere.
  return [
    ...page,
    ...([
      ...ways,
      // Its row in the list beside it (lib/show-in-list.ts), as the note's ⋯ menu and ⌥⌘L have it.
      { label: 'Show in list', hint: 'Its row in the list, found and lit', keys: '⌥⌘L', cue: null, run: () => void window.dispatchEvent(new Event('haligtree:show-in-list')) },
      // A note's kind (a gem's too), by name, as its menu's “Kind ›” has it: Task among them.
      ...(note.type === 'capture' ? kindLines(note.table, note.id, note.kind ?? 'note').map((one) => ({ ...one, cue: null })) : []),
      // Under a question it helps answer, as its menus' “Study and questions” has it; an Inbox note's ways above have it.
      ...(note.type === 'capture' && note.status === 'filed' ? [{ ...clueLine(1, () => void addToQuestion(note.id, undefined, { kept: true })), cue: null }] : []),
      // Into a folder or Writing's top, through the folder picker (the main window's; an Inbox note's ways above have
      // their own “Move to folder in Writing…”).
      !day && kept && note.type === 'capture' && { label: 'Move to…', hint: 'This note, to a folder or Writing’s top', keys: '⇧⌘M', cue: null, run: () => askFolder([{ type: 'capture', id: note.id }]) },
      // Archive is for kept notes that have served their turn, never an Inbox note's way out (the owner, 19 Dec).
      kept && { label: 'Archive this note', hint: 'Out of sight, back any time', cue: null, run: () => void archive(note.table, [note.id], true) },
      // A capture's Bin is among its ways out, above.
      ...(ways.some((way) => way.label === 'Move to the Bin') ? [] : [{ label: 'Move to the Bin', hint: 'This note', cue: null, run: () => void moveToBin([{ type: note.type, id: note.id }]) }]),
      kept && windowRow(() => openApart(note.type, note.id), smallHolds(note.type) ? () => openSmall(note.type, note.id) : null, { hint: smallHolds(note.type) ? 'This note, in its own window or a small one' : 'This note, in its own window', ...(canSplit() ? { keys: '⌘O' } : {}), cue: null }),
      // A note of Writing's only, as its own “Writing tools” offer it (writer-tools.tsx `writerMenu`): ⌘K offers only what the note's menus do.
      ...(note.type === 'capture' && note.status === 'filed' ? [{ label: 'Set a word aim', hint: 'For this note: 800 words, or 800 by Friday', cue: null, run: () => void window.dispatchEvent(new CustomEvent('haligtree:aim')) }] : []),
      // Drafted from the note's own words, kept or dropped beside it (note-questions.tsx).
      ...(questionsFit() && kept ? [{ ...STUDY, cue: null, run: () => makeQuestions() }] : []),
      ...read,
      // Read only until unlocked, kept with the note (`setNoteLock`): the note's ⋯ menu has it too, and quick capture's.
      // Never for an Inbox note: the lock is for kept notes (the owner, 19 Dec: "inbox items should not have attributes
      // made for permanent notes").
      kept && lockRow(locked, (on) => void setNoteLock(note.table, note.id, on, { sound: false })),
      { label: 'Version history', hint: 'Of this note', cue: null, run: () => askVersions(note.id) },
      { label: detailsShown(frontPane()) ? "Hide this note's details" : "Show this note's details", cue: null, run: () => showDetails(!detailsShown(frontPane()), frontPane()) },
      kept && { label: 'Save attachments…', hint: "This note's pictures and files, to a folder", cue: null, run: () => void saveAttachments([{ table: note.table, id: note.id }]) },
      ...(kept && (note.table === 'captures' || note.table === 'nuggets') ? [{ label: 'Publish as a website…', hint: 'This note and the notes it links to, as web pages', cue: null, run: () => void publishSite(note.id) }] : []),
    ] as (Action | false)[]).filter((one): one is Action => !!one).map((one) => ({ ...one, own: true })),
    width,
    all
  ]
}
