import { revealRow, menuOpen } from '@/lib/menu-keys'
import { isKey, keySaid } from '@/lib/keys'
import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { chime } from '@/lib/sound'
import { realMove } from '@/lib/real-move'
import { byKeys, EASE, sheetMotion, still } from '@/lib/motion'
import { unloaded, useLive, haligtree, type Task } from '@/lib/haligtree'
import { placed, taskName } from '@/lib/tasks'
import { hoursSaid } from '@/lib/day-plan'
import { moveToBin } from '@/lib/to-bin'
import { RowMenu, copy, type RowItem } from './row-menu'
import { forMany } from './late-tasks'
import { Kbd, Rolling, Tags, Tip, VirtualList, listEnd, pickStep, toast } from './ui'
import { LengthChip, pressTask, startOn, taskMenu, useTaskNow } from './tasks-view'
import { DOT_IN_LINE, SessionDot, SpentTip, useTaskTime } from './task-time'
import { PICKED } from './row-shape'
import { runAt } from '@/lib/picked-run'
import { usePicking } from '@/lib/pick-range'
import { QUADS, byMatrix } from './matrix-view'
import { quadrantOf } from '../../../../main/task-words'
import { num, startOfDay } from '../../../../main/dates'

/**
 * “I have 15 minutes”: the open tasks short enough for the time there is, in
 * the Matrix's order (urgent and important first), each with its length. One
 * picked starts a focus session on it, as long as its estimate. Tasks with no
 * length yet come after, each a key away from having one. The length asked
 * for is remembered for next time.
 */

/** The lengths offered: a key each, 1 to 5, in the sheet. */
export const FIT_CHOICES = [5, 10, 15, 30, 60] as const
const DEFAULT_MINUTES = 15
/** How many tasks a list draws whole. */
const DRAWN_WHOLE = 80

/** Open the list, for a length or the last one asked for. */
export const openFits = (minutes?: number): void => void window.dispatchEvent(new CustomEvent('haligtree:fits', { detail: minutes }))

/** A menu less some of its lines, inside its islands too. */
const without = (items: RowItem[], gone: (label: string) => boolean): RowItem[] => items.flatMap((item): RowItem[] =>
  !item || item === 'separator' ? [item] : 'island' in item ? [{ ...item, rows: without(item.rows, gone) }] : 'label' in item && gone(item.label) ? [] : [item])

/** What can be done now: open, not waiting on anyone, and no routine before its day. */
const doable = (task: Task): boolean =>
  task.status === 'open' && !task.waitingOn && (!task.recurrence || (placed(task) ?? Infinity) < startOfDay(1))


/** The sheet, over the main window, when asked for. */
export function FitsSheet(): React.JSX.Element {
  const [asked, setAsked] = useState<number | null>(null)
  useEffect(() => {
    const ask = (event: Event): void => {
      const given = (event as CustomEvent<number | undefined>).detail
      void haligtree.settings().then((settings) => {
        const minutes = given ?? settings.fitMinutes ?? DEFAULT_MINUTES
        if (given && given !== settings.fitMinutes) void haligtree.setSettings({ fitMinutes: given })
        chime('slide')
        setAsked(minutes)
      })
    }
    window.addEventListener('haligtree:fits', ask)
    return () => window.removeEventListener('haligtree:fits', ask)
  }, [])
  return <AnimatePresence>{asked !== null && <Fits key="fits" start={asked} onClose={() => setAsked(null)} />}</AnimatePresence>
}

