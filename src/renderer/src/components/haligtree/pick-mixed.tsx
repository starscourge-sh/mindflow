import { useEffect, useMemo, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { chime } from '@/lib/sound'
import { escapeLetsGo, useSelectAll } from '@/lib/select-all'
import { usePicking } from '@/lib/pick-range'
import { manyTaskItems } from './late-tasks'
import { binItem, moveToBin } from '@/lib/to-bin'
import { makeTasks, type TaskNote } from '@/lib/tasks'
import { enqueue, queueMenu } from '@/lib/reading-queue'
import { folderLine, pickLines, taskLines, type Selecting } from '@/lib/one-or-many'
import { askFolder, type FolderKind } from '@/lib/folders'
import { num } from '../../../../main/dates'
import { Button } from '@/components/ui/button'
import { Tip, typing } from './ui'
import type { MenuItem, RowItem } from './row-menu'

/** A thing on a page that mixes kinds (Home, a tag, search): enough to act on it. */
export type Pickable = { type: string; id: string; title: string; status?: string; private?: boolean | number }
const keyOf = (one: Pick<Pickable, 'type' | 'id'>): string => `${one.type}:${one.id}`
/** What can go to the Bin from a mixed page: every kind the Bin holds. */
const BINNABLE = ['capture', 'task', 'nugget', 'article', 'question', 'goal']
/** What can become a task: a capture (still in the inbox, or it is skipped and said), a gem, a piece of writing. */
const taskable = (one: Pickable): boolean => one.type === 'capture' || one.type === 'nugget' || one.type === 'article'
/** What a folder keeps; a task among them stays in Tasks, and the move's notice says so (lib/folders.ts keepIn). */
const FILED = ['capture', 'nugget', 'article', 'question']
/** A kind's word, one and many, for saying which of the picked an offer leaves out. */
const KIND_WORDS: Record<string, [string, string]> = {
  capture: ['note', 'notes'], nugget: ['gem', 'gems'], article: ['page', 'pages'], task: ['task', 'tasks'], question: ['question', 'questions'], goal: ['goal', 'goals']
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
  return [
    ...(tasks.length > 0 ? taskLines(tasks.length, makeEach).map((line) => (line.id === 'task' && notTasks ? { ...line, hint: notTasks } : line)) : []),
    reads.length > 0 && queueMenu(reads.map((each) => each.id)),
    filed.length > 0 && { ...folderLine(filed.length, keepAll), keys: keys ? '⇧⌘M' : undefined, ...(notFiled && { hint: `${notFiled}: they stay where they are` }) },
    'separator',
    // The tasks among them: their day, priority and tags, as one task's menu has them.
    ...manyTaskItems(list.filter((each) => each.type === 'task').map((each) => each.id), { mixed: list.some((each) => each.type !== 'task'), after }),
    list.some((each) => each.type === 'task') && 'separator',
    ...(pick ? pickLines(list.length, pick).map((line) => (line.id === 'select-all' && !keys ? { ...line, keys: undefined } : line)) : []),
    bins.length > 0 && 'separator',
    bins.length > 0 && binItem(bins, after)
  ]
}

/**
 * Picking several on a page of mixed things, the way every list picks: ⇧-click
 * (or x on the one with the focus), ⌘A for all on show, Escape to let go.
 * What is picked can be made tasks or queued to read together, each with a
 * count, a sound and one undo. `keys: false` leaves ⌘A and x to the page (a
 * search box, whose ⌘A is its words').
 */
export function usePickMixed(shown: Pickable[], { here = () => true, keys = true }: { here?: () => boolean; keys?: boolean } = {}): {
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
  const focused = (): string | undefined => {
    const row = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>('[data-pick], [data-drag-open]')
    return row?.dataset.pick ?? row?.dataset.dragOpen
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
      if (!keys || typing() || event.key !== 'x') return
      const row = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>('[data-pick], [data-drag-open]')
      const key = row?.dataset.pick ?? row?.dataset.dragOpen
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
        <Tip label={`Out of the Inbox, into a folder you pick or make${notFiled ? `. ${notFiled}: they stay where they are` : ''}${keys ? '  ⇧⌘M' : ''}`}>
          <Button variant="ghost" size="sm" onClick={(event) => keepAll(event.currentTarget)}>{filed.length === live.length ? 'Keep in folder…' : `Keep ${num(filed.length)} in folder…`}</Button>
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
  const menu = (one: Pick<Pickable, 'type' | 'id'>): RowItem[] | null => liveSet.has(keyOf(one)) && live.length > 1
    ? manyMenu(list, { pick: { picked: true, all: allPicked, toggle: () => toggle(one), selectAll, clear }, after: () => setChosen([]), keys }) : null
  // What a single row's menu adds: picking it, the same lines as above for one.
  const rowItems = (one: Pick<Pickable, 'type' | 'id'>): MenuItem[] => ['separator', ...pickLines(1, { picked: liveSet.has(keyOf(one)), all: allPicked, toggle: () => toggle(one), selectAll, clear }).map((line) => (line.id === 'select' ? { ...line, keys: '⌘-click' } : line.id === 'select-all' && !keys ? { ...line, keys: undefined } : line))]
  return { picked: (one) => liveSet.has(keyOf(one)), toggle, click: (event, one) => picking.click(event, keyOf(one)), extend: (from, to) => picking.extend(from && keyOf(from), keyOf(to)), count: live.length, selectAll, clear, bar, barWith, menu, rowItems }
}

/** How a picked card or row looks anywhere: the accent's tint and a ring in it, plain in every theme. */
export const PICKED_MARK = 'data-[picked]:bg-[color-mix(in_srgb,var(--tt-brand-color-400)_18%,transparent)] data-[picked]:shadow-[inset_0_0_0_1.5px_color-mix(in_srgb,var(--tt-brand-color-400)_65%,transparent)]'
