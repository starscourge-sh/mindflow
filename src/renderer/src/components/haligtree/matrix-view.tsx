import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { dragWords } from '@/lib/drag-words'
import { keySaid } from '@/lib/keys'
import { moveToBin } from '@/lib/to-bin'
import { motion } from 'motion/react'
import { byKeys } from '@/lib/motion'
import { useAsRead } from '@/lib/as-read'
import { useFluidHover } from './glide'
import { DndContext, pointerWithin, useDraggable, useDroppable, useSensor, useSensors, type CollisionDetection } from '@dnd-kit/core'
import { RowSensor } from '@/lib/own-press'

import { chime } from '@/lib/sound'
import { useVim } from '@/lib/vim'
import { slotTicker } from '@/lib/proximity'
import { dayWas, useKidCounts, placed, standsIn, taskName } from '@/lib/tasks'
import { unloaded, useLastAsked, useLive, haligtree, whenInLine, type Task, type TaskFull } from '@/lib/haligtree'
import { exampleTasks } from '@/lib/examples'
import { Example } from './example'
import { useOpened } from '@/lib/nav'
import { readFresh, readNow } from '@/lib/early-read'
import { isUrgent, quadrantOf, type Quadrant } from '../../../../main/task-words'
import { dayjs } from '../../../../main/dates'
import { Page, Pressed, Rolling, Tip, listEnd, pickStep, toast, typing } from './ui'
import { type TickOff, TaskDetail, TaskLine, carried as carriedTimes, taskMenu, useTaskNow, useTickOff } from './tasks-view'
import { RotateCw } from 'lucide-react'
import { KidsCount } from './kids-fold'
import { num } from '../../../../main/dates'
import { useTaskTime, type TaskTime } from './task-time'
import { RowMenu } from './row-menu'
import { MORE_STEP, ShowMore } from './show-more'
import { CarriedCard, DropLine, HELD, OwnRoom } from './carry'
import { Overlay, SETTLE, underPointer, useLetGoOnUndo } from './sortable'
import { Button } from '@/components/ui/button'
import { useHere } from '@/lib/split'
import { useTaskPick } from './task-pick'
import { PICKED } from './row-shape'
import { quoted } from '../../../../main/clip'

/** The four boxes, in reading order: top row important, left column urgent. */
export const QUADS: { id: Quadrant; title: string; said: string; tint: string }[] = [
  { id: 'do', title: 'Do now', said: 'Urgent and important. Today, if you can.', tint: 'red' },
  { id: 'plan', title: 'Plan', said: 'Important, not urgent. Give each a day.', tint: 'blue' },
  { id: 'handoff', title: 'Hand off or batch', said: 'Urgent, not important. Pass on, or do in one go.', tint: 'orange' },
  { id: 'drop', title: 'Drop or later', said: 'Neither. Close it without doing, or put it in Later.', tint: 'gray' }
]
/** Over a card before its box, so a card let go on another lands beside it; never on itself. */
const cardsFirst: CollisionDetection = (args) => {
  const hits = pointerWithin(args).filter((hit) => hit.id !== `on:${args.active.id}`)
  return [...hits.filter((hit) => String(hit.id).startsWith('on:')), ...hits.filter((hit) => !String(hit.id).startsWith('on:'))]
}
/** Within a box: your own order first, then by date, then priority. */
export const inBox = (a: Task, b: Task): number =>
  (a.sortOrder ?? Infinity) - (b.sortOrder ?? Infinity) || (placed(a) ?? Infinity) - (placed(b) ?? Infinity) || (a.priority || 5) - (b.priority || 5) || a.number - b.number
/** Tasks in the Matrix's order: Do now, Plan, Hand off, Drop, each box as it sorts itself. */
export const byMatrix = (tasks: Task[]): Task[] => QUADS.flatMap((quad) => tasks.filter((task) => quadrantOf(task) === quad.id).sort(inBox))
const NO_KIDS = { done: 0, all: 0 }
const important = (q: Quadrant): boolean => q === 'do' || q === 'plan'
const urgent = (q: Quadrant): boolean => q === 'do' || q === 'handoff'

/** The same moment on another day from today: a task keeps its time of day. */
const onDay = (days: number, from: string | null): string => {
  const time = from ? dayjs(from) : null
  return dayjs().add(days, 'day').hour(time ? time.hour() : 9).minute(time ? time.minute() : 0).startOf('minute').toISOString()
}

