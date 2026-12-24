import { createContext, useEffect, useMemo, useRef, type RefObject } from 'react'
import { chime } from '@/lib/sound'
import { isKey } from '@/lib/keys'
import { NO_TASKS, haligtree, useLive, type KeptNote } from '@/lib/haligtree'
import { useCaptureFolderOf, useFolders, type Folder } from '@/lib/folders'
import { GEM_LIST, groups } from '@/lib/groups'
import { duplicateLine, linksLine, type Copies, type Line, type Selecting } from '@/lib/one-or-many'
import { age, num } from '../../../../main/dates'
import { captureEntry, captureMenu, useCaptures, type CaptureMeta } from '../capture-list'
import { gemMenu, itemEntry, useFolding } from './items-view'
import { useOwnOrder } from '@/lib/notes'
import type { Folds, GroupView } from './kept-groups'
import { matches, type Entry } from './note-list'
import { manyMenu, usePickMixed } from './pick-mixed'
import { questionEntry, questionRowMenu } from './questions-view'
import { copy, type RowItem } from './row-menu'
import { refuse, toast, typing } from './ui'

/**
 * What a folder holds, as the lists themselves hold it: the same facts, drawn by the same row, under the same menu. A
 * cut-down copy of a list's row stood here, with 6 of its 15 menu lines, no private blur and no picking (the owner, 16 Dec:
 * "why are you failing to literally copy?"). Nothing about a note in a folder is worked out twice now.
 */

/**
 * Every row here is a note (kept things, 19 Dec): a gem or a question as Gems and Questions list it, or a note of
 * Writing's or the Inbox's as its own list has it (`capture`), told in the same facts, so one sort, one filter and one
 * search serve all.
 */
export type Kept = KeptNote & { capture?: CaptureMeta }
/** The list a row is drawn by: Writing's (or the Inbox's) own, Questions', or Gems'. */
export type KeptList = 'writing' | 'question' | 'gem'
export const listOfKept = (one: Kept): KeptList => (one.capture ? 'writing' : one.kind === 'question' ? 'question' : 'gem')
/** A note as the kept lists read it: one sort, one filter, one search for every kind. */
export const fromCapture = (one: CaptureMeta): Kept => ({
  id: one.id, type: 'capture', capture: one, kind: one.kind, title: one.label, createdAt: one.capturedAt, updatedAt: one.editedAt,
  private: one.private, pinnedAt: one.pinnedAt, archivedAt: one.archivedAt, attribution: one.attribution, medium: one.medium, fields: one.fields,
  rememberedAt: one.rememberedAt ?? null, status: one.status
} as unknown as Kept)

/** Every gem, question and note, by id, and where each is kept. `on` false reads nothing. */
export function useKept(on = true): { byId: Map<string, Kept>; homes: Record<string, string>; folders: Folder[]; inView: Set<string> } {
  const gems = useLive(() => (on ? haligtree.gems() : Promise.resolve([])), [] as KeptNote[], [on], NO_TASKS, 'kept:gems')
  const questions = useLive(() => (on ? haligtree.questions() : Promise.resolve([])), [] as KeptNote[], [on], NO_TASKS, 'kept:questions')
  const captures = useCaptures(true, on)
  // Every note lives in captures, a gem and a question too (kept things, 19 Dec): one map says where each is kept.
  const homes = useCaptureFolderOf()
  const folders = useFolders()
  const pinned = useLive(haligtree.pinnedQuestions, [] as Awaited<ReturnType<typeof haligtree.pinnedQuestions>>)
  const byId = useMemo(() => new Map<string, Kept>([...gems, ...questions, ...captures.map(fromCapture)].map((one) => [one.id, one])), [gems, questions, captures])
  return { byId, homes, folders, inView: new Set(pinned.map((one) => one.id)) }
}

/**
 * A note's copy and its web links, for one or several, the same wherever its menu opens (lib/one-or-many.ts
 * `noteIslands` draws them). `list`: the list each is drawn by, where its copy goes (Writing's when not said). No way
 * “Take out of” its folder: “Move to…” offers Writing's top (the owner, 20 Dec: "why the heck does an obsidian user
 * need this...?").
 */
export function copiesOf(these: { id: string; list?: KeptList }[], done: () => void = () => undefined): Copies {
  const n = these.length
  const said = (one: (typeof these)[number]): string => one.list ?? 'writing'
  const ids = these.map((one) => one.id)
  return {
    // Each beside its own, in its own list's order: a gem among Gems, a question among Questions.
    duplicate: () => void Promise.all(([['gem', GEM_LIST], ['question', 'question'], ['writing', 'writing']] as const).map(([shown, list]) => {
      const mine = these.filter((one) => said(one) === shown).map((one) => one.id)
      return mine.length ? groups.clone(list, mine) : []
    })).then((lists) => lists.flat()).then((made) => (chime('copy'), done(), toast(n > 1 ? `Duplicated ${num(n)} notes` : 'Duplicated', () => void groups.unclone(made)))),
    // For one as for several (the owner, 12 Dec: "why the inconsistency"): one note's menu had no way to its web links.
    links: () => void groups.links(ids).then((links) => (links.length ? copy(links.join('\n'), `Copied ${links.length === 1 ? 'one link' : `${num(links.length)} links`}`) : refuse(n > 1 ? 'No web links in these notes' : 'No web link in this note')))
  }
}

