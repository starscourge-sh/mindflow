import { voiceOf } from '@/lib/sources'
import { askFolder } from '@/lib/folders'
import { addToQuestion } from '@/components/haligtree/questions-view'
import type { Picking } from '@/lib/pick-range'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { chime } from '@/lib/sound'

import { CAPTURE_TYPES } from './capture-kinds/capture-kind-picker'
import { EXITS, exit, exitMany, forget, rememberLine, statusSaid } from '@/lib/capture-links'
import { CAPTURES, landHeard, landRead, landSaid, splitTags, together, unread, haligtree, useLanded, whenLetGo } from '@/lib/haligtree'
import { backSaid, makeTasks, oneTask, snoozeItems } from '@/lib/tasks'
import { Tip, ask, refuse, toast, quietly } from './haligtree/ui'
import { copy, copyLinkItem, type RowItem } from './haligtree/row-menu'
import { stickOnDesktop } from './haligtree/sticky-note'
import { NoteList, type Entry } from './haligtree/note-list'
import type { Density } from './haligtree/display'
import { archive, changeKind, changeKinds, notes, notes as noteFields, openNoteIn, pinMany, lockMany, privateMany, publishSite, saveAttachments } from '@/lib/notes'
import { LOOK_FIELD, lockedIn } from '@/lib/page-look-keys'
import { type Selecting, NOTE_ISLANDS, REMEMBER_HINT, STUDY, clueLine, inboxFolderLine, noteIslands, pickLines, privateLine, splitAtRule, toWritingLine } from '@/lib/one-or-many'
import { makeQuestions, questionsFit } from './haligtree/note-questions'
import { frontPane } from '@/lib/split'
import { TAGS_KEY, tagsKept } from '../../../main/property-tags'
import { openItems } from '@/lib/open-ways'
import { binItem, moveToBin, type BinRef } from '@/lib/to-bin'
import type { Folds } from './haligtree/kept-groups'
import { queueMenu } from '@/lib/reading-queue'
import { moveToBookItem } from '@/lib/books'
import { bringBackLine } from '@/lib/archive'
import { age, dayjs, dayKey, daysSince, num, plural, whenInLine } from '../../../main/dates'
import { Check, EyeOff, Bookmark as Pin } from '@/components/ui/icons'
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
  toast(`${plural(made.length, 'passage')} kept as gems, each linked to where it came from`, () => void Promise.all(made.map((id) => window.api.haligtree('lifted:undo', 'capture', id))).then(() => chime('undo')))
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
 * In the Inbox: “Move to Writing” (W), “Move to folder in Writing…” (⇧⌘M), a clue under a question, and the Bin (the
 * owner's menus, 19 Dec): never remembered there ("why would i have the option to keep an inbox item i may delete, as a
 * gem?"), and a task is a kind, picked under Kind. Kept in Writing: remembering it, the way back, and the Bin.
 * Otherwise out of the Inbox: the way back, and the Bin.
 */
export const captureWays = (capture: Pick<CaptureMeta, 'id' | 'kind' | 'status'> & Partial<Pick<CaptureMeta, 'archivedAt' | 'label' | 'rememberedAt'>>, { onBack }: {
  /** That way out undone: back on it. */ onBack?: (id: string) => void
} = {}): Way[] => {
  const back = onBack && ((): void => onBack(capture.id))
  const way = (status: string, hint?: string): Way => {
    const one = EXITS.find((each) => each.status === status)!
    return { id: status, label: one.label, hint, keys: one.keycap || undefined, tint: one.tint, run: () => void exit(capture.id, status, back) }
  }
  const bin: Way = { id: 'discarded', label: 'Move to the Bin', tint: 'red', danger: true, run: () => void moveToBin([{ type: 'capture', id: capture.id, status: capture.status }]) }
  // Archived, it is put away: it is brought back first, where it came from, or binned. Nothing is made of it and it is
  // sent nowhere else from here (the owner, 19 Dec: "why am i getting such options on an archived item?").
  if (capture.archivedAt && capture.status !== 'discarded') return [bringBackLine('captures', capture.id, capture.label), bin]
  if (capture.status !== 'open') return [
    // Kept in Writing, a note is yours to remember; it stays where it is.
    ...(capture.status === 'filed' ? [rememberLine(capture.id, !!capture.rememberedAt)] : []),
    // A promoted capture stays out: what it became is where it lives now.
    ...(capture.status !== 'promoted' ? [{ id: 'back', label: 'Back to the Inbox', run: () => void backToInbox(capture.id) }] : []),
    // Dealt with, it can still go to the Bin, and comes back from there as it was.
    ...(capture.status !== 'discarded' ? [bin] : [])
  ]
  const writing = toWritingLine(1, () => void exit(capture.id, 'writing', back))
  const folder = inboxFolderLine(1, () => askFolder([{ type: 'capture', id: capture.id }]))
  const clue = clueLine(1, () => void addToQuestion([capture.id], back))
  return [
    { ...writing, tint: 'brown' },
    { ...folder, tint: 'brown' },
    { ...clue, tint: 'gray' },
    // A note is kept in Writing or let go to the Bin, never "done with" in between (the owner, 19 Dec: "if something
    // does not make it past inbox ... its being discarded").
    { ...way('discarded'), danger: true }
  ]
}

/**
 * “Kind ›”: the six kinds by name (CAPTURE_TYPES), each in its colour, the one it is ticked and said on the row (the
 * owner's menus, 19 Dec). Task is a kind like the rest: from the Inbox the note becomes the task; kept, a task is made
 * linked to it and the note stays (main's `captureToTask`). For several: each given the kind picked, with one notice,
 * and one task from all of them as well.
 */
export const kindItem = (all: { id: string; kind?: string | null; label?: string; title?: string; private?: number | boolean | null; status?: string }[], after: () => void = () => undefined): RowItem => {
  const kinds = [...new Set(all.map((each) => each.kind ?? 'note'))]
  const now = kinds.length === 1 ? kinds[0] : null
  const one = all.length === 1
  const dot = (tint: string): ReactNode => <span aria-hidden data-kind-dot="" className="mx-[0.1875rem] size-2 shrink-0 rounded-full" style={{ background: tint }} />
  const pick = (to: string): void => {
    if (one) return void changeKind('captures', all[0].id, all[0].kind ?? 'note', to)
    if (to === 'todo') return void makeTasks(all.map((each) => ({ id: each.id, title: each.label ?? each.title ?? '', private: !!each.private, capture: true as const, open: each.status === 'open' }))).then((made) => made && after())
    void changeKinds('captures', all.map((each) => ({ id: each.id, kind: each.kind ?? 'note' })), to).then(after)
  }
  const shown = now ? CAPTURE_TYPES.find((type) => type.id === now) : undefined
  return {
    label: 'Kind',
    trail: shown && <span data-menu-trail="" data-kind-now={shown.id} className="ml-auto flex items-center gap-1.5 pl-2 text-meta text-muted-foreground">{dot(shown.tint)}{shown.label}</span>,
    items: [
      ...CAPTURE_TYPES.map((type) => ({ id: `kind-${type.id}`, label: type.label, icon: dot(type.tint),
        trail: type.id === now ? <Check aria-hidden data-kind-current="" className="ml-auto size-3.5 shrink-0" /> : undefined,
        run: () => (type.id === now ? undefined : pick(type.id)) })),
      ...(!one ? ['separator' as const, { label: 'One task from all of them', hint: 'Linked to each of them', run: () => void oneTask(all.map((each) => each.id), (all[0].label ?? all[0].title ?? '').split('\n')[0]).then((made) => made && after()) }] : [])
    ]
  }
}

/** What a way out is called for several picked at once ("Move 3 to Writing"), by the exit's own name for one. */
const MANY: Record<string, (n: string) => string> = {
  promoted: (n) => `Remember ${n}`,
  writing: (n) => `Move ${n} to Writing`,
  resolved: (n) => `Done with ${n}`
}

/**
 * The ways out for several captures picked at once, each with the key that takes it on the selection: the same lines
 * in the selection's right-click menu and in ⌘K, taken through `exitMany` as the keys take them.
 */
/** `gems`: those that may be remembered, kept notes only: a note in the Inbox is kept before it is remembered. */
export const selectionWays = (ids: string[], after?: () => void, gems: string[] = []): Way[] =>
  (['promoted', 'writing'] as const).flatMap((status) => {
    const these = status === 'promoted' ? gems : ids
    if (!these.length) return []
    const one = EXITS.find((each) => each.status === status)!
    // One capture among what is picked (the rest tasks): the exit by its own name.
    return [{ id: status, label: these.length === 1 ? one.label : MANY[status](num(these.length)), keys: one.keycap || undefined, tint: one.tint, run: () => void exitMany(these, status).then((went) => went && after?.()) }]
  })

/**
 * A capture's right-click menu: the same on a row in the list and on a card, and one builder for one capture and for
 * several picked together, so both read alike (the owner, 12 Dec: "the same job written twice, and the copies
 * disagree"; tasks-view.tsx `taskMenu` is its twin). Its islands are the owner's (19 Dec, lib/one-or-many.ts
 * `noteIslands`): in the Inbox, what it is and where it goes; kept, the note itself, where it goes, study and
 * questions, its other ways in, its copies. With several, each line acts on all of them with one notice and one Undo and
 * says how many ("Archive 3"). The note's “⋯” reads the same lines (note-extras.tsx). `after`: with several, lets the
 * picks go once something is done to them. `pick`: the list's own picking lines, last before the Bin. `also`: other
 * things picked with them (tasks, in the Inbox showing everything): their own lines at the head, and the Bin takes them
 * too. `keep`: the list's own lines for it (inside-folders.tsx `placeLines`): its copies are kept, under “Keep a copy”.
 */
export const captureMenu = (picked: CaptureMeta | CaptureMeta[], { onPick, after = () => undefined, pick, also, keep = [] }: {
  onPick?: (id: string) => void
  after?: () => void
  pick?: Selecting
  also?: { rows: RowItem[]; refs: BinRef[] }
  keep?: RowItem[]
} = {}): RowItem[] => {
  const all = Array.isArray(picked) ? picked : [picked]
  const capture = all[0]
  const one = all.length === 1 && !also?.refs.length
  const n = all.length
  const ids = all.map((each) => each.id)
  const live = all.filter((each) => each.status !== 'discarded')
  const inbox = all.filter((each) => each.status === 'open')
  // Several picked: done to all of them at once, then the picks let go.
  const then = (work: () => unknown): (() => void) => (): void => void Promise.resolve(work()).then(() => one || after())
  const every = (test: (each: CaptureMeta) => boolean): boolean => all.every(test)
  const things = live.map((each) => ({ type: 'capture' as const, id: each.id }))
  const refs: BinRef[] = [...live.map((each) => ({ type: 'capture', id: each.id, status: each.status })), ...(also?.refs ?? [])]
  const bin: RowItem[] = [refs.length > 0 && 'separator', refs.length > 0 && binItem(refs, one ? undefined : after)]
  // What is picked, said at the head when it is a mix: "3 terms, 2 links" (the owner, 28 Nov: "i anticipate confusion").
  const mixed = [...new Set(all.map((each) => each.kind))].map((kind) => {
    const count = all.filter((each) => each.kind === kind).length
    const type = CAPTURE_TYPES.find((each) => each.id === kind)
    return `${num(count)} ${(count === 1 ? type?.label ?? 'note' : type?.many ?? 'notes').toLowerCase()}`
  })
  const head: RowItem[] = [...(also?.rows ?? []), !one && mixed.length > 1 && { heading: mixed.join(', ') }]
  // Another book is rare: inside Export, never among everyday lines.
  const book = live.length > 0 && moveToBookItem(live.map((each) => ({ table: 'captures' as const, id: each.id })), live.map((each) => ({ type: 'capture', id: each.id, status: each.status })))
  // The list's own lines: taking it out of its folder (where it goes), then its copies.
  const [placed, copies] = splitAtRule(keep)
  // No plain “Open” line: a click or ↵ on the row opens it (the owner, 19 Dec: "the most basic open (via enter) is too
  // obvious to take up space"). Archived, it is put away: its menu brings it back (where it came from) or bins it, and
  // opens or copies it to read it (the owner, 19 Dec: "why am i getting such options on an archived item?").
  if (all.every((each) => !!each.archivedAt && each.status !== 'discarded')) return plain([
    ...head,
    // Its two ways out together, so “Where it went” is never a heading-less line of one.
    { island: 'Where it went', rows: [...(one ? [bringBackLine('captures', capture.id, capture.label)] : [{ id: 'back', label: `Bring back ${num(n)}`, run: then(() => archive('captures', ids, false)) }]), binItem(refs, one ? undefined : after)] },
    { island: NOTE_ISLANDS.look, rows: one ? openItems('capture', capture.id, true) : [] },
    { island: NOTE_ISLANDS.copy, rows: [one && copyLinkItem(capture.id, capture.label)] },
    ...(pick ? ['separator' as const, ...pickLines(refs.length || n, pick)] : [])
  ])
  const kind = live.length > 0 && kindItem(live, after)
  // An Inbox note is not settled yet: what it is and where it goes, nothing meant for kept notes (the owner, 19 Dec:
  // "why did you make this longer?", "why am i locking an inbox item? it has to go somewhere first").
  if (inbox.length === all.length) return plain([
    ...head,
    ...noteIslands<RowItem>('inbox', n, {
      kind,
      toWriting: () => void exitMany(ids, 'writing').then((went) => went && !one && after()),
      move: () => askFolder(things),
      clue: then(() => addToQuestion(ids))
    }),
    ...bin
  ])
  // Kept, or a mix with Inbox notes: the kept notes' islands, each line counted by the notes it acts on. Remembering
  // and the marks go on the kept ones only; those already marked are not marked again, and when all are, the line takes
  // the mark off them.
  const kept = live.filter((each) => each.status !== 'open')
  const keptIds = kept.map((each) => each.id)
  const gemmable = kept.filter((each) => each.status === 'filed' && !each.rememberedAt)
  const marked = kept.filter((each) => !!each.rememberedAt)
  const remember: RowItem = !kept.length ? false
    : one ? rememberLine(capture.id, !!capture.rememberedAt)
      : gemmable.length ? { id: 'promoted', label: `Remember ${num(gemmable.length)}`, hint: REMEMBER_HINT, keys: 'P', run: () => void exitMany(gemmable.map((each) => each.id), 'promoted').then((went) => went && after()) }
        : marked.length ? { id: 'forget', label: `Stop remembering ${num(marked.length)}`, keys: 'P', run: then(() => Promise.all(marked.map((each) => forget(each.id)))) } : false
  const pinnedAll = kept.every((each) => !!each.pinnedAt)
  const lockedAll = kept.every((each) => lockedIn(each.fields))
  // Only a note open in front can have cards drafted from its words (note-questions.tsx).
  const study: RowItem = one && { id: 'study', ...STUDY, can: () => questionsFit() && openNoteIn(frontPane() ?? '')?.id === capture.id, run: () => makeQuestions() }
  // Into the reading queue: any note but a term.
  const queue = one ? capture.kind !== 'word' && queueMenu(capture.id) : !every((each) => each.kind === 'word') && queueMenu(ids)
  const islands = noteIslands<RowItem>('kept', kept.length, {
    kind,
    remember,
    pin: kept.length ? { on: pinnedAll, run: then(() => pinMany('captures', keptIds, !pinnedAll)) } : undefined,
    lock: kept.length ? { on: lockedAll, run: then(() => lockMany('captures', keptIds, !lockedAll)) } : undefined,
    move: () => askFolder(things),
    snooze: one && snoozeItems('capture', capture, () => onPick?.(capture.id)),
    archive: { on: every((each) => !!each.archivedAt), run: then(() => archive('captures', ids, !every((each) => !!each.archivedAt))) },
    study,
    clue: every((each) => each.status === 'open' || each.status === 'filed') ? then(() => addToQuestion(ids, undefined, { kept: every((each) => each.status === 'filed') })) : undefined,
    // Its other ways in, as the “⋯” has them under “Open in…”: a click opens it.
    look: one ? [...openItems('capture', capture.id, true), { label: 'Stick on the desktop', run: () => stickOnDesktop('capture', capture.id) }, queue] : [queue],
    copies: [
      ...copies,
      { label: 'Export', items: [
        one && copyLinkItem(capture.id, capture.label),
        one && { label: 'Copy text', run: () => copy(capture.label) },
        'separator',
        one && cardItem({ body: () => window.api.captures.get(capture.id).then((each) => each?.body), title: capture.label, attribution: capture.attribution, medium: capture.medium, document: `capture-${capture.id}` }),
        'separator',
        { label: 'Save attachments…', run: () => void saveAttachments(live.map((each) => ({ table: 'captures' as const, id: each.id }))) },
        one && { label: 'Publish as a website…', run: () => void publishSite(capture.id) },
        'separator',
        book
      ] }
    ]
  })
  // Some picked are out of the Inbox some other way (done with, given to a task): their way back, with where it goes.
  const backs = one && capture.status !== 'filed' ? captureWays(capture).filter((way) => way.id === 'back').map(({ hint: _, ...way }) => way) : []
  // Private stays with the note's own marks, after the lock; “Take out of …” after “Move to…”, where a list gives it.
  const privately = kept.length > 0 && privateLine(kept.length, { on: kept.every((each) => !!each.private), run: then(() => privateMany('captures', keptIds, !kept.every((each) => !!each.private))) })
  return plain([
    ...head,
    ...islands.map((island) => (island.island === NOTE_ISLANDS.where ? { ...island, rows: [...backs, ...island.rows.slice(0, 1), ...placed, ...island.rows.slice(1)] }
      : island.island === NOTE_ISLANDS.note ? { ...island, rows: [...island.rows, privately] } : island)),
    // Picking in the list, then the Bin last, as on every card's menu.
    ...(pick ? ['separator' as const, ...pickLines(refs.length || n, pick)] : []),
    ...bin
  ])
}

/**
 * The lines whose hint the owner's menus keep under their name (19 Dec): what remembering, the lock, the Inbox's two
 * moves, Archive, study cards and a clue each do. Every other line is its name alone (the owner, 19 Dec: "why did you
 * make this longer?").
 */
const HINTED = new Set(['writing', 'folder', 'clue', 'promoted', 'lock', 'archive', 'study'])
/** A menu's lines by their names alone, all the way in, but for HINTED; a line greyed out keeps the words saying why. */
const plain = (rows: RowItem[]): RowItem[] => rows.map((row): RowItem => {
  if (!row || row === 'separator') return row
  if ('island' in row) return { ...row, rows: plain(row.rows) }
  if ('items' in row) return { ...row, items: plain(row.items) }
  if ('run' in row && row.hint && !row.disabled && !HINTED.has(row.id ?? '')) return { ...row, hint: undefined }
  return row
})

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
    voice: capture.kind === 'task' || capture.kind === 'todo' || capture.kind === 'word' ? undefined : voiceOf({ gem: !!capture.rememberedAt, kind: capture.kind, attribution: capture.attribution, medium: capture.medium, label: capture.label, location: fieldOf(capture.fields, 'location') }),
    private: !!capture.private,
    // A Lookup, as a dictionary sets it: the word, then its meaning (lib/headword.ts; the title itself is never changed).
    head: capture.kind === 'word' ? { ...headword(text, capture.meaning), asked: capture.lookup === 'asked', where: capture.medium || undefined } : undefined,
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