/**
 * Eisenhower's matrix: open tasks in four boxes by urgent (late, or within
 * two days) and important (the flag Urgent and High priority carry). A task
 * dragged, or sent with 1 to 4, to another box takes that box's importance;
 * into an urgent box it is scheduled today, and out of one it asks how far
 * to push the date. Each move is undoable from its notice. Within a box the
 * cards keep your own order once you give one (dragged up or down, or ⌥↑ ⌥↓),
 * saved as each task's own order as the week board and Today's page keep it;
 * the rest follow by date, then priority.
 */
/**
 * Every task in four boxes is Tasks' All tab drawn as the matrix (its own page is gone, cut list #121): this turns
 * that tab's matrix on, kept as the tab's own view, for "Every task", G Q and an old Matrix tab to land on.
 */
export function matrixOnAll(): void {
  const key = 'view:tasks:alltasks'
  let kept = {}
  try { kept = JSON.parse(localStorage.getItem(key) ?? '{}') } catch { kept = {} }
  const view = { sort: 'manual', filter: {}, ...kept, group: 'matrix' }
  try { localStorage.setItem(key, JSON.stringify(view)) } catch { /* not kept, still applied */ }
  window.dispatchEvent(new CustomEvent('haligtree:view', { detail: { key, view } }))
}

