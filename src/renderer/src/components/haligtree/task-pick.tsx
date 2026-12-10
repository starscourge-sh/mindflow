import { useEffect, useRef, useState } from 'react'
import { CalendarDays, CircleCheck, ListChecks, Trash2, Undo2, X } from 'lucide-react'
import { DropdownMenuItem, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger } from '@/components/ui/dropdown-menu'
import { chime, type Cue } from '@/lib/sound'
import { haligtree, whenInLine, type Task } from '@/lib/haligtree'
import { escapeLetsGo, useSelectAll } from '@/lib/select-all'
import { usePicking, type Picking } from '@/lib/pick-range'
import { binItem, moveToBin } from '@/lib/to-bin'
import { toNoteItem, toFolderItem, kidsSaid } from '@/lib/tasks'
import { askProject, groupTasks, ungroupTasks } from '@/lib/projects'
import { manyTaskItems } from './late-tasks'
import { num } from '../../../../main/dates'
import { Button } from '@/components/ui/button'
import TrashIcon from '@/components/ui/trash-icon'
import { FoldItem, MenuRows, Tip, toast, typing } from './ui'
import type { RowItem } from './row-menu'
import { bringAllBack, shiftTo } from './tasks-view'

/** The tint a picked task row takes: the same as a picked note's. */
export const PICKED_ROW = 'bg-[color-mix(in_srgb,var(--tt-brand-color-400)_18%,transparent)] shadow-[inset_0_0_0_1.5px_color-mix(in_srgb,var(--tt-brand-color-400)_65%,transparent)]'

/**
 * Several tasks picked at once, as notes are: x on the row under the cursor,
 * ⇧-click, ⌘A for every one on show, Escape to let them go. What is picked can
 * be done, moved or closed together, each with one notice, one sound and one
 * undo for the lot.
 */
