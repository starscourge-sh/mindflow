import { voiceOf } from '@/lib/sources'
import { askFolder } from '@/lib/folders'
import { startGoal } from '@/components/haligtree/goals-view'
import { addToQuestion } from '@/components/haligtree/questions-view'
import type { Picking } from '@/lib/pick-range'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { chime } from '@/lib/sound'

import { CAPTURE_TYPES } from './capture-kinds/capture-kind-picker'
import { EXITS, exit, exitMany, statusSaid, toWriting } from '@/lib/capture-links'
import { CAPTURES, landHeard, landRead, landSaid, splitTags, together, unread, haligtree, useLanded, whenLetGo } from '@/lib/haligtree'
import { backSaid, makeTask, makeTasks, oneTask, snoozeItems } from '@/lib/tasks'
import { Tip, ask, refuse, toast, quietly } from './haligtree/ui'
import { copy, copyLinkItem, type RowItem } from './haligtree/row-menu'
import { stickOnDesktop } from './haligtree/sticky-note'
import { NoteList, type Entry } from './haligtree/note-list'
import type { Density } from './haligtree/display'
import { archive, kindLines, notes, notes as noteFields, pinMany, lockMany, privateMany, publishSite, saveAttachments } from '@/lib/notes'
import { LOOK_FIELD, lockedIn } from '@/lib/page-look-keys'
import { ISLANDS, folderLine, madeLine, markLines, pickLines, splitAtRule, taskLines, whereLines, type Selecting, type Toggle } from '@/lib/one-or-many'
import { quoted } from '../../../main/clip'
import { TAGS_KEY, tagsKept } from '../../../main/property-tags'
import { openItems } from '@/lib/open-ways'
import { binItem, moveToBin, type BinRef } from '@/lib/to-bin'
import { isFolder, type NoteGroup } from '@/lib/groups'
import { GroupIcon, type Folds } from './haligtree/kept-groups'
import { queueMenu } from '@/lib/reading-queue'
import { moveToBookItem } from '@/lib/books'
import { bringBackLine } from '@/lib/archive'
import { age, dayjs, dayKey, daysSince, num, plural, whenInLine } from '../../../main/dates'
import { EyeOff, Quill, Bookmark as Pin } from '@/components/ui/icons'
import type { IslandState } from './haligtree/islands'
import { cardItem } from '@/lib/share-card'
import { headword } from '@/lib/headword'

/** One property out of a capture's fields, or null. */
export const fieldOf = (fields: string | null | undefined, key: string): string | null => {
  try {
    const value = fields ? (JSON.parse(fields) as Record<string, unknown>)[key] : null
    return value == null || value === '' ? null : String(value)
  } catch {
    return null
  }
}

export type CaptureMeta = Awaited<ReturnType<typeof window.api.captures.list>>[number]

/**
 * Listed in the Inbox as it stands (useInboxDays): written, edited,
 * imported or back from hiding in the last `days` days, or pinned. 0 days is
 * everything. Older ones wait behind one line at the list's end; search, tags,
 * ⌘K and the Map find them all the same.
 */
export const inInboxWindow = (capture: CaptureMeta, days: number): boolean => {
  if (!days || capture.pinnedAt) return true
  const from = dayjs().subtract(days, 'day')
  return [capture.capturedAt, capture.editedAt, capture.importedAt, capture.snoozedUntil].some((at) => !!at && dayjs(at).isAfter(from))
}

/** The list as last read, by whether it holds the archived: a page opened again starts on it, drawn whole at once. */
const lastList: Record<'all' | 'kept', { json: string; list: CaptureMeta[] } | undefined> = { all: undefined, kept: undefined }

/**
 * Every capture, newest first, reloaded whenever any window writes. Archived
 * ones are out of sight unless asked for: `archived` gives every capture.
 */
export function useCaptures(archived = false, on = true): CaptureMeta[] {
  const which = archived ? 'all' : 'kept'
  const [captures, setCaptures] = useState<CaptureMeta[]>(() => lastList[which]?.list ?? unread([]))
  // The list the state was started on: once `archived` changes, what is shown is the other list.
  const startedOn = useRef(which)
  useEffect(() => {
    // The same list as last time (typing past a note's first line) keeps the
    // old one, so the lists holding it do not redraw on every pause. Compared
    // only with the list shown: after `archived` changed, an answer equal to
    // the new list's last was dropped, and the other list stayed.
    if (!on) return
    let last: string | undefined = startedOn.current === which ? lastList[which]?.json : undefined
    startedOn.current = which
    let held: CaptureMeta[] | undefined
    const take = (all: CaptureMeta[], read: Promise<unknown>): void => {
      // A move in flight written before this read was asked is in it now: the list lets go of it (haligtree.ts `landing`).
      landHeard(CAPTURES, read)
      // The very list held already: the main process said nothing changed.
      if (all === held) return
      held = all
      const now = JSON.stringify(all)
      if (now === last) return
      last = now
      const list = archived ? [...all] : all.filter((one) => !one.archivedAt)
      lastList[which] = { json: now, list }
      landSaid(CAPTURES, which, list, now)
      setCaptures(list)
    }
    const first = landRead(window.api.captures.list())
    void first.then((all) => take(all, first))
    // Captures only: a gem or a question saved leaves this list as it is.
    // Read again with every other read the same change starts, and shown with them (`together`); while a row is carried,
    // once it is let go (a capture saved from quick capture mid-carry grew the list under the hand).
    return window.api.captures.onChange(() => {
      const read = landRead(window.api.captures.list())
      together(read, (all) => whenLetGo(() => take(all, read)))
    }, ['capture'])
  }, [archived, on])
  // With every move in flight made: a note dropped in a folder leaves the Inbox in the frame it is let go.
  return useLanded(CAPTURES, captures)
}

