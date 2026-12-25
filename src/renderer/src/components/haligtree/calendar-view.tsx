import { memo, startTransition, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { TaskSite } from './task-site'
import { CardAt, CarriedCard, swallowRelease } from './carry'
import { whenDrawn } from '@/lib/when-drawn'
import { isKey, keySaid } from '@/lib/keys'
import { useReading, useReadsIn, useSeen } from '@/lib/reads-in'
import { CalendarClock, CalendarX2, Check, ChevronDown, Hourglass, PanelLeft, Repeat as RepeatIcon } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Button } from '@/components/ui/button'
import { ChevronLeft, ChevronRight, Inbox } from '@/components/ui/icons'
import { chime } from '@/lib/sound'
import { useBeforePaint } from '@/lib/before-paint'
import { edgeProps } from '@/lib/edge'
import { slotTicker } from '@/lib/proximity'
import { EASING, byKeys, glideWay, still } from '@/lib/motion'
import { mayCarry } from '@/lib/own-press'
import { PRIORITY_TINT, useKidCounts, running, setSpan, spanOf, spanWords, standsIn, taskName, topsOf, touches } from '@/lib/tasks'
import { edgeScroll } from '@/lib/edge-scroll'
import { moveToBin } from '@/lib/to-bin'
import { useHere } from '@/lib/split'
import { useStepped } from '@/lib/nav'
import { clock, useMinute } from '@/lib/clock'
import { placeTask } from '@/lib/calendar'
import { CALM, land as landOn, type Landing } from '@/lib/snap'
import { call, unloaded, useLive, haligtree, whenInLine, type Item, type Task } from '@/lib/haligtree'
import { lengthSaid } from '../../../../main/day-load'
import { dayjs, dayKey, num, plural, weekNumber, type Dayjs } from '../../../../main/dates'
import { Fades, Island, NewButton, POP_ISLANDS, Rolling, Tip, listEnd, stage, typing, useScrollEnds } from './ui'
import { MORE_STEP } from './show-more'
import { IslandBox, useFold } from './islands'
import { RowMenu, type RowItem } from './row-menu'
import { AddPopover, DraftMark, OpenPopover, addLines as addMenu, daysOf, placeKey, placeOf, stayPut, useLeaving, type Add, type Opened } from './cal-add'
import { MonthPlan, MonthShowMenu, Passing, clickOpens, makePassing, type DayPicture } from './month-plan'
import type { Media } from '../../../../main/media'
import { PeriodSteps } from './periods-view'
import { crossLevels, crossed, usePinchLevels, type Way } from './cal-pinch'
import { taskMenu, useTaskNow } from './tasks-view'
import { DaySide, type SideAsk } from './day-side'
import { Highlight, useFluidHover } from './glide'
import { LateMenu, lateItems, lateOnes } from './late-tasks'
import { PlanDid, PlannedTotal, useFocusOn } from './planned-did'
import { calendarHere } from '@/lib/calendar-scope'
import { useLayers, useEvents, events as eventsApi, zoneShort } from '@/lib/events'
import { CalendarLayers, EventBlock, EventChip, EventLine, HOUR, ZoneHeads, ZoneHours, allDayOn, changeOne, colorFor, copyEvent, cutEvent, duplicateEvent, eventSpans, gutterOf, holding, hm, macShown, pasteEvent, span as timeSpan, useSecondZone, type Shown } from './calendar-events'
import { TaskLine, TouchedDot, pressSaid, pressTask, useTickOff } from './tasks-view'
import { ParentLine, twigs, useTaskRows } from './task-tree'
import { KidsCount, KidsFold, useKidsTurn } from './kids-fold'
import { Branches } from './branches'
import { useTaskTime } from './task-time'
import { AliveIcon } from '@/components/ui/alive-icon'
import { FLOAT } from '@/lib/float'
import DotsHorizontalIcon from '@/components/ui/dots-horizontal-icon'
import { useCaptures, type CaptureMeta } from '../capture-list'
import { kindOf } from '../capture-kinds/capture-kind-picker'
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { splitTags } from '@/lib/haligtree'
import { quoted } from '../../../../main/clip'
import { goalChips, goalDays, studyChips, useStudy, type StudyDay } from './study-days'
import { WeekLine, useWeekLines } from './week-line'
import { InkDot } from './dot'
import '@/lib/carry-cursor'

type Mode = 'day' | 'week' | 'month'
/** One level of the Calendar: a month, a week or a day, about a day. */
type Level = { mode: Mode; anchor: Dayjs }

/** Every file in the book, as Files lists them (main/media.ts), read again as the book changes. */
const mediaList = (): Promise<Media[]> => call<Media[]>('media:list')
/**
 * The pictures days earned on the Calendar's Month (work list 261): a day wears the first picture the person kept that
 * day in a note (never a deck's, never one gone), and how many more; a day with none stays empty. Only a picture a note
 * in sight still holds: Files keeps one held only by archived notes (or by none), with no note, and after a fresh start
 * the old book's pictures still stood on 12 and 16 Dec (the owner, 18 Dec: "ive just started afresh...?").
 */
function useDayPictures(): Map<string, DayPicture> {
  const all = useLive(mediaList, [] as Media[], [], ['capture', 'item'])
  return useMemo(() => {
    const by = new Map<string, DayPicture>()
    for (const one of [...all].sort((a, b) => a.at.localeCompare(b.at))) {
      if (one.kind !== 'picture' || one.deck || one.gone || one.private || !one.at || !one.uses.length) continue
      const day = dayKey(dayjs(one.at))
      const was = by.get(day)
      by.set(day, was ? { ...was, more: was.more + 1 } : { src: one.src, more: 0, title: one.uses[0]?.title ?? '' })
    }
    return by
  }, [all])
}
/**
 * A second level in the days' pane beside the one in front, unseen: the one a pinch is heading for, drawn ahead of
 * the change (`ahead`), or the one just left, on its way out (`leaving`). `top`: where its hours start from, the
 * place the hours in front are scrolled to, so a week and its day show the same hours through the change.
 */
type Shadow = Level & { role: 'ahead' | 'leaving'; top?: number }
/** Month, week, day, as they sit in the pane: never put in another order, which would lose each one's place. */
const DEPTH: Record<Mode, number> = { month: 0, week: 1, day: 2 }
const sameLevel = (a: Level, b: Level): boolean => a.mode === b.mode && a.anchor.isSame(b.anchor, 'day')
/** The steps a time snaps to (one hour's height on the grid is HOUR, calendar-events.tsx). */
const SNAP = 15
/** A timed task with no length of its own is drawn half an hour long. */
const USUAL = 30
const RED = 'var(--tt-color-text-red)'
/** A week's pane narrower than this shows FEW days from the day shown, so each says its blocks' names. */
const FEW_UNDER = 640
const FEW = 3
/**
 * The left panel (the small month, the calendars, Unscheduled, Upcoming) and
 * the panel an event or task opens in on the right: each width in rem, as it
 * starts, and the least and most it can be dragged to.
 */
const LEFT = { key: 'vigil.calendar.left', home: 14, least: 12, most: 22 }
const EDITOR = { key: 'vigil.calendar.editor', home: 24, least: 20, most: 34 }
const ACCENT = 'var(--tt-brand-color-400)'
/** How many Unscheduled tasks show before "Show N more": a working list to drag from, so a few more than an Inbox island. */
const LOOSE_FEW = 8
/** An all-day event over more than one day: a bar across them in Month. */
const manyDays = (one: Shown): boolean => !!one.allDay && dayKey(one.start) !== dayKey(dayjs(one.end).subtract(1, 'minute'))
/** A study chip in a month's line: tinted, so it stands 2px under the line above (the date, or another chip), as a task's words do. */
const MONTH_CHIP: React.CSSProperties = { height: 'calc(1.25rem - 2px)', lineHeight: 'calc(1.25rem - 2px)', marginTop: 2 }
const MUTED_DAY = 'bg-[color-mix(in_oklab,var(--background)_97%,var(--foreground))]'
/** A month's weeks, "Weeks 44 – 49", or "Wk 44–49" narrow. */
const weeksSaid = (month: Dayjs, narrow: boolean): string => narrow ? `Wk ${weekNumber(month.startOf('month'))}–${weekNumber(month.endOf('month'))}` : `Weeks ${weekNumber(month.startOf('month'))} – ${weekNumber(month.endOf('month'))}`
/** "12 – 18 Oct", or "28 Sept – 4 Oct" across a month's end. */
// Day before month, as every other page says a date (the Journal's "30 Nov – 6 Dec", a task's "Late · 30 Nov"): the
// Calendar alone said "Nov 30 – Dec 6" (UI pass, 3 Dec).
const rangeSaid = (a: Dayjs, b: Dayjs): string => a.isSame(b, 'month') ? `${a.date()} – ${b.format('D MMM')}` : `${a.format('D MMM')} – ${b.format('D MMM')}`

const stored = <T extends string>(key: string, fallback: T, allowed: readonly T[]): T => {
  try {
    const got = localStorage.getItem(key) as T | null
    return got && allowed.includes(got) ? got : fallback
  } catch { return fallback }
}
const store = (key: string, value: string): void => { try { localStorage.setItem(key, value) } catch { /* Not kept: fine. */ } }
const current = (day: Dayjs): boolean => day.isSame(dayjs(), 'week')
const weekend = (day: Dayjs): boolean => day.day() === 0 || day.day() === 6
const snap = (minute: number, by = SNAP): number => Math.max(0, Math.min(24 * 60 - by, Math.round(minute / by) * by))
/** The ring of the thing open in the popover (the one a draft wears), and the quiet one of a thing only picked. */
const RING = 'var(--ring)'
const RING_QUIET = 'color-mix(in oklab, var(--ring) 45%, transparent)'
/** A task on the page, wherever it is drawn: a block at its hour, a chip on the all-day lane, a row of Unscheduled, a line in a month's day. */
const TASK_AT = '[data-cal-block], [data-cal-untimed], [data-cal-loose], [data-plan-task]'
const taskAt = (el: HTMLElement): string | null => el.dataset.calBlock ?? el.dataset.calUntimed ?? el.dataset.calLoose ?? (el.dataset.planTask || null)
const minuteOf = (iso: string): number => { const at = dayjs(iso); return at.hour() * 60 + at.minute() }
const timed = (task: Task): boolean => task.status === 'open' && !!task.dueAt && !task.allDay
/** On the grid: open timed tasks, and the ones done, struck through where they were. */
const onGrid = (task: Task): boolean => (task.status === 'open' || task.status === 'done') && !!task.dueAt && !task.allDay
/** A task's tick, tinted by its priority the way Todoist has it, from the one table (lib/tasks.ts): red, orange, blue, then plain. */
const tickOf = (task: Task): string => (task.priority && task.priority < 4 ? `var(--tt-color-text-${PRIORITY_TINT[task.priority]})` : 'color-mix(in oklab, var(--foreground) 45%, transparent)')
const atMinute = (day: string, minute: number): string => dayjs(day).startOf('day').add(minute, 'minute').toISOString()

/** Where the pointer is over the calendar: a time in a day, a day's untimed line, or a month's day. */
type Spot = { day: string; minute: number | null }
const spotAt = (x: number, y: number): Spot | null => {
  const el = document.elementsFromPoint(x, y).map((one) => one.closest<HTMLElement>('[data-cal-col], [data-cal-allday], [data-month-plan] [data-day]')).find(Boolean)
  if (!el) return null
  if (el.dataset.calCol) return { day: el.dataset.calCol, minute: ((y - el.getBoundingClientRect().top) / HOUR) * 60 }
  return { day: el.dataset.calAllday ?? el.dataset.day!, minute: null }
}

/**
 * Something under the pointer: a task moved or made longer, a slot being drawn, a task carried from Unscheduled, days
 * being drawn across in Month (`days`, for an event over them), or a whole-day event's bar taken by an end to change
 * its days or by its middle to move it (`span`; `grab`, the day it was taken on; `to`, the day under the pointer).
 */
type Carry =
  | { kind: 'move'; task: Task; grab: number; length: number; to: Spot | null }
  | { kind: 'resize'; task: Task; day: string; start: number; length: number }
  | { kind: 'new'; day: string; from: number; to: number }
  | { kind: 'days'; from: string; to: string }
  | { kind: 'span'; one: Shown; edge: 'start' | 'end' | 'move'; grab: string; to: string | null }
/** An event's first and last day, the last as its bar ends (an all-day event ends at the next midnight). */
const firstLast = (one: Pick<Shown, 'start' | 'end'>): [string, string] => [dayKey(one.start), dayKey(dayjs(one.end).subtract(1, 'minute'))]
/** Its days as an end taken to `to` would leave them: never past its other end. */
const stretched = (one: Shown, edge: 'start' | 'end', to: string): [string, string] => {
  const [first, last] = firstLast(one)
  return edge === 'start' ? [to < last ? to : last, last] : [first, to > first ? to : first]
}
const dayStart = (day: string): string => dayjs(day).startOf('day').toISOString()
/** Whether two days are in the same week of the month (a bar's piece holds its last day). */
const sameWeek = (a: string, b: string): boolean => dayjs(a).startOf('week').isSame(dayjs(b).startOf('week'), 'day')
/**
 * A task that runs over days (lib/tasks.ts spanOf), as a bar across them: drawn where an all-day event's bar is and
 * carried, stretched and drawn while it moves by the same hands, so it stands in as one with its task beside it.
 */
type TaskShown = Shown & { task: Task }
const taskBar = (task: Task): TaskShown | null => {
  const span = task.status === 'open' ? spanOf(task) : null
  if (!span) return null
  return { key: `task:${task.id}`, title: taskName(task.title).text || task.title, start: dayStart(span.first), end: dayjs(span.last).add(1, 'day').startOf('day').toISOString(),
    allDay: true, calendarId: '', color: ACCENT, readOnly: false, task } as unknown as TaskShown
}
const isTaskBar = (one: Shown): one is TaskShown => 'task' in one

/**
 * The Calendar, the way Notion Calendar and Google Calendar have it: a day,
 * a week or a month, the timed tasks as blocks at their hour that move and
 * stretch by dragging, a slot clicked or dragged across to write a task
 * there, and beside it a small month and the tasks with no date yet, to drag
 * onto the grid. D, W and M change the view, T comes back to today, ← and →
 * step. Every move and stretch has an Undo, and ⌘Z.
 */