/** The same two as menu lines, for a list whose menu is not a note's (a goal's, Writing's groups). */
export const copyLines = (these: { id: string; list?: KeptList }[], done?: () => void): Line[] => {
  const made = copiesOf(these, done)
  return [duplicateLine(these.length, made.duplicate), linksLine(these.length, made.links)]
}

/** The one right-click menu of a note of any kind, or of several: each kind's own builder, the same on every surface. */
export function noteMenu(these: Kept[], { onOpen, keep = [], pick, after = () => undefined, shown = false, page }: {
  /** Taken for its callers' sake: nothing in a note's menu opens it now (a click does). */ open: () => void
  onOpen?: (type: string, id: string) => void
  /** The list's own lines for where they are (Writing's groups, “Mark as sorted”). */ keep?: RowItem[]
  pick?: Selecting; after?: () => void
  /** A question on quick capture's list. */ shown?: boolean
  /** Gems: a new page from them. */ page?: () => void
}): RowItem[] {
  const captures = these.flatMap((one) => one.capture ?? [])
  // Their copy and web links, each made beside its own list's.
  const copy = copiesOf(these.map((one) => ({ id: one.id, list: listOfKept(one) })), after)
  if (captures.length === these.length) return captureMenu(captures, { after, pick, keep, copy })
  if (captures.length) return manyMenu(these.map((one) => ({ type: 'capture', id: one.id, title: one.title, private: !!one.private, status: one.capture?.status ?? one.status })), { pick, after })
  return these.every((one) => one.kind === 'question') ? questionRowMenu(these, shown, { onOpen, keep, copy, pick, after }) : gemMenu(these, { keep, copy, pick, after, page })
}

/** A note of any kind as its own list draws it. */
export function keptEntry(one: Kept, menu: () => RowItem[], shown = false, at?: string): Entry {
  if (!one.capture && one.kind !== 'question') return itemEntry(one, menu, at)
  // Its age by the date asked for (`at`: when it was edited, under “Edited”), as a gem's row says it.
  return { ...(one.capture ? captureEntry(one.capture) : questionEntry(one, shown)), ...(at && { age: age(at) }), menu }
}

/** The list the folders' rows stand in: what hangs in an unfolded folder is in its order, its search, its picks and its menus. */
/** A row by its id, or a group of them and what it holds, in order. */
export type Grouped = string | { group: GroupView; parts: Grouped[] }
export const idsIn = (one: Grouped): string[] => (typeof one === 'string' ? [one] : one.parts.flatMap(idsIn))
/** Those on show: a folded group shows its heading alone. */
export const onShowIn = (one: Grouped): string[] => (typeof one === 'string' ? [one] : one.group.open ? one.parts.flatMap(onShowIn) : [])

export type RoundRows = {
  /** What one folder holds, filtered, searched and sorted as the list is. */
  things: (folder: string) => Kept[]
  entry: (one: Kept, open: () => void) => Entry
  picked: (one: Kept) => boolean
  /** ⌘ and ⇧ pick, and say true; a plain click lets the picked ones go and says false, so the row opens. */
  click: (event: React.MouseEvent, one: Kept) => boolean
  /** ⇧↑ ⇧↓ (⇧K ⇧J) walking the rows by id: the run grows or shrinks to the row reached, as ⇧-click picks it. */
  extend?: (from: string | undefined, to: string) => void
  /** Searching: only what matches stands, its folders open on it. */
  query: string
  /** The rows drawn under folders now, top to bottom, for a run picked across them. */
  drawn: RefObject<string[]>
  /** These rows in the list's groups, and what those answer to; left out where the list has none. */
  grouped?: (ids: string[]) => Grouped[]
  folds?: Pick<Folds, 'renaming' | 'suggested' | 'onRenaming' | 'born' | 'onFold' | 'noun'>
  /** Writing's groups round the loose rows given (`top`): those rows in their groups, and the groups' panels. */
  top?: { rows: Kept[] | null; folds: ReturnType<typeof useFolding<Kept>>["folds"] }
}
export const RoundRowsContext = createContext<RoundRows | null>(null)

