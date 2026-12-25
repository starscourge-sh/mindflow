import { cloneElement, isValidElement, memo, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { WeekSaid } from './week-line'
import { useBeforePaint } from '@/lib/before-paint'
import { dragWords } from '@/lib/drag-words'
import { useReading } from '@/lib/reads-in'
import { AnimatePresence, motion } from 'motion/react'
import { DndContext, MeasuringStrategy, pointerWithin, useDraggable, useDroppable, useSensor, useSensors } from '@dnd-kit/core'
import { RowSensor } from '@/lib/own-press'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover'
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuLabel, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { AliveIcon } from '@/components/ui/alive-icon'
import DotsHorizontalIcon from '@/components/ui/dots-horizontal-icon'
import { Timer as CalendarClock, Bookmark as Telescope } from '@/components/ui/icons'
import { Island, POP_ISLANDS, Tip, stage } from '@/components/haligtree/ui'
import { slotTicker } from '@/lib/proximity'
import { CarriedCard } from './carry'
import { Overlay, SETTLE } from './sortable'
import { MarkChip } from './milestones'
import { useClearOfFootHole } from './blur-edge'
import { chime, quietFor } from '@/lib/sound'
import { useKidCounts, taskName } from '@/lib/tasks'
import { KidsCount } from './kids-fold'
import { smallPicture } from '@/lib/notes'
import { edgeScroll } from '@/lib/edge-scroll'
import { loud } from '@/lib/loud'
import { detent, edge } from '@/lib/haptics'
import { CALM, land, stopFor, type Landing } from '@/lib/snap'
import { EASE, byKeys, glideWay, useStill } from '@/lib/motion'
import { moveMark, onDay as marksOn, useMilestones, type Milestone } from '@/lib/milestones'
import { byDay, moveToDay, caughtLevel, useCaptureMarks, type Back, type OnDay } from '@/lib/calendar'
import { DayDots, DotsKey, openedLevel } from './day-dots'
import { DaySide, type SideAsk } from './day-side'
import { RowMenu, type RowItem } from './row-menu'
import { AddPopover, DraftMark, OpenPopover, addLines, placeKey, placeOf, stayPut, useLeaving, type Add } from './cal-add'
import { monthHere } from '@/lib/calendar-scope'
import { useHere } from '@/lib/split'
import { taskMenu, useTaskNow } from './tasks-view'
import { calendarInk, useCalendars } from '@/lib/events'
import { call, unloaded, useLive, haligtree, type Settings, type Task } from '@/lib/haligtree'
import { SKY_WORD, SkyMark } from './sky'
import type { DaySky } from '../../../../main/sky'
import { dayjs, type Dayjs, dayKey, num, plural, weekNumber } from '../../../../main/dates'
import { PLACED } from '@/lib/note-place'
import { APP_NAME } from '../../../../main/name'

/** A day's line (h-5) and the room above the lines: the cell's top padding (6px) and its date (h-6), read in the app's own
 * text size: counted in fixed pixels at a larger size, one line too many was laid out and showed cut in half (10 Nov). A tinted
 * chip keeps its own 2px under the line above it. */
let remSize = 16
/** The app's text size, read again only when a month's box is measured (its size changes with the app size): read in each
 * draw, it made the page restyle on every week a fling brought in, most of its long frames. */
const readRem = (): void => void (remSize = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16)
const rem = (): number => remSize
const LINE = (): number => 1.25 * rem()
const HEAD = (): number => 1.5 * rem() + 6
/** The cell's padding under its last line. */
const FOOT = 6
/** Six weeks every month, as Apple Calendar shows them, so the box never changes height from one month to the next. */
const ROWS = 6
/** Weeks to a screen on the Calendar's run: five, so even a busy week keeps room for a few whole lines. */
const SCREEN = 5
/** The slide from one month to the next. */
const SLIDE = { duration: 0.28, ease: EASE }

/**
 * The one month grid's frame, the Calendar's and the Journal's month page's alike (milestones.tsx DayGrid): fine
 * lines between the days, a "Wk" column of week numbers, the days named "Mon" to "Sun", the date at each day's top
 * left, today's on red.
 */
export const MONTH_COLS = 'grid grid-cols-[2rem_repeat(7,minmax(0,1fr))] gap-px'
/** The line of day names over the weeks, weekends quieter. */
export function MonthNames({ cal }: { cal?: boolean }): React.JSX.Element {
  const monday = dayjs().startOf('week')
  return (
    <div data-cal-names={cal || undefined} className={MONTH_COLS} aria-hidden>
      <div className="bg-background px-1 py-1 text-center text-control font-medium text-muted-foreground">Wk</div>
      {Array.from({ length: 7 }, (_, at) => monday.add(at, 'day')).map((day) => (
        <div key={day.format('d')} data-month-weekday={day.day() === 0 || day.day() === 6 ? 'weekend' : 'weekday'} className={`bg-background px-2 py-1 text-control font-medium ${day.day() === 0 || day.day() === 6 ? 'text-muted-foreground' : 'text-(--mf-muted-strong)'}`}>{day.format('ddd')}</div>
      ))}
    </div>
  )
}
/** A day's date in the grid: today's on red, the first of a month bold, a day outside the month quiet. */
export const dayNumberLook = (today: boolean, outside: boolean, first: boolean): string =>
  `flex h-6 min-w-6 shrink-0 items-center justify-center rounded-md px-1 text-control tabular-nums transition-colors hover:bg-accent ${today ? 'bg-[var(--tt-color-text-red)] font-semibold text-white hover:bg-[var(--tt-color-text-red)]' : outside ? 'text-muted-foreground' : first ? 'font-semibold text-foreground' : 'text-foreground'}`

/** The Calendar's run as it last fitted its box: a week's height, and whether a day has room for names. */
let lastFit: { row: number; wide: boolean } | null = null

/** One line in a day: a task planned, due, to get ready for, or something coming back. */
type Line = { kind: 'planned' | 'due' | 'ready'; task: Task; /** Its subtasks, counted on its line. */ kids?: { done: number; all: number } } | { kind: 'back'; one: Back }
const linesOf = (held: OnDay | undefined, kids?: ReturnType<typeof useKidCounts>): Line[] => !held ? [] : [
  ...held.due.map((task): Line => ({ kind: 'due', task, kids: kids?.get(task.id) })),
  ...held.planned.map((task): Line => ({ kind: 'planned', task, kids: kids?.get(task.id) })),
  ...held.ready.map((task): Line => ({ kind: 'ready', task, kids: kids?.get(task.id) })),
  ...held.back.map((one): Line => ({ kind: 'back', one }))
]
const lineKey = (line: Line): string => (line.kind === 'back' ? `back:${line.one.id}` : `${line.kind}:${line.task.id}`)

/**
 * What the month marks besides its tasks, picked in one small menu so the
 * heading stays quiet: the days you opened Haligtree, and what you captured.
 * The Calendar page's heading has the same one.
 */
export function MonthShowMenu({ children }: { /** More lines under the switches: the panels, when the Calendar's bar has no room for their buttons. */ children?: React.ReactNode }): React.JSX.Element {
  const settings = useLive(haligtree.settings, null as Settings | null)
  const set = (patch: Partial<Settings>): void => (chime('tap'), void haligtree.setSettings(patch))
  return (
    <DropdownMenu modal={false}>
      <Tip label="What the month shows">
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" data-month-show aria-label="What the month shows"><AliveIcon icon={DotsHorizontalIcon} size={16} /></Button>
        </DropdownMenuTrigger>
      </Tip>
      <DropdownMenuContent align="end" className="w-56 text-control">
        <DropdownMenuLabel>Show</DropdownMenuLabel>
        <DropdownMenuCheckboxItem data-month-opened-switch checked={settings?.monthOpened === true} onCheckedChange={(on) => set({ monthOpened: on })} onSelect={(event) => event.preventDefault()}>Days I opened {APP_NAME}</DropdownMenuCheckboxItem>
        <DropdownMenuCheckboxItem data-month-captures-switch checked={settings?.monthCaptures === true} onCheckedChange={(on) => set({ monthCaptures: on })} onSelect={(event) => event.preventDefault()}>Captures</DropdownMenuCheckboxItem>
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/**
 * A month on Home, the way a calendar app has it: each day with what is
 * planned for it, due by it (a deadline, with its own mark), to get ready
 * for, and coming back to sight. Click a day for its page, past or to come;
 * drag a task to another day; click a day's empty space or its + to add one.
 * The week numbers open the week's page, the month's name the month's.
 *
 * On Home it is six weeks a month, stepped by its arrows. On the Calendar
 * (`bare`) the weeks run on as Apple Calendar's do: one column of weeks that
 * scrolls up and down with the trackpad's glide and comes to rest on a week,
 * the month named above changing as a month's first week reaches the top.
 * Sideways swipes are never the month's: they are Back and Forward.
 */
export function MonthPlan({ passing, tasks, onDay, onSide, onTask, onAddDay, onOpen, onWeek, onMonth, onShown, month: held, bare = false, dayExtra, extraSaid, bars = [], onPickDay, dayMenu, onDrawDays, pictures, fresh, onPut, weekSaid }: {
  /** The Calendar's own heading month, which its run tells as it scrolls (`makePassing`). */
  passing?: PassingMonth
  /** A task carried onto a day here: its id, for that day to keep it in sight (`fresh`). */
  onPut?: (id: string) => void
  /** What was just made or put on a day here (an event's key or a task's id), newest first: in its day, the newest of them keeps a line in sight, first. Told in `extraSaid` too. */
  fresh?: string[] | null
  /** A picture a day earned (the Calendar's, calendar-view.tsx `useDayPictures`): drawn under its date and things, in the room they leave. */
  pictures?: Map<string, DayPicture>
  /** A press on a day's empty part, which dragged across days draws one event over them (the Calendar's). */
  onDrawDays?: (event: React.PointerEvent, day: string) => void
  /** A task opened from a day (a click on its line, ↵): the page's own popover, tied to `at`. Left out, the month opens it in its own. */
  onTask?: (id: string, at: HTMLElement | null) => void
  tasks: Task[]
  /** The page above keeps a picked day (the Calendar): a click on a day's empty part picks it, and a double-click starts something new there. Left out, a click starts it. */
  onPickDay?: (day: string) => void
  /** A day's own right-click menu, on its empty part (the Calendar's “New event here”, “New task here”). */
  dayMenu?: (day: string) => RowItem[]
  /** More chips for a day, before its tasks: the Calendar's events. */
  dayExtra?: (day: string) => React.ReactNode[]
  /** What `dayExtra` and `bars` draw in one week (its seven days), compared item by item: that week of the run is drawn again only when it changed. */
  extraSaid?: (week: string[]) => unknown[]
  /** Things that run over several days (the Calendar's multi-day events): one bar across the days each covers, as in Week. */
  bars?: Bar[]
  /** The month shown, when the page above steps it (the Calendar); left out, it steps itself. */
  month?: Dayjs
  /** Told the month when scrolling here brings another one to the top. */
  onShown?: (month: Dayjs) => void
  /** The Calendar's run of weeks: no heading line of its own, and the weeks fill the room there is. */
  bare?: boolean
  onDay: (day: string) => void
  /** The side panel of the page above, when it keeps one (the Calendar), for a task opened from a day; left out, the month keeps its own. */
  onSide?: (ask: SideAsk) => void
  /** The page above's own way of adding to a day (the Calendar's draft and popover); left out, the month keeps its own. */
  onAddDay?: (day: string) => void
  /** Where a link inside a task opened in the panel goes. */
  onOpen?: (type: string, id: string) => void
  onWeek?: (monday: string) => void
  onMonth?: (month: string) => void
  /** Each week's summary (week-line.tsx useWeekLines): a dot under its number, the words in its tip. */
  weekSaid?: Map<string, WeekSaid>
}): React.JSX.Element {
  const [month, setShown] = useState(() => (held ?? dayjs()).startOf('month'))
  // Which way the last move went: the new month comes in from that side. A
  // move made by a key arrives at once (lib/motion rule 5); a click slides.
  const [way, setWay] = useState({ dir: 1, instant: false })
  const first = month.startOf('week')
  const days = Array.from({ length: ROWS * 7 }, (_, index) => first.add(index, 'day'))
  const today = dayKey()
  // What is read for marks and captures: the six weeks shown, or on the run the quarter named and one either side of it,
  // so a fling reads afresh once every three months, never a week or a month at a time.
  const quarter = month.subtract(month.month() % 3, 'month')
  const [from, to] = bare ? [dayKey(quarter.subtract(3, 'month').startOf('week')), dayKey(quarter.add(5, 'month').endOf('month'))] : [dayKey(days[0]), dayKey(days[days.length - 1])]
  // The days you opened Haligtree, and what was captured each day: shown when picked in the Show menu.
  const settings = useLive(haligtree.settings, null as Settings | null)
  const opened = useLive(haligtree.opens, null as { day: string; n: number }[] | null)
  const back = useLive(haligtree.snoozedBack, [] as Back[])
  const marks = useMilestones(from, to)
  // Its page waits for these too: the marked days, the days opened and those coming back, never a day at a time.
  useReading(!settings || !opened || unloaded(back) || unloaded(marks))
  const marking = settings?.monthOpened === true
  const opens = useMemo(() => new Map((opened ?? []).map((one) => [one.day, one.n])), [opened])
  const counting = settings?.monthCaptures === true
  const caught = useCaptureMarks(from, to, counting)
  // Each day's weather (main/day-sky.ts), drawn small in the day's corner: yours, else the first a capture kept; a day with none shows none.
  const skies = useLive(() => call<DaySky[]>('sky:span', from, to), [] as DaySky[], [from, to], ['capture'])
  const skyOn = useMemo(() => new Map(skies.map((one) => [one.day, one])), [skies])
  const on = useMemo(() => byDay(tasks, back), [tasks, back])
  const kids = useKidCounts(tasks)
  // A day's tasks and marked days as its words, not as the lists they were read into: every read makes those afresh, so
  // one task ticked, or the next month's marks read in, drew all eleven weeks of the run again in one frame (23 Dec).
  const daysSaid = useMemo(() => new Map<string, string>(), [on, kids, marks]) // eslint-disable-line react-hooks/exhaustive-deps
  const daySaid = (key: string): string => {
    const known = daysSaid.get(key)
    if (known !== undefined) return known
    const said = JSON.stringify([linesOf(on.get(key), kids), marksOn(marks, key)])
    daysSaid.set(key, said)
    return said
  }
  // Everything drawn on the month's days: tasks, the Calendar's events (chips and bars across days) and milestones. Tasks
  // alone said "Nothing planned in December" over a month of holidays and a reading plan (the user, 22 Nov).
  const monthFrom = dayKey(month.startOf('month')), monthTo = dayKey(month.endOf('month'))
  const inMonth = Array.from({ length: month.daysInMonth() }, (_, at) => dayKey(month.add(at, 'day')))
    .reduce((sum, key) => sum + linesOf(on.get(key)).length + (dayExtra?.(key).length ?? 0) + marksOn(marks, key).length, 0)
    + bars.filter((bar) => bar.from <= monthTo && bar.to >= monthFrom).length
  // The empty month's one line stands at the page's foot, where nothing scrolls it clear: the pane's soft foot leaves it out.
  const empty = useRef<HTMLParagraphElement>(null)
  useClearOfFootHole(empty, bare && !inMonth)
  const still = useStill()

  /** To another month, from this side. */
  const goTo = (to: Dayjs, instant = byKeys()): void => {
    const target = to.startOf('month')
    if (target.isSame(month, 'month')) return
    setWay({ dir: target.isAfter(month) ? 1 : -1, instant })
    setShown(target)
  }
  /** A month on or back, said to the page above too. */
  const move = (to: Dayjs, instant?: boolean): void => (goTo(to, instant), onShown?.(to.startOf('month')))
  const step = (by: number): void => (chime('tap'), move(month.add(by, 'month')))
  // The page above steps it (Home's month steps itself; the run glides there itself, below).
  const heldKey = held?.format('YYYY-MM')
  useEffect(() => void (held && !bare && goTo(held)), [heldKey]) // eslint-disable-line react-hooks/exhaustive-deps

  // A week's height, for how many chips a day holds.
  const body = useRef<HTMLDivElement>(null)
  // On the run it starts from the last fit (the pane is the size it was): measured afresh from nothing, the weeks were
  // drawn a second time in the frame the month came in, all at once.
  const [row, setRow] = useState(() => (bare ? (lastFit?.row ?? 0) : 0))
  // Whether a day is wide enough for its things by name (5.5rem), worked out here from the box's width, once a resize:
  // a container query on each day made every week coming into sight restyle its seven days as it was laid out.
  const [wide, setWide] = useState(() => (bare ? (lastFit?.wide ?? true) : true))
  useBeforePaint(() => [body.current], () => {
    const el = body.current
    if (!el) return
    readRem()
    // On the run, a whole number of pixels a week, so every week's lines fall on whole pixels as it scrolls.
    const fitted = { row: bare ? Math.floor(el.clientHeight / SCREEN) : el.clientHeight / ROWS, wide: (el.clientWidth - 2 * rem() - 8) / 7 >= 5.5 * rem() }
    setRow(fitted.row)
    setWide(fitted.wide)
    if (bare && fitted.row > 0) lastFit = fitted
  }, [])
  const [carried, setCarried] = useState<Line | { kind: 'mark'; one: Milestone } | null>(null)
  const holding = useRef<{ line?: Line; mark?: Milestone } | null>(null)
  // A tick and a trackpad tap for each new day a carried task comes over; the day it was lifted from is no arrival.
  const ticks = useRef(slotTicker()).current
  const fromDay = useRef(true)
  // The day a carried line was lifted from, and the day it is over now: its card says where letting go puts it.
  const liftedFrom = useRef<string | null>(null)
  const [overDay, setOverDay] = useState<string | null>(null)
  // While a line is carried no tip comes up from what passes under it: the card is the one floating thing (ui.tsx, `stage`).
  const carrying = !!carried
  useEffect(() => (carrying ? stage() : undefined), [carrying])

  // What the side panel holds (a task opened from a day), and what is being carried.
  const [mine, setMine] = useState<SideAsk | null>(null)
  // A month that keeps its own adding (Home's, the Journal's; the Calendar keeps its own above, `onSide`): a click picks
  // a day, a double-click starts a task there, drawn on the day and written in the popover beside it (cal-add.tsx), the
  // way the Calendar adds. These months show tasks, so a task is what a double-click starts; "Event" is one press away.
  const own = !onAddDay
  const [add, setAdd] = useState<Add | null>(null)
  const [pickedOwn, setPickedOwn] = useState<string | null>(null)
  const openAdd = (to: Add): void => (setMine(null), setOpenedOwn(null), setPickedOwn(to.day), setAdd(to))
  const frame = useRef<HTMLElement>(null)
  // A task picked by a ⇧- or ⌘-click on its line (ringed), and the one open in the popover a new one is written in, tied to its
  // line: a click or ↵. “Open” there is its whole page, in the side panel.
  const [pickedTask, setPickedTask] = useState<string | null>(null)
  const [openedOwn, setOpenedOwn] = useState<{ id: string; at: HTMLElement | null; words?: string } | null>(null)
  // A task's own right-click menu on its line, the one every list has; kept in hand so a week drawn before it changed reads it as it is now.
  const nowTask = useTaskNow()
  const taskNow = useRef(nowTask)
  taskNow.current = nowTask
  const openedTask = openedOwn ? tasks.find((task) => task.id === openedOwn.id) ?? null : null
  // Let go, its popover leaves by its clip, as it came (cal-add.tsx, `useLeaving`): until it has gone it is still
  // drawn on its draft, or on the task it was open on. `drawn` is for drawing alone.
  const openOwn = openedOwn && openedTask ? openedOwn : null
  const leftAdd = useLeaving(own ? add : null, !!openOwn)
  const leftOpen = useLeaving(add ? null : openOwn, !!add)
  const drawn = own ? add ?? leftAdd.kept : null
  // Where its draft is drawn: where its words put it ("fri"), or where it was put (cal-add.tsx).
  const draftAt = drawn && placeOf(drawn)
  // Its words name a day outside the six weeks shown: the month turns to it (and back), and the draft is simply there.
  const changeAdd = (patch: Partial<Add>): void => {
    const now = add && 'at' in patch ? placeOf({ ...add, ...patch }) : null
    if (now && (now.day < dayKey(days[0]) || now.day > dayKey(days[days.length - 1]))) (stayPut(), move(dayjs(now.day), true))
    setAdd((was) => was && { ...was, ...patch })
  }
  const drawnOpen = add ? null : openOwn ?? (drawn ? null : leftOpen.kept)
  const lastTask = useRef<Task | null>(null)
  if (openOwn) lastTask.current = openedTask
  const drawnTask = openOwn ? openedTask : lastTask.current
  const calendars = useCalendars()
  const draftColor = calendarInk(calendars.find((one) => one.id === add?.calendar) ?? calendars.find((one) => !one.hidden) ?? calendars[0])
  const adding = own ? (draftAt?.day ?? null) : null
  // ⌘K is about the task picked here, as on the Calendar's own page (lib/calendar-scope.ts): “Open” opens it in the
  // popover tied to its line, and a thing done to it leaves it picked.
  const here = useHere()
  const mineNow = useRef({ tasks, pickedTask })
  mineNow.current = { tasks, pickedTask }
  useEffect(() => own ? monthHere(here, {
    chosen: () => mineNow.current.tasks.find((task) => task.id === mineNow.current.pickedTask && task.status === 'open') ?? null,
    open: (id) => (setAdd(null), setMine(null), setPickedTask(id), setOpenedOwn({ id, at: frame.current?.querySelector<HTMLElement>(`[data-plan-task="${CSS.escape(id)}"]`) ?? null })),
    settle: (id) => setPickedTask(id),
    go: () => undefined
  }) : undefined, [own]) // eslint-disable-line react-hooks/exhaustive-deps
  const sensors = useSensors(useSensor(RowSensor, { activationConstraint: { distance: 5 } }))
  // A task carried past the weeks' top or bottom edge scrolls them (lib/edge-scroll.ts, as the Calendar's bars and a
  // note's blocks do), so a day out of view is reached in one drag; dnd-kit's own scrolling is off. The pointer's own
  // place, read from its moves: dnd-kit's move counts the scroll in.
  const heldAtEdge = useRef<(() => void) | null>(null)
  const holdEdges = (): void => {
    const run = frame.current?.querySelector<HTMLElement>('[data-month-run]')
    if (!run) return
    const scroll = edgeScroll(run, 0)
    const move = (event: PointerEvent): void => scroll.follow(event.clientY)
    window.addEventListener('pointermove', move)
    heldAtEdge.current = () => (window.removeEventListener('pointermove', move), scroll.stop())
  }
  const letEdges = (): void => void (heldAtEdge.current?.(), (heldAtEdge.current = null))
  useEffect(() => () => heldAtEdge.current?.(), [])
  const item = onOpen ?? ((type: string, id: string): void => window.api.openInHome(type, id))
  const open = (line: Line, at: HTMLElement | null = null): void => line.kind === 'back' ? (chime('open'), window.api.openInHome(line.one.type, line.one.id))
    : onTask ? onTask(line.task.id, at) : (setAdd(null), setMine(null), setPickedTask(line.task.id), setOpenedOwn({ id: line.task.id, at }))
  const COLS = MONTH_COLS
  const isThis = month.isSame(dayjs(), 'month')

  /** Everything a week of the run is drawn from, for it to be drawn again only when one of them changed. */
  const sign = (monday: Dayjs): unknown[] => {
    const week = Array.from({ length: 7 }, (_, at) => dayKey(monday.add(at, 'day')))
    const said: unknown[] = [today, adding, drawn?.kind, draftColor, marking, counting, wide, !onTask, ...(extraSaid?.(week) ?? [])]
    for (const key of week) said.push(daySaid(key), caught.get(key), opens.get(key), pictures?.get(key), skyOn.get(key)?.sky)
    return said
  }
  /** How many lines a day in a week `height` tall holds, before its bars. */
  const linesIn = (height: number): number => Math.max(0, Math.floor((height - 1 - HEAD() - FOOT) / LINE()))
  /** One week: its number, its seven days and the bars across them; `place` puts it in the run. */
  const week = (monday: Dayjs, room: number, laid: ReturnType<typeof layBars>, shown: Dayjs | null, edge: boolean, place?: React.CSSProperties): React.JSX.Element => {
    const weekDays = Array.from({ length: 7 }, (_, at) => monday.add(at, 'day'))
    // Only the lanes the week has room for: one more was drawn through the week's own foot, its name cut in half (22 Dec).
    // The bars past them are counted on each day they cover.
    const lanes = Math.min(laid.lanes, room)
    const unseen = (at: number): number => laid.placed.filter(({ from, to, lane }) => lane >= lanes && from <= at && to >= at).length
    // Kept clear on a day: only down to the last bar that crosses it. Every day kept the whole week's lanes, so a Thursday
    // under one bar left the line under it bare, for the weekend's second bar, and said “+7” with none named (24 Dec).
    const kept = (at: number): number => lanesOn(laid, at, lanes)
    return (
      <div key={dayKey(monday)} data-month-week={dayKey(monday)} style={place} className={`${COLS} min-h-0 ${edge ? 'pt-px' : ''} ${place ? 'absolute inset-x-0' : 'relative'}`}>
        {/* The week's summary rests as a dot under its number, its words in the tip, as a calendar keeps a note out of the
            way: a sentence run across the whole week was too much (the owner, 15 Dec: "need a better more apple/dia like to
            display the week summary, this is a bit too much"). Hal AI's read is labelled so in the tip, its dot fainter. */}
        {(() => {
          const said = weekSaid?.get(dayKey(monday))
          const text = said?.text.replace(/\s+/g, ' ')
          return (
            <Tip label={said ? <span className="block max-w-72 text-left leading-snug"><span className="mb-1 block font-medium">{said.kept ? `Week ${weekNumber(monday)}` : `Week ${weekNumber(monday)}, as Hal AI read it`}</span><span className={said.kept ? '' : 'italic'}>{text}</span></span> : `Open the week's page for week ${weekNumber(monday)}`}>
              <button type="button" data-week-number={dayKey(monday)} data-week-said={said ? (said.kept ? 'kept' : 'read') : undefined} onClick={() => (chime('open'), onWeek?.(dayKey(monday)))}
                aria-label={said ? `Open week ${weekNumber(monday)}. ${said.kept ? 'Its summary' : "Hal AI's read of it"}: ${text}` : `Open week ${weekNumber(monday)}`}
                className="flex cursor-pointer flex-col items-center bg-background pt-1.5 text-control text-muted-foreground tabular-nums transition-colors hover:bg-accent hover:text-foreground">
                {weekNumber(monday)}
                {said && <span aria-hidden className={`size-[5px] rounded-full ${said.kept ? 'bg-primary' : 'bg-foreground/35'}`} />}
              </button>
            </Tip>
          )
        })()}
        {weekDays.map((day, at) => {
          const key = dayKey(day)
          return <Cell key={key} wide={wide} fresh={fresh} day={day} lines={linesOf(on.get(key), kids)} today={today} outside={!!shown && !day.isSame(shown, 'month')} count={marking ? (opens.get(key) ?? 0) : 0} caught={caught.get(key)} sky={skyOn.get(key)} flags={marksOn(marks, key)}
            room={room - kept(at)} reserve={kept(at)} unseen={unseen(at)} adding={adding === key} onDay={onDay} onLine={open} onPickLine={onTask ? undefined : (line) => line.kind !== 'back' && setPickedTask(line.task.id)} lineMenu={(line) => (line.kind === 'back' ? [] : taskMenu(line.task, { open: () => open(line), now: taskNow.current }))} onItem={item}
            // The draft of what is being made here leads the day's things, and the popover is tied to it.
            extra={draftAt && draftAt.day === key ? [<DraftMark key="draft" shape="line" kind={draftAt.kind} color={draftColor} at={placeKey(draftAt)} />, ...(dayExtra?.(key) ?? [])] : dayExtra?.(key)}
            onAdd={() => (onAddDay ? onAddDay(key) : openAdd({ day: key, minute: null, length: 0, kind: 'task' }))}
            onPress={onDrawDays && ((event) => onDrawDays(event, key))}
            onPick={onPickDay ? () => onPickDay(key) : own ? () => setPickedOwn(key) : undefined} picture={pictures?.get(key)}
            menu={dayMenu ? () => dayMenu(key) : own ? () => addLines(openAdd, key, null) : undefined} />
        })}
        {/* The week's bars, each one piece across the days it covers, under the dates. */}
        {lanes > 0 && (
          <div data-month-bars className="pointer-events-none absolute inset-x-0 grid gap-x-px px-px" style={{ top: HEAD() + (edge ? 1 : 0), gridTemplateColumns: '2rem repeat(7, minmax(0, 1fr))', gridAutoRows: `${LINE()}px`, rowGap: 0 }}>
            {laid.placed.filter(({ lane }) => lane < lanes).map(({ bar, from, to, lane }) => (
              <div key={`${bar.key}:${dayKey(monday)}`} className="pointer-events-auto grid min-w-0 px-1" style={{ gridColumn: `${from + 2} / ${to + 3}`, gridRow: lane + 1 }}>{bar.render(dayKey(weekDays[from]))}</div>
            ))}
          </div>
        )}
      </div>
    )
  }

  // Home's six weeks: each week as tall as its busiest day asks, within limits: a busy week grows, a quiet one gives up its room.
  const sixWeeks = (): React.JSX.Element => {
    const mondays = Array.from({ length: ROWS }, (_, at) => days[at * 7])
    const laid = mondays.map((monday) => layBars(bars, dayKey(monday), dayKey(monday.add(6, 'day'))))
    const busiest = mondays.map((monday, at) => Math.max(...Array.from({ length: 7 }, (_, d) => {
      const key = dayKey(monday.add(d, 'day'))
      return linesOf(on.get(key)).length + (dayExtra?.(key).length ?? 0) + marksOn(marks, key).length + lanesOn(laid[at], d)
    })))
    // A quiet week keeps room for a line or two; a busy one grows up to about three times that.
    const weights = busiest.map((most) => 1 + Math.min(6, most) * 0.3)
    const whole = weights.reduce((sum, one) => sum + one, 0)
    return (
      <AnimatePresence initial={false} custom={way}>
        <motion.div key={month.format('YYYY-MM')} data-month-grid={month.format('YYYY-MM')} custom={way}
          variants={{
            in: ({ dir }: typeof way) => ({ transform: `translateX(${dir * 100}%)` }),
            at: { transform: 'translateX(0%)' },
            out: ({ dir, instant }: typeof way) => ({ transform: `translateX(${dir * -100}%)`, transition: still || instant ? { duration: 0 } : SLIDE }),
          }}
          initial={still || way.instant ? false : 'in'} animate="at" exit="out" transition={still || way.instant ? { duration: 0 } : SLIDE}
          className="absolute inset-0 grid gap-px" style={{ gridTemplateRows: weights.map((one) => `minmax(0, ${one}fr)`).join(' ') }}>
          {mondays.map((monday, at) => week(monday, linesIn(row * ROWS * (weights[at] / whole)), laid[at], month, at === 0))}
        </motion.div>
      </AnimatePresence>
    )
  }

  const plan = (
    <section ref={frame} data-month-plan data-month-own={own || undefined} data-month-shown={month.format('YYYY-MM')} className={`flex flex-col gap-2 ${bare ? 'min-h-0 flex-1' : ''}`}>
      {/* The day picked wears the small month's mark: a quiet band of the accent behind its date. */}
      {own && pickedTask && <style>{`[data-month-own] [data-plan-task="${CSS.escape(pickedTask)}"] { outline: 2px solid ${openedOwn && openedTask ? 'var(--ring)' : 'color-mix(in oklab, var(--ring) 45%, transparent)'} !important; outline-offset: -2px !important }`}</style>}
      {own && pickedOwn && <style>{`[data-month-own] [data-day="${pickedOwn}"] [data-day-number] { box-shadow: 0 0 0 3px var(--accent) } [data-month-own] [data-day="${pickedOwn}"] [data-day-number]:not([aria-current]) { background: var(--accent) }`}</style>}
      {!bare && <div className="flex items-center gap-1">
        <h2 className="min-w-0 truncate">
          <Tip label="Open the month's page">
            <button type="button" data-month-name onClick={() => (chime('open'), onMonth?.(month.format('YYYY-MM')))}
              className="-mx-1 rounded-md px-1 text-left font-heading text-heading font-semibold tracking-[-0.01em] text-foreground transition-colors hover:bg-accent">
              {month.format('MMMM YYYY')}
            </button>
          </Tip>
        </h2>
        <Button variant="outline" size="sm" data-month-this disabled={isThis} className="ml-2" onClick={() => (chime('tap'), move(dayjs()))}>Today</Button>
        <Tip label="The month before"><Button variant="ghost" size="icon-sm" aria-label="The month before" data-month-prev onClick={() => step(-1)}><ChevronLeft /></Button></Tip>
        <Tip label="The month after"><Button variant="ghost" size="icon-sm" aria-label="The month after" data-month-next onClick={() => step(1)}><ChevronRight /></Button></Tip>
        <span className="flex-1" />
        <MonthShowMenu />
      </div>}
      {/* The days are measured while a task is carried. On the run never before: every week coming into sight measured all
          84 days again (a getBoundingClientRect each, with a restyle), most of a fling's long frames. */}
      <DndContext accessibility={dragWords} sensors={sensors} collisionDetection={pointerWithin} autoScroll={false} measuring={{ droppable: { strategy: bare ? MeasuringStrategy.WhileDragging : MeasuringStrategy.Always, frequency: 120 } }}
        onDragStart={({ active, activatorEvent }) => { chime('lift'); holdEdges(); fromDay.current = true; liftedFrom.current = (activatorEvent.target as Element | null)?.closest<HTMLElement>('[data-day]')?.dataset.day ?? null; setOverDay(null); holding.current = active.data.current as { line?: Line; mark?: Milestone }; setCarried(holding.current.mark ? { kind: 'mark', one: holding.current.mark } : holding.current.line!) }}
        onDragOver={({ over }) => (fromDay.current ? ticks.start(over?.id) : ticks(over?.id), (fromDay.current = false), setOverDay(over ? String(over.id) : null))}
        onDragCancel={() => (letEdges(), setCarried(null))}
        onDragEnd={({ over }) => {
          letEdges()
          setCarried(null)
          // Kept from the lift: scrolling to another month takes the chip's own day, and its data, off the screen.
          const { line, mark } = holding.current ?? {}
          holding.current = null
          if (mark) return over ? void moveMark(mark, String(over.id)) : chime('stay')
          if (!line) return
          if (!over || line.kind === 'back' || line.kind === 'ready') return chime('stay')
          moveToDay(line.task, String(over.id), line.kind)
          onPut?.(line.task.id)
        }}>
      <div className={`flex flex-col overflow-hidden rounded-xl border bg-border ${bare ? 'min-h-0 flex-1' : ''}`}>
        <MonthNames cal={bare} />
        {bare
          // The weeks grow and shrink with a pinch (cal-pinch.ts) inside this frame: the day names over them stay put.
          ? <div className="flex min-h-0 flex-1 flex-col overflow-clip">
              <WeekRun passing={passing ?? UNHEARD} body={body} row={row} held={held ?? month} still={still} bars={bars} lines={linesIn} sign={sign}
                onShown={(to) => (setShown(to), onShown?.(to))} week={week} />
            </div>
          : <div ref={body} data-month-scroll className="relative min-h-0 overflow-hidden" style={{ height: 'max(40.5rem, calc(100vh - 22rem))' }}>{sixWeeks()}</div>}
      </div>
      {/* The one card every carry rides in (carry.tsx), saying the day letting go puts it on; over its own day, nothing. */}
      <Overlay dropAnimation={SETTLE}>
        {carried && carried.kind !== 'back' && <CarriedCard title={carried.kind === 'mark' ? `${carried.one.icon ? `${carried.one.icon} ` : ''}${carried.one.title}` : taskName(carried.task.title).text}
          words={overDay && overDay !== liftedFrom.current ? `Move to ${dayjs(overDay).format('ddd D MMM')}` : null} />}
      </Overlay>
      </DndContext>
      <DotsKey opened={marking} captures={counting} />
      {!onSide && <DaySide ask={mine} onClose={() => setMine(null)} onOpen={onOpen} />}
      {drawn && <AddPopover key={`${leftAdd.turn}|${drawn.day}|${drawn.words ?? ''}`} add={drawn} level={frame} onChange={changeAdd} onClose={() => setAdd(null)} onAgain={openAdd} onGone={leftAdd.gone} leaving={!add} />}
      {own && drawnOpen && drawnTask && <OpenPopover key={`${leftOpen.turn}|${drawnOpen.id}|${drawnOpen.words ?? ''}`} opened={{ kind: 'task', ...drawnOpen }} task={drawnTask} level={frame} onClose={() => setOpenedOwn(null)} onGone={leftOpen.gone} leaving={!openOwn} onAgain={(words) => (setPickedTask(drawnOpen.id), setOpenedOwn({ ...drawnOpen, words }))}
        onPage={() => (chime('open'), setOpenedOwn(null), setMine({ task: drawnOpen.id }))} onKey={() => undefined} />}
      {/* On the Calendar its line is always kept, so the weeks do not change height from month to month. */}
      {(!inMonth || bare) && <p ref={empty} data-month-empty={!inMonth || undefined} aria-hidden={inMonth > 0 || undefined} className={`px-1 text-body text-foreground/85 ${inMonth ? 'invisible' : ''}`}>Nothing planned in {month.format('MMMM')}. Give a task a day, like “call the dentist friday”, or double-click a day to add one.</p>}
    </section>
  )
  // Its own popover's root, so the draft drawn in a day is what the popover is tied to; on the Calendar the page's root is that.
  return own ? <Popover open={!!add || !!(openedOwn && openedTask)} onOpenChange={(open) => void (!open && (setAdd(null), setOpenedOwn(null)))}>{plan}</Popover> : plan
}

/** The run's first week, and how many there are: every week from 1900 to 2200, far past any plan, drawn only near the screen. */
const EPOCH = dayjs('1900-01-01').startOf('week')
const WEEKS = 15_650
const weekAt = (index: number): Dayjs => EPOCH.add(index * 7, 'day')
// A day that is no day (an unreadable date) is this week: its place would be NaN, which the browser takes as the run's
// top, January 1900, and the page above was told that month.
const indexOf = (day: Dayjs): number => Math.round((day.isValid() ? day : dayjs()).startOf('week').hour(12).diff(EPOCH.hour(12), 'hour') / (7 * 24))
/** How long after a hand last moved the run (the wheel, a key, a press) a scroll still counts as the hand's. */
const HAND = 1000
/** The keys that scroll a box the browser's own way. */
const SCROLL_KEYS = new Set(['PageUp', 'PageDown', 'Home', 'End', ' ', 'ArrowUp', 'ArrowDown'])
const RUN_RULES = '[data-month-run] [data-outside] [data-day-number]:not([aria-current]) { color: var(--muted-foreground); font-weight: 400 } [data-month-run] [data-outside] :is([data-plan-more], [data-plan-task]) { --foreground: var(--muted-foreground); color: var(--foreground) } [data-month-run] [data-outside] :is([data-plan-more], [data-plan-task], [data-mark-flag]) :is(svg, img) { opacity: 0.5 }'
/** How long the wheel stays quiet before a gesture counts as over: longer than the gap between a fast wheel's notches. */
const IDLE = 140
/** A trackpad's glide follows the fingers' last step within two frames: the wheel quiet this long after a lift, there is none. */
const NO_GLIDE = 32
/** Sent further than this many weeks, the run sets off from this far short, there at once: the eye follows the last of the way, never a year of weeks streaming past. */
const FAR = 10
/** Weeks drawn past those in sight, above and below, so a fling never shows a row not yet drawn: 2 + 6 + 3, eleven in all. */
const OVER = 2
/** The month a week at the top names: the month of its last day, so a month is named once its first week reaches the top. */
const monthAt = (index: number): Dayjs => weekAt(index).add(6, 'day').startOf('month')
/**
 * One week of the run, drawn again only when what it shows changed (the month's data, the month named, its height),
 * never because the run scrolled: a fling draws just the weeks coming into sight.
 */
const RunWeek = memo(function RunWeek({ index, row, room, laid, week }: { index: number; row: number; room: number; laid: Laid; week: WeekDraw; said: unknown[] }): React.JSX.Element {
  // One pixel of the grid's line under each week, as between days. The month named dims the days outside it by a
  // rule the run writes (WeekRun), so a new month at the top draws no week again.
  return week(weekAt(index), room, laid, null, false, { top: index * row, height: row - 1 })
}, (a, b) => a.index === b.index && a.row === b.row && a.room === b.room && a.said.length === b.said.length && a.said.every((one, at) => one === b.said[at]))
type Laid = ReturnType<typeof layBars>
type WeekDraw = (monday: Dayjs, room: number, laid: Laid, shown: Dayjs | null, edge: boolean, place?: React.CSSProperties) => React.JSX.Element
/**
 * The month at the top of one Calendar's run while it scrolls, for its own heading alone to follow; null when no run is
 * up. One for each Calendar (made by its page, `makePassing`): one for the whole window, two Calendars side by side
 * each named the other's month, and the one closed took the heading of the one left with it (the owner, 15 Dec).
 */
export type PassingMonth = { get: () => Dayjs | null; set: (to: Dayjs | null) => void; listen: (one: () => void) => () => void }
export const makePassing = (): PassingMonth => {
  let now: Dayjs | null = null
  const heard = new Set<() => void>()
  return {
    get: (): Dayjs | null => now,
    set: (to: Dayjs | null): void => void (now?.format('YYYY-MM') !== to?.format('YYYY-MM') && ((now = to), heard.forEach((one) => one()))),
    listen: (one: () => void): (() => void) => (heard.add(one), () => void heard.delete(one))
  }
}
/** A run with no heading of its own to tell (the Journal's month). */
const UNHEARD = makePassing()
/** The month the run is passing, or `fallback`: what the Calendar's heading says in Month, drawn alone as the run scrolls. */
export function Passing({ fallback, say, of }: { fallback: Dayjs; say: (month: Dayjs) => string; of: PassingMonth }): string {
  return say(useSyncExternalStore(of.listen, of.get) ?? fallback)
}
/** Where the run was, kept for the page opened again on the same month: the week at its top. */
let kept: { month: string; index: number } | null = null

/**
 * The Calendar's weeks as one column that scrolls: the trackpad's own scroll and glide, then a firm spring onto a
 * week as the fingers lift, five weeks to the height of the box. Only the eleven weeks near the screen are drawn; the rest is room. As a new
 * month's first week reaches the top the heading names it (`Passing`) with one firm tap, and nothing else is drawn
 * again; the page above is told the month once the run comes to rest. Asked for another month
 * (the arrows, Today, a key), it glides there, or is there at once by a key or with Motion off or Reduce motion.
 */
function WeekRun({ body, row, held, still, bars, lines, sign, onShown, week, passing }: {
  /** This Calendar's own heading month, told as the run passes each month. */
  passing: PassingMonth
  body: React.RefObject<HTMLDivElement | null>
  row: number
  held: Dayjs
  still: boolean
  bars: Bar[]
  lines: (height: number) => number
  sign: (monday: Dayjs) => unknown[]
  onShown: (month: Dayjs) => void
  week: WeekDraw
}): React.JSX.Element {
  const heldKey = held.format('YYYY-MM')
  const [top, setTop] = useState(() => (kept?.month === heldKey ? kept.index : indexOf(held.startOf('month'))))
  // The month the run names now, read from the scroll; while the run glides where it was sent, it names nothing on the way.
  const named = useRef(heldKey)
  // The month named, for the days outside it to dim: kept here, so naming another draws only this rule again.
  const [dim, setDim] = useState(heldKey)
  const gliding = useRef(false)
  // While the run glides where it was sent, the week it is going to: every week on the way is drawn before it sets
  // off, so none is drawn while it moves (drawn on the way, each cost the glide a frame, and at its fastest the glide
  // outran them and showed bare rows).
  const [toward, setToward] = useState<number | null>(null)
  const placed = useRef(false)
  // The weeks drawn now, and whether a place on the run shows only those.
  const drawn = useRef<[number, number]>([0, -1])
  const inSight = (place: number): boolean => Math.floor(place / row) >= drawn.current[0] && Math.floor(place / row) + SCREEN <= drawn.current[1]
  const where = (el: HTMLElement): number => Math.floor(el.scrollTop / row + 0.02)
  // The week the run last came to rest on, or was sent to: where it is put back when something other than a hand moves it.
  const rest = useRef(top)
  // When a key or a press last went to the run (the wheel's own time is `wheeled`, below).
  const handled = useRef(-Infinity)
  const settle = (el: HTMLElement, tap: boolean): void => {
    const at = where(el)
    const month = monthAt(at)
    rest.current = at
    kept = { month: month.format('YYYY-MM'), index: at }
    setTop(at)
    if (month.format('YYYY-MM') === named.current) return
    named.current = month.format('YYYY-MM')
    setDim(named.current)
    passing.set(month)
    if (tap) edge()
  }
  // At rest, the page above is told the month: its reads, its arrows and Today follow from there.
  const resting = useRef<() => void>(() => {})
  resting.current = (): void => void (named.current !== heldKey && onShown(dayjs(`${named.current}-01`)))
  // Gone, the heading goes back to the page's own month.
  useEffect(() => () => passing.set(null), [])
  // Placed before the first paint, and kept on its week when the box changes height.
  useLayoutEffect(() => {
    const el = body.current
    if (!el || !row) return
    el.scrollTop = top * row
    rest.current = top
    placed.current = true
  }, [row]) // eslint-disable-line react-hooks/exhaustive-deps
  // The box laid out afresh keeps no scroll: its pane hidden and shown again, or moved in the page (a second Calendar
  // opened beside it, the split closed), the browser has it back at its top, January 1900, and tells no scroll, so the
  // weeks drawn (around the week it rests on) were far above what it showed: a blank grid under the day names, Today
  // too (the owner, 15 Dec). Each time the box is laid out again or comes back into sight, at rest, it is put back on
  // the week it rests on.
  const putBack = (): void => {
    const el = body.current
    if (!el || !row || !placed.current || gliding.current || landing.current || touching.current || moving.current) return
    if (Math.abs(el.scrollTop - rest.current * row) > 0.5) el.scrollTop = rest.current * row
  }
  const back = useRef(putBack)
  back.current = putBack
  useEffect(() => {
    const el = body.current
    if (!el) return
    const again = (): void => back.current()
    const sized = new ResizeObserver(again)
    const seen = new IntersectionObserver(again)
    sized.observe(el)
    seen.observe(el)
    return () => (sized.disconnect(), seen.disconnect())
  }, [body])
  // When the wheel last moved (a trackpad's glide sends wheel events too), and the frame that waits for it to go quiet.
  const wheeled = useRef(-Infinity)
  // Over the weeks while they move, so the days under the pointer do not light up and tip as they pass: one element
  // shown and hidden, nothing under it restyled (pointer-events on the weeks themselves restyled every day drawn).
  const shield = useRef<HTMLDivElement>(null)
  const moved = useRef(-Infinity)
  const quiet = useRef(0)
  const end = useRef<(landed?: boolean, tap?: boolean) => void>(() => {})
  // The spring taking the run onto a week, its speed as the wheel last gave it, whether the fingers are on the pad
  // (the Mac's word), whether the trackpad's glide after a lift may still be running, where a landing begun at the
  // lift set off from (a glide that follows after all turns it from there), and whether the run has moved since it
  // last rested.
  const landing = useRef<Landing | null>(null)
  const pace = useRef(0)
  const touching = useRef(false)
  const glide = useRef(false)
  const early = useRef<number | null>(null)
  const moving = useRef(false)
  const holding = useRef(0)
  useEffect(() => () => (cancelAnimationFrame(quiet.current), cancelAnimationFrame(holding.current), landing.current?.stop(), undefined), [])
  // Sent to another month by the page above: to its first week. By a key, or with Motion off, Reduce motion or
  // “Smooth scrolling” off, it is there at once. By the arrows and “Today” it glides on the app's own spring, the calm
  // one (lib/snap.ts): a second press turns it on its way, a touch or the wheel stops it where it is.
  useEffect(() => {
    const el = body.current
    if (!el || !row) return
    // Sent to the month it already names ("Today" in this month): where it rests, put back if the box has lost it.
    if (heldKey === named.current) return putBack()
    named.current = heldKey
    setDim(heldKey)
    passing.set(held.startOf('month'))
    const to = indexOf(held.startOf('month')) * row
    rest.current = to / row
    if (Math.abs(el.scrollTop - to) < 1) return
    const instant = still || byKeys() || glideWay() === 'instant'
    const near = Math.abs(el.scrollTop - to) <= FAR * row
    if (landing.current && gliding.current && !instant && near) return setToward(to / row), landing.current.aim(to)
    cancelAnimationFrame(holding.current)
    el.style.overflowY = ''
    landing.current?.stop()
    landing.current = null
    early.current = null
    gliding.current = false
    // (`void`: scrollTo answers with a promise in this Chromium, and an effect may only hand back a way to undo itself.)
    if (instant) return void el.scrollTo({ top: to, behavior: 'instant' })
    gliding.current = true
    const from = near ? el.scrollTop : to - Math.sign(to - el.scrollTop) * FAR * row
    if (!near) el.scrollTop = from
    setToward(to / row)
    const one = land(from, 0, to, (value) => void (el.scrollTop = value), (landed) => {
      landing.current = null
      setToward(null)
      // At rest it says the month and hides the shield; no tap: nothing was let go of.
      if (landed) end.current(true, false)
    }, CALM)
    if (one.running) landing.current = one
  }, [heldKey, held]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const el = body.current
    if (!el) return
    // While the weeks move, the shield is up: the days passing under the pointer neither light up nor tip.
    // Only a hand, or the run's own glide, moves it. The browser can move it too (a box laid out again, a place it puts
    // back), and its top is January 1900: read as a place, that told the page above it was 1900 (the owner, 14 Dec).
    // Such a move is undone, and names nothing: heard as a scroll, and as the scroll's end, which can come first.
    const strayed = (now: number): boolean => !!row && placed.current && !(gliding.current || landing.current || touching.current || 'edgeHeld' in el.dataset || now - Math.max(wheeled.current, handled.current) <= HAND) && Math.abs(el.scrollTop - rest.current * row) > 0.5
    const scrolled = (event: Event): void => {
      if (strayed(event.timeStamp)) return void (el.scrollTop = rest.current * row)
      moved.current = event.timeStamp
      moving.current = true
      if (shield.current?.hidden) shield.current.hidden = false
      if (!row || !placed.current) return
      if (gliding.current) return setTop(where(el))
      // A landing whose weeks are all drawn draws nothing on its way: a week drawn then (80ms of the development
      // build) held the page while the browser played the trackpad's glide on, past the week. It says where it is at rest.
      if (landing.current && inSight(el.scrollTop) && inSight(landing.current.to)) return
      settle(el, true)
    }
    // Onto a week, firmly (lib/snap.ts): the week the run is heading for, read from its speed, by a spring with no
    // bounce. While the trackpad's own glide is still running the run is held (it cannot scroll), so the glide's
    // last steps do not fight the spring; a new touch, or a mouse wheel's next notch, takes the run back at once.
    const free = (): void => void (cancelAnimationFrame(holding.current), (el.style.overflowY = ''), landing.current?.stop(), (landing.current = null), (early.current = null), (gliding.current = false))
    // Landed while the glide still runs: the run stays held until the glide's steps stop coming. A glide's end is not
    // an event the page is told of, so a frame looks at when the wheel last spoke.
    const letRun = (): void => {
      if (glide.current && performance.now() - wheeled.current <= 100) return void (holding.current = requestAnimationFrame(letRun))
      glide.current = false
      el.style.overflowY = ''
    }
    const within = (to: number): number => Math.max(0, Math.min((WEEKS - SCREEN) * row, to))
    // Never under fingers still on the pad: with the Mac's word that they are down, the run waits for them to lift.
    const snapNow = (speed: number, atLift = false): void => {
      if (!row || landing.current || !moving.current || touching.current) return
      cancelAnimationFrame(quiet.current)
      quiet.current = 0
      gliding.current = false
      const at = el.scrollTop
      const to = within(stopFor(at, speed, row))
      if (glide.current) el.style.overflowY = 'hidden'
      early.current = atLift ? at : null
      // Where the run really is, each frame: the browser plays a trackpad's glide on its own thread, and goes on doing
      // so until it hears the run is held, a frame later or, behind a busy frame, several. Pushed past its week that
      // way, the landing goes on to the next week the same way, from where the run is: never back.
      const real = (): number => {
        const now = el.scrollTop
        const one = landing.current
        // The way it is going now, from where the spring has it to its week (a glide come late may have turned it since it set off).
        const way = one ? Math.sign(one.to - one.at) : 0
        if (one && way && (now - one.to) * way > 0.5) one.aim(within((way > 0 ? Math.ceil(now / row) : Math.floor(now / row)) * row))
        return now
      }
      const one = land(at, speed, to, (value) => void (el.scrollTop = value), (landed) => {
        landing.current = null
        early.current = null
        if (landed) end.current(true, Math.abs(el.scrollTop - at) > 1)
        letRun()
      }, undefined, real)
      if (one.running) landing.current = one
    }
    const wheel = (event: WheelEvent): void => {
      const gap = event.timeStamp - wheeled.current
      wheeled.current = event.timeStamp
      // The run's speed, a second's worth, evened over its last few steps; read from the wheel, never from the page's layout.
      pace.current = gap > 100 ? 0 : pace.current * 0.5 + (event.deltaY / Math.max(4, gap)) * 1000 * 0.5
      // A step long after the last is no glide: a mouse wheel's notch, or fingers the Mac did not announce.
      if (gap > 100) glide.current = false
      if (landing.current && !glide.current) return free()
      // A glide's step after a landing begun at the lift (a busy frame held the step back): the landing turns for the
      // week the glide is heading to, from where it is and with the speed it has, and only ever further the glide's way.
      if (landing.current && early.current !== null) {
        const to = within(stopFor(early.current, pace.current, row))
        if ((to - landing.current.to) * Math.sign(pace.current) > 0) landing.current.aim(to, pace.current)
        return
      }
      // The fingers have lifted and the glide has slowed to under five weeks a second: it lands now, not when the glide dies away.
      if (glide.current && !landing.current && Math.abs(pace.current) < row * 5) snapNow(pace.current)
    }
    // The Mac's word that the fingers touched or lifted (main, as for Back and Forward's swipe; a probe says the same).
    const phase = (kind: string): void => {
      if (kind === 'began') return void ((touching.current = true), (glide.current = false), free())
      if (kind !== 'ended') return
      touching.current = false
      glide.current = true
      // Lifted from a flick, the trackpad's glide follows the fingers' last step within two frames, and the wheel says
      // when it has slowed. Lifted from rest there is no glide, and nothing says so but the wheel staying quiet: two
      // frames of that since its last step (already so when the fingers had stopped before they lifted, and then it
      // lands on this very frame), and the run lands from rest. It never waits to be sure: a glide that comes after
      // all turns the landing on its way (the wheel, above).
      cancelAnimationFrame(holding.current)
      const look = (now: number): void => {
        if (!glide.current || landing.current) return
        if (now - wheeled.current < NO_GLIDE) return void (holding.current = requestAnimationFrame(look))
        pace.current = 0
        snapNow(0, true)
      }
      look(performance.now())
    }
    const probed = (event: Event): void => phase(String((event as CustomEvent).detail))
    window.addEventListener('haligtree:swipe-phase', probed)
    const unhear = window.api.onSwipePhase?.(phase)
    // Come to rest once the whole gesture is over: onto the nearest week. A scroll ends after each notch of a mouse wheel
    // too; settled there, the glide back to a week cancelled the notches still to come and a fast wheel lost most of its
    // way. So without the Mac's word it waits until the wheel has been quiet a moment and the scroll has stopped. Done
    // here rather than by CSS scroll snap, which snaps only to weeks already drawn and so, sent a year away, pulled back
    // to the weeks it left. `tap`: one light tap as a run let go of lands on its week.
    // Nor while something carried holds it at an edge (lib/edge-scroll.ts): it rests once let go of.
    const ended = (landed = false, tap = landed): void => {
      if (!row || landing.current || touching.current || 'edgeHeld' in el.dataset) return
      if (!landed && strayed(performance.now())) return void (el.scrollTop = rest.current * row)
      if (performance.now() - wheeled.current < IDLE && !landed) {
        if (quiet.current) return
        // Read from the events' own times, never the scroll's place: read each frame, that made the page lay itself out again.
        const look = (now: number): void => {
          quiet.current = 0
          if (now - wheeled.current < IDLE || now - moved.current < 50) return void (quiet.current = requestAnimationFrame(look))
          end.current()
        }
        quiet.current = requestAnimationFrame(look)
        return
      }
      const near = Math.round(el.scrollTop / row) * row
      if (Math.abs(el.scrollTop - near) > 0.5) return (pace.current = 0), (glide.current = false), snapNow(0)
      gliding.current = false
      moving.current = false
      if (shield.current) shield.current.hidden = true
      settle(el, false)
      resting.current()
      // (A month's first week has had its firm tap on the way.)
      if (tap) detent()
    }
    end.current = ended
    const scrollEnded = (): void => ended()
    // A key counts only when it scrolls the run itself: the Calendar's own keys (G, g g, a day picked) move nothing here.
    const hand = (event: Event): void => void ((!(event instanceof KeyboardEvent) || SCROLL_KEYS.has(event.key)) && (handled.current = event.timeStamp))
    el.addEventListener('scroll', scrolled, { passive: true })
    el.addEventListener('scrollend', scrollEnded)
    el.addEventListener('keydown', hand)
    el.addEventListener('pointerdown', hand)
    el.addEventListener('wheel', wheel, { passive: true })
    return () => (el.removeEventListener('scroll', scrolled), el.removeEventListener('scrollend', scrollEnded), el.removeEventListener('wheel', wheel),
      el.removeEventListener('keydown', hand), el.removeEventListener('pointerdown', hand), window.removeEventListener('haligtree:swipe-phase', probed), unhear?.())
    // Heard once for the run's week height: put back on every draw (each week the run passed), the scroll, the wheel
    // and the Mac's touch word were let go of and heard again mid-fling. What changes between draws is read from refs.
  }, [row]) // eslint-disable-line react-hooks/exhaustive-deps
  const room = lines(row)
  // Drawn in steps of two weeks, so a fling commits a new set of weeks every other week rather than every week.
  const base = top - (top % 2)
  const far = toward === null ? base : toward - (toward % 2)
  const firstDrawn = Math.max(0, Math.min(base, far) - OVER)
  const lastDrawn = Math.min(WEEKS - 1, Math.max(base, far) + SCREEN + OVER)
  useLayoutEffect(() => void (drawn.current = [firstDrawn, lastDrawn]), [firstDrawn, lastDrawn])
  // Each day drawn is marked when it is outside the month named, straight on the page: naming another month restyles
  // only the days that change, never the window. Only when the month named or the weeks drawn change: run on every
  // draw (each week the run passed), it looked through every day drawn for nothing.
  useLayoutEffect(() => {
    for (const cell of body.current?.querySelectorAll<HTMLElement>('[data-day]') ?? []) {
      const out = !cell.dataset.day?.startsWith(`${dim}-`)
      if (out !== cell.hasAttribute('data-outside')) cell.toggleAttribute('data-outside', out)
    }
  }, [dim, firstDrawn, lastDrawn, bars, body])
  // Each week's bars, laid out once for the bars as they are: drawn again as the run passed, every week was laid out twice.
  const laidFor = useMemo(() => ({ bars, weeks: new Map<number, { laid: Laid; said: string }>() }), [bars])
  const laidAt = (index: number): { laid: Laid; said: string } => {
    const known = laidFor.weeks.get(index)
    if (known) return known
    if (laidFor.weeks.size > 400) laidFor.weeks.clear()
    const monday = weekAt(index)
    const laid = layBars(bars, dayKey(monday), dayKey(monday.add(6, 'day')))
    const one = { laid, said: laid.placed.map(({ bar, from, to, lane }) => `${bar.key}:${from}:${to}:${lane}`).join() }
    laidFor.weeks.set(index, one)
    return one
  }
  // The run places itself from the month its step names (`held`, and `kept` within that month), so the pane never
  // keeps or puts back its scroll (PLACED): put back by distance, or set to its top as a step without it was returned
  // to, it scrolled to 1900, told the page that month, and Back gained a step (back-nav journey, 3 Dec).
  return (
    <div ref={body} {...{ [PLACED]: '' }} data-month-scroll data-month-run={dim} data-cal-body data-unfaded className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:none]">
      {/* The days outside the month named, dimmed as on Home's month. A rule that never changes: rewritten for each month, it made the whole window restyle. */}
      <style>{RUN_RULES}</style>
      <div ref={shield} hidden aria-hidden className="sticky top-0 z-20" style={{ height: row * SCREEN, marginBottom: -row * SCREEN }} />
      <div style={{ height: WEEKS * row }} className="relative">
        {row > 0 && Array.from({ length: lastDrawn - firstDrawn + 1 }, (_, at) => {
          const one = laidAt(firstDrawn + at)
          return <RunWeek key={firstDrawn + at} index={firstDrawn + at} row={row} room={room} laid={one.laid} week={week} said={[one.said, ...sign(weekAt(firstDrawn + at))]} />
        })}
      </div>
    </div>
  )
}

/**
 * A picture a day earned (owner, 29 Nov: "drawings on current calendar days? or some of them?", the month of film
 * posters and the month of ink sketches on the board): the first picture the person kept that day, and how many more.
 * Ordinary days stay empty, so the full ones mean something.
 */
export type DayPicture = { src: string; more: number; title: string }

/**
 * The day's picture, laid in its lower corner like a print stuck on a planner's page: a white edge, a hair of tilt; a
 * busy day says "+N" inside its corner. It lives in the room the day's date and things leave under them
 * ([data-day-picture-room]), never on top of words: a day with no room left shows none (main.css hides it there).
 * Owner, 3 Dec: the picture sat over the date and over "Run the Voight-Kampff test".
 */
function DaySticker({ one, day }: { one: DayPicture; day: Dayjs }): React.JSX.Element {
  const [small, setSmall] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    void smallPicture(one.src).then((got) => live && setSmall(got || one.src), () => live && setSmall(one.src))
    return () => void (live = false)
  }, [one.src])
  const tilt = [-3, 2, -1.5, 3, -2.5, 1.5, -1][day.date() % 7]
  return (
    <span aria-hidden data-day-picture-room className="pointer-events-none flex min-h-0 flex-1 basis-0 items-end justify-end pt-1.5 pr-0.5 pb-0.5">
      <span data-day-picture={one.more || ''} className="relative block h-full max-h-24 aspect-[4/5] rounded-[2px] bg-[#fbf8f1] p-[0.1765rem] shadow-[0_1px_2px_rgb(40_30_20/0.25),0_4px_10px_-4px_rgb(40_30_20/0.3)] transition-opacity duration-300"
        style={{ rotate: `${tilt}deg`, opacity: small ? 1 : 0 }}>
        {small && <img src={small} alt="" draggable={false} decoding="async" className="size-full rounded-[1px] object-cover" />}
        {one.more > 0 && <span className="absolute top-1 right-1 rounded-full bg-foreground px-1.5 text-[0.5882rem] leading-4 font-semibold text-background tabular-nums">+{num(one.more)}</span>}
      </span>
    </span>
  )
}

