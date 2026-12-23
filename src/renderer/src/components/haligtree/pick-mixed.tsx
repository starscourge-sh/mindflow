import { useEffect, useMemo, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { chime } from '@/lib/sound'
import { isKey } from '@/lib/keys'
import { escapeLetsGo, useSelectAll } from '@/lib/select-all'
import { usePicking } from '@/lib/pick-range'
import { manyTaskItems } from './task-about'
import { binItem, moveToBin } from '@/lib/to-bin'
import { makeTasks, type TaskNote } from '@/lib/tasks'
import { enqueue, queueItems } from '@/lib/reading-queue'
import { ISLANDS, folderLine, pickLines, taskLines, type Selecting } from '@/lib/one-or-many'
import { askFolder, type FolderKind } from '@/lib/folders'
import { num } from '../../../../main/dates'
import { Button } from '@/components/ui/button'
import { Tip, typing } from './ui'
import type { MenuItem, RowItem } from './row-menu'

/** A thing on a page that mixes kinds (Home, a tag, search): enough to act on it. */
export type Pickable = { type: string; id: string; title: string; status?: string; private?: boolean | number }
const keyOf = (one: Pick<Pickable, 'type' | 'id'>): string => `${one.type}:${one.id}`
/** What can go to the Bin from a mixed page: every kind the Bin holds. */
const BINNABLE = ['capture', 'task', 'goal', 'card']
/** What can become a task: a note (in the Inbox, kept in Writing, or a gem: notes all, kept things). */
const taskable = (one: Pickable): boolean => one.type === 'capture'
/** What a folder keeps; a task among them stays in Tasks, and the move's notice says so (lib/folders.ts keepIn). */
const FILED = ['capture']
/** A kind's word, one and many, for saying which of the picked an offer leaves out. */
const KIND_WORDS: Record<string, [string, string]> = {
  capture: ['note', 'notes'], task: ['task', 'tasks'], goal: ['goal', 'goals'], card: ['card', 'cards']
}
/**
 * What an offer among the picked does not reach, said under it: "Make 47 tasks" for 56 picked read as a sum that did not
 * add up (R1, 13 Dec: Home's ⌘A said 56 selected, then offered 47 tasks and 51 to a folder). '' when it reaches them all.
 */
export const leftOut = (list: Pickable[], reached: (one: Pickable) => boolean): string => {
  const out = new Map<string, number>()
  for (const one of list) if (!reached(one)) out.set(one.type, (out.get(one.type) ?? 0) + 1)
  if (!out.size) return ''
  const parts = [...out].map(([type, n]) => `${num(n)} ${(KIND_WORDS[type] ?? ['other', 'others'])[n === 1 ? 0 : 1]}`)
  return `Not the ${parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0]}`
}
const noteOf = (one: Pickable): TaskNote =>
  one.type === 'capture' ? { id: one.id, title: one.title, private: !!one.private, capture: true, open: (one.status ?? 'open') === 'open' } : { id: one.id, title: one.title, private: !!one.private }

/** The right-click menu of several picked of mixed kinds, on every list that mixes them. `keys` false: the list leaves its keys to a search box. */
export function manyMenu(list: Pickable[], { pick, after, keys = true }: { pick?: Selecting; after: () => void; keys?: boolean }): RowItem[] {
  const tasks = list.filter(taskable)
  const reads = list.filter((one) => one.type !== 'task')
  const filed = list.filter((one) => FILED.includes(one.type))
  const bins = list.filter((one) => BINNABLE.includes(one.type)).map((one) => ({ type: one.type, id: one.id, status: one.status }))
  const notTasks = leftOut(list, taskable)
  const notFiled = leftOut(list, (each) => FILED.includes(each.type))
  const makeEach = (): void => void makeTasks(tasks.map(noteOf)).then((made) => made && after())
  const keepAll = (): void => askFolder(list.filter((one) => FILED.includes(one.type) || one.type === 'task').map((one) => ({ type: one.type as FolderKind, id: one.id })))
  // In islands, as one note's and one task's menus are: what to make of them, where they go, then the tasks' own.
  return [
    { island: ISLANDS.make, rows: tasks.length > 0 ? taskLines(tasks.length, makeEach).map((line) => (line.id === 'task' && notTasks ? { ...line, hint: notTasks } : line)) : [] },
    { island: ISLANDS.where, rows: [
      filed.length > 0 && { ...folderLine(filed.length, keepAll), keys: keys ? '⇧⌘M' : undefined, ...(notFiled && { hint: `${notFiled}: they stay where they are` }) }
    ] },
    // Its two lines in place: a submenu of two hid them a step away.
    { island: 'Reading queue', rows: reads.length > 0 ? queueItems(reads.map((each) => each.id)) : [] },
    // The tasks among them: their day, length, priority, goal and tags, as one task's menu has them.
    ...manyTaskItems(list.filter((each) => each.type === 'task').map((each) => each.id), { mixed: list.some((each) => each.type !== 'task'), after }),
    ...(pick ? ['separator' as const, ...pickLines(list.length, pick).map((line) => (line.id === 'select-all' && !keys ? { ...line, keys: undefined } : line))] : []),
    bins.length > 0 && 'separator',
    bins.length > 0 && binItem(bins, after)
  ]
}

/**
 * Picking several on a page of mixed things, the way every list picks: ⇧-click
 * (or x on the one with the focus), ⌘A for all on show, Escape to let go.
 * What is picked can be made tasks or queued to read together, each with a
 * count, a sound and one undo. `keys: false` leaves ⌘A and x to the page (a
 * search box, whose ⌘A is its words'). `current`: the row the list's own
 * keyboard is on (↑ ↓), which X and ⌫ act on. `tasksMenu`: the menu of
 * several picked that are all tasks, where the list has a task's own.
 */
export function usePickMixed(shown: Pickable[], { here = () => true, keys = true, current, tasksMenu }: { here?: () => boolean; keys?: boolean; current?: () => Pick<Pickable, 'type' | 'id'> | undefined; tasksMenu?: (ids: string[], after: () => void) => RowItem[] } = {}): {
  picked: (one: Pick<Pickable, 'type' | 'id'>) => boolean
  toggle: (one: Pick<Pickable, 'type' | 'id'>) => void
  /** A row clicked: ⌘ and ⇧ pick as Finder does and say true; a plain click lets the picked ones go and says false, so it opens. */
  click: (event: { metaKey: boolean; shiftKey: boolean; altKey: boolean }, one: Pick<Pickable, 'type' | 'id'>) => boolean
  /** ⇧↑ or ⇧↓ in a list with a keyboard cursor: the run from the row it left to the one it reached. */
  extend: (from: Pick<Pickable, 'type' | 'id'> | undefined, to: Pick<Pickable, 'type' | 'id'>) => void
  count: number
  selectAll: () => void
  clear: () => void
  bar: React.JSX.Element | null
  /** The same one bar with a page's own actions for what is picked after its count (All cards' Pause and decks): never a second bar. */
  barWith: (own: React.ReactNode) => React.JSX.Element | null
  /** The right-click menu among several picked, or null for the row's own. */
  menu: (one: Pick<Pickable, 'type' | 'id'>) => RowItem[] | null
  /** What a single row's menu adds: Select, Select all. */
  rowItems: (one: Pick<Pickable, 'type' | 'id'>) => MenuItem[]
} {
  const [chosen, setChosen] = useState<string[]>([])
  // One thing shows in two places on Home: picked once, counted once.
  // Each read once per list and per pick, by key, so a page of 30,000 cards picks all with ⌘A and asks "is this one
  // picked?" of each row at once (a list's includes per row was 450 million compares there, 18 Dec).
  const { all, byKey, order } = useMemo(() => {
    const byKey = new Map(shown.map((one) => [keyOf(one), one]))
    return { all: [...byKey.values()], byKey, order: [...byKey.keys()] }
  }, [shown])
  const live = useMemo(() => chosen.filter((key) => byKey.has(key)), [chosen, byKey])
  const liveSet = useMemo(() => new Set(live), [live])
  const list = useMemo(() => live.map((key) => byKey.get(key)!), [live, byKey])
  const picking = usePicking(order, live, setChosen)
  const toggle = (one: Pick<Pickable, 'type' | 'id'>): void => picking.toggle(keyOf(one))
  const clear = (): void => (chime('off'), setChosen([]))
  // ⌫ on what is picked (or the row with the focus): to the Bin at once, with Undo.
  const refsOf = (keys: string[]): { type: string; id: string; status?: string }[] =>
    keys.map((key) => byKey.get(key)).filter((one): one is Pickable => !!one && BINNABLE.includes(one.type)).map((one) => ({ type: one.type, id: one.id, status: one.status }))
  const toBin = (keys: string[]): void => {
    const refs = refsOf(keys)
    if (!refs.length) return
    void moveToBin(refs).then((n) => n && setChosen([]))
  }
  // This render's own, for a key heard by a listener set up in an earlier one.
  const reached = useRef(current)
  reached.current = current
  const focused = (): string | undefined => {
    const row = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>('[data-pick], [data-drag-open]')
    const on = reached.current?.()
    return row?.dataset.pick ?? row?.dataset.dragOpen ?? (on && keyOf(on))
  }
  const selectAll = useSelectAll(() => order, live, setChosen, { here, enabled: keys, onDelete: toBin, current: focused, titleOf: (key) => byKey.get(key)?.title })
  // Every key picked is one on show (live), so all are picked when the counts meet.
  const allPicked = all.length > 0 && live.length === all.length
  const now = useRef(live)
  now.current = live
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (!here() || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      if ((!typing() || !keys) && escapeLetsGo(event, now.current.length, clear, { stop: true })) return
      if (!keys || typing() || !isKey(event, 'X')) return
      const key = focused()
      if (!key) return
      const [type, ...rest] = key.split(':')
      event.preventDefault()
      toggle({ type, id: rest.join(':') })
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [keys]) // eslint-disable-line react-hooks/exhaustive-deps

  const tasks = list.filter(taskable)
  // An offer that reaches only some of them says which it leaves out, under its line, so its count adds up to the picked.
  const notTasks = leftOut(list, taskable)
  const notFiled = leftOut(list, (each) => FILED.includes(each.type))
  const reads = list.filter((one) => one.type !== 'task')
  const makeEach = (): void => void makeTasks(tasks.map(noteOf)).then((made) => made && setChosen([]))
  const queue = (next: boolean): void => void enqueue(reads.map((one) => one.id), next).then(() => setChosen([]))
  // Into one folder, from the one picker (folder-picker.tsx), the tasks among them sent too so the notice says they stay.
  const filed = list.filter((one) => FILED.includes(one.type))
  const keepAll = (at?: Element | null): void => askFolder(list.filter((one) => FILED.includes(one.type) || one.type === 'task').map((one) => ({ type: one.type as FolderKind, id: one.id })), at)
  const barWith = (own: React.ReactNode): React.JSX.Element | null => live.length ? (
    <span data-picked-bar className="flex flex-wrap items-center gap-1">
      <span className="mr-1 text-sm font-medium whitespace-nowrap text-foreground tabular-nums">{num(live.length)} selected</span>
      {own}
      {tasks.length > 0 && (
        <Tip label={notTasks ? `A task for each, linked to its note. ${notTasks}` : 'A task for each, linked to its note'}>
          <Button variant="secondary" size="sm" onClick={makeEach}>{tasks.length === 1 ? 'Make it a task' : `Make ${num(tasks.length)} tasks`}</Button>
        </Tip>
      )}
      {reads.length > 0 && (
        <Tip label="At the end of your reading queue; ⌥-click to read them next">
          <Button variant="ghost" size="sm" onClick={(event) => queue(event.altKey)}>Add to queue</Button>
        </Tip>
      )}
      {filed.length > 0 && (
        <Tip label={`Into a folder you find or pick, or Writing's top${notFiled ? `. ${notFiled}: they stay where they are` : ''}${keys ? '  ⇧⌘M' : ''}`}>
          <Button variant="ghost" size="sm" onClick={(event) => keepAll(event.currentTarget)}>{filed.length === live.length ? 'Move to…' : `Move ${num(filed.length)} to…`}</Button>
        </Tip>
      )}
      {list.some((one) => BINNABLE.includes(one.type)) && (
        <Tip label={`Into the Bin, where ${live.length === 1 ? 'it' : 'they'} can come back${keys ? '  ⌫' : ''}`}>
          <Button variant="ghost" size="sm" onClick={() => toBin(live)}>Move to the Bin</Button>
        </Tip>
      )}
      {!allPicked && <Tip label={keys ? 'Everything on show  ⌘A' : 'Everything found'}><Button variant="ghost" size="sm" onClick={selectAll}>Select all</Button></Tip>}
      <Tip label="Clear the selection  Esc"><Button variant="ghost" size="icon-sm" aria-label="Clear the selection" onClick={clear}><X className="size-3.5" /></Button></Tip>
    </span>
  ) : null
  const bar = barWith(null)
  // Among several picked of mixed kinds, the lines every list shares, in the same words and order as one row's menu
  // says them, with the count (lib/one-or-many.ts): what they can become, where they go, the tasks' own day and
  // priority, picking, the Bin last.
  const menu = (one: Pick<Pickable, 'type' | 'id'>): RowItem[] | null => {
    if (!liveSet.has(keyOf(one)) || live.length < 2) return null
    const pick = { picked: true, all: allPicked, toggle: () => toggle(one), selectAll, clear }
    const after = (): void => setChosen([])
    return tasksMenu && list.every((each) => each.type === 'task') ? [...tasksMenu(list.map((each) => each.id), after), 'separator', ...pickLines(list.length, pick)] : manyMenu(list, { pick, after, keys })
  }
  // What a single row's menu adds: picking it, the same lines as above for one.
  const rowItems = (one: Pick<Pickable, 'type' | 'id'>): MenuItem[] => ['separator', ...pickLines(1, { picked: liveSet.has(keyOf(one)), all: allPicked, toggle: () => toggle(one), selectAll, clear }).map((line) => (line.id === 'select' ? { ...line, keys: '⌘-click' } : line.id === 'select-all' && !keys ? { ...line, keys: undefined } : line))]
  return { picked: (one) => liveSet.has(keyOf(one)), toggle, click: (event, one) => picking.click(event, keyOf(one)), extend: (from, to) => picking.extend(from && keyOf(from), keyOf(to)), count: live.length, selectAll, clear, bar, barWith, menu, rowItems }
}