export function CalendarView({ focus, onOpen }: { focus?: string; onOpen?: (type: string, id: string) => void }): React.JSX.Element {
  // The task list every page reads, which leaves out what is in Maybe: a task held there (as Start fresh holds the old
  // book's) has no day here and is never late. Read in beside it, the old book's tasks stood on their days and the
  // header said "23 late" after a fresh start (the owner, 18 Dec: "ive just started afresh...?").
  const tasks = useLive(haligtree.tasks, [] as Task[])
  const taskNow = useTaskNow()
  // One with no day, ticked off in Tasks' one motion: filled, held, faded as its room closes, saved after.
  const tick = useTickOff(280, tasks)
  // The time on tasks, for the Unscheduled rows' small line, as Tasks shows it (task-time.tsx).
  const taskTime = useTaskTime()
  const [mode, setModeRaw] = useState<Mode>(() => stored('vigil.calendar.mode', 'week', ['day', 'week', 'month'] as const))
  // The left panel never takes room from the days: it slides out over them, from the left edge or its button
  // (SlideSide; the user, 25 Nov: "glossed and hover over, not to the side").
  const [side, setSideRaw] = useState(false)
  // Opened by its button it stays out until the button or Esc puts it away (the owner, 3 Dec: "if the sidebar is opened
  // via the button, most people would expect it to stay open"); opened by the edge it is a peek that leaves with the pointer.
  const sidePinned = useRef(false)
  // What still waits in the Inbox, as small marks at the minute it was caught, in Day and Week: off until turned on in
  // the ⋯ menu (the owner, 6 Dec, on a day of "test 3" pills: "not sure this would make sense to everyone. im not even
  // sure what im looking at and why it took me to inbox").
  const [marked, setMarkedRaw] = useState(() => stored('vigil.calendar.captures', 'off', ['on', 'off'] as const) === 'on')
  const setMarked = (on: boolean): void => (chime('tap'), store('vigil.calendar.captures', on ? 'on' : 'off'), setMarkedRaw(on))
  // Archived ones left out: a note put away (as Start fresh puts the old book's away) has no minute on these days.
  const captures = useCaptures()
  // A focus is a day only when it is written as one ("2026-12-14"): a loose read takes "task:5" for May 2001, and an
  // event's or a task's focus once opened the Calendar on January 1900 (the owner, 14 Dec: "wtf").
  const focusDay = focus && /^\d{4}-\d{2}-\d{2}/.test(focus) && dayjs(focus).isValid() ? dayjs(focus).startOf('day') : null
  const [anchor, setAnchor] = useState(() => focusDay ?? dayjs().startOf('day'))
  const setMode = (to: Mode): void => (to !== mode && chime('tap'), setOpened(null), setAdd(null), store('vigil.calendar.mode', to), setModeRaw(to))
  // Back and Forward walk the calendar as you moved through it (the user, 14 Nov: "it only makes sense to also be
  // updating history here"): Day, Week or Month, and each move to other days (the arrows, Today, a day or a week
  // picked, a pinch), is a step, as a calendar's address is in a browser. The days are written only when they are not
  // today's, so the tab opened again another day opens on that day, not on the week you last left it on.
  const from = mode === 'day' ? anchor : anchor.startOf(mode)
  useStepped(from.isSame(mode === 'day' ? dayjs().startOf('day') : dayjs().startOf(mode), 'day') ? mode : `${mode}:${dayKey(from)}`, (held: string) => {
    const [to, day] = held.split(':')
    if (to !== 'day' && to !== 'week' && to !== 'month') return
    const at = day ? dayjs(day) : dayjs()
    if (!at.isValid()) return
    setAdd(null)
    glideTo({ mode: to, anchor: at.startOf('day') })
  })
  const setSide = (on: boolean): void => (chime(on ? 'slide' : 'fold'), setSideRaw(on))
  const box = useRef<HTMLElement>(null)
  // The page's width and the app's text size, measured when the page changes size; what fits is worked out from them
  // as the page is drawn. (Measured again after each change of level, the whole page was drawn a second time in the
  // frames the level was changing in.)
  const [sized, setSized] = useState<{ width: number; rem: number } | null>(null)
  const narrow = !!sized && sized.width < 820
  // Under about 900px the bar has no room for the two panel buttons: they fold into ⋯, so nothing wraps.
  const tight = !!sized && sized.width < 900
  const [leftRem, leftGrip] = usePanelWidth(LEFT, 'left')
  const [editorRem, editorGrip] = usePanelWidth(EDITOR, 'right')
  useEffect(() => {
    const el = box.current
    if (!el) return
    const measure = (): void => {
      const now = { width: el.clientWidth, rem: parseFloat(getComputedStyle(document.documentElement).fontSize) || 16 }
      setSized((was) => (was && was.width === now.width && was.rem === now.rem ? was : now))
    }
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(el)
    return () => watch.disconnect()
  }, [])
  const daysBox = useRef<HTMLDivElement>(null)
  // The side panel: the whole page of a task or an event, one step on from its popover (“Open”).
  const [panel, setPanel] = useState<SideAsk | null>(null)
  // What is being made, drawn where it will be with its popover beside it (cal-add.tsx).
  const [add, setAdd] = useState<Add | null>(null)
  // The day a click picked: N, ↵ and “New event” are about it. Marked as the small month marks the days shown.
  const [pickedDay, setPickedDay] = useState<string | null>(null)
  // An event or a task open in the popover a new one is written in (cal-add.tsx), tied to it where it is: a
  // click on it, ↵, its menu’s “Open”, ⌘K, a row of Upcoming. A ⇧- or ⌘-click on the grid only picks.
  const [opened, setOpened] = useState<Opened | null>(null)
  // What the pointer carries, followed on the window so it keeps up off the grid too.
  const [carry, setCarry] = useState<Carry | null>(null)
  const openAdd = (to: Add): void => (setOpened(null), setPanel(null), setPickedDay(to.day), setAdd(to))
  const openTask = (id: string, at: HTMLElement | null = null, words?: string): void => (setAdd(null), setPanel(null), setChosenEvent(null), setChosen(id), setOpened({ kind: 'task', id, at, words }))
  const openEvent = (key: string, at: HTMLElement | null = null, words?: string): void => (setAdd(null), setPanel(null), setChosen(null), setChosenEvent(key), setOpened({ kind: 'event', key, at, words }))
  // Its whole page, from the popover's “Open”.
  const toPage = (ask: SideAsk): void => (chime('open'), setOpened(null), setPanel(ask))
  // A week too narrow to read (the days' pane under 640px, a small window): three days from the day shown, as Fantastical and Apple's Calendar do.
  const pane = useRef<HTMLDivElement>(null)
  const [paneWide, setPaneWide] = useState(Infinity)
  useBeforePaint(() => [pane.current], () => pane.current && setPaneWide(pane.current.clientWidth), [])
  const few = mode === 'week' && paneWide < FEW_UNDER
  /** The days a level shows: one, a week's seven, or three from the day shown when the pane is too narrow for seven. */
  const levelDays = (one: Level): Dayjs[] => one.mode === 'day' ? [one.anchor] : one.mode === 'week' && paneWide < FEW_UNDER ? Array.from({ length: FEW }, (_, at) => one.anchor.add(at, 'day')) : Array.from({ length: 7 }, (_, at) => one.anchor.startOf('week').add(at, 'day'))
  // Pinch out over a week in Month to open it, over a day in Week to open that; pinch in to go back up (cal-pinch.ts).
  // As soon as a pinch sets off, the level it is heading for is drawn in the pane, unseen (`shadow`), in the page's
  // spare time; at the change the two levels, both there, cross by transform and opacity alone, so the change draws
  // nothing. The D, W and M keys and the view buttons change the level at once.
  const level = useRef<HTMLDivElement>(null)
  const [shadow, setShadow] = useState<Shadow | null>(null)
  // The level in front as the hand has it, for the frames the page takes to say so itself; the change asked for and
  // waiting for its level to be drawn; and the change now playing.
  const front = useRef<{ at: Level; el: HTMLElement } | null>(null)
  const wanted = useRef<{ to: Level; way: Way; at: { x: number; y: number }; release: () => void } | null>(null)
  const crossing = useRef<{ anims: Animation[]; next: HTMLElement; over: boolean } | null>(null)
  const inFront = (): { at: Level; el: HTMLElement | null } => front.current ?? { at: { mode: live.current.mode, anchor: live.current.anchor }, el: level.current }
  // Nothing is lit while a pinch opens a block: the block simply grows into the next level from under the fingers, and the
  // zoom itself says which it is. It was lit the moment the fingers set off and faded once the next level landed, which
  // read as a flash before the zoom (the user, 13 Nov: "it was the flash right before zooming in").
  const layerOf = (one: Level): HTMLElement | null => pane.current?.querySelector<HTMLElement>(`:scope > [data-cal-depth="${one.mode}"][data-cal-at="${dayKey(one.anchor)}"]`) ?? null
  const drawAhead = (to: Level | null): void => {
    if (!to) return startTransition(() => setShadow((was) => (was?.role === 'ahead' ? null : was)))
    const top = inFront().el?.querySelector<HTMLElement>('[data-cal-scroll]')?.scrollTop
    startTransition(() => setShadow((was) => (was && sameLevel(was, to) ? was : { ...to, role: 'ahead', top })))
  }
  /** The change over and the page saying the same as the hand: its animations go, and the level left with them. */
  const tidy = (): void => {
    const one = crossing.current
    if (front.current && !front.current.el.isConnected) (front.current = null), (crossing.current = null), one && crossed(one.anims)
    if (!one || !one.over || one.next.dataset.calRole !== 'here') return
    crossing.current = null
    front.current = null
    crossed(one.anims)
    startTransition(() => setShadow((was) => (was?.role === 'leaving' ? null : was)))
  }
  /** The change asked for, made once the level it goes to is drawn: the two cross, and the page is told in its own time. */
  const cross = (): void => {
    const ask = wanted.current
    const now = inFront()
    const next = ask && layerOf(ask.to)
    if (!ask || !next || !now.el || next === now.el) return
    wanted.current = null
    const how = crossLevels(now.el, next, ask.way, ask.at)
    ask.release()
    chime('tap')
    store('vigil.calendar.mode', ask.to.mode)
    box.current?.setAttribute('data-cal-mode', ask.to.mode)
    const said = (): void => (setOpened(null), setAnchor(ask.to.anchor), setModeRaw(ask.to.mode), setShadow(how ? { ...now.at, role: 'leaving' } : null))
    // With Motion off there is nothing to play: the page says it at once.
    if (!how) return said()
    front.current = { at: ask.to, el: next }
    const mine = { ...how, next, over: false }
    crossing.current = mine
    startTransition(said)
    void how.done.then((whole) => void (whole && crossing.current === mine && ((mine.over = true), tidy())))
  }
  useLayoutEffect(() => (cross(), tidy()))
  // A level drawn ahead that the page reached some other way (a key, a view button) is the level in front now.
  if (shadow?.mode === mode) setShadow(null)
  /**
   * Another level (Day, Week, Month) by Back, Forward or a view button: the two levels cross as a pinch crosses them,
   * never a jump (owner, 27 Nov: Calendar's Back is "jarring"). The D, W and M keys still change it at once. The same
   * level on other days is the arrows' change.
   */
  const glideTo = (to: Level): void => {
    const now = inFront().at
    setOpened(null)
    if (now.mode === to.mode) return setAnchor(to.anchor)
    const box = pane.current?.getBoundingClientRect()
    const deeper = (one: Mode): number => ['day', 'week', 'month'].indexOf(one)
    wanted.current = { to, way: deeper(to.mode) > deeper(now.mode) ? 'up' : 'closer', at: box ? { x: box.left + box.width / 2, y: box.top + box.height / 3 } : { x: 0, y: 0 }, release: () => undefined }
    drawAhead(to)
    cross()
  }
  usePinchLevels<Level>(pane, (el, way) => {
    const { at, el: layer } = inFront()
    const body = layer?.querySelector<HTMLElement>('[data-cal-body]')
    if (!body) return null
    if (way === 'up') return at.mode === 'month' ? null : { body, to: { mode: at.mode === 'day' ? 'week' : 'month', anchor: at.anchor } }
    if (at.mode === 'month') {
      const row = el.closest<HTMLElement>('[data-month-week]')
      const week = row?.dataset.monthWeek
      return week ? { body, to: { mode: 'week', anchor: dayjs(week).startOf('day') } } : null
    }
    if (at.mode !== 'week') return null
    const day = el.closest<HTMLElement>('[data-cal-col], [data-cal-head], [data-cal-allday]')
    const key = day?.dataset.calCol ?? day?.dataset.calHead ?? day?.dataset.calAllday
    return key ? { body, to: { mode: 'day', anchor: dayjs(key).startOf('day') } } : null
  }, drawAhead, (way, to, at, release) => {
    wanted.current = { to, way, at, release }
    // Asked for again: a pinch can reach the line on its first step, before anything was asked.
    drawAhead(to)
    cross()
  })
  const days = mode === 'day' ? [anchor] : few ? Array.from({ length: FEW }, (_, at) => anchor.add(at, 'day')) : Array.from({ length: 7 }, (_, at) => anchor.startOf('week').add(at, 'day'))
  // What a step is, as the arrows say it: a day, a week, a month, or the three days shown.
  const unit = few ? `${FEW} days` : mode
  const step = (by: -1 | 1): void => (chime('page'), setOpened(null), setAnchor((now) => few ? now.add(by * FEW, 'day') : now.add(by, mode)))
  // Today brought into sight: its day shown, and the grid scrolled to the now line, so the step is seen even when today was already in view.
  // A glide for the button; by T, or with Motion off or Reduce motion, there at once.
  // The same glide as Month's (lib/snap.ts, the calm one), set off once the day asked for is drawn: a second press turns
  // it on its way, a touch or the wheel stops it where it is.
  // `at`: the minute of the day asked for, an event's own, else now's.
  const [nowAsk, setNowAsk] = useState<{ keys: boolean; at?: number } | null>(null)
  const toNow = (): void => setNowAsk({ keys: byKeys() })
  const nowGlide = useRef<Landing | null>(null)
  useLayoutEffect(() => {
    const hours = level.current?.querySelector<HTMLElement>('[data-cal-scroll]')
    if (!nowAsk || !hours) return
    const instant = nowAsk.keys || glideWay() === 'instant'
    const set = (): void => {
      const now = new Date()
      const to = Math.max(0, Math.min(hours.scrollHeight - hours.clientHeight, ((nowAsk.at ?? now.getHours() * 60 + now.getMinutes()) / 60) * HOUR - hours.clientHeight / 2))
      if (nowGlide.current?.running) return nowGlide.current.aim(to)
      if (instant || Math.abs(hours.scrollTop - to) < 0.5) return void (hours.scrollTop = to)
      const one = landOn(hours.scrollTop, 0, to, (value) => void (hours.scrollTop = value), () => void (nowGlide.current = null), CALM)
      if (one.running) nowGlide.current = one
    }
    set()
    // The hours' box changes height as the day's all-day things come in (read as the day is shown): now stays in the
    // middle through that, told by the box itself, until the hours are scrolled by hand.
    const watch = new ResizeObserver(set)
    watch.observe(hours)
    const mine = (): void => (nowGlide.current?.stop(), watch.disconnect())
    hours.addEventListener('wheel', mine, { passive: true })
    hours.addEventListener('pointerdown', mine)
    return () => (watch.disconnect(), hours.removeEventListener('wheel', mine), hours.removeEventListener('pointerdown', mine))
  }, [nowAsk])
  useEffect(() => () => nowGlide.current?.stop(), [])
  const today = (): void => (chime('tap'), setOpened(null), setAnchor(dayjs().startOf('day')), toNow())
  // The day picked, while it is among the days shown: stepped or scrolled away from, it is no longer what a key is about.
  const pickedHere = (): string | null => pickedDay && (mode === 'month' ? dayjs(pickedDay).isSame(anchor, 'month') : days.some((day) => dayKey(day) === pickedDay)) ? pickedDay : null
  // "+ New event", N, and ↵ on a picked day: a draft on the day picked (the day being looked at, dayHere, when none is), with
  // its popover beside it: all day in a month, the next hour in a week or a day. The popover's own opening is its sound.
  const newEvent = (): void => {
    const on = dayjs(pickedHere() ?? dayHere())
    const minute = on.isSame(dayjs(), 'day') ? Math.min(23 * 60, (dayjs().hour() + 1) * 60) : 9 * 60
    openAdd(mode === 'month' ? { day: dayKey(on), minute: null, length: 0, kind: 'event' } : { day: dayKey(on), minute, length: 60, kind: 'event' })
  }
  /** A day's (or a time's) own right-click lines: something new, there (cal-add.tsx, the same two on every month). */
  const addLines = (day: string, minute: number | null): RowItem[] => addMenu(openAdd, day, minute, USUAL)
  const first = days[0]
  const last = days[days.length - 1]
  const title = mode !== 'week' || first.month() === last.month() ? anchor.format('MMMM YYYY')
    : first.year() === last.year() ? `${first.format('MMM')} – ${last.format('MMM YYYY')}` : `${first.format('MMM YYYY')} – ${last.format('MMM YYYY')}`
  // A narrow header (beside the sidebar on a small window) says the month and day short, so neither is cut.
  const short = mode !== 'week' || first.month() === last.month() ? anchor.format('MMM YYYY') : title
  // Narrow, the days alone: the week's number is the part to spare.
  const said = (narrow: boolean): string => few ? (narrow ? rangeSaid(first, last) : `${FEW} days · ${rangeSaid(first, last)}`) : mode === 'week' ? (narrow ? rangeSaid(first, last) : `Week ${weekNumber(first)} · ${rangeSaid(first, last)}`)
    : mode === 'day' ? (narrow ? anchor.format('ddd D') : `${anchor.format('dddd D MMM')} · Week ${weekNumber(anchor)}`)
    // Narrow, beside the late count, "Weeks 44 – 49" was cut to "Weeks 4…", "Mon, Nov 9" to "Mon, No…" and "3 days · Nov 9 – 11"
    // to "3 days · …": the short forms keep their numbers whole. Three days say which three, as a week does: "1 late  3 days"
    // read as three days of something (24 Dec).
    : weeksSaid(anchor, narrow)
  // In Month the heading follows the run as it scrolls, drawn on its own (month-plan.tsx, `Passing`): the page is drawn again only once it rests.
  // This Calendar's own: a second Calendar beside it names its own month.
  const [run] = useState(makePassing)
  const passing = (say: (month: Dayjs) => string, otherwise: string): React.ReactNode => mode === 'month' ? <Passing of={run} fallback={anchor.startOf('month')} say={say} /> : otherwise
  const subtitle = said(false)
  // The day being looked at, for anything new without a day of its own ("+ New event", either tab; ⌘K's "New task"):
  // today while it is in view, otherwise the day picked (the small month, a day's head, "Go to"), never just the grid's first day.
  const dayHere = (): string => {
    const now = dayjs()
    if (mode === 'month' ? anchor.isSame(now, 'month') : days.some((day) => day.isSame(now, 'day'))) return dayKey(now)
    return dayKey(mode === 'month' || days.some((day) => day.isSame(anchor, 'day')) ? anchor : days[0])
  }
  const onToday = mode === 'month' ? anchor.isSame(dayjs(), 'month') : days.some((day) => day.isSame(dayjs(), 'day'))
  // Sent to a day again (⌘K's "Go to Friday"), with the page already open.
  useEffect(() => void (focusDay && setAnchor(focusDay)), [focus]) // eslint-disable-line react-hooks/exhaustive-deps
  // The task picked on the grid (clicked or focused), for ⌘K to be about; marked so it shows.
  const [chosen, setChosen] = useState<string | null>(null)
  const picked = chosen ?? (panel && 'task' in panel ? panel.task : null)
  // The event picked the same way (calendar-events.tsx), for ⌘K to be about instead.
  const [chosenEvent, setChosenEvent] = useState<string | null>(null)
  const pickedEvent = chosenEvent ?? (panel && 'event' in panel ? panel.event : null)
  // Events beside the tasks (calendar-events.tsx): each calendar, the tasks and your Mac's calendars shown or hidden.
  // A month reads its quarter and one either side, so scrolling through the months reads afresh once every three months.
  // A week and a day read the same span as their month: a change of level then reads nothing afresh, and the level a
  // pinch is heading for has its events from its first draw. (Each level reading its own days, the answers came back
  // one by one through the change, and the whole page was drawn again for each.)
  const showing: Level = { mode, anchor }
  const levels: (Level | Shadow)[] = shadow && shadow.mode !== mode ? [showing, shadow] : [showing]
  const quarter = anchor.startOf('month').subtract(anchor.month() % 3, 'month')
  const span = [quarter.subtract(3, 'month'), quarter.add(6, 'month')]
  const monthUp = levels.some((one) => one.mode === 'month')
  const layers = useLayers(span[0].toDate(), span[1].toDate())
  const own = useEvents(span[0].toISOString(), span[1].toISOString())
  const allEvents: Shown[] = [...own.filter((one) => layers.shown(one.calendarId)).map((one) => ({ ...one, color: colorFor(one, layers.colorOf(one.calendarId)) })), ...macShown(layers.macEvents)]
  // A bar taken by an end is drawn over the days letting go would give it, in Month and in the all-day lane alike; one
  // let go of is drawn where it was put (`placed`) until the event saved there comes back, so it never flashes back first.
  // What was just made or put on a day (an event's key, a task's id), and the month it was in: Month keeps it in sight
  // in its day, first, until another month is shown (month-plan.tsx `fresh`).
  // Newest first: one just put down keeps the one before in its line until it is drawn there itself.
  const [fresh, setFresh] = useState<{ ids: string[]; month: string } | null>(null)
  const freshHere = fresh && fresh.month === anchor.format('YYYY-MM') ? fresh.ids : null
  if (fresh && !freshHere) setFresh(null)
  const isFreshNow = (id: string): void => setFresh((was) => ({ ids: [id, ...(was?.month === anchor.format('YYYY-MM') ? was.ids.filter((one) => one !== id) : [])], month: anchor.format('YYYY-MM') }))
  const [placed, setPlaced] = useState<{ key: string; start: string; end: string } | null>(null)
  const stretch = carry?.kind === 'span' && carry.edge !== 'move' && carry.to ? { key: carry.one.key, days: stretched(carry.one, carry.edge, carry.to) } : null
  const putAt = stretch ? { key: stretch.key, start: dayStart(stretch.days[0]), end: dayjs(stretch.days[1]).add(1, 'day').startOf('day').toISOString() } : placed
  const shownEvents = putAt ? allEvents.map((one) => (one.key !== putAt.key ? one : { ...one, ...(stretch && { allDay: true }), start: putAt.start, end: putAt.end })) : allEvents
  const shownTasks = layers.tasks ? tasks : []
  const taskBars = shownTasks.flatMap((task) => taskBar(task) ?? [])
  const shownTaskBars = putAt ? taskBars.map((one) => (one.key !== putAt.key ? one : { ...one, start: putAt.start, end: putAt.end })) : taskBars
  if (placed && ![...allEvents, ...taskBars].some((one) => one.key === placed.key && (one.start !== placed.start || one.end !== placed.end))) setPlaced(null)
  // Each week's line of its summary (week-line.tsx): the month's weeks, and the one before it the run shows above them; the week's own.
  const lineFrom = mode === 'month' ? anchor.startOf('month').startOf('week').subtract(1, 'week') : anchor.startOf('week')
  const weekLines = useWeekLines(Array.from({ length: mode === 'month' ? 8 : 1 }, (_, at) => dayKey(lineFrom.add(at, 'week'))))
  const openWeek = (monday: string): void => onOpen?.('week', monday)
  // Its days drawn as a bar, a running task is not drawn again as a line on its first day.
  const dayTasks = taskBars.length ? shownTasks.filter((task) => !taskBars.some((one) => one.task.id === task.id)) : shownTasks
  const dayPictures = useDayPictures()
  // Month's events by day, sorted once a draw rather than sought again for each day: a fling draws a new week every few frames.
  // A single day's all-day event sits on its day; those over several days are the month's bars.
  const eventsByDay = new Map<string, Shown[]>()
  if (monthUp) for (const one of shownEvents) if (!manyDays(one)) (eventsByDay.get(dayKey(one.start)) ?? (eventsByDay.set(dayKey(one.start), []), eventsByDay.get(dayKey(one.start))!)).push(one)
  // The study plan for the days shown: cards due and books' finishing days ("Study" in My calendars).
  const study = useStudy(dayKey(span[0]), dayKey(span[1].subtract(1, 'minute')), layers.study)
  // Goals on their due days: a mark each, never a bar.
  const goalItems = useLive(() => haligtree.items('goal'), [] as Item[], [], ['item'], 'cal-goals')
  const startedFresh = useLive(() => call<string>('fresh:since'), '', [], ['item'], 'cal-fresh')
  const goalsOn = useMemo(() => goalDays(goalItems, startedFresh), [goalItems, startedFresh])
  // What one week of the month is drawn from: its own events, bars, study, goals and summary, so it is drawn again only
  // when one of those changed. Said for the whole run at once, a month come to rest on read its own days in and drew all
  // eleven weeks again in one frame (60 to 90 ms, 23 Dec). Worked out once a draw: the run asks at every week it passes.
  const weeksAre = new Map<string, unknown[]>()
  const weekIs = (week: string[]): unknown[] => {
    const [first, last] = [week[0], week[week.length - 1]]
    const known = weeksAre.get(first)
    if (known) return known
    const across = (one: Pick<Shown, 'start' | 'end'>): boolean => { const [from, to] = firstLast(one); return from <= last && to >= first }
    const line = weekLines.get(first)
    const said = [
      [...week.flatMap((day) => eventsByDay.get(day) ?? []), ...shownEvents.filter((one) => manyDays(one) && across(one))].map((one) => `${one.key}|${one.title}|${one.color}|${one.start}|${one.end}|${one.allDay}`).join('\n'),
      shownTaskBars.filter(across).map((one) => `${one.key}|${one.title}|${one.start}|${one.end}|${one.task.priority}|${running(one.task)}`).join('\n'),
      line && `${line.kept}|${line.text}`,
      JSON.stringify(week.map((day) => [study.get(day), goalsOn.get(day)]))
    ]
    weeksAre.set(first, said)
    return said
  }
  // Drawn once every read it is made of has answered: drawn before, the calendars' list comes in above the
  // unscheduled tasks and pushes them down, and the late count and the blocks fill in a beat apart.
  const ready = !unloaded(tasks) && !unloaded(captures) && !unloaded(own) && layers.ready
  const { provide, style: readsStyle } = useReadsIn(!ready)
  // Sent to one event (a note's "From the event"): its day, and it open in the panel.
  useEffect(() => {
    if (!focus?.startsWith('event:')) return
    const key = focus.slice(6)
    void eventsApi.one(key).then(async (one) => {
      if (!one) return
      const next = one.repeat && !key.includes('@') ? (await eventsApi.between(dayjs().startOf('day').toISOString(), dayjs().add(2, 'year').toISOString())).find((time) => time.series === key) : null
      const begins = dayjs((next ?? one).start)
      setAnchor(begins.startOf('day'))
      // Its hour in the middle of the hours too: an early or a late one was opened out of sight (24 Dec).
      if (!one.allDay) setNowAsk({ keys: byKeys(), at: begins.diff(begins.startOf('day'), 'minute') })
      setPanel({ event: next?.key ?? key })
    })
  }, [focus])

  // D, W and M for the view, T for today, ← and → to step: only with the page in front and nothing being typed.
  const here = useHere()
  // ⌘K, with this page in front, knows the task picked and can move the page.
  const live = useRef({ tasks, picked, anchor, mode, side, layers, shownEvents, pickedEvent, dayHere })
  live.current = { tasks, picked, anchor, mode, side, layers, shownEvents, pickedEvent, dayHere }
  useEffect(() => calendarHere(here, {
    chosenEvent: () => live.current.shownEvents.find((one) => one.key === live.current.pickedEvent && !one.readOnly) ?? null,
    openEvent: (key) => openEvent(key),
    settleEvent: (key) => {
      setPanel(null)
      setChosen(null)
      setChosenEvent(key)
      whenDrawn(() => document.querySelector<HTMLElement>(`[data-cal-event="${CSS.escape(key)}"], [data-cal-event-chip="${CSS.escape(key)}"]`), (one) => one.focus({ preventScroll: true }))
    },
    calendars: () => {
      const { layers: now } = live.current
      return [
        ...now.calendars.map((one) => ({ name: one.name, on: now.shown(one.id), flip: () => now.toggle(one.id, !now.shown(one.id)) })),
        { name: 'Tasks', on: now.tasks, flip: () => now.toggle('tasks', !now.tasks) },
        { name: 'Study', on: now.study, flip: () => now.toggle('study', !now.study) },
        ...now.mac.map((one) => ({ name: `${one.name} (your Mac's calendar)`, on: now.shown(one.id), flip: () => now.toggle(one.id, !now.shown(one.id)) }))
      ]
    },
    chosen: () => live.current.pickedEvent ? null : live.current.tasks.find((task) => task.id === live.current.picked && task.status === 'open') ?? null,
    day: () => live.current.dayHere(),
    mode: () => live.current.mode,
    go: (day) => (chime('page'), setOpened(null), setAnchor(dayjs(day).startOf('day')), dayjs(day).isSame(dayjs(), 'day') && toNow()),
    setMode: (to) => setMode(to),
    open: (id) => openTask(id),
    reveal: (task) => {
      setAnchor(dayjs(task.dueAt ?? task.deadline!).startOf('day'))
      openTask(task.id)
      // Brought into sight once it is drawn there.
      whenDrawn(() => document.querySelector(`[data-cal-block="${task.id}"], [data-cal-untimed="${task.id}"], [data-plan-task="${task.id}"]`), (one) => one.scrollIntoView({ block: 'center', behavior: 'smooth' }))
    },
    side: () => live.current.side,
    setSide: (on) => setSide(on),
    // ⌘K opened over its panel: the panel steps aside so the bar is about it alone, the task still picked.
    aside: () => setPanel((was) => (was && 'task' in was ? (setChosen(was.task), null) : was && 'event' in was ? (setChosenEvent(was.event), null) : was)),
    // A command done to it from ⌘K: its panel goes, and the keys come back to it on the grid, so ⌘Z reaches its Undo.
    settle: (id) => {
      setPanel(null)
      setChosen(id)
      whenDrawn(() => document.querySelector<HTMLElement>(`[data-cal-block="${id}"], [data-cal-untimed="${id}"]`), (one) => one.focus({ preventScroll: true }))
    }
  }), []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (!here() || typing() || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      const key = keySaid(event)
      const take = (run: () => void): void => (event.preventDefault(), run())
      if (key === 'd' || key === 'w' || key === 'm') return take(() => setMode(({ d: 'day', w: 'week', m: 'month' } as const)[key]))
      if (key === 't') return take(today)
      if (key === 'n') return take(newEvent)
      // ↵ with a day picked and the keys nowhere else (a block or a button with the keys takes its own ↵): something new on it.
      if (key === 'Enter' && !add && pickedHere() && (!document.activeElement || document.activeElement === document.body)) return take(newEvent)
      // Esc lets go of the task or event picked, as on every list, so ⌘K is the Calendar's own again.
      if (key === 'Escape' && !panel && !openNow && (chosen || chosenEvent)) return take(() => (chime('away'), setChosen(null), setChosenEvent(null), (document.activeElement as HTMLElement | null)?.blur()))
      // Then of the day picked.
      if (key === 'Escape' && !panel && !openNow && !add && pickedDay) return take(() => (chime('away'), setPickedDay(null)))
      if (key === '.') return take(() => (chime('open'), setJump(true)))
      if (key === 'ArrowLeft' || key === 'ArrowRight') return take(() => step(key === 'ArrowLeft' ? -1 : 1))
      // g g and G, as on every list: in the month its first and last day, picked (the day and week glide to their
      // first and last hour, the grid's own, below).
      const end = mode === 'month' ? listEnd(event) : null
      if (end) return take(() => (chime('tap'), setPickedDay(dayKey(end === 'first' ? anchor.startOf('month') : anchor.endOf('month')))))
    }
    // ⌘C, ⌘X and ⌘D on the event picked, ⌘V where the pointer is (or the day shown, at its time), as Notion Calendar has them.
    const onCopy = (event: KeyboardEvent): void => {
      if (!here() || typing() || event.defaultPrevented || !isKey(event, '⌘C', '⌘X', '⌘D', '⌘V')) return
      if (!isKey(event, '⌘V') && window.getSelection()?.toString()) return
      const one = live.current.shownEvents.find((ev) => ev.key === live.current.pickedEvent)
      if (isKey(event, '⌘V')) {
        if (!holding()) return
        event.preventDefault()
        const at = pointed.current
        return void pasteEvent(at?.day ?? dayKey(live.current.anchor), at ? (at.minute === null ? null : snap(at.minute)) : undefined)
      }
      if (!one || one.readOnly) return
      event.preventDefault()
      event.stopPropagation()
      if (isKey(event, '⌘C')) copyEvent(one)
      else if (isKey(event, '⌘X')) (setOpened(null), cutEvent(one))
      else void duplicateEvent(one)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('keydown', onCopy)
    return () => (window.removeEventListener('keydown', onKey), window.removeEventListener('keydown', onCopy))
  })
  // Where the pointer last was over the grid, for ⌘V.
  const pointed = useRef<Spot | null>(null)
  // "October 2026 ⌄": the small month, to go to any date (. too).
  const [jump, setJump] = useState(false)

  // The task just set down, and where: it settles in there once it is drawn at its new time.
  const [landed, setLanded] = useState<{ id: string; due: string } | null>(null)
  const settle = (id: string, due: string): void => {
    setLanded({ id, due })
    window.setTimeout(() => setLanded((was) => (was?.id === id && was.due === due ? null : was)), 1500)
  }
  /**
   * A press that may become a carry. `pass`: the press goes on to the page, as a press on a day or a thing in the month
   * and the lane must (an open popover hears it there as a click elsewhere: its words are kept, or it goes); a block in
   * the hours keeps its press from its column, which would start drawing a slot.
   */
  const start = (event: React.PointerEvent, begin: (x: number, y: number) => Carry | null, click?: () => void, pass = false): void => {
    if (event.button !== 0 || !mayCarry(event.currentTarget, event.target as Node)) return
    if (!pass) event.stopPropagation()
    const [x0, y0] = [event.clientX, event.clientY]
    let now: Carry | null = null
    // Held at the grid's top or bottom edge, Month's weeks or the hours scroll (lib/edge-scroll.ts, as a note's blocks
    // do), and what is under the still pointer is read again as they pass. Not the hours under a bar of whole days or a
    // task over the all-day lane: neither can land in them. Month's weeks only once the pointer is past their edge.
    const box = level.current?.querySelector<HTMLElement>('[data-cal-body]')
    const edge = box ? edgeScroll(box, box.hasAttribute('data-month-run') ? 0 : undefined) : null
    let [x, y] = [x0, y0]
    const scrolled = (): void => void (now && ((now = follow(now, x, y)), setCarry(now)))
    box?.addEventListener('scroll', scrolled, { passive: true })
    const moveTo = (e: PointerEvent): void => {
      [x, y] = [e.clientX, e.clientY]
      if (!now && Math.hypot(e.clientX - x0, e.clientY - y0) < 4) return
      if (!now) {
        now = begin(x0, y0)
        if (!now) return
        // Days drawn across say nothing until a second day is taken in (its tick): a click that wandered stays a click.
        if (now.kind !== 'days') chime('lift')
        // Something carried (not a slot or days being drawn, nor an end stretched): the hand grabs everywhere and hover
        // lights stand down, as for every carry in the app (main.css, `data-dragging`).
        if (now.kind === 'move' || (now.kind === 'span' && now.edge === 'move')) document.documentElement.dataset.dragging = ''
        else if (now.kind === 'span') document.documentElement.dataset.stretching = ''
      }
      now = follow(now, e.clientX, e.clientY)
      setCarry(now)
      const hours = box?.hasAttribute('data-cal-scroll')
      if (hours && (now.kind === 'span' || (now.kind === 'move' && now.to?.minute === null))) edge?.stop()
      else edge?.follow(e.clientY)
    }
    const done = (): void => {
      edge?.stop()
      box?.removeEventListener('scroll', scrolled)
      delete document.documentElement.dataset.dragging
      delete document.documentElement.dataset.stretching
      window.removeEventListener('pointermove', moveTo)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', drop)
      window.removeEventListener('keydown', esc, true)
    }
    const up = (e: PointerEvent): void => {
      done()
      if (!now) return click?.()
      now = follow(now, e.clientX, e.clientY)
      setCarry(null)
      land(now)
    }
    // Esc, or the pointer lost to the system, puts it back where it was.
    const drop = (): void => { done(); if (now) (chime('stay'), setCarry(null)) }
    const esc = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' || !now) return
      e.preventDefault()
      e.stopPropagation()
      swallowRelease()
      drop()
    }
    window.addEventListener('pointermove', moveTo)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', drop)
    window.addEventListener('keydown', esc, true)
  }
  // A quiet tick for each day a press drawn across days takes in, or a bar carried comes over.
  const dayTicks = useRef(slotTicker()).current
  const follow = (now: Carry, x: number, y: number): Carry => {
    const spot = spotAt(x, y)
    if (now.kind === 'days' || now.kind === 'span') {
      // A day of the month, or of the all-day lane; off them (the hours, the panel) a bar has nowhere to go.
      const day = spot && spot.minute === null ? spot.day : null
      if (now.kind === 'days') return day && day !== now.to ? (dayTicks(day), { ...now, to: day }) : now
      if (day !== now.to && day) dayTicks(day)
      return day === now.to ? now : { ...now, to: day }
    }
    // The same carry given back while it is over the same quarter hour: the Calendar is drawn again only as that changes.
    // Every move of the pointer made a new one, and drew the whole month or week again for each (the owner, 23 Dec:
    // “hunt down all other areas of the app that stutter”). The card in the hand follows the pointer by itself (CardAt).
    if (now.kind === 'move') {
      const to = spot && spot.minute !== null ? { ...spot, minute: snap(spot.minute - now.grab) } : spot
      return to?.day === now.to?.day && to?.minute === now.to?.minute ? now : { ...now, to }
    }
    if (now.kind === 'resize') {
      const col = document.querySelector<HTMLElement>(`[data-cal-col="${now.day}"]`)
      const end = col ? snap(((y - col.getBoundingClientRect().top) / HOUR) * 60) : now.start + now.length
      const length = Math.max(SNAP, end - now.start)
      return length === now.length ? now : { ...now, length }
    }
    const col = document.querySelector<HTMLElement>(`[data-cal-col="${now.day}"]`)
    const to = col ? snap(((y - col.getBoundingClientRect().top) / HOUR) * 60) : now.to
    return to === now.to ? now : { ...now, to }
  }
  const land = (now: Carry): void => {
    if (now.kind === 'move') {
      if (!now.to) return chime('stay')
      const { task, to } = now
      if (to.minute === null) {
        const time = task.dueAt ? dayjs(task.dueAt) : dayjs().hour(9).minute(0)
        const due = dayjs(to.day).hour(time.hour()).minute(time.minute()).startOf('minute').toISOString()
        settle(task.id, due)
        isFreshNow(task.id)
        return placeTask(task, { due, allDay: 1, estimate: task.estimate }, `Moved to ${whenInLine(due, true)}`)
      }
      const due = atMinute(to.day, to.minute)
      settle(task.id, due)
      return placeTask(task, { due, allDay: 0, estimate: task.estimate ?? (task.dueAt && !task.allDay ? null : USUAL) }, `Moved to ${whenInLine(due)}`)
    }
    if (now.kind === 'resize')
      return placeTask(now.task, { due: atMinute(now.day, now.start), allDay: 0, estimate: now.length }, `Takes ${lengthSaid(now.length)} now`)
    // Days drawn across in Month: one event over them, its popover at the bar's end (cal-add.tsx), whose opening is the one sound.
    if (now.kind === 'days') {
      // Never past its first day, it was a click: the day is picked by the click itself.
      if (now.from === now.to) return
      const [a, b] = now.from < now.to ? [now.from, now.to] : [now.to, now.from]
      return openAdd({ day: a, minute: null, length: 0, kind: 'event', until: b })
    }
    if (now.kind === 'span') {
      const { one, edge, grab, to } = now
      if (!to) return chime('stay')
      const [first, last] = firstLast(one)
      // A task's days: moved whole or stretched by an end, kept with Undo (lib/tasks.ts setSpan), drawn where it was put
      // until the task comes back with them. Down to one day, it is a one-day task again.
      if (isTaskBar(one)) {
        const by = edge === 'move' ? dayjs(to).diff(dayjs(grab), 'day') : 0
        const [from, until] = edge === 'move' ? [dayKey(dayjs(first).add(by, 'day')), dayKey(dayjs(last).add(by, 'day'))] : stretched(one, edge, to)
        if (from === first && until === last) return chime('stay')
        setPlaced({ key: one.key, start: dayStart(from), end: dayjs(until).add(1, 'day').startOf('day').toISOString() })
        return setSpan(one.task, until > from ? until : null, from !== first ? from : undefined)
      }
      // Drawn where it was put at once, kept so until the saved event comes back (or let go of if the change was not made).
      const put = (start: string, end: string, said: string, patch: { allDay?: boolean } = {}): void => {
        setPlaced({ key: one.key, start, end })
        isFreshNow(one.key)
        void changeOne(one, { start, end, ...patch }, said).then((key) => void (key !== one.key && (setPlaced(null), key && isFreshNow(key))))
      }
      if (edge === 'move') {
        const by = dayjs(to).diff(dayjs(grab), 'day')
        if (!by) return chime('stay')
        const begins = dayjs(one.start).add(by, 'day')
        return put(begins.toISOString(), dayjs(one.end).add(by, 'day').toISOString(), `Moved to ${begins.format('ddd D MMM')}`)
      }
      const [from, until] = stretched(one, edge, to)
      if (from === first && until === last) return chime('stay')
      return put(dayStart(from), dayjs(until).add(1, 'day').startOf('day').toISOString(), edge === 'end' ? `Lasts until ${dayjs(until).format('ddd D MMM')} now` : `Starts ${dayjs(from).format('ddd D MMM')} now`, { allDay: true })
    }
    // A slot dragged across: an event that long, its popover beside it (whose opening is the one sound).
    const [a, b] = [Math.min(now.from, now.to), Math.max(now.from, now.to)]
    openAdd({ day: now.day, minute: a, length: Math.max(SNAP, b - a), kind: 'event' })
  }

  // While something is carried or drawn here, no tip comes up from what passes under the pointer: the card (or the bar)
  // is the one floating thing (ui.tsx, `stage`).
  const carrying = !!carry
  useEffect(() => (carrying ? stage() : undefined), [carrying])
  // A press dragged across Month's days: one event over them, its bar drawn as the pointer goes (cal-add.tsx's draft).
  const drawDays = (event: React.PointerEvent, day: string): void => start(event, () => (dayTicks.start(day), { kind: 'days', from: day, to: day }), undefined, true)
  // An event's chip taken by its middle, carried to other days; a whole-day one's end, its days made more or fewer.
  const carryEvent = (event: React.PointerEvent, one: Shown, edge: 'start' | 'end' | 'move', day: string): void => {
    if (one.readOnly) return
    start(event, (x, y) => {
      const grab = spotAt(x, y)?.day ?? day
      dayTicks.start(grab)
      return { kind: 'span', one, edge, grab, to: grab }
    }, undefined, true)
  }
  // A bar carried by its middle: how many days it moves (none known off the days), for its card's words and the days lit.
  const shift = carry?.kind === 'span' && carry.edge === 'move' ? { one: carry.one, by: carry.to ? dayjs(carry.to).diff(dayjs(carry.grab), 'day') : null } : null
  const litDays = shift?.by ? daysOf({ day: dayKey(dayjs(firstLast(shift.one)[0]).add(shift.by, 'day')), minute: null, length: 0, until: dayKey(dayjs(firstLast(shift.one)[1]).add(shift.by, 'day')) })
    : carry?.kind === 'move' && carry.to?.minute === null ? [carry.to.day] : []

  // One hover light that glides down the Unscheduled list, as on Today.
  const looseBox = useRef<HTMLUListElement>(null)
  const looseHover = useFluidHover(looseBox, { items: '[data-cal-loose]' })
  // As Tasks lists them (lib/tasks.ts standsIn): a light subtask only under its task, none under a task done or dropped.
  const stands = standsIn(tasks)
  const unscheduled = tasks.filter((task) => task.status === 'open' && stands(task) && !task.dueAt && !task.deadline)
  // A long Unscheduled list shows its first few, and the rest a click away: twenty cut-short titles are tiring to read.
  // Eight, then a hundred more a press: a backlog of 1,500 never draws at once.
  const [looseCount, setLooseCount] = useState(LOOSE_FEW)
  // Each subtask under its task, folded at its count, as Tasks has them (task-tree.tsx); a task's subtasks come with it.
  const looseTops = topsOf(unscheduled)
  const looseShown = looseTops.slice(0, looseCount)
  const looseRows = useTaskRows(looseShown, tasks)
  const looseTurn = useKidsTurn(looseBox)
  const looseIsland = useFold('calendar.unscheduled', {
    total: looseTops.length, whole: looseCount > LOOSE_FEW && looseShown.length >= looseTops.length,
    onWhole: () => (chime('open'), setLooseCount(looseCount + MORE_STEP)), onFewer: () => (chime('fold'), setLooseCount(LOOSE_FEW))
  })
  // The draft wears the colour of the calendar it will be on: the one picked in its popover, or the first one shown.
  const draftColor = layers.colorOf(add?.calendar ?? layers.calendars.find((one) => !one.hidden)?.id ?? layers.calendars[0]?.id ?? 'personal')
  const blockProps = { carry, start, onPick: openTask, taskNow, draft: add, draftColor, onAdd: openAdd, onPickDay: setPickedDay, events: shownEvents, onEvent: openEvent, onCarryEvent: carryEvent, onOpen, landed }
  /** The events that touch the days a week or a day shows, picked once a draw from the whole span's. */
  const eventsOn = (shown: Dayjs[]): Shown[] => {
    const [from, to] = [shown[0].startOf('day').valueOf(), shown[shown.length - 1].add(1, 'day').startOf('day').valueOf()]
    return shownEvents.filter((one) => new Date(one.start).getTime() < to && new Date(one.end).getTime() > from)
  }
  const openedEvent = opened?.kind === 'event' ? shownEvents.find((one) => one.key === opened.key) ?? null : null
  const openedTask = opened?.kind === 'task' ? tasks.find((task) => task.id === opened.id) ?? null : null
  const openNow = opened && (openedEvent || openedTask) ? opened : null
  // A popover let go leaves by its clip, as it came (cal-add.tsx, `useLeaving`): until it has gone, the new one's draft
  // and the open one's event or task are still what it is drawn on. `drawn` is for drawing alone; what is asked of the
  // page (keys, ⌘K, the ring) goes by `add` and `openNow`, which are let go at once.
  const leftAdd = useLeaving(add, !!openNow)
  const leftOpen = useLeaving(add ? null : openNow, !!add)
  const drawn = add ?? leftAdd.kept
  // Where the draft is drawn: where its words put it ("fri 1pm"), or where it was put.
  const draftAt = drawn && placeOf(drawn)
  // Its words moved it to a day not shown (another month, another week): the page turns to it, and back to where it was
  // put when the words no longer say a day. Turned, there is nothing for the draft to travel from.
  const changeAdd = (patch: Partial<Add>): void => {
    const now = add && 'at' in patch ? placeOf({ ...add, ...patch }) : null
    if (now && !(mode === 'month' ? dayjs(now.day).isSame(anchor, 'month') : days.some((one) => dayKey(one) === now.day))) (stayPut(), setAnchor(dayjs(now.day).startOf('day')))
    setAdd((was) => was && { ...was, ...patch })
  }
  // Days being drawn across, or a new event over several days: drawn as a bar over them is (Month).
  const draftBar = carry?.kind === 'days' ? (carry.from === carry.to ? null : carry.from < carry.to ? [carry.from, carry.to] : [carry.to, carry.from]) : draftAt?.until ? [draftAt.day, draftAt.until] : null
  const drawnOpen = add ? null : openNow ?? (drawn ? null : leftOpen.kept)
  const lastOpened = useRef<{ event: Shown | null; task: Task | null }>({ event: null, task: null })
  if (openNow) lastOpened.current = { event: openedEvent, task: openedTask }
  const drawnEvent = openNow ? openedEvent : lastOpened.current.event
  const drawnTask = openNow ? openedTask : lastOpened.current.task
  const calendarName = (one: Shown): string => one.calendarId.startsWith('mac:') ? one.calendarId.replace(/^mac:/, '') : layers.calendars.find((cal) => cal.id === one.calendarId)?.name ?? 'Calendar'
  // The left panel's switch: out over the days, or back.
  const leftPanel = (): void => ((sidePinned.current = !side), setSide(!side))
  // Brought out by keys (↵ or Space on its button): the panel takes the keys once it is out (SlideSide).
  const sideByKeys = useRef(false)
  const lateMenu = <LateMenu tasks={tasks} pill className="shrink-0" onTask={(task) => (setAnchor(dayjs(task.dueAt ?? task.deadline).startOf('day')), openTask(task.id))} />
  // The left panel as a line of ⋯, for a bar with no room for its button.
  const panelLines = (
    <>
      <DropdownMenuSeparator />
      <DropdownMenuLabel>Panels</DropdownMenuLabel>
      <DropdownMenuCheckboxItem data-cal-left-line checked={side} onCheckedChange={leftPanel} onSelect={(event) => event.preventDefault()}>The small month, calendars and Upcoming</DropdownMenuCheckboxItem>
    </>
  )
  const goTo = (day: Dayjs): void => void (!days.some((one) => one.isSame(day, 'day')) && setAnchor(day.startOf('day')))
  return provide(
    // What is being made has its popover tied to its draft on the grid: one root over the page, so the draft, wherever it
    // is drawn (a month's day, the all-day lane, an hour), is the popover's anchor. An event or a task that is open has the
    // same popover, tied to it.
    <Popover open={!!add || !!openNow} onOpenChange={(open) => void (!open && (setAdd(null), setOpened(null)))}>
    <section ref={box} data-cal-mode={mode} data-cal-days={mode === 'month' ? undefined : days.length} data-cal-chosen={picked ?? undefined} style={readsStyle} className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
      onFocusCapture={(event) => {
        const one = (event.target as HTMLElement).closest<HTMLElement>(TASK_AT)
        if (one) (setChosen(taskAt(one)), setChosenEvent(null))
        const ev = (event.target as HTMLElement).closest<HTMLElement>('[data-cal-event], [data-cal-event-chip]')
        if (ev) (setChosenEvent(ev.dataset.calEvent ?? ev.dataset.calEventChip ?? null), setChosen(null))
      }}
      onPointerDownCapture={(event) => {
        // A press on an event or a task picks it: ringed, and what ↵, ⌫, ⌘C and ⌘K are about. A click opens it as well, unless ⇧ or ⌘ is held (month-plan.tsx clickOpens).
        // A press in the popover is about the one it is open on, which stays picked.
        const at = event.target as HTMLElement
        if (at.closest('[data-cal-add]')) return
        const one = at.closest<HTMLElement>(TASK_AT)
        setChosen(one ? taskAt(one) : null)
        const ev = at.closest<HTMLElement>('[data-cal-event], [data-cal-event-chip]')
        setChosenEvent(ev ? (ev.dataset.calEvent ?? ev.dataset.calEventChip ?? null) : null)
      }}>
      {/* The one picked wears a quiet ring (the ring at under half its strength); open in the popover it wears the ring
          whole, the one a draft wears, so the popover reads as tied to it. One mark at two strengths, and it holds
          whatever has the keys: the page's own focus rules (no ring after a click, a thinner one after a key) would take
          it off the thing just clicked. */}
      {pickedEvent && !panel && <style>{`[data-cal-event="${CSS.escape(pickedEvent)}"] { outline: 2px solid ${openNow ? RING : RING_QUIET} !important; outline-offset: 1px !important } [data-cal-event-chip="${CSS.escape(pickedEvent)}"] { outline: 2px solid ${openNow ? RING : RING_QUIET} !important; outline-offset: -2px !important }`}</style>}
      {/* The ring of the one picked: round a block, inside a chip, so the lane's edge never cuts it. */}
      {picked && <style>{`[data-cal-block="${CSS.escape(picked)}"] { outline: 2px solid ${openNow ? RING : RING_QUIET} !important; outline-offset: 1px !important } [data-cal-untimed="${CSS.escape(picked)}"], [data-plan-task="${CSS.escape(picked)}"] { outline: 2px solid ${openNow ? RING : RING_QUIET} !important; outline-offset: -2px !important }`}</style>}
      {/* The day picked wears the small month's mark for the days shown (a quiet band of the accent behind its date), on a month's day and on a week's or a day's head. */}
      {pickedDay && <style>{`[data-cal-level] :is([data-day="${pickedDay}"] [data-day-number], [data-cal-head="${pickedDay}"] > span:last-child) { box-shadow: 0 0 0 3px var(--accent) } [data-cal-level] :is([data-day="${pickedDay}"] [data-day-number]:not([aria-current]), [data-cal-head="${pickedDay}"]:not([data-cal-today]) > span:last-child) { background: var(--accent) }`}</style>}
      {/* While something is being made on a day, the day stays lit (a slot's draft is its own light). */}
      {draftAt && draftAt.minute === null && <style>{`[data-cal-level] :is(${daysOf(draftAt).map((day) => `[data-day="${day}"], [data-cal-allday="${day}"]`).join(', ')}) { background: color-mix(in oklab, var(--foreground) 7%, var(--background)) }`}</style>}
      {/* A bar carried by its middle waits faded in its place. The days letting go would give it (or a task carried onto a day) light, as a day lights for a task carried onto it in the month (month-plan.tsx). */}
      {shift && <style>{`:is([data-cal-event-chip="${CSS.escape(shift.one.key)}"]${isTaskBar(shift.one) ? `, [data-cal-task-bar="${CSS.escape(shift.one.task.id)}"]` : ''}) { opacity: 0.4 }`}</style>}
      {litDays.length > 0 && <style>{`[data-cal-level] :is(${litDays.map((day) => `[data-day="${day}"], [data-cal-allday="${day}"]`).join(', ')}) { background: var(--accent); box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--foreground) 25%, transparent) }`}</style>}
      {/* One row at every width: the title gives way first, then the panel buttons fold into ⋯. As wide as the grid under
          it, never a centred column over a full-width grid (the owner, 27 Nov: controls centred on a page like this feel
          unnatural): the tabs start over the grid's left edge, "New event" ends over its right. */}
      <header className={`@container/head flex min-h-16 shrink-0 items-center py-2 ${tight ? 'gap-1.5 px-3' : 'gap-2 px-4'}`}>
        {!tight && <Tip label={side ? 'Put the left panel away (Esc)' : 'The small month, your calendars and unscheduled tasks, over the days (or point at the left edge)'}>
          <Button variant="outline" size="icon-sm" data-cal-left-toggle aria-label={side ? 'Put the left panel away' : 'Show the left panel'} aria-pressed={side} className="size-8 shrink-0 aria-pressed:bg-accent"
            onClick={(event) => ((sideByKeys.current = !side && event.detail === 0), (sidePinned.current = !side), setSide(!side))}><PanelLeft /></Button>
        </Tip>}
        {/* Day · Week · Month, then ← → Today: the Journal's own group (periods-view.tsx PeriodSteps), the one tab bar and
            the one way of stepping, so going between the two pages nothing changes its look; first on the bar, where every page keeps its tabs (the user, 23 Nov). */}
        <PeriodSteps calendar unit={unit} scale={mode} scales={['month', 'week', 'day']} short={tight} onScale={(to) => (to !== mode && chime('tap'), setAdd(null), glideTo({ mode: to as Mode, anchor }))} atNow={onToday} go={(by) => (by === 0 ? today() : step(by))} />
        <span aria-hidden className="mx-1 h-4 w-px shrink-0 bg-border" />
        {/* Grows into the room the controls leave, rather than pushing them onto a line of their own. */}
        <div className="@container/title mr-auto flex min-w-0 flex-1 basis-0 flex-col">
          <div className="flex min-w-0 items-center gap-2">
          {/* The month, as a picker: a click (or .) opens the small month, to go to any date. */}
          <Popover open={jump} onOpenChange={setJump}>
            <PopoverTrigger asChild>
              <button type="button" data-cal-jump aria-label={`${title}: go to a date (.)`} className="-ml-1.5 flex min-h-7 min-w-0 items-center gap-1 self-start rounded-md px-1.5 text-left outline-none transition-colors duration-150 hover:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none">
                <h1 data-cal-title data-unfaded className="truncate font-heading text-heading font-semibold tracking-[-0.01em] text-foreground"><span className="@[48rem]/head:hidden">{passing((month) => month.format('MMM YYYY'), short)}</span><span className="hidden @[48rem]/head:inline">{passing((month) => month.format('MMMM YYYY'), title)}</span></h1>
                <ChevronDown aria-hidden className={`size-4 shrink-0 text-foreground/70 transition-transform duration-150 motion-reduce:transition-none ${jump ? 'rotate-180' : ''}`} />
              </button>
            </PopoverTrigger>
            {/* The islanded popover's frame (the marked-day popover, milestones.tsx): a small heading over the small month in an island of its own. */}
            {/* The Sort and View menu's frame (display.tsx): 8px round one island, its title row on the popover's own ground. */}
            <PopoverContent align="start" className={`w-[19rem] gap-0 p-2 ${POP_ISLANDS}`} data-cal-jump-month>
              {/* Month shows a month: it jumps by months (the owner, 27 Nov: "this should make me choose a month not a day"). */}
              {mode === 'month'
                ? <MiniYear anchor={anchor} onPick={(month) => (chime('tap'), setJump(false), glideTo({ mode, anchor: month.startOf('month') }))} />
                : <Island compact title="Jump to"><div className="p-2"><MiniMonth anchor={anchor} days={days} onPick={(day) => (chime('tap'), setJump(false), glideTo({ mode, anchor: day }))} /></div></Island>}
            </PopoverContent>
          </Popover>
          {/* What is late, counted calmly beside the title; its menu holds "Reschedule all…" and the late ones. */}
          {!tight && lateMenu}
          </div>
          {/* The week's number and days; then, quietly, how the planning went. */}
          <p data-cal-subtitle className="-ml-1.5 flex min-w-0 items-center gap-1 overflow-hidden pl-1.5 text-control whitespace-nowrap text-muted-foreground tabular-nums [&_[data-late-all]]:-ml-1.5 [&_[data-late-all]]:h-6 [&_[data-late-all]]:px-1.5 [&_[data-late-all]]:text-control [&_[data-plan-total]]:px-0 [&_[data-plan-total]]:text-control [&_[data-plan-total]]:text-muted-foreground">
            {/* Narrow, the late pill waits on this line, so the title is never cut for it. */}
            {tight && lateMenu}
            {/* Month at its narrowest leaves its weeks out: beside the late count they read "Wk 4...", and the grid's own first column numbers them. So does a week of three days: “25 – …”, over columns that say each date (25 Dec). */}
            <span data-unfaded className="min-w-0 truncate"><span className={mode === 'month' ? 'hidden @[32rem]/head:inline @[48rem]/head:hidden' : few ? 'hidden @[28rem]/head:inline @[48rem]/head:hidden' : '@[48rem]/head:hidden'}>{passing((month) => weeksSaid(month, true), said(true))}</span><span className="hidden @[48rem]/head:inline">{passing((month) => weeksSaid(month, false), subtitle)}</span></span>
            {!narrow && mode !== 'month' && <span className="hidden min-w-0 items-center gap-1 @[66rem]/head:inline-flex"><PlannedTotal lead tasks={tasks} from={dayKey(first)} to={dayKey(last)} span={mode === 'day' ? (first.isSame(dayjs(), 'day') ? 'today' : 'this day') : current(first) ? 'this week' : 'that week'} /></span>}
            {/* The week's summary, or Hal AI's read of it, last on the line: it takes only what the week's days leave, cut
                with "…", whole in its tip. Sharing the squeeze, a long one cut the days themselves ("21 – 27 D…", 22 Dec). */}
            {mode === 'week' && !few && weekLines.has(dayKey(first)) && <WeekLine monday={dayKey(first)} said={weekLines.get(dayKey(first))!} onOpen={openWeek} className="h-6 max-w-max flex-[1_1_0] text-control" />}
          </p>
        </div>
        {/* This view's own: what it shows (⌘K searches it), and a new event. */}
        <div className="flex shrink-0 items-center gap-2">
          {mode === 'month' ? <MonthShowMenu>{tight && panelLines}</MonthShowMenu> : <DayShowMenu on={marked} onChange={setMarked}>{tight && panelLines}</DayShowMenu>}
          <Tip label="A new event (N)"><NewButton data-cal-new-event aria-label="New event" className="@max-[46rem]/head:w-7 @max-[46rem]/head:px-0" onClick={newEvent}><span className="hidden @[46rem]/head:inline">New event</span></NewButton></Tip>
        </div>
      </header>
      {/* Clipped, never scrollable: the floating panel's field takes the keys while it is still off to the right, and a box that
          could scroll would scroll the days aside to show it. */}
      <div ref={daysBox} className="relative flex min-h-0 flex-1 overflow-clip border-t">
        {(() => { const inner = (<>
            {/* Faded at its top once scrolled; at its foot it runs under the pane's one foot, as every page does (main.css data-to-foot). */}
            <div data-to-foot="" className="mf-more flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-3 py-4">
            <MiniMonth anchor={anchor} days={mode === 'month' ? (pickedDay ? [dayjs(pickedDay)] : []) : days} onPick={(day) => (chime('tap'), setOpened(null), setAnchor(day), setPickedDay(dayKey(day)))} />
            <CalendarLayers layers={layers} />
            {/* The Inbox's island: what it holds, how many, and a fold. Drag one onto a day or an hour to give it a time. */}
            <IslandBox name="Unscheduled" island={looseIsland} shown={looseShown.length} icon={<CalendarX2 aria-hidden className="size-4 shrink-0 text-muted-foreground" />}>
              {!unscheduled.length && <p className="px-2 py-1.5 text-body text-foreground/85">Every open task has a day.</p>}
              <Branches kids>
              <ul ref={looseBox} {...looseHover.handlers} data-cal-unscheduled className="relative isolate flex flex-col">
                <Highlight light={looseHover.light} className="bg-accent/25" />
                {looseRows.map((row) => row.lent ? <li key={row.task.id} data-index=""><div {...twigs(row)}><ParentLine task={row.task} onOpen={() => openTask(row.task.id)} className="px-2 pt-1.5 pb-0.5" /></div></li> : (({ task }) => (
                  <li key={task.id} data-index="" className={tick.ticking(row.under && !looseRows.some((one) => one.lent && one.task.id === row.under!.id) ? row.under.id : task.id) ? 'mf-tick-leave' : undefined}>
                    <RowMenu items={() => taskMenu(task, { complete: () => tick.tickOff(task), open: () => openTask(task.id, looseBox.current?.querySelector<HTMLElement>(`[data-cal-loose="${CSS.escape(task.id)}"]`) ?? null), now: taskNow })}>
                      {/* Tasks' own row (tasks-view.tsx TaskLine): its tick, date chip, priority, project and tags, as in Tasks
                          and the Journal. A press anywhere but the tick lifts it to carry onto a day or an hour; a click opens it. */}
                      <div data-cal-loose={task.id} {...twigs(row)} data-open={task.id === picked || undefined} tabIndex={-1}
                        onPointerDown={(event) => { if ((event.target as Element).closest('[data-task-tick], [data-task-site], [data-kids-fold]')) return; const at = event.currentTarget; start(event, () => ({ kind: 'move', task, grab: 0, length: task.estimate ?? USUAL, to: null }), () => openTask(task.id, at)) }}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') (event.preventDefault(), openTask(task.id, event.currentTarget))
                          if (isKey(event, 'E') && task.status === 'open') (event.preventDefault(), tick.press(task))
                          if (event.key === 'Backspace' || event.key === 'Delete') (event.preventDefault(), void moveToBin([{ type: 'task', id: task.id, status: task.status }]))
                        }}
                        className={`group relative flex w-full touch-none items-start gap-2.5 rounded-md px-2 py-1.5 text-body text-foreground ${row.under ? 'ml-6 w-[calc(100%-1.5rem)]' : ''} ${task.id === picked ? 'bg-accent' : ''} ${carry?.kind === 'move' && carry.task.id === task.id ? 'opacity-40' : ''}`}>
                        <TaskLine task={task} time={taskTime} under={!!row.under} going={tick.ticking(task.id)} onRow={(event) => event.preventDefault()}
                          onTick={() => tick.press(task)}
                          project={!!row.under && row.under.projectId === task.projectId} shared={row.under ? taskName(row.under.title).tags : undefined}
                          more={row.kids.all > 0} extra={row.kids.all > 0 && <KidsFold id={task.id} kids={row.kids} open={row.open} onTurn={() => looseTurn(task.id, !row.open)} />} />
                      </div>
                    </RowMenu>
                  </li>
                ))(row))}
              </ul>
              </Branches>
            </IslandBox>
            {/* What is coming in the next seven days, under them: as tall as what it holds, and not there when nothing is coming. */}
            <Upcoming tasks={shownTasks} name={calendarName} onEvent={(one, at) => (goTo(dayjs(one.start)), openEvent(one.key, at))} onTask={(task, at) => (goTo(dayjs(task.dueAt!)), openTask(task.id, at))} />
            {/* Where the week shown went, by calendar: what makes a calendar worth keeping (18 Nov, "calendars that earn their place"). */}
            <TimeWent events={shownEvents} week={anchor.startOf('week')} name={calendarName} />
            </div>
          </>)
          return <SlideSide width={leftRem} grip={leftGrip} over={daysBox} out={side} onOut={(on) => (on || (sidePinned.current = false), setSideRaw(on))} takeKeys={sideByKeys} pinned={sidePinned}>{inner}</SlideSide>
        })()}
        <div ref={pane} className="relative min-h-0 min-w-0 flex-1">
          {/* One level in front; beside it, unseen, the one a pinch is heading for or the one just left. Each keeps its
              own place in the pane, so changing which is in front draws nothing again. */}
          {[...levels].sort((a, b) => DEPTH[a.mode] - DEPTH[b.mode]).map((one) => {
            const top = one === showing
            return (
              <div key={one.mode} ref={top ? level : undefined} data-place-key={one.mode} data-cal-level={top ? '' : undefined} data-cal-depth={one.mode} data-cal-at={dayKey(one.anchor)} data-cal-role={top ? 'here' : (one as Shadow).role}
                inert={!top} className={`absolute inset-0 flex min-h-0 flex-col ${top ? '' : 'opacity-0 [will-change:opacity] [&_[data-cal-body]]:[will-change:transform] [&_[data-cal-names]]:[will-change:opacity]'}`}>
                <Kept still={!top} of={`${one.mode} ${dayKey(one.anchor)}`}>
                {one.mode === 'month' ? (
                  <div className="flex min-h-0 flex-1 flex-col p-3">
                    <MonthPlan bare passing={run} month={one.anchor} tasks={dayTasks} onOpen={onOpen} pictures={dayPictures} fresh={freshHere} onPut={isFreshNow} extraSaid={(week) => [...weekIs(week), freshHere?.join(), layers.calendars, top && draftAt ? `${draftAt.day}|${draftAt.until ?? ''}|${draftAt.kind}|${draftColor}` : '']}
                      // A double-click on a day: an event there, all day, written in the popover beside its draft. A task in the month opens in that popover by a click.
                      onSide={setPanel} onTask={openTask} onAddDay={(day) => openAdd({ day, minute: null, length: 0, kind: 'event' })}
                      onPickDay={setPickedDay} dayMenu={(day) => addLines(day, null)}
                      dayExtra={(day) => [
                        ...(top && draftAt && !draftAt.until && draftAt.day === day ? [<DraftMark key="draft" shape="line" kind={draftAt.kind} color={draftColor} at={placeKey(draftAt)} />] : []),
                        ...goalChips(goalsOn.get(day), MONTH_CHIP, day),
                        ...studyChips(study.get(day), MONTH_CHIP),
                        ...(eventsByDay.get(day) ?? []).map((one) => <EventChip key={one.key} one={one} day={day} month calendars={layers.calendars} onOpen={openEvent} onNote={onOpen} onCarry={carryEvent} ends={{ start: true, end: true }} />)
                      ]}
                      // Events over several days, one bar across them; each piece knows the ends it holds. Then the draft's.
                      bars={[
                        ...shownEvents.filter(manyDays).map((one) => {
                          const [from, to] = firstLast(one)
                          return { key: one.key, from, to, render: (day: string) => <EventChip one={one} day={day} month calendars={layers.calendars} onOpen={openEvent} onNote={onOpen} onCarry={carryEvent} ends={{ start: day === from, end: sameWeek(day, to) }} /> }
                        }),
                        // Tasks over days, the same way, after the events' bars.
                        ...shownTaskBars.map((one) => {
                          const [from, to] = firstLast(one)
                          return { key: one.key, from, to, render: (day: string) => <TaskBar one={one} day={day} month named ends={{ start: day === from, end: sameWeek(day, to) }} onOpen={openTask} onCarry={carryEvent} menu={() => taskMenu(one.task, { open: () => openTask(one.task.id), now: taskNow })} /> }
                        }),
                        ...(top && draftBar ? [{ key: 'draft', from: draftBar[0], to: draftBar[1], render: (day: string) => <DraftMark shape="line" kind="event" color={draftColor} bar={{ start: day === draftBar[0], end: sameWeek(day, draftBar[1]) }} /> }] : [])
                      ]}
                      onDrawDays={drawDays}
                      onShown={(month) => void (top && setAnchor(month.isSame(dayjs(), 'month') ? dayjs().startOf('day') : month))}
                      onDay={(day) => (setAnchor(dayjs(day)), setMode('day'))} onWeek={(monday) => (setAnchor(dayjs(monday)), setMode('week'))} weekSaid={weekLines} />
                  </div>
                ) : (
                  <Grid days={levelDays(one)} wide={paneWide} startTop={top ? undefined : (one as Shadow).top} tasks={dayTasks} taskBars={shownTaskBars} marks={marked ? captures : undefined} study={study} goals={goalsOn} onHead={(day) => (setAnchor(day), setMode('day'))} onPoint={(at) => void (pointed.current = at)} calendars={layers.calendars} {...blockProps} draft={top ? draftAt : null} events={eventsOn(levelDays(one))}
                    menuAt={(day, timed) => addLines(day, !timed ? null : pointed.current?.day === day && pointed.current.minute !== null ? Math.max(0, Math.min(23 * 60, Math.floor(pointed.current.minute / 30) * 30)) : 9 * 60)} />
                )}
                </Kept>
              </div>
            )
          })}
        </div>
        {/* An event or a task opened from the grid: its panel floats over the right of the days on the shared frost, and goes
            when it is closed. Nothing rests there: Upcoming is in the left panel, and a new one is written beside its draft. */}
        <DaySide inline ask={panel} width={`${editorRem}rem`} grip={editorGrip} onClose={() => setPanel(null)} onOpen={onOpen} />
      </div>
      {drawn && <AddPopover key={`${leftAdd.turn}|${drawn.day}|${drawn.minute}|${drawn.until ?? ''}|${drawn.words ?? ''}`} add={drawn} level={level} onChange={changeAdd} onClose={() => setAdd(null)} onAgain={openAdd} onGone={leftAdd.gone} leaving={!add} onMade={isFreshNow} />}
      {drawnOpen && <OpenPopover key={`${leftOpen.turn}|${drawnOpen.kind === 'event' ? drawnOpen.key : drawnOpen.id}|${drawnOpen.words ?? ''}`} opened={drawnOpen} onAgain={(words) => (drawnOpen.kind === 'event' ? openEvent(drawnOpen.key, drawnOpen.at, words) : openTask(drawnOpen.id, drawnOpen.at, words))} event={drawnEvent ?? undefined} task={drawnTask ?? undefined} level={level} onClose={() => setOpened(null)} onGone={leftOpen.gone} leaving={!openNow}
        onPage={() => toPage(drawnOpen.kind === 'event' ? { event: drawnOpen.key } : { task: drawnOpen.id })} onKey={(key) => setOpened((was) => (was?.kind === 'event' ? { ...was, key } : was))} />}
      {/* The bar in hand: the one card every carry rides in (carry.tsx), saying what letting go does there. */}
      {shift && <CardAt><CarriedCard attrs={{ 'data-cal-bar-card': '' }} title={shift.one.title || 'New event'} words={shift.by ? `Move to ${dayjs(shift.one.start).add(shift.by, 'day').format('ddd D MMM')}` : null}
        icon={<span aria-hidden className="size-2 shrink-0 rounded-[2px]" style={{ background: shift.one.color }} />} /></CardAt>}
      {/* A task carried from Unscheduled, off the hours (over them, its block at the slot is where it goes): the same card, saying the day. */}
      {carry?.kind === 'move' && (!carry.to || carry.to.minute === null) && <CardAt><CarriedCard attrs={{ 'data-cal-carried': '' }} title={taskName(carry.task.title).text}
        words={carry.to ? `Move to ${dayjs(carry.to.day).format('ddd D MMM')}` : null} icon={<span aria-hidden className="size-2 shrink-0 rounded-[2px]" style={{ background: ACCENT }} />} /></CardAt>}
    </section>
    </Popover>
  ) as React.JSX.Element
}