function Cell({ wide, day, lines: all0, today, outside, count, caught, sky, flags, adding, onAdd, onPress, onPick, menu, onDay, onLine, onPickLine, lineMenu, onItem, room, reserve = 0, unseen = 0, extra: given = [], picture, fresh: made }: {
  fresh?: string[] | null
  /** The picture the day earned, under its date and things. */
  picture?: DayPicture
  /** A press on the day's empty part, which may become a drag across days. */
  onPress?: (event: React.PointerEvent) => void
  /** Room for each thing by name; narrow (a small window), a dot for each and the count. */
  wide: boolean
  day: Dayjs
  /** Lines kept empty under the date for the week's bars. */
  reserve?: number
  /** Bars across this day its week has no lane for: counted in its “+N”. */
  unseen?: number
  extra?: React.ReactNode[]
  /** The chip lines a day's height holds. */
  room: number
  lines: Line[]
  today: string
  outside: boolean
  count: number
  /** Captures that day; 0 a day with none, undefined no mark. */
  caught?: number
  /** The weather the day kept, drawn in its corner. */
  sky?: DaySky
  flags: ReturnType<typeof marksOn>
  adding: boolean
  onAdd: () => void
  /** A click on the day's empty part picks it, and a double-click adds; left out, a click adds. */
  onPick?: () => void
  /** The day's own right-click menu, on its empty part. */
  menu?: () => RowItem[]
  onDay: (day: string) => void
  /** A line opened: a click on it, or ↵. `at` is the line itself, for its popover to be tied to. */
  onLine: (line: Line, at?: HTMLElement | null) => void
  /** A line clicked: picked. Left out where the page marks what is picked itself (the Calendar). */
  onPickLine?: (line: Line) => void
  /** A task's own right-click menu, on its line. */
  lineMenu?: (line: Line) => RowItem[]
  /** Where what a marked day points at opens. */
  onItem: (type: string, id: string) => void
}): React.JSX.Element {
  const key = dayKey(day)
  const { setNodeRef, isOver } = useDroppable({ id: key })
  // As many one-line chips as the day has room for (each marked day takes one), events first. All of them when they
  // fit; otherwise one line is kept for "+N more", which opens the rest.
  // The new event or task being written here (its key 'draft', cal-add.tsx DraftMark) is drawn whatever the room: in a
  // narrow day, beside its date; wide, first, never folded into "+N more". Left out, N in a small window's month opened a
  // popover tied to no day (item 60).
  const draft = given.find((one) => isValidElement(one) && one.key === 'draft')
  // What was just made or put here keeps its line, first, whatever the day holds: never folded at once into "+N more"
  // the moment it is made (each time of a repeating one). While a draft is still there (its own, leaving), the draft holds that line.
  const named = (one: React.ReactNode, id: string): boolean => isValidElement(one) && typeof one.key === 'string' && (one.key === id || one.key.startsWith(`${id}@`))
  const fresh = made?.find((id) => given.some((one) => named(one, id)) || all0.some((line) => line.kind !== 'back' && line.task.id === id))
  const ours = (one: React.ReactNode): boolean => !!fresh && named(one, fresh)
  const freshEvent = draft ? undefined : given.find(ours)
  const freshTask = fresh ? all0.find((line) => line.kind !== 'back' && line.task.id === fresh) : undefined
  const freshLine = draft ? undefined : freshTask
  const lines = freshTask ? all0.filter((line) => line !== freshTask) : all0
  // A goal on its due day keeps its line as the day's own marks do (a milestone), never folded into "+N more": a busy
  // day hid it, and the day it is due is the one thing that day must say (calendar-view.tsx goalChips, keys "goal:…").
  const goals = given.filter((one) => isValidElement(one) && typeof one.key === 'string' && one.key.startsWith('goal:'))
  // Saved while its draft is still leaving, it is not counted in "+N more" for that moment: the draft is it.
  const extra = given.filter((one) => one !== draft && !ours(one) && !goals.includes(one))
  const held = !!(freshEvent || freshLine)
  // The lines the day has, counted out: what is being made, then goals, then its marks. A day with none left once counted
  // on one all the same, and its goal and its "+2 more" shared a line, the goal's name cut through the middle (22 Dec).
  const free = Math.max(0, room - (draft || held ? 1 : 0))
  const pinned = goals.slice(0, free)
  const marked = flags.slice(0, free - pinned.length)
  const roomy = free - pinned.length - marked.length
  const folded = unseen + goals.length + flags.length - pinned.length - marked.length
  // Come in where no draft stood, it makes its own line: it opens and the day's other things glide down.
  // Where another just-made one stood (one put down after it), it takes that line by fading in, as where a draft stood.
  const drafted = useRef(false)
  useEffect(() => void (drafted.current = !!draft || held))
  const total = unseen + given.length - (draft ? 1 : 0) + all0.length + flags.length
  const all = !folded && extra.length + lines.length <= roomy
  const events = all ? extra : extra.slice(0, Math.max(0, roomy - 1))
  const shown = all ? lines.length : Math.max(0, roomy - 1 - events.length)
  const hiddenCount = folded + extra.length - events.length + lines.length - shown
  const weekend = day.day() === 0 || day.day() === 6
  const gone = key < today
  // One count, in one look and the same words, whatever it hides (only tasks, or events too): it changing its words
  // under a drop read as two different controls (6 Dec). With no line left under the date, it stands beside the date, its number alone.
  const beside = roomy < 1
  const more = !hiddenCount ? null : hiddenCount > lines.length - shown
    ? <button type="button" data-plan-more-events onClick={() => (chime('open'), onDay(key))} aria-label={`${num(hiddenCount)} more on ${day.format('dddd D MMMM')}`} className={MORE_LOOK}>+{num(hiddenCount)}{!beside && ' more'}</button>
    : <More day={day} lines={lines} hidden={hiddenCount} beside={beside} gone={gone} onDay={onDay} onLine={onLine} />
  // A small window's day says its count in the same place: with no height for its dots under the date they were cut away
  // whole, and a full month read as an empty one (22 Dec).
  const tucked = !wide && room < 1 && total > 0 && !draft
  const counted = { type: 'button' as const, 'data-month-dots': total, 'aria-label': `Open ${day.format('dddd D MMMM')}: ${plural(total, 'thing')}`, onClick: () => (chime('open'), onDay(key)) }
  const late = gone && all0.some((line) => line.kind === 'planned' || line.kind === 'due')
  // The day's empty part: anywhere in it that is not one of its things (each a button of its own) nor the draft being written.
  const empty = (event: React.MouseEvent): boolean => !(event.target as Element).closest('button, a, [role="button"], [data-cal-draft]')
  // Under the pointer a day takes a very faint fill (2 to 3% of the ink over what it rests at), so it is plain which day a click or a double-click is about.
  const rest = weekend && !outside ? 'bg-[color-mix(in_oklab,var(--background)_98%,var(--foreground))] hover:bg-[color-mix(in_oklab,var(--background)_95.5%,var(--foreground))]' : 'bg-background hover:bg-[color-mix(in_oklab,var(--background)_97.5%,var(--foreground))]'
  const cell = (
    <div ref={setNodeRef} data-day={key} data-outside={outside || undefined} data-shown={shown} data-planned={all0.length || undefined} data-opened={count ? openedLevel(count) : undefined} data-captured={caught === undefined ? undefined : caught && caughtLevel(caught)} data-late={late || undefined} data-weekend={weekend || undefined}
      onPointerDown={onPress && ((event) => empty(event) && onPress(event))}
      onClick={(event) => empty(event) && (onPick ? onPick() : (chime('tap'), onAdd()))}
      onDoubleClick={onPick ? (event) => empty(event) && onAdd() : undefined}
      data-picture={picture ? '' : undefined}
      className={`group/day relative flex min-h-0 min-w-0 cursor-pointer flex-col overflow-hidden p-1.5 transition-colors ${onPress ? 'select-none' : ''} ${isOver ? 'bg-accent ring-1 ring-foreground/25 ring-inset' : adding ? 'bg-[color-mix(in_oklab,var(--foreground)_7%,var(--background))]' : rest} ${outside ? '[&_:is([data-plan-more],[data-plan-task])]:[--foreground:var(--muted-foreground)] [&_:is([data-plan-more],[data-plan-task])]:text-foreground [&_:is([data-plan-more],[data-plan-task],[data-mark-flag])_:is(svg,img)]:opacity-50' : ''}`}>
      {/* A count tucked beside the date ends where the day's weather does, off the day's own line: at the smallest window it stood on it (22 Dec). */}
      <div className={`flex items-center ${tucked ? 'gap-0.5' : 'gap-1.5'}`}>
        <button type="button" onClick={() => (chime('open'), onDay(key))} aria-label={`Open ${day.format('dddd D MMMM')}${picture ? `. ${picture.more ? `${num(picture.more + 1)} pictures` : 'A picture'} kept` : ''}${count ? `. Opened ${APP_NAME}${count > 1 ? ` ${num(count)} times` : ''}` : ''}${caught ? `. ${plural(caught, 'note')} caught` : caught === 0 ? '. No note caught' : ''}`}
          aria-current={key === today ? 'date' : undefined}
          data-day-number className={dayNumberLook(key === today, !!outside, day.date() === 1)}>
          {/* Beside a tucked count there is no room for the month's name: “1 Jan” pushed its “+2” out of the day (22 Dec). */}
          {day.date() === 1 && !tucked ? day.format('D MMM') : day.date()}
        </button>
        {/* The dots say what the day held: a click opens the day's page, where it is. */}
        {(count > 0 || caught !== undefined) && (
          <Tip label={`${[count ? `Opened ${APP_NAME}${count > 1 ? ` ${num(count)} times` : ''}` : '', caught ? `${plural(caught, 'note')} added` : caught === 0 ? 'No notes added' : ''].filter(Boolean).join(', ')}. Click to open the day`}>
            <button type="button" data-day-dots tabIndex={-1} onClick={() => (chime('open'), onDay(key))} className="flex h-5 items-center rounded-sm px-1 transition-colors hover:bg-accent"><DayDots opened={count} caught={caught} /></button>
          </Tip>
        )}
        {wide && beside && more}
        {/* Two figures give up the count's own padding, and past 99 it says so: “+11” was cut to “+1” (25 Dec). Its label says the number whole. */}
        {tucked && <button {...counted} className={`${MORE_LOOK} -mr-1 ml-auto ${total > 9 ? 'px-0!' : ''}`}>{total > 99 ? '99+' : `+${num(total)}`}</button>}
        {sky && !tucked && <Tip label={`${SKY_WORD[sky.sky][0].toUpperCase()}${SKY_WORD[sky.sky].slice(1)}${sky.said ? `: ${sky.said}` : ', set by you'}`}><span data-day-weather={sky.sky} className="ml-auto grid shrink-0"><SkyMark sky={sky.sky} size={14} /></span></Tip>}
        {/* Narrow, the draft stands on the date's own row, beside it: under it there is no room, and it pushed the date up out of the day. */}
        {!wide && isValidElement<{ style?: React.CSSProperties }>(draft) && cloneElement(draft, { style: { ...draft.props.style, flexShrink: 1, minWidth: 0, marginTop: 0 } })}
      </div>
      {/* The bars' lanes; a bar's chip keeps its own 2px under the date, as every tinted chip does. */}
      {reserve > 0 && <span aria-hidden className="shrink-0" style={{ height: reserve * LINE() }} />}
      {/* Wide enough, each thing by name; narrow (a small window), a dot for each and the count, never words cut to a letter. */}
      {/* A day's picture takes only what its lines leave: its own padding took 3px off a full day's last line (22 Dec). */}
      {wide && <div className={`flex flex-col overflow-hidden ${picture && !outside ? 'shrink-0' : 'min-h-0 flex-1'}`}>
        {draft}
        {held && (<FreshLine key={`fresh:${fresh}`} grow={!drafted.current}>{freshEvent ?? <LineChip line={freshLine!} late={gone} onOpen={onLine} onPick={onPickLine} menu={lineMenu} />}</FreshLine>)}
        {marked.map((one) => <MarkLine key={one.id} one={one} onItem={onItem} onDay={onDay} />)}
        {pinned}
        {events}
        {lines.slice(0, shown).map((line) => <LineChip key={lineKey(line)} line={line} late={gone} onOpen={onLine} onPick={onPickLine} menu={lineMenu} />)}
      </div>}
      {/* "+N more" sits outside the clipped list, so it is never cut. */}
      {wide && !beside && more && <div className="shrink-0">{more}</div>}
      {total > 0 && !wide && !tucked && (
        <button {...counted}
          className="flex h-5 min-w-0 shrink-0 items-center gap-1 rounded-sm px-1 text-meta text-(--mf-muted-strong) tabular-nums hover:bg-accent">
          <span aria-hidden className="flex gap-0.5">{Array.from({ length: Math.min(3, total) }, (_, at) => <span key={at} className={`size-1.5 rounded-full ${gone && all0.length ? 'bg-[var(--tt-color-text-orange)]' : 'bg-foreground/55'}`} />)}</span>
          {num(total)}
        </button>
      )}
      {/* Last, in the room the date and the day's things leave: never above the date, never over a word. */}
      {picture && !outside && <DaySticker one={picture} day={day} />}
    </div>
  )
  return menu ? <RowMenu items={menu}>{cell}</RowMenu> : cell
}