export function useTaskPick(shown: Task[], cursor: number, { here, off = false, project }: { here: () => boolean; off?: boolean; /** A project's page: the picked ones can be grouped. */ project?: string }): {
  chosen: string[]
  toggle: (id: string) => void
  /** A row clicked: ⌘ and ⇧ pick as Finder does and say true; a plain click lets the picked ones go and says false, so it opens. */
  click: Picking['click']
  /** ⇧↑ and ⇧↓ from the anchor. */
  extend: Picking['extend']
  bar: React.JSX.Element | null
  menu: (task: Task) => RowItem[] | null
  /** The end of one task's own menu: Select (or Unselect) and Select all, as every list's row menu ends. */
  rowItems: (id: string) => RowItem[]
  /** Let go of the picks with no sound: what was done to them makes its own. */
  forget: () => void
} {
  const [chosen, setChosen] = useState<string[]>([])
  // Only what is still on show stays picked: a task done elsewhere drops out.
  const live = chosen.filter((id) => shown.some((task) => task.id === id))
  const picking = usePicking(shown.map((task) => task.id), live, setChosen)
  const toggle = picking.toggle
  const clear = (): void => (chime('off'), setChosen([]))
  // ⌫ on what is picked (or the row under the cursor): closed without doing, into the Bin at once, with Undo.
  const binRefs = (ids: string[]): { type: string; id: string; status?: string }[] => ids.map((id) => ({ type: 'task', id, status: shown.find((task) => task.id === id)?.status }))
  const toBin = (ids: string[]): void => void moveToBin(binRefs(ids)).then((n) => n && setChosen([]))
  const selectAll = useSelectAll(() => shown.map((task) => task.id), live, setChosen, { here, enabled: !off, onDelete: toBin, current: () => now.current.shown[now.current.cursor]?.id, titleOf: (id) => shown.find((task) => task.id === id)?.title })
  const allPicked = shown.length > 0 && shown.every((task) => live.includes(task.id))
  const now = useRef({ shown, cursor, live })
  now.current = { shown, cursor, live }
  useEffect(() => {
    if (off) return
    const onKey = (event: KeyboardEvent): void => {
      // ⇧⌘M with tasks picked: every one picked goes to the project chosen, not only the rows drawn on screen (the page
      // finder reads drawn rows, and a long list draws few: after ⌘A, ⇧⌘M moved nothing, 25 Nov).
      if (event.shiftKey && event.metaKey && !event.ctrlKey && !event.altKey && event.code === 'KeyM' && now.current.live.length && here() && !typing() && !event.defaultPrevented) {
        event.preventDefault()
        event.stopPropagation()
        return askProject(now.current.live)
      }
      if (!here() || typing() || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      if (escapeLetsGo(event, now.current.live.length, clear, { stop: true })) return
      const task = now.current.shown[now.current.cursor]
      if (event.key === 'x' && task) {
        event.preventDefault()
        toggle(task.id)
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [off]) // eslint-disable-line react-hooks/exhaustive-deps

  const picked = (): Task[] => shown.filter((task) => live.includes(task.id))
  // One notice for the lot, its sound, and an undo that puts each back as it was.
  const all = async <T,>(work: (task: Task) => Promise<T>, undo: (task: Task, was: T) => unknown, said: (n: number, was: T[]) => string, cue: Cue): Promise<void> => {
    const tasks = picked()
    if (!tasks.length) return
    setChosen([])
    const was = await Promise.all(tasks.map(work))
    chime(cue)
    toast(said(tasks.length, was), () => void Promise.all(tasks.map((task, at) => undo(task, was[at]))))
  }
  const done = (): Promise<void> => all((task) => haligtree.doneTask(task.id), (task, was) => haligtree.undoneTask(task.id, was), (n) => (n === 1 ? 'Done' : `${num(n)} done`), 'done')
  const move = (days: number): Promise<void> =>
    all(
      (task) => haligtree.saveTask(task.id, { due: shiftTo(days, task.dueAt) }).then((before) => ({ due: task.dueAt, plan: task.planFor, ...(before === true ? {} : before) })),
      (task, was) => haligtree.saveTask(task.id, was),
      (n, was) => kidsSaid(`${n === 1 ? 'Moved' : `Moved ${num(n)}`} to ${whenInLine(shiftTo(days), true)}`, ...was),
      'move'
    )

  // Picked tasks waiting in Maybe: back in the list together, one notice and one Undo (the owner, 30 Nov).
  const held = (): Task[] => picked().filter((task) => !!task.heldAt && task.status === 'open')
  const heldCount = shown.filter((task) => live.includes(task.id) && !!task.heldAt && task.status === 'open').length
  const bringBack = (): void => void bringAllBack(held()).then((n) => n && setChosen([]))
  const backSaid = heldCount === 1 ? 'Bring it back' : `Bring back ${num(heldCount)}`
  const bar = live.length ? (
    <span className="flex items-center gap-1">
      {heldCount > 0 && <Button variant="secondary" size="sm" data-bring-back-picked onClick={bringBack}>{backSaid}</Button>}
      <Button variant="secondary" size="sm" onClick={() => void done()}>{live.length === 1 ? 'Complete' : `Complete ${num(live.length)}`}</Button>
      <Button variant="ghost" size="sm" onClick={() => void move(0)}>Today</Button>
      <Button variant="ghost" size="sm" onClick={() => void move(1)}>Tomorrow</Button>
      <Button variant="ghost" size="sm" onClick={() => void move(7)}>Next week</Button>
      <Tip label={`Closed without doing: into the Bin, where ${live.length === 1 ? 'it' : 'they'} can come back  ⌫`}>
        {/* In quick capture's narrow panel, "Bin" with its can, so the bar stays on one line. */}
        <Button variant="ghost" size="sm" aria-label="Move to the Bin" onClick={() => toBin(live)}><TrashIcon size={14} /><span className="@max-[28rem]:hidden">Move to the </span>Bin</Button>
      </Tip>
      {!allPicked && <Tip label="Every task on show  ⌘A"><Button variant="ghost" size="sm" onClick={selectAll}>Select all</Button></Tip>}
      <Tip label="Clear the selection  Esc"><Button variant="ghost" size="icon-sm" aria-label="Clear the selection" onClick={clear}><X className="size-3.5" /></Button></Tip>
      {/* The same, as rows of the line's ⋯ when it folds. */}
      <MenuRows>
        {heldCount > 0 && <FoldItem icon={Undo2} label={backSaid} onSelect={bringBack} />}
        <FoldItem icon={CircleCheck} label={live.length === 1 ? 'Complete' : `Complete ${num(live.length)}`} onSelect={() => void done()} />
        <DropdownMenuSub>
          <DropdownMenuSubTrigger><CalendarDays />Move to</DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="w-44">
            <DropdownMenuItem onSelect={() => void move(0)}>Today</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => void move(1)}>Tomorrow</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => void move(7)}>Next week</DropdownMenuItem>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <FoldItem icon={Trash2} label="Move to the Bin" keys="⌫" onSelect={() => toBin(live)} />
      </MenuRows>
      <MenuRows group="select">
        {!allPicked && <FoldItem icon={ListChecks} label="Select all" keys="⌘A" onSelect={selectAll} />}
        <FoldItem icon={X} label="Clear the selection" keys="Esc" onSelect={clear} />
      </MenuRows>
    </span>
  ) : null
  // Right-clicked among several picked, the menu speaks for all of them.
  // In the same islands as one task's menu (tasks-view.tsx `taskMenu`): When, Do, Elsewhere, then the Bin alone.
  const menu = (task: Task): RowItem[] | null => live.includes(task.id) && live.length > 1 ? [
    // The day, priority and tags, as one task's menu has them, for all of them.
    { island: 'When', rows: manyTaskItems(live, { after: () => setChosen([]) }) },
    { island: 'Do', rows: [
      heldCount > 0 && { label: backSaid, hint: 'Out of “Maybe”, counted in your list again', run: bringBack },
      { label: `Complete ${num(live.length)}`, run: () => void done() }
    ] },
    // Where they go is one choice behind one line, as one task's menu has it; grouping them in this project stays in reach.
    { island: 'Elsewhere', rows: [
      { label: `Move ${num(live.length)} to…`, items: [
        { label: 'A project…', keys: '⇧⌘M', run: () => askProject(live) },
        toNoteItem(live, () => setChosen([])),
        toFolderItem(live, () => setChosen([]))
      ] },
      !!project && { label: `Group ${num(live.length)}`, keys: '⌘G', run: () => void groupTasks(live).then(() => setChosen([])) },
      !!project && shown.some((one) => live.includes(one.id) && one.taskGroup) && { label: 'Take out of their groups', keys: '⇧⌘G', run: () => void ungroupTasks(live) }
    ] },
    binItem(binRefs(live), () => setChosen([])),
    'separator',
    !allPicked && { label: 'Select all', about: 'list', keys: '⌘A', run: selectAll },
    { label: 'Clear the selection', keys: 'esc', run: clear }
  ] : null
  const rowItems = (id: string): RowItem[] => [
    { label: live.includes(id) ? 'Unselect' : 'Select', about: 'list', keys: 'X', run: () => toggle(id) },
    !allPicked && { label: 'Select all', about: 'list', keys: '⌘A', run: selectAll }
  ]
  return { chosen: live, toggle, click: picking.click, extend: picking.extend, bar, menu, rowItems, forget: () => setChosen([]) }
}