/**
 * A side panel's width, dragged at its inner edge, held between its least and
 * most, its usual width a detent with a tick (double-click puts it back), and
 * kept between visits. ← and → move it a rem at a time once the edge has focus.
 */
function usePanelWidth(at: { key: string; home: number; least: number; most: number }, side: 'left' | 'right'): [number, React.JSX.Element] {
  const [rem, setRem] = useState(() => {
    try {
      const kept = Number(localStorage.getItem(at.key))
      return kept ? Math.min(at.most, Math.max(at.least, kept)) : at.home
    } catch {
      return at.home
    }
  })
  const keep = (next: number): void => {
    const held = Math.min(at.most, Math.max(at.least, next))
    setRem(held)
    store(at.key, String(Math.round(held * 4) / 4))
  }
  const grip = (
    <div
      {...edgeProps({
        label: `Drag to resize the ${side === 'left' ? 'left' : 'right'} panel`,
        now: () => rem,
        range: () => [at.least, at.most],
        home: () => at.home,
        unit: () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16,
        step: 1,
        fromRight: side === 'right',
        // The panel alone widens under the hand, its width kept as it is let go: kept on every move, the whole Calendar
        // was drawn again for each (23 Dec).
        onMove: (next, grip) => void (grip.parentElement!.style.width = `${next}rem`),
        onKeep: keep
      })}
      aria-valuemin={at.least} aria-valuemax={at.most} aria-valuenow={Math.round(rem)}
      data-cal-grip={side} data-home={rem === at.home || undefined}
      className={`group/grip absolute inset-y-0 z-20 w-3 cursor-col-resize outline-none ${side === 'left' ? '-right-1.5' : '-left-1.5'}`}>
      {/* Quick capture's grabber stood on end: a short rounded bar in muted ink, centred on the edge, never a line
          down a rounded panel's side. Faint at rest, stronger and larger when pointed at or held; the panel's own
          edge lights with it (DaySide). */}
      <span className="absolute top-1/2 left-1/2 h-8 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground/25 opacity-0 transition-[opacity,background-color,scale] duration-150 ease-(--mf-ease) group-hover/grip:scale-y-150 group-hover/grip:bg-foreground/45 group-hover/grip:opacity-100 group-focus-visible/grip:bg-foreground/60 group-focus-visible/grip:opacity-100 group-active/grip:scale-y-150 group-active/grip:bg-foreground/60 group-active/grip:opacity-100 [[data-cal-right]:hover_&]:opacity-100 motion-reduce:transition-none motion-reduce:group-hover/grip:scale-y-100" />
    </div>
  )
  return [rem, grip]
}