/**
 * Where a capture came from, short: an imported note's folder ("c++", not
 * "Unisa/old-modules/…/c++/Header Files.md", and without a Notion export's
 * id), or the file its jottings came from. Nothing for a note at a vault's
 * top, whose name already says it, or one typed here.
 */
export function whereFrom(source: string, label = ''): string {
  const strip = (name: string): string => name.replace(/\.(md|html?|csv|json|txt)$/i, '').replace(/\s+[0-9a-f]{32}$/i, '')
  // A folder named for the note in it ("S3/S3.md") says nothing new: the one above it does.
  const folders = source.split('/').slice(0, -1).map(strip).filter((name) => name !== label)
  if (source.includes('/')) return folders.at(-1) ?? ''
  return strip(source) === label ? '' : strip(source)
}

/** How long ago, the way Linear writes it: 5m, 3h, 26d, 4mo, 2y. */
export { age }

/**
 * The colour of an age: the thesis made visible. Fresh is quiet; a month
 * untouched starts to warm, half a year is plainly rotting.
 */
export function ageTint(at: string, importedAt?: string | null): string | undefined {
  // An import is given thirty days before its age shows: its date is old, but it is new here.
  const days = Math.min(daysSince(at), importedAt ? daysSince(importedAt) - 30 : Infinity)
  return days < 30 ? undefined : days < 180 ? 'color-mix(in srgb, var(--tt-color-text-orange) 60%, var(--muted-foreground))' : 'var(--tt-color-text-orange)'
}

/**
 * A tag put on one capture or several, asked for by name. It stays in Properties,
 * as a tag added on the note does, and the words are left as they were. Undo
 * puts each list back, and its privacy when #bit made it private.
 */