/** What the list these folders stand over is searched for, '' when it is not: only what matches stands (FolderRows). */
export const SearchedContext = createContext('')
/** Kept in its folder and in sight there, and a match for the words searched. */
const standsIn = (one: Kept, query: string): boolean => !one.archivedAt && one.capture?.status !== 'discarded' && (!query || matches(one.title, query, one.fields))
/** What a search finds in the folders under this one, at any depth: notes, and folders by their own name. For the list
 *  they stand over: its count, and whether “Nothing matches” is true. Not searched, nothing is read. */
export function useFoundUnder(parent: string | null, query: string): { notes: number; folders: number } {
  const { byId, homes, folders } = useKept(!!query)
  if (!query) return { notes: 0, folders: 0 }
  const under = (id: string | null): Folder[] => folders.filter((one) => !one.archived && (one.parent ?? null) === id).flatMap((one) => [one, ...under(one.id)])
  const inside = under(parent)
  const ids = new Set(inside.map((one) => one.id))
  return { notes: [...byId.values()].filter((one) => ids.has(homes[one.id]) && standsIn(one, query)).length, folders: inside.filter((one) => named(one, query)).length }
}
/** A folder found by its own name. */
export const named = (one: Folder, query: string): boolean => one.name.toLowerCase().includes(query.toLowerCase())

/** In no folder's list that holds pages or gems (a folder's Notes): the folders' rows pick among themselves, as Home's do. */
export function useOwnRows(on: boolean, walk: (things: RoundRows['things']) => Kept[], writing = false,
  /** Where its keys (Esc, ⌘A, ⌘G) answer: on a row hung in a folder, or anywhere in the list that holds these rows too. */
  within = '[data-folder-thing]',
  /** Searched: only what matches stands, the folders holding it open on it (FolderRows). */
  query = '',
  /** The loose rows of a list that draws them too (the sidebar's List): drawn in Writing's groups, as the page draws them. */
  top: Kept[] | null = null): RoundRows {
  const { byId, homes, inView } = useKept(on)
  const drawn = useRef<string[]>([])
  const things = (folder: string): Kept[] => [...byId.values()].filter((one) => homes[one.id] === folder && standsIn(one, query))
    .sort((a, b) => (b.updatedAt ?? b.createdAt).localeCompare(a.updatedAt ?? a.createdAt))
  const shown = on ? walk(things) : []
  const several = usePickMixed(shown.map((one) => ({ type: 'capture', id: one.id, title: one.title, private: one.private, status: one.capture?.status ?? one.status })),
    { here: () => on && !!document.activeElement?.closest(within) })
  // Writing's groups (⌘G), as its page draws them: the notes of an unfolded folder in their panels, and ⌘G or ⇧⌘G on
  // those picked here makes or takes apart one in place. With no list round it (the sidebar), only the list's did.
  const notes = useMemo(() => (writing ? [...byId.values()].filter((one) => !!one.capture) : []), [writing, byId])
  const ownWriting = useOwnOrder('writing')
  const picked = shown.filter((one) => several.picked({ type: 'capture', id: one.id })).map((one) => one.id)
  const folding = useFolding('writing', notes, (a, b) => ownWriting.compare(a.id, b.id) || b.createdAt.localeCompare(a.createdAt), ownWriting.order, top, false, () => several.clear(), picked, () => undefined)
  const keys = useRef<(event: KeyboardEvent) => void>(() => undefined)
  keys.current = (event) => {
    const row = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>(within) && (document.activeElement as HTMLElement).closest<HTMLElement>('[data-folder-thing], button[data-row][data-id]')
    if (!writing || !on || !row || typing() || !isKey(event, '⌘G', '⇧⌘G')) return
    const these = (picked.length ? picked : [row.dataset.folderThing ?? row.dataset.id!]).filter((id) => !!byId.get(id)?.capture)
    if (!these.length) return
    event.preventDefault()
    event.stopPropagation()
    if (event.shiftKey) folding.ungroup(these)
    else folding.groupNew(these)
  }
  useEffect(() => {
    if (!writing) return
    const onKey = (event: KeyboardEvent): void => keys.current(event)
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [writing])
  return {
    things, drawn, query,
    picked: (one) => several.picked({ type: 'capture', id: one.id }),
    click: (event, one) => several.click(event, { type: 'capture', id: one.id }),
    extend: (from, to) => {
      const [a, b] = [from ? byId.get(from) : undefined, byId.get(to)]
      if (b) several.extend(a && { type: 'capture', id: a.id }, { type: 'capture', id: b.id })
    },
    entry: (one, open) => keptEntry(one, () => several.menu({ type: 'capture', id: one.id }) ?? noteMenu([one], { open, shown: inView.has(one.id),
      pick: { picked: several.picked({ type: 'capture', id: one.id }), all: false, toggle: () => several.toggle({ type: 'capture', id: one.id }), selectAll: several.selectAll, clear: several.clear } }), inView.has(one.id)),
    ...(writing && { grouped: folding.grouped, folds: folding.marks, top: { rows: folding.rows, folds: folding.folds } })
  }
}