type BlockProps = {
  carry: Carry | null
  start: (event: React.PointerEvent, begin: (x: number, y: number) => Carry | null, click?: () => void) => void
  /** A task opened (a click or ↵): the popover, tied to `at`, the thing it was opened from. */
  onPick: (id: string, at?: HTMLElement | null) => void
  taskNow: ReturnType<typeof useTaskNow>
  /** What is being made (cal-add.tsx), drawn where it will be, in the colour of the calendar it will be on. */
  draft: Add | null
  draftColor: string
  /** Something new there: its draft, and the popover beside it. */
  onAdd: (to: Add) => void
  /** A click on a day's empty part picks the day. */
  onPickDay: (day: string) => void
  /** The events shown, and the way one opens: its popover, tied to the thing it was opened from. */
  events: Shown[]
  onEvent: (key: string, at?: HTMLElement | null) => void
  /** An event's chip pressed (or a whole-day one's end): it may be carried to other days, or made longer or shorter. */
  onCarryEvent: (event: React.PointerEvent, one: Shown, edge: 'start' | 'end' | 'move', day: string) => void
  onOpen?: (type: string, id: string) => void
  /** The task just set down, to settle in once it is drawn at its new time. */
  landed: { id: string; due: string } | null
}

/** A menu or popover up (drawn outside the panel), which takes Esc first; a control's tip is not one: on keys a tip shows
 * on the control that has them, and Esc went to the tip while the panel stayed out. */