export async function tagCaptures(ids: string[]): Promise<void> {
  const tag = (await ask(`Tag ${ids.length === 1 ? 'it' : `these ${ids.length}`} with`, 'thesis', { field: 'tag', action: ids.length === 1 ? 'Tag it' : `Tag ${num(ids.length)}` }))?.trim().replace(/^#/, '')
  if (!tag) return
  const before = (await Promise.all(ids.map((id) => window.api.captures.get(id)))).flatMap((one) => (one ? [one] : []))
  await haligtree.bulk(ids, { tag })
  chime('tag')
  const putBack = (): Promise<unknown> => Promise.all(before.map((one) => {
    const kept = tagsKept(one.fields)
    return Promise.all([
      notes.setField('captures', one.id, TAGS_KEY, kept.length ? kept : null),
      !one.private ? haligtree.setPrivate('captures', one.id, false, true) : undefined
    ])
  })).then(() => chime('undo'))
  void (ids.length === 1 ? quietly : (undo: () => void) => toast(`Tagged ${num(ids.length)} with #${tag}`, undo))(() => void putBack())
}

type Block = { type: string; content?: Block[] }
const highlightsIn = (body: unknown): Block[] =>
  ((body && typeof body === 'object' ? (body as Block).content : null) ?? []).filter((one) => one.type === 'blockquote' && one.content?.length)

/**
 * A note's quoted passages (a saved page's highlights, or any lines set as a quote), each marked a gem: the passage you
 * chose to keep, as the selection bar's "Gem" keeps one (`gemFrom`), with the note as where it came from. The note keeps
 * its words, as it does when words in it are made a gem. A page highlighted six times was one row showing only its first line
 * (the owner, 28 Nov: "more than one nugget in them", "is it not more like marking something as a gem"). One Undo.
 */
export async function highlightsToGems(ids: string[]): Promise<void> {
  const links = (await Promise.all(ids.map((id) => window.api.captures.get(id)))).flatMap((one) => (one && highlightsIn(one.body).length ? [one] : []))
  if (!links.length) return refuse('Nothing changed: no quoted passages in it')
  const made: string[] = []
  const lines = (block: Block): string => (block.content ?? []).map((one) => (one.type === 'text' ? (one as Block & { text?: string }).text ?? '' : lines(one))).join(block.type === 'blockquote' ? '\n' : '')
  for (const link of links) {
    for (const quote of highlightsIn(link.body)) {
      const text = lines(quote).trim()
      if (text) made.push(await haligtree.gemFrom(text, { captureId: link.id, medium: link.medium, passage: text, kind: 'quote' }))
    }
  }
  chime('promote')
  toast(`${plural(made.length, 'passage')} kept as gems, each linked to where it came from`, () => void Promise.all(made.map((id) => window.api.haligtree('lifted:undo', 'nugget', id))).then(() => chime('undo')))
}

/**
 * One way a capture can go: a menu's line (row-menu.tsx draws it, its icon from its words) that the details' island
 * draws as a row too, in the colour its exit has everywhere.
 */
export type Way = { id: string; label: string; hint?: string; keys?: string; tint?: string; danger?: boolean; run: () => void; /** The places inside it, opened beside the line in a menu. */ items?: RowItem[] }

/**
 * A note sent back to the Inbox. An Inbox note carries no mark made for kept notes (the owner, 19 Dec: "inbox items
 * should not have attributes made for permanent notes. cannot be an inbox and a favourite"): the book takes Favorites
 * and the lock off as it comes back (main haligtree.ts `capture_back_unmarked`), and one notice says so, with Undo.
 */
const backToInbox = async (id: string): Promise<void> => {
  const was = await window.api.captures.get(id)
  if (!was) return
  await window.api.captures.save(id, { status: 'open' })
  chime('undo')
  const pinned = !!was.pinnedAt
  const locked = lockedIn(was.fields)
  if (!pinned && !locked) return
  toast(`Back in the Inbox, ${[pinned && 'out of Favorites', locked && 'unlocked'].filter(Boolean).join(' and ')}`, () => void (async () => {
    await window.api.captures.save(id, { status: was.status })
    if (pinned) await haligtree.pin('captures', id, true)
    if (locked) await noteFields.setField('captures', id, LOOK_FIELD.locked, true)
    chime('undo')
  })())
}

/**
 * Where a capture can go: the ONE list its details' island (“Where it goes”), the chip over its open page, ⌘K and
 * its right-click menu draw from, so a way out has one name, one key and one way of happening wherever it is taken.
 * In the Inbox: what it can become first, then the ways to be done with it, the Bin last. Kept in Writing: a gem or a
 * task made of it (it stays where it is), the way back, and the Bin. Otherwise out of the Inbox: the way back, and the
 * Bin. `folders`: Writing's folders, offered beside “Keep as a permanent note” where a menu can open them.
 */
export const captureWays = (capture: Pick<CaptureMeta, 'id' | 'kind' | 'status'> & Partial<Pick<CaptureMeta, 'archivedAt' | 'label'>>, { onBack, folders = [] }: {
  /** That way out undone: back on it. */ onBack?: (id: string) => void
  folders?: NoteGroup[]
} = {}): Way[] => {
  const back = onBack && ((): void => onBack(capture.id))
  const way = (status: string, hint?: string): Way => {
    const one = EXITS.find((each) => each.status === status)!
    return { id: status, label: one.label, hint, keys: one.key.toUpperCase() || undefined, tint: one.tint, run: () => void exit(capture.id, status, back) }
  }
  const task: Way = { id: 'task', label: 'Make it a task', tint: 'orange', run: () => void makeTask({ capture: capture.id }, undefined, { onUndo: back }) }
  const bin: Way = { id: 'discarded', label: 'Move to the Bin', tint: 'red', danger: true, run: () => void moveToBin([{ type: 'capture', id: capture.id, status: capture.status }]) }
  // Archived, it is put away: it is brought back first, where it came from, or binned. Nothing is made of it and it is
  // sent nowhere else from here (the owner, 19 Dec: "why am i getting such options on an archived item?").
  if (capture.archivedAt && capture.status !== 'discarded') return [bringBackLine('captures', capture.id, capture.label), bin]
  if (capture.status !== 'open') return [
    // Kept in Writing, a note is still yours to make things of: a gem or a task, and it stays where it is (one kind of
    // note, 18 Dec: seven notes in a Writing folder said "Nothing to make").
    ...(capture.status === 'filed' ? [way('promoted', 'It stays where it is; the gem can come back to you'), task] : []),
    // A promoted capture stays out: what it became is where it lives now.
    ...(capture.status !== 'promoted' ? [{ id: 'back', label: 'Back to the Inbox', run: () => void backToInbox(capture.id) }] : []),
    // Dealt with, it can still go to the Bin, and comes back from there as it was.
    ...(capture.status !== 'discarded' ? [bin] : [])
  ]
  // Writing's folders, named as a page's own “Move to folder” names them (items-view.tsx): by name, and two of one
  // name (a "Drafts" in "Notes" and one in "Essays") with the folders they sit in, "Notes / Drafts".
  const places = folders.filter(isFolder)
  const named = (one: NoteGroup): string => one.name.trim().toLowerCase()
  const pathOf = (one: NoteGroup): string => {
    if (places.filter((other) => named(other) === named(one)).length < 2) return one.name
    const path = [one.name]
    for (let up = places.find((other) => other.id === one.parent); up && path.length < 4; up = places.find((other) => other.id === up!.parent)) path.unshift(up.name)
    return path.join(' / ')
  }
  const writing = way('writing', 'It moves to Writing')
  return [
    way('promoted', 'It can come back to you, and be tested'),
    places.length ? {
      ...writing,
      items: [
        { label: 'Writing', hint: 'In no folder', keys: writing.keys, icon: <Quill aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />, run: writing.run },
        'separator',
        ...places.map((one) => ({ id: `folder-${one.id}`, label: pathOf(one), icon: <GroupIcon icon={one.icon} color={one.color} className="size-3.5" />, run: () => void toWriting([capture.id], one.id, back) }))
      ]
    } : writing,
    task,
    // A question of its own, its words the first clue, for every kind (the owner, 19 Dec: "what if i want to convert to a
    // question"). A word's lookup no longer keeps being asked ("Keep asking" is gone): made a question, it is asked as any.
    // An Inbox note is not settled yet, so it is offered only what it is and where it goes (the owner, 19 Dec: "inbox
    // items should not get the options meant for permanent notes"): no merge from a menu (its details still offer the same
    // thought caught twice, `MergeInto`). A clue to a question already held is offered with what it becomes (`captureMenu`).
    way('question', 'Its words become the first clue'),
    // A term is kept in Words, its glossary; a note is kept in Writing or let go to the Bin, never "done with" in between
    // (the owner, 19 Dec: "if something does not make it past inbox ... its being discarded").
    ...(capture.kind === 'word' ? [way('resolved', 'Into Words, your glossary')] : []),
    { ...way('discarded'), danger: true }
  ]
}

/** What a way out is called for several picked at once ("Move 3 to Writing"), by the exit's own name for one. */
const MANY: Record<string, (n: string) => string> = {
  promoted: (n) => `Make ${n} gems`,
  writing: (n) => `Keep ${n} as permanent notes`,
  question: (n) => `Make ${n} questions`,
  resolved: (n) => `Keep ${n} in Words`
}

/**
 * The ways out for several captures picked at once, each with the key that takes it on the selection: the same lines
 * in the selection's right-click menu and in ⌘K, taken through `exitMany` as the keys take them.
 */
/** `gems`: those a gem may be made of, the Inbox's and Writing's alike (a note kept in Writing stays where it is).
 * `words`: all picked are terms, so “Keep in Words” is offered too. */
export const selectionWays = (ids: string[], after?: () => void, gems: string[] = ids, words = false): Way[] =>
  (['promoted', 'writing', 'question', ...(words ? ['resolved'] as const : [])] as const).flatMap((status) => {
    const these = status === 'promoted' ? gems : ids
    if (!these.length) return []
    const one = EXITS.find((each) => each.status === status)!
    // One capture among what is picked (the rest tasks): the exit by its own name.
    return [{ id: status, label: these.length === 1 ? one.label : MANY[status](num(these.length)), keys: one.key.toUpperCase() || undefined, tint: one.tint, run: () => void exitMany(these, status).then((went) => went && after?.()) }]
  })

/**
 * A capture's right-click menu: the same on a row in the list and on a card, and one builder for one capture and for
 * several picked together, so both read alike (the owner, 12 Dec: "the same job written twice, and the copies
 * disagree"; tasks-view.tsx `taskMenu` is its twin). With several, each line acts on all of them with one notice and one
 * Undo and says how many ("Archive 3"); what only makes sense for one (Open, Read, its kind, Share's link) is left
 * out. The shared lines (Favorites, a tag, private, Archive, the selection) come from lib/one-or-many.ts, so they read
 * the same on every list. `after`: with several, lets the picks go once something is done to them. `pick`: the list's
 * own picking lines, last before the Bin. `also`: other things picked with them (tasks, in the Inbox showing
 * everything): their own lines at the head, and the Bin takes them too.
 */
export const captureMenu = (picked: CaptureMeta | CaptureMeta[], { onPick, after = () => undefined, pick, also, keep = [] }: {
  onPick?: (id: string) => void
  after?: () => void
  pick?: Selecting
  also?: { rows: RowItem[]; refs: BinRef[] }
  /** Where it is kept (inside-folders.tsx `placeLines`), under “Where it goes” as a gem's are. */
  keep?: RowItem[]
} = {}): RowItem[] => {
  const all = Array.isArray(picked) ? picked : [picked]
  const capture = all[0]
  const one = all.length === 1 && !also?.refs.length
  const n = all.length
  const ids = all.map((each) => each.id)
  const live = all.filter((each) => each.status !== 'discarded')
  const inbox = all.filter((each) => each.status === 'open')
  // Terms alone: what a term needs (its meaning), kept in Words, never a folder or Writing (items 200, 201).
  const terms = all.every((each) => each.kind === 'word')
  // Several picked: done to all of them at once, then the picks let go.
  const then = (work: () => unknown): (() => void) => (): void => void Promise.resolve(work()).then(() => one || after())
  const every = (test: (each: CaptureMeta) => boolean): boolean => all.every(test)
  // Its ways out, from the one list every surface draws them from (`captureWays`), each still with its key (P, W, H).
  // Several take theirs through `exitMany` (`selectionWays`), the same names with the count, on those still in the Inbox.
  // A gem is made of a note in the Inbox or kept in Writing alike, never of one in the Bin or already made one.
  const gemmable = all.filter((each) => each.status === 'open' || each.status === 'filed')
  const ways = one ? captureWays(capture) : selectionWays(inbox.map((each) => each.id), after, gemmable.map((each) => each.id), inbox.length > 0 && inbox.every((each) => each.kind === 'word'))
  const by = (id: string): Way[] => ways.filter((way) => way.id === id)
  const filing = live.filter((each) => each.kind !== 'word')
  // Among several, the ones a folder does not take are said under its line, so its count adds up to the picked (R1, 13
  // Dec: 97 picked, "Keep 92 in folder…" with no word of the other 5).
  const notFiled = !one ? [
    [all.filter((each) => each.status !== 'discarded' && each.kind === 'word').length, 'term', 'terms', 'they stay in Words'],
    [all.length - live.length, 'in the Bin', 'in the Bin', ''],
    [also?.refs.filter((each) => each.type === 'task').length ?? 0, 'task', 'tasks', 'they stay in Tasks']
  ].filter(([count]) => (count as number) > 0).map(([count, single, many, why]) => `${num(count as number)} ${count === 1 ? single : many}${why ? ` (${why})` : ''}`) : []
  const folder = filing.length > 0 && { ...folderLine(filing.length, () => askFolder(filing.map((each) => ({ type: 'capture' as const, id: each.id })))),
    ...(notFiled.length && { hint: `Not the ${notFiled.length > 1 ? `${notFiled.slice(0, -1).join(', ')} and ${notFiled.at(-1)}` : notFiled[0]}` }) }
  // Out of the Inbox too (a note kept in a folder): a task for each, said as everywhere ("Make 7 tasks"). Only the Inbox's
  // ways had it, so seven notes picked in a folder offered no tasks from their menu while the bar did (the owner, 18 Dec).
  const tasks: RowItem[] = ((one && by('task').length ? by('task').map(({ hint: _, ...way }) => way) : taskLines(n, () => void makeTasks(all.map((each) => ({ id: each.id, title: each.label, private: !!each.private, capture: true as const, open: each.status === 'open' }))).then((made) => made && after()), () => void oneTask(ids, capture.label).then((made) => made && after()))) as { label: string; run: () => void }[]).map(madeLine)
  // The meanings still missing, asked one at a time.
  const asked = all.filter((each) => each.kind === 'word' && each.lookup === 'asked')
  // What it becomes, by the one name it has everywhere ("Make it a gem", "Make 3 gems"), said under "Make it" as "A
  // gem", "3 gems"; each with the key that does the same on its row in the list: P a gem, H a question (the owner, 19
  // Dec: a word's P row read as studying a card).
  const made = (id: 'promoted' | 'question'): RowItem[] => by(id).map(({ hint: _, ...way }) => madeLine(way))
  // What it is, changed by name in the same island (the owner, 19 Dec: a submenu of what it becomes and a kind picker were two
  // places for one choice): a plain note, a quote or a term, whichever it is not, named as the Kind picker names them. A
  // link is picked in its details' Kind.
  const kinds = one && live.length > 0 ? kindLines('captures', capture.id, capture.kind).map(({ hint: _, ...line }) => madeLine(line)) : []
  // Grouped by what the person is doing, each island named for what is in it (the owner, 19 Dec: "the group names lie"):
  // what it becomes; where it goes and when (its way out of the Inbox, a folder, hiding it till later, Archive); marks on
  // it that move it nowhere; then where to open it; then taking it elsewhere; the Bin last. Each line has one home.
  //
  // An Inbox note is not settled yet: its menu offers only what it is and where it goes, and what is meant for notes kept
  // somewhere (Favorites, a tag, private, the lock, opening it elsewhere, a sticky, its copies, its link, Export) comes
  // once it has left the Inbox (the owner, 19 Dec: "why did you make this longer?", "inbox items should not get the
  // options meant for permanent notes"). It never carries Favorites or the lock ("cannot be an inbox and a favourite":
  // the book takes them off as it comes back), so it has no line to take them off either. Private from quick capture
  // can still be taken off: offered only on, never as an offer to mark it.
  const unsettled = all.every((each) => each.status === 'open')
  const make: RowItem[] = live.length ? [
    ...made('promoted'),
    ...tasks,
    // A goal, with a day or none (Someday, for the life list): named from the capture's words, opened on Goals.
    one && inbox.length > 0 && { label: 'A goal…', run: () => void startGoal((type, id) => window.api.openInHome(type, id), capture.label.split('\n')[0].slice(0, 120)) },
    // A question of its own (its words the first clue).
    ...made('question'),
    // Or a clue to a question already held, for a note saved that should have been one (the owner, 19 Dec): from the
    // Inbox it leaves for the question; kept in Writing it stays where it is, linked from its clue.
    every((each) => each.status === 'open' || each.status === 'filed') && { label: one ? 'A clue to a question…' : `${num(n)} clues to a question…`, run: then(() => addToQuestion(ids, undefined, { kept: !unsettled })) },
    ...kinds,
    // Only where a picked note has a quoted passage, and kept: offered on every note, it said no on most of them.
    !unsettled && !terms && all.some((each) => !!each.quoted) && { label: 'A gem of each quoted passage', run: then(() => highlightsToGems(ids)) }
  ] : []
  // Where it is kept goes with where it goes; its copies (Duplicate, its web links) in a group of their own, unnamed.
  const [placed, copies] = splitAtRule(keep)
  // Into the reading queue: a link in the Inbox, any note but a term once kept.
  const queue = one ? (unsettled ? capture.kind === 'link' : capture.kind !== 'word') && queueMenu(capture.id) : (unsettled ? every((each) => each.kind === 'link') : !terms) && queueMenu(ids)
  const archived = { on: every((each) => !!each.archivedAt), run: then(() => archive('captures', ids, !every((each) => !!each.archivedAt))) }
  // Another book is rare: last before the Bin, never among everyday lines.
  const book = live.length > 0 && moveToBookItem(live.map((each) => ({ table: 'captures' as const, id: each.id })), live.map((each) => ({ type: 'capture', id: each.id, status: each.status })))
  const where: RowItem[] = [
    ...(inbox.length ? [
      // A Term's home is Words, its glossary: out of the Inbox it is kept there, never filed in a folder or Writing,
      // where it is found only by remembering the folder (the owner, 28 Nov, item 201).
      ...(terms ? by('resolved').map(({ hint: _, ...way }) => way) : []),
      ...(terms ? [] : by('writing').map(({ hint: _, ...way }) => way)),
      !one && terms && asked.length > 0 && { label: asked.length === 1 ? 'Fill in its meaning' : `Fill in ${num(asked.length)} meanings`, run: () => void fillMeanings(asked) }
    ] : by('back')),
    // Filing is a place too (Folders' one picker, lib/folders.ts), the queue is where it is read, and hiding it is a when.
    folder,
    unsettled && queue,
    one && live.length > 0 && snoozeItems('capture', capture, () => onPick?.(capture.id)),
    ...placed,
    // Archive is for kept things that have served their turn: an Inbox note is kept or let go, never put away unread
    // (the owner, 19 Dec: "do i want to be archiving from the inbox. isnt that for items that have lived their purpose
    // under writing").
    ...whereLines(n, { archive: unsettled ? undefined : archived }),
    unsettled && book
  ]
  // What is picked, said at the head when it is a mix: "3 terms, 2 links" (the owner, 28 Nov: "i anticipate confusion").
  const mixed = [...new Set(all.map((each) => each.kind))].map((kind) => {
    const count = all.filter((each) => each.kind === kind).length
    const type = CAPTURE_TYPES.find((each) => each.id === kind)
    return `${num(count)} ${(count === 1 ? type?.label ?? 'note' : type?.many ?? 'notes').toLowerCase()}`
  })
  const refs: BinRef[] = [...live.map((each) => ({ type: 'capture', id: each.id, status: each.status })), ...(also?.refs ?? [])]
  // Favorites and the lock are for kept notes: picked with Inbox notes, they go on the kept ones only.
  const kept = live.filter((each) => each.status !== 'open')
  const keptIds = kept.map((each) => each.id)
  const pinnedAll = kept.every((each) => !!each.pinnedAt)
  const lockedAll = kept.every((each) => lockedIn(each.fields))
  const marks = {
    pin: kept.length ? { on: pinnedAll, run: then(() => pinMany('captures', keptIds, !pinnedAll)) } : undefined,
    tag: then(() => tagCaptures(ids)),
    private: { on: every((each) => !!each.private), run: then(() => privateMany('captures', ids, !every((each) => !!each.private))) },
    lock: kept.length ? { on: lockedAll, run: then(() => lockMany('captures', keptIds, !lockedAll)) } : undefined
  }
  const worn = (mark: Toggle): Toggle | undefined => (mark.on ? mark : undefined)
  const bin: RowItem[] = [refs.length > 0 && 'separator', refs.length > 0 && binItem(refs, one ? undefined : after)]
  // No plain “Open” line: a click or ↵ on the row opens it, and a line saying so took room in every menu (the owner, 19
  // Dec: "the most basic open (via enter) is too obvious to take up space"). Its other ways in stay, under “Elsewhere”.
  // Every line is its name alone: a grey second line under each made the menu twice as tall and said what the name
  // says (the owner, 19 Dec: "why did you make this longer?"). Only a count that leaves some out says which.
  // Archived, it is put away: its menu brings it back (where it came from) or bins it, and opens or copies it to read it.
  // What is made of a kept note, its marks, its dates, its folder and its copies wait until it is back (the owner, 19 Dec:
  // "why am i getting such options on an archived item?"). The note's “…”, its place chip and ⌘K offer the same.
  if (all.every((each) => !!each.archivedAt && each.status !== 'discarded')) return plain([
    ...(also?.rows ?? []),
    // Its two ways out together, so “Where it went” is never a heading-less line of one.
    { island: 'Where it went', rows: [...(one ? by('back') : [{ id: 'back', label: `Bring back ${num(n)}`, run: then(() => archive('captures', ids, false)) }]), binItem(refs, one ? undefined : after)] },
    { island: 'Elsewhere', rows: one ? openItems('capture', capture.id, true) : [] },
    { island: ISLANDS.share, rows: [one && copyLinkItem(capture.id, capture.label)] },
    ...(pick ? ['separator' as const, ...pickLines(refs.length || n, pick)] : [])
  ])
  if (unsettled) return plain([
    ...(also?.rows ?? []),
    !one && mixed.length > 1 && { heading: mixed.join(', ') },
    { island: ISLANDS.make, rows: make },
    { island: ISLANDS.where, rows: where },
    { island: ISLANDS.mark, rows: markLines(n, { private: worn(marks.private) }) },
    ...bin
  ])
  return plain([
    ...(also?.rows ?? []),
    !one && mixed.length > 1 && { heading: mixed.join(', ') },
    { island: ISLANDS.make, rows: make },
    // Kept in Writing or a folder, it is somewhere, not gone: "Where it went" is said of what left the Inbox some other way.
    { island: inbox.length ? ISLANDS.where : live.length && live.every((each) => each.status === 'filed') ? 'Where it is kept' : 'Where it went', rows: where },
    // Favorites and the lock counted by the kept notes they go on ("Add 3 to Favorites" of five picked, two in the Inbox).
    { island: ISLANDS.mark, rows: [...markLines(kept.length, { pin: marks.pin }), ...markLines(n, { tag: marks.tag, private: marks.private }), ...markLines(kept.length, { lock: marks.lock })] },
    // Where else it opens, as Tasks' menu names it.
    { island: 'Elsewhere', rows: one ? [
      ...openItems('capture', capture.id, true),
      { label: 'Stick on the desktop', run: () => stickOnDesktop('capture', capture.id) },
      queue
    ] : [queue] },
    { island: ISLANDS.own, said: false, rows: copies },
    { island: ISLANDS.share, rows: [
      one && copyLinkItem(capture.id, capture.label),
      // In three groups (owner, 27 Nov, "there are issues here"): copying it, its one picture line (the sheet copies or
      // saves, a card or the whole note as it reads), then its files.
      one && { label: 'Export', items: [
        { label: 'Copy text', run: () => copy(capture.label) },
        'separator',
        cardItem({ body: () => window.api.captures.get(capture.id).then((each) => each?.body), title: capture.label, attribution: capture.attribution, medium: capture.medium, document: `capture-${capture.id}` }),
        'separator',
        { label: 'Save attachments…', run: () => void saveAttachments([{ table: 'captures', id: capture.id }]) },
        { label: 'Publish as a website…', run: () => void publishSite(capture.id) }
      ] },
      book
    ] },
    // Picking in the list, then housekeeping last, as on every card's menu.
    ...(pick ? ['separator' as const, ...pickLines(refs.length || n, pick)] : []),
    ...bin
  ])
}

/** A menu's lines by their names alone, all the way in; a line greyed out keeps the words saying why. */
const plain = (rows: RowItem[]): RowItem[] => rows.map((row): RowItem => {
  if (!row || row === 'separator') return row
  if ('island' in row) return { ...row, rows: plain(row.rows) }
  if ('items' in row) return { ...row, items: plain(row.items) }
  if ('run' in row && row.hint && !row.disabled && row.id !== 'folder') return { ...row, hint: undefined }
  return row
})

/** Each term with no meaning yet asked in turn, as turning one into a gem asks; Esc stops at that one. */
async function fillMeanings(terms: CaptureMeta[]): Promise<void> {
  for (const term of terms) {
    const meaning = await ask(`What does ${quoted(term.label.split('\n')[0], 60)} mean?`, 'Its meaning, in a line', { action: 'Keep the meaning' })
    if (!meaning) return
    await noteFields.setField('captures', term.id, 'definition', meaning)
  }
  chime('done')
}

/** A capture as any list draws it: its kind, its words, when and where from, and its menu. */
export const captureEntry = (capture: CaptureMeta, onPick?: (id: string) => void): Entry => {
  const kind = CAPTURE_TYPES.find((type) => type.id === capture.kind) ?? CAPTURE_TYPES[0]
  const { text, tags } = splitTags(capture.label, capture.tagLine)
  return {
    id: capture.id,
    type: 'capture',
    inbox: capture.status === 'open',
    title: text,
    tags,
    icon: kind.icon,
    tint: kind.tint,
    // A link names its website where it was kept from one: its row wears that site's own mark (note-list's Lead).
    site: capture.kind === 'link' ? [capture.medium, capture.source].find((one) => !!one && /^(https?:\/\/)?[\w-]+(\.[\w-]+)*\.[a-z]{2,}(\/|$)/i.test(one.trim()))?.trim() : undefined,
    age: age(capture.capturedAt),
    // Only one still waiting goes stale: one that took its exit is done.
    // A word with its meaning is not waiting on anything: only one still asked warms with age.
    ageTint: capture.status === 'open' && capture.lookup !== 'answered' ? ageTint(capture.capturedAt, capture.importedAt) : undefined,
    // A dimmed one says why: which exit it took. One hidden until a day, or back from it today, says so.
    // A Word still waiting for its meaning says so on its meaning's own line (`head`), never twice.
    sub: [capture.snoozedUntil && capture.status !== 'discarded' && (capture.snoozedUntil > dayKey() ? `Hidden until ${whenInLine(capture.snoozedUntil)}` : capture.snoozedUntil === dayKey() && backSaid(capture)),
      capture.status !== 'open' && statusSaid(capture.status, capture.keptIn), capture.attribution, capture.kind === 'word' && capture.medium, capture.kind === 'link' && capture.medium ? capture.medium : whereFrom(capture.source, capture.label)].filter(Boolean).join(' · ') || undefined,
    marks: (
      <>
        {capture.pinnedAt && (
          <Tip label="In Favorites: in the sidebar, and in quick capture">
            <Pin className="size-3 shrink-0 text-muted-foreground" />
          </Tip>
        )}
        {capture.private ? (
          <Tip label="Private: never comes up unasked in quiet hours or safe mode">
            <EyeOff className="size-3 shrink-0 text-muted-foreground" />
          </Tip>
        ) : null}
      </>
    ),
    // No V-number on the row: it means nothing to a reader; Details keeps it for merging.
    // Only what is in the Bin is set aside. A note filed in a folder, kept or resolved is still yours and drawn at full
    // strength: dimming every row that was not open greyed out every note in every folder (the owner, 29 Nov: "WHY are
    // you graying out the thumbnails"). Its line still says where it went.
    dim: capture.status === 'discarded',
    // A word's voice is the same on every Lookup: a dot that tells nothing, left off.
    voice: capture.kind === 'task' || capture.kind === 'todo' || capture.kind === 'word' ? undefined : voiceOf({ type: 'capture', kind: capture.kind, attribution: capture.attribution, medium: capture.medium, label: capture.label, location: fieldOf(capture.fields, 'location') }),
    private: !!capture.private,
    // A Lookup, as a dictionary sets it: the word, then its meaning (lib/headword.ts; the title itself is never changed).
    head: capture.kind === 'word' ? { ...headword(text, fieldOf(capture.fields, 'definition')), asked: capture.lookup === 'asked', where: capture.medium || undefined } : undefined,
    menu: captureMenu(capture, { onPick })
  }
}

/**
 * Captures at any of Display's sizes, grouped as Display asks. `cursor` is
 * where the keyboard is, drawn apart from the one that is open.
 */
export function CaptureList({ groups, density = 'list', selected, cursor, onCursor, chosen = [], onPick, onOpen, picking, onMove, after, menu, entryOf, islands, columns, folds, className }: {
  groups: [string, CaptureMeta[]][]
  /** Each kind its own island (islands.tsx). */
  islands?: Record<string, IslandState>
  density?: Density
  selected?: string
  cursor: number
  onCursor?: (index: number) => void
  chosen?: string[]
  onPick: (id: string) => void
  onOpen?: (id: string) => void
  /** ⌘-click, ⇧-click and a plain click, as Finder picks. */
  picking?: Picking
  /** In your own order: a row dragged onto another lands before or after it. */
  onMove?: (id: string, target: string, after: boolean) => void
  /** Drawn under a row: a thought being written under it. */
  after?: (entry: { id: string }) => ReactNode
  /** A row's right-click menu in place of the usual one: the list's own, when rows are picked. */
  menu?: (capture: CaptureMeta, usual: RowItem[]) => RowItem[]
  /** A row drawn its own way, where the list holds more than captures (a task in Everything). */
  entryOf?: (capture: CaptureMeta) => Entry | undefined
  /** Newspaper columns of one-line rows (note-list's `columns`). */
  columns?: boolean
  /** Writing's groups, drawn as the panels they are (items-view.tsx `useFolding`): the rows come from `groups`' order. */
  folds?: Folds
  className?: string
}): React.JSX.Element {
  return (
    <NoteList
      groups={groups.map(([name, list]) => [name, list.map((one) => {
        const entry = entryOf?.(one) ?? captureEntry(one, onPick)
        return menu ? { ...entry, menu: menu(one, entry.menu ?? []) } : entry
      })])}
      density={density}
      table="captures"
      cursor={cursor}
      onCursor={onCursor}
      selected={selected}
      chosen={chosen}
      onPick={onPick}
      onOpen={onOpen}
      picking={picking}
      onMove={onMove}
      after={after}
      islands={islands}
      columns={columns}
      folds={folds}
      className={className}
    />
  )
}