/** A marked day's line in a day: clicked to open what it belongs to, right-clicked for its menu, dragged to another day. */
function MarkLine({ one, onItem, onDay }: { one: Milestone; onItem: (type: string, id: string) => void; onDay: (day: string) => void }): React.JSX.Element {
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({ id: `mark:${one.id}`, data: { mark: one } })
  return <MarkChip ref={setNodeRef} one={one} open={onItem} onOpenDay={(day) => (chime('open'), onDay(day))} {...attributes} {...listeners}
    className={`touch-none ${isDragging ? 'mf-carried-place' : ''}`} />
}

/** Something across several days, drawn as one bar per week it touches; `render` gets the first day shown of it in that week. */
export type Bar = { key: string; from: string; to: string; render: (day: string) => React.ReactNode }

/** A day's thing just made or put there, coming into its line: by fading in where its draft stood, otherwise by opening
 * a line's height as it fades in, so the things under it glide down (main.css `mf-fresh`). */
function FreshLine({ grow, children }: { grow: boolean; children: React.ReactNode }): React.JSX.Element {
  const [opens] = useState(grow)
  return <div data-cal-fresh className={`grid shrink-0 ${opens ? 'mf-fresh-grow' : 'mf-fresh'}`}>{children}</div>
}

/** How many lanes the bars across a week's day `at` (0 is Monday) reach down to, of the `lanes` drawn. */
const lanesOn = (laid: ReturnType<typeof layBars>, at: number, lanes = laid.lanes): number =>
  Math.max(0, ...laid.placed.filter(({ from, to, lane }) => lane < lanes && from <= at && to >= at).map(({ lane }) => lane + 1))