const MENU_UP = '[data-radix-popper-content-wrapper]:not(:has([data-slot="tooltip-content"]))'
/**
 * The left panel (the small month, the calendars, Unscheduled, Upcoming): never a column, always over the days. Pointing
 * at the calendar's left edge slides it out, leaving it slides it back; the header's button, or the line in ⋯, brings it
 * out and puts it away (the user, 25 Nov: "hover on that left edge and it slides out from the left, with a frosted
 * background and when i leave it collapses"; then "glossed and hover over, not to the side").
 * Frosted glass (lib/float.ts FLOAT, a thinner fill than a menu's so the days show through): a backdrop blur sees only
 * what is inside its nearest fading, masked or filtered parent, and the calendar sits inside the tab's, so the panel is
 * drawn at the page's top level (a portal), in a frame laid exactly over the days and clipped to them. It stays out
 * while it holds the keys, while a menu it opened is up, and a quarter second after the pointer leaves, so a pointer
 * that slips off its edge does not snap it shut. Esc, or a press anywhere else, puts it away.
 */
function SlideSide({ width, grip, over, out, onOut, takeKeys, pinned, children }: { width: number; grip: React.ReactNode; over: React.RefObject<HTMLElement | null>; out: boolean; onOut: (out: boolean) => void; takeKeys?: React.RefObject<boolean>; /** Out by its button: the pointer leaving or a press elsewhere never puts it away. */ pinned?: React.RefObject<boolean>; children: React.ReactNode }): React.JSX.Element {
  const shut = useRef<number | null>(null)
  const panel = useRef<HTMLElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const show = (): void => {
    if (shut.current !== null) (window.clearTimeout(shut.current), (shut.current = null))
    onOut(true)
  }
  const hide = (): void => {
    if (pinned?.current) return
    if (shut.current !== null) window.clearTimeout(shut.current)
    shut.current = window.setTimeout(() => {
      shut.current = null
      const el = panel.current
      // Its keys, a menu it opened (drawn outside it), or its edge being dragged keep it out.
      if (el && (el.contains(document.activeElement) || document.querySelector(MENU_UP) || 'resizing' in document.documentElement.dataset)) return
      onOut(false)
    }, 250)
  }
  useEffect(() => () => void (shut.current !== null && window.clearTimeout(shut.current)), [])
  // The frame follows the days' box as it changes size (the window resized, the sidebar folded) while the panel is
  // out: told by the box itself, never looked for each frame. A box gone to nothing (its tab put behind another) or
  // a page no longer on show puts it away.
  const seen = useSeen()
  useLayoutEffect(() => {
    const box = over.current
    const el = frame.current
    if (!box || !el) return
    const place = (): void => {
      const r = box.getBoundingClientRect()
      Object.assign(el.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` })
      if (out && (!r.width || !box.checkVisibility({ opacityProperty: true, visibilityProperty: true }))) onOut(false)
    }
    place()
    if (!out) return
    const watch = new ResizeObserver(place)
    watch.observe(box)
    window.addEventListener('resize', place)
    return () => (watch.disconnect(), window.removeEventListener('resize', place))
  }, [out]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => void (out && !seen && onOut(false)), [out, seen]) // eslint-disable-line react-hooks/exhaustive-deps
  // Out by keys: its first control takes them, now that it is out (no longer inert).
  useEffect(() => {
    if (!out || !takeKeys?.current) return
    takeKeys.current = false
    panel.current?.querySelector<HTMLElement>('button, input')?.focus()
  }, [out]) // eslint-disable-line react-hooks/exhaustive-deps
  // Esc, or a press outside it (not on its own button, nor in a menu it opened), puts it away; the keys it held go
  // back to its button.
  useEffect(() => {
    if (!out) return
    const away = (): void => {
      if (panel.current?.contains(document.activeElement)) document.querySelector<HTMLElement>('[data-cal-left-toggle]')?.focus({ preventScroll: true })
      onOut(false)
    }
    const key = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || document.querySelector(`${MENU_UP}, [data-cal-add]`)) return
      event.preventDefault()
      event.stopPropagation()
      away()
    }
    const press = (event: PointerEvent): void => {
      if (pinned?.current || (event.target as Element | null)?.closest('[data-cal-side], [data-cal-left-toggle], [data-radix-popper-content-wrapper]')) return
      away()
    }
    window.addEventListener('keydown', key, true)
    document.addEventListener('pointerdown', press, true)
    return () => (window.removeEventListener('keydown', key, true), document.removeEventListener('pointerdown', press, true))
  }, [out]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      {/* The edge that brings it out: a thin strip down the calendar's left side, over the days. Left for the days
          without passing through the panel, it goes back as well. */}
      <div aria-hidden data-cal-side-edge onPointerEnter={show} onPointerLeave={hide} className="absolute inset-y-0 left-0 z-30 w-2.5" />
      {createPortal(
        <div ref={frame} data-cal-side-frame className="pointer-events-none fixed z-40 overflow-hidden">
          <div data-cal-side-slide className={`absolute inset-y-2 left-2 transition-[translate] duration-[260ms] ease-(--mf-ease) motion-reduce:translate-x-0 motion-reduce:transition-none ${out ? 'pointer-events-auto translate-x-0' : '-translate-x-[calc(100%+1.5rem)]'}`} style={{ width: `${width}rem` }}>
            <aside ref={panel} data-cal-side data-cal-side-out={out || undefined} inert={!out} onPointerEnter={show} onPointerLeave={hide}
              onBlur={(event) => !event.currentTarget.contains(event.relatedTarget as Node | null) && hide()}
              className={`${FLOAT} flex h-full flex-col overflow-hidden rounded-float [--mf-frost-fill:72%] motion-reduce:transition-opacity motion-reduce:duration-[260ms] ${out ? '' : 'motion-reduce:opacity-0'}`}>
              {children}
            </aside>
            {grip}
          </div>
        </div>,
        document.body
      )}
    </>
  )
}

/** A small month beside the grid: the days shown are a band, today a filled pill, and a day clicked goes there. */
/**
 * Month's own jump, as Apple's Calendar draws a year: each of the twelve months a small month of its own (its name, then
 * its days as a field of dots on their weekdays), so a month is picked by its look and not from a word list. This
 * month's name is red and today is a red dot, as Calendar marks them; the month shown sits in a soft band. The owner,
 * 27 Nov, of the old twelve names with a red block on one: "looks low effort a.i slop, anti-Apple/Dia, nothing premium /
 * thoughtful about it". The arrows go a year at a time, the months fading across, and the arrow keys walk the months.
 */
function MiniYear({ anchor, onPick }: { anchor: Dayjs; onPick: (month: Dayjs) => void }): React.JSX.Element {
  const [year, setYearRaw] = useState(anchor.startOf('year'))
  // Which way the last turn went: the new year's months come in from that side (1 from the right, -1 from the left).
  const [way, setWay] = useState(0)
  const setYear = (to: Dayjs): void => (setWay(Math.sign(to.diff(year, 'year'))), setYearRaw(to))
  useEffect(() => (setWay(0), setYearRaw(anchor.startOf('year'))), [anchor])
  const now = dayjs()
  const thisMonth = now.format('YYYY-MM')
  const today = dayKey(now)
  const shown = anchor.format('YYYY-MM')
  const grid = useRef<HTMLDivElement>(null)
  // The month the keys walked to across a year's edge, focused once that year's months are drawn.
  const [landAt, setLandAt] = useState<number | null>(null)
  useLayoutEffect(() => {
    if (landAt === null) return
    grid.current?.querySelector<HTMLElement>(`[data-cal-mini-at="${landAt}"]`)?.focus()
    setLandAt(null)
  }, [year, landAt])
  // The arrows walk the months as a grid of three across; past an edge of the year, the year turns.
  const walk = (event: React.KeyboardEvent, at: number): void => {
    const by = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 } as Record<string, number>)[event.key]
    if (!by) return
    event.preventDefault()
    const to = at + by
    if (to < 0 || to > 11) {
      setYear(year.add(to < 0 ? -1 : 1, 'year'))
      setLandAt((to + 12) % 12)
      return
    }
    grid.current?.querySelector<HTMLElement>(`[data-cal-mini-at="${to}"]`)?.focus()
  }
  const turn = (by: -1 | 1): void => (chime('tap'), setYear(year.add(by, 'year')))
  // The year is the island's title and its arrows the island's actions, as every islanded popover heads its group.
  // The year rolls the way it turned; away from the year shown, its own year comes back as a small button.
  return (
    <Island compact title={<span data-cal-mini-year-name className={`tabular-nums ${year.year() === now.year() ? 'text-[var(--tt-color-text-red)]' : ''}`}><Rolling text={year.format('YYYY')} eager up={way >= 0} /></span>}
      actions={<>
        {year.year() !== anchor.year() && <Button variant="ghost" size="sm" data-cal-mini-back className="h-6 px-1.5 text-meta tabular-nums" onClick={() => (chime('tap'), setYear(anchor.startOf('year')))}>{`Back to ${anchor.format('YYYY')}`}</Button>}
        <Tip label="The year before"><Button variant="ghost" size="icon-sm" className="size-6" aria-label="The year before" onClick={() => turn(-1)}><ChevronLeft /></Button></Tip>
        <Tip label="The year after"><Button variant="ghost" size="icon-sm" className="size-6" aria-label="The year after" onClick={() => turn(1)}><ChevronRight /></Button></Tip>
      </>}>
      {/* Keyed by the year, so a new year's months come in from the side the arrow pointed: a short glide with a fade. */}
      <div data-cal-mini-year className="overflow-hidden">
        <div ref={grid} key={year.year()} className={`grid grid-cols-3 gap-1 p-1.5 animate-in fade-in-0 duration-200 ease-(--mf-ease) motion-reduce:animate-none ${way > 0 ? 'slide-in-from-right-4' : way < 0 ? 'slide-in-from-left-4' : ''}`}>
          {Array.from({ length: 12 }, (_, at) => year.add(at, 'month')).map((month, at) => {
            const key = month.format('YYYY-MM')
            const lead = month.startOf('month').day()
            const count = month.daysInMonth()
            const on = key === shown
            return (
              <button key={key} type="button" data-cal-mini-month={key} data-cal-mini-at={at} aria-label={month.format('MMMM YYYY')} aria-current={on ? 'date' : undefined}
                onClick={() => onPick(month)} onKeyDown={(event) => walk(event, at)}
                // The month shown stands raised on the island, a tile of the page's own paper; the one under the pointer
                // (or the keys) lifts toward it and its days darken; a press sinks it a little as the calendar goes there.
                className={`group/month flex cursor-pointer flex-col items-start gap-1.5 rounded-md px-2 pt-1.5 pb-2 text-left outline-none transition-[background-color,box-shadow,scale] duration-150 ease-(--mf-ease) active:scale-[0.96] motion-reduce:transition-none ${on
                  ? 'bg-background shadow-[0_0_0_1px_color-mix(in_oklab,var(--foreground)_14%,transparent),0_1px_3px_-1px_rgb(0_0_0/0.18)]'
                  : 'hover:bg-background/70 hover:shadow-[0_0_0_1px_color-mix(in_oklab,var(--foreground)_7%,transparent)] focus-visible:bg-background/70 focus-visible:shadow-[0_0_0_1px_color-mix(in_oklab,var(--foreground)_7%,transparent)]'}`}>
                <span className={`text-control leading-4 ${key === thisMonth ? 'font-semibold text-[var(--tt-color-text-red)]' : on ? 'font-semibold text-foreground' : 'font-medium text-foreground/85 group-hover/month:text-foreground'}`}>{month.format('MMM')}</span>
                {/* Its days on their weekdays: a dot each, today's red, the weekend's a shade lighter. */}
                <span aria-hidden className="grid grid-cols-7 gap-[0.1765rem]">
                  {Array.from({ length: lead }, (_, i) => <span key={`gap${i}`} className="size-[0.1765rem]" />)}
                  {Array.from({ length: count }, (_, i) => {
                    const day = month.date(i + 1)
                    const isToday = dayKey(day) === today
                    const weekend = day.day() === 0 || day.day() === 6
                    const ink = isToday ? 'scale-[1.6] bg-[var(--tt-color-text-red)]' : weekend ? (on ? 'bg-foreground/30' : 'bg-foreground/20 group-hover/month:bg-foreground/30') : (on ? 'bg-foreground/65' : 'bg-foreground/40 group-hover/month:bg-foreground/60')
                    return <span key={i} className={`size-[0.1765rem] rounded-full transition-colors duration-150 motion-reduce:transition-none ${ink}`} />
                  })}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </Island>
  )
}

function MiniMonth({ anchor, days, onPick }: { anchor: Dayjs; days: Dayjs[]; onPick: (day: Dayjs) => void }): React.JSX.Element {
  const [month, setMonth] = useState(anchor.startOf('month'))
  useEffect(() => setMonth(anchor.startOf('month')), [anchor])
  const first = month.startOf('week')
  const weeks = month.endOf('month').diff(first, 'day') >= 35 ? 6 : 5
  const cells = Array.from({ length: weeks * 7 }, (_, at) => first.add(at, 'day'))
  const shown = new Set(days.map(dayKey))
  const now = dayKey()
  return (
    <div data-cal-mini className="flex flex-col gap-1.5">
      <div className="flex h-7 items-center gap-0.5 pl-1">
        <span className="flex-1 text-body font-semibold text-foreground">{month.format('MMMM YYYY')}</span>
        <Tip label="The month before"><Button variant="ghost" size="icon-sm" aria-label="The month before" onClick={() => (chime('tap'), setMonth(month.subtract(1, 'month')))}><ChevronLeft /></Button></Tip>
        <Tip label="The month after"><Button variant="ghost" size="icon-sm" aria-label="The month after" onClick={() => (chime('tap'), setMonth(month.add(1, 'month')))}><ChevronRight /></Button></Tip>
      </div>
      <div className="grid grid-cols-7 gap-y-0.5 text-center">
        {cells.slice(0, 7).map((day) => <span key={day.day()} className="pb-1 text-meta font-medium text-muted-foreground">{day.format('dd').charAt(0)}</span>)}
        {cells.map((day, at) => {
          const key = dayKey(day)
          const band = shown.has(key)
          const edge = band && (at % 7 === 0 || !shown.has(dayKey(day.subtract(1, 'day')))) ? 'rounded-l-md' : ''
          const end = band && (at % 7 === 6 || !shown.has(dayKey(day.add(1, 'day')))) ? 'rounded-r-md' : ''
          return (
            <button key={key} type="button" data-own-focus="" data-cal-mini-day={key} aria-label={day.format('dddd D MMMM')} aria-current={key === now ? 'date' : undefined} onClick={() => onPick(day)}
              className={`group/mini flex h-8 items-center justify-center text-control tabular-nums outline-none ${band ? `bg-accent ${edge} ${end}` : ''}`}>
              <span className={`flex size-7 items-center justify-center rounded-md transition-colors duration-150 group-focus-visible/mini:ring-2 group-focus-visible/mini:ring-ring motion-reduce:transition-none ${key === now ? 'bg-[var(--tt-color-text-red)] font-semibold text-white' : day.month() !== month.month() ? 'text-muted-foreground group-hover/mini:bg-foreground/8' : `text-foreground group-hover/mini:bg-foreground/8 ${band ? 'font-medium' : ''}`}`}>
                {day.date()}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}


/**
 * Upcoming, the next seven days, at the foot of the left panel: each day's events and
 * timed tasks, a colour dot, the name, then its time and calendar. Today
 * leaves out what is over, and says so when nothing is left. A row clicked
 * opens it in the popover a new one is written in, tied to the row.
 */
function Upcoming({ tasks, name, onEvent, onTask }: { tasks: Task[]; name: (one: Shown) => string; onEvent: (one: Shown, at: HTMLElement) => void; onTask: (task: Task, at: HTMLElement) => void }): React.JSX.Element {
  const now = useMinute()
  const from = dayjs(now).startOf('day')
  const to = from.add(7, 'day')
  const layers = useLayers(from.toDate(), to.toDate())
  const own = useEvents(from.toISOString(), to.toISOString())
  const list: Shown[] = [...own.filter((one) => layers.shown(one.calendarId)).map((one) => ({ ...one, color: colorFor(one, layers.colorOf(one.calendarId)) })), ...macShown(layers.macEvents)]
  type Row = { key: string; start: number; color: string; title: string; said: string; one?: Shown; task?: Task }
  const daysAhead = Array.from({ length: 7 }, (_, n) => from.add(n, 'day')).map((day, n) => {
    const key = dayKey(day)
    const rows: Row[] = [
      ...allDayOn(list, key).map((one) => ({ key: one.key, start: -1, color: one.color, title: one.title || 'New event', said: `All day · ${name(one)}`, one })),
      ...list.filter((one) => !one.allDay && dayKey(one.start) === key && (n > 0 || dayjs(one.end).isAfter(now))).map((one) => ({ key: one.key, start: dayjs(one.start).valueOf(), color: one.color, title: one.title || 'New event', said: `${timeSpan(one.start, one.end)} · ${name(one)}`, one })),
      ...tasks.filter((task) => timed(task) && dayKey(task.dueAt!) === key && (n > 0 || dayjs(task.dueAt!).add(task.estimate ?? USUAL, 'minute').isAfter(now))).map((task) => ({
        key: task.id, start: dayjs(task.dueAt!).valueOf(), color: task.priority && task.priority < 4 ? tickOf(task) : ACCENT, title: taskName(task.title).text,
        said: `${task.estimate ? timeSpan(task.dueAt!, dayjs(task.dueAt!).add(task.estimate, 'minute').toISOString()) : hm(task.dueAt!)} · Task`, task
      }))
    ].sort((a, b) => a.start - b.start)
    const label = n === 0 ? `Today, ${day.format('ddd D')}` : n === 1 ? `Tomorrow, ${day.format('ddd D')}` : day.format('ddd D')
    return { key, label, rows, n }
  }).filter((day) => day.n === 0 || day.rows.length > 0)
  // What is on now or next, with how long until it starts (or ends).
  const next = list.filter((one) => !one.allDay && !one.cancelled && dayjs(one.end).isAfter(now)).sort((a, b) => dayjs(a.start).valueOf() - dayjs(b.start).valueOf())[0]
  const until = next ? dayjs(next.start).diff(now, 'minute') : 0
  // Its own reads (the week ahead's events, your calendars): its page waits for them, never a day at a time.
  useReading(!layers.ready || unloaded(own))
  const count = daysAhead.reduce((sum, day) => sum + day.rows.length, 0)
  const island = useFold('calendar.upcoming', { total: count })
  // Nothing coming: no heading over an empty box, and no room taken.
  if (!count && !next) return <></>
  return (
    <>
    {/* What is on now or next, when there is one; nothing to say when there is not: Upcoming says it. */}
    {next && (
    <section data-cal-next-up className="flex flex-col gap-1.5">
      {(
        <button type="button" data-cal-next-row={next.key} onClick={(event) => onEvent(next, event.currentTarget)}
          className="flex items-start gap-2.5 rounded-lg border bg-background px-3 py-2.5 text-left outline-none transition-colors duration-150 hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none">
          <span aria-hidden className="mt-[0.4118rem] size-2 shrink-0 rounded-[2px]" style={{ background: next.color }} />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-control font-medium" style={{ color: 'var(--tt-color-text-red)' }}>{until <= 0 ? `On now, ${lengthSaid(Math.max(1, dayjs(next.end).diff(now, 'minute')))} left` : `In ${lengthSaid(until)}`}</span>
            <span dir="auto" className="truncate text-body font-semibold text-foreground">{next.title || 'New event'}</span>
            <span className="truncate text-control text-(--mf-muted-strong) tabular-nums">{dayjs(next.start).isSame(now, 'day') ? '' : `${dayjs(next.start).format('ddd D')} · `}{timeSpan(next.start, next.end)}</span>
          </span>
        </button>
      )}
    </section>
    )}
    {/* The next seven days, as an Inbox island: icon, name, how many, fold. */}
    <section data-cal-upcoming>
    <IslandBox name="Upcoming" island={island} shown={count} icon={<CalendarClock aria-hidden className="size-4 shrink-0 text-muted-foreground" />}>
      <div className="flex flex-col gap-2 py-1">
      {daysAhead.map((day) => (
        <div key={day.key} data-cal-upcoming-day={day.key} className="flex flex-col">
          <h3 className="px-2 py-0.5 text-control font-medium text-muted-foreground">{day.label}</h3>
          {!day.rows.length && <p className="px-2 py-1 text-body text-foreground/85">Nothing more today</p>}
          {day.rows.map((row) => (
            <Tip key={row.key} label={`${row.title} ${row.said}`}>
            <EventLine data-cal-upcoming-row={row.key} color={row.color} title={row.title} said={row.said} task={!!row.task}
              onClick={(event) => row.one ? onEvent(row.one, event.currentTarget) : row.task && onTask(row.task, event.currentTarget)} />
            </Tip>
          ))}
        </div>
      ))}
      </div>
    </IslandBox>
    </section>
    </>
  )
}

/**
 * Where your time went: the week shown, its timed events up to now, as hours by calendar, longest first. One line on
 * top says the point ("Most went to Work: 12 h of 20 h"); each calendar is a row of its colour, its name, a bar as long
 * as its share of the week's hours, and its hours and share in words. All-day events and cancelled ones count no time.
 */
function TimeWent({ events, week, name }: { events: Shown[]; week: Dayjs; name: (one: Shown) => string }): React.JSX.Element | null {
  const now = useMinute()
  const from = week.valueOf()
  const to = Math.min(week.add(7, 'day').valueOf(), now.getTime())
  const by = new Map<string, { name: string; color: string; minutes: number }>()
  for (const one of events) {
    if (one.allDay || one.cancelled) continue
    const start = Math.max(from, dayjs(one.start).valueOf())
    const end = Math.min(to, dayjs(one.end).valueOf())
    if (end <= start) continue
    const named = name(one)
    const was = by.get(named) ?? { name: named, color: one.color, minutes: 0 }
    by.set(named, { ...was, minutes: was.minutes + (end - start) / 60_000 })
  }
  const rows = [...by.values()].map((one) => ({ ...one, minutes: Math.round(one.minutes) })).filter((one) => one.minutes > 0).sort((a, b) => b.minutes - a.minutes)
  const total = rows.reduce((sum, one) => sum + one.minutes, 0)
  const island = useFold('calendar.time-went', { total: rows.length })
  if (!total) return null
  const top = rows[0]
  const share = (minutes: number): number => Math.round((minutes / total) * 100)
  const thisWeek = week.isSame(dayjs(), 'week')
  return (
    <section data-cal-time-went>
      <IslandBox name="Where your time went" island={island} shown={rows.length} unit={['calendar', 'calendars']} icon={<Hourglass aria-hidden className="size-4 shrink-0 text-muted-foreground" />}>
        <div className="flex flex-col gap-1.5 px-2 py-1.5">
          {/* The point first, in words: on its own line, the body's size. */}
          <p data-cal-time-point className="text-body text-foreground"><Fades>
            {rows.length === 1 ? `All of ${thisWeek ? 'this week so far' : 'that week'} went to ${top.name}: ${lengthSaid(top.minutes)}.` : `Most of ${thisWeek ? 'this week so far' : 'that week'} went to ${top.name}: ${lengthSaid(top.minutes)} of ${lengthSaid(total)}.`}
          </Fades></p>
          <ul className="flex flex-col gap-1">
            {rows.map((one) => (
              <li key={one.name} data-cal-time-row={one.name} className="flex flex-col gap-0.5">
                <span className="flex items-baseline gap-2 text-control">
                  <span aria-hidden className="size-2 shrink-0 self-center rounded-[2px]" style={{ background: one.color }} />
                  <span className="min-w-0 flex-1 truncate text-foreground">{one.name}</span>
                  <span className="shrink-0 text-muted-foreground tabular-nums"><Fades>{`${lengthSaid(one.minutes)}, ${share(one.minutes)}%`}</Fades></span>
                </span>
                {/* Its share of the week's hours, as long as the share: the longest reaches furthest. */}
                <span aria-hidden className="ml-4 h-1 rounded-full bg-muted">
                  <span className="block h-full rounded-full transition-[width] duration-300 ease-in-out motion-reduce:transition-none" style={{ width: `${share(one.minutes)}%`, background: one.color }} />
                </span>
              </li>
            ))}
          </ul>
        </div>
      </IslandBox>
    </section>
  )
}

/** A block's place across its column: its lane's share, a hair apart from the next. */
const laneBox = (lane: Lane): React.CSSProperties => {
  const width = 100 / lane.of
  return { left: `calc(${lane.lane * width}% + ${lane.lane ? 1 : 3}px)`, width: `calc(${width}% - ${(lane.of === 1 ? 7 : lane.lane ? 3 : 4) + (lane.room ?? 0)}px)` }
}

/** A block's place across its column: its lane, of how many, and the room kept clear on its right for a "+N" beside it. */
export type Lane = { lane: number; of: number; room?: number }
/** The room a "+N" takes beside a block that has its column alone: the chip never lies over the block's name. */
const MORE_ROOM = 30

/**
 * Lanes past the most a column can show readably: the first few keep theirs
 * (a cluster narrowed to `most`), the rest leave the grid and one "+N" stands
 * in the last lane at the first of them. The one being carried always shows.
 */
function crowd(placed: Map<string, { lane: number; of: number; cluster?: number }>, spans: { id: string; start: number }[], most: number, carried?: string): { get: (id: string) => Lane | undefined; more: { start: number; count: number; lane: Lane }[] } {
  const shown = new Map<string, Lane>()
  const more = new Map<number, { start: number; count: number; lane: Lane }>()
  for (const span of spans) {
    const at = placed.get(span.id)!
    if (at.of <= most) shown.set(span.id, at)
    // A column with room for one keeps the first, narrowed so its "+N" sits beside it, never over its name.
    else if (at.lane < Math.max(1, most - 1) || span.id === carried) shown.set(span.id, { lane: Math.min(at.lane, Math.max(0, most - 1)), of: most, ...(most === 1 ? { room: MORE_ROOM } : {}) })
    else {
      const was = more.get(at.cluster!) ?? { start: span.start, count: 0, lane: { lane: most - 1, of: most } }
      more.set(at.cluster!, { ...was, start: Math.min(was.start, span.start), count: was.count + 1 })
    }
  }
  return { get: (id) => shown.get(id), more: [...more.values()] }
}

/** Timed tasks side by side where they overlap: each its lane, how many lanes its cluster has, and which cluster. */
function lanes(list: { id: string; start: number; end: number }[]): Map<string, { lane: number; of: number; cluster: number }> {
  const out = new Map<string, { lane: number; of: number; cluster: number }>()
  const sorted = [...list].sort((a, b) => a.start - b.start || b.end - a.end)
  let cluster: { id: string; lane: number }[] = []
  let ends: number[] = []
  let reach = -1
  let group = 0
  const close = (): void => { for (const one of cluster) out.set(one.id, { lane: one.lane, of: ends.length, cluster: group }); group++ }
  for (const one of sorted) {
    if (one.start >= reach) (close(), (cluster = []), (ends = []))
    let lane = ends.findIndex((end) => end <= one.start)
    if (lane < 0) lane = ends.push(one.end) - 1
    else ends[lane] = one.end
    cluster.push({ id: one.id, lane })
    reach = Math.max(reach, one.end)
  }
  close()
  return out
}

/**
 * A level of the Calendar that is not in front (unseen ahead of a pinch, or on its way out) is drawn once and left as
 * it is: drawn again with every change to the page, it doubled the work in the very frames the level changes in.
 */
const Kept = memo(function Kept({ children }: { still: boolean; /** Which level it is: another one is drawn afresh. */ of: string; children: React.ReactNode }): React.JSX.Element {
  return <>{children}</>
}, (was, now) => now.still && was.of === now.of)

/** Rows a day's all-day lane shows, whole, before the last becomes "+N more" (its height below is these rows exactly). */
const ALLDAY_ROWS = 5

/** The day or the week by the hour: an untimed line on top, then the hours with the tasks at theirs. */
function Grid({ days, wide, startTop, tasks, taskBars, marks, study, goals, onHead, onPoint, calendars, menuAt, ...props }: { /** Tasks over days, bars in the all-day lane. */ taskBars: TaskShown[]; /** A day's own right-click lines, on its empty part: `timed` at the hour pointed at, otherwise for the whole day. */ menuAt: (day: string, timed: boolean) => RowItem[]; days: Dayjs[]; /** The pane's width, for the blocks a day fits side by side to be right from the first draw. */ wide: number; /** The hours it opens on, when it comes in beside another level showing them. */ startTop?: number; tasks: Task[]; /** Captures, drawn as marks at the minute each was caught. */ marks?: CaptureMeta[]; /** The study plan, a day's chips in the all-day lane. */ study: Map<string, StudyDay>; /** Goals on their due days, a mark each in the all-day lane. */ goals: Map<string, Item[]>; onHead: (day: Dayjs) => void; onPoint: (at: Spot | null) => void; calendars: { id: string; name: string; color: string }[] } & BlockProps): React.JSX.Element {
  const { carry, start, draft, draftColor, onAdd, onPickDay, events, onEvent, onCarryEvent, onOpen, taskNow } = props
  // The all-day lane folds to one line with its chevron, and stays so.
  const [folded, setFolded] = useState(() => stored('vigil.calendar.allday', 'open', ['open', 'folded'] as const) === 'folded')
  // Folded or opened by a key, its chevron is simply turned, as the lane is simply folded (nothing moves by a key).
  const [foldKeyed, setFoldKeyed] = useState(false)
  const fold = (): void => (setFoldKeyed(byKeys()), chime(folded ? 'on' : 'off'), store('vigil.calendar.allday', folded ? 'open' : 'folded'), setFolded(!folded))
  const zone = useSecondZone()
  const now = useMinute()
  const scroller = useRef<HTMLDivElement>(null)
  // g g and G: the day's first hour and its last, gliding.
  useScrollEnds(scroller)
  // More in the all-day lane than it shows: its foot fades until scrolled to the end, so the rest is never just missing.
  const lane = useRef<HTMLDivElement>(null)
  const [below, setBelow] = useState(false)
  const laneFade = (): void => { const el = lane.current; if (el) setBelow(el.scrollHeight - el.scrollTop - el.clientHeight > 2) }
  useLayoutEffect(() => {
    const el = lane.current
    if (!el) return
    // Told as the watch starts, once the frame is laid out and before it is painted: asked here, after every draw, the
    // whole Calendar was laid out in the middle of each (25 to 39 ms of the D key, 23 Dec).
    const watch = new ResizeObserver(() => flushSync(laneFade))
    watch.observe(el)
    for (const child of el.children) watch.observe(child)
    return () => watch.disconnect()
  })
  // How many blocks fit side by side in a day and still say their names: one for every 64px of its column, one to six.
  const fitIn = (width: number): number => Math.max(1, Math.min(6, Math.floor((width - 64) / days.length / 64)))
  const [most, setMost] = useState(() => (Number.isFinite(wide) ? fitIn(wide) : 3))
  useBeforePaint(() => [scroller.current], () => scroller.current && setMost(fitIn(scroller.current.clientWidth)), [days.length])
  // Opened near the working day: an hour before now, or at eight.
  useLayoutEffect(() => {
    const el = scroller.current
    if (el) el.scrollTop = startTop ?? Math.max(0, (dayjs().isSame(days[0], 'week') ? new Date().getHours() - 1 : 8) * HOUR - 8)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const keys = days.map(dayKey)
  // Stepping a week or a day on by a click, the days come in from the side they lie on,
  // so the step reads as going forward or back. Only the fade under Reduce motion; by
  // ← or → (done many times in a row) and with Motion off, the new days are simply there.
  const grid = useRef<HTMLDivElement>(null)
  const shownFirst = useRef(keys[0])
  useLayoutEffect(() => {
    const was = shownFirst.current
    shownFirst.current = keys[0]
    if (was === keys[0] || !grid.current || byKeys() || document.documentElement.dataset.motion === 'off') return
    const way = keys[0] > was ? 1 : -1
    const calm = still()
    for (const el of grid.current.querySelectorAll<HTMLElement>('[data-cal-col], [data-cal-head], [data-cal-allday-lane] > div'))
      el.animate(calm ? [{ opacity: 0.4 }, { opacity: 1 }] : [{ opacity: 0.35, transform: `translateX(${way * 18}px)` }, { opacity: 1, transform: 'none' }], { duration: calm ? 160 : 220, easing: EASING })
  }, [keys[0]]) // eslint-disable-line react-hooks/exhaustive-deps
  const untimed = useMemo(() => {
    const map = new Map<string, { task: Task; due: boolean }[]>()
    // As the month has them (lib/calendar.ts byDay): a subtask beside its own task rides on its task's line.
    const stands = standsIn(tasks, { held: true })
    for (const task of tasks) {
      if (task.status !== 'open' || !stands(task)) continue
      if (task.dueAt && task.allDay) (map.get(dayKey(task.dueAt)) ?? map.set(dayKey(task.dueAt), []).get(dayKey(task.dueAt))!).push({ task, due: false })
      if (task.deadline && (!task.dueAt || dayKey(task.deadline) !== dayKey(task.dueAt))) (map.get(dayKey(task.deadline)) ?? map.set(dayKey(task.deadline), []).get(dayKey(task.deadline))!).push({ task, due: true })
    }
    for (const [key, list] of map) {
      const tops = new Set(topsOf(list.map((one) => one.task)))
      map.set(key, list.filter((one) => tops.has(one.task)))
    }
    return map
  }, [tasks])
  const kids = useKidCounts(tasks)
  const hours = Array.from({ length: 24 }, (_, hour) => hour)
  // Focus time on each task, for its "planned · did"; and what is late, for a late day's right click.
  const did = useFocusOn(keys[0], keys[keys.length - 1])
  const late = lateOnes(tasks)
  const cols = `${gutterOf(zone)} repeat(${days.length}, minmax(0, 1fr))`
  const todayKey = dayKey(now)
  const showsToday = keys.includes(todayKey)
  const nowMinute = now.getHours() * 60 + now.getMinutes()
  return (
    // The last day keeps the page's own inset from the card's right edge, as the hours' gutter does on the left: Sunday's
    // column ran flush to the edge with its chips against it.
    <div ref={grid} data-cal-grid className="flex min-h-0 flex-1 flex-col pr-3">
      {/* The day names and the untimed line stay put while the hours scroll, and while a pinch grows them (cal-pinch.ts). */}
      <div data-cal-names className="grid shrink-0 border-b" style={{ gridTemplateColumns: cols }}>
        {zone ? <ZoneHeads zone={zone} day={keys[0]} /> : <span data-cal-zone-here className="self-center pr-2 text-right text-meta font-medium text-muted-foreground">{zoneShort(Intl.DateTimeFormat().resolvedOptions().timeZone, dayjs(keys[0]).hour(12).toDate())}</span>}
        {days.map((day) => {
          const key = dayKey(day)
          return (
            <RowMenu key={key} items={() => lateItems(late.filter((task) => dayKey(task.dueAt ?? task.deadline!) === key))}>
            <button type="button" data-cal-head={key} data-cal-today={key === todayKey || undefined} data-cal-late={late.some((task) => dayKey(task.dueAt ?? task.deadline!) === key) || undefined} onClick={() => (chime('open'), onHead(day))} aria-label={`Open ${day.format('dddd D MMMM')}`}
              className={`@container/head-day flex h-11 min-w-0 items-center gap-1.5 overflow-hidden border-l border-border/60 px-1 text-body @[4.5rem]/head-day:px-2.5 transition-colors duration-150 hover:bg-accent/60 motion-reduce:transition-none ${days.length === 1 ? 'justify-center' : ''} ${weekend(day) ? MUTED_DAY : ''}`}>
              {/* A narrow column keeps the date whole and says the day in two letters; narrower still, the date alone. */}
              <span className="hidden shrink-0 text-muted-foreground @[4.25rem]/head-day:inline"><span className="@[5.5rem]/head-day:hidden">{day.format('dd')}</span><span className="hidden @[5.5rem]/head-day:inline">{day.format('ddd')}</span></span>
              <span className={`flex h-6 min-w-6 shrink-0 items-center justify-center rounded-md px-1 tabular-nums ${key === todayKey ? 'bg-[var(--tt-color-text-red)] font-semibold text-white' : 'font-semibold text-foreground'}`}>{day.date()}</span>
            </button>
            </RowMenu>
          )
        })}
        {/* The all-day lane: whole-day events across the days they cover, then each day's untimed tasks. */}
        {/* data-cal-allday-head: the lane's own head, on the lane's paper (main.css). */}
        <span data-cal-allday-head className="flex flex-col items-end gap-0.5 border-t border-border/60 pt-1.5 pr-2">
          <span className="text-meta font-medium whitespace-nowrap text-muted-foreground">All-day</span>
          <Tip label={folded ? 'Show the whole lane' : 'Fold the lane to one line'}>
            <button type="button" data-cal-allday-fold aria-expanded={!folded} aria-label={folded ? 'Show the whole all-day lane' : 'Fold the all-day lane'} onClick={fold}
              className="flex size-6 items-center justify-center rounded-md text-foreground/70 outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
              <ChevronDown className={`size-3.5 ${foldKeyed ? '' : 'transition-transform duration-150 motion-reduce:transition-none'} ${folded ? '-rotate-90' : ''}`} />
            </button>
          </Tip>
        </span>
        <div data-cal-allday-lane data-folded={folded || undefined} className="relative" style={{ gridColumn: `2 / span ${days.length}` }}>
          <div className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
            {keys.map((key, at) => {
              const over = carry?.kind === 'move' && carry.to?.minute === null && carry.to.day === key
              return (
                // A click picks the day; a double-click starts an all-day event there, as on a month's day.
                <RowMenu key={key} items={() => menuAt(key, false)}>
                <div data-cal-allday={key}
                  onClick={(event) => event.target === event.currentTarget && onPickDay(key)}
                  onDoubleClick={(event) => event.target === event.currentTarget && onAdd({ day: key, minute: null, length: 0, kind: 'event' })}
                  className={`cursor-pointer border-t border-l border-border/60 ${over ? 'bg-accent' : weekend(days[at]) ? MUTED_DAY : ''}`} />
                </RowMenu>
              )
            })}
          </div>
          {/* Each row as tall as a chip (h-6, which grows with the app's text size): rows fixed at 24px held 26px chips
              once the text was larger, each one spilling into the next and the last cut off at the lane's foot (3 Dec). */}
          {/* Never more than a share of the window's height: at 560 by 400 a full lane left the hours one strip under
              it, with no empty hour in sight to add on (26 Nov). What does not fit scrolls under its fading foot. */}
          <div ref={lane} onScroll={laneFade} className={`pointer-events-none relative grid min-h-8 gap-x-1 gap-y-[0.1765rem] overflow-y-auto py-[0.1765rem] pl-[0.1765rem] ${days.length === 1 ? 'pr-10' : 'pr-[0.1765rem]'} ${folded ? 'max-h-8 overflow-hidden' : days.length === 1 ? 'max-h-[min(calc(var(--spacing)*60+33px),30vh)]' : 'max-h-[min(calc(var(--spacing)*30+18px),22vh)]'} ${below && !folded ? '[mask-image:linear-gradient(to_bottom,#000_calc(100%-16px),transparent)]' : ''}`}
            style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))`, gridAutoFlow: 'row dense', gridAutoRows: 'calc(var(--spacing) * 6)' }}>
            {/* Bars over more than one day first, so they keep the top rows; a one-day event joins its day's list below. */}
            {events.filter((one) => one.allDay && manyDays(one) && dayKey(one.start) <= keys[keys.length - 1] && dayKey(dayjs(one.end).subtract(1, 'minute')) >= keys[0]).map((one) => {
              const from = Math.max(0, keys.indexOf(dayKey(one.start)) < 0 ? 0 : keys.indexOf(dayKey(one.start)))
              const lastKey = dayKey(dayjs(one.end).subtract(1, 'minute'))
              const to = keys.indexOf(lastKey) < 0 ? keys.length - 1 : keys.indexOf(lastKey)
              return <EventChip key={one.key} one={one} day={keys[from]} calendars={calendars} span={{ gridColumn: `${from + 1} / ${to + 2}`, pointerEvents: 'auto' }} onOpen={onEvent} onNote={onOpen}
                onCarry={onCarryEvent} ends={{ start: dayKey(one.start) >= keys[0], end: lastKey <= keys[keys.length - 1] }} />
            })}
            {/* Tasks over days, under the events' bars, in the strip's look (TaskBar). */}
            {taskBars.filter((one) => dayKey(one.start) <= keys[keys.length - 1] && firstLast(one)[1] >= keys[0]).map((one) => {
              const [first, lastKey] = firstLast(one)
              const from = Math.max(0, keys.indexOf(first))
              const to = keys.indexOf(lastKey) < 0 ? keys.length - 1 : keys.indexOf(lastKey)
              return <TaskBar key={one.key} one={one} day={keys[from]} span={{ gridColumn: `${from + 1} / ${to + 2}`, pointerEvents: 'auto' }} named ends={{ start: first >= keys[0], end: lastKey <= keys[keys.length - 1] }}
                onOpen={props.onPick} onCarry={onCarryEvent} menu={() => taskMenu(one.task, { open: () => props.onPick(one.task.id), now: taskNow })} />
            })}
            {/* The study plan: each day's reviews and the book you finish then, in the lane before its tasks. */}
            {/* Goals on their due days, a mark each before the study plan (never a bar). */}
            {keys.flatMap((key, at) => goalChips(goals.get(key), { gridColumn: at + 1 }, key))}
            {keys.flatMap((key, at) => studyChips(study.get(key), { gridColumn: at + 1 }, key))}
            {keys.flatMap((key, at) => {
              // A Mac calendar's way with a crowded day: a few rows, then "+N more", which opens the day's own page with its whole
              // list. The day's one-day events count as rows too: 15 of them once ran past the lane, the last cut in half.
              const own = events.filter((one) => one.allDay && !manyDays(one) && dayKey(one.start) === key)
              const all = [...own.map((one) => ({ one })), ...(untimed.get(key) ?? [])]
              // The lane shows ALLDAY_ROWS whole rows; bars over many days and the study chips on this day take theirs first,
              // so "+N more" always lands in sight.
              const taken = [...events.filter((one) => one.allDay && manyDays(one)), ...taskBars].filter((one) => dayKey(one.start) <= key && dayKey(dayjs(one.end).subtract(1, 'minute')) >= key).length + studyChips(study.get(key)).length + (goals.get(key)?.length ?? 0)
              // One day has the room a week shares: up to ten rows before "+N more" (a crowded day opened from a week's "+N more"),
              // in a lane twice as tall (276px), so no row is cut.
              const cap = Math.max(2, (days.length === 1 ? 10 : ALLDAY_ROWS) - taken)
              const shown = all.length > cap ? all.slice(0, cap - 1) : all
              const more = all.length - shown.length
              return [
              ...shown.map((item) => 'one' in item
                ? <EventChip key={item.one.key} one={item.one} day={key} calendars={calendars} span={{ gridColumn: at + 1, pointerEvents: 'auto' }} onOpen={onEvent} onNote={onOpen} onCarry={onCarryEvent} ends={{ start: true, end: true }} />
                : <div key={`${item.due ? 'due' : 'on'}:${item.task.id}`} className="pointer-events-auto grid min-w-0" style={{ gridColumn: at + 1 }}><Untimed task={item.task} due={item.due} kids={kids.get(item.task.id)} {...props} /></div>
              ),
              ...(more ? [
                <button key={`more:${key}`} type="button" data-cal-allday-more={key} aria-label={`Open ${dayjs(key).format('dddd D MMMM')}: ${plural(all.length, 'thing')} all day`}
                  // Events hidden in a week: the Calendar's own Day view, where they all have room. Already one day, or only
                  // to-dos hidden: the day's own page with its whole list.
                  onClick={() => (chime('open'), days.length > 1 && all.slice(shown.length).some((item) => 'one' in item) ? onHead(dayjs(key)) : onOpen?.('day', key))}
                  className="pointer-events-auto min-w-0 cursor-pointer truncate rounded-[5px] px-1.5 text-left text-xs leading-6 whitespace-nowrap text-muted-foreground tabular-nums hover:bg-accent hover:text-foreground" style={{ gridColumn: at + 1 }}>
                  +{num(more)} more
                </button>
              ] : []),
              // The draft of a whole day, or of days (dragged across in Month, or "mon to wed" typed): across them, as a bar over several days is.
              ...(draft && draft.minute === null && (draft.day === key || (at === 0 && draft.day < key && (draft.until ?? '') >= key)) ? [<DraftMark key={`new:${key}`} shape="chip" kind={draft.kind} color={draftColor} at={placeKey(draft)}
                style={{ gridColumn: draft.until ? `${at + 1} / ${(keys.indexOf(draft.until) < 0 ? keys.length - 1 : keys.indexOf(draft.until)) + 2}` : at + 1 }} />] : [])
            ]})}
          </div>
        </div>
      </div>
      {/* The hours grow and shrink with a pinch inside this frame, never over the names above. */}
      <div className="flex min-h-0 flex-1 flex-col overflow-clip">
      <div ref={scroller} data-cal-scroll data-cal-body className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto"
        onPointerMove={(event) => onPoint(spotAt(event.clientX, event.clientY))} onPointerLeave={() => onPoint(null)}>
        <div className="relative grid" style={{ gridTemplateColumns: cols, height: HOUR * 24 }}>
          <div className="relative">
            {zone && <ZoneHours zone={zone} day={keys[0]} />}
            {/* An hour the red pill would touch is left out: read in pixels, so at any zoom (at 14:47 it stood on “15:00”). */}
            {hours.slice(1).filter((hour) => !showsToday || Math.abs(hour * 60 - nowMinute) * (HOUR / 60) >= 20).map((hour) => (
              <span key={hour} data-cal-hour={hour} className="absolute right-2 -translate-y-1/2 text-meta text-muted-foreground tabular-nums" style={{ top: hour * HOUR }}>
                {hm(dayjs().hour(hour).minute(0).toDate())}
              </span>
            ))}
            {/* Now, in a small red pill on the hours. */}
            {/* Centred on the line, but never above the first hour's top, where the all-day lane would cut it (just after midnight). */}
            {showsToday && <span data-cal-now-pill className="absolute right-1 z-10 -translate-y-1/2 rounded-[5px] px-1.5 py-px text-meta font-semibold text-white tabular-nums" style={{ top: `max(${(nowMinute / 60) * HOUR}px, 0.75rem)`, background: RED }}>{hm(now)}</span>}
          </div>
          {/* Now, as a thin line across the week; strong on today's own column. */}
          {showsToday && days.length > 1 && <div aria-hidden className="pointer-events-none absolute right-0 z-[3] h-px opacity-50" style={{ left: gutterOf(zone), top: (nowMinute / 60) * HOUR, background: RED }} />}
          {days.map((day) => {
            const key = dayKey(day)
            const mine = tasks.filter((task) => onGrid(task) && dayKey(task.dueAt!) === key && !(carry && 'task' in carry && carry.task.id === task.id))
            // Captures, when shown, take a lane of their own like a short block, so a name never sits on another's edge.
            // Only what still waits in the Inbox: a capture already made into a task or a note is shown as that, where it went.
            const caught = (marks ?? []).filter((one) => one.status === 'open' && dayKey(one.capturedAt) === key)
            const spans: { id: string; task?: Task; one?: Shown; capture?: CaptureMeta; start: number; end: number }[] = [
              ...mine.map((task) => ({ id: task.id, task, start: minuteOf(task.dueAt!), end: minuteOf(task.dueAt!) + Math.max(SNAP, task.estimate ?? USUAL) })),
              ...eventSpans(events, key),
              ...caught.map((one) => ({ id: `capture:${one.id}`, capture: one, start: minuteOf(one.capturedAt), end: minuteOf(one.capturedAt) + CAUGHT }))
            ]
            // The one being carried or stretched, drawn where it would land.
            const moving = carry?.kind === 'move' && carry.to?.minute != null && carry.to.day === key ? { task: carry.task, start: carry.to.minute, length: carry.length }
              : carry?.kind === 'resize' && carry.day === key ? { task: carry.task, start: carry.start, length: carry.length } : null
            if (moving) spans.push({ id: moving.task.id, task: moving.task, start: moving.start, end: moving.start + moving.length })
            const placed = crowd(lanes(spans), spans, most, moving?.task.id)
            const drawing = carry?.kind === 'new' && carry.day === key ? { start: Math.min(carry.from, carry.to), length: Math.max(SNAP, Math.abs(carry.to - carry.from)) } : null
            return (
              <RowMenu key={key} items={() => menuAt(key, true)}>
              <div data-cal-col={key} data-weekend={weekend(day) || undefined}
                onPointerDown={(event) => {
                  if (event.target !== event.currentTarget) return
                  const from = snap(((event.clientY - event.currentTarget.getBoundingClientRect().top) / HOUR) * 60, SNAP)
                  // A press dragged across the hours draws a slot that long; a click picks the day.
                  start(event, () => ({ kind: 'new', day: key, from, to: from + SNAP }), () => onPickDay(key))
                }}
                // A double-click makes an event there, an hour long from the half hour pointed at, as a drag across makes one as long as it was drawn.
                onDoubleClick={(event) => {
                  if (event.target !== event.currentTarget) return
                  const from = Math.floor(((event.clientY - event.currentTarget.getBoundingClientRect().top) / HOUR) * 2) * 30
                  onAdd({ day: key, minute: from, length: 60, kind: 'event' })
                }}
                className={`relative cursor-cell touch-none border-l border-border/60 ${weekend(day) ? MUTED_DAY : ''}`}
                style={{ backgroundImage: `repeating-linear-gradient(to bottom, color-mix(in oklab, var(--border) 75%, transparent) 0 1px, transparent 1px ${HOUR}px)` }}>
                {/* A crowded hour: as many side by side as stay readable, then "+N more", which opens the day's own page with its whole list. */}
                {placed.more.map((more) => (
                  <button key={`more:${more.start}`} type="button" data-cal-crowd-more={key} aria-label={`Open ${dayjs(key).format('dddd D MMMM')}: ${num(more.count)} more at ${hm(atMinute(key, more.start))}`}
                    onPointerDown={(event) => event.stopPropagation()} onClick={() => (chime('open'), days.length > 1 ? onHead(dayjs(key)) : onOpen?.('day', key))}
                    className="absolute z-[3] flex h-5 items-center justify-center rounded-[5px] bg-accent px-1 text-meta font-semibold whitespace-nowrap text-foreground tabular-nums outline-none transition-[scale,background-color] duration-150 hover:bg-accent/70 focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97] motion-reduce:transition-none"
                    style={{ top: (more.start / 60) * HOUR + 1, ...(more.lane.of === 1 ? { right: 2, width: MORE_ROOM - 3 } : laneBox(more.lane)) }}>
                    +{num(more.count)}
                  </button>
                ))}
                {spans.filter((span) => placed.get(span.id)).map((span) => span.capture ? (
                  <CaptureMark key={span.id} one={span.capture} at={span.start} lane={placed.get(span.id)!} onOpen={props.onOpen} />
                ) : span.one ? (
                  <EventBlock key={span.id} one={span.one} day={key} at={span.start} length={span.end - span.start} lane={placed.get(span.id)!} calendars={calendars} onOpen={onEvent} onNote={onOpen} />
                ) : (
                  <Block key={span.id} task={span.task!} day={key} at={span.start} length={span.end - span.start} lane={placed.get(span.id)!}
                    lifted={moving?.task.id === span.id} did={did(span.task!)} {...props} />
                ))}
                {/* Where the task carried would land: an outline at the slot, the block lifted a little off it. */}
                {moving && carry?.kind === 'move' && <div data-cal-ghost aria-hidden className="pointer-events-none absolute z-[25] rounded-[6px] outline-2 outline-dashed" style={{ top: (moving.start / 60) * HOUR + 1, height: Math.max(20, (moving.length / 60) * HOUR - 2), ...laneBox(placed.get(moving.task.id)!), outlineColor: ACCENT }} />}
                {drawing && <div data-cal-drawing className="pointer-events-none absolute inset-x-1 rounded-[6px] border-2 border-[var(--tt-brand-color-400)] bg-[color-mix(in_oklab,var(--tt-brand-color-400)_18%,transparent)]" style={{ top: (drawing.start / 60) * HOUR, height: (drawing.length / 60) * HOUR }} />}
                {/* The popover is tied to it wherever it is drawn (cal-add.tsx, AddPopover's one anchor). */}
                {draft && draft.minute !== null && draft.day === key && (
                  <DraftMark shape="block" kind={draft.kind} color={draftColor} at={placeKey(draft)} time={draft.length >= 45 ? timeSpan(atMinute(key, draft.minute), atMinute(key, draft.minute + draft.length)) : undefined}
                    style={{ top: (draft.minute / 60) * HOUR + 1, height: Math.max(22, (draft.length / 60) * HOUR - 2) }} />
                )}
                {key === todayKey && <SessionGhost focus={taskNow.focus} tasks={tasks} now={now} next={spans.filter((one) => one.id !== taskNow.focus?.taskId).map((one) => ({ start: one.start, name: one.task ? taskName(one.task.title).text : one.one?.title ?? '' }))} />}
                {key === todayKey && (
                  <div data-cal-now aria-label={`Now, ${clock(now.toISOString())}`} className="pointer-events-none absolute inset-x-0 z-10" style={{ top: (nowMinute / 60) * HOUR }}>
                    <span className="absolute -top-1 -left-1 size-2 rounded-full shrink-0" style={{ background: RED }} />
                    <span className="absolute inset-x-0 -top-px h-0.5" style={{ background: RED }} />
                  </div>
                )}
              </div>
              </RowMenu>
            )
          })}
        </div>
      </div>
      </div>
    </div>
  )
}

/** How long a capture's pill counts for in its lane: as tall as the shortest block, so its words fit. */
const CAUGHT = 22

/**
 * A capture at the minute it was caught: a small pill in its kind's colour
 * with its words, in a lane of its own beside whatever else is at that time.
 * Clicked, it opens. A private one says so, never its words.
 */
function CaptureMark({ one, at, lane, onOpen }: { one: CaptureMeta; at: number; lane: Lane; onOpen?: (type: string, id: string) => void }): React.JSX.Element {
  const kind = kindOf(one.kind)
  const time = hm(dayjs(one.capturedAt).toDate())
  const words = one.private ? 'A private capture' : splitTags(one.label).text || one.label || 'New note'
  const Icon = kind.icon
  return (
    <Tip label={`Caught at ${time}, still in your Inbox: ${words.slice(0, 60)}`}>
    <button type="button" data-cal-capture={one.id} aria-label={`Captured at ${time}: ${words}`}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={() => (chime('open'), onOpen?.('capture', one.id))}
      className="absolute z-[2] flex h-5 min-w-0 items-center gap-1 overflow-hidden rounded-[5px] px-1.5 text-left text-meta outline-none transition-[scale,filter] duration-150 ease-(--mf-ease) hover:brightness-[0.97] focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97] motion-reduce:transition-none"
      style={{ top: (at / 60) * HOUR + 1, ...laneBox(lane), ...captureTint(kind.tint) }}>
      <Icon aria-hidden className="size-3 shrink-0" />
      <span data-cal-capture-name className="min-w-0 truncate font-medium">{words}</span>
    </button>
    </Tip>
  )
}

/** A capture's pill: its kind's colour as a soft fill and its ink, the same recipe as an event's. */
const captureTint = (color: string): React.CSSProperties => ({
  background: `color-mix(in oklab, ${color} var(--cal-fill), var(--background))`,
  color: `color-mix(in oklab, ${color} var(--cal-ink), var(--foreground))`,
  boxShadow: `inset 0 0 0 1px color-mix(in oklab, ${color} var(--cal-edge), transparent)`
})

const CAUGHT_LINE = 'What waits in the Inbox, when it was caught'
/** What Day and Week show besides tasks and events: captures, as marks at their minute. One choice, so a switch on the bar where Month's ⋯ stands; a menu only on a bar with no room, which holds the panels too. */
function DayShowMenu({ on, onChange, children }: { on: boolean; onChange: (on: boolean) => void; /** The panels, when the bar has no room for their buttons. */ children?: React.ReactNode }): React.JSX.Element {
  if (!children) return (
    <Tip label={CAUGHT_LINE}>
      <Button variant="ghost" size="icon-sm" data-day-captures-switch aria-label={CAUGHT_LINE} aria-pressed={on} className="aria-pressed:bg-accent" onClick={() => onChange(!on)}><Inbox /></Button>
    </Tip>
  )
  return (
    <DropdownMenu modal={false}>
      <Tip label="What the days show">
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" data-day-show aria-label="What the days show"><AliveIcon icon={DotsHorizontalIcon} size={16} /></Button>
        </DropdownMenuTrigger>
      </Tip>
      <DropdownMenuContent align="end" className="w-56 text-control">
        <DropdownMenuLabel>Show</DropdownMenuLabel>
        <DropdownMenuCheckboxItem data-day-captures-switch checked={on} onCheckedChange={onChange} onSelect={(event) => event.preventDefault()}>{CAUGHT_LINE}</DropdownMenuCheckboxItem>
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/**
 * While a session runs, a faint copy of its task from now to the session's
 * real end: its length, the pauses and each +10 min added, so you can see
 * what running on pushes into. Its edge turns warm once it runs into the
 * next thing on the day, and says what.
 */
function SessionGhost({ focus, tasks, now, next }: { focus: ReturnType<typeof useTaskNow>['focus']; tasks: Task[]; now: Date; next: { start: number; name: string }[] }): React.JSX.Element | null {
  if (!focus || focus.kind === 'break' || !focus.plannedMs) return null
  const paused = focus.pausedMs + (focus.pausedAt ? now.getTime() - new Date(focus.pausedAt).getTime() : 0)
  const end = new Date(new Date(focus.startedAt).getTime() + focus.plannedMs + paused)
  const from = now.getHours() * 60 + now.getMinutes()
  const to = Math.min(24 * 60, dayjs(end).diff(dayjs(now).startOf('day'), 'minute'))
  if (to <= from) return null
  const task = tasks.find((one) => one.id === focus.taskId)
  const name = task ? taskName(task.title).text : focus.goal
  const into = next.filter((one) => one.start > from && one.start < to).sort((a, b) => a.start - b.start)[0]
  const warm = 'var(--tt-color-text-orange)'
  const height = Math.max(18, ((to - from) / 60) * HOUR - 2)
  const tall = height >= 40
  return (
    <div data-cal-session-ghost data-runs-into={into ? into.name : undefined} aria-label={`${name} runs until ${clock(end.toISOString())}${into ? `, into ${into.name}` : ''}`}
      title={into ? `Runs into ${into.name}` : undefined} className="pointer-events-none absolute inset-x-[3px] z-0 flex flex-col overflow-hidden rounded-[6px] px-1.5 pt-px text-meta transition-[top,height] duration-200 ease-(--mf-ease) motion-reduce:transition-none"
      style={{
        top: (from / 60) * HOUR + 1, height,
        // Warm all round once it runs into something: a line on one side only would bend up at the corners.
        background: `color-mix(in oklab, ${into ? warm : ACCENT} 9%, var(--background))`, border: `1.5px dashed color-mix(in oklab, ${into ? warm : ACCENT} ${into ? 80 : 55}%, transparent)`
      }}>
      {/* One line while it is short; what it runs into once there is room for it, and always in its label. */}
      <span className="flex min-w-0 items-baseline gap-1 whitespace-nowrap">
        <span dir="auto" className="min-w-0 truncate font-medium text-(--mf-muted-strong)">{name}</span>
        <span className="shrink-0 tabular-nums text-muted-foreground">until <Rolling text={hm(end)} eager /></span>
      </span>
      {into && tall && <span data-cal-ghost-into className="mt-auto mb-0.5 truncate font-medium" style={{ color: `color-mix(in oklab, ${warm} 75%, var(--foreground))` }}>Runs into {into.name}</span>}
    </div>
  )
}

/** A timed task at its hour: dragged to move, its bottom edge dragged to make it longer or shorter. */
function Block({ task, day, at, length, lane, lifted, did, carry, start, onPick, taskNow, landed }: {
  task: Task; day: string; at: number; length: number; lane: Lane; lifted: boolean; did?: number
} & BlockProps): React.JSX.Element {
  const name = taskName(task.title).text
  const short = length < 45
  const color = task.priority && task.priority < 4 ? tickOf(task) : ACCENT
  const finished = task.status === 'done'
  const repeats = !!task.recurrence
  const busy = !!carry && 'task' in carry && carry.task.id === task.id
  // Its length beside the focus it took, once there is some or its day has come.
  const done = Math.round(did ?? 0)
  // Carried or stretched, its times roll as they change, earlier rolling down (no sound; still under reduced motion).
  const was = useRef({ at, end: at + length })
  const up = { at: at >= was.current.at, end: at + length >= was.current.end }
  useEffect(() => void (was.current = { at, end: at + length }), [at, length])
  const time = (minute: number, which: 'at' | 'end' = 'at'): React.ReactNode => lifted ? <Rolling text={hm(atMinute(day, minute))} eager up={up[which]} /> : hm(atMinute(day, minute))
  const plan = task.estimate && (done > 0 || day <= dayKey()) ? <PlanDid block planned={task.estimate} did={done} className={short ? 'hidden shrink-0 truncate text-meta @[12rem]:inline' : 'hidden truncate text-meta leading-tight @[5rem]:block'} /> : null
  return (
    <RowMenu items={() => taskMenu(task, { open: () => onPick(task.id), now: taskNow })}>
      <div role="button" tabIndex={0} data-cal-block={task.id} onClick={(event) => clickOpens(event) && onPick(task.id, event.currentTarget)} onDoubleClick={(event) => event.stopPropagation()} data-landed={(landed?.id === task.id && landed.due === task.dueAt) || undefined} data-cal-start={at} data-cal-length={length} aria-label={`${name}, ${clock(atMinute(day, at))}, ${lengthSaid(length)}`}
        onMouseDown={(event) => event.button === 0 && (event.preventDefault(), event.currentTarget.focus({ preventScroll: true }))}
        onPointerDown={(event) => {
          const box = event.currentTarget.getBoundingClientRect()
          const grab = ((event.clientY - box.top) / HOUR) * 60
          start(event, () => ({ kind: 'move', task, grab, length, to: null }))
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') (event.preventDefault(), onPick(task.id, event.currentTarget))
          if (isKey(event, 'E') && task.status === 'open') (event.preventDefault(), pressTask(task))
          if (event.key === 'Backspace' || event.key === 'Delete') (event.preventDefault(), void moveToBin([{ type: 'task', id: task.id, status: task.status }]))
        }}
        className={`group/block @container absolute z-[1] flex cursor-grab touch-none overflow-hidden rounded-[6px] text-left text-control leading-snug outline-none focus-visible:ring-2 focus-visible:ring-ring ${finished ? 'text-muted-foreground' : 'text-foreground'} transition-[translate,box-shadow] duration-150 ease-in-out motion-reduce:transition-none ${lifted || busy ? 'z-30 translate-x-1.5 -translate-y-1 cursor-grabbing shadow-(--mf-shadow-lift)' : 'hover:shadow-sm'}`}
        style={{
          top: (at / 60) * HOUR + 1, height: Math.max(20, (length / 60) * HOUR - 2), ...laneBox(lane),
          background: 'var(--background)', border: `1.5px ${finished ? 'dashed' : 'solid'} color-mix(in oklab, ${color} ${finished ? 45 : 75}%, transparent)`
        }}>
        {/* A task is an outline with its round tick, tinted by priority, that marks it done; an event is a soft filled block (calendar-events.tsx). */}
        <Tip label={finished ? 'Done' : touches(task) ? pressSaid(task) : 'Mark it done (E)'}>
          <button type="button" data-cal-tick aria-label={finished ? 'Done' : touches(task) ? pressSaid(task) : `Mark ${quoted(name, 80)} done`} disabled={finished}
            onPointerDown={(event) => event.stopPropagation()} onMouseDown={(event) => event.stopPropagation()}
            onClick={(event) => (event.stopPropagation(), pressTask(task))}
            className={`group/tick mf-hit relative ml-1.5 hidden size-3.5 @[4.5rem]:flex shrink-0 items-center justify-center rounded-full border-[1.5px] outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none ${length < 30 ? 'self-center' : 'mt-[0.2353rem]'}`}
            style={{ borderColor: tickOf(task), background: finished ? tickOf(task) : `color-mix(in oklab, ${tickOf(task)} 10%, transparent)` }}>
            <Check aria-hidden strokeWidth={3.5} className={`size-2.5 ${finished ? 'text-background' : 'opacity-0 group-hover/tick:opacity-100'}`} style={finished ? undefined : { color: tickOf(task) }} />
            <TouchedDot task={task} />
          </button>
        </Tip>
        <span className={`flex min-w-0 flex-1 px-1.5 ${length < 30 ? 'items-center gap-1.5' : short ? 'items-start gap-1.5 pt-[0.1765rem]' : length < 60 ? 'flex-col pt-0.5 leading-tight' : 'flex-col gap-px pt-[0.1765rem]'}`}>
          <span className={`flex min-w-0 items-center gap-1 ${short ? '' : 'shrink-0'}`}>
            <TaskSite task={task} tip={false} className="size-3" />
            <span dir="auto" data-cal-block-name className={`truncate font-semibold ${finished ? 'line-through' : ''}`}>{name}</span>
            {repeats && <RepeatIcon role="img" aria-label="Repeats" className="size-3 shrink-0 opacity-75" />}
          </span>
          {/* An hour's block has room for two lines under its name: its planned and done say more than the time it sits at. */}
          {!(plan && !short && length < 75) && <span className={`shrink-0 truncate text-meta tabular-nums text-(--mf-muted-strong) ${short ? 'hidden @[15rem]:inline' : 'hidden @[4rem]:block'}`}>{short ? time(at) : <><span className={`@[104px]:hidden ${length >= 60 ? 'block leading-tight' : ''}`}>{length >= 60 ? <>{time(at)} –<br />{time(at + length, 'end')}</> : time(at)}</span><span className="hidden @[104px]:inline">{lifted ? <>{time(at)} – {time(at + length, 'end')}</> : timeSpan(atMinute(day, at), atMinute(day, at + length))}</span></>}</span>}
          {plan}
        </span>
        {/* Its pointer set on itself: the page's hand over everything inside a button is outside Tailwind's layers, and beat a class. */}
        <span data-cal-resize aria-hidden style={{ cursor: 'ns-resize' }}
          onPointerDown={(event) => start(event, () => ({ kind: 'resize', task, day, start: at, length }))}
          className="absolute inset-x-0 bottom-0 h-2 after:absolute after:bottom-0.5 after:left-1/2 after:h-0.5 after:w-6 after:-translate-x-1/2 after:rounded-full after:bg-foreground/40 after:opacity-0 after:transition-opacity group-hover/block:after:opacity-100 motion-reduce:after:transition-none" />
      </div>
    </RowMenu>
  )
}

/** A task with a day and no time, or a deadline, on the untimed line. */
function Untimed({ task, due, kids, carry, start, onPick, taskNow, landed }: { task: Task; due: boolean; kids?: { done: number; all: number } } & BlockProps): React.JSX.Element {
  const name = taskName(task.title).text
  const color = due ? RED : ACCENT
  return (
    <RowMenu items={() => taskMenu(task, { open: () => onPick(task.id), now: taskNow })}>
      <Tip label={`${due ? 'Due: ' : ''}${name}`}>
      <button type="button" data-cal-untimed={task.id} data-landed={(!due && landed?.id === task.id && landed.due === task.dueAt) || undefined} data-cal-due={due || undefined}
        onPointerDown={due ? undefined : (event) => start(event, () => ({ kind: 'move', task, grab: 0, length: task.estimate ?? USUAL, to: null }))}
        // A click or ↵ opens it; ⇧- or ⌘-click only picks it (the page's own press, above).
        onClick={(event) => clickOpens(event) && onPick(task.id, event.currentTarget)}
        onDoubleClick={(event) => event.stopPropagation()}
        className={`flex h-6 min-w-0 shrink-0 touch-none items-center gap-1 rounded-[5px] pr-1 pl-1.5 text-left text-control text-foreground transition-colors duration-150 motion-reduce:transition-none ${carry?.kind === 'move' && carry.task.id === task.id ? 'opacity-40' : ''}`}
        style={{ background: `color-mix(in oklab, ${color} 14%, var(--background))` }}>
        <InkDot ink={color} size={1.5} />
        <TaskSite task={task} tip={false} className="size-3" />
        <span dir="auto" className="truncate">{due && <span className="font-semibold">Due: </span>}{name}</span>
        <KidsCount bare id={task.id} kids={kids} />
      </button>
      </Tip>
    </RowMenu>
  )
}

/**
 * A task over days on the Calendar, drawn as the Tasks page's span strip draws it (span-strip.tsx): its round tick at
 * its first day, its name once, then a fine rule to a dot on its last day, the rule thickening under the pointer. In
 * the room an all-day event's bar takes, in Month's weeks and the all-day lane; a piece carried on from the week before
 * is the rule alone. Its middle carried moves its days, its last day's dot stretches it, a click opens it. A name
 * under way shimmers, as on the strip.
 */
function TaskBar({ one, day, ends, named, month = false, span: across, onOpen, onCarry, menu }: {
  one: TaskShown; day: string; ends: { start: boolean; end: boolean }; named: boolean; month?: boolean; span?: React.CSSProperties
  onOpen: (id: string, at?: HTMLElement | null) => void
  onCarry: (event: React.PointerEvent, one: Shown, edge: 'start' | 'end' | 'move', day: string) => void
  menu: () => RowItem[]
}): React.JSX.Element {
  const { task } = one
  const [first, last] = firstLast(one)
  return (
    <RowMenu items={menu}>
      <Tip label={`${one.title}, ${spanWords(first, last)}`}>
      <button type="button" data-cal-task-bar={task.id} data-cal-bar-first={first} data-cal-bar-last={last}
        onPointerDown={(event) => !(event.target as Element).closest('[data-cal-bar-end], [data-cal-tick]') && onCarry(event, one, 'move', day)}
        onClick={(event) => clickOpens(event) && onOpen(task.id, event.currentTarget)}
        onDoubleClick={(event) => event.stopPropagation()}
        // A soft band in the page's own ink across its days, as an all-day event's bar lies but never in a calendar's
        // colour, so a task never reads as an event: rounded only where the task starts and ends, square where a week
        // cuts it, its name in every week (the owner, 7 Dec: "the display of multi-day tasks looks quite hideous", a bare
        // hairline and a dot, named only in its first week).
        className={`group/rule relative flex ${month ? 'mt-0.5 h-[calc(1.25rem-2px)]' : 'h-6'} min-w-0 shrink-0 cursor-grab touch-none items-center gap-1.5 bg-foreground/[0.08] text-left text-control text-foreground outline-none transition-colors duration-150 hover:bg-foreground/[0.13] focus-visible:bg-foreground/[0.13] ${ends.start ? 'rounded-l-[5px] pl-1' : 'rounded-l-none pl-1.5'} ${ends.end ? 'rounded-r-[5px]' : 'rounded-r-none'}`}
        style={across}>
        {ends.start && (
          <span role="button" tabIndex={-1} data-cal-tick aria-label={touches(task) ? pressSaid(task) : `Mark ${quoted(one.title, 80)} done`}
            onPointerDown={(event) => event.stopPropagation()} onClick={(event) => (event.stopPropagation(), pressTask(task))}
            className="group/tick relative flex size-3.5 shrink-0 cursor-pointer items-center justify-center rounded-full border-[1.5px] bg-background"
            style={{ borderColor: tickOf(task) }}>
            <Check aria-hidden strokeWidth={3.5} className="size-2.5 opacity-0 group-hover/tick:opacity-100" style={{ color: tickOf(task) }} />
            <TouchedDot task={task} />
          </span>
        )}
        {named && <span dir="auto" data-text={one.title} data-cal-task-bar-name className={`min-w-0 flex-1 truncate font-medium ${ends.start ? '' : 'text-muted-foreground'} ${running(task) ? 'mf-shimmer' : ''}`}>{one.title}</span>}
        {!named && <span className="flex-1" />}
        {ends.end && (
          // Its last day's edge stretches it: a small grip, shown only while the pointer is on the band.
          <span aria-hidden data-cal-bar-end="end" onPointerDown={(event) => onCarry(event, one, 'end', day)}
            className="flex h-full w-2.5 shrink-0 items-center justify-center" style={{ cursor: 'ew-resize' }}>
            <span className="h-2.5 w-[3px] rounded-full bg-foreground/50 opacity-0 transition-opacity duration-150 group-hover/rule:opacity-100 motion-reduce:transition-none" />
          </span>
        )}
      </button>
      </Tip>
    </RowMenu>
  )
}


