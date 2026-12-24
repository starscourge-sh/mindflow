import { useEffect, useMemo, useRef, useState } from 'react'
import { DndContext, useDraggable, MeasuringStrategy, closestCorners, useSensor, useSensors, type CollisionDetection, type DragEndEvent, type DragOverEvent, type UniqueIdentifier } from '@dnd-kit/core'
import { RowSensor } from '@/lib/own-press'
import { keySaid } from '@/lib/keys'
import { SortableContext, arrayMove, horizontalListSortingStrategy, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { Plus } from 'lucide-react'
import { KidsCount } from './kids-fold'
import { haligtree, useLive, type Task, type TaskFull } from '@/lib/haligtree'
import { addSection, projects, renameSection, useTaskSections, type BoardNote, type TaskSection } from '@/lib/projects'
import { useFolders, type FolderItem } from '@/lib/folders'
import { whenInLine } from '@/lib/haligtree'
import { Sign } from '../capture-kinds/capture-kind-picker'
import { chime } from '@/lib/sound'
import { edge } from '@/lib/haptics'
import { dragWords } from '@/lib/drag-words'
import { EASING, still } from '@/lib/motion'
import { useAsRead } from '@/lib/as-read'
import { useSideEnds } from '@/lib/side-ends'
import { useHere } from '@/lib/split'
import { doneIn, useKidCounts, yourOrder } from '@/lib/tasks'
import { BoardCard, CARD_HERE, CARD_REST, LaneBox, landTicker } from './board-view'
import { Overlay, SETTLE } from './sortable'
import { Hand, RoomIn, byHand, offWindow, titleOf } from './carry'
import { Island, Page, refuse, sayNow, toast, whyFailed } from './ui'
import { RowMenu, copyLinkItem, type RowItem } from './row-menu'
import { openItems } from '@/lib/open-ways'
import { TaskInput, keptIn, useKept } from './task-input'
import { TaskDetail, TaskLine, completeTask, taskMenu, useTaskNow, useTickOff } from './tasks-view'
import { useTaskTime } from './task-time'
import { openNote, sectionMenu, useFolderNotes, useSectionNaming } from '@/lib/sections'
import { num } from '../../../../main/dates'
import { ListSearch } from './note-list'

/**
 * A project seen as a board, as Todoist shows one: a column for what is in no section, one for each section in its
 * order, and "Done" last. The note board's own parts (board-view.tsx: its columns, their heads, the card's look, the
 * carried card and the room it leaves) and Tasks' own row (TaskLine) on each card; one drag, dnd-kit's, as the note
 * board's. A card carried to another column goes into that section; along its own, into your order; onto "Done", ticked.
 * Every change is said with Undo, and ⌘Z.
 */

const NONE = 'none'
const DONE = 'done'
/** Done cards drawn at first, newest first; "Show all" draws the rest. */
const DONE_CAP = 20
const laneKey = (key: string): string => `lane:${key}`
/** What a dragged thing is over, as a column's key: its head, the room under its cards, or a card in it. */
const keyOfLane = (id: string): string | null => (id.startsWith('lane:') ? id.replace(/^lane:/, '').replace(/:drop$/, '') : null)
/** A note's card or chip, named apart from tasks' (a task's id is never one of these). */
const NOTE = 'note:'
/**
 * A note in the island, carried by a name of its own: once it is over a column its card is drawn there as NOTE + id, and
 * a chip and a card carried by one name were two draggables of one id, so the drag lost what it was over and let go
 * over nothing (qa/project-folder.mjs, 25 Nov).
 */
const LOOSE = 'loose:'
/** What is carried, by the name its card has in the columns. */
const cardOf = (id: string): string => (id.startsWith(LOOSE) ? NOTE + id.slice(LOOSE.length) : id)

type Lane = { key: string; title: string; section?: TaskSection }

export function ProjectBoard({ id, name, folder, lead, said, actions, onOpen }: {
  id: string
  name: string
  /** Its working folder, whose notes can sit in its columns as themselves. */
  folder: string | null
  lead: React.ReactNode
  said: React.ReactNode
  actions: React.ReactNode
  onOpen?: (type: string, id: string) => void
}): React.JSX.Element {
  const every = useLive(haligtree.tasks, [] as Task[])
  const sections = useTaskSections().filter((one) => one.project === id)
  const time = useTaskTime()
  const now = useTaskNow()
  // Ticked off in Tasks' one motion: filled, held, faded as its room closes, then saved, and it is in Done.
  const tick = useTickOff(280, every)
  // A drop's new places, drawn from the moment it is let go until the tasks read back hold them, as Tasks' list does.
  const [placing, setPlacing] = useState<Map<string, Partial<Task>> | null>(null)
  // A light subtask (item 286) is never a card: it is counted on its task's card.
  const real = useMemo(() => every.filter((task) => task.projectId === id && !task.heldAt && !task.light), [every, id])
  useAsRead(real, placing, (at) => {
    if ([...at].every(([one, patch]) => { const task = real.find((t) => t.id === one); return !task || Object.entries(patch).every(([key, value]) => key === 'completedAt' || task[key as keyof Task] === value) })) setPlacing(null)
  })
  useEffect(() => {
    const letGo = (): void => void setPlacing(null)
    window.addEventListener('haligtree:undone', letGo)
    return () => window.removeEventListener('haligtree:undone', letGo)
  }, [])
  // “Find in…”, as on the project's list: only the cards whose names hold every word. Nothing is carried meanwhile, as a
  // drop would write an order of the cards in sight alone.
  const [typed, setTyped] = useState('')
  const words = typed.toLowerCase().split(/\s+/).filter(Boolean)
  const found = (title: string): boolean => words.every((word) => title.toLowerCase().includes(word))
  // Its tasks in Maybe have no card; the bar says how many, and the list shows them.
  const maybe = every.filter((task) => task.projectId === id && !!task.heldAt && !task.light && task.status === 'open' && !task.stepOf).length
  const mine = placing ? real.map((task) => (placing.has(task.id) ? { ...task, ...placing.get(task.id) } : task)) : real
  const byId = new Map(mine.map((task) => [task.id, task]))
  /** Its subtasks counted on its card, light and full, as its row in the list counts them ("1/3"). */
  const counts = useKidCounts(every)
  const kidsLine = (task: Task): { more?: boolean; extra?: React.ReactNode } =>
    counts.has(task.id) ? { more: true, extra: <KidsCount id={task.id} kids={counts.get(task.id)} /> } : {}
  const known = new Set(sections.map((one) => one.id))
  // A subtask rides on its task's card (its count in the small line), never a card of its own beside it.
  const open = mine.filter((task) => task.status === 'open' && !(task.stepOf && byId.get(task.stepOf)?.status === 'open') && found(task.title)).sort(yourOrder)
  const doneAll = mine.filter(doneIn(every)).filter((task) => found(task.title)).sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''))
  const [allDone, setAllDone] = useState(false)
  const done = allDone ? doneAll : doneAll.slice(0, DONE_CAP)
  const lanes: Lane[] = [{ key: NONE, title: 'No section' }, ...sections.map((one) => ({ key: one.id, title: one.name, section: one })), { key: DONE, title: 'Done' }]
  const sectionOf = (task: Task): string => (task.taskSection && known.has(task.taskSection) ? task.taskSection : NONE)
  // Its folder's notes: those put on the board stand at the head of their column, as themselves; the rest wait in the
  // island over the board, to be carried onto one. The note is never changed: it stays in its folder.
  const folderNotes = useFolderNotes(folder)
  const placed = useLive(() => projects.boardNotes(id), [] as BoardNote[], [id], undefined, `projects:board-notes:${id}`)
  const [noteHeld, setNoteHeld] = useState<{ id: string; section: string | null } | null>(null)
  useAsRead(placed, noteHeld, () => setNoteHeld(null))
  const noteOf = new Map(folderNotes.filter((one) => found(one.title)).map((one) => [NOTE + one.id, one]))
  const columnOf = new Map(placed.filter((one) => noteOf.has(NOTE + one.id)).map((one) => [NOTE + one.id, one.section && known.has(one.section) ? one.section : NONE]))
  if (noteHeld) columnOf.set(NOTE + noteHeld.id, noteHeld.section ?? NONE)
  const loose = folderNotes.filter((one) => noteOf.has(NOTE + one.id) && !columnOf.has(NOTE + one.id))
  const base = lanes.map((lane) => (lane.key === DONE ? done.map((task) => task.id) : [...[...columnOf].filter(([, key]) => key === lane.key).map(([one]) => one), ...open.filter((task) => sectionOf(task) === lane.key).map((task) => task.id)]))
  const empty = !sections.length && !open.length && !doneAll.length && !words.length

  // --- folds, kept per project
  const [folds, setFolds] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(`project.folds.${id}`) ?? '[]') } catch { return [] } })
  const flip = (key: string): void => {
    const next = folds.includes(key) ? folds.filter((one) => one !== key) : [...folds, key]
    chime(folds.includes(key) ? 'slide' : 'fold')
    setFolds(next)
    try { localStorage.setItem(`project.folds.${id}`, JSON.stringify(next)) } catch { /* Not kept: fine. */ }
  }

  // --- a task open beside the board, as beside Tasks' list
  const [opened, setOpened] = useState<TaskFull | null>(null)
  const pick = (task: string): void => void haligtree.task(task).then((got) => got && (chime('open'), setOpened(got)))

  // --- dragging cards between columns, and columns along
  const carries = useSensors(useSensor(RowSensor, { activationConstraint: { distance: 5 } }))
  const quiet = useSensors()
  const sensors = words.length ? quiet : carries
  const [draft, setDraft] = useState<string[][] | null>(null)
  const order = draft ?? base
  const [lifted, setLifted] = useState<{ id: string; title: string; grab: number; top: number } | null>(null)
  const ticks = useRef(landTicker()).current
  const laneOf = (thing: string): number => {
    const key = keyOfLane(thing)
    return key !== null ? lanes.findIndex((lane) => lane.key === key) : order.findIndex((ids) => ids.includes(thing))
  }
  const homeOf = (task: string): number => base.findIndex((ids) => ids.includes(task))
  const liftOf = (thing: string, event: Event): { id: string; title: string; grab: number; top: number } => {
    const node = document.querySelector<HTMLElement>(`[data-project-board] [data-sortable-id="${CSS.escape(thing)}"]`)
    const box = node?.getBoundingClientRect()
    const [x, y] = event instanceof PointerEvent ? [event.clientX, event.clientY] : [box?.left ?? 0, box?.top ?? 0]
    const title = thing.startsWith('lane:') ? node?.querySelector('[data-lane-name]')?.textContent || 'New section' : node ? titleOf(node) : ''
    return { id: thing, title, grab: x - (box?.left ?? x), top: y - (box?.top ?? y) }
  }
  /** What letting go there would do, said on the card in the hand. */
  const aimOf = (from: string, to: string | null): string | null => {
    const lane = to ? laneOf(to) : -1
    if (!to || lane < 0) return null
    if (from.startsWith(NOTE)) return lanes[lane].key === DONE ? 'Done is for ticked tasks' : lane === homeOf(from) ? null : `Put in “${lanes[lane].title}”`
    if (from.startsWith('lane:')) {
      const target = lanes[lane]
      return target.section && laneKey(target.key) !== from ? 'Move here' : null
    }
    const home = homeOf(from)
    if (lane !== home) return lanes[lane].key === DONE ? 'Tick it off' : lanes[lane].key === NONE ? 'Move out of its section' : lanes[home]?.key === DONE ? `Not done, in “${lanes[lane].title}”` : `Move to “${lanes[lane].title}”`
    return to === from || to.startsWith('lane:') ? null : 'Move here'
  }
  // dnd-kit's own way for lists side by side (as the note board): just moved into another column, the card is read as
  // over its new place until that column is drawn again.
  const moved = useRef(false)
  const lastOver = useRef<UniqueIdentifier | null>(null)
  useEffect(() => {
    if (!moved.current) return
    const frame = requestAnimationFrame(() => void (moved.current = false))
    return () => cancelAnimationFrame(frame)
  }, [draft])
  const collide: CollisionDetection = (args) => {
    if (offWindow()) return (lastOver.current = null), []
    if (moved.current) return lastOver.current === null ? [] : [{ id: lastOver.current }]
    const found = byHand(closestCorners)(args)
    lastOver.current = found[0]?.id ?? null
    return found
  }
  const onDragOver = ({ active, over }: DragOverEvent): void => {
    ticks(over ? (keyOfLane(String(over.id)) ?? String(over.id)) : null)
    if (!over) return setDraft(null)
    const from = cardOf(String(active.id))
    if (from.startsWith('lane:')) return
    const to = String(over.id)
    const [a, b] = [laneOf(from), laneOf(to)]
    // A note comes from the island, in no column yet; never into "Done", which is for ticked tasks.
    if (b < 0 || a === b || (a < 0 && !from.startsWith(NOTE)) || (from.startsWith(NOTE) && lanes[b].key === DONE)) return
    const next = order.map((ids) => ids.filter((one) => one !== from))
    const at = next[b].indexOf(to)
    next[b].splice(at < 0 ? next[b].length : at, 0, from)
    moved.current = true
    // A card is over itself in its new column. A note from the island has no card there until that column is drawn, so it
    // stays over what it came over: "over itself" then was over nothing, which put it back in the island (25 Nov).
    lastOver.current = String(active.id) === from ? from : to
    setDraft(next)
  }
  /** The project's open tasks in the order the columns now show them (No section, then each section). */
  const openOrder = (lists: string[][]): string[] => lists.filter((_, at) => lanes[at].key !== DONE).flat()
  const hold = (patch: Map<string, Partial<Task>>): void => setPlacing(patch)
  const onDragEnd = ({ active, over }: DragEndEvent): void => {
    const title = lifted?.title ?? ''
    setLifted(null)
    const from = cardOf(String(active.id))
    const to = over ? String(over.id) : null
    if (from.startsWith('lane:')) {
      setDraft(null)
      const a = laneOf(from)
      const b = to ? laneOf(to) : -1
      const ids = sections.map((one) => one.id)
      const [at, into] = [a - 1, Math.max(0, Math.min(ids.length - 1, b - 1))]
      if (b < 0 || at < 0 || at === into) return void chime('stay')
      edge()
      chime('shift')
      const saved = projects.orderSections(id, arrayMove(ids, at, into))
      return void sayNow(saved, `Moved the section ${title}`, () => void saved.then((was) => projects.orderSections(id, was)))
    }
    if (from.startsWith(NOTE)) {
      setDraft(null)
      const lane = laneOf(from)
      const note = noteOf.get(from)
      if (!note || lane < 0 || lanes[lane].key === DONE || lane === homeOf(from)) return void chime('stay')
      edge()
      chime('move')
      const section = lanes[lane].key === NONE ? null : lanes[lane].key
      setNoteHeld({ id: note.id, section })
      const put = projects.putNote(id, note.id, note.type, section)
      return void sayNow(put, `Put “${note.title || 'New note'}” in ${lanes[lane].title}`, () => void put.then((was) => projects.noteBack(id, note.id, was)))
    }
    const next = order.map((ids) => [...ids])
    const lane = laneOf(from)
    if (to && laneOf(to) === lane && to !== from && !to.startsWith('lane:')) next[lane] = arrayMove(next[lane], next[lane].indexOf(from), next[lane].indexOf(to))
    setDraft(null)
    const home = homeOf(from)
    const task = byId.get(from)
    if (!task || lane < 0 || (lane === home && next[lane].join() === base[lane].join())) return void chime('stay')
    edge()
    const target = lanes[lane]
    // Onto "Done": ticked off, as its circle ticks it (⌘Z takes it back).
    if (target.key === DONE) {
      if (task.status === 'done') return void chime('stay')
      hold(new Map([[from, { status: 'done', completedAt: new Date().toISOString() }]]))
      chime('done')
      return void completeTask(task, true)
    }
    const section = target.key === NONE ? null : target.key
    const ids = openOrder(next)
    const patch = new Map<string, Partial<Task>>(ids.map((one, n) => [one, { sortOrder: n }]))
    patch.set(from, { ...patch.get(from), taskSection: section, ...(task.status === 'done' ? { status: 'open' as const } : {}) })
    hold(patch)
    const reopen = task.status === 'done' ? haligtree.saveTask(from, { status: 'open' }) : Promise.resolve(null)
    const put = reopen.then(() => projects.putInSection([from], section, ids))
    put.catch((error: unknown) => (setPlacing(null), refuse(`Not moved: ${whyFailed(error)}.`, 'error')))
    chime(lane === home ? 'shift' : 'move')
    const where = lane === home ? `Moved “${title}”` : task.status === 'done' ? `Not done; in ${target.title}` : section ? `Moved “${title}” to ${target.title}` : `Moved “${title}” out of its section`
    sayNow(put, where, () => void put.then((was) => projects.unputSection(was)).then(() => void (task.status === 'done' && haligtree.saveTask(from, { status: 'done', completedAt: task.completedAt }))))
  }

  // --- a task typed in at a column's foot lands in that section, last
  const [adding, setAdding] = useState<string | null>(empty ? NONE : null)
  const add = async (key: string, text: string, plain: { from: number; to: number }[]): Promise<void> => {
    const made = await haligtree.addTask(text, undefined, false, plain).catch((error: unknown) => (refuse(`The task couldn't be added: ${whyFailed(error)}.`, 'error'), null))
    if (!made) return
    if (made.existed) return void (chime('nope'), toast('Already on your list, so it was not added twice', undefined, 'info'))
    // ">other" in its words: it went to that project, not this one.
    if (made.filed && made.filed.id !== id) return void (chime('noted'), toast(`Task added to ${made.filed.name}`, () => void haligtree.unmakeTask(made.id, false, [], [])))
    const section = key === NONE ? null : key
    const at = lanes.findIndex((lane) => lane.key === key)
    const ids = openOrder(base.map((list, n) => (n === at ? [...list, made.id] : list)))
    await projects.file([made.id], id)
    await projects.putInSection([made.id], section, ids)
    chime('noted')
    toast(section ? `Task added to ${lanes[at].title}` : 'Task added', () => void haligtree.unmakeTask(made.id, false, [], []))
  }

  // --- keys: ← → between columns, ↑ ↓ along one, ↵ opens, Space ticks, Esc lets go
  const [cursor, setCursor] = useState<{ lane: number; card: number } | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const here = useHere()
  const latest = useRef({ order, lanes, cursor, folds, byId })
  latest.current = { order, lanes, cursor, folds, byId }
  const noteRef = useRef(noteOf)
  noteRef.current = noteOf
  useEffect(() => void root.current?.focus({ preventScroll: true }), [])
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (!here() || !root.current?.contains(document.activeElement) || event.metaKey || event.ctrlKey || event.altKey) return
      const active = document.activeElement as HTMLElement | null
      if (active && (active.isContentEditable || ['INPUT', 'TEXTAREA'].includes(active.tagName))) return
      const { order, lanes, cursor, folds, byId } = latest.current
      const shown = lanes.map((lane, at) => ({ lane, at })).filter(({ lane }) => !folds.includes(lane.key))
      if (!shown.length) return
      const take = (): void => (event.preventDefault(), event.stopImmediatePropagation())
      const count = (lane: number): number => order[lane]?.length ?? 0
      const at = cursor ?? { lane: shown[0].at, card: count(shown[0].at) ? 0 : -1 }
      const key = keySaid(event)
      if (['ArrowDown', 'ArrowUp', 'j', 'k'].includes(key)) {
        take()
        if (!cursor) return setCursor(at)
        const n = count(at.lane)
        return setCursor({ lane: at.lane, card: n ? Math.max(0, Math.min(n - 1, at.card + (key === 'ArrowDown' || key === 'j' ? 1 : -1))) : -1 })
      }
      if (['ArrowLeft', 'ArrowRight', 'h', 'l'].includes(key)) {
        take()
        if (!cursor) return setCursor(at)
        const next = shown.findIndex(({ at: lane }) => lane === at.lane) + (key === 'ArrowRight' || key === 'l' ? 1 : -1)
        if (next < 0 || next >= shown.length) return void chime('nope')
        const lane = shown[next].at
        return setCursor({ lane, card: count(lane) ? Math.min(Math.max(at.card, 0), count(lane) - 1) : -1 })
      }
      const task = cursor && cursor.card >= 0 ? byId.get(order[cursor.lane]?.[cursor.card] ?? '') : undefined
      const note = cursor && cursor.card >= 0 ? noteRef.current.get(order[cursor.lane]?.[cursor.card] ?? '') : undefined
      if (key === 'Enter' && note) return void (take(), openNote(note.type, note.id, onOpen))
      if (key === 'Enter' && task) return void (take(), pick(task.id))
      if (key === ' ' && task) return void (take(), tick.press(task))
      if (key === 'Escape' && cursor) return void (take(), chime('fold'), setCursor(null))
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (cursor) root.current?.querySelector('[data-board-cursor]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [cursor])

  const strip = useRef<HTMLDivElement>(null)
  const { ends, style: fade } = useSideEnds(strip)
  const cardItems = (task: Task, lane: number): RowItem[] => [
    ...taskMenu(task, { open: () => pick(task.id), complete: () => tick.tickOff(task), now }),
    sections.length > 0 && task.status === 'open' && 'separator',
    sections.length > 0 && task.status === 'open' && {
      label: 'Move to section',
      alone: 'Move to',
      items: lanes.filter((one, n) => n !== lane && one.key !== DONE).map((one): RowItem => ({ label: one.title, run: () => moveTo(task, one.key) }))
    }
  ]
  const moveTo = (task: Task, key: string): void => {
    const section = key === NONE ? null : key
    const at = lanes.findIndex((lane) => lane.key === key)
    const ids = openOrder(base.map((list, n) => (n === at ? [...list.filter((one) => one !== task.id), task.id] : list.filter((one) => one !== task.id))))
    hold(new Map([[task.id, { taskSection: section }]]))
    chime('move')
    const put = projects.putInSection([task.id], section, ids)
    sayNow(put, section ? `Moved to ${lanes[at].title}` : 'Moved out of its section', () => void put.then((was) => projects.unputSection(was)))
  }
  const count = open.length
  const folderName = useFolders().find((one) => one.id === folder)?.name
  return (
    <>
      <Page title="project" count={count} unit={['to go', 'to go']} more={maybe ? `${num(maybe)} in Maybe` : undefined} aside={!!opened} fit
        search={<>{actions}<ListSearch value={typed} onChange={setTyped} onDone={() => root.current?.focus({ preventScroll: true })} placeholder={`Find in ${name}`} className="w-[max(10rem,var(--search-fit))]" fold /></>}>
        {lead}
        <div data-kind-chips="" className="list-over shrink-0">{said}</div>
        <div ref={root} tabIndex={-1} data-project-board={id} data-own-keys data-no-split className="flex min-h-[18rem] min-w-0 flex-1 flex-col outline-none"
          onPointerDown={(event) => event.button === 0 && !(event.target as HTMLElement).closest('input, textarea, [contenteditable="true"]') && requestAnimationFrame(() => !root.current?.contains(document.activeElement) && !document.activeElement?.closest('[role="menu"]') && root.current?.focus({ preventScroll: true }))}>
          <DndContext accessibility={dragWords} sensors={sensors} collisionDetection={collide} measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
            autoScroll={{ threshold: { x: 0.08, y: 0.12 }, acceleration: 6 }}
            onDragStart={({ active, activatorEvent }) => (chime('lift'), ticks.start(String(active.id)), setLifted(liftOf(String(active.id), activatorEvent)))}
            onDragOver={onDragOver} onDragEnd={onDragEnd} onDragCancel={() => (setDraft(null), setLifted(null), chime('stay'))}>
            {/* Its folder's notes not yet on the board, quiet over it: carried onto a column, each sits there as itself. */}
            {loose.length > 0 && (
              <div data-board-notes="" className="list-edge mb-3 shrink-0">
                <Island compact title={`Notes in ${folderName ?? 'its folder'}`} actions={<span className="text-meta text-muted-foreground">Drag one onto a column</span>}>
                  <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto p-1.5">
                    {loose.map((one) => <LooseNote key={one.id} note={one} onOpen={() => openNote(one.type, one.id, onOpen)} />)}
                  </div>
                </Island>
              </div>
            )}
            <SortableContext items={lanes.map((lane) => laneKey(lane.key))} strategy={horizontalListSortingStrategy}>
              <div ref={strip} data-board-strip="" data-fade-left={ends.left || undefined} data-fade-right={ends.right || undefined} style={fade}
                className="list-edge flex min-h-0 flex-1 items-start gap-3 overflow-x-auto pt-1 pb-4">
                {lanes.map((lane, at) => (empty && lane.key === DONE ? null : (
                  <Column key={lane.key} lane={lane} sections={sections} folded={folds.includes(lane.key)} onFold={() => flip(lane.key)}
                    count={lane.key === DONE ? doneAll.length : order[at].length} here={!!cursor && cursor.lane === at && cursor.card < 0}
                    menu={lane.section ? undefined : [{ label: folds.includes(lane.key) ? 'Unfold' : 'Fold', run: () => flip(lane.key) }]}
                    extra={[{ label: 'Add a task', run: () => (chime('tap'), setAdding(lane.key)) }]}>
                    <SortableContext items={order[at]} strategy={verticalListSortingStrategy}>
                      {order[at].map((one, n) => {
                        const note = noteOf.get(one)
                        if (note) return (
                          <NoteCard key={one} note={note} lane={at} home={homeOf(one)} here={!!cursor && cursor.lane === at && cursor.card === n}
                            onOpen={() => (setCursor({ lane: at, card: n }), openNote(note.type, note.id, onOpen))}
                            // Its other ways in, then the board's own line and its link: with no plain “Open” (a click opens it,
                            // the owner, 19 Dec) “Take off the board” stood alone, a menu of one line (21 Nov).
                            menu={() => [
                              ...openItems(note.type, note.id),
                              'separator',
                              { label: 'Take off the board', hint: 'It stays in its folder', run: () => {
                                chime('off')
                                const gone = projects.putNote(id, note.id, note.type, null).then((was) => (void projects.noteBack(id, note.id, null), was))
                                sayNow(gone, `Took “${note.title || 'New note'}” off the board`, () => void gone.then((was) => projects.noteBack(id, note.id, was)))
                              } },
                              copyLinkItem(note.type === 'capture' ? note.id : `${note.type}:${note.id}`, note.title || 'New note')
                            ]} />
                        )
                        const task = byId.get(one)
                        return task ? (
                          <TaskCard key={one} task={task} lane={at} home={homeOf(one)} here={!!cursor && cursor.lane === at && cursor.card === n} leaving={tick.ticking(task.id)}
                            menu={() => cardItems(task, at)}>
                            <TaskLine task={task} time={time} project compact going={tick.ticking(task.id)} onTick={() => tick.press(task)} onRow={() => (setCursor({ lane: at, card: n }), pick(task.id))} {...kidsLine(task)} />
                          </TaskCard>
                        ) : null
                      })}
                    </SortableContext>
                    {lane.key === DONE && doneAll.length > done.length && (
                      <button type="button" data-done-all="" onClick={() => (chime('slide'), setAllDone(true))}
                        className="flex h-8 w-full shrink-0 cursor-pointer items-center justify-center rounded-[6px] px-2 text-control text-muted-foreground tabular-nums transition-[background-color,color] duration-150 hover:bg-foreground/[0.06] hover:text-foreground">
                        Show all {num(doneAll.length)}
                      </button>
                    )}
                    {lane.key !== DONE && (adding === lane.key ? (
                      <AddTask key={lane.key} onAdd={(text, plain) => void add(lane.key, text, plain)} onClose={() => (setAdding(null), root.current?.focus({ preventScroll: true }))} />
                    ) : (
                      <button type="button" data-add-task={lane.key} onClick={() => (chime('tap'), setAdding(lane.key))}
                        className="flex h-8 w-full shrink-0 cursor-pointer items-center gap-1.5 rounded-[6px] px-2 text-control text-muted-foreground transition-[background-color,color,scale] duration-150 hover:bg-foreground/[0.06] hover:text-foreground active:scale-[0.97]">
                        <Plus className="size-3.5" /> Add a task
                      </button>
                    ))}
                    {/* A board with nothing on it yet: the one column, and the line that says what it is for. */}
                    {empty && <p data-board-empty="" className="px-2 pt-1 pb-1 text-meta text-muted-foreground">Tasks in {name} show here as cards. Add sections to make columns: “To do”, “Doing”.</p>}
                  </Column>
                )))}
                <button type="button" data-add-section="" onClick={() => void addSection(id)}
                  className="flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-[8px] px-3 text-control text-muted-foreground transition-[background-color,color,scale] duration-150 hover:bg-foreground/[0.06] hover:text-foreground active:scale-[0.97]">
                  <Plus className="size-3.5" /> Add section
                </button>
              </div>
            </SortableContext>
            <Overlay dropAnimation={still() ? null : SETTLE}>
              {lifted && (
                <Hand grab={lifted.grab} from={null} at={lifted.top}>
                  <BoardCard lifted={lifted} aimOf={(over) => aimOf(cardOf(lifted.id), over)} />
                </Hand>
              )}
            </Overlay>
          </DndContext>
        </div>
      </Page>
      {opened && <TaskDetail key={opened.id} task={opened} onClose={() => setOpened(null)} onOpen={onOpen} />}
    </>
  )
}