/** The bars that touch a week (from Monday to Sunday), each in the first lane where it fits. */
function layBars(bars: Bar[], monday: string, sunday: string): { placed: { bar: Bar; from: number; to: number; lane: number }[]; lanes: number } {
  const index = (key: string): number => Math.round(dayjs(key).hour(12).diff(dayjs(monday).hour(12), 'hour') / 24)
  const ends: number[] = []
  const placed = bars.filter((bar) => bar.from <= sunday && bar.to >= monday).sort((a, b) => a.from.localeCompare(b.from) || b.to.localeCompare(a.to)).map((bar) => {
    const from = Math.max(0, index(bar.from))
    const to = Math.min(6, index(bar.to))
    let lane = ends.findIndex((end) => end < from)
    if (lane < 0) lane = ends.length
    ends[lane] = to
    return { bar, from, to, lane }
  })
  return { placed, lanes: ends.length }
}

/** Where the last press went down, so a click at the end of a carry or a stretch (the pointer far from it) is not a click. */
let pressed = { x: 0, y: 0 }
if (typeof window !== 'undefined') window.addEventListener('pointerdown', (event) => void (pressed = { x: event.clientX, y: event.clientY }), true)

/**
 * A click on a task or an event on the Calendar opens it, as a row of Upcoming does; with ⇧ or ⌘ held it only picks it
 * (ringed, for ↵, ⌫ and ⌘K), and the click that ends a carry or a stretch opens nothing. ↵ and Space always open.
 */