export function MatrixView({ focus, onOpen, today, all }: { focus?: string; onOpen?: (type: string, id: string) => void; today?: TodayScope; /** Tasks' All tab: its bar and its switch, as Today passes its own. */ all?: { actions: ReactNode; lead?: ReactNode } }): React.JSX.Element {
  const vim = useVim()
  const real = useLive(haligtree.tasks, [] as Task[])
  const taskNow = useTaskNow()
  const time = useTaskTime()
  // Ticked off in Tasks' one motion: filled, held, faded as its room closes, saved after.
  const tick = useTickOff(280, real)
  // No open tasks yet: four boxes of made-up ones show how it sorts them, dimmed and out of reach. Today's own Matrix says it is empty instead.
  const example = !today && !unloaded(real) && !real.some((task) => task.status === 'open')
  const examples = useMemo(exampleTasks, [])
  const tasks = example ? examples : real
  const [open, setOpen] = useState<TaskFull | null>(null)
  const [at, setAt] = useState<{ q: number; id: string | null }>({ q: 0, id: null })
  const [over, setOver] = useState<Quadrant | null>(null)
  const overRef = useRef<Quadrant | null>(null)
  const [carried, setCarried] = useState<{ task: Task; width: number } | null>(null)
  // Just moved here: shown in its new box at once while the move saves.
  const [landing, setLanding] = useState<{ id: string; q: Quadrant } | null>(null)
  useAsRead(tasks, landing, () => setLanding(null))
  // Out of an urgent box: how far its date goes is asked in the box it went to.
  const [pushing, setPushing] = useState<{ task: Task; to: Quadrant } | null>(null)
  // A box's new order, shown at once while each task's place saves; the saved one takes over once all are in.
  const [held, setHeld] = useState<string[] | null>(null)
  const saving = useRef(0)
  useAsRead(tasks, held, () => void (saving.current || setHeld(null)))
  useLetGoOnUndo(() => setHeld(null))
  // Where a card carried in its own box will go: above or below the card under it.
  const [between, setBetween] = useState<{ id: string; after: boolean } | null>(null)
  const sensors = useSensors(useSensor(RowSensor, { activationConstraint: { distance: 5 } }))
  // A soft tick as a carried task comes over each new box.
  const ticks = useRef(slotTicker()).current

  // What you are waiting on is chased, not done: it stays out of the boxes.
  // The tasks Tasks' lists count "to go" (lib/tasks.ts standsIn: not in Maybe, not a light subtask, not a step of a task
  // already done), and none waiting on someone. Counting the rest the Matrix said "37 tasks" beside All's "26 to go" (UI pass, 3 Dec).
  const stands = standsIn(tasks)
  // Each task's subtasks counted, done and all, for its card's small line.
  const kidsOf = useKidCounts(tasks)
  const live = tasks.filter((task) => task.status === 'open' && !task.waitingOn && stands(task) && (!today || today.ids.includes(task.id)))
    .sort(inBox)
  const boxOf = (task: Task): Quadrant => (landing?.id === task.id ? landing.q : pushing?.task.id === task.id ? pushing.to : quadrantOf(task))
  const boxes = QUADS.map((quad) => live.filter((task) => boxOf(task) === quad.id))
  // The mark's room is kept in every box once any task has a mark, so titles start in one place across the four.
  if (held) for (const box of boxes) if (box.every((task) => held.includes(task.id))) box.sort((a, b) => held.indexOf(a.id) - held.indexOf(b.id))
  const boxWith = (id: string): number => boxes.findIndex((box) => box.some((task) => task.id === id))
  const column = boxes[at.q] ?? []
  const row = column.findIndex((task) => task.id === at.id)
  const chosen = row >= 0 ? column[row] : undefined
  // A box of hundreds draws its first few, and more a press at a time; the
  // task the keys are on is always drawn, however far down it is.
  const [more, setMore] = useState<Record<string, number>>({})
  const capOf = (q: number): number => Math.max(more[QUADS[q].id] ?? MATRIX_FEW, at.q === q ? row + 1 : 0)

  // Each box scrolls inside itself: the task the keys move to is brought into view there.
  useEffect(() => {
    if (at.id) document.querySelector(`[data-sortable-id="${CSS.escape(at.id)}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [at.id, at.q])

  // Only the last pick lands: a late answer for the task before is dropped.
  const asked = useLastAsked()
  // A task read before and unchanged opens at once; any other is read first (lib/early-read.ts).
  const pick = (id: string): void => {
    const ready = readNow<TaskFull>('task', id)
    if (ready) return (asked(), setOpen(ready))
    asked(readFresh('task', id, haligtree.task), setOpen)
  }
  // Opening a task is a step Back returns from.
  useOpened(open?.id, focus, pick, () => (asked(), setOpen(null)), { shown: example ? [] : live.map((task) => task.id), kind: 'task' })

  /** Saved with one notice, whose undo puts back its importance, its dates and what the move reset. */
  const save = (task: Task, patch: { important?: number; due?: string; deadline?: string }, said: string): void => {
    const was = { priority: task.priority, deadline: task.deadline, ...dayWas(task) }
    void haligtree.saveTask(task.id, patch).then((before) => {
      chime('shift')
      const back = (): void => void haligtree.saveTask(task.id, { ...was, ...(before === true ? {} : before) })
      // A drop always says where it went, with its Undo: the box, and what that changed.
      toast(said, back)
    })
  }
  /** A box's cards in a new order, kept as each task's own order; undoable. */
  const reorder = (list: Task[]): void => {
    const was = list.map((task) => [task.id, task.sortOrder] as const)
    setHeld(list.map((task) => task.id))
    chime('shift')
    saving.current++
    void haligtree.saveTasks(list.map((task, index) => ({ id: task.id, patch: { sortOrder: index } }))).then(() => {
      saving.current--
      toast('Moved', () => void haligtree.saveTasks(was.map(([id, sortOrder]) => ({ id, patch: { sortOrder } }))))
    })
  }
  /** A task to another box: its importance, and its date when it goes into an urgent one. */
  const send = (task: Task, to: Quadrant): void => {
    const from = quadrantOf(task)
    // The task still waiting on its question: back where it came from takes the question back; anywhere else asks again from there.
    if (pushing?.task.id === task.id) {
      setPushing(null)
      if (from === to) return (setAt({ q: QUADS.findIndex((quad) => quad.id === to), id: task.id }), chime('stay'))
    } else if (pushing) push(7)
    if (from === to) return chime('nope')
    setAt({ q: QUADS.findIndex((quad) => quad.id === to), id: task.id })
    const name = QUADS.find((quad) => quad.id === to)!.title
    // Out of urgent: it is asked, and nothing is saved until it is answered.
    if (urgent(from) && !urgent(to)) return (chime('tap'), setPushing({ task, to }))
    setLanding({ id: task.id, q: to })
    save(task, {
      ...(important(from) !== important(to) ? { important: important(to) ? 1 : 0 } : {}),
      ...(!urgent(from) && urgent(to) ? { due: onDay(0, task.dueAt) } : {})
    }, !urgent(from) && urgent(to) ? `${name}: scheduled today` : `${name}: ${important(to) ? 'marked important' : 'no longer important'}`)
  }
  /** The push asked for: the dates that made it urgent go that many days out; 0 keeps them. */
  const push = (days: number | null): void => {
    if (!pushing) return
    const { task, to } = pushing
    setPushing(null)
    if (days === null) return chime('stay')
    const name = QUADS.find((quad) => quad.id === to)!.title
    const soon = (iso: string | null): boolean => isUrgent({ dueAt: iso, deadline: null })
    setLanding({ id: task.id, q: to })
    save(task, {
      ...(important(quadrantOf(task)) !== important(to) ? { important: important(to) ? 1 : 0 } : {}),
      ...(soon(task.dueAt) ? { due: onDay(days, task.dueAt) } : {}),
      ...(soon(task.deadline) ? { deadline: onDay(days, task.deadline) } : {})
    }, `${name}: moved to ${whenInLine(onDay(days, task.dueAt ?? task.deadline), !!task.allDay)}`)
  }

  // Split, only the pane in front answers keys.
  const here = useHere()
  // ⌘A, ⇧- or ⌘-click pick several, to do, move or bin together, as in every task list.
  // In the order J walks them: down the left boxes, then down the right, so a run picked with ⇧J or ⇧-click is the
  // cards between, never a card from a box beside.
  const walked = [...boxes[0], ...boxes[2], ...boxes[1], ...boxes[3]]
  const several = useTaskPick(example ? [] : walked, chosen ? walked.indexOf(chosen) : -1, { here, off: example, tickLot: tick.tickLot })
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (!here()) return
      if (typing() || event.defaultPrevented || event.metaKey || event.ctrlKey || example) return
      if (event.altKey && event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
      // ⇧J and ⇧K (⇧↓ ⇧↑) walk as J and K do, picking the cards they pass.
      const picks = pickStep(event)
      const key = picks ? (picks > 0 ? 'j' : 'k') : keySaid(event)
      const take = (run: () => void): void => (event.preventDefault(), run())
      // The push asked for: ↵ takes a week, Esc keeps it where it was.
      if (pushing && key === 'Escape') return take(() => push(null))
      if (pushing && key === 'Enter') return take(() => push(7))
      // ⌥↑ and ⌥↓ move the card up and down its box, as on the week board.
      if (event.altKey && (key === 'ArrowUp' || key === 'ArrowDown')) {
        if (!chosen) return
        const to = row + (key === 'ArrowUp' ? -1 : 1)
        if (to < 0 || to >= column.length) return take(() => chime('nope'))
        const order = [...column]
        ;[order[row], order[to]] = [order[to], order[row]]
        return take(() => reorder(order))
      }
      // G and g g: the last card on the page (the bottom box with any), and the first.
      const end = listEnd(event)
      if (end) {
        const filled = [0, 1, 2, 3].filter((q) => boxes[q].length)
        const q = end === 'last' ? filled.at(-1) : filled[0]
        if (q === undefined) return
        return take(() => setAt({ q, id: (end === 'last' ? boxes[q].at(-1) : boxes[q][0])!.id }))
      }
      // Across: the box beside, at the same height where it has one.
      const across = (q: number): void => {
        const list = boxes[q]
        const next = list[Math.min(Math.max(row, 0), list.length - 1)]
        setAt({ q, id: next?.id ?? null })
      }
      if (key === 'h' || key === 'ArrowLeft') return take(() => at.q % 2 && across(at.q - 1))
      if (key === 'l' || key === 'ArrowRight') return take(() => at.q % 2 || across(at.q + 1))
      // Down and up the box, and on into the box below or above it.
      if (key === 'j' || key === 'ArrowDown' || key === 'k' || key === 'ArrowUp') {
        const down = key === 'j' || key === 'ArrowDown'
        const to = row + (down ? 1 : -1)
        const reach = (q: number, id: string | null): void => (setAt({ q, id }), void (picks && id && several.extend(chosen?.id, id)))
        if (to >= 0 && to < column.length) return take(() => reach(at.q, column[to].id))
        const q = at.q + (down ? 2 : -2)
        if (q < 0 || q > 3) return take(() => chime('nope'))
        const list = boxes[q]
        return take(() => reach(q, (down ? list[0] : list[list.length - 1])?.id ?? null))
      }
      if (!chosen) return
      if (/^[1-4]$/.test(key)) return take(() => send(chosen, QUADS[Number(key) - 1].id))
      if (key === 'Enter') return take(() => pick(chosen.id))
      if (key === 'e') return take(() => tick.press(chosen))
      // ⌫ as in every list: closed without doing, into the Bin, with Undo.
      if (key === 'Backspace' || key === 'Delete') return take(() => void moveToBin([{ type: 'task', id: chosen.id, status: chosen.status }]))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <>
      <Page aside={!!open} wide={!today} fit="columns" title={today ? 'today' : 'matrix'} count={example ? undefined : several.chosen.length || live.length} unit={several.chosen.length ? ['selected', 'selected'] : today ? ['task today', 'tasks today'] : ['task', 'tasks']} actions={several.bar ?? today?.actions ?? all?.actions ??
        // The one fact the boxes rest on, said plainly; the keys are its tip (and in the Keys list), never a cheat sheet
        // of keycaps across the bar in place of controls (3 Dec). A picked task's box heads say "Send it here 1" in place.
        <Tip label={<span className="flex items-center gap-1">{vim ? <><Pressed keys="H" /><Pressed keys="J" /><Pressed keys="K" /><Pressed keys="L" /></> : <><Pressed keys="←" /><Pressed keys="↓" /><Pressed keys="↑" /><Pressed keys="→" /></>} move · <Pressed keys="⌥↑" /><Pressed keys="⌥↓" /> order · <Pressed keys="1" /> to <Pressed keys="4" /> send to a box</span>}>
          <span data-matrix-rule className="hidden text-control whitespace-nowrap text-muted-foreground @[52rem]/page:inline">Urgent: late, or within two days</span>
        </Tip>
      }>
        {!several.chosen.length && (today?.lead ?? all?.lead)}
        <DndContext accessibility={dragWords}
          sensors={sensors}
          collisionDetection={cardsFirst}
          onDragStart={({ active }) => {
            chime('lift')
            setLanding(null)
            const task = live.find((one) => one.id === String(active.id))
            const node = document.querySelector(`[data-sortable-id="${CSS.escape(String(active.id))}"]`)
            if (task) setCarried({ task, width: node?.getBoundingClientRect().width ?? 224 })
            ticks.start(task ? quadrantOf(task) : null)
          }}
          onDragMove={({ active, over }) => {
            // Over a card: its box lights; in the card's own box, a line shows which side it goes.
            const card = over && String(over.id).startsWith('on:') ? String(over.id).slice(3) : null
            const q = card ? boxWith(card) : -1
            const box = card ? (QUADS[q]?.id ?? null) : over ? (String(over.id) as Quadrant) : null
            if (box !== overRef.current) setOver((overRef.current = box))
            const rect = active.rect.current.translated
            const next = card && q === boxWith(String(active.id)) && rect && over ? { id: card, after: rect.top + rect.height / 2 > over.rect.top + over.rect.height / 2 } : null
            if (next?.id !== between?.id || next?.after !== between?.after) setBetween(next)
            ticks(next ? `${next.id}:${next.after}` : box)
          }}
          onDragCancel={() => (setCarried(null), setOver((overRef.current = null)), setBetween(null))}
          onDragEnd={({ active, over }) => {
            setCarried(null)
            setOver((overRef.current = null))
            const place = between
            setBetween(null)
            const task = live.find((one) => one.id === String(active.id))
            const card = over && String(over.id).startsWith('on:') ? String(over.id).slice(3) : null
            const to = card ? QUADS[boxWith(card)]?.id : over ? (String(over.id) as Quadrant) : undefined
            if (!task || !to) return chime('stay')
            // In its own box, beside the card it was let go on: a new order for the box.
            if (to === boxOf(task)) {
              if (!place) return chime('stay')
              const list = boxes[boxWith(task.id)]
              const order = list.filter((one) => one !== task)
              order.splice(order.findIndex((one) => one.id === place.id) + (place.after ? 1 : 0), 0, task)
              if (order.every((one, index) => one === list[index])) return chime('stay')
              return reorder(order)
            }
            send(task, to)
          }}
        >
          {today && <TodayLine left={live.length} done={today.done} ready={!unloaded(tasks)} onAll={today.onAll} />}
          <Example on={example} className="@[34rem]/page:min-h-0 @[34rem]/page:flex-1" tryIt="add a task in Today, like ‘finish the essay by Friday !!’, and see which box it lands in. Drag it to another box to change how much it matters.">
          {/* The four boxes share the window in two equal rows, never taller than it. A box with more
              than fits scrolls inside itself, so its title always shows.
              data-no-split: a card carried here goes to another box, so "Open on the left / right" never come up
              over the boxes or the task beside them, and nothing steps aside during the carry (split-drop.tsx). */}
          <div data-no-split className="grid grid-cols-1 gap-3 px-3 pb-3 @[34rem]/page:min-h-0 @[34rem]/page:flex-1 @[34rem]/page:grid-cols-2 @[34rem]/page:[grid-template-rows:var(--matrix-rows)]"
            style={{ '--matrix-rows': MATRIX_ROWS } as React.CSSProperties}>
            {QUADS.map((quad, q) => (
              <Box key={quad.id} id={quad.id}
                className={`flex min-h-[7rem] min-w-0 flex-col @[34rem]/page:min-h-0 gap-1 rounded-lg border p-2 transition-colors ${over === quad.id ? 'bg-accent/60 ring-1 ring-ring' : q === at.q ? 'bg-accent/25' : ''}`}>
                <header className="mb-1 shrink-0 px-1">
                  <h2 className="flex flex-wrap items-baseline gap-x-2 text-heading font-semibold *:whitespace-nowrap" style={{ color: `var(--tt-color-text-${quad.tint})` }}>
                    <span>{quad.title}</span>
                    {/* An empty box says so in its body ("Nothing here"): "Plan 0 tasks" over it said it twice. */}
                    {boxes[q].length > 0 && <span className="text-xs font-normal text-muted-foreground tabular-nums"><Rolling text={`${boxes[q].length} ${boxes[q].length === 1 ? 'task' : 'tasks'}`} by="word" /></span>}
                    {/* The key only while a task is picked, and said in words: a bare 1 to 4 read as a count. */}
                    {chosen && q !== at.q && <span className="ml-auto flex items-center gap-1.5 text-xs font-normal text-muted-foreground">Send it here <Pressed keys={String(q + 1)} /></span>}
                  </h2>
                  <p className="text-xs text-muted-foreground">{quad.said}</p>
                </header>
                {pushing?.to === quad.id && (
                  <div className="flex shrink-0 flex-wrap items-center gap-1 rounded-md border border-dashed border-ring/60 px-2 py-1.5 text-xs text-muted-foreground">
                    <span className="mr-auto min-w-0 truncate">{today ? <>To leave Today, push {quoted(taskName(pushing.task.title).text, 80)} out:</> : <>Not urgent, so push {quoted(taskName(pushing.task.title).text, 80)} out:</>}</span>
                    <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={() => push(7)}>A week <Pressed keys="↵" /></Button>
                    <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={() => push(14)}>Two weeks</Button>
                    <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={() => push(null)}>Cancel <Pressed keys="Esc" /></Button>
                  </div>
                )}
                {/* Fades at both edges while there is more past them: scrolled, its first card stood cut under the head with
                    nothing saying more was above (13 Dec sheets, see-through). */}
                <BoxList className="mf-more -mx-1 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overscroll-contain px-1 pb-0.5 [--row-gap:0.25rem]">
                  {boxes[q].slice(0, capOf(q)).map((task) => (
                    <motion.div key={task.id} className={`relative ${tick.ticking(task.id) ? 'mf-tick-leave' : ''}`}
                      // Just dropped here: it settles in from the chip's tilt. Sent by a key (1 to 4) it is simply there: the ring and the chime answer.
                      initial={!byKeys() && (landing?.id === task.id || pushing?.task.id === task.id) ? { opacity: 0.4, scale: 0.97, rotate: -1.5 } : false}
                      animate={{ opacity: 1, scale: 1, rotate: 0 }} transition={{ duration: 0.35, ease: [0.42, 0, 0.58, 1] as const }}>
                      {/* Where a card carried in its own box will go: a line above or below this one. */}
                      {between?.id === task.id && <DropLine how={between.after ? 'after' : 'before'} style={{ left: 12, zIndex: 10, top: between.after ? 'calc(100% + 2px)' : -2 }} />}
                      <Carried id={task.id}>
                        <RowMenu items={example ? [] : () => several.menu(task) ?? taskMenu(task, { open: () => (setAt({ q, id: task.id }), pick(task.id)), complete: () => tick.tickOff(task), now: taskNow })}>
                          <div><Card task={task} tick={tick} kids={kidsOf.get(task.id) ?? NO_KIDS} at={at.id === task.id && at.q === q} open={open?.id === task.id} picked={several.chosen.includes(task.id)} time={time} onClick={(event) => (setAt({ q, id: task.id }), several.click(event, task.id) || pick(task.id))} /></div>
                        </RowMenu>
                      </Carried>
                    </motion.div>
                  ))}
                  <ShowMore total={boxes[q].length} shown={Math.min(capOf(q), boxes[q].length)} few={MATRIX_FEW} className="shrink-0"
                    onMore={() => (chime('open'), setMore({ ...more, [quad.id]: capOf(q) + MORE_STEP }))} onFewer={() => (chime('fold'), setMore({ ...more, [quad.id]: MATRIX_FEW }))} />
                  {/* Said only once the tasks are read, so coming back never flashes it. */}
                  {!boxes[q].length && !unloaded(tasks) && <p data-box-empty className="px-1 py-2 text-control text-muted-foreground">{emptySaid(quad.id, !!carried, !!today)}</p>}
                </BoxList>
              </Box>
            ))}
          </div>
          </Example>
          <Overlay modifiers={[underPointer]} dropAnimation={document.documentElement.dataset.motion === 'off' || landing ? null : SETTLE}>
            {carried ? (
              // The card every list carries (carry.tsx), clear of the line as theirs rides. It stands straight in the hand, as a
              // paper sticky straightens when lifted: turned a little, its corner reached onto the line it must stay clear of.
              // It says what letting go does: into another box, or beside a card in its own.
              <div className="w-fit">
                <CarriedCard title={taskName(carried.task.title).text}
                  words={over && over !== boxOf(carried.task) ? `Move to ${quoted(QUADS.find((quad) => quad.id === over)!.title, 40)}` : between ? 'Move here' : null}
                  icon={<span aria-hidden className="size-2 shrink-0 rounded-[2px]" style={{ background: `var(--tt-color-text-${QUADS.find((quad) => quad.id === quadrantOf(carried.task))!.tint})` }} />} />
              </div>
            ) : null}
          </Overlay>
        </DndContext>
      </Page>
      {open && <TaskDetail key={open.id} task={open} onClose={() => setOpen(null)} onOpen={onOpen} />}
    </>
  )
}

/** How many tasks a box draws before "Show more". */
const MATRIX_FEW = 40

/** Today's tasks only, what the Today page passes in: their ids, what is done today, and its own header. */
type TodayScope = { ids: string[]; done: number; actions: ReactNode; /** The Tasks switch, at the pane's foot. */ lead?: ReactNode; onAll: () => void }

/**
 * The four boxes all one size: two equal rows (the owner, 9 Dec: "fix the uneven grids"). Rows sized by the fuller box
 * (3 Dec) drew "Do now" with six tasks in a short box beside a tall "Hand off or batch". A box with more than fits
 * scrolls inside itself, and no row is squashed below 10rem (in a short window the page scrolls).
 */
const MATRIX_ROWS = 'minmax(10rem, 1fr) minmax(10rem, 1fr)'

/** An empty box, said for where it is. Every task on today is due soon, so on Today the two calm boxes are where a task goes to leave the day. */
const emptySaid = (box: Quadrant, carrying: boolean, today: boolean): string =>
  !today ? (carrying ? 'Drop a task here' : 'Nothing here')
    : urgent(box) ? (carrying ? 'Drop a task here' : 'Nothing here today')
    : carrying ? 'Drop it here to move it off today' : 'Today’s tasks are all due soon, so none sit here. Drag one here to move it to a later day.'

/** Over Today's boxes: whose tasks these are, and the way to all of them. */
function TodayLine({ left, done, ready, onAll }: { left: number; done: number; ready: boolean; onAll: () => void }): React.JSX.Element {
  const said = !ready || left ? 'Today’s tasks, by how soon and how much they matter' : done ? 'Everything on today is done' : 'Nothing on today yet'
  return (
    // The words wrap in their own group; "Every task" keeps its place at the first line's right.
    <div data-today-scope data-said={said} className="flex shrink-0 items-start gap-3 px-4 pb-3 text-[0.9375rem]">
      <div className="flex min-h-7 min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-medium text-foreground"><Rolling text={said} by="word" /></span>
        {ready && !left && !done && <span className="text-muted-foreground">Add one from the list, or see every task in four boxes.</span>}
      </div>
      {/* Its keys said on pointing, never boxed letters beside the words (the user, 23 Nov: Journal's lone "T"). */}
      <Tip label={<span className="flex items-center gap-1.5">Every task, in four boxes <Pressed keys="G Q" /></span>}>
        <Button data-all-matrix variant="ghost" size="sm" className="h-7 shrink-0 px-2 text-sm" onClick={onAll}>Every task</Button>
      </Tip>
    </div>
  )
}

/**
 * One task as its Today row draws it (TaskLine, as the project board's cards do): its name with its link as the one
 * chip, its length, priority and day, time so far, sites let through and project, and what the Matrix adds to the small
 * line: how often it was carried over and its subtasks counted (item 94, the owner, 9 Dec: "it seems to be lacking
 * recent tasks features"). The card's own frame is all this file draws.
 */
function Card({ task, tick, kids, at, open, picked, time, onClick }: { task: Task; tick: TickOff; kids: { done: number; all: number }; at: boolean; open: boolean; picked: boolean; /** The time on the tasks here and the session running on one (task-time.tsx). */ time: TaskTime; onClick: (event: React.MouseEvent) => void }): React.JSX.Element {
  const times = carriedTimes(task)
  return (
    <div data-card data-cursor={at || undefined}
      className={`relative flex w-full touch-none items-start gap-2.5 rounded-md border bg-background px-2 py-1.5 text-left text-control transition-colors data-[fluid-hover-active]:bg-accent/60 ${at ? 'border-foreground/25 bg-accent/70' : ''} ${open ? 'bg-accent' : ''} ${picked ? PICKED : ''}`}>
      <TaskLine task={task} time={time} compact picked={picked} going={tick.ticking(task.id)} onTick={() => tick.press(task)} onRow={onClick}
        more={times > 0 || kids.all > 0}
        extra={<>
          {times > 0 && !task.recurrence && (
            <Tip label="Times it was carried over: left undone past its day, or moved later">
              <span data-carried={times} className="flex items-center gap-1 tabular-nums"><RotateCw className="size-3" />Carried {num(times)}×</span>
            </Tip>
          )}
          <KidsCount id={task.id} kids={kids} />
        </>} />
    </div>
  )
}

/**
 * A box's cards: the one nearest the pointer is lit, so moving down the box
 * through the gap between two cards never goes dark (glide.tsx). The cards are
 * opaque, so the light is each card's own fill rather than one gliding under them.
 * A full box says so by its fading foot and its "Show more", not a "+N more" arrow pill: that arrow is for side
 * panels and the sidebar, never full pages (the user, 25 Nov).
 */
function BoxList({ className, children }: { className: string; children: ReactNode }): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  const hover = useFluidHover(box, { items: '[data-card]' })
  return <div ref={box} data-matrix-list {...hover.handlers} className={`relative ${className}`}>{children}</div>
}

/** A box a task can be dropped in. */
function Box({ id, className, children }: { id: Quadrant; className: string; children: ReactNode }): React.JSX.Element {
  const { setNodeRef } = useDroppable({ id })
  return <section ref={setNodeRef} data-quadrant={id} className={className}>{children}</section>
}

/** A card that can be picked up; the place it left stays, faint, until it lands. */
function Carried({ id, children }: { id: string; children: ReactNode }): React.JSX.Element {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id })
  // Also somewhere to drop: another card let go on it goes beside it.
  const { setNodeRef: dropOn } = useDroppable({ id: `on:${id}` })
  // Its own place while carried: the quiet band every list draws (carry.tsx).
  return <div ref={(node) => (setNodeRef(node), dropOn(node))} data-sortable-id={id} {...listeners} className={isDragging ? HELD : undefined}>{isDragging && <OwnRoom />}{children}</div>
}