/** One column: the note board's own (LaneBox), its section renamed in place and its menu the section's. */
function Column({ lane, sections, folded, onFold, count, here, menu, extra, children }: { lane: Lane; sections: TaskSection[]; folded: boolean; onFold: () => void; count: number; here: boolean; menu?: RowItem[]; extra: RowItem[]; children: React.ReactNode }): React.JSX.Element {
  const [naming, setNaming] = useSectionNaming(lane.section?.id)
  return (
    <LaneBox id={laneKey(lane.key)} title={lane.title} count={count} folded={folded} here={here} fixed={!lane.section}
      renaming={naming} onFold={onFold} onRename={() => lane.section && setNaming(true)}
      onRenamed={(words) => (setNaming(false), lane.section && renameSection(lane.section, words))}
      menu={lane.section ? sectionMenu(lane.section, sections, () => setNaming(true), [...extra, { label: folded ? 'Unfold' : 'Fold', run: onFold }, 'separator']) : [...extra, ...(menu ?? [])]}>
      {children}
    </LaneBox>
  )
}

/** A task's card: Tasks' own row on the note board's card, carried by dnd-kit as the note board's are. */
function TaskCard({ task, lane, home, here, leaving, menu, children }: { task: Task; lane: number; home: number; here: boolean; /** Ticked, on its way to Done. */ leaving: boolean; menu: () => RowItem[]; children: React.ReactNode }): React.JSX.Element {
  const { setNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({ id: task.id, animateLayoutChanges: () => false, transition: still() ? null : { duration: 220, easing: EASING } })
  const moves = isDragging && (home !== lane || Math.abs(transform?.y ?? 0) > 1)
  return (
    <RowMenu items={menu}>
      <div ref={setNodeRef} data-sortable-id={task.id} data-board-card="" data-task-card={task.id} data-board-cursor={here || undefined} {...attributes} {...listeners} tabIndex={-1} role={undefined}
        style={{ transform: transform ? `translate3d(${Math.round(transform.x)}px, ${Math.round(transform.y)}px, 0)` : undefined, transition }}
        className={`${leaving ? 'mf-tick-leave ' : ''}group/card relative flex shrink-0 cursor-pointer touch-none items-start gap-2.5 rounded-[6px] px-2.5 py-2 text-control transition-[box-shadow,scale,background-color] duration-150 ease-(--mf-ease) active:scale-[0.97] ${
          isDragging ? '[&>*:not([data-own-room],[data-drop-room],[data-drop-line])]:invisible' : CARD_REST} ${here ? CARD_HERE : ''}`}>
        {children}
        {isDragging && <RoomIn moves={moves} how={task.id} />}
      </div>
    </RowMenu>
  )
}

/** The line a task is typed into at a column's foot, at a card's size: ↵ adds and stays for the next, Esc or a click away with nothing typed closes it. */
function AddTask({ onAdd, onClose }: { onAdd: (text: string, plain: { from: number; to: number }[]) => void; onClose: () => void }): React.JSX.Element {
  const [text, setText] = useState('')
  const kept = useKept()
  return (
    <div data-add-task-line="" className="flex shrink-0 items-center rounded-[6px] bg-(--board-card) px-2.5 py-2 ring-2 ring-ring/60">
      {/* Its words lit as every task line lights them; a column is too narrow for their chips too. */}
      <TaskInput autoFocus value={text} onChange={setText} kept={kept} label="A new task" placeholder="A task, then ↵" teach={false} trail={() => null}
        onKeyDown={(event) => {
          event.stopPropagation()
          if (event.key === 'Enter' && text.trim()) {
            event.preventDefault()
            onAdd(text.trim(), keptIn(kept.list, text.trim()))
            setText('')
          } else if (event.key === 'Enter' || event.key === 'Escape') {
            event.preventDefault()
            chime('fold')
            onClose()
          }
        }}
        onBlur={() => !text.trim() && onClose()}
        className="min-w-0 flex-1 bg-transparent text-control outline-none placeholder:text-muted-foreground" />
    </div>
  )
}

/** A note of the project's folder on its board: drawn as the note, not a task (its mark, its name, when it changed). */
function NoteCard({ note, lane, home, here, onOpen, menu }: { note: FolderItem; lane: number; home: number; here: boolean; onOpen: () => void; menu: () => RowItem[] }): React.JSX.Element {
  const id = NOTE + note.id
  const { setNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({ id, animateLayoutChanges: () => false, transition: still() ? null : { duration: 220, easing: EASING } })
  const moves = isDragging && (home !== lane || Math.abs(transform?.y ?? 0) > 1)
  return (
    <RowMenu items={menu}>
      <div ref={setNodeRef} data-sortable-id={id} data-board-card="" data-note-card={note.id} data-board-cursor={here || undefined} {...attributes} {...listeners} tabIndex={-1} role={undefined}
        onClick={onOpen}
        style={{ transform: transform ? `translate3d(${Math.round(transform.x)}px, ${Math.round(transform.y)}px, 0)` : undefined, transition }}
        className={`group/card relative flex shrink-0 cursor-pointer touch-none items-start gap-2.5 rounded-[6px] px-2.5 py-2 text-control transition-[box-shadow,scale,background-color] duration-150 ease-(--mf-ease) active:scale-[0.97] ${
          isDragging ? '[&>*:not([data-own-room],[data-drop-room],[data-drop-line])]:invisible' : CARD_REST} ${here ? CARD_HERE : ''}`}>
        <Sign type={note.type} kind={note.kind} id={note.id} className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span data-title className="line-clamp-2 text-foreground">{note.title || 'New note'}</span>
          <span className="text-xs text-muted-foreground">Note · {whenInLine(note.at)}</span>
        </span>
        {isDragging && <RoomIn moves={moves} how={id} />}
      </div>
    </RowMenu>
  )
}

/** A note waiting in the island over the board: a press opens it, a drag carries it onto a column. */
function LooseNote({ note, onOpen }: { note: FolderItem; onOpen: () => void }): React.JSX.Element {
  const { setNodeRef, attributes, listeners, isDragging } = useDraggable({ id: LOOSE + note.id })
  return (
    <button ref={setNodeRef} type="button" data-loose-note={note.id} data-sortable-id={LOOSE + note.id} {...attributes} {...listeners} onClick={onOpen}
      className={`flex max-w-56 cursor-pointer touch-none items-center gap-1.5 rounded-[6px] px-2 py-1 text-control transition-[background-color,scale] duration-150 active:scale-[0.97] ${isDragging ? 'opacity-40' : CARD_REST}`}>
      <Sign type={note.type} kind={note.kind} id={note.id} className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="truncate">{note.title || 'New note'}</span>
    </button>
  )
}
