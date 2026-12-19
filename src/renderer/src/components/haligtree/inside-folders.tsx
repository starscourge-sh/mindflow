import { createContext, useEffect, useMemo, useRef, type RefObject } from 'react'
import { chime } from '@/lib/sound'
import { haligtree, useLive, type KeptNote } from '@/lib/haligtree'
import { keepIn, useCaptureFolderOf, useFolders, type Folder, type FolderKind } from '@/lib/folders'
import { GEM_LIST, groups } from '@/lib/groups'
import { type Selecting } from '@/lib/one-or-many'
import { num } from '../../../../main/dates'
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
  const gems = useLive(() => (on ? haligtree.gems() : Promise.resolve([])), [] as KeptNote[], [on], ['item'], 'kept:gems')
  const questions = useLive(() => (on ? haligtree.questions() : Promise.resolve([])), [] as KeptNote[], [on], ['item'], 'kept:questions')
  const captures = useCaptures(true, on)
  // Every note lives in captures, a gem and a question too (kept things, 19 Dec): one map says where each is kept.
  const homes = useCaptureFolderOf()
  const folders = useFolders()
  const pinned = useLive(haligtree.pinnedQuestions, [] as Awaited<ReturnType<typeof haligtree.pinnedQuestions>>)
  const byId = useMemo(() => new Map<string, Kept>([...gems, ...questions, ...captures.map(fromCapture)].map((one) => [one.id, one])), [gems, questions, captures])
  return { byId, homes, folders, inView: new Set(pinned.map((one) => one.id)) }
}

/**
 * A note's lines about where it is kept, and its copies: the same wherever its menu opens, for one or several. `list`:
 * the list each is drawn by, where it stays when taken out of its folder and where its copy goes (Writing's when not said).
 */
export function placeLines(these: { type: FolderKind; id: string; list?: KeptList }[], homes: Record<string, string>, folders: Folder[], done: () => void = () => undefined): RowItem[] {
  const n = these.length
  const kept = [...new Set(these.map((one) => homes[one.id]).filter(Boolean))]
  const said = (one: (typeof these)[number]): string => (one.type === 'task' ? 'task' : one.list ?? 'writing')
  const types = [...new Set(these.map(said))]
  const stays: Record<string, string> = { writing: 'Stays in Writing, at its top', gem: 'Stays in Gems', question: 'Stays in Questions', task: 'Stays in Tasks' }
  // Gems and notes have a copy made of them, and their links read, here (main/groups.ts, both tables); tasks do not.
  const written = these.every((one) => one.type !== 'task')
  const ids = these.map((one) => one.id)
  return [
    kept.length > 0 && {
      label: kept.length === 1 ? `Take out of ${folders.find((one) => one.id === kept[0])?.name ?? 'its folder'}` : 'Take out of their folders',
      hint: types.length === 1 ? stays[types[0]] : undefined,
      run: () => void keepIn(these.filter((one) => homes[one.id]), null)
    },
    written && 'separator',
    written && {
      label: n > 1 ? `Duplicate ${num(n)} notes` : 'Duplicate',
      // Each beside its own, in its own list's order: a gem among Gems, a question among Questions.
      run: () => void Promise.all(([['gem', GEM_LIST], ['question', 'question'], ['writing', 'writing']] as const).map(([shown, list]) => {
        const mine = these.filter((one) => said(one) === shown).map((one) => one.id)
        return mine.length ? groups.clone(list, mine) : []
      })).then((lists) => lists.flat()).then((made) => (chime('copy'), done(), toast(n > 1 ? `Duplicated ${num(n)} notes` : 'Duplicated', () => void groups.unclone(made))))
    },
    // For one as for several (the owner, 12 Dec: "why the inconsistency"): one note's menu had no way to its web links.
    written && {
      label: n > 1 ? `Copy web links from ${num(n)}` : 'Copy its web links',
      run: () => void groups.links(ids).then((links) => (links.length ? copy(links.join('\n'), `Copied ${links.length === 1 ? 'one link' : `${num(links.length)} links`}`) : refuse(n > 1 ? 'No web links in these notes' : 'No web link in this note')))
    }
  ]
}

/** The one right-click menu of a note of any kind, or of several: each kind's own builder, the same on every surface. */
export function noteMenu(these: Kept[], { open, onOpen, keep = [], pick, after = () => undefined, shown = false, page }: {
  open: () => void; onOpen?: (type: string, id: string) => void; keep?: RowItem[]; pick?: Selecting; after?: () => void
  /** A question on quick capture's list. */ shown?: boolean
  /** Gems: a new page from them. */ page?: () => void
}): RowItem[] {
  const captures = these.flatMap((one) => one.capture ?? [])
  if (captures.length === these.length) return captureMenu(captures, { onPick: open, after, pick, keep })
  if (captures.length) return manyMenu(these.map((one) => ({ type: 'capture', id: one.id, title: one.title, private: !!one.private, status: one.capture?.status ?? one.status })), { pick, after })
  return these.every((one) => one.kind === 'question') ? questionRowMenu(these, shown, { open, onOpen, keep, pick, after }) : gemMenu(these, open, { keep, pick, after, page })
}

/** A note of any kind as its own list draws it, its menu made the first time it is asked for. */
export function keptEntry(one: Kept, menu: () => RowItem[], shown = false, at?: string): Entry {
  if (!one.capture && one.kind !== 'question') return itemEntry(one, menu, at)
  let made: RowItem[] | undefined
  return Object.defineProperty({ ...(one.capture ? captureEntry(one.capture) : questionEntry(one, shown)) }, 'menu', { get: () => (made ??= menu()), enumerable: true, configurable: true }) as Entry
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

/** In no folder's list that holds pages or gems (a folder's Notes): the folders' rows pick among themselves, as Home's do. */
export function useOwnRows(on: boolean, walk: (things: RoundRows['things']) => Kept[], writing = false,
  /** Where its keys (Esc, ⌘A, ⌘G) answer: on a row hung in a folder, or anywhere in the list that holds these rows too. */
  within = '[data-folder-thing]',
  /** Searched: only what matches stands, the folders holding it open on it (FolderRows). */
  query = '',
  /** The loose rows of a list that draws them too (the sidebar's List): drawn in Writing's groups, as the page draws them. */
  top: Kept[] | null = null): RoundRows {
  const { byId, homes, folders, inView } = useKept(on)
  const drawn = useRef<string[]>([])
  const things = (folder: string): Kept[] => [...byId.values()].filter((one) => homes[one.id] === folder && !one.archivedAt && one.capture?.status !== 'discarded' && (!query || matches(one.title, query, one.fields)))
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
    if (!writing || !on || !row || typing() || !event.metaKey || event.ctrlKey || event.altKey || event.code !== 'KeyG') return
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
    entry: (one, open) => keptEntry(one, () => several.menu({ type: 'capture', id: one.id }) ?? noteMenu([one], { open, shown: inView.has(one.id), keep: placeLines([{ type: 'capture', id: one.id, list: listOfKept(one) }], homes, folders),
      pick: { picked: several.picked({ type: 'capture', id: one.id }), all: false, toggle: () => several.toggle({ type: 'capture', id: one.id }), selectAll: several.selectAll, clear: several.clear } }), inView.has(one.id)),
    ...(writing && { grouped: folding.grouped, folds: folding.marks, top: { rows: folding.rows, folds: folding.folds } })
  }
}