export const clickOpens = (event: React.MouseEvent): boolean =>
  event.detail === 0 || (!event.shiftKey && !event.metaKey && Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) < 4)

/**
 * A task's or a note's line in a day. A task's is dragged to move it and opened by a click or ↵, as an event's chip is
 * (⇧- or ⌘-click only picks it); in the list "+N more" opens (`drag` off), a click opens it too, as a row of any list
 * does. A note coming back opens on a click: it is a way to its note.
 */
function LineChip({ line, late, onOpen, onPick, menu, drag = true }: { line: Line; late: boolean; onOpen: (line: Line, at?: HTMLElement | null) => void; onPick?: (line: Line) => void; menu?: (line: Line) => RowItem[]; drag?: boolean }): React.JSX.Element {
  const movable = drag && (line.kind === 'planned' || line.kind === 'due')
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({ id: `${lineKey(line)}${drag ? '' : ':more'}`, data: { line }, disabled: !movable })
  const title = line.kind === 'back' ? line.one.title : taskName(line.task.title).text
  // Due is a deadline: its mark and colour. Late on a day gone by says so; getting ready and coming back say what they are.
  const tone = line.kind === 'due' ? (late ? 'late' : 'deadline') : line.kind === 'planned' && late ? 'late' : undefined
  const said = line.kind === 'due' ? 'Due: ' : line.kind === 'ready' ? 'Get ready: ' : line.kind === 'back' ? 'Back: ' : late ? 'Late: ' : ''
  const Icon = line.kind === 'due' || line.kind === 'ready' ? CalendarClock : line.kind === 'back' ? Telescope : null
  const chip = (
    <Tip label={isDragging ? '' : `${said}${title}`}>
    <button ref={setNodeRef} type="button" data-plan-task={line.kind === 'back' ? '' : line.task.id} data-plan-kind={line.kind} {...(movable ? attributes : {})} {...(movable ? listeners : {})}
      onClick={(event) => line.kind === 'back' || !drag || clickOpens(event) ? onOpen(line, drag ? event.currentTarget : null) : onPick?.(line)}
      // Its own: a double-click on the day around it starts something new there.
      onDoubleClick={(event) => event.stopPropagation()}
      {...loud(tone, `mf-hit relative flex h-5 min-w-0 shrink-0 items-center gap-1 rounded-sm px-1 text-left text-control leading-snug transition-colors hover:bg-accent ${tone ? '' : line.kind === 'planned' ? 'text-foreground' : 'text-foreground/85'} ${isDragging ? 'mf-carried-place' : ''} ${movable ? 'touch-none' : ''}`)}>
      {Icon ? <Icon className="size-3 shrink-0" /> : <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-current opacity-70" />}
      <span dir="auto" className="truncate">{title}</span>
      {line.kind !== 'back' && <KidsCount bare id={line.task.id} kids={line.kids} />}
    </button>
    </Tip>
  )
  return menu && line.kind !== 'back' ? <RowMenu items={() => menu(line)}>{chip}</RowMenu> : chip
}

/** "+N more": click it, or rest the pointer on it, to see everything the day holds; its date there opens the day's page. */
/** A Month day's count of what it has no room to name, the one look for it ("+N more", quiet). */
const MORE_LOOK = 'mf-hit relative h-5 shrink-0 cursor-pointer truncate rounded-sm px-1 text-left text-xs text-muted-foreground tabular-nums hover:bg-accent hover:text-foreground'

function More({ day, lines, hidden, beside, gone, onDay, onLine }: { day: Dayjs; lines: Line[]; hidden: number; /** Beside the date: its number alone. */ beside: boolean; gone: boolean; onDay: (day: string) => void; onLine: (line: Line) => void }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  // Opened by resting the pointer on it, it comes quietly: a sound there would be heard as a press.
  const later = (to: boolean, ms: number): void => (window.clearTimeout(timer.current), void (timer.current = window.setTimeout(() => (to && quietFor(150), setOpen(to)), ms)))
  const hover = { onPointerEnter: () => later(true, 250), onPointerLeave: () => later(false, 180) }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <button type="button" data-plan-more {...hover} onClick={() => (chime('open'), window.clearTimeout(timer.current), setOpen(true))} aria-label={`${num(hidden)} more on ${day.format('dddd D MMMM')}`}
          // Quiet, as a count of what is under the fold: "+26 more" in full ink on today was the loudest thing in the
          // month, beside days that held one line each (3 Dec pass).
          className={MORE_LOOK}>
          +{num(hidden)}{!beside && ' more'}
        </button>
      </PopoverAnchor>
      {/* The islanded popover's frame (the marked-day popover, milestones.tsx): the day as its heading, which opens the
          day's page, over an island holding everything the day has. */}
      <PopoverContent data-plan-popover side="right" align="start" className={`w-64 gap-0 p-3 ${POP_ISLANDS}`} {...hover} onOpenAutoFocus={(event) => event.preventDefault()}>
        <Island compact title={<button type="button" onClick={() => (chime('open'), setOpen(false), onDay(dayKey(day)))} className="-mx-1 cursor-pointer rounded-sm px-1 text-left hover:bg-accent">{day.format('dddd D MMMM')}</button>}>
          <div className="flex flex-col gap-0.5 p-1">
            {lines.map((line) => <LineChip key={lineKey(line)} line={line} late={gone} drag={false} onOpen={(one) => (setOpen(false), onLine(one))} />)}
          </div>
        </Island>
      </PopoverContent>
    </Popover>
  )
}