function Fits({ start, onClose }: { start: number; onClose: () => void }): React.JSX.Element {
  const [sheet] = useState(() => sheetMotion(byKeys(), 0.18))
  const [minutes, setMinutes] = useState(start)
  const all = useLive(haligtree.tasks, [] as Task[])
  const now = useTaskNow()
  // The time on these tasks and the session running on one (task-time.tsx).
  const time = useTaskTime()
  const open = useMemo(() => all.filter(doable), [all])
  const fit = useMemo(() => byMatrix(open.filter((task) => task.estimate !== null && task.estimate <= minutes)), [open, minutes])
  const unsized = useMemo(() => byMatrix(open.filter((task) => task.estimate === null)), [open])
  const longer = open.filter((task) => task.estimate !== null && task.estimate > minutes)
  const shortest = longer.length ? Math.min(...longer.map((task) => task.estimate!)) : null
  const rows = useMemo(() => [...fit, ...unsized], [fit, unsized])
  const [at, setAt] = useState(0)
  const [picked, setPicked] = useState<string[]>([])
  const live = picked.filter((id) => rows.some((task) => task.id === id))
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => void setAt((was) => Math.min(was, Math.max(rows.length - 1, 0))), [rows.length])
  useEffect(() => void revealRow(list.current?.querySelector('[data-fit-at]')), [at])

  const choices = FIT_CHOICES.includes(minutes as (typeof FIT_CHOICES)[number]) ? [...FIT_CHOICES] : [...FIT_CHOICES, minutes].sort((a, b) => a - b)
  const pickLength = (next: number): void => {
    if (next === minutes) return
    setMinutes(next)
    setAt(0)
    void haligtree.setSettings({ fitMinutes: next })
  }
  const close = (): void => (chime('fold'), onClose())
  /** Start: a task with a length for its length; one with none for the time there is. */
  const begin = (task: Task): void => {
    onClose()
    startOn(task.estimate === null ? { ...task, estimate: minutes } : task)
  }
  const openTask = (task: Task): void => (onClose(), window.api.openInHome('task', task.id))
  /** A length for a task that had none, or a new one: heard, undoable, and it moves up if it fits now. */
  const giveLength = (task: Task, length: number): void => void forMany.length([task], length)
  // ⌘-click, ⇧-click, x and ⇧J ⇧K (⇧↓ ⇧↑) pick as every list does (lib/pick-range.ts).
  const picking = usePicking(rows.map((task) => task.id), live, setPicked)
  const toggle = picking.toggle
  const chosen = (): Task[] => (live.length ? rows.filter((task) => live.includes(task.id)) : rows[at] ? [rows[at]] : [])
  const toBin = (): void => void moveToBin(chosen().map((task) => ({ type: 'task', id: task.id, status: task.status }))).then((n) => n && setPicked([]))
  const copyThem = (): void => {
    const lines = chosen().map((task) => taskName(task.title).text)
    if (lines.length) copy(lines.join('\n'), lines.length === 1 ? 'Task copied' : `Copied ${num(lines.length)}, one to a line`)
  }
  const doneThem = (): void => {
    const tasks = chosen()
    setPicked([])
    if (tasks.length === 1) return pressTask(tasks[0])
    chime('done')
    void haligtree.doneTasks(tasks.map((task) => task.id)).then((was) =>
      toast(`${num(tasks.length)} done`, () => void haligtree.undoneTasks(tasks.map((task, index) => ({ id: task.id, was: was[index] })))))
  }
  const menuOf = (task: Task): RowItem[] => live.length > 1 && live.includes(task.id)
    ? [
        { label: `Mark ${num(live.length)} done`, run: doneThem },
        { label: `Copy ${num(live.length)}`, keys: '⌘C', run: copyThem },
        { label: 'Clear the selection', keys: 'Esc', run: () => (chime('off'), setPicked([])) },
        'separator',
        { label: `Move ${num(live.length)} to the Bin`, keys: '⌫', danger: true, run: toBin }
      ]
    : [
        ...(task.estimate === null ? [{ label: `Start a focus session, ${hoursSaid(minutes)}`, run: () => begin(task) }] : []),
        // Its own length line below, in this sheet's lengths, takes the place of the menu's.
        ...without(taskMenu(task, { open: () => openTask(task), now }), (label) => (task.estimate === null && label.startsWith('Start a focus session')) || label.startsWith('How long it takes')),
        'separator',
        { label: task.estimate === null ? 'Give it a length' : 'Change its length', items: FIT_CHOICES.map((length, index) => ({ label: `~${hoursSaid(length)}`, keys: String(index + 1), run: () => giveLength(task, length) })) }
      ]

  // The keys, while it is open: taken before the page under it hears them.
  const keys = useRef<(event: KeyboardEvent) => void>(() => {})
  keys.current = (event) => {
    if (menuOpen()) return
    const task = rows[at]
    const plain = !event.metaKey && !event.ctrlKey && !event.altKey
    const index = choices.indexOf(minutes)
    if (event.key === 'Escape') live.length ? (chime('off'), setPicked([])) : close()
    else if (plain && listEnd(event)) setAt(listEnd(event) === 'last' ? Math.max(0, rows.length - 1) : 0)
    else if (pickStep(event) && rows.length) {
      const to = Math.max(0, Math.min(rows.length - 1, at + pickStep(event)))
      setAt(to)
      picking.extend(task?.id, rows[to].id)
    }
    else if (plain && (event.key === 'ArrowDown' || isKey(event, 'J'))) setAt((n) => Math.min(n + 1, rows.length - 1))
    else if (plain && (event.key === 'ArrowUp' || isKey(event, 'K'))) setAt((n) => Math.max(n - 1, 0))
    else if (plain && event.key === 'ArrowRight' && index < choices.length - 1) (chime('tap'), pickLength(choices[index + 1]))
    else if (plain && event.key === 'ArrowLeft' && index > 0) (chime('tap'), pickLength(choices[index - 1]))
    else if (plain && event.key === 'Enter' && task) begin(task)
    else if (plain && /^[1-5]$/.test(keySaid(event)) && task) giveLength(task, FIT_CHOICES[Number(keySaid(event)) - 1])
    else if (plain && isKey(event, 'X') && task) toggle(task.id)
    else if (isKey(event, '⌘A')) rows.length && rows.every((one) => live.includes(one.id)) ? chime('nope') : (chime('on'), setPicked(rows.map((one) => one.id)))
    else if ((event.key === 'Backspace' || event.key === 'Delete') && !event.ctrlKey && !event.altKey && (live.length || task)) toBin()
    else if (isKey(event, '⌘C') && (window.getSelection()?.isCollapsed ?? true) && (live.length || task)) copyThem()
    else return
    event.preventDefault()
    event.stopImmediatePropagation()
  }
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => keys.current(event)
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])

  const calm = still() || byKeys()
  const row = (task: Task, index: number, list: Task[], place: number): React.JSX.Element => {
    const quad = QUADS.find((one) => one.id === quadrantOf(task))!
    const here = index === at
    const length = task.estimate
    return (
      <motion.li key={task.id} className="list-none" layout={calm || list.length > DRAWN_WHOLE ? false : 'position'} transition={{ duration: 0.25, ease: EASE }}>
        <RowMenu items={() => menuOf(task)}>
          <div role="button" tabIndex={-1} data-fit-row={task.id} data-fit-at={here || undefined} data-picked={live.includes(task.id) || undefined} data-run={runAt(list, place, (one) => live.includes(one.id))}
            onMouseMove={(event) => realMove(event) && index !== at && setAt(index)}
            onClick={(event) => (picking.click(event, task.id) || begin(task))}
            className={`group/fit flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 ${live.includes(task.id) ? PICKED : here ? 'bg-accent' : ''}`}>
            {/* Its marks on its name's first line, which may take two; the three of them centred with the rest of the row as one
                (design language, Lists and rows). */}
            <span className="flex min-w-0 flex-auto items-start gap-2.5 text-body">
              <Tip label={`${quad.title}: ${quad.said.split('.')[0].toLowerCase()}`}>
                <span className="flex h-[1lh] shrink-0 items-center"><span role="img" aria-label={quad.title} data-quad={quad.id} className="size-2 shrink-0 rounded-[2px]" style={{ background: `var(--tt-color-text-${quad.tint})` }} /></span>
              </Tip>
              {/* Already in a focus session: the dot with the row's marks, before its name. Its time is in the name's tip. */}
              <span className="flex h-[1lh] shrink-0 items-center empty:hidden"><SessionDot id={task.id} time={time} className={DOT_IN_LINE} /></span>
              <SpentTip task={task} time={time}><span className="line-clamp-2 min-w-0 flex-auto text-foreground hyphens-auto [overflow-wrap:break-word]">{taskName(task.title).text || 'Untitled task'}</span></SpentTip>
            </span>
            <Tags tags={taskName(task.title).tags} max={2} go={false} />
            {length !== null ? (
              <>
                {here && <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground"><Kbd>↵</Kbd> start</span>}
                <LengthChip minutes={length} />
              </>
            ) : (
              <span className="flex shrink-0 items-center gap-0.5" data-give-length>
                {FIT_CHOICES.map((one, at_) => (
                  <Tip key={one} label={`Give it ~${hoursSaid(one)}`}>
                    <button type="button" aria-label={`Give it ~${hoursSaid(one)}`} onClick={(event) => (event.stopPropagation(), giveLength(task, one))}
                      className={`flex h-5 min-w-6 items-center justify-center gap-1 rounded-md px-1 text-xs tabular-nums hover:bg-background hover:text-foreground ${here ? 'text-foreground' : 'text-muted-foreground'}`}>
                      {/* Its key keeps its room on every row: come only with the lit one, it slid the lengths along under the pointer, and pressing “10” gave 15 (25 Dec). */}
                      <kbd aria-hidden className={`font-sans text-[0.625rem] text-muted-foreground ${here ? '' : 'invisible'}`}>{at_ + 1}</kbd>{one}
                    </button>
                  </Tip>
                ))}
              </span>
            )}
          </div>
        </RowMenu>
      </motion.li>
    )
  }

  /** One of its two lists: drawn whole, each row gliding to its new place; past DRAWN_WHOLE only the rows in sight, however many there are. */
  const lines = (list: Task[], from: number): React.JSX.Element => list.length > DRAWN_WHOLE
    ? <VirtualList items={list} keyOf={(task) => task.id} cursor={at >= from && at < from + list.length ? at - from : undefined} estimate={33} rowClass="">{(task, index) => row(task, from + index, list, index)}</VirtualList>
    : <ul className="flex flex-col">{list.map((task, index) => row(task, from + index, list, index))}</ul>

  const nobody = !unloaded(all) && !open.length
  return (
    <motion.div role="dialog" aria-modal aria-label="What fits in the time you have" data-fits data-fits-minutes={minutes}
      {...sheet.scrim}
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 pt-[10vh]" onMouseDown={close}>
      <motion.div
        {...sheet.panel}
        className="flex max-h-[78vh] w-[min(36rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-xl border bg-background shadow-(--mf-panel-shadow)"
        onMouseDown={(event) => event.stopPropagation()}>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b px-5 pt-3.5 pb-3">
          <h2 className="text-heading font-semibold text-foreground">I have</h2>
          {/* The chosen one printed, as the big numbers elsewhere are; each stands in the same room chosen or not, so none moves. */}
          <span role="group" aria-label="Minutes" className="flex h-7 items-center">
            {choices.map((one) => (
              <button key={one} type="button" data-chip={one} aria-pressed={one === minutes} onClick={() => (chime('tap'), pickLength(one))}
                className={`flex h-7 min-w-9 items-center justify-center rounded-md px-1 tabular-nums transition-[font-size,color] duration-150 ease-in-out ${one === minutes ? 'mf-worn text-[1.75rem] leading-none text-foreground' : 'text-control text-muted-foreground hover:text-foreground'}`}>
                {one}
              </button>
            ))}
          </span>
          <h2 className="text-heading font-semibold text-foreground">minutes</h2>
          <span className="flex-1" />
          <Kbd>Esc</Kbd>
        </div>
        <div ref={list} className="mf-more min-h-0 flex-1 overflow-y-auto px-3 pt-3 pb-3">
          {unloaded(all) ? null : nobody ? (
            <p data-fits-empty className="px-2 py-4 text-body text-foreground">Nothing on your list. The {hoursSaid(minutes)} are yours.</p>
          ) : (
            <>
              {fit.length ? (
                <p data-fits-said className="px-2 pb-2 text-body text-foreground">
                  <strong className="font-semibold"><Rolling text={fit.length === 1 ? 'One task fits' : `${num(fit.length)} tasks fit`} by="word" /></strong>
                  <span className="text-muted-foreground">, most urgent and important first. Pick one to start a focus session.{longer.length > 0 && ` ${num(longer.length)} ${longer.length === 1 ? 'needs' : 'need'} longer.`}</span>
                </p>
              ) : (
                <div data-fits-empty className="px-2 pb-2">
                  <p className="text-base font-semibold text-foreground">Nothing fits in {hoursSaid(minutes)}.</p>
                  <p className="mt-0.5 text-body text-(--mf-muted-strong)">
                    {/* The way on, said where the person is stuck, with the keys that take it: the lit task below
                        is the first with no length, so 1 to 5 sizes it at once (13 Dec frames: "34 tasks have no
                        length yet" read as a dead end). */}
                    {unsized.length ? <>{unsized.length === 1 ? 'One task has' : `${num(unsized.length)} tasks have`} no length yet. Give the lit one a length with <Kbd>1</Kbd> to <Kbd>5</Kbd>, or click one beside it: if it fits, it moves up here.</> : null}
                    {unsized.length && shortest ? ' ' : null}
                    {shortest ? <>The shortest takes {hoursSaid(shortest)}.{' '}
                      {choices.find((one) => one >= shortest) && (
                        <button type="button" data-fits-longer onClick={() => (chime('tap'), pickLength(choices.find((one) => one >= shortest)!))} className="font-medium text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground/70">
                          Try {choices.find((one) => one >= shortest)} minutes
                        </button>
                      )}</> : null}
                  </p>
                </div>
              )}
              <div data-fits-list>{lines(fit, 0)}</div>
              {unsized.length > 0 && (
                <>
                  <div className="mt-3 flex items-baseline gap-2 px-2 pb-1">
                    <h3 className="text-control font-semibold text-foreground">No length yet</h3>
                    {/* Said once: with nothing fitting, the words above already say it. */}
                    {fit.length > 0 && <span className="text-control text-muted-foreground">Press 1 to 5, or click a length, and it moves up if it fits.</span>}
                  </div>
                  <div data-fits-unsized>{lines(unsized, fit.length)}</div>
                </>
              )}
            </>
          )}
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-t px-5 py-2 text-xs text-muted-foreground">
          {live.length ? (
            <>
              <span className="font-medium text-foreground">{num(live.length)} selected</span>
              <span className="flex items-center gap-1.5"><Kbd>⌫</Kbd> to the Bin</span>
              <span className="flex items-center gap-1.5"><Kbd>⌘C</Kbd> copy</span>
              <span className="flex items-center gap-1.5"><Kbd>esc</Kbd> clear</span>
            </>
          ) : (
            <>
              <span className="flex items-center gap-1.5"><span className="flex gap-0.5"><Kbd>↑</Kbd><Kbd>↓</Kbd></span> move</span>
              <span className="flex items-center gap-1.5"><span className="flex gap-0.5"><Kbd>←</Kbd><Kbd>→</Kbd></span> more or less time</span>
              <span className="flex items-center gap-1.5"><Kbd>↵</Kbd> start</span>
              <span className="flex items-center gap-1.5"><Kbd>1</Kbd> to <Kbd>5</Kbd> a length</span>
              <span className="flex items-center gap-1.5"><Kbd>esc</Kbd> close</span>
            </>
          )}
        </div>
      </motion.div>
    </motion.div>
  )
}
