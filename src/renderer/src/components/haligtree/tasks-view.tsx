import { flushSync } from 'react-dom'
import { PlainField, type PlainHandle } from './presets'
import { FloatingSwitch, SEG_LIT, SEG_TRACK, TabChips, TopCountChips } from './tab-chips'
import { TaskGoal } from './task-goal'
import { aboutLines, repeatChoices, sayRepeat } from './task-about'
import { askProject, groupTasks, moveToProject, projectPath, projects, ungroupTasks, useProjects, useTaskGroups, useTaskSections } from '@/lib/projects'
import { isKey, keySaid } from '@/lib/keys'
import { ProjectMark } from './side-folder-section'
import { GroupHeading, SectionHeading } from './projects-view'
import { LengthMark } from './length-mark'
import { DROP_LIT, SortableList, SortableRow } from './sortable'
import type { Stands } from './carry'
import { Branches } from './branches'
import { KidsFold } from './kids-fold'
import { createContext, Fragment, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useSameWords } from '@/lib/same-words'
import { remindersItem } from '@/lib/reminders'
import { useToday } from '@/lib/use-today'
import { SnoozedChip } from './everything'
import { PractiseIt } from './practise-it'
import { ReadsIn, useReading } from '@/lib/reads-in'
import { Highlight, useFluidHover } from './glide'
import type { Editor, JSONContent } from '@tiptap/core'
import { AlignLeft, CalendarArrowUp, CalendarDays, CalendarRange, Info, ChevronRight, CircleX, Ellipsis, Inbox as InboxIcon, ListTree, Plus, RotateCw, Square, Ban, Sun, Sunrise, Tag, Cloud as SomedayMark, ChevronsDownUp, ChevronsUpDown } from 'lucide-react'
import { saveImage } from '@/extensions/image-drop'
import { hrefFor, looksLikeAddress } from '@/extensions/link-tidy'
import { tagTint } from './tag-icon'

import { HaligtreeEditor } from '../haligtree'
import { chime, step } from '@/lib/sound'
import { LinkChip, TaskLink } from './task-site'
import { addressesIn } from '../../../../main/task-links'
import { orderNumbers } from '../../../../main/task-order'
import { realNotes } from '../../../../main/task-notes'
import { typeSaid } from '@/lib/capture-links'
import { Apart } from '@/lib/apart'
import { afterPaint, call, focusToolsShown, useFocusTools, splitTags, unloaded, useLastAsked, useLive, haligtree, when, whenInLine, type Focus, type Made, type Session, type Settings, type Subtask, type Task, type TaskFull, type TaskPatch } from '@/lib/haligtree'
import { useKept as useStepKept, useNav, useOpened } from '@/lib/nav'
import { binItem, moveToBin, useCameBack } from '@/lib/to-bin'
import { BesideContext, useShowInList, useShowLine } from '@/lib/show-in-list'
import { readAhead, readFresh, readNow, useAfterFirstPaint } from '@/lib/early-read'
import { NoteComing } from './note-coming'
import { SpanStrip } from './span-strip'
import { dayWas, doneIn, useEvery, useHeld, giveDay, putDayBack, touchedNow, touches, isNewTask, newestFirst, fromBefore, gotDone, running, setSpan, spanOf, spanSaid, spanWords, touchToday, TOUCH_SAID, BUCKETS, READY_LEADS, bucket, closeTask, homeOf, nestSubtasks, noDate, onTab, standsIn, threeOf, todayParts, TASK_ORDERS, waitsOnTask, type TaskTab, gettingReady, makeTask, renameTask, onToday, placed, readySaid, snooze, snoozeDays, snoozeItems, snoozed, taskName, taskToNote, toNoteItem, toFolderItem , topCount, topName, topSaid, topWord , kidCounts, typeName, useKidFolds, useTypedName } from '@/lib/tasks'
import { dateIn, PRIORITY_NAMES, type ReadTask } from '../../../../main/task-words'
import { arrayMove } from '@dnd-kit/sortable'
import { openRows, placeOf, ROWS_MOVING, shutRows } from '@/lib/row-folds'
import { NameInPlace } from './name-in-place'
import { short, useMinute } from '@/lib/clock'
import { LitWords, PriorityRing, PriorityWord, TaskInput, keptIn, ownWords, planFor, setPriority, tickRing, tickSaid, useKept } from './task-input'
import { TaskPeople } from '@/lib/task-people'
import { ListSearch, useArrivals } from './note-list'
import { TagRow, TAGS_ON_PAGE } from './tag-picker'
import { Empty, NoMatch, Island, Kbd, Page, PANEL_FIELD, PanelRow, Prop, PropInput, Props, Rolling, Tags, sayNow, toast, refuse, whyFailed, useListKeys, typing, VirtualList, OpenHead, OpenWords, Stepper, quietly, AppNamed, undoably } from './ui'
import { SideHint } from './ui'
import { OverDraft } from './over-draft'
import { Chip, Display, arrange, fadeSides, useView, type Facet } from './display'
import { startGoal } from './goals-view'
import { ThreeMark, saveThree } from './day-list'
import { DayLine, lightTaskWords, type LineHandle } from './day-line'
import { type AtLink } from './at-notes'
import { MatrixView, matrixOnAll } from './matrix-view'
import { readLines, tasksOf, tasksSaid } from '../../../../main/day-lines'
import { DatePicker } from './date-picker'
import { placeFor } from './picker-at'
import { Lineage } from './lineage'
import { TaskRemindBefore } from './calendar-events'
import { TomorrowBox } from './tomorrow-lines'
import { RowMenu, copy, copyLinkItem, type RowItem } from './row-menu'
import { shortenLine, tidyNames } from './names-preview'
import { useHas } from '@/lib/needs'
import { Input } from '@/components/ui/input'
import { Command, CommandItem, CommandList } from '@/components/ui/command'
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Tip, jumpTo } from '@/components/haligtree/ui'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { LateMenu, forMany } from './late-tasks'
import { Button, buttonVariants } from '@/components/ui/button'
import { Rest } from './scenery'
import { OptionsMenu } from './options-menu'
import { deadlineLoud, deadlineSaid, loud, loudOf } from '@/lib/loud'
import { stickOnDesktop } from './sticky-note'
import { TaskLog } from './task-log'
import { LiveDot, SessionDot, TaskSpent, heldStill, useTaskTime, type TaskTime } from './task-time'
import { SiteBlockField } from './site-block-field'
import { TaskSites } from './task-sites'
import { FileText, Footprints, Globe } from 'lucide-react'
import { siteAt, siteSaid as siteName, throughOf } from '../../../../main/site-hosts'
import { RoutineNumbers, TaskFocusNumbers } from './focus-stats'
import { GlossButton, GlossLine } from './gloss-line'
import { dated, dayjs, dayKey, num, plural, spelled, startOfDay } from '../../../../main/dates'
import { AnimatePresence, motion } from 'motion/react'
import { Marked } from './shortcut-sheet'
import { detent } from '@/lib/haptics'
import { Hourglass as HourglassMark } from 'lucide-react'
import { EASE, EASING, glideWay, shift, still } from '@/lib/motion'
import { expectBack, opens } from '@/lib/room'
import { useAsRead } from '@/lib/as-read'
import { notes, privateMany, useOpenOver, type Day } from '@/lib/notes'
import { ISLANDS, privateLine } from '@/lib/one-or-many'
import { ProgressBar } from './progress-bar'
import { SessionFooter } from './session-footer'
import { Example } from './example'
import { useFreshAway } from '@/lib/fresh-away'
import { exampleTasks } from '@/lib/examples'
import { GHOST, GhostText } from './ghost'
import { cn } from '@/lib/cn'
import { useHere } from '@/lib/split'
import { openItems } from '@/lib/open-ways'
import { budgetSaid, frogOn, markFrog, hoursSaid, minutesLeft, plannedMinutes } from '@/lib/day-plan'
import { useMeetingsLeft } from './week-fit'
import { dayClosed, openCloseDay } from './close-day'
import { abandonNow, sessionLines } from '@/lib/abandon'
import { useTaskPick } from './task-pick'
import { PICKED } from './row-shape'
import { runAt } from '@/lib/picked-run'
import { whenTaken } from '@/lib/field-left'
import { soon } from '@/lib/soon'
import { whenDrawn } from '@/lib/when-drawn'
import { openFits } from './fits'
import { Bell, Timer as CalendarClock, Check, History, Timer as Hourglass, Repeat, Bookmark as Telescope, Timer, X } from '@/components/ui/icons'
import { Sign } from '../capture-kinds/capture-kind-picker'
import { SpanPill, sessionEnd } from './session-span'
import { APP_NAME } from '../../../../main/name'
import { clip, quoted } from '../../../../main/clip'

// Counted on the calendar, so a clock change never moves a day by an hour.
/** The day a task shows on, as a number to compare: never, for one with no day. */
const dayOf = (task: Task): number => placed(task) ?? Infinity

/** Red if the day is past, orange if it is today, quiet otherwise: the Todoist colours, the same in every list. */
export const dayTone = (iso: string | null | undefined): string | undefined => {
  if (!iso) return undefined
  const day = new Date(iso).getTime()
  if (day < startOfDay()) return 'var(--tt-color-text-red)'
  if (day < startOfDay(1)) return 'var(--tt-color-text-orange)'
  return undefined
}

/**
 * When a task is meant for, when it must be done by, and whether it repeats:
 * drawn one way, with the same words, colours and tips, in Today, Upcoming,
 * the Matrix and quick capture's Tasks.
 */
export function TaskWhen({ task }: { task: Task }): React.JSX.Element {
  // A task that runs over days (item 307): "Day 2 of 5" while it runs, in today's colour; its days before it starts.
  const span = spanOf(task)
  const runs = spanSaid(task)
  // In Maybe (put aside, or held by a fresh start) it is quiet: its day said plainly, never late, hidden or getting ready.
  const quiet = !!task.heldAt
  const level = quiet ? undefined : loudOf(task.dueAt)
  return (
    <>
      {span && (runs || span.first > dayKey()) ? (
        <TaskDate task={task} tip={runs ? `Runs ${spanWords(span.first, span.last)}: on Today each of its days` : 'The days it runs over'}>
          <span data-task-when data-task-span={runs ?? 'ahead'} {...loud(runs ? 'today' : undefined, 'flex items-center gap-1')}>
            <CalendarRange className="size-3" />
            {runs ?? spanWords(span.first, span.last)}
          </span>
        </TaskDate>
      ) : task.dueAt && (
        <TaskDate task={task} tip={level === 'late' ? 'Late: the day you meant to do it has passed' : 'When you mean to do it'}>
          {/* Late or today is never small and grey: larger, medium, in a red or orange that reads (lib/loud.ts), and late says so in words. */}
          <span data-task-when {...loud(level, 'flex items-center gap-1')}>
            <CalendarDays className="size-3" />
            {level === 'late' ? 'Late · ' : ''}{when(task.dueAt, !!task.allDay)}
          </span>
        </TaskDate>
      )}
      {task.deadline && (
        <TaskDeadline task={task}>
          <span data-task-deadline {...loud(deadlineLoud(task.deadline), 'flex items-center gap-1')}>
            <CalendarClock className="size-3" />
            {deadlineSaid(task.deadline, !task.deadlineTimed)}
          </span>
        </TaskDeadline>
      )}
      <RepeatMark task={task} />
      {/* Hidden until a day, shown anyway; or back from it today: quiet, as a note in the margin. */}
      {quiet ? null : snoozed(task) ? <span data-snoozed className="flex items-center gap-1"><Telescope className="size-3" />Hidden until {whenInLine(task.snoozedUntil!)}</span>
        : task.snoozedUntil === dayKey() && <span data-came-back className="flex items-center gap-1"><Telescope className="size-3" />Back today</span>}
      {!quiet && gettingReady(task) && <span data-get-ready {...loud('deadline', 'flex items-center gap-1')}><CalendarClock className="size-3" />Get ready: due {whenInLine(task.deadline, !task.deadlineTimed)}</span>}
    </>
  )
}

/**
 * Hidden until a day, in a task's or a note's details: the three quick days,
 * any day, and back now. Out of every list till then; back on Today (or Home) that day.
 */
export function ShowAgain({ kind, one }: { kind: 'task' | 'capture'; one: { id: string; snoozedUntil?: string | null } }): React.JSX.Element {
  const days = snoozeDays()
  const picked = !!one.snoozedUntil && !days.some(({ day }) => day === one.snoozedUntil)
  return (
    // Folded, its heading still says the day it comes back.
    <Island compact name="Hide until" title={snoozed(one) ? `Hidden until ${dated(dayjs(one.snoozedUntil!), 'ddd D MMM')}` : 'Hide until'}>
      {/* The four choices evenly, two by two: four across has no room for their words in the details column. */}
      <div data-show-again className="grid grid-cols-2 gap-1 p-1">
        {days.map(({ label, day }) => (
          <Button variant={one.snoozedUntil === day ? 'secondary' : 'ghost'} size="sm" key={label} onClick={() => snooze(kind, one, day)} className={plan}>{label}</Button>
        ))}
        <DatePicker value={one.snoozedUntil ? `${one.snoozedUntil}T12:00` : null} onChange={(iso) => snooze(kind, one, iso ? dayKey(iso) : null)}
          className={`h-6 justify-center py-0 ${plan} ${picked ? 'bg-secondary' : ''}`}>
          <span data-pick-day className="truncate text-foreground">Pick a day…</span>
        </DatePicker>
      </div>
      {/* Said only while it is hidden: shown, there is nothing to say. */}
      {snoozed(one) && (
        <div data-hidden-until className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 px-2.5 py-1.5">
          <span className="text-control font-medium text-foreground">Hidden until {dated(dayjs(one.snoozedUntil!), 'ddd D MMM')}</span>
          <Button variant="ghost" size="sm" className="h-7 shrink-0 px-2 text-control" onClick={() => snooze(kind, one, null)}>Show now</Button>
        </div>
      )}
    </Island>
  )
}

/** The one thing to try on each list while it shows its example. */
const TRY_TASKS = {
  today: `type ‘call Mum Friday 6pm’ in the line above. ${APP_NAME} reads the day and the time.`,
  upcoming: "type ‘book seats for Hamlet on the 14th’ above. It lands on that day.",
  tomorrow: "type ‘water the plants tomorrow’ above. It waits here for the morning.",
  routines: "type ‘bins every week’ above. It comes back each week on the same day.",
  later: "type ‘learn German someday’ above. It waits here until you give it a day.",
  alltasks: "type ‘pay the gas bill friday’ above. Every task still to do shows here, late ones first."
}

/** The Scheduled island's buttons: one size, and a faint fill so each reads as a button on a light page too. */
const plan = 'min-w-0 truncate bg-foreground/[0.04] px-1 text-control hover:bg-accent data-[variant=secondary]:bg-secondary'

/** A task's reminder level, or the setting's (null), with the words each goes by. */
const REMINDERS = [[null, 'Default'], ['pull', 'Pull'], ['quiet', 'Quiet'], ['alerts', 'Alert']] as const
const REMINDER_SAID = {
  default: 'As Settings says for every task.',
  pull: 'Rises to the top of Today at its time. No sound, no count.',
  quiet: 'Counted in the menu bar at its time.',
  alerts: 'A notification at its time.'
}
/** Set it, heard and undoable. */
const setReminder = (task: Pick<Task, 'id' | 'notify'>, level: Task['notify']): void => {
  if ((task.notify ?? null) === level) return chime('nope')
  const was = task.notify
  void haligtree.saveTask(task.id, { notify: level }).then(() => {
    chime(level === 'alerts' ? 'on' : level ? 'tap' : 'off')
    toast(level ? `Reminder: ${level === 'alerts' ? 'alert' : level}` : 'Reminder: as Settings says', () => void haligtree.saveTask(task.id, { notify: was }))
  })
}

/** How long a task should take, from "~30m": a small grey chip after its name. */
export function LengthChip({ minutes }: { minutes: number }): React.JSX.Element {
  return <LengthMark data-length-chip>~{hoursSaid(minutes)}</LengthMark>
}

/** The frog: the task picked to do first today, last night or with “Do this first today”. */
function FrogChip(): React.JSX.Element {
  return (
    <Tip label="Picked to do first today">
      <span data-frog className="shrink-0 rounded-md px-1.5 py-px text-xs font-semibold" style={{ background: 'var(--mf-chip-bg-green)', color: 'var(--mf-chip-ink-green)' }}>
        One big thing
      </span>
    </Tip>
  )
}

/**
 * A mark on a task row that says something you can change (its priority, its
 * length): pressable in place, with a small fill under the pointer, opening
 * the same choices the right-click menu has. Held to itself, so the row never
 * opens or starts a drag under it.
 */
function ChipChoices({ tip, choices, children, className = '' }: { tip: string; choices: { label: string; keys?: string; on?: boolean; run: () => void }[]; children: React.ReactNode; className?: string }): React.JSX.Element {
  return (
    <DropdownMenu modal={false}>
      <Tip label={tip}>
        <DropdownMenuTrigger asChild>
          <span role="button" tabIndex={0} aria-label={tip} data-chip-choices
            onClick={(event) => event.stopPropagation()} onPointerDown={(event) => event.stopPropagation()}
            onKeyDown={(event) => (event.key === 'Enter' || event.key === ' ') && event.stopPropagation()}
            className={`relative cursor-pointer rounded transition-colors after:absolute after:-inset-1 hover:bg-accent/70 data-[state=open]:bg-accent ${className}`}>
            {children}
          </span>
        </DropdownMenuTrigger>
      </Tip>
      <DropdownMenuContent align="start" className="text-control" onClick={(event) => event.stopPropagation()}>
        {choices.map((one) => (
          <DropdownMenuItem key={one.label} onSelect={one.run} className={one.on ? 'font-semibold' : ''}>
            <span className="flex-1">{one.label}</span>
            {one.keys && <span className="text-xs text-muted-foreground">{one.keys}</span>}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/**
 * Urgent's and High's word in a task's small line, pressable: Urgent to None, with their keys. The tick's ring wears
 * every priority's colour (`tickRing`); the word says the two that matter most, so they never rest on colour alone.
 */
export function TaskPriority({ task }: { task: Pick<Task, 'id' | 'priority'> }): React.JSX.Element | null {
  if (!task.priority || task.priority > 2) return null
  return (
    <ChipChoices tip={`Priority: ${PRIORITY_NAMES[task.priority]}. Click to change it`} className="flex"
      choices={[1, 2, 3, 4, 0].map((level) => ({ label: PRIORITY_NAMES[level], keys: String(level), on: task.priority === level, run: () => setPriority(task, level) }))}>
      <PriorityWord level={task.priority} />
    </ChipChoices>
  )
}

/** A repeat's last day set, changed or taken off, said with an Undo as the repeat itself is. The picker makes the sound. */
const setRepeatEnd = (task: Pick<Task, 'id' | 'repeatUntil'>, until: string | null): void => {
  const was = task.repeatUntil ?? null
  void haligtree.saveTask(task.id, { until }).then(() => {
    toast(until ? `Repeats until ${whenInLine(until, true)}` : 'Repeats with no end date', () => void haligtree.saveTask(task.id, { until: was }))
  })
}
/** A task's repeat mark, pressable: how often it comes back, changed in place. */
export function RepeatMark({ task }: { task: Pick<Task, 'id' | 'recurrence'> }): React.JSX.Element | null {
  if (!task.recurrence) return null
  return (
    <ChipChoices tip={`${sayRepeat(task.recurrence)}. Click to change how often it repeats`} className="-m-0.5 flex p-0.5" choices={repeatChoices([task])}>
      <span data-repeat-mark className="flex"><Repeat className="size-3" /></span>
    </ChipChoices>
  )
}

/** The lengths offered in one press, as the date's "When" offers its days (the owner, 9 Dec: "similar to date, there should be an easy way to pick duration"). */
const PICK_LENGTHS = [15, 30, 45, 60, 90, 120, 180, 240]

/**
 * How long a task takes, picked as its day is: a press on its "~30 min" chip, or on the faint "+ time" a row without one
 * shows on pointing, opens the lengths as one island of tiles (the date picker's "When"), with a minutes field under them
 * for any other. One pick shuts it; ⌘Z takes it back.
 */
export function LengthPicker({ task, children, tip }: { task: Pick<Task, 'id' | 'estimate'>; children: React.ReactNode; tip: string }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const pick = (minutes: number | null): void => (setOpen(false), setTyped(''), void forMany.length([task], minutes))
  // A number and its unit apart: "30" then a quiet "min"; an hour and a half is "1½ h".
  const parts = (minutes: number): { n: string; unit: string } => (minutes < 60 ? { n: String(minutes), unit: 'min' } : { n: `${Math.floor(minutes / 60)}${minutes % 60 === 30 ? '½' : ''}`, unit: 'h' })
  const tiles: { word: string; n: string; unit: string; on: boolean; run: () => void }[] = PICK_LENGTHS.map((minutes) => ({ word: hoursSaid(minutes), ...parts(minutes), on: task.estimate === minutes, run: () => pick(minutes) }))
  if (task.estimate) tiles.unshift({ word: 'None', n: 'None', unit: '', on: false, run: () => pick(null) })
  // Which ends of the track have more to scroll to: that end fades (a scroll shadow) over only the length partly out of
  // view, never over the words of a whole one (fadeSides); the other stays crisp.
  const readEdges = (track: HTMLElement): void => void fadeSides(track, ':scope > *')
  const trackSeen = useRef(false)
  // Which length sat in the track's middle last: a tick as the next one passes it.
  const passed = useRef(-1)
  // A length none of the segments say (50 min): shown, lit, in the minutes field at the end.
  const own = !!task.estimate && !PICK_LENGTHS.includes(task.estimate)
  return (
    <Popover open={open} onOpenChange={(next) => (next && ((trackSeen.current = false), (passed.current = -1)), setOpen(next))}>
      <Tip label={open ? '' : tip}>
        <PopoverTrigger asChild>
          {/* A span, not a button: it sits inside the row's button. Held to itself, so the row never opens or drags under it. */}
          <span role="button" tabIndex={0} aria-label={tip} data-length-pick={task.estimate ?? ''}
            onClick={(event) => event.stopPropagation()} onPointerDown={(event) => event.stopPropagation()}
            onKeyDown={(event) => { if (event.key !== 'Enter' && event.key !== ' ') return; event.preventDefault(); event.stopPropagation(); if (!open) chime('open'); setOpen(!open) }}
            className="flex shrink-0 cursor-pointer rounded-md">
            {children}
          </span>
        </PopoverTrigger>
      </Tip>
      {/* One compact line, as the sidebar menu's two-way switches are (the owner, 9 Dec: the tiles were "tacky"; then "surely
          you could make it look more premium ... no real scroll shadow and options just look like text slapped on"): each
          length a segment, its number set apart from its unit; the lit one a raised pill that glides to the one picked;
          the track fades at whichever edge has more to scroll to, and a wheel's turn scrolls it sideways. */}
      <PopoverContent align="start" className="w-[20rem] p-1.5" onOpenAutoFocus={(event) => event.preventDefault()} onClick={(event) => event.stopPropagation()}>
        <div data-length-tiles role="group" aria-label="How long it takes" className="flex items-center gap-2 pl-1.5">
          {/* The hourglass the row's time wears (task-time.tsx), not the clock (the owner, 9 Dec). */}
          <HourglassMark aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
          <span className="shrink-0 text-control text-foreground">How long</span>
          <span className={`relative flex min-w-0 flex-1 ${SEG_TRACK} p-0`}>
            <span ref={(track) => { if (track && open && !trackSeen.current) {
              trackSeen.current = true
              // A frame later, once the popover has its width: measured at once it had none and stayed at the start.
              requestAnimationFrame(() => {
                const lit = track.querySelector<HTMLElement>('[aria-pressed="true"], [data-length-own]')
                if (lit) track.scrollLeft = lit.offsetLeft - (track.clientWidth - lit.offsetWidth) / 2
                readEdges(track)
              })
            } }}
              onScroll={(event) => {
                readEdges(event.currentTarget)
                // A tick each time another length passes the middle, as the date picker's days do (the owner, 9 Dec: "why no tick while scrolling").
                const track = event.currentTarget
                const mid = track.scrollLeft + track.clientWidth / 2
                const at = [...track.children].findIndex((one) => (one as HTMLElement).offsetLeft + (one as HTMLElement).offsetWidth > mid)
                if (at !== passed.current) {
                  if (passed.current >= 0 && trackSeen.current && open) (chime('tick'), detent())
                  passed.current = at
                }
              }}
              onWheel={(event) => { if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) event.currentTarget.scrollLeft += event.deltaY }}
              className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto overscroll-contain scroll-smooth p-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {tiles.map((one) => (
                <button key={one.word} type="button" aria-pressed={one.on} aria-label={one.word} onClick={() => (chime('tap'), one.run())}
                  className="group/len relative flex h-6 shrink-0 cursor-pointer items-baseline gap-0.5 rounded-md px-2 text-xs whitespace-nowrap">
                  {one.on && <motion.span layoutId={`length-lit-${task.id}`} layoutDependency={one.word} aria-hidden className={`absolute inset-0 z-[1] ${SEG_LIT}`} transition={{ type: 'spring', stiffness: 520, damping: 40 }} />}
                  <span aria-hidden className="absolute inset-0 rounded-md border border-foreground/[0.09] transition-colors duration-[120ms] group-hover/len:border-foreground/[0.16] group-hover/len:bg-foreground/[0.05]" />
                  <span className="relative z-[2] self-center font-medium tabular-nums text-foreground">{one.n}</span>
                  {one.unit && <span className="relative z-[2] self-center text-[0.6875rem] text-muted-foreground">{one.unit}</span>}
                </button>
              ))}
              {/* Any other length: a field shaped as a segment, ↵ keeps it. */}
              <span data-length-own={own || undefined} className={`relative flex h-6 shrink-0 items-center rounded-md border px-1 focus-within:bg-background focus-within:shadow-sm ${own ? SEG_LIT : 'border-foreground/[0.09]'}`}>
                <input type="number" min={1} inputMode="numeric" value={typed} placeholder={own ? String(task.estimate) : 'Other'} aria-label="Other length, in minutes"
                  onChange={(event) => setTyped(event.target.value)}
                  onKeyDown={(event) => { if (event.key === 'Enter' && Number(typed) > 0) (event.preventDefault(), chime('tap'), pick(Math.round(Number(typed)))) }}
                  className={`w-10 bg-transparent text-center text-xs font-medium text-foreground tabular-nums outline-none ${own ? 'placeholder:text-foreground' : 'placeholder:font-normal placeholder:text-muted-foreground'} [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none`} />
                <span className="text-[0.6875rem] text-muted-foreground">min</span>
              </span>
            </span>
          </span>
        </div>
      </PopoverContent>
    </Popover>
  )
}

/**
 * A faint "+ date" an open task with no day shows on pointing, before its "+ time": the day picker its date chip and its
 * menu's “Pick a date…” open, in one press (the owner, 18 Dec: "similar to the time shortcut, we need a date short cut
 * instead of context menu to find it"). A task with a day shows the day itself in its small line, pressable there.
 */
export function TaskDateGhost({ task }: { task: Task }): React.JSX.Element | null {
  if (task.status !== 'open' || task.dueAt || task.recurrence) return null
  return (
    <DatePicker chip quick value={null} onChange={(due, timed) => setDue(task, due, timed)} span={spanFor(task)} tip="Give it a day. Click to pick one">
      <span data-date-ghost className="rounded-md px-1.5 py-px text-xs text-muted-foreground transition-opacity duration-150 hover:bg-accent">+ date</span>
    </DatePicker>
  )
}

/**
 * The chips right after a task's name, the same on its row and on its task's page: with no length, "+ date" then
 * "+ time"; with one, its length chip first and "+ date" after it. Shown only on pointing, "+ date" kept its room at rest,
 * an empty gap between a name and its length chip (50 px on the page, 68 in the list).
 */
export function TaskChips({ task, date = true }: { task: Task; date?: boolean }): React.JSX.Element {
  const open = task.status === 'open'
  const dateGhost = date && open && !task.dueAt && !task.recurrence
  // The faint "+ date" and "+ time" take only the room the name leaves, so they never squeeze a name in a narrow pane to
  // a letter or two ("call t…"), nor push a real chip onto a line of its own. Each shows whole where that room holds it
  // and not at all where it does not (main.css, data-chip-ghosts): a room 4px short of "+ date" cut it at its edge beside
  // a name keeping its 60% (labels-whole, 19 Dec). Kept whole, they never break inside ("+" over "date").
  const ghosts = (inside: React.ReactNode): React.ReactNode => (
    <span data-chip-ghosts className="flex min-w-0 flex-[1_1_0] items-center gap-2 text-xs [&>*]:shrink-0 [&>*]:whitespace-nowrap">{inside}</span>
  )
  if (task.estimate) return <><TaskLength task={task} />{dateGhost && ghosts(<TaskDateGhost task={task} />)}</>
  return open ? <>{ghosts(<>{dateGhost && <TaskDateGhost task={task} />}<TaskLength task={task} /></>)}</> : <TaskLength task={task} />
}

/** A task's length chip, pressable: the lengths in one press. A row with none shows a faint "+ time" on pointing (main.css). */
export function TaskLength({ task }: { task: Task }): React.JSX.Element | null {
  if (!task.estimate) {
    if (task.status !== 'open') return null
    return (
      <LengthPicker task={task} tip="How long it takes. Click to set it">
        <span data-length-ghost className="rounded-md px-1.5 py-px text-xs text-muted-foreground transition-opacity duration-150 hover:bg-accent">+ time</span>
      </LengthPicker>
    )
  }
  return (
    <LengthPicker task={task} tip={`About ${hoursSaid(task.estimate)}. Click to change how long it takes`}>
      <LengthChip minutes={task.estimate} />
    </LengthPicker>
  )
}

/**
 * A task's date, pressable wherever it shows (a row, a card, Home's Next up):
 * the calendar opens on it with Today, Tomorrow, Next week and No date on
 * top; the change is said with an Undo (⌘Z), as a move by key is.
 */
export function TaskDate({ task, tip, children, className }: { task: Pick<Task, 'id' | 'dueAt' | 'allDay' | 'planFor'> & Partial<Pick<Task, 'spanEnd' | 'recurrence'>>; tip: string; children: React.ReactNode; className?: string }): React.JSX.Element {
  return <DatePicker chip quick time={!task.allDay} value={task.dueAt} onChange={(due, timed) => setDue(task, due, timed)} span={spanFor(task)} tip={`${tip}. Click to change the date`} className={className}>{children}</DatePicker>
}

/** A one-off with a day can run over days (item 307): every picker of its day offers where it ends (the owner, 4 Dec:
 *  the open task's "Scheduled" had no way to). */
export function spanFor(task: Pick<Task, 'id' | 'dueAt' | 'allDay'> & Partial<Pick<Task, 'spanEnd' | 'recurrence' | 'title' | 'status'>>): { last: string | null; onLast: (day: string | null, first?: string) => void; goal?: () => void } | undefined {
  if (task.recurrence) return undefined
  // A task that runs longer than two weeks is offered "Make it a goal" (turnIntoGoal), never made one by itself.
  const goal = task.title !== undefined && task.status === 'open' ? () => void turnIntoGoal(task as Task) : undefined
  return { last: task.spanEnd ?? null, onLast: (day, first) => setSpan({ ...task, allDay: task.allDay ?? 1 }, day, first), goal }
}

/**
 * A task's day picked, from wherever its date is shown: said with Undo, and a
 * time set gives it its hour on the calendar (no longer all day).
 */
export function setDue(task: Pick<Task, 'id' | 'dueAt' | 'allDay' | 'planFor'> & Partial<Pick<Task, 'spanEnd'>>, due: string | null, timed = false): void {
  // A task that runs over days keeps its length when its first day moves, and its subtasks go with it (main, saveTask).
  void giveDay(task, due, timed)
}

/** A task's must-be-done-by day, pressable where it shows, as its date is: changed or taken off, with an Undo. */
function TaskDeadline({ task, children }: { task: Pick<Task, 'id' | 'deadline' | 'deadlineTimed'>; children: React.ReactNode }): React.JSX.Element {
  return <DatePicker chip quick lead="Due" time allDay={!task.deadlineTimed} value={task.deadline} onChange={(deadline, timed) => setDeadline(task, deadline, timed)} tip="The day it must be done by. Click to change it">{children}</DatePicker>
}

/**
 * A task's must-be-done-by day, from a row's chip or its page: said with
 * Undo, and a time set makes it due at that hour (it alerts then). The picker
 * makes the sound.
 */
function setDeadline(task: Pick<Task, 'id' | 'deadline' | 'deadlineTimed'>, deadline: string | null, timed = false): void {
  const was = { deadline: task.deadline, deadlineTimed: task.deadlineTimed ? 1 : 0 }
  const keep = timed || (!!task.deadlineTimed && !!deadline)
  void haligtree.saveTask(task.id, { deadline, deadlineTimed: keep ? 1 : 0 }).then(() => {
    toast(deadline ? `Due by ${whenInLine(deadline, !keep)}` : 'No date it must be done by', () => void haligtree.saveTask(task.id, was))
  })
}

/** Move a task to a day from now, and say where: one wording for keys, menus and buttons. */
export const moveTo = (task: Pick<Task, 'id' | 'dueAt' | 'allDay' | 'planFor'>, days: number): Promise<unknown> =>
  giveDay(task, shiftTo(days, task.dueAt)).then(() => chime('tap'))

/**
 * The keys a task answers under the cursor, the same on every list that has one (Tasks, the Today panel, a tag's page):
 * 0 to 4 its priority, E done, T, M and W its day. False when the key is none of them.
 */
export function taskKeys(event: KeyboardEvent, task: Task, press: (task: Task) => void): boolean {
  if (event.metaKey || event.ctrlKey || event.altKey) return false
  const said = keySaid(event)
  const days = { t: 0, m: 1, w: 7 }[said]
  if (/^[0-4]$/.test(said)) setPriority(task, Number(said))
  else if (isKey(event, 'E')) press(task)
  else if (days !== undefined) void moveTo(task, days)
  else return false
  return true
}

/**
 * Done, heard and seen first, then undoable from the notice: a routine goes
 * back to the date it had and the time it was done is struck off, the same
 * as a one-off is opened again.
 */
/**
 * Ticking a task off: the sound and the line through it at once, then after
 * `ms` it is done and goes. Each task ticked keeps its own line, so a second
 * tick before the first has gone never wipes the first one's.
 *
 * The line stays until the list read back no longer has the task open as it
 * was ticked (gone, done, or a routine moved on to its next day). Let go the
 * moment the save came back, the row stood unstruck for the read's length
 * (struck, unstruck, gone: 13 Nov). `listed` is the list the rows are drawn from; the tasks in Maybe are added here, as
 * `haligtree.tasks` leaves them out: ticked in Maybe, a task was let go of at once as one already gone, and its row stood
 * there again, whole and unstruck, until Maybe was read (the owner, 23 Dec).
 */
/** How long a ticked row takes to leave: held ticked, then faded as its room closes (main.css .mf-tick-leave). */
// Only a row that will be gone once done leaves: today's three keep a done task in its slot, ticked, so a row there that
// faded out came back a moment later as if it were brought back (the owner, 1 Dec). It fills and strikes, and stays.
export const TICK_LEAVE_MS = 640
/** `tickOff` finishes a task (its menu's “Mark it done”); `press` is its circle and E (`pressTask`); `tickLot` is several at once, saved by `write` once all of them have left. */
export type TickOff = { ticking: (id: string) => boolean; tickOff: (task: Task) => void; press: (task: Task) => void; tickLot: (tasks: Task[], write: () => Promise<unknown>) => void }
export function useTickOff(ms: number, listed: Task[]): TickOff {
  const tasks = useEvery(listed)
  const [ids, setIds] = useState<ReadonlySet<string>>(() => new Set())
  // Saved as done, waiting for the list to say so: each with the day it had when ticked.
  const saved = useRef(new Map<string, string | null>())
  const drop = (...gone: string[]): void => {
    for (const id of gone) saved.current.delete(id)
    setIds((now) => (gone.some((id) => now.has(id)) ? new Set([...now].filter((id) => !gone.includes(id))) : now))
  }
  const latest = useRef(tasks)
  latest.current = tasks
  /** The ones saved that the list says are done with: gone from it, done, or moved on to their next day. */
  const through = (): string[] => [...saved.current].filter(([id, due]) => !latest.current.some((task) => task.id === id && task.status === 'open' && task.dueAt === due)).map(([id]) => id)
  // Let go of in the very draw that has the list without them: let go of after it, every tick had the whole list drawn
  // a second time straight after the first, as the rows under the one that left were still closing up (23 Dec).
  const over = ids.size ? through().filter((id) => ids.has(id)) : []
  if (over.length) setIds(new Set([...ids].filter((id) => !over.includes(id))))
  const settle = (): void => drop(...through())
  useEffect(settle, [tasks]) // eslint-disable-line react-hooks/exhaustive-deps
  const tickLot = (lot: Task[], write: () => Promise<unknown>): void => {
    if (lot.every((task) => ids.has(task.id))) return
    chime('done')
    // Its open subtasks here are ticked with it in the same stroke (main's `finish` does them with it); a routine's wait for its next time.
    const going = lot.flatMap((task) => [task, ...(task.recurrence ? [] : latest.current.filter((one) => one.stepOf === task.id && one.status === 'open'))])
    setIds((now) => new Set([...now, ...going.map((one) => one.id)]))
    // Saved once the row's leaving motion (main.css .mf-tick-leave) has played out: read back sooner, the row was cut
    // off mid-motion, still ticked, then gone (the owner, 30 Nov). With Motion off it goes at once.
    // The read may have come back before the save's answer: settled at once then.
    soon(() => void write().then(() => (going.forEach((one) => saved.current.set(one.id, one.dueAt)), settle()), (error) => {
      // Not saved: the line comes off again, and the app says why, as it does of anything that fails.
      drop(...going.map((one) => one.id))
      throw error
    }), still() ? 0 : Math.max(ms, TICK_LEAVE_MS))
  }
  const tickOff = (task: Task): void => tickLot([task], () => completeTask(task, true))
  return { ticking: (id) => ids.has(id), tickOff, press: (task) => pressTask(task, tickOff), tickLot }
}

/**
 * A task just done whose notes hold real writing (more than a line or two, or a picture or link): the one thing asked,
 * "Keep what you wrote as a note" (item 48). Writing in the task stays the easy place while working; at its finish the
 * writing can leave it as a note of its own, named for the task, in its project's folder, with the task linking to it.
 * Never for a routine (it comes back), nor for a task with a line of notes. Undo takes the note back out.
 */
export async function keepNotesOffer(taskId: string): Promise<{ label: string; key: string; run: () => void } | undefined> {
  const full = await haligtree.task(taskId)
  if (!full || full.recurrence || !realNotes(full.notes)) return undefined
  return {
    label: 'Keep what you wrote as a note', key: 'K',
    run: () => void haligtree.keepTaskNotes(taskId).then((kept) => {
      if (!kept) return chime('nope')
      chime('promote')
      toast('Kept as a note, named for the task', () => void haligtree.unkeepTaskNotes(taskId, kept.id), 'success', { label: 'Open it', key: 'O', run: () => window.api.openInHome('capture', kept.id) })
    })
  }
}

export function completeTask(task: Task, heard = false): Promise<void> {
  if (!heard) chime('done')
  const today = onToday(task)
  return haligtree.doneTask(task.id).then(async (was) => {
    // Undone, its row opens out from nothing and the rows under it glide down (lib/room.ts), as one back from the Bin does.
    const back = (): void => void (expectBack([task.id, ...(was.kids ?? []).map((kid) => kid.id)]), haligtree.undoneTask(task.id, was))
    const keep = await keepNotesOffer(task.id)
    // The last of today's, from any list or window: the day is clear, and it gets an ending.
    if (today && !(await haligtree.tasks()).some(onToday)) return dayCleared(back, keep)
    // A routine says when it is back.
    if (task.recurrence) return toast(`Done · next ${whenInLine((await haligtree.task(task.id))?.dueAt ?? null)}`, back)
    // Its open subtasks were done with it (main's `finish`): said as open ones, for the row beside it counts every one
    // ("with its 6 subtasks" stood over 7/7). The one Undo opens them all again.
    const kids = was.kids?.length ?? 0
    const said = kids ? `Done, with its ${kids === 1 ? 'open subtask' : plural(kids, 'open subtask')}` : 'Done'
    if (keep) return toast(`${said}. There is writing in its notes`, back, 'success', keep)
    if (kids) return toast(said, back)
    quietly(back)
  })
}

/** A focus session on a task, as long as its estimate or 25 minutes: the timer floats over everything. */
export const startOn = (task: Pick<Task, 'id' | 'title' | 'estimate'>): void =>
  void haligtree.startSession(task.id, splitTags(task.title).text || task.title, (task.estimate ?? 25) * 60_000).then(() => {
    chime('slide')
    window.api.showFocus(true)
  })

/**
 * "Try it for 5 minutes": the smallest start there is. A focus round of five
 * minutes on the task; once it ends, carrying on is up to you.
 */
const TRY_MINUTES = 5
const tryFive = (task: Pick<Task, 'id' | 'title'>): void =>
  void haligtree.startSession(task.id, splitTags(task.title).text || task.title, TRY_MINUTES * 60_000).then(() => {
    chime('windup')
    window.api.showFocus(true)
  })

/**
 * A task's circle pressed, or E, wherever the task is drawn: one that is done opens again, one that runs over days is
 * touched for today until its last day, any other is done. `finish` is how this list ticks one off, `reopen` how it
 * opens one. Only Tasks asked whether a task runs over days: the same press on Home, the Calendar, the Matrix or a
 * project's board finished on Monday what was planned to Friday (22 Dec). A menu's “Mark it done” finishes the lot.
 */
export function pressTask(task: Task, finish: (task: Task) => void = (one) => void completeTask(one), reopen: (task: Task) => void = notDone): void {
  if (task.status === 'done') return reopen(task)
  if (touches(task)) return touchToday(task)
  finish(task)
}
/** What a press on its circle will do, for its tip: `plain` for a task of one day. */
export const pressSaid = (task: Task, plain = 'Complete'): string =>
  task.status === 'done' ? 'Not done after all'
    : touches(task) ? (touchedNow(task) ? 'Touched today: press again to take it back' : TOUCH_SAID)
      : tickSaid(plain, task.priority)
/** The green dot in the circle of a task touched today, while it runs over days (item 307): one mark in every list. */
export const TouchedDot = ({ task, going = false }: { task: Task; going?: boolean }): React.JSX.Element => {
  const on = touchedNow(task) && !going
  return <span aria-hidden data-touched-dot={on || undefined} className={`absolute size-1.5 rounded-full bg-(--tt-color-text-green) transition-[opacity,scale] duration-200 ${on ? 'scale-100 opacity-100' : 'scale-50 opacity-0'}`} />
}

/**
 * Not done after all: a done task opened again, the tick it was counted by taken back (main/task-done.ts), with Undo
 * putting it back as it was ticked. Its reminder is left as it stood: marked as told here, a task ticked by mistake at
 * ten and opened again never rang at three (22 Dec).
 */
export const notDone = (task: Pick<Task, 'id' | 'completedAt'>): void =>
  void undoably(haligtree.saveTask(task.id, { status: 'open' }), () => void haligtree.saveTask(task.id, { status: 'done', completedAt: task.completedAt }))
    .then(() => chime('back'))

/**
 * "Pick a date…" from a menu: the task opens, its Scheduled date picker open
 * on it. Kept for a few seconds, so a panel that mounts once the task loads
 * still finds it.
 */
let dateAsked: { id: string; at: number } | null = null
export const askDate = (id: string): void => {
  dateAsked = { id, at: Date.now() }
  window.dispatchEvent(new CustomEvent('haligtree:pick-date', { detail: id }))
}
const dateWanted = (id: string): boolean => !!dateAsked && dateAsked.id === id && Date.now() - dateAsked.at < 4000
/**
 * "Pick a date…" chosen anywhere: in the main window from a list (`open` given), the whole picker beside the row it was
 * asked from, the task left closed (`TaskDateAt`; the owner, 6 Dec: "it opens the task and the tasks calendar glitches
 * open and close"); on the task's own page, its Scheduled picker in place. From the desktop sticky, a note's window or
 * quick capture, the main window comes up on the task with its calendar already open there.
 */
export const pickDate = (id: string, open?: () => void): void => {
  if (new URLSearchParams(location.search).get('view') === 'home') return void (open ? window.dispatchEvent(new CustomEvent('haligtree:task-date-at', { detail: id })) : askDate(id))
  chime('open')
  window.api.openInHome('task-date', id)
}
/** The picker "More…" and "Pick a date…" ask for from a list: mounted once in the main window, as `SubtaskPicker` is. */
export function TaskDateAt(): React.JSX.Element | null {
  const [asked, setAsked] = useState<{ id: string; at: DOMRect; n: number } | null>(null)
  const tasks = useLive(haligtree.tasks, null as Task[] | null)
  useEffect(() => {
    const rowOf = (id: string): Element | null => document.querySelector(`[data-task-row][data-id="${CSS.escape(id)}"] [data-task-title]`)
    const ask = (event: Event): void => { const id = (event as CustomEvent<string>).detail; chime('open'); setAsked((was) => ({ id, at: placeFor(rowOf(id)), n: (was?.n ?? 0) + 1 })) }
    window.addEventListener('haligtree:task-date-at', ask)
    return () => window.removeEventListener('haligtree:task-date-at', ask)
  }, [])
  const task = asked && tasks?.find((one) => one.id === asked.id)
  // Its row held lit while its picker is open, so it is plain which task the day is for (the owner, 18 Dec: "no visual
  // indication as to what the task is"); the picker stands beside the row's words (`rowOf`), not where the menu was.
  useEffect(() => {
    const row = asked ? document.querySelector(`[data-task-row][data-id="${CSS.escape(asked.id)}"]`) : null
    row?.setAttribute('data-dating', '')
    return () => row?.removeAttribute('data-dating')
  }, [asked?.id, asked?.n]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!asked || !task) return null
  return <DatePicker key={asked.n} place={asked.at} onClose={() => setAsked(null)} time allDay={!!task.allDay} value={task.dueAt} onChange={(due, timed) => setDue(task, due, timed)} span={spanFor(task)} />
}

/**
 * "Add a subtask" from a menu with no line of its own to write one in (a task's page, the calendar, the sticky): the
 * task opens, the caret in its subtasks' new row. Waiting here until that row is drawn (taken once), and heard at once
 * by one drawn already.
 */
let subtaskAsked: string | null = null
const subtaskHeard = new Set<(id: string) => boolean>()
export const askSubtask = (id: string): void => {
  subtaskAsked = id
  for (const hear of subtaskHeard) if (hear(id)) return void (subtaskAsked = null)
}
/** A task's subtasks' new row hears "Add a subtask" asked for its task, now or before it was drawn. */
function useSubtaskAsked(id: string, go: () => void): void {
  const run = useRef(go)
  run.current = go
  useEffect(() => {
    const hear = (asked: string): boolean => (asked === id ? (run.current(), true) : false)
    if (subtaskAsked && hear(subtaskAsked)) subtaskAsked = null
    subtaskHeard.add(hear)
    return () => void subtaskHeard.delete(hear)
  }, [id])
}
export const addSubtask = (id: string, open: () => void): void => {
  chime('tuck')
  if (new URLSearchParams(location.search).get('view') === 'home') return void (askSubtask(id), open())
  window.api.openInHome('task-subtask', id)
}
/** "Make it a subtask of…": the picker of open tasks (subtask-picker.tsx), in the main window; from another, it comes up there. */
export const askParent = (id: string): void => {
  if (new URLSearchParams(location.search).get('view') === 'home') return void window.dispatchEvent(new CustomEvent('haligtree:subtask-of', { detail: { id } }))
  window.api.openInHome('task-parent', id)
}
/** Why `task` cannot go under `parent`, or null when it can: one rule for a drag onto a row and for "Make it a subtask of…". */
export function subtaskRefused(task: Task, parent: Task, tasks: Task[]): string | null {
  if (tasks.some((one) => one.status === 'open' && one.stepOf === task.id)) return 'A task with subtasks of its own stays at the top'
  if (parent.stepOf) return 'A subtask holds no subtasks of its own'
  if (task.recurrence) return 'A repeating task stays a task'
  return null
}
/**
 * `task` made `parent`'s subtask from the picker, as a drag makes one (the list's nestRow): still a whole task, out of
 * "Maybe" if it was there, said with Undo. Out of today's three by itself, as a subtask is never one of them.
 */
export async function makeSubtaskOf(task: Task, parent: Task): Promise<void> {
  const heldAt = task.heldAt ? await call<string | null>('task:back', task.id) : null
  await haligtree.saveTask(task.id, { stepOf: parent.id })
  chime('tuck')
  toast(`Now a subtask of ${taskName(parent.title).text}`, () => void haligtree.saveTask(task.id, { stepOf: task.stepOf ?? null }).then(() => heldAt ? call('task:hold', task.id, heldAt) : undefined))
}

/**
 * How well a task's name fits what was typed: every word typed somewhere in the name, in any order and any case ("chip
 * wall", "Chip at th"); a name that starts with the first word, or has a word that does, first. 0: no fit. The blocker
 * field and "Make it a subtask of…" both find tasks by it.
 */
export function taskFit(typed: string, title: string): number {
  const asked = typed.toLowerCase().split(/\s+/).filter(Boolean)
  if (!asked.length) return 1
  const said = title.toLowerCase()
  if (!asked.every((word) => said.includes(word))) return 0
  return said.startsWith(asked[0]) ? 3 : said.split(/\W+/).some((part) => part.startsWith(asked[0])) ? 2 : 1
}

/** What a task's menu needs to know about the day as it is now: the session running, and today's first task. */
export type TaskNow = { focus: Focus | null; frog: string | null }
/** Read once per list, so every row's menu offers the running session's own lines and the frog as they are. */
export function useTaskNow(): TaskNow {
  const focus = useLive(haligtree.focusNow, null as Focus | null)
  const settings = useLive(haligtree.settings, null as Awaited<ReturnType<typeof haligtree.settings>> | null)
  return { focus, frog: frogOn(settings) }
}

/**
 * A task's right-click menu, the same words in every list and page that shows
 * a task: the likely things first (a focus session, done), then when, then
 * where to open it, then copies, and closing it last.
 */
/** A routine passed over this once: on to its next date, nothing counted done, with Undo. */
export function skipTask(task: Pick<Task, 'id'>): void {
  void haligtree.skipTask(task.id).then(async (was) => {
    chime('later')
    toast(`Skipped · next ${whenInLine((await haligtree.task(task.id))?.dueAt ?? null)}`, () => void haligtree.undoneTask(task.id, was))
  })
}

/** How many times a task was carried over: each day left undone past its day, and each time it was pushed later. */
export const carried = (task: Pick<Task, 'rollovers' | 'reschedules'>): number => (task.rollovers ?? 0) + (task.reschedules ?? 0)
/** Skipped this many times in a row, a routine asks whether it is still wanted. */
const SKIP_ASK = 3

/** A task grown into a goal: the New goal sheet with its name, then the task out of Tasks; one Undo takes both back. */
async function turnIntoGoal(task: Task): Promise<void> {
  // A task over days starts the goal on its last day.
  const id = await startGoal((type, which) => window.api.openInHome(type, which), splitTags(task.title).text || task.title, task.spanEnd ?? undefined)
  if (!id) return
  await haligtree.saveTask(task.id, { status: 'dropped' })
  toast('Now a goal: the task left Tasks', () => void Promise.all([haligtree.dropGoal(id), haligtree.restore('task', task.id)]))
}

/** The way into Maybe (a task planned for someday goes there, main's someday_is_maybe), with no count left over to ask again; Undo puts the day and the counts back. */
const toSomeday = (task: Task): void => {
  void haligtree.saveTask(task.id, { plan: 'someday', rollovers: 0, reschedules: 0 }).then(() => {
    chime('later')
    toast('Moved to Maybe', () => void putDayBack(task, { rollovers: task.rollovers ?? 0, reschedules: task.reschedules }))
  })
}

/** The carried count cleared as the task is given a day or made smaller; ⌘Z puts it back. */
const freshCount = (task: Task): Promise<unknown> => {
  const was = { rollovers: task.rollovers ?? 0, reschedules: task.reschedules }
  return undoably(haligtree.saveTask(task.id, { rollovers: 0, reschedules: 0 }), () => void haligtree.saveTask(task.id, was))
}

/**
 * The two questions a task asks of you, on its row and when it is open: after
 * being carried over too often, schedule it, drop it or put it in Maybe;
 * after a routine is skipped again and again, is it still wanted? Never a
 * verdict, and every answer can be taken back.
 */
function TaskAsk({ task, ask, onPick, onClose, className = '' }: { task: Task; ask: number; onPick: () => void; onClose?: () => void; className?: string }): React.JSX.Element | null {
  if (task.status !== 'open') return null
  const times = carried(task)
  const skipped = !!task.recurrence && (task.skips ?? 0) >= SKIP_ASK
  if (!skipped && (task.recurrence || times < ask)) return null
  // The question on its own line, then the answers in one even row under it, so neither is squeezed beside the other.
  const box = `data-task-ask flex w-full flex-col gap-1 rounded-lg bg-foreground/[0.04] pt-2 pr-1 pb-1 pl-3 ${className}`
  const question = 'text-[0.9375rem] font-medium text-pretty text-foreground'
  const answers = '-ml-2 flex flex-wrap items-center gap-x-0.5 gap-y-0.5'
  if (skipped)
    return (
      <div data-task-ask="skips" className={box} onClick={(event) => event.stopPropagation()}>
        <span className={question}>Skipped {num(task.skips ?? 0)} times. Still want it?</span>
        <span className={answers}>
          <Button variant="ghost" size="sm" onClick={() => {
            const was = task.skips ?? 0
            void haligtree.saveTask(task.id, { skips: 0 }).then(() => (chime('settled'), toast('Kept', () => void haligtree.saveTask(task.id, { skips: was }))))
          }}>Keep it</Button>
          <Tip label="Undo brings it back"><Button variant="ghost" size="sm" data-ask-drop onClick={() => closeTask(task.id, onClose)}>Move to the Bin</Button></Tip>
        </span>
      </div>
    )
  return (
    <div data-task-ask="carried" className={box} onClick={(event) => event.stopPropagation()}>
      <span data-carried={times} className={question}>Carried over {num(times)} times. What now?</span>
      <span className={answers}>
        {/* Doing it today after all: the count starts again and its day stays (the user, 24 Nov: "what if today is when I
            now decide to complete?"). One way to pick another day, its calendar in place with Tomorrow and Next week on top:
            a "Tomorrow" button beside it was a second way to do the same. */}
        <Button variant="ghost" size="sm" onClick={() => void freshCount(task).then(() => (chime('settled'), toast('Kept for today: the count starts again')))}>Do it today</Button>
        <DatePicker chip quick time allDay={!!task.allDay} value={task.dueAt ?? null} className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'm-0')}
          onChange={(due, timed) => void freshCount(task).then(() => giveDay(task, due, timed)).then(() => chime('tap'))}>Another day…</DatePicker>
        <Button variant="ghost" size="sm" onClick={() => toSomeday(task)}>Maybe</Button>
        {/* The older answer, kept: smaller, by a new name. The name is selected to write over, wherever the task is open. */}
        <Button variant="ghost" size="sm" onClick={() => void freshCount(task).then(() => {
          onPick()
          whenDrawn(() => document.querySelector<HTMLElement>(`[data-open="${task.id}"] [data-task-name] [contenteditable]`), (name) => (name.focus(), void getSelection()?.selectAllChildren(name)))
        })}>Make it smaller</Button>
        <Tip label="Undo brings it back"><Button variant="ghost" size="sm" data-ask-drop onClick={() => closeTask(task.id, onClose)}>Move to the Bin</Button></Tip>
      </span>
    </div>
  )
}

/** "Professional", "Digital admin": a tag said as the way a task gets done. */
const howSaid = (tag: string): string => (tag.charAt(0).toUpperCase() + tag.slice(1)).replace(/[-_]/g, ' ')
/** The ways of getting things done that Haligtree starts with, in this order, before any of your own tags. */
const HOW = ['professional', 'digital-admin', 'physical-admin', 'calls', 'orders']
/** Tasks grouped by how they get done (the first tag on each), not by how much they matter. */
const byHow = (list: Task[]): [string, Task[]][] => {
  const first = (task: Task): string => taskName(task.title).tags[0] ?? ''
  // One group per heading: #calls and #Calls (or #to-do and #to_do) read the same, so they are one group, never two
  // headings of one name drawn as one row twice.
  const tags = [...new Map(list.map(first).filter(Boolean).map((tag) => [howSaid(tag), tag])).values()].sort((a, b) => (HOW.indexOf(a) + 1 || 99) - (HOW.indexOf(b) + 1 || 99) || a.localeCompare(b, undefined, { numeric: true }))
  return [...tags.map((tag): [string, Task[]] => [howSaid(tag), list.filter((task) => !!first(task) && howSaid(first(task)) === howSaid(tag))]), ['No tag yet', list.filter((task) => !first(task))]]
}

/** One task back from a fresh start's hold, asked for by name: said where it went, with Undo. */
export function bringBack(task: Pick<Task, 'id' | 'title'>): void {
  void call<string | null>('task:back', task.id).then((at) => {
    if (!at) return
    chime('unshelve')
    toast(`Out of Maybe: ${quoted(splitTags(task.title).text, 48)}`, () => void call('task:hold', task.id, at).then(() => chime('away')))
  })
}

/**
 * Several held tasks back at once (picked, or the whole of Maybe from its heading): one sound, one notice and one
 * Undo for the lot, which puts each back in Maybe with its own day held.
 */
export async function bringAllBack(tasks: Pick<Task, 'id' | 'title'>[]): Promise<number> {
  if (tasks.length === 1) return void bringBack(tasks[0]), 1
  const back = (await Promise.all(tasks.map((task) => call<string | null>('task:back', task.id).then((at) => [task.id, at] as const)))).filter(([, at]) => !!at)
  if (!back.length) return 0
  chime('unshelve')
  toast(`Out of Maybe: ${num(back.length)} tasks`, () => void Promise.all(back.map(([id, at]) => call('task:hold', id, at))).then(() => chime('away')))
  return back.length
}

/** Maybe's heading at the foot of a list, on Tasks and on a tag's page: its count, folded or open, and the way to bring every one of `held` back. */
export function MaybeHeading({ held, count, open, hint, onTurn }: { held: Task[]; count: string | number; open: boolean; /** What it means here, quiet beside it. */ hint: string; onTurn: () => void }): React.JSX.Element {
  return (
    <h2 data-row-part={ON_HOLD} className="list-ink mt-6 mb-1 flex items-start gap-3 border-b pb-1.5 text-meta font-medium text-muted-foreground">
      {/* The words on the same edge as every heading; the fold's chevron after the count. */}
      <button type="button" data-on-hold aria-expanded={open} onClick={() => (chime(open ? 'off' : 'tap'), onTurn())} className="flex min-w-0 flex-1 cursor-pointer flex-wrap items-center gap-1 text-left">
        {ON_HOLD} <span className="font-normal"><Rolling text={count} /></span>
        <ChevronRight className={`size-3.5 transition-transform duration-150 motion-reduce:transition-none ${open ? 'rotate-90' : ''}`} style={{ transitionTimingFunction: EASING }} />
        {/* Short enough for a list beside an open task (its heading about 268px wide): beside the heading, or whole on
            a line of its own under it. The longer words ran past the heading's edge there (13 Dec); they still say what is left out and where to drag. */}
        <SideHint className="text-(--mf-muted-strong)">{hint}</SideHint>
      </button>
      {open && (
        <Tip label="Out of “Maybe”, counted in your list again">
          <button type="button" data-bring-all-back onClick={() => void bringAllBack(held)}
            className="-my-0.5 shrink-0 cursor-pointer rounded-md px-1.5 py-0.5 text-foreground hover:bg-accent">{held.length === 1 ? 'Bring it back' : 'Bring all back'}</button>
        </Tip>
      )}
    </h2>
  )
}

/** A fresh start: every open task on hold in one move, nothing deleted. Each comes back on its day, or when you bring it back. */
function freshStart(): void {
  void call<{ at: string; held: number }>('tasks:fresh-start').then(({ at, held }) => {
    if (!held) return void (chime('nope'), toast('Nothing open to move to Maybe'))
    chime('away')
    toast(held === 1 ? 'A fresh start: 1 task in Maybe, folded in its tab' : `A fresh start: ${num(held)} tasks in Maybe, folded in their tabs`, () => void call('tasks:fresh-undo', at).then(() => chime('unshelve')))
  })
}

/**
 * Who a task is waiting on, set or cleared, said with an Undo: with no day of
 * its own it is given one three days out, to chase them, and the notice says so.
 */
const setWaiting = (task: Pick<Task, 'id' | 'waitingOn' | 'dueAt' | 'allDay' | 'planFor'>, who: string | null): void => {
  if ((task.waitingOn ?? null) === who) return
  const was = { waitingOn: task.waitingOn ?? null, due: task.dueAt, allDay: task.allDay, plan: task.planFor }
  void haligtree.saveTask(task.id, { waitingOn: who }).then(async () => {
    chime(who ? 'tap' : 'off')
    const now = await haligtree.task(task.id)
    const chase = who && !task.dueAt && now?.dueAt ? `, to chase ${whenInLine(now.dueAt, true)}` : ''
    toast(who ? `Waiting on ${who}${chase}` : 'Not waiting on anyone', () => void haligtree.saveTask(task.id, was))
  })
}

/**
 * A task's menu: one builder for one task and for several picked together, so both read alike (the owner, 12 Dec:
 * "why the inconsistency"). The same islands, date chips and priority circles; with several, each acts on every
 * picked one with one notice and one ⌘Z (late-tasks.tsx `forMany`). Every line is for one or several as it stands, and
 * the rest say how many ("Mark 6 done"); a line that only makes sense for one is marked so where it is written (`alone`).
 */
export function taskMenu(picked: Task | Task[], { open, complete, move = moveTo, frog, now, thought, closed, step, moreMoves = [], after = () => undefined, elsewhere = [], order = [] }: {
  /** Where its place among others is its own (a subtask on its task's page): Move up and down, in an island of their own. */
  order?: RowItem[]
  /** With several picked: lets them go once something is done to them. */
  after?: () => void
  /** With several picked: the list's own lines for them in "Elsewhere" (a project's Group). */
  elsewhere?: RowItem[]
  /** Where the list writes a subtask in place under it: in "Do", never a loose line after the islands. Left out, its page does. */
  step?: () => void
  /** The list's own places to move it (a project's sections): inside "Move to…" with the rest. */
  moreMoves?: RowItem[]
  /** On the task's own page: put away as it goes to the Bin, as the page's own “Move to the Bin” does. */
  closed?: () => void
  /** Left out on the task's own page, which is it open already: no "Open" line. */
  open?: () => void
  /** Opens the list's own line for a thought on it, where the list has one (the button that shows on pointing, or ;). */
  thought?: () => void
  complete?: () => void
  move?: (task: Task, days: number) => void
  /** Today's first task, where the list knows it; left out, `now`'s is used, and with neither the menu has no line for it. */
  frog?: string | null
  /** The running session and the frog, from `useTaskNow`. */
  now?: TaskNow
}): RowItem[] {
  const all = Array.isArray(picked) ? picked : [picked]
  const task = all[0]
  const one = all.length === 1
  /** A line for one task only (a focus session, a subtask of it, where it opens): the one mark, so a line written here without it serves several too. */
  const alone = (row: RowItem): RowItem => one && row
  const ids = all.map((each) => each.id)
  const n = num(all.length)
  // A chip or a circle is lit only when every picked one has it.
  const allAre = (test: (each: Task) => boolean): boolean => all.every(test)
  // Several picked: each move made to all of them at once, then the picks let go.
  const then = (work: () => unknown): (() => void) => (): void => void Promise.resolve(work()).then(after)
  const toDay = (days: 0 | 1 | 7): (() => void) => (one ? () => void move(task, days) : then(() => forMany.to(ids, days === 0 ? 'today' : days === 1 ? 'tomorrow' : 'week')))
  const toList = (which: keyof typeof BUCKETS): (() => void) => (one ? () => planFor(task, which) : then(() => forMany.later(ids, which)))
  const toLevel = (level: number): (() => void) => (one ? () => setPriority(task, level) : then(() => forMany.priority(ids, level)))
  const pickADay = (): void => (one ? pickDate(task.id, open) : (after(), forMany.pick(ids)))
  const first = frog !== undefined ? frog : now?.frog
  // On its own page it is open already: a date picked there opens its calendar in place.
  const opened = open ?? ((): void => undefined)
  const running = one && now?.focus && now.focus.taskId === task.id ? now.focus : null
  const open_ = all.some((each) => each.status === 'open')
  const paused = !!running?.pausedAt
  // A session already on it: the pill's own lines, never a second start.
  // Pause in reach; showing, adding time and ending one line deeper, so the menu keeps its length.
  const session: RowItem[] = running
    ? [
        { label: paused ? 'Resume the session' : 'Pause the session', run: () => void (paused ? haligtree.resumeSession(running.id) : haligtree.pauseSession(running.id)).then(() => chime(paused ? 'on' : 'off')) },
        { label: 'The session', items: [
          { label: 'Show the session', run: () => (chime('open'), window.api.showFocus(true)) },
          ...sessionLines(running).map(({ label, keys, run }) => ({ label, keys, run }))
        ] },
        'separator'
      ]
    : !one || !focusToolsShown() ? [] : [open_ && { label: `Start a focus session${task.estimate ? `, ${hoursSaid(task.estimate)}` : ', 25 min'}`, run: () => startOn(task) }, open_ && { label: `Try it for ${TRY_MINUTES} minutes`, run: () => tryFive(task) }]
  // The lines in islands by what they are for, as the page's “…” menu and the list's Sort and View menu group theirs
  // (the owner, 30 Nov: "this is another menu that needs a similar treatment"): When, Do, Open, Move, Share, then the
  // Bin alone at the foot.
  const finish: RowItem[] = one ? [
    // E does here what it does on the row: one that runs over days is touched for today (`pressTask`), and only its own
    // line finishes the lot. Given to “Mark it done” there, E with the menu open finished on Monday what runs to Friday.
    open_ && touches(task) && { label: touchedNow(task) ? 'Not touched today' : 'Touched it today', keys: 'E', hint: 'A dot on its day; it stays open to its last', run: () => touchToday(task) },
    open_ ? { label: 'Mark it done', ...(!touches(task) && { keys: 'E' }), run: complete ?? (() => void completeTask(task)) } : task.status === 'done' && !task.recurrence && { label: 'Not done', run: () => notDone(task) },
    open_ && !!task.recurrence && { label: 'Skip this time', hint: 'On to the next date, not counted as done', run: () => skipTask(task) }
  ] : [open_ && !!complete && { label: `Mark ${n} done`, run: complete }]
  // Every way of giving it a day in one line, as its date chip has them: the menu stays short, and T, M and W still work with it open.
  const spanned = one ? spanOf(task) : null
  const dated = all.some((each) => each.status === 'open' && !!each.dueAt)
  const date: RowItem[] = [open_ && { label: spanned ? `Date: ${spanWords(spanned.first, spanned.last)}` : one && task.dueAt ? `Date: ${when(task.dueAt, !!task.allDay)}` : 'Date', items: [
    alone(first !== undefined && { label: first === task.id ? 'No longer first today' : 'Do this first today', run: () => void (first === task.id ? markFrog(null, task.id) : ((placed(task) ?? Infinity) >= startOfDay(1) && move(task, 0), markFrog(task.id, first ?? null))) }),
    // T, M and W act on the row under the cursor: said only where one is picked.
    { label: one ? 'Do it today' : 'Do them today', ...(one && { keys: 'T' }), run: toDay(0) },
    { label: one ? 'Do it tomorrow' : 'Do them tomorrow', ...(one && { keys: 'M' }), run: toDay(1) },
    { label: one ? 'Do it next week' : 'Do them next week', ...(one && { keys: 'W' }), run: toDay(7) },
    { label: 'Pick a date…', run: pickADay },
    dated && { label: one ? 'Clear the date' : `Clear the date of ${n}`, run: then(() => forMany.clearDate(ids)) },
    'separator' as const,
    { heading: 'No day yet, for' },
    ...(Object.keys(BUCKETS) as (keyof typeof BUCKETS)[]).map((which) => ({ label: BUCKETS[which], run: toList(which) })),
    alone('separator'), alone(snoozeItems('task', task, opened))
  ] }]
  // A day and a priority in one press, at the top, as Todoist's task menu has them (the user, 25 Nov): each its mark,
  // named on pointing; the full Date and Priority lines below keep everything else. With several, lit when all have it.
  const litOn = (from: number): boolean => allAre((each) => { const day = placed(each); return !spanOf(each) && day !== null && day >= startOfDay(from) && day < startOfDay(from + 1) })
  const quick: RowItem[] = open_ ? [
    { name: 'Its date', swatches: [
      { label: one ? 'Today  T' : 'Today', word: 'Today', color: '', icon: <Sun className="size-4" style={{ color: 'var(--tt-color-text-green)' }} />, on: litOn(0), closes: true, run: toDay(0) },
      { label: one ? 'Tomorrow  M' : 'Tomorrow', word: 'Tomorrow', color: '', icon: <Sunrise className="size-4" style={{ color: 'var(--tt-color-text-orange)' }} />, on: litOn(1), closes: true, run: toDay(1) },
      { label: one ? 'Next week  W' : 'Next week', word: 'Next week', color: '', icon: <CalendarArrowUp className="size-4" style={{ color: 'var(--tt-color-text-purple)' }} />, on: false, closes: true, run: toDay(7) },
      { label: 'Maybe', word: 'Maybe', color: '', icon: <SomedayMark className="size-4" style={{ color: 'var(--tt-color-text-blue)' }} />, on: allAre((each) => !!each.heldAt), closes: true, run: toList('someday') },
      { label: 'Pick a date…', word: 'More…', color: '', icon: <Ellipsis className="size-4 text-muted-foreground" />, on: false, closes: true, run: pickADay }
    ] },
  ] : []
  // The number keys set the priority of the row under the cursor: said only where one is picked.
  const priority: RowItem[] = open_ ? [{ name: 'Its priority', swatches: [1, 2, 3, 4, 0].map((level) => ({ label: one ? `${PRIORITY_NAMES[level]}  ${level}` : PRIORITY_NAMES[level], word: level ? PRIORITY_NAMES[level] : 'None', color: '', icon: <PriorityRing level={level} className="size-4" />, on: allAre((each) => (each.priority || 0) === level), closes: true, run: toLevel(level) })) }] : []
  // Its length, its repeat, getting ready and its goal: written once for one, several and a mixed pick (task-about.tsx).
  const about = open_ ? aboutLines(all, one ? undefined : after) : null
  const held = all.filter((each) => each.status === 'open' && !!each.heldAt)
  const opening: RowItem[] = [
    // No "Open": a click (or ↵) opens it, as every row does (the owner, 1 Dec: "do we really need an 'open'").
    held.length > 0 && { label: one ? 'Bring it back' : `Bring back ${num(held.length)}`, hint: 'Out of “Maybe”, counted in your list again', run: one ? () => bringBack(task) : () => void bringAllBack(held).then((back) => back && after()) },
    ...(one ? openItems('task', task.id) : []),
    // The note under its name, to read or change (the tracker: "so how do i edit that attached file here?").
    alone(!!task.fromId && { label: `Open ${quoted(splitTags(task.fromTitle ?? '').text || 'New note', 80)}`, hint: task.fromType === 'task' ? 'The task it was a subtask of' : 'The note it came from', run: () => (chime('open'), window.dispatchEvent(new CustomEvent('haligtree:open', { detail: { type: task.fromType ?? 'capture', id: task.fromId } }))) }),
    alone(!!thought && { label: 'Add a thought…', keys: ';', run: thought }),
    // A tag for several at once; one task's tags are typed in its name.
    !one && open_ && { label: `Add a tag to ${n}…`, run: then(() => forMany.tag(ids)) },
    // Tasks live in projects, never in folders (lib/projects.ts).
    { label: 'Move to project…', keys: '⇧⌘M', run: () => askProject(ids) },
    all.some((each) => !!each.projectId) && { label: one ? 'Take out of its project' : 'Take out of their projects', hint: 'Stays in Tasks', run: then(() => moveToProject(ids, null)) },
    // Bigger than a task: a goal, with a day or none (Someday), its name brought along; the task leaves Tasks with Undo
    // (the owner, 24 Nov: "what to do when a task becomes a long term goal or someday").
    alone(open_ && { label: 'Turn into a goal…', hint: 'With a day, or Someday; it leaves Tasks', run: () => void turnIntoGoal(task) })
  ]
  const share: RowItem[] = [
    alone(copyLinkItem(`task:${task.id}`, splitTags(task.title).text || task.title)),
    { label: one ? 'Copy the task' : `Copy ${n} tasks`, run: () => copy(all.map((each) => splitTags(each.title).text || each.title).join('\n'), one ? 'Task copied' : `Copied ${n}, one to a line`) },
    remindersItem(all, after)
  ]
  const leaving: RowItem[] = one ? [
    // Said as every list says it, so a task picked with ⌘A reads the same as a note: ⌫ does it.
    open_ && { label: 'Move to the Bin', hint: 'Closed without doing; it can come back', keys: '⌫', danger: true, run: () => closeTask(task.id, closed) },
    // A done one too: off the list and out of what counts as done, coming back done at its own time with Undo.
    task.status === 'done' && { label: 'Move to the Bin', hint: 'No longer counted as done; it can come back', keys: '⌫', danger: true, run: () => void moveToBin([{ type: 'task', id: task.id, status: 'done' }]) }
  ] : [binItem(all.map((each) => ({ type: 'task', id: each.id, status: each.status })), after)]
  // Moving it elsewhere (a project or out of one, a goal, a note, a folder) is one choice, so one line that opens them,
  // and sharing another: islands group, and what is one decision folds behind one line, so the menu stays short (the
  // owner, 1 Dec: "not just grouping but encapsulating similar things together so the main list does not grow too long").
  const movesAt = opening.findIndex((item) => !!item && item !== 'separator' && 'label' in item && item.label === 'Move to project…')
  const moves: RowItem[] = [...opening.slice(movesAt), open_ && toNoteItem(ids, after), open_ && toFolderItem(ids, after)]
  // A subtask, light or full, out from under its task by right-click as by a drag (item 281): a line of its own, never
  // folded inside "Move to…", where it could not be found.
  // Or under another (the owner, 3 Dec, a drag onto one of today's three only swapping): the picker of open tasks.
  const out: RowItem[] = !one ? []
    : task.stepOf ? [{ label: 'Make it a task', hint: 'Out from under its task, a task of its own', run: () => makeItATask(task) }]
    : open_ && !task.recurrence ? [{ label: 'Make it a subtask of…', hint: 'Under another open task, still a whole task', run: () => askParent(task.id) }] : []
  // A subtask of its own, written where the list can (Today's line under it), else on its page: a subtask holds none.
  const sub = alone(open_ && !task.stepOf && { label: 'Add a subtask', hint: 'Something to do as part of it', run: step ?? (() => addSubtask(task.id, opened)) })
  return [
    { island: 'When', rows: [...quick, ...date, ...(about?.when ?? [])] },
    { island: 'Priority', rows: priority },
    { island: 'Do', rows: [...session.filter((item) => item !== 'separator'), ...finish, sub, alone(open_ && shortenLine(task.id, task.title, !!task.private))] },
    { island: 'Elsewhere', rows: [...out, ...opening.slice(0, movesAt), about?.goal, { label: one ? 'Move to…' : `Move ${n} to…`, items: [...moves, ...moreMoves] }, { label: 'Share', items: share }, ...elsewhere] },
    // Private as a note is, by the note's own line and words (one-or-many.ts privateLine, notes.ts privateMany).
    { island: ISLANDS.mark, rows: [privateLine(all.length, { on: allAre((each) => !!each.private), run: then(() => privateMany('tasks', ids, !allAre((each) => !!each.private))) })] },
    ...(order.length ? [{ island: 'Order', rows: order }] : []),
    ...leaving
  ]
}

/** On Today's list, as every list counts it: open, not waiting on anyone, and today's or late. */
export { onToday }

/**
 * Today's list just cleared: a soft open chord after the tick's own sound,
 * the words, and one next step, Close the day, where that sheet lives and the
 * day is not closed yet. Today's page hears it too, and rises into its rest.
 */
export function dayCleared(back: () => void, keep?: { label: string; key: string; run: () => void }): void {
  setTimeout(() => chime('clear'), 240)
  window.dispatchEvent(new CustomEvent('haligtree:day-cleared'))
  const home = new URLSearchParams(location.search).get('view') === 'home'
  toast('That is everything for today', back, 'success',
    keep ?? (home && !dayClosed() ? { label: 'Close the day', key: 'c', run: () => openCloseDay() } : undefined))
}

/**
 * The list a new task landed in, said only when it is not the one you are in: its home tab (homeOf), the one Tasks
 * lists it on. One with no day and no later list is on Later, under "No tag yet": the notice said Upcoming (item 117).
 */
export async function landed(made: Made, here: string): Promise<string> {
  const task = await haligtree.task(made.id)
  if (!task) return 'Task added'
  // Typed on Upcoming with no day in the words: tomorrow, so it stands where it was typed. It went to Later, off the
  // page, with only a notice to say where (the owner, 18 Dec: "fix").
  if ((here === 'upcoming' || here === 'tomorrow') && !made.existed && homeOf(task) === 'later' && !bucket(task) && !task.dueAt && !task.heldAt) {
    await haligtree.saveTask(task.id, { due: shiftTo(1, null) })
    return 'Added for tomorrow'
  }
  const home = homeOf(task)
  const later = bucket(task)
  if (home === here) return 'Task added'
  if (home === 'routines') return 'Added to Routines'
  if (home === 'today') return 'Added to Today'
  if (home === 'upcoming') return `Added to Upcoming, ${whenInLine(new Date(placed(task)!).toISOString())}`
  if (later === 'someday') return `Added to ${BUCKETS.someday}`
  return later ? `Added to Later, for ${BUCKETS[later].toLowerCase()}` : 'Added to Later, with no day yet: put a day in the words to date it'
}

/** Open tasks under the note each came from, the ones typed straight in last. */
const byNote = (list: Task[]): [string, Task[], string][] =>
  Object.entries(Object.groupBy(list, (task) => task.fromId ?? '') as Record<string, Task[]>)
    .sort(([a], [b]) => (a ? 0 : 1) - (b ? 0 : 1))
    .map(([id, tasks]) => [tasks[0].fromTitle || (id ? 'Untitled' : 'Typed here'), tasks, id])

/**
 * Tasks, the way Todoist lists them: Today with what is late on top, Upcoming
 * by day, and a line at the top that reads the date and the repeat out of what
 * you type. A task is not a note with a tickbox: it has a when, a record of each
 * time it was done, and a way back to the capture it came from.
 */
/** The one Tasks row's tabs: Tomorrow and This week are the top of Upcoming; routines due today are in Today too. */
/** Every order a Tasks tab offers; a later list leaves out Scheduled, a routine Due by. */
// "Priority" orders by priority and, among the same, the soonest day: one choice, not two near-twins.
const TASK_SORTS = [{ id: 'manual', label: 'Your order' }, { id: 'priority', label: 'Priority' }, { id: 'name', label: 'Name' }, { id: 'due', label: 'Scheduled' }, { id: 'deadline', label: 'Due by' }, { id: 'added', label: 'Date added' }]
const TASK_TABS = [{ id: 'today', label: 'Today' }, { id: 'upcoming', label: 'Upcoming' }, { id: 'later', label: 'Later' }, { id: 'routines', label: 'Routines' }, { id: 'alltasks', label: 'All' }, { id: 'projects', label: 'Projects' }, { id: 'taskgoals', label: 'Goals' }] as const

/** Tasks' one row of tabs, the same on every Tasks page, a project's own too (projects-view.tsx). */
export function TasksTabs({ mode, onOpen, drops, again = false }: { mode: string; onOpen?: (type: string, id: string) => void; drops?: Record<string, string>
  /** On a page inside a tab (a project's): its lit tab pressed goes back to that tab's own list. */
  again?: boolean }): React.JSX.Element {
  const go = (id: string): void => void (again && chime('tap'), onOpen?.('view', id))
  // Every tab floats at the pane's foot, one press from anywhere down a long list, as Dia's switch does (the owner, 1 Dec).
  // Projects too: alone in the bar's top-left while the rest floated at the foot, it made two navigations for one page (3 Dec).
  return (
    // Nothing of it in the bar: put in the page's content, as Goals' switch is, so the bar's count stands on the left as
    // on every page with no tabs up there.
    <div data-list-tabs className="contents">
      <FloatingSwitch>
        <TabChips name="tasks-when" float tabs={TASK_TABS.map((one) => ({ value: one.id as string, label: one.label }))} value={mode} quiet={again} onChange={go} drops={drops} />
      </FloatingSwitch>
    </div>
  )
}

/** Every open task in one list, by when: overdue, today, tomorrow, this week, later, no date. */
/** The one tab an open task lives in (lib/tasks.ts), the rule quick capture's Tasks tab lists by too. */
export { homeOf }

/** The fold a fresh start's tasks wait in, at the foot of the tab each belongs to. */
// Maybe: what you have not committed to (once "On hold", and Someday too), at the foot of its tab, counted nowhere (the owner, 30 Nov).
const ON_HOLD = 'Maybe'
/** Today's three, a part of Today of their own. */
const THREE = "Today's three"
const DONE = 'Done'
/** The parts of a list a dropped task is put on the day of: how many days from today. */
const DAY_PARTS: Record<string, number> = { Today: 0, Tomorrow: 1 }
/** A task put on a day by a drop: its day, and a deadline already gone by moved to that day too; with what it was, for Undo. */
const onDay = (task: Task, days: number): { was: TaskPatch; patch: Partial<Task>; save: { due: string; deadline?: string } } => {
  const due = shiftTo(days, task.dueAt)
  const late = !!task.deadline && Date.parse(task.deadline) < Date.parse(due)
  const deadline = late ? shiftTo(days, task.deadline) : undefined
  return {
    was: { ...dayWas(task), ...(late ? { deadline: task.deadline ?? null } : {}) },
    patch: { dueAt: due, ...(deadline ? { deadline } : {}) },
    save: { due, ...(deadline ? { deadline } : {}) }
  }
}

const byWhen = (list: Task[]): [string, Task[]][] => {
  // Never before the day after tomorrow: weeks start on Monday, so on a Sunday the week ended where tomorrow starts,
  // and a task for tomorrow stood under Tomorrow and Later both (22 Nov: drawn twice, and more each draw after).
  const weekEnd = Math.max(dayjs().startOf('week').add(1, 'week').valueOf(), startOfDay(2))
  const after = list.filter((task) => dayOf(task) >= weekEnd)
  return [
    ['Overdue', list.filter((task) => dayOf(task) < startOfDay())],
    ['Today', list.filter((task) => dayOf(task) >= startOfDay() && dayOf(task) < startOfDay(1))],
    ['Tomorrow', list.filter((task) => dayOf(task) >= startOfDay(1) && dayOf(task) < startOfDay(2))],
    ['This week', list.filter((task) => dayOf(task) >= startOfDay(2) && dayOf(task) < weekEnd)],
    // A day after this week, or put off to a later list (this month, this year, someday).
    ['Later', after.filter((task) => dayOf(task) < Infinity || !!bucket(task))],
    ['No date', after.filter(noDate)]
  ]
}

export function TasksView({ mode, focus, onOpen, keep, lead: givenLead, said, project, more }: {
  /** At the line's right, before Display: a project's List | Board switch. */
  more?: React.ReactNode
  mode: 'today' | 'tomorrow' | 'upcoming' | 'routines' | 'later' | 'alltasks'; focus?: string; onOpen?: (type: string, id: string) => void
  /** A project's own page (projects-view.tsx): new tasks land in it, and its groups head the list. */
  project?: string
  /** Only these, as a project's page shows its own tasks (projects-view.tsx): the same list, rows and keys. */
  keep?: (task: Task) => boolean
  /** In place of the tabs at the line's left. */
  lead?: React.ReactNode
  /** Over the list: a project's head (its name, path and the projects inside it). */
  said?: React.ReactNode
}): React.JSX.Element {
  // Tomorrow is the top of Upcoming: its tasks live there.
  const home = mode === 'tomorrow' ? 'upcoming' : mode
  // Hidden until a later day: All always lists them, each marked; the other tabs leave them out unless the box under
  // their list is ticked (the owner, 9 Dec: "hidden tasks can still be seen under the all screen right?").
  const everyOne = useLive(haligtree.tasksWithHidden, [] as Task[])
  const showHidden = !!useLive(haligtree.settings, null as Settings | null)?.showSnoozed
  const listsHidden = mode === 'alltasks' && !project
  const nav = useNav()
  const day = useToday()
  const every = useMemo(() => (listsHidden || showHidden || unloaded(everyOne) ? everyOne : everyOne.filter((task) => !snoozed(task))), [everyOne, listsHidden, showHidden, day]) // eslint-disable-line react-hooks/exhaustive-deps
  // A project's groups (lib/projects.ts), and the one being named in place on its heading, just made.
  const taskGroups = useTaskGroups()
  const taskSections = useTaskSections()
  const allProjects = useProjects()
  // Outside a project's own page, an archived project's tasks are put away with it: All's “Done” listed every old
  // project's finished tasks after Start fresh archived them (the owner, 18 Dec: "not going all the way").
  const away = useMemo(() => new Set(allProjects.filter((one) => one.archived).map((one) => one.id)), [allProjects])
  // A light subtask with no project of its own is its task's (light-subtask.ts), so it goes where its task's project goes:
  // a ticked one under a task in an archived project stood alone in All's “Done”.
  const real = useMemo(() => {
    if (unloaded(every)) return every
    const projectOf = new Map(every.map((task) => [task.id, task.projectId]))
    const home = (task: Task): string | null | undefined => task.projectId ?? (task.light && task.stepOf ? projectOf.get(task.stepOf) : null)
    return every.filter((task) => { const at = home(task); return (!keep || keep(task)) && (!!project || !at || !away.has(at)) })
  }, [every, keep, project, away])
  const projectOwn = allProjects.find((one) => one.id === project)
  // Its sub-projects, said by its empty page ("1 sub-project above"), where its own list is empty.
  const projectSubs = project ? allProjects.filter((one) => one.parent === project && !one.archived).length : 0
  const projectName = projectOwn?.name ?? 'this project'
  const [namingGroup, setNamingGroup] = useState<string | null>(null)
  // A group named as it is made: that first name is part of making it, so one ⌘Z takes the group back.
  const [freshGroup, setFreshGroup] = useState<string | null>(null)
  useEffect(() => {
    if (!project) return
    const name = (event: Event): void => { const { id } = (event as CustomEvent<{ id: string }>).detail; setNamingGroup(id); setFreshGroup(id) }
    window.addEventListener('haligtree:task-group-name', name)
    return () => window.removeEventListener('haligtree:task-group-name', name)
  }, [project])
  // Drawn again at midnight: Overdue, Today and Tomorrow are the new day's when the page is left open.
  useToday()
  // What a fresh start holds stays in its own tab, folded and dimmed under "On hold" at the foot: never moved out of sight.
  // Kept by name, as the lists are: Back to this page draws it at once from what was read last, and reads afresh.
  const allHeld = useHeld()
  /** Every task, those in Maybe too, which the list above leaves out: what a task's subtasks are counted and drawn from. */
  const everyKid = useEvery(every)
  // Only its own on a project's page, as its list is (a fresh start held every project's there).
  // Maybe too: Start fresh holds every open task in its archived "From before", and All's “Maybe 30” still listed them.
  const held = allHeld.filter((task) => (mode === 'alltasks' || homeOf(task) === home) && (!keep || keep(task)) && (!!project || !task.projectId || !away.has(task.projectId)))
  const [heldOpen, setHeldOpen] = useState(false)
  // What was ticked off, folded at the foot of All and a project's page, newest first, drawn as the Journal draws a
  // day's done ones: the green tick, the words struck, when it was done (the user, 25 Nov: "why isnt there a way to view
  // ticked/completed tasks").
  const [doneOpen, setDoneOpen] = useState(false)
  // Done's parts opened or folded by hand, and whether the months before the last two weeks are shown.
  const [doneFolds, setDoneFolds] = useState<Record<string, boolean>>({})
  const [doneEarlier, setDoneEarlier] = useState(false)
  // Grouped by tag, each tag folds on its own, kept per tab: a long Later reads as a few interests, not one pile.
  const [folds, setFoldsRaw] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(`tasks.folds.${mode}`) ?? '[]') } catch { return [] } })
  const setFolds = (next: string[]): void => (setFoldsRaw(next), void (() => { try { localStorage.setItem(`tasks.folds.${mode}`, JSON.stringify(next)) } catch { /* Not kept: fine. */ } })())
  // Late ones on a tab not their own: open when a few, folded to their red heading when many, so they never bury the tab.
  // A fold just opened: its rows ease in one after another, as a few (useArrivals) already do, so a long one never pops in at once.
  const [unfolded, setUnfolded] = useState<{ ids: string[]; at: number } | null>(null)
  const unfold = (list: Task[]): void => setUnfolded({ ids: list.map((task) => task.id), at: performance.now() })
  // Nothing of this list's yet: a few made-up tasks show what it holds, dimmed and out of reach.
  // Written in, the list is yours from the first line: the made-up tasks give way to it.
  const [writing, setWriting] = useState<{ after: string | null; /** A line above this task (⇧O) rather than under `after`. */ before?: string; step?: string; /** A subtask line right under this subtask of `step`, not under the last of them. */ under?: string; text: string } | null>(null)
  // The task whose subtask line was just left: its row stays a moment, folding shut, so the rows under it glide up.
  const [stepGone, setStepGone] = useState<string | null>(null)
  // Upcoming's own are what end its example: a task with no day, put in Later, flipped it to the plain empty page while
  // Upcoming still held nothing, a new painting with it (the owner, 18 Dec).
  const example = !keep && !writing && !unloaded(real) && !unloaded(held) && !real.some((task) => task.status === 'open' && (mode === 'routines' ? !!task.recurrence : mode === 'later' ? homeOf(task) === 'later' : mode === 'upcoming' ? homeOf(task) === 'upcoming' : true)) && !held.length
  const freshAway = useFreshAway()
  /** An open task on this page, out of Maybe: what “I have 15 min” and “Move every open task to Maybe” act on. */
  const openHere = !example && real.some((task) => task.status === 'open' && !task.heldAt)
  /** The page's one painting, the same behind its example and its empty page: they picked by their own words, so one page showed two. */
  const scene = mode === 'today' ? 'today' : `tasks:${mode}`
  const examples = useMemo(exampleTasks, [])
  // A drop's new places, drawn from the moment it is let go until the saved ones come back: the list switching to your
  // own order on that drop re-sorted it by the old places first, so the task stood back where it was picked up until
  // the save came back, then jumped (17 Nov 18; 58). Let go of once the tasks read back hold them, or once any read
  // after the save has come; a save that fails puts the rows back, and says why.
  const [placing, setPlacing] = useState<Map<string, Partial<Task>> | null>(null)
  /** The ones whose save has answered. Not a state: told as one, the whole list was drawn once more only to know it. */
  const placesSaved = useRef<Map<string, Partial<Task>> | null>(null)
  useAsRead(real, placing, (at) => {
    if (placesSaved.current === at || [...at].every(([id, patch]) => { const task = real.find((one) => one.id === id); return !!task && Object.entries(patch).every(([key, value]) => task[key as keyof Task] === value) })) setPlacing(null)
  })
  const placed = useMemo(() => (placing ? real.map((task) => (placing.has(task.id) ? { ...task, ...placing.get(task.id) } : task)) : real), [real, placing])
  const tasks = example ? examples : placed
  // Opened from elsewhere with its words already read: on them from the first frame.
  const [open, setOpen] = useState<TaskFull | null>(() => (focus ? readNow<TaskFull>('task', focus) ?? null : null))
  const [draft, setDraft] = useState('')
  const kept = useKept()
  const [typed, setTyped] = useState('')
  const { ticking: leaving, tickOff, tickLot } = useTickOff(280, real)
  // The row a thought is being written under, without opening the task.
  const [glossing, setGlossing] = useState<string | null>(null)
  // Folds turned by hand, the same on every list (lib/tasks.ts useKidFolds). A task left alone starts folded, its subtasks
  // under its count (the owner, 21 Dec: "on every page that supports it, it should not start expanded"); a search still
  // opens the ones it finds.
  const [kidFolds, setKidFolds] = useKidFolds()
  /** The tasks whose subtasks are drawn under them now, and every task here with subtasks, read as the list is laid out. */
  const kidsShown = new Set<string>()
  const withKids = new Set<string>()
  /** A task's subtasks, light and full, for its count: the ones its fold shows (lib/tasks.ts countedKid). */
  const kidsCounted = useMemo(() => kidCounts(everyKid), [everyKid])
  const kidsCount = (id: string): { done: number; all: number } => kidsCounted.get(id) ?? { done: 0, all: 0 }

  // Later starts grouped by tag, its interests apart; every other tab by date.
  // A project's page keeps its own look, not All's: with All in the Eisenhower matrix, opening "Mars base" showed All's
  // 27 tasks in the matrix under the project's name (menu-icons-walk, 18 Dec).
  const [view, setView] = useView(project ? 'tasks:project' : `tasks:${mode}`, { sort: 'manual', group: mode === 'later' ? 'tag' : 'when' })
  // All's own filter, “New”: the tasks taken in the last two days, whatever their day, newest first (lib/tasks.ts
  // isNewTask), as quick capture's Tasks › New lists them: where a task just made is found, now tasks never wait in the
  // Inbox (the owner, 19 Dec). A tab of its own was All seen another way (the owner, 20 Dec: "why cant 'new' be a
  // tab/filter on 'all'"). Kept in the step, so Back finds All as it was.
  const [filter, setFilter] = useState<'all' | 'new'>(() => (listsHidden && nav?.here.tab === 'new' ? 'new' : 'all'))
  useStepKept('tab', filter, (tab) => setFilter(tab === 'new' ? 'new' : 'all'), 'all')
  const newOnly = listsHidden && filter === 'new'
  const focusTools = useFocusTools()
  const hasAi = useHas('ai')
  // Today's list is written in where it stands: a new line under a task (or at the end), or a step of one.
  // The line being written: an editor line, as the "For tomorrow" box's, so @ picks a note there too (day-line.tsx).
  // Known by its place, so the caret goes only to the line where the writing now stands: a line on its way out (a step
  // fading under its task after an empty ↵) still holds the caret for a moment, and taking that one for the new line left
  // the caret on nothing, so the next words went elsewhere.
  const lineRef = useRef<{ key: string; line: LineHandle } | null>(null)
  const lineKeyOf = (now: typeof writing): string => (!now ? '' : now.step ? `step:${now.step}` : `line:${now.after}:${now.before}`)
  // Moved by a key (↵ after a task is made, ⇥, ⇧⇥): the line leaving its old place is not leaving the writing.
  const moving = useRef(false)
  const startWriting = (after: string | null): void => (chime('tap'), setWriting({ after, text: '' }))
  // The written page is gone: a Today last left on it opens as the list.
  useEffect(() => void (view.group === 'page' && setView({ ...view, group: 'when' })), [view.group]) // eslint-disable-line react-hooks/exhaustive-deps
  // The caret goes to the line wherever it now stands, as soon as it is drawn.
  // Wanted until the line has it: a line drawn a moment later (the list coming in, the made-up tasks giving way) takes it as it is drawn.
  const caretWanted = useRef(false)
  const takeCaret = (line: LineHandle): void => {
    if (!line.focused()) line.focus('end')
    if (line.focused()) (caretWanted.current = false), (moving.current = false)
  }
  useLayoutEffect(() => {
    if (!writing) return
    caretWanted.current = true
    const put = (): void => void (lineRef.current?.key === lineKeyOf(writing) && takeCaret(lineRef.current.line))
    // A menu still closing hands the caret back to its row as it goes: the line waits for that, then takes it.
    if (!document.querySelector('[role="menu"]')) put()
    if (!caretWanted.current) return
    // Asked from ⌘K or a right-click menu: it holds the caret until it closes and hands it back, and then it comes to the line.
    const handed = (event: FocusEvent): void => {
      if ((event.target as HTMLElement | null)?.closest?.('[role="dialog"], [role="menu"]')) return
      document.removeEventListener('focusin', handed)
      put()
    }
    document.addEventListener('focusin', handed)
    return () => document.removeEventListener('focusin', handed)
  }, [writing?.after, writing?.before, writing?.step, !writing]) // eslint-disable-line react-hooks/exhaustive-deps
  // Or as the Matrix: Today's tasks, or on All every task, in its four boxes; the Matrix's own keys and drags take over.
  const matrixed = !project && !newOnly && (mode === 'today' || mode === 'alltasks') && view.group === 'matrix'
  // Maybe's too: a tag worn only by tasks waiting there was not offered, so its tasks could not be found by it (23 Dec).
  const withHeld = [...tasks, ...held]
  const facets = taskFacets(withHeld)
  // Filtered and ordered first; the view's own groups are cut from what is left.
  // By the one table of orders (lib/tasks.ts TASK_ORDERS), the one Today is listed by everywhere else too.
  const [[, chosenTasks]] = arrange(tasks, view, facets, TASK_ORDERS)
  // Routines live in a view of their own, or they flood Today; what was put
  // off to a later list waits there, out of the lists with days, except on the
  // day it comes back from hiding: then it is on Today too, saying "Back today",
  // as the sidebar's count (onToday) has it.
  // Each open task has one home tab (homeOf); All has every one. Waiting ones sit in their own group of that tab.
  // Found by its words as you type, the lists' own search field (note-list.tsx `ListSearch`), as the Bin is: its name
  // and its tags, what its row shows. Every list (Today, Upcoming, All...) and the buttons act on what it leaves.
  // A search finds a task by its subtasks too, and unfolds it to show them: a subtask with no day of its own stands only
  // under its task, so "prep" found nothing while "Prep for interview" sat folded under "hyperbolic chamber" (the owner, 9 Dec).
  const sought = typed.trim().toLowerCase()
  const says = (task: Task): boolean => task.title.toLowerCase().includes(sought)
  const kidSays = (id: string): boolean => !!sought && every.some((one) => one.stepOf === id && one.status !== 'dropped' && says(one))
  const found = (task: Task): boolean => !sought || says(task) || kidSays(task.id)
  // Ticked tasks kept where they were (item 302, Sort and View's "Ticked tasks: Stay until tomorrow", this list's own
  // choice): one done today stands in its place, filled and struck, as today's three keep theirs; the day's turn takes
  // it away (the minute's look below reads the day again). Counted in "done today", never in "to go".
  const stay = !example && view.ticked === 'stay'
  const doneNow = (task: Task): boolean => task.status === 'done' && !!task.completedAt && dayKey(task.completedAt) === dayKey()
  // A subtask whose task is done or dropped is that task's past, never a row of its own (lib/tasks.ts standsIn).
  const stands = standsIn(every)
  const open_ = chosenTasks.filter((task) => (task.status === 'open' || (stay && doneNow(task))) && found(task) && (example || stands(task) || !!task.light))
  // Someday is put away on purpose: Later holds it, never the All tab's list of what is still to do (the user, 25 Nov).
  // A project's page holds all of its open tasks, someday ones too (its count in the sidebar and head counts them).
  // The same rule as quick capture's Tasks tab (lib/tasks.ts onTab), so the two count alike.
  const live = newOnly ? open_.filter(isNewTask).sort(newestFirst)
    : mode === 'alltasks' ? open_.filter((task) => !!project || onTab('alltasks', task))
    : open_.filter((task) => !task.waitingOn && onTab(home as TaskTab, task))
  const waiting = mode === 'alltasks' ? [] : open_.filter((task) => task.waitingOn && homeOf(task) === home)
  // Late lives on Today alone: every other tab says it in one quiet line that leads there, never a red group of its own.
  const lateHere = mode === 'upcoming' || mode === 'later' || mode === 'routines' ? open_.filter((task) => dayOf(task) < startOfDay() && homeOf(task) !== home) : []
  const base = mode === 'today' ? live.filter((task) => dayOf(task) < startOfDay(1)) : mode === 'tomorrow' ? live.filter((task) => dayOf(task) >= startOfDay(1) && dayOf(task) < startOfDay(2)) : live
  // Pull, the gentlest of the three: a task whose time has come rises to the
  // top of Today instead of making a noise. Looked at again each minute.
  const settings = useLive(haligtree.settings, null as Awaited<ReturnType<typeof haligtree.settings>> | null)
  // Today's words, read again on every save, toward the day's target: "120 of 500 words today".
  const target = settings?.writeTarget ?? 0
  const written = useLive(() => call<number>('words:today'), 0, [], undefined, 'words-today')
  const writtenSaid = written >= target ? `${num(written)} words today, past your ${num(target)}` : `${num(written)} of ${num(target)} words today`
  // Calendar meetings still to come today: the day's budget leaves them out of the time left.
  const meetingsLeft = useMeetingsLeft(settings?.dayEnd)
  const notify = settings?.notify
  const carryAsk = Math.max(2, settings?.carryAsk ?? 5)
  // Tomorrow's first task, picked when the day was closed: it leads Today on its day.
  const frog = mode === 'today' ? frogOn(settings) : null
  const now = useTaskNow()
  // The time spent on every task here, and the session running on one: read once for the list (task-time.tsx).
  const time = useTaskTime()
  useMinute()
  // A task that runs over days is today's every day it runs (item 307), never late until its last day has gone.
  const today = base.filter((task) => dayOf(task) >= startOfDay() || running(task))
  // Today's three, kept for the day (lib/tasks.ts threeOf): chosen from the late ones, then today's, in the page's order.
  const [threeTick, setThreeTick] = useState(0)
  void threeTick
  // How many: 1 to 5, three unless the ⋯ menu or Settings says (the owner, 9 Dec).
  const top = topCount(settings)
  const threeIds = mode === 'today' && view.group === 'when' && !example && !typed.trim() ? threeOf(base, real, frog, top) : []
  const setThree = (ids: string[]): void => (saveThree(ids), setThreeTick((n) => n + 1))
  // Today's three is a place of three slots of its own, not a part of the list that grows and shrinks (the user, 26 Nov:
  // "a designated area that only supports 3"): an empty slot says so, its rows never slide while a task is carried, and
  // a task is put in, swapped or taken out by dropping it on a slot or off the three.
  const threeOn = mode === 'today' && view.group === 'when' && !example && !typed.trim()
  // Today in its parts (lib/tasks.ts todayParts): the one cut the Journal day, the Today sticky and quick capture's Today list by.
  const parts = todayParts(base, tasks, { frog, three: threeIds, notify })
  const threeTasks = parts.three
  // Folded at the foot on every tab until opened, the same list in the same place (the user, 23 Nov: open at the top on
  // a tab with nothing else, folded at the foot on the others, it read as a different list on each). With nothing else
  // on the tab its heading says so.
  const heldShown = heldOpen
  // A light subtask is never a row of its own, so one left of a task elsewhere is not something here.
  const onlyHeld = !open_.some((task) => !task.heldAt && !task.light && (mode === 'alltasks' || homeOf(task) === home))
  // Maybe, found by the same typed words as every other row: a search that matches none of it leaves no "Maybe 1" folded
  // under "Nothing matches" (the owner, 9 Dec: hunt down every list that shows something a search should have hidden).
  // And by what is filtered (Sort and View): with #health picked, all of Maybe still stood folded under its few (23 Dec).
  const [[, heldChosen]] = arrange(held, view, facets, {})
  const heldHere = heldChosen.filter(found)
  const heldGroup: [string, Task[], string?][] = !example && heldHere.length ? [[ON_HOLD, heldShown ? heldHere : [], 'held']] : []
  // Done answers the filters too: with a tag picked, “Done 207” stood under the one task that wore it (23 Dec).
  const doneList = !example && (mode === 'alltasks' || project) ? arrange(tasks.filter(doneIn(every)), view, facets, {})[0][1].filter((task) => found(task) && !(stay && doneNow(task))).sort((a, b) => b.completedAt!.localeCompare(a.completedAt!)) : []
  // Done, by when (the owner, 30 Nov: "so where does this end? ... what is the time window too?"): This week, Last
  // week, then each month, every one folded with its count and only the latest open. The last two weeks show at
  // first; the rest is one press away ("Earlier · 41"), never cut off unsaid.
  const doneParts = doneOpen ? donePartsOf(doneList) : []
  const recent = doneParts.filter((part) => part.week)
  const earlierCount = doneParts.filter((part) => !part.week).reduce((sum, part) => sum + part.tasks.length, 0)
  const partsShown = doneEarlier || !recent.length ? doneParts : recent
  const partOpen = (key: string): boolean => doneFolds[key] ?? key === partsShown[0]?.key
  const doneGroup: [string, Task[], string?][] = doneList.length
    ? [
        [DONE, [], 'done'],
        ...partsShown.map((part): [string, Task[], string] => [part.label, partOpen(part.key) ? part.tasks : [], `donepart:${part.key}`]),
        ...(doneOpen && !doneEarlier && recent.length && earlierCount ? [['Earlier', [], 'done-earlier'] as [string, Task[], string]] : [])
      ]
    : []
  // The list shrinking, seen: what was done today beside what is still to go (the owner, 30 Nov: "I'm losing the
  // satisfaction of seeing the list of tasks shorten"). Maybe is counted in neither. Today counts the day's whole, as All
  // does: Today said "1 done today" beside All's "8 done today", one day told two ways (the reader of 13 Dec's sheets).
  // Not on a project's page: its head says what was done this week, and its List said "2 done today" where its Board said
  // nothing, one project told two ways (tasks-tabs-walk).
  // Not read yet (undefined) is not none done (null): "2 of 7 done" waits with the list rather than pushing it down a beat later.
  const dayRead = useLive<Day | null | undefined>(() => (project ? Promise.resolve(null) : notes.day(dayKey())), undefined, [!!project, dayKey()], undefined, 'tasks-day')
  const ticked = new Set(gotDone(dayRead, tasks).map((one) => one.id))
  const doneToday = example ? 0 : tasks.filter((task) => ticked.has(task.id) && (mode === 'alltasks' || mode === 'today' ? found(task) : homeOf(task) === home)).length
  // The All tab's own three, under its "Today" (and "Overdue"), kept for the day as Today's are.
  const allThree = mode === 'alltasks' && !newOnly && view.group === 'when' && !example ? threeOf(live.filter((task) => dayOf(task) < startOfDay(1)), real, frogOn(settings), top) : []
  const groups: [string, Task[], string?][] = [...(
    newOnly
      ? [['', live]]
      : view.group === 'none'
      ? [['', [...base, ...waiting]]]
      : view.group === 'note'
      ? byNote([...base, ...waiting])
      : view.group === 'tag'
      ? byHow([...base, ...waiting])
      : mode === 'tomorrow'
      ? [['Tomorrow', base]]
      : mode === 'routines'
      ? [['Every so often', live], ['Waiting on someone', waiting]]
      : mode === 'alltasks'
      ? byWhen(live).map(([heading, list]): [string, Task[]] => {
          // Today's three stand first in their part, in their own order, as on Today: left where your order had them, a
          // task let go between them split their band in two around it (25 Nov, "Sow seeds" between 2 and 3).
          // (A step drawn as its own row under one of them goes with it.)
          const rank = (task: Task): number => [task.id, task.stepOf].map((id) => (id ? allThree.indexOf(id) : -1)).find((at) => at >= 0) ?? top
          return [heading, allThree.length ? [...list].sort((a, b) => rank(a) - rank(b)) : list]
        })
      : mode === 'later'
      ? [
          // Maybe is not one of these: it is the held list, its own group at the foot (`heldGroup`).
          ...(Object.keys(BUCKETS) as (keyof typeof BUCKETS)[]).filter((which) => which !== 'someday').map((which) => [BUCKETS[which], live.filter((task) => bucket(task) === which)]),
          // Put off with no list named: no day, no month, no someday.
          ['No date', live.filter((task) => !bucket(task))],
          ['Waiting on someone', waiting]
        ]
      : mode === 'today' && view.group === '135'
      ? (() => {
          // 1-3-5: one big thing, three medium, five small, in the order shown; the rest if there is time.
          const order = [...base.filter((task) => task.id === frog), ...base.filter((task) => task.id !== frog)]
          const slot = (name: string, from: number, size: number): [string, Task[]] => [name, order.slice(from, from + size)]
          return [slot('One big thing', 0, 1), slot('Three medium', 1, 3), slot('Five small', 4, 5), ['If there is time', order.slice(9)]] as [string, Task[]][]
        })()
      : mode === 'today'
      ? [
          // The frog, picked last night, above everything, late or not.
          ['One big thing', parts.frog],
          // Today's three in a part of their own at the top, under their own name: split across "Overdue" and "Today"
          // they read as two bands and no one knew what they were (the user, 24 Nov). One ticked stays there, struck.
          [THREE, threeTasks],
          ['Overdue', parts.late],
          // A task whose time has come (Pull) first, then the rest.
          ['Today', parts.today],
          ['Waiting on someone', waiting]
        ]
      : [
          // By day, in the order of the days, whatever the order inside each.
          ...Object.entries(Object.groupBy(live.filter((task) => dayOf(task) >= startOfDay(1) && dayOf(task) < Infinity), (task) => startOfDay(0, dayOf(task))) as Record<string, Task[]>)
            .sort(([a], [b]) => Number(a) - Number(b))
            .map(([day, list]): [string, Task[]] => [when(new Date(Number(day)).toISOString()), list]),
          // Chasing is not doing: what you are waiting on gets its own place.
          ['Waiting on someone', waiting]
        ]) as [string, Task[], string?][], ...heldGroup, ...doneGroup]
  // A task waiting on another task gets a place of its own at the foot of the
  // day lists, so blocking one never makes it seem gone: the notice names it.
  if (view.group === 'when' && (mode === 'today' || mode === 'tomorrow' || mode === 'upcoming')) {
    const blocked = [...(mode === 'today' && view.group === 'when' ? parts.blocked : []), ...groups.flatMap(([, list]) => list.filter(waitsOnTask))]
    if (blocked.length) {
      for (const group of groups) group[1] = group[1].filter((task) => !waitsOnTask(task))
      groups.push([WAITS_ON_TASK, blocked, 'blocked'])
    }
  }
  // By tag, a folded tag keeps its heading and count, its tasks out of the list until it is opened again. Its count is of
  // its tasks, not of a light subtask (never a row) nor a step whose task is in the same part (it hangs under that task,
  // counted in its fold): with them "No tag yet" said 17 over five rows beside "5 to go" (UI pass, 3 Dec).
  const tagCounts = new Map<string, number>()
  // A full subtask is a task to do and counts, folded under its task or not, as Today and quick capture's chips count it
  // (item 113: All's "No date" said 7 beside the box's 8, a folded subtask left out): folding never changes a number.
  const ownTasks = (list: Task[]): number => list.filter((task) => !task.light).length
  // A part of nothing but light subtasks (their task is on another tab) has no row to draw, so no heading: “No tag yet 0” stood over nothing.
  if (view.group === 'tag') for (const group of groups) if (group[2] === undefined && ownTasks(group[1])) (tagCounts.set(group[0], ownTasks(group[1])), (group[2] = `fold:${group[0]}`), folds.includes(group[0]) && (group[1] = []))
  // A project's groups head its list, each folding on its own (kept on the group), what is in none by day under them.
  const groupCounts = new Map<string, number>()
  if (project) {
    const mine = taskGroups.filter((one) => one.project === project)
    const held_ = new Map(mine.map((one) => [one.id, [] as Task[]]))
    for (const group of groups) group[1] = group[1].filter((task) => !(task.taskGroup && held_.get(task.taskGroup)?.push(task)))
    groups.unshift(...mine.filter((one) => held_.get(one.id)!.length).map((one): [string, Task[], string] => (groupCounts.set(one.id, held_.get(one.id)!.length), [one.name, one.folded ? [] : held_.get(one.id)!, `tgroup:${one.id}`])))
  }
  // A project's sections (Todoist's), by date as the list is grouped: what is in none first, under no heading, then each
  // section under its own, in their order, an empty one too, so it can be dropped into. Its groups stay above them.
  const sectionsHere = project ? taskSections.filter((one) => one.project === project) : []
  if (sectionsHere.length && view.group === 'when') {
    const apart = (key?: string): boolean => !!key && (key.startsWith('tgroup:') || key === 'held' || key.startsWith('done') || key === 'blocked')
    const loose = new Set(groups.filter(([, , key]) => !apart(key)).flatMap(([, list]) => list.map((task) => task.id)))
    const into = new Map<string | null, Task[]>([[null, []], ...sectionsHere.map((one): [string, Task[]] => [one.id, []])])
    for (const task of live) if (loose.has(task.id)) (into.get(task.taskSection ?? null) ?? into.get(null)!).push(task)
    const kept = groups.filter(([, , key]) => apart(key))
    groups.length = 0
    groups.push(...kept.filter(([, , key]) => key?.startsWith('tgroup:')), ['', into.get(null)!, 'tsection:'], ...sectionsHere.map((one): [string, Task[], string] => [one.name, into.get(one.id)!, `tsection:${one.id}`]), ...kept.filter(([, , key]) => !key?.startsWith('tgroup:')))
  }
  // A subtask sits right under its task, indented, a full row of its own (as Todoist draws one): wherever both are in one part.
  let nested = new Map<string, 'mid' | 'last'>()
  let parents = new Set<string>()
  /** Rows drawn under their task that are not this list's own (light, done, or on another list): never counted here. */
  let guests = new Set<string>()
  /** Maybe's own rows, its count: not the subtasks that stand under their task. */
  let heldTop = heldHere.length
  const tuckedKids = new Map<string, number>()
  /** A part's tasks to go: its rows, and the full subtasks folded away under them. */
  const toGoIn = (list: Task[]): number => list.reduce((n, task) => n + (task.status === 'open' && !task.heldAt && !task.light && !guests.has(task.id) ? 1 : 0) + (tuckedKids.get(task.id) ?? 0), 0)
  {
    // Wherever its task stands in this list (a subtask due today under a task in today's three, say), the subtask
    // stands under it: sorted by its own day it was drawn in another part, flat, as if it had no task (25 Nov). Never
    // into or out of "On hold", which a fresh start keeps apart.
    // A light subtask (item 286) is never a row of its own in any part: it stands only under its task, wherever that
    // task is drawn, in their order; folded shut with its task's count, it is out of sight. A ticked one follows the
    // list's "Ticked tasks" choice, as a ticked task does.
    // Maybe is the exception: a subtask moved there is a row of its own there, as nothing it hangs under is in Maybe's
    // rows to draw it (the owner, 18 Dec: "maybe says 3 but when i click and collapse, nothing shows").
    for (const group of groups) if (group[2] !== 'held') group[1] = group[1].filter((task) => !task.light)
    // A subtask goes with its task, whichever of them is in Maybe (the owner, 18 Dec: "so when we start over subtasks lose
    // their parents?"): one held under a task drawn here stands under it, marked as Maybe's; one not held under a task in
    // Maybe stands under it there, and is out of the list while Maybe is folded. Each was drawn as a task of its own.
    const heldIds = new Set(heldHere.map((task) => task.id))
    const liveIds = new Set(groups.filter((group) => group[2] !== 'held').flatMap(([, list]) => list.map((task) => task.id)))
    const heldUnder = heldHere.filter((task) => !!task.stepOf && liveIds.has(task.stepOf))
    for (const group of groups) {
      if (group[2] === 'held') group[1] = group[1].filter((task) => !heldUnder.includes(task))
      else group[1] = [...group[1].filter((task) => !(task.stepOf && heldIds.has(task.stepOf))), ...heldUnder.filter((kid) => group[1].some((one) => one.id === kid.stepOf))]
    }
    heldTop = heldHere.filter((task) => !(task.stepOf && (liveIds.has(task.stepOf) || heldIds.has(task.stepOf)))).length
    const live = groups
    // The one nesting quick capture's Tasks tab draws by too (lib/tasks.ts). Folded shut a task is a plain row: a drop
    // after it is no drop among subtasks it is not showing.
    // Opened, a task shows every subtask its count counts, a ticked one struck where it stood; in Maybe, its held ones too.
    const laid = nestSubtasks(live.map(([, list]) => list), everyKid, (task) => (withKids.add(task.id), kidSays(task.id) || (kidFolds.get(task.id) ?? false)))
    // Full subtasks folded away under their task: still counted, in their task's part (`ownTasks`, above).
    const after = new Set(laid.parts.flat().map((task) => task.id))
    for (const task of live.flatMap(([, list]) => list)) if (!after.has(task.id) && task.stepOf && task.status === 'open' && !task.heldAt) tuckedKids.set(task.stepOf, (tuckedKids.get(task.stepOf) ?? 0) + 1)
    live.forEach((group, at) => (group[1] = laid.parts[at]))
    nested = laid.nested
    parents = laid.parents
    guests = laid.guests
    for (const kid of heldUnder) guests.add(kid.id)
    // Only subtasks held, each under its task: no "Maybe 0" heading over nothing.
    if (!heldTop) groups.splice(0, groups.length, ...groups.filter((group) => group[2] !== 'held'))
    for (const id of parents) kidsShown.add(id)
  }
  const foldedCount = [...tagCounts].reduce((sum, [tag, n]) => sum + (folds.includes(tag) ? n : 0), 0)
    + taskGroups.reduce((sum, one) => sum + (one.folded ? groupCounts.get(one.id) ?? 0 : 0), 0)
  const shown = groups.flatMap(([, list]) => list)
  const shownIds = new Set(shown.map((task) => task.id))
  /** Where a row stands in a fold opened this moment, for its turn to ease in; -1 for any other. */
  const fresh = (id: string): number => (unfolded && performance.now() - unfolded.at < 600 ? unfolded.ids.indexOf(id) : -1)
  // A task just added (or put back by Undo) eases into its row.
  const arrived = useArrivals(shown.map((task) => task.id), mode)
  // One list for the virtual scroller: each group's heading, then its tasks.
  type Row = Task | { heading: string; count: number; key: string } | { writer: true } | { slot: number }
  /**
   * The rows with each task's place taken, in turn, by the order the list holds from a drop until its save comes back
   * (SortableList's held order, as Writing's list reads its held layout): drawn from the view's own order, a task let go
   * down Today stood back where it was picked up until the save came back, then jumped (17 Nov 18; 58).
   */
  const inOrder = (order: Task[]): Row[] => {
    // Held only while it is the same rows in a new order. A task let go on another's middle is held out of the order
    // (it was a step then, gone from the list): now a subtask, it stays a row, so that held order lacked it and the
    // row went missing until the list was read again (one-drag 5b, 25 Nov).
    if (order.length !== shown.length || order.some((task) => !shownIds.has(task.id))) return rows
    let at = 0
    return rows.map((row) => ('id' in row ? order[at++] ?? row : row))
  }
  const rows: Row[] = groups.flatMap(([heading, list, key]) => (heading === THREE && threeOn ? [{ heading, count: list.filter((task) => !nested.has(task.id)).length, key: key ?? heading }, ...list, ...Array.from({ length: top }, (_, at) => at).slice(list.filter((task) => !nested.has(task.id)).length).map((slot) => ({ slot }))] : key === 'held' ? [{ heading, count: heldTop, key }, ...list] : key === 'done' ? [{ heading, count: doneList.length, key }, ...list] : key?.startsWith('donepart:') ? [{ heading, count: doneParts.find((part) => `donepart:${part.key}` === key)?.tasks.length ?? 0, key }, ...list] : key === 'done-earlier' ? [{ heading, count: earlierCount, key }] : key?.startsWith('fold:') ? [{ heading, count: tagCounts.get(heading) ?? 0, key }, ...list] : key?.startsWith('tgroup:') ? [{ heading, count: groupCounts.get(key.slice(7)) ?? 0, key }, ...list] : key === 'tsection:' ? list : key?.startsWith('tsection:') ? [{ heading, count: list.length, key }, ...list] : list.length ? [{ heading, count: heading === THREE ? list.filter((task) => !nested.has(task.id)).length : list.filter((task) => !task.light && !guests.has(task.id)).length + list.reduce((n, task) => n + (tuckedKids.get(task.id) ?? 0), 0), key: key ?? heading }, ...list] : []))
  // The line being written, right under the task it follows, or at the end of the day's own tasks. A subtask being
  // written is one more subtask: under the last of its task's subtasks, where ↵ adds the next, on their tree line at
  // their indent (the owner, 8 Dec: "why does the 'subtask being added' not look like the subtasks already there?").
  // Its place as it folds away once written (`stepGone`): the same row, closing, so the rows under it glide up.
  // A line under a task with its subtasks open goes under the last of them, where the task it makes will stand: between
  // the task and its subtasks it read as one of them.
  const pastKids = (at: number, id: string): number => {
    while (rows[at + 1] && 'id' in rows[at + 1] && nested.has((rows[at + 1] as Task).id) && (rows[at + 1] as Task).stepOf === id) at += 1
    return at
  }
  const stepRow = writing ? writing.step : stepGone
  if (stepRow && !example) {
    const at = rows.findIndex((row) => 'id' in row && row.id === stepRow)
    // Asked for beside one of its subtasks (its + or S), right under that one, where the subtask it makes will stand.
    const under = writing?.under ? rows.findIndex((row) => 'id' in row && row.id === writing.under) : -1
    if (at >= 0) rows.splice(under > at ? under + 1 : pastKids(at, stepRow) + 1, 0, { writer: true })
  } else if (writing && !example) {
    const above = writing.before ? rows.findIndex((row) => 'id' in row && row.id === writing.before) : -1
    const after = writing.after ? rows.findIndex((row) => 'id' in row && row.id === writing.after) : -1
    const foot = rows.findIndex((row) => 'key' in row && (row.key === 'held' || row.key === 'blocked' || row.key === 'Waiting on someone'))
    rows.splice(above >= 0 ? above : after >= 0 ? pastKids(after, writing.after!) + 1 : foot >= 0 ? foot : rows.length, 0, { writer: true })
  }
  // Today's three wherever today's tasks stand under "Today": the All tab's "Today" too, so the same part never looks two
  // ways (23 Nov). Each wears its own place's number on both, never its turn in the list: with the first one done and
  // down in Done, All numbered the second 1 while Today went on saying 2.
  const three = mode === 'today' ? threeTasks.map((task) => task.id) : allThree
  // Only the last pick lands: a late answer for the task before is dropped.
  const asked = useLastAsked()
  // The one asked for while it is read: its pane and name at once, never the task before (note-coming.tsx).
  const [coming, setComing] = useState<string | null>(() => (focus && !open ? focus : null))
  const pick = (id: string): void => {
    const ready = readNow<TaskFull>('task', id)
    if (ready) return (asked(), setComing(null), setOpen(ready))
    if (id !== open?.id) setComing(id)
    asked(readFresh('task', id, haligtree.task), (got) => (setComing(null), setOpen(got)))
  }
  // Sent here for one task, from search or a link: open it. Opening one is a step Back returns from.
  useOpened(open?.id, matrixed ? undefined : focus, pick, () => (asked(), setComing(null), setOpen(null)), { shown: shown.map((task) => task.id), kind: 'task' })
  // The ones either side, read ahead for the stepper's ↓ and ↑.
  useEffect(() => {
    const at = shown.findIndex((one) => one.id === open?.id)
    if (at >= 0 && !example) readAhead('task', [shown[at - 1]?.id, shown[at + 1]?.id])
  }, [open?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  // ↵ opens the row, as on every list; on Today, O (or ⌘↵) starts a new line under it and ⇧O one above it.
  const [cursor, setCursor] = useListKeys(example ? 0 : shown.length, { onOpen: (index) => pick(shown[index].id), enabled: !matrixed, opened: shown.findIndex((one) => one.id === (coming ?? open?.id)), onExtend: (from, to) => several.extend(shown[from]?.id, shown[to].id),
    // Esc in the list puts the open task away, as its ✕ does: never while some are picked (Esc lets those go first) or a menu is up.
    onEscape: () => void (open && !several.chosen.length && !document.querySelector('[role="menu"], [role="dialog"]') && (chime('fold'), setOpen(null))) })
  // "Carried over N times. What now?" asked of one task at a time, never under every row (the user, 26 Nov: five on
  // one screen buried the list): the most carried in the list, and the one open beside it. Not the keys' row, which
  // would open and shut a panel under each row passed. Every other carried row keeps its orange "Carried N×" in its small line.
  const mostCarried = shown.reduce<Task | null>((most, one) => (!one.recurrence && !one.heldAt && !threeIds.includes(one.id) && carried(one) >= carryAsk && carried(one) > (most ? carried(most) : 0) ? one : most), null)?.id
  const asks = (id: string): boolean => id === mostCarried || id === (coming ?? open?.id)
  // Back from the Bin by Undo: open again if a task was open, else the keyboard on its row.
  // A subtask brought back under the task open beside the list stays in that task's “Subtasks”: the task stays open.
  // With subtasks drawn open in the list, Undo on one took the page off its own task (13 Dec, the long run).
  useCameBack(shown.map((one) => one.id), (id) => (open && shown.find((one) => one.id === id)?.stepOf === open.id ? undefined : open ? pick(id) : setCursor(shown.findIndex((one) => one.id === id))))
  // “Show in list” (⌥⌘L): every group here is open, so its row is only scrolled to and lit.
  const showOpen = useShowInList(open?.id, () => undefined)
  const addRef = useRef<HTMLInputElement>(null)
  // What goes with the task being written, before it is made: a link pasted (a chip, never its long address), and in
  // its details a description and pictures pasted. Kept as its description once it is made (ask 45, 17 Nov).
  const [extra, setExtra] = useState<Extra>(NO_EXTRA)
  // The description is the task's own notes editor, as on its page (one editor per kind of thing): made as it opens.
  const detail = useRef<Editor | null>(null)
  // A new editor for each task written: its words never carry over to the next.
  const [drafts, setDrafts] = useState(0)
  // It takes the keys as it appears (autofocus), or at once when it is open already.
  const openDetails = (): void => void (chime('open'), setExtra((now) => ({ ...now, open: true })), detail.current?.commands.focus('end'))
  /** A picture into the description: into the editor when it is open, else into what it opens with. */
  const putPicture = (src: string): void => {
    const editor = detail.current
    if (editor && !editor.isDestroyed) return void editor.chain().focus('end').setImage({ src }).run()
    setExtra((now) => ({ ...now, open: true, notes: { type: 'doc', content: [...((now.notes as { content?: unknown[] } | null)?.content ?? []), { type: 'image', attrs: { src } }] } }))
  }

  // How far through the day: what was done today (routines too) against that and what is left.
  const dayDone = ticked.size
  // Every read the list is drawn from: the tasks, those on hold, the settings (the frog, "One big thing") and the day's done.
  const reading = unloaded(real) || unloaded(held) || !settings || dayRead === undefined || time.reading
  // Sent here for one task, the list waits for the frame after the task is drawn (`sent`, below).
  const [listFirst] = useState(!focus)
  const listLater = useAfterFirstPaint()
  const listShown = listFirst || listLater
  // Counted from the very rows the list draws (`base`: standing, not waiting, on Today), so "to go" is the list's own
  // length and quick capture's Tasks tab, counting by the same rule, says the same: the page said 27 beside its 28
  // (3 Dec pass). A light step is drawn under its task, never counted as a task.
  const leftRows = mode === 'today' ? base.filter((task) => task.status === 'open' && !task.light) : []
  const leftToday = leftRows.length
  // Of those, the ones from earlier days: named in the count, so "to go" is not a riddle.
  const lateToday = leftRows.filter(fromBefore).length
  const daySaid = `${num(dayDone)} done today, ${num(leftToday)} to go${lateToday ? ` (${num(lateToday)} from before)` : ''}`
  // "2 of 5 done", the day's hours and the short-day note: only when asked for in Settings.
  const hints = settings?.dayHints === true
  // Cleared just now, in front of you: the rest rises in rather than being there.
  const [cleared, setCleared] = useState(false)
  useEffect(() => {
    const heard = (): void => setCleared(true)
    window.addEventListener('haligtree:day-cleared', heard)
    return () => window.removeEventListener('haligtree:day-cleared', heard)
  }, [])

  // On the row the keyboard is on: Alt-J and Alt-K move it (dates say what is
  // due, order says what is next), T, M and W put it on today, tomorrow or
  // next week in one press, and 1 to 4 give it a priority, 0 none.
  // Split, only the pane in front answers keys.
  const here = useHere()
  // x, ⇧-click and ⌘A pick several, to do, move or close together.
  const several = useTaskPick(example || matrixed ? [] : shown, cursor, { here, off: example || matrixed, project, tickLot })
  // Picked tasks one under another are one run (lib/picked-run.ts): a heading between them ends it.
  const pickedIds = new Set(several.chosen)
  const runOfTask = (task: Task): ReturnType<typeof runAt> => runAt(rows, rows.indexOf(task), (row) => !!row && 'id' in row && pickedIds.has(row.id))
  // ⌘G gathers the picked tasks (or the one under the cursor and the next) into a group, ⇧⌘G lets them out: in a project,
  // as Writing's and Gems' lists do (items-view.tsx).
  const pickNow = useRef({ chosen: several.chosen, at: shown[cursor]?.id })
  pickNow.current = { chosen: several.chosen, at: shown[cursor]?.id }
  useEffect(() => {
    if (!project) return
    const key = (event: KeyboardEvent): void => {
      if (!isKey(event, '⌘G', '⇧⌘G') || typing() || !here()) return
      const { chosen, at } = pickNow.current
      const ids = chosen.length ? chosen : at ? [at] : []
      if (!ids.length) return
      event.preventDefault()
      void (event.shiftKey ? ungroupTasks(ids) : groupTasks(ids))
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [project]) // eslint-disable-line react-hooks/exhaustive-deps
  // One light over the rows, gliding to the nearest, as the sidebar's does: the gap between two tasks never goes dark.
  const rowsBox = useRef<HTMLDivElement>(null)
  // The box that scrolls the list is named as the list comes (main.css [data-task-scroll], its width the numbers' room),
  // never found by a :has() on every scrolling box, which had each look through all it holds on every change.
  const listIn = useCallback((el: HTMLDivElement | null) => {
    rowsBox.current = el
    const box = el?.closest('.overflow-y-auto')
    box?.setAttribute('data-task-scroll', '')
    return () => (box?.removeAttribute('data-task-scroll'), void (rowsBox.current = null))
  }, [])
  const rowsHover = useFluidHover(rowsBox, { items: '[data-task-row]' })
  /** The rows of these tasks' subtasks as drawn now: each one's own row in the list. */
  const kidRows = (ids: string[]): HTMLElement[] =>
    ids.flatMap((id) => [...(rowsBox.current?.querySelectorAll<HTMLElement>(`[data-subtask-of="${CSS.escape(id)}"]`) ?? [])])
      .map((row) => row.closest<HTMLElement>('[data-index] > *') ?? row)
  // Subtasks folded open: drawn, then each opens out from nothing, the rows under them gliding down (lib/row-folds.ts).
  const opening = useRef<string[]>([])
  // Done's weeks and months, or tags, opened by the bar's fold-all: their rows open out the same way.
  const openingRows = useRef<string[]>([])
  const rowsOf = (ids: string[]): HTMLElement[] =>
    ids.flatMap((id) => [...(rowsBox.current?.querySelectorAll<HTMLElement>(`[data-task-row][data-id="${CSS.escape(id)}"]`) ?? [])])
      .map((row) => row.closest<HTMLElement>('[data-index] > *') ?? row)
  useLayoutEffect(() => {
    if (!opening.current.length && !openingRows.current.length) return
    openRows([...kidRows(opening.current), ...rowsOf(openingRows.current)])
    opening.current = []
    openingRows.current = []
  })
  // A subtask's line opens out under its task's last subtask as a subtask's row does, and once left (written or
  // dropped) folds shut the same way: the rows under it glide, never jump by its height. Moved to a task's own line
  // (an empty ↵), it is that line now, never folding.
  const stepWas = useRef<string | null>(null)
  const stepTall = useRef(0)
  const stepShutting = useRef(false)
  useLayoutEffect(() => {
    const now = writing?.step ?? null
    const line = rowsBox.current?.querySelector<HTMLElement>('[data-write-line][data-step]')
    if (now && line) {
      if (now !== stepWas.current) openRows([line])
      stepTall.current = line.offsetHeight
    }
    if (!writing && stepWas.current && !still()) setStepGone(stepWas.current)
    stepWas.current = now
    if (stepGone && !writing && line && !stepShutting.current) {
      stepShutting.current = true
      shutRows([line], () => ((stepShutting.current = false), setStepGone(null)))
    }
    // Its task no longer drawn here (ticked, moved): nothing is left to fold.
    if (stepGone && !writing && !line && !stepShutting.current) setStepGone(null)
    // Writing again before it has shut: the line is back, the fold let go.
    if (writing && stepGone) (stepShutting.current = false, setStepGone(null))
  })
  /**
   * These tasks' subtasks folded open or shut on the tree line under them, gliding: shutting, their places close first
   * and the rows under them follow up; opening, they open out of the task. Popped in and out, every row under them
   * jumped by their height.
   */
  const holding = useRef<(() => void) | null>(null)
  useEffect(() => () => holding.current?.(), [mode])
  const foldKids = (ids: string[], open: boolean, anchor?: string): void => {
    const turning = ids.filter((id) => kidsShown.has(id) !== open)
    if (!turning.length) return
    const setFor = (some: string[]) => (): void => setKidFolds((all) => new Map([...all, ...some.map((id): [string, boolean] => [id, open])]))
    // Every task's subtasks at once from one task's count (⌥-click): that task stays under the pointer (the owner: "the
    // fold jumps"). Rows above it change in one frame, the list scrolled by just what they gave or took, so nothing in
    // sight moves; rows below glide shut or open as one fold does.
    const held = anchor ? rowsBox.current?.querySelector<HTMLElement>(`[data-task-row][data-id="${CSS.escape(anchor)}"]`) : null
    let box: HTMLElement | null = held?.parentElement ?? null
    while (box && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement
    if (held && box) {
      const top = held.getBoundingClientRect().top
      // Folded near the list's foot, the list gets shorter than where it is scrolled to, and the box is pulled back,
      // sliding every row down. Its length is held until the person scrolls back above the room it kept.
      const content = box.firstElementChild as HTMLElement | null
      if (content && !content.style.minHeight) {
        const scroller = box
        const kept = content.offsetHeight
        content.style.minHeight = `${kept}px`
        // Its own length read from its last row, never by taking the held length off to measure: taken off, the list was
        // laid out short for that moment and the box pulled up to its shorter end on every scroll (as Settings' contents
        // did, page-contents.tsx).
        const real = (): number => { const last = content.lastElementChild?.getBoundingClientRect(); return last ? last.bottom - content.getBoundingClientRect().top + parseFloat(getComputedStyle(content).paddingBottom) : 0 }
        const free = (): void => {
          content.style.minHeight = ''
          scroller.removeEventListener('scroll', let_go)
          if (holding.current === free) holding.current = null
        }
        const let_go = (): void => { if (scroller.scrollTop + scroller.clientHeight <= real() + 1) free() }
        scroller.addEventListener('scroll', let_go, { passive: true })
        // Another tab, or the view gone: the room held for this list's foot goes with it.
        holding.current = free
      }
      const above = turning.filter((id) => { const row = rowsBox.current?.querySelector<HTMLElement>(`[data-task-row][data-id="${CSS.escape(id)}"]`); return !!row && row.getBoundingClientRect().top < top })
      const below = turning.filter((id) => !above.includes(id))
      // The clicked task brought back under the pointer, at once (through the list's smooth scrolling, which otherwise
      // takes a plain scrollTop back), and again over the frames the list takes to lay its rows out anew.
      const scroller = box
      const keep = (): void => {
        const now = rowsBox.current?.querySelector<HTMLElement>(`[data-task-row][data-id="${CSS.escape(anchor!)}"]`)
        const moved = now ? now.getBoundingClientRect().top - top : 0
        if (Math.abs(moved) > 0.5) jumpTo(scroller, scroller.scrollTop + moved)
      }
      const settle = (change: () => void) => (): void => {
        flushSync(change)
        keep()
        let n = 0
        const again = (): void => { keep(); if (++n < 4) requestAnimationFrame(again) }
        requestAnimationFrame(again)
      }
      if (above.length) settle(setFor(above))()
      if (!below.length) return
      if (open) return (opening.current = below), settle(setFor(below))()
      return shutRows(kidRows(below), settle(setFor(below)))
    }
    if (open) return (opening.current = turning), setFor(turning)()
    shutRows(kidRows(turning), setFor(turning))
  }
  /**
   * Everything in the list that folds, at once, from the bar (the owner, 18 Dec: "should also fold the date sections"):
   * every task's subtasks, Done's weeks and months while Done is open, each tag's part grouped by tag, and a project's
   * groups. Done and Maybe
   * themselves stay as they are: folded at the foot until opened, they are lists apart, never a part of this one.
   */
  const doneFoldable = doneOpen ? partsShown : []
  const tagFoldable = view.group === 'tag' ? [...tagCounts.keys()] : []
  const groupFoldable = project ? taskGroups.filter((one) => one.project === project && groupCounts.has(one.id)) : []
  const nothingFolds = !withKids.size && !doneFoldable.length && !tagFoldable.length && !groupFoldable.length
  const anythingOpen = [...withKids].some((id) => kidsShown.has(id)) || doneFoldable.some((part) => partOpen(part.key)) || tagFoldable.some((tag) => !folds.includes(tag)) || groupFoldable.some((one) => !one.folded)
  const foldAll = (open: boolean): void => {
    if (withKids.size) foldKids([...withKids], open)
    const parts = doneFoldable.filter((part) => partOpen(part.key) !== open)
    const tags = tagFoldable.filter((tag) => folds.includes(tag) === open)
    const taskGroupsTurning = groupFoldable.filter((one) => !!one.folded === open)
    if (!parts.length && !tags.length && !taskGroupsTurning.length) return
    const turn = (): void => {
      for (const one of taskGroupsTurning) void projects.set(one.id, { folded: !open })
      if (parts.length) setDoneFolds((all) => ({ ...all, ...Object.fromEntries(parts.map((part) => [part.key, open])) }))
      if (tags.length) setFolds(open ? folds.filter((tag) => !tags.includes(tag)) : [...folds, ...tags])
    }
    if (open) return (openingRows.current = parts.flatMap((part) => part.tasks.map((task) => task.id))), turn()
    // Shut as subtasks shut, gliding; the subtasks among them are foldKids' own.
    const going = [...parts.flatMap((part) => part.tasks), ...groups.filter(([heading, , key]) => (key === `fold:${heading}` && tags.includes(heading)) || taskGroupsTurning.some((one) => key === `tgroup:${one.id}`)).flatMap(([, list]) => list)]
    shutRows(rowsOf(going.filter((task) => !nested.has(task.id)).map((task) => task.id)), turn)
  }
  /** A subtask written under this task: its subtasks folded open first, so the line stands under the last of them. */
  const stepIn = (id: string, text = '', under?: string): void => {
    if (withKids.has(id) && !kidsShown.has(id)) foldKids([id], true)
    setWriting({ after: id, step: id, text, ...(under ? { under } : {}) })
  }
  /**
   * The task a row's + (or S) writes a new subtask under: its own, or on a subtask drawn under its task, that task, as a
   * subtask holds none of its own (subtaskRefused). None on a made-up row, a done task, or a subtask shown alone.
   */
  const subtaskHome = (task: Task): string | null => {
    if (example) return null
    const home = !task.stepOf ? task.id : nested.has(task.id) ? task.stepOf : null
    return home && every.some((one) => one.id === home && one.status === 'open') ? home : null
  }
  /**
   * A row's + and S: the subtask line under it, as the right-click menu's "Add a subtask" opens it here. On a subtask,
   * right under that subtask (the owner, 15 Dec: "plus needs to add under that task"), never at the end of its task's.
   */
  const addSubtaskHere = (home: string, under?: string): void => (chime('tuck'), stepIn(home, '', under !== home ? under : undefined))
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (!here() || matrixed) return
      if (typing() || event.defaultPrevented) return
      // A goes to the add-a-task field, as it does in the box's Today.
      if (isKey(event, 'A')) {
        event.preventDefault()
        return addRef.current?.focus()
      }
      const task = example ? undefined : shown[cursor]
      if (!task) return
      if (mode === 'today' && isKey(event, '⌘↵', 'O', '⇧O')) {
        event.preventDefault()
        return isKey(event, '⇧O') ? (chime('tap'), setWriting({ after: shown[cursor - 1]?.id ?? null, before: task.id, text: '' })) : startWriting(task.id)
      }
      // ⌥J ⌥K, or ⌥↓ ⌥↑ as on every list: the same keys move a task wherever it is shown.
      if (isKey(event, '⌥J', '⌥K', '⌥↓', '⌥↑')) {
        event.preventDefault()
        if (newOnly) return chime('nope')
        const to = cursor + (isKey(event, '⌥J', '⌥↓') ? 1 : -1)
        // Your order is yours alone: priority never holds a task in place.
        if (to < 0 || to >= shown.length) return
        // Renumber the list as shown, with the two swapped.
        const order = [...shown]
        ;[order[cursor], order[to]] = [order[to], order[cursor]]
        // Moving a row is choosing your own order, as in captures and gems:
        // the list switches to it, numbered as you saw it.
        const was = view
        if (view.sort !== 'manual') setView({ ...view, sort: 'manual' })
        chime('shift')
        void place(order.map((one) => one.id)).then(() => {
          // Said once it switches, so the sort's label never lies; Undo puts both back.
          if (was.sort !== 'manual') toast('Moved, into your own order', () => (setView(was), void haligtree.saveTasks(shown.map((one) => ({ id: one.id, patch: { sortOrder: one.sortOrder } })))))
        }, () => undefined)
        setCursor(to)
        return
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return
      // s: a subtask under the row, as its + does (on a subtask, one more beside it).
      if (isKey(event, 'S')) {
        const home = subtaskHome(task)
        return void (home ? (event.preventDefault(), addSubtaskHere(home, task.id)) : chime('nope'))
      }
      // ; a thought on the row, into the task's log; with the task open, its log takes the key.
      if (isKey(event, ';') && !open) return (event.preventDefault(), chime('tap'), setGlossing(task.id))
      // 0 to 4, E, T, M and W (e completes, as in Todoist).
      taskKeys(event, task, (one) => pressTask(one, complete))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // Ticking the task open beside the list opens the next one, as the stepper's ↓ would: the done one never stays open
  // in front of you (the user, 25 Nov). The last one left closes it.
  const complete = (task: Task): void => {
    if (task.id === open?.id && task.status === 'open') {
      const at = shown.findIndex((one) => one.id === task.id)
      const next = shown.slice(at + 1).find((one) => one.status === 'open') ?? shown.slice(0, Math.max(0, at)).reverse().find((one) => one.status === 'open')
      if (next) (setCursor(shown.indexOf(next)), pick(next.id))
      else setOpen(null)
    }
    tickOff(task)
  }

  // --- dragging ------------------------------------------------------------------
  // Today's rows, and any tab in your own order: "Sort: Your order" over a list that would not drag read as a promise
  // broken (the user, 23 Nov). A list sorted by date or priority keeps its sort; a row there only becomes a step.
  // Several picked, all in "On hold": carried up as one, they come back together (item 282).
  const heldPicked = several.chosen.length > 1 && several.chosen.every((id) => held.some((one) => one.id === id))
  const sortable = !example && (!several.chosen.length || heldPicked) && ((mode === 'today' && view.group === 'when') || (view.sort === 'manual' && !newOnly))
  /** Several held tasks back at once: on that many days from today where it was let go in a day's part, else as they were. */
  const bringBackLot = (lot: Task[], days?: number): void => {
    const moves = lot.map((task) => ({ task, day: days === undefined ? null : onDay(task, days) }))
    void Promise.all(moves.map(({ task }) => call<string | null>('task:back', task.id))).then((ats) => {
      const back = moves.map((one, n) => ({ ...one, at: ats[n] })).filter((one) => !!one.at)
      if (!back.length) return
      void Promise.all(back.map(({ task, day }) => (day ? haligtree.saveTask(task.id, day.save) : Promise.resolve()))).then(() => {
        chime('unshelve')
        several.forget()
        toast(`Out of Maybe: ${plural(back.length, 'task')}`, () => void Promise.all(back.map(({ task, day, at }) => (day ? haligtree.saveTask(task.id, day.was) : Promise.resolve()).then(() => call('task:hold', task.id, at)))).then(() => chime('away')))
      })
    })
  }
  /** Your own order saved as these ids stand, drawn so at once (`placing`). */
  const place = (order: string[], also?: { id: string; patch: Partial<Task>; save: Promise<unknown> }): Promise<unknown> => {
    // Only the rows out of place get a number, between their neighbours' (task-order.ts): one order for every list.
    const numbers = orderNumbers(order, new Map(placed.map((one) => [one.id, one.sortOrder])))
    const at = new Map<string, Partial<Task>>([...numbers].map(([one, sortOrder]) => [one, { sortOrder }]))
    if (also) at.set(also.id, { ...at.get(also.id), ...also.patch })
    setPlacing(at)
    const ordered = numbers.size ? haligtree.saveTasks([...numbers].map(([one, sortOrder]) => ({ id: one, patch: { sortOrder } }))) : Promise.resolve()
    const saving = also ? Promise.all([ordered, also.save]) : ordered
    void saving.then(() => void (placesSaved.current = at), (error: unknown) => (setPlacing((now) => (now === at ? null : now)), refuse(`Not moved: ${whyFailed(error)}.`, 'error')))
    return saving
  }
  /** Put in today's three, a task is today's: one with no day, or another day, moves to today, and one in Maybe comes back. Gives what puts it back, for the one Undo. */
  const toToday = (id: string): (() => void) => {
    const task = shown.find((one) => one.id === id)
    if (!task) return () => undefined
    const day = dayOf(task) >= startOfDay() && dayOf(task) < startOfDay(1) ? null : onDay(task, 0)
    const back = task.heldAt ? call<string | null>('task:back', id) : Promise.resolve(null)
    const saved = back.then(() => day && haligtree.saveTask(id, day.save))
    return () => void saved.then(() => day && haligtree.saveTask(id, day.was)).then(() => back).then((at) => at && call('task:hold', id, at))
  }
  /**
   * Carried out of Overdue onto Today's rows: moved to today, and drawn there at once (before the row it was let go on,
   * when it was let go on one). Saved by its date alone, it stood back in Overdue until the save came back, then jumped (58).
   */
  const dropInPart = (id: string, target: string, beside?: { row: string; after: boolean }): void => {
    const task = shown.find((one) => one.id === id)
    if (!task) return
    // Where it was let go: beside the row the room opened at, or at the head of the part.
    const rest = shown.map((one) => one.id).filter((one) => one !== id)
    const first = beside && rest.includes(beside.row) ? rest.indexOf(beside.row) + (beside.after ? 1 : 0) : rest.findIndex((one) => partOf.get(one) === target)
    const head = first >= 0 ? [...rest.slice(0, first), id, ...rest.slice(first)] : []
    // Into another section of its project: there, where it was let go, said with Undo (⌘Z).
    if (target.startsWith('tsection:')) {
      const section = target.slice(9) || null
      const name = sectionsHere.find((one) => one.id === section)?.name
      // An empty section has no rows to land beside: it goes last in your order.
      const order = head.length ? head : [...rest, id]
      const put = projects.putInSection([id], section, order)
      void place(order, { id, patch: { taskSection: section }, save: put })
      chime('move')
      return void sayNow(put, section ? `Moved to ${name}` : 'Moved out of its section', () => void put.then((was) => projects.unputSection(was)))
    }
    // Onto today's three: one of them where it was let go, the last of them giving up its place.
    if (target === THREE) {
      const at = beside && threeIds.includes(beside.row) ? threeIds.indexOf(beside.row) + (beside.after ? 1 : 0) : 0
      const next = [...threeIds.slice(0, at), id, ...threeIds.slice(at)].slice(0, top)
      const was = threeIds
      const undate = toToday(id)
      chime('settled')
      setThree(next)
      return void toast(`One of ${topSaid(top)}`, () => (setThree(was), undate()))
    }
    // Out of today's three, let go among Today's rows: its slot stays empty, and it stands where it was let go.
    if (partOf.get(id) === THREE) {
      const was = threeIds
      setThree(threeIds.filter((one) => one !== id))
      chime('tap')
      const late = target === 'Today' && dayOf(task) < startOfDay()
      const moved = late ? onDay(task, 0) : null
      void place(head, moved ? { id, patch: moved.patch, save: haligtree.saveTask(id, moved.save) } : undefined).catch(() => undefined)
      return void toast(`Out of ${topSaid(top)}`, () => (setThree(was), moved && void haligtree.saveTask(id, moved.was)))
    }
    // Out of "On hold": brought back. Let go in "Today", it is today's too, so it stays where it was dropped: brought
    // back with its old date alone, it fell into "Overdue" (the user, 23 Nov). One notice, one Undo for both.
    if (partOf.get(id) === ON_HOLD) {
      // One of several picked in "On hold" carried out of it: the lot come back, one notice, one Undo (item 282).
      const lot = heldPicked && several.chosen.includes(id) ? shown.filter((one) => several.chosen.includes(one.id)) : []
      if (lot.length > 1) return void bringBackLot(lot, DAY_PARTS[target] ?? (target === THREE || target === 'Overdue' ? 0 : undefined))
      // Let go among today's three (All's own three stand under its "Today") or by the late ones it is today's: brought
      // back into "Overdue" with no day, it had none and stood there by its old deadline alone.
      const days = DAY_PARTS[target] ?? (target === THREE || target === 'Overdue' ? 0 : undefined)
      if (days === undefined) return void (bringBack(task), head.length && void place(head).catch(() => undefined))
      const { was, patch, save } = onDay(task, days)
      return void call<string | null>('task:back', id).then((at) => {
        if (!at) return
        void place(head, { id, patch: { ...patch, heldAt: null }, save: haligtree.saveTask(id, save) }).then(() => {
          chime('unshelve')
          toast(`Brought back for ${target.toLowerCase()}: ${quoted(splitTags(task.title).text, 48)}`, () => void haligtree.saveTask(id, was).then(() => call('task:hold', id, at)).then(() => chime('away')))
        }, () => undefined)
      })
    }
    // Into "On hold": put away as a fresh start puts it, with Undo and ⌘Z.
    if (target === ON_HOLD) {
      const at = new Date().toISOString()
      return void call('task:hold', id, at).then(() => {
        chime('away')
        toast(`Maybe: ${quoted(splitTags(task.title).text, 48)}`, () => void call('task:back', id).then(() => chime('unshelve')))
      })
    }
    // Into "Today" or "Tomorrow": on that day, and a deadline already past moves with it, so it is not still "Overdue".
    const days = DAY_PARTS[target] ?? 0
    const { was, patch, save } = onDay(task, days)
    void place(head, { id, patch, save: haligtree.saveTask(id, save).then(() => {
      chime('tap')
      toast(`Moved to ${target === 'Tomorrow' ? 'tomorrow' : 'today'}`, () => void haligtree.saveTask(id, was))
    }) }).catch(() => undefined)
  }
  /** A task's subtasks drawn under it here: carried with it, as one. */
  const kidsOf = (id: string): string[] => shown.filter((one) => one.stepOf === id && nested.has(one.id)).map((one) => one.id)
  /**
   * Where a row let go beside `target` goes in the tree, read off the line and the pointer: between a task and its
   * subtasks, or between two of them, it is one of them; just after a task's last subtask it is one of them while the
   * pointer stays right of their tree line, and a task of its own left of it (as the sidebar's trees read an outdent).
   * The same spot used to be two ("after the last subtask" from above, "before the next task" from below), so the last
   * place among a task's subtasks could not be reached from below (the owner, 30 Nov, item 287).
   */
  const SUBTASK_IN = 28
  const treeOf = (id: string, target: string, given: boolean, x: number, down = 0): { parent: string | null; after?: true } | { refused: string } | { before: string } => {
    // `x`: how far right of where it was picked up, counted from its own level (a subtask starts one indent in). Carried one
    // indent right of the list's edge, under any task, it is that task's subtask: the line steps in and the card names it,
    // as an outline indents (the owner, 1 Dec: "why is it basically impossible to create sub task", beside Todoist's).
    const level = (nested.has(id) ? SUBTASK_IN : 0) + x
    // Half an indent right is enough, as an outline's tab reads it: needing most of one felt like "pretty far right" (1 Dec).
    // A subtask carried keeps its level until the hand has gone a whole indent left: half of one, a drift down the list
    // outdented it on the way (6 Dec).
    const indented = level > (nested.has(id) ? 0 : SUBTASK_IN / 2)
    // Carried up, indented, onto a row's middle or lower part: that row's subtask, landing just under it. Read by the way
    // the hand came alone, a row aimed at from below always put the line above it, so the parent offered was the row
    // over that one (or none, at the head of a part) and the card said "Move here" (2 Dec, one-drag).
    const onto = !given && indented && down >= 0.3
    const after = given || onto
    const block = new Set([id, ...kidsOf(id)])
    const rest = shown.filter((one) => !block.has(one.id))
    const at = rest.findIndex((one) => one.id === target) + (after ? 1 : 0)
    // Only a row of the same part can take it in: at the head of "Today", the last of today's three is above the line,
    // and it was offered as the parent ("Make it a subtask of “send riaan …”" under the "Today" heading, 1 Dec).
    const part = partOf.get(target)
    const [before, next] = [rest[at - 1], rest[at]].map((one) => (one && partOf.get(one.id) === part ? one : undefined))
    const kidOf = (one?: Task): string | null => (one && nested.has(one.id) ? one.stepOf ?? null : null)
    // Its line can only be at a task's subtasks' level: before one of them, it is one.
    const forced = kidOf(next)
    // Past the end of a task's subtasks, with nothing after them (the list's end, or its part's): the two places there are
    // told apart by height, never by a few px sideways. Up to half a row under the last subtask it is one of them, its line
    // indented; further down, a task of its own, its line the list's whole width (the owner, 6 Dec: "things start getting
    // quite glitchy when you are draggin to the end of the list of a sub list"). Read sideways alone, a hand drifting
    // left as it went down flipped the line between the two from pixel to pixel.
    if (!forced && !next && kidOf(before) && down > 1.5) return { parent: null }
    // Between a task and its first subtask, not indented: no task of its own can stand there, so the line goes above
    // that task. It opened a room there with "Move here", or refused a plain task with another's reason (1 Dec).
    if (forced && before?.id === forced && !indented) return { before: forced }
    const top = (one?: Task): string | null => (one ? kidOf(one) ?? one.id : null)
    const near = forced ?? kidOf(before) ?? (before && parents.has(before.id) ? before.id : null) ?? top(before)
    const parent = forced ?? (near && indented ? near : null)
    if (!parent || parent === id) return { parent: null }
    const may = nests(id, parent)
    if (may === true) return onto ? { parent, after: true } : { parent }
    // Between subtasks nothing but a subtask can go: refused there, nothing opens; past the last one it is a task of its own.
    // Aimed in as a subtask (indented, or between subtasks) and not allowed: said why, nothing opens. Left at the edge it
    // is simply a task of its own there. Indented, it said "Move here" and made nothing (1 Dec).
    return forced || indented ? { refused: may ? may.refused : 'Only a subtask goes here' } : { parent: null }
  }
  const moveSays = (id: string, target: string, after: boolean, x: number, down?: number): { says: string; indent?: number; into?: string | null; before?: string; after?: true } | { refused: string } => {
    const tree = treeOf(id, target, after, x, down)
    if ('refused' in tree) return tree
    const task = shown.find((one) => one.id === id)
    if ('before' in tree) return { says: task?.stepOf && nested.has(id) ? 'Make it a task of its own' : 'Move here', before: tree.before }
    const parent = tree.parent ? shown.find((one) => one.id === tree.parent) : undefined
    if (parent) return { says: task?.stepOf === parent.id ? 'Move here' : `Make it a subtask of ${quoted(taskName(parent.title).text, 32)}`, indent: SUBTASK_IN, into: parent.id, ...('after' in tree && tree.after ? { after: true as const } : {}) }
    return { says: task?.stepOf && nested.has(id) ? 'Make it a task of its own' : 'Move here', indent: 0, into: null }
  }
  /** A row dropped among the rows: your own order from now on, with ⌘Z. Only the carried task's own parent changes: `into`, as its line showed. */
  const moveRow = (id: string, target: string, after: boolean, into?: string | null): void => {
    const task = shown.find((one) => one.id === id)
    const was = shown.map((one) => ({ id: one.id, patch: { sortOrder: one.sortOrder, ...(one.id === id ? { stepOf: one.stepOf ?? null } : {}) } }))
    // Its subtasks go with it, right under it.
    const block = [id, ...kidsOf(id)]
    const order = shown.map((one) => one.id).filter((one) => !block.includes(one))
    order.splice(order.indexOf(target) + (after ? 1 : 0), 0, ...block)
    if (view.sort !== 'manual') setView({ ...view, sort: 'manual' })
    // Within today's three: their own order, kept for the day.
    const wasThree = threeIds
    if (partOf.get(id) === THREE) setThree(order.filter((one) => threeIds.includes(one)))
    // Let go among a task's subtasks it is one of them; among top rows, a task of its own again (as Todoist reads a drop).
    const beside = shown.find((one) => one.id === target)
    const next = into !== undefined ? into : after && beside && parents.has(beside.id) ? beside.id : nested.has(target) ? beside?.stepOf ?? null : null
    const stepOf = next === id ? null : next
    // A subtask with no day of its own (a light one) carried out into "Today" or "Tomorrow" is given that day, as any
    // undated task let go there is: with none it left the part it was dropped in the moment it landed.
    const dayPart = DAY_PARTS[partOf.get(target) ?? '']
    const dated = task && !stepOf && task.stepOf && !task.dueAt && dayPart !== undefined ? onDay(task, dayPart) : undefined
    if (dated) was.forEach((one) => one.id === id && Object.assign(one.patch, dated.was))
    const also = task && (task.stepOf ?? null) !== stepOf && !shown.some((one) => one.stepOf === id) ? { id, patch: { stepOf, ...dated?.patch }, save: haligtree.saveTask(id, { stepOf, ...dated?.save }) } : undefined
    chime('shift')
    const saving = place(order, also)
    // Said, as a drop in Writing is (“Moved”), with its Undo.
    const under = stepOf ? shown.find((one) => one.id === stepOf) : undefined
    sayNow(saving, also ? (stepOf ? `Now a subtask of ${under ? taskName(under.title).text : 'its task'}` : 'Now a task of its own') : 'Moved', () => {
      // Today's three keep their own order for the day: Undo puts that back too, or a drop among them stood swapped after it.
      if (partOf.get(id) === THREE) setThree(wasThree)
      void haligtree.saveTasks(was)
    })
  }
  /** A row rested on another's middle: it may become its step, unless it has steps of its own, repeats, or the other is done. */
  const nests = (id: string, target: string): true | { refused: string } | false => {
    const [task, parent] = [tasks.find((one) => one.id === id), tasks.find((one) => one.id === target)]
    if (!task || !parent || parent.status !== 'open') return false
    const refused = subtaskRefused(task, parent, tasks)
    return refused ? { refused } : true
  }
  // The part of Today each row stands in (Overdue, Today), by its heading: a date or a state puts a task there, never where it is dropped.
  // A section's part is named by its key, as two sections may share a name.
  const partOf = new Map(groups.flatMap(([heading, list, key]) => list.map((task) => [task.id, key?.startsWith('tsection:') ? key : heading] as const)))
  /**
   * A row carried over another part's rows: out of Overdue into Today it is moved to today. No other part is filled
   * by dragging, and the refusal says what does put a task there.
   */
  const takenBy = (id: string, part: string): { words: string } | { refused: string } =>
    part.startsWith('tsection:') ? { words: part === 'tsection:' ? 'Move out of its section' : `Move to “${sectionsHere.find((one) => `tsection:${one.id}` === part)?.name ?? 'the section'}”` }
    : partOf.get(id)?.startsWith('tsection:') ? { refused: 'Only another section takes it here' }
    : part === THREE ? { words: `Make it one of ${topSaid(top)}` }
    : partOf.get(id) === THREE ? (part === 'Today' || (part === 'Overdue' && dayOf(tasks.find((one) => one.id === id) ?? ({} as Task)) < startOfDay()) ? { words: `Take it out of ${topSaid(top)}` } : { refused: part === 'Overdue' ? 'Its date puts a task in “Overdue”: change the date to move it' : `What a task is puts it in “${part}”, not where it is dropped` })
    : partOf.get(id) === ON_HOLD ? { words: 'Bring it back' }
    : part === ON_HOLD ? { words: 'Move to Maybe' }
    // Into "Today" from any part (Overdue, a later day, No date on All): moved to today, where it was let go.
    : part === 'Today' ? { words: 'Move to Today' }
    : part === 'Tomorrow' ? { words: 'Move to Tomorrow' }
    : part === 'Overdue' ? { refused: 'Its date puts a task in “Overdue”: change the date to move it' }
    : part === 'Waiting on someone' ? { refused: 'Who it waits on puts a task there: change that to move it' }
    : { refused: `What a task is puts it in “${part}”, not where it is dropped` }
  /**
   * A row let go on another's middle: its subtask now, last under it, still a whole task (its day, priority, tags and
   * carried count kept), drawn indented on a tree line. It was turned into a bare checkbox step, losing all of that
   * (the user, 25 Nov: "very unlike todoist"). Said with Undo, and ⌘Z.
   */
  const nestRow = (id: string, target: string): void => {
    const [task, parent] = [tasks.find((one) => one.id === id), tasks.find((one) => one.id === target)]
    if (!task || !parent) return
    // Last among its subtasks, so it lands where the indent showed it.
    const rest = shown.map((one) => one.id).filter((one) => one !== id)
    const tail = [...rest].reverse().find((one) => one === target || shown.find((row) => row.id === one)?.stepOf === target) ?? target
    const order = [...rest.slice(0, rest.indexOf(tail) + 1), id, ...rest.slice(rest.indexOf(tail) + 1)]
    const was = shown.map((one) => ({ id: one.id, patch: { sortOrder: one.sortOrder, ...(one.id === id ? { stepOf: one.stepOf ?? null } : {}) } }))
    chime('tuck')
    // On a project's page a subtask stands in its task's group (or none, as its task), so it is drawn under it.
    const regroup = project && (task.taskGroup ?? null) !== (parent.taskGroup ?? null)
      ? parent.taskGroup
        ? projects.join([id], parent.taskGroup).then((one) => () => projects.unfile(one))
        : projects.ungroup([id]).then((one) => () => projects.regroup(one).then(() => undefined))
      : Promise.resolve(() => Promise.resolve())
    // One of today's three made a subtask leaves the three, its slot empty: kept there, it stood in the day's list of
    // three while drawn nowhere in it (a slot showed empty, and a later drop could not take it out).
    const wasThree = threeIds
    if (threeIds.includes(id)) setThree(threeIds.filter((one) => one !== id))
    // Said at once, so a quick ⌘Z finds it; its Undo waits for the save it takes back.
    // Carried up out of "Maybe" onto a task's middle: brought back and made its subtask in one move, one Undo puts it
    // back in Maybe (the owner, 30 Nov: "struggling to drag from maybe and make subtask").
    const heldAt = task.heldAt ? call<string | null>('task:back', id) : Promise.resolve(null)
    const saved = place(rest.includes(target) ? order : [], { id, patch: { stepOf: target, ...(task.heldAt ? { heldAt: null } : {}) }, save: heldAt.then(() => haligtree.saveTask(id, { stepOf: target })) })
    toast(`Now a subtask of ${taskName(parent.title).text}`, () => (wasThree.includes(id) && setThree(wasThree), void Promise.all([saved, regroup, heldAt]).then(([, back, at]) => Promise.all([haligtree.saveTasks(was), back(), at ? call('task:hold', id, at) : undefined]))))
  }
  /** A row dropped on the Upcoming tab goes to tomorrow; on Later, to someday. Said, with Undo. */
  /**
   * A task let go on one of today's three slots: an empty one takes it; a full one swaps it in, the one there going
   * back to its own place in the list; one of the three let go on another's slot changes places with it. With Undo.
   */
  const slotSays = (id: string, n: number): string | null => {
    const there = threeIds[n]
    if (there === id) return null
    const name = (one: string): string => quoted(splitTags(tasks.find((task) => task.id === one)?.title ?? '').text, 32)
    if (!there) return threeIds.includes(id) ? 'Move to this slot' : `Make it one of ${topSaid(top)}`
    return threeIds.includes(id) ? `Change places with ${name(there)}` : `Swap with ${name(there)}`
  }
  // The slot a task is carried over, and that task: drawn in the slot itself, faded, until the pointer leaves it or lets go.
  const [ghost, setGhost] = useState<{ n: number; id: string } | null>(null)
  const ghostTitle = ghost ? splitTags(tasks.find((one) => one.id === ghost.id)?.title ?? '').text : ''
  const ghostOn = (id: string): boolean => !!ghost && ghost.id !== id && threeIds[ghost.n] === id
  /** The task a full slot gives up for the one carried onto it: drawn faded where the carried one was, so the trade shows. */
  const slotGives = (id: string, n: number): Stands | null => {
    const there = threeIds[n]
    const task = there && there !== id ? tasks.find((one) => one.id === there) : undefined
    return task ? { id: task.id, title: splitTags(task.title).text, tick: true } : null
  }
  const dropOnSlot = (id: string, n: number): void => {
    const was = threeIds
    const from = threeIds.indexOf(id)
    // As many slots as the day's top tasks (Settings › Top tasks): three fixed here dropped the fifth on a swap (the owner, 9 Dec).
    const slots = Array.from({ length: top }, (_, at) => threeIds[at] ?? null)
    const to = Math.min(n, top - 1)
    if (from >= 0) [slots[from], slots[to]] = [slots[to], id]
    else slots[to] = id
    // Kept in slot order; an empty slot's place goes to the next, so the numbers stay in a row.
    const next = slots.filter((one): one is string => !!one)
    if (next.join() === was.join()) return
    const undate = from >= 0 ? () => undefined : toToday(id)
    chime('settled')
    setThree(next)
    toast(from >= 0 ? 'Changed places' : was[n] ? `Swapped into ${topSaid(top)}` : `One of ${topSaid(top)}`, () => (setThree(was), undate()))
  }
  /** Written in an empty place of today's three: made as the bar above makes a task (today, unless its words say a day), and put in that place. */
  const writeInSlot = (text: string, plain: { from: number; to: number }[], n: number): void => {
    const was = threeIds
    void makeTask({ text, today: true, plain }, (made) => {
      const slots = Array.from({ length: top }, (_, at) => was[at] ?? null)
      slots[Math.min(n, top - 1)] = made.id
      setThree(slots.filter((one): one is string => !!one))
      return `One of ${topSaid(top)}`
    }, { onUndo: () => setThree(was) })
  }
  const dropOnTab = (id: string, place: string): void => {
    const task = shown.find((one) => one.id === id)
    if (!task) return
    // The Upcoming tab and the "For tomorrow" box under the list (tomorrow-lines.tsx) both mean tomorrow; only Later is someday.
    if (place === 'upcoming' || place === 'tomorrow') return void moveTo(task, 1)
    chime('later')
    sayNow(haligtree.saveTask(id, { due: null, plan: 'someday' }), 'Moved to Maybe', () => void putDayBack(task))
  }

  // --- writing in Today's list ---------------------------------------------
  /** A written line made a task on Today, right under the task it was written after, in your order. Gives back its id. */
  const writeTask = async (text: string, after: string | null, before?: string, link?: AtLink): Promise<string | null> => {
    const ids = shown.map((task) => task.id)
    // A note picked with @: the task is made from it, and its name in the words is never read as a date.
    const words = text.trim()
    const made = await haligtree.addTask(words, link?.id, true, link?.plain.map(({ from, to }) => ({ from: from - text.indexOf(words), to: to - text.indexOf(words) })))
    if (made.existed) {
      chime('nope')
      toast('Already on your list, so it was not added twice', undefined, 'info')
      return made.id
    }
    chime('noted')
    const order = ids.filter((id) => id !== made.id)
    const at = before ? order.indexOf(before) : after && order.includes(after) ? order.indexOf(after) + 1 : order.length
    order.splice(at >= 0 ? at : order.length, 0, made.id)
    if (view.sort === 'manual') await haligtree.saveTasks([...orderNumbers(order, new Map(real.map((one) => [one.id, one.sortOrder])))].map(([id, sortOrder]) => ({ id, patch: { sortOrder } })))
    // Seen being made, so no notice: ⌘Z takes it back.
    quietly(() => void haligtree.unmakeTask(made.id, false, [], []))
    return made.id
  }
  /**
   * A written step: a light subtask under its task (item 286), its fold opened so it is seen landing. Last of them, or
   * right under the subtask `under` when the line was opened beside it, its sisters below it moved down one. Gives back
   * the subtask made, for ↵ to write the next under it.
   */
  const writeStep = async (id: string, text: string, under?: string): Promise<string | null> => {
    if (!tasks.some((task) => task.id === id)) return null
    chime('bead')
    setKidFolds((all) => new Map(all).set(id, true))
    const sisters = tasks.filter((task) => task.stepOf === id).sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)).map((task) => task.id)
    const made = await haligtree.lightTask(id, text)
    if (!made) return null
    const at = under ? sisters.indexOf(under) + 1 : 0
    if (at > 0 && at < sisters.length) await haligtree.saveTasks([...sisters.slice(0, at), made, ...sisters.slice(at)].map((one, n) => ({ id: one, patch: { sortOrder: n + 1 } })))
    quietly(() => void haligtree.unmakeTask(made, false, [], []))
    return made
  }
  // Out of writing once a press that started on a row ends, with the line as it is then.
  const stopLater = useRef<(read: { text: string; link?: AtLink }) => void>(() => undefined)
  stopLater.current = (read) => stopWriting(true, read)
  // The page left with the line half written (⌘[, a key that goes elsewhere): kept, as a click away keeps it.
  useLayoutEffect(() => () => void (lineRef.current && stopLater.current(lineRef.current.line.read())), [])
  /** Out of writing: words left in the line are kept first, so nothing typed is lost. */
  const stopWriting = (keep = true, read?: { text: string; link?: AtLink }): void => {
    if (!writing) return
    const text = (read?.text ?? writing.text).trim()
    setWriting(null)
    caretWanted.current = false
    if (keep && text) void (writing.step ? writeStep(writing.step, text, writing.under) : writeTask(read?.text ?? text, writing.after, writing.before, read?.link))
    // The keyboard back on the row the line was under.
    const at = shown.findIndex((task) => task.id === (writing.step ?? writing.after))
    if (at >= 0) setCursor(at)
  }
  const writeKeys = (event: KeyboardEvent, line: LineHandle): boolean => {
    if (!writing) return false
    const read = line.read()
    const text = read.text.trim()
    const plain = !event.metaKey && !event.ctrlKey && !event.altKey
    const move = (next: NonNullable<typeof writing>): void => ((moving.current = true), setWriting(next))
    if (event.key === 'Enter' && plain && !event.shiftKey) {
      // An empty step comes out a level, as in any outline; an empty line ends the writing.
      if (!text) return writing.step ? (chime('untuck'), move({ after: writing.step, text: '' }), true) : (stopWriting(false), true)
      line.clear()
      setWriting((now) => (now ? { ...now, text: '' } : now))
      // Under one of its subtasks, the next line goes under the one just made.
      if (writing.step) return (void writeStep(writing.step, text, writing.under).then((made) => made && writing.under && setWriting((now) => (now && now.step === writing.step && now.under ? { ...now, under: made } : now))), true)
      void writeTask(read.text, writing.after, writing.before, read.link).then((id) => id && ((moving.current = true), setWriting((now) => (now && !now.step ? { after: id, text: now.text } : now))))
      return true
    }
    if (event.key === 'Tab' && plain) {
      if (event.shiftKey) return writing.step ? (chime('untuck'), move({ after: writing.step, text: read.text }), true) : (chime('nope'), true)
      // A step of the task above, its words going with it; a step is as deep as a line goes.
      const above = writing.after
      if (writing.step || !above) return (chime('nope'), true)
      chime('tuck')
      moving.current = true
      return (stepIn(above, read.text), true)
    }
    // ⌥↑ ⌥↓, as a row moves on every list: the line being written moves up or down a place among the day's tasks, its
    // words with it, and the task it makes lands there. A step stays in its task.
    if (event.altKey && !event.metaKey && !event.ctrlKey && !event.shiftKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
      if (writing.step) return (chime('nope'), true)
      const place = writing.before ? shown.findIndex((task) => task.id === writing.before) : writing.after ? shown.findIndex((task) => task.id === writing.after) + 1 : shown.length
      const to = place + (event.key === 'ArrowUp' ? -1 : 1)
      if (place < 0 || to < 0 || to > shown.length) return (chime('nope'), true)
      chime('shift')
      return (move({ after: shown[to - 1]?.id ?? null, before: shown[to]?.id, text: read.text }), true)
    }
    if (event.key === 'Backspace' && !read.text) return (chime('off'), stopWriting(false), true)
    if (event.key === 'Escape') return (event.stopPropagation(), stopWriting(true, read), true)
    return false
  }
  /** The line itself, in the list's own words: a task line or a step under its task. */
  const writeLine = (step: boolean, key = lineKeyOf(writing)): React.JSX.Element => (
    <DayLine key={key} lineKey={step ? 'write-step' : 'write'} value={writing?.text ?? ''} listPlaces
      // Drawn again in a new place (the list coming in, the made-up tasks giving way), it takes the caret back unless something else holds it.
      register={(line, was) => {
        if (!line) return void (lineRef.current?.line === was && (lineRef.current = null))
        lineRef.current = { key, line }
        if ((caretWanted.current || !document.activeElement || document.activeElement === document.body) && !document.querySelector('[role="menu"]')) takeCaret(line)
      }}
      onText={(text) => setWriting((now) => (now ? { ...now, text } : now))} onKey={writeKeys}
      // Left for a press on a row, which may be a drag starting: the line stays until the press ends, so the rows under
      // the list never move as a drag starts (qa/drag-hint-still.mjs); then it is kept as any line left is.
      onLeave={(read) => {
        if (moving.current) return
        if (!rowsBox.current?.querySelector('[data-sortable-id]:active')) return stopWriting(true, read)
        // The press ends, let go or taken away by the system (pointercancel): either way the line is kept once.
        const ended = (): void => (window.removeEventListener('pointerup', ended), window.removeEventListener('pointercancel', ended), stopLater.current(read))
        window.addEventListener('pointerup', ended)
        window.addEventListener('pointercancel', ended)
      }}
      attrs={{ 'data-write-field': true }}
      className="w-full [&_.tiptap]:!text-[length:inherit] [&_.tiptap]:!leading-[inherit] [&_p]:!text-[length:inherit] [&_p]:!leading-[inherit]"
      label={step ? 'A new subtask' : 'A new task on Today'} placeholder={step ? 'A subtask, then ↵ for the next' : 'A task, then ↵ for the next: “call Sam 3pm #work !!”, @ for a note'} />
  )

  // The one row of the bar (tasks-bar.mjs): the tabs on the left, the only choice always on show; then
  // the count; then Display and ⋯ for the rest, at the right end, where they stay on every tab.
  // Nothing in it comes or goes after a click, so nothing moves under the pointer.
  // Their pill on the list's box edge and their words on its ink edge, as every row of tabs (qa/list-edges.mjs).
  // Today's rows, dragged onto a tab, go there.
  const lead = <TasksTabs mode={mode} onOpen={onOpen} drops={mode === 'today' ? { upcoming: 'upcoming', later: 'later' } : undefined} />
  const actions = (
        <span className="flex items-center gap-1">
          {/* Sort, group and filter, on every tab: its button here, F, or from ⋯, in the same place on every tab. */}
          {(
            <Display
              view={view}
              onChange={setView}
              facets={facets}
              items={withHeld}
              // Only what applies on this tab: a later list has no day to sort by, a routine no due-by.
              // In the Matrix each box keeps your own order (matrix-view.tsx inBox), so that is the one it names.
              // New is always newest first, in one list: the one order it names, and no grouping to pick.
              sorts={newOnly ? [{ id: view.sort, label: 'Date added' }] : matrixed ? [{ id: view.sort, label: 'Your order' }] : TASK_SORTS.filter((one) => !(mode === 'later' && one.id === 'due') && !(mode === 'routines' && one.id === 'deadline'))}
              room={TASK_SORTS.map((one) => one.label)}
              // Where a typed task lands in your own order: the top by default (the user, 26 Nov), or the bottom.
              ticked={!matrixed}
              addAt={matrixed || newOnly ? undefined : { at: settings?.newTasksTop === false ? 'bottom' : 'top', manual: 'manual', onPick: (at) => void haligtree.setSettings({ newTasksTop: at === 'top' }) }}
              groups={matrixed || newOnly ? [] : [{ id: 'when', label: mode === 'later' ? 'By list' : mode === 'routines' ? 'Together' : 'By date' }, ...(mode === 'today' ? [{ id: '135', label: '1-3-5' }] : []), { id: 'tag', label: 'By tag' }, { id: 'note', label: 'By note' }, { id: 'none', label: 'None' }]}
            />
          )}
          {/* Every task's subtasks folded or unfolded at once, always to hand in the bar (the owner, 9 Dec: "move the
              fold/collapse to the header"), then "move it right": between Sort and ⋯. Any shown,
              it folds them all; none shown, it unfolds them all. */}
          {/* Always on the bar, dimmed when no task on this tab has subtasks: it came and went with them, and Display and the
              search shifted 39px between Today and Later (qa/tasks-tabs-walk.mjs). */}
          {(() => {
            const none = nothingFolds
            const anyOpen = anythingOpen
            return (
              <Tip label={none ? 'Nothing here folds' : anyOpen ? 'Fold all: subtasks and every part of the list' : 'Unfold all: subtasks and every part of the list'}>
                <button type="button" data-fold-all={none ? 'none' : anyOpen ? 'fold' : 'unfold'} aria-label={anyOpen ? 'Fold all' : 'Unfold all'} aria-disabled={none || undefined} tabIndex={none ? -1 : undefined}
                  onClick={() => void (!none && (chime(anyOpen ? 'fold' : 'slide'), foldAll(!anyOpen)))}
                  className={`flex size-8 items-center justify-center rounded-md text-muted-foreground transition-opacity ${none ? 'cursor-default opacity-40' : 'cursor-pointer hover:bg-accent hover:text-foreground'}`}>
                  {anyOpen ? <ChevronsDownUp className="size-4" /> : <ChevronsUpDown className="size-4" />}
                </button>
              </Tip>
            )
          })()}
          <OptionsMenu label="More" side="bottom" align="end" sections={[
            { label: 'Show', items: [
              // Today's tasks in four boxes, or All's; from another tab, All's. Not on a project's page, which keeps its own
              // look (`matrixed`): there it did nothing (the owner, 18 Dec: "why show me an eisenhower option that does not work").
              ...(project ? [] : [{ label: 'Eisenhower matrix', hint: 'Your tasks in four boxes: urgent by date, important by the flag', on: matrixed, set: (on: boolean) => (mode === 'today' || mode === 'alltasks' ? setView({ ...view, group: on ? 'matrix' : 'when' }) : (matrixOnAll(), onOpen?.('view', 'alltasks'))) }]),
              // Sort, group and filter is the Display button beside this menu (and F): one home.
              ...(newOnly ? [] : [{ label: 'Your order', hint: 'In the order you set with ⌥J and ⌥K, not by date', on: view.sort === 'manual', set: (on: boolean) => setView({ ...view, sort: on ? 'manual' : 'due' }) }]),
            ] },
            // Things to do, apart from the ways to see the list above: never one more tick among them. "Write out my day"
            // is gone (the owner, 1 Dec, item 297): the add box writes a task a line, and a click under Today starts one.
            { label: 'Do', items: [
              // How many top tasks the day holds: the heading and its slots change as it is picked (the owner, 9 Dec).
              ...(mode === 'today' ? [{ label: 'Top tasks', field: <TopCountChips value={top} onChange={(topTasks) => void haligtree.setSettings({ topTasks })} /> }] : []),
              // Only while there is an open task to do: with every one in Maybe, these did nothing a person could see.
              ...(focusTools && openHere ? [{ label: 'I have 15 min', hint: 'What fits in the time you have, to start one', run: () => openFits() }] : []),
              { label: 'Stick Today on the desktop', run: () => stickOnDesktop('today', 'today') },
              ...(openHere && hasAi ? [{ label: 'Tidy names…', hint: 'Short names for the long ones, looked over first', run: () => tidyNames('tasks') }] : []),
              ...(openHere ? [{ label: 'Move every open task to Maybe', run: freshStart }] : [])
            ] }
          ]} />
        </span>
  )
  // Today's matrix, kept to the tasks the list would show: the same set, late ones too. All's holds every open task.
  // Sent here for one task: the task is drawn first and the list beside it
  // the frame after, whole (Page's `apart`), so it never waits behind every row.
  const sent = !!focus && !matrixed && (coming ?? open?.id) === focus
  if (matrixed) return mode === 'alltasks' ? <MatrixView focus={focus} onOpen={onOpen} all={{ actions, lead }} />
    : <MatrixView focus={focus} onOpen={onOpen} today={{ ids: base.map((task) => task.id), done: dayDone, actions, lead, onAll: () => (matrixOnAll(), onOpen?.('view', 'alltasks')) }} />
  return (
    // The list and the task open beside it come in together, once both are read (lib/reads-in.tsx).
    <ReadsIn className="contents">
      {/* Sent here for one task: the page waits for it too, so it opens on the task beside the list, not on the list alone first;
          the task never waits for the list, which comes in whole beside it once drawn. */}
      <Page aside={!!open || !!coming} waiting={(reading && !example) || (!!focus && !matrixed && (coming ?? open?.id) !== focus) || !listShown} apart={sent}
 title={mode} search={(more || !example) && <>{more}{/* While tasks are picked the line is theirs: beside this, “Complete 3” and the rest went behind ⋯. */}{listsHidden && !example && !several.bar && (
          <Tip label="Made in the last two days, the newest first">
            <span data-new-only={newOnly || undefined} className="flex"><Chip on={newOnly} mark={<span className="size-1.5 shrink-0 rounded-full bg-current" />} onClick={() => (chime('tap'), setFilter(newOnly ? 'all' : 'new'))}>New</Chip></span>
          </Tip>
        )}{!example && <ListSearch value={typed} onChange={setTyped} onDone={() => undefined} placeholder={`Find in ${project ? projectName : TASK_TABS.find((one) => one.id === mode)?.label ?? 'Tasks'}`} className="w-[max(10rem,var(--search-fit))]" fold />}</>} count={example ? undefined : several.chosen.length || (mode === 'today' ? leftToday : toGoIn(shown) + foldedCount)} unit={several.chosen.length ? ['selected', 'selected'] : ['to go', 'to go']} more={!several.chosen.length && doneToday && !project ? `${num(doneToday)} done today` : undefined} actions={several.bar ?? actions}>
        {!several.bar && (givenLead ?? lead)}
        {/* A folder's head, where it sits on its Pages and Notes, so switching tabs moves nothing. */}
        {said && <div data-kind-chips="" className="list-over">{said}</div>}

        <form
          // One surface with its details: ⇧↵ grows the same rounded field downward to hold them, never a second box.
          // A place to type, not furniture (the user, 25 Nov: "very easy to miss"): a faint fill of its own, the + in the
          // accent, the edge firming under the pointer and the caret; a click anywhere on it puts the caret in.
          className={`list-box flex cursor-text flex-col rounded-md border bg-foreground/[0.035] py-1.5 pr-2 transition-colors hover:border-foreground/20 focus-within:border-foreground/30 focus-within:bg-foreground/[0.05]`}
          onClick={(event) => void (!(event.target as HTMLElement).closest('button, input, textarea, [contenteditable="true"]') && addRef.current?.focus())}
          // A pasted list is a task a line, its indented lines their steps; one Undo for all.
          onPasteCapture={(event) => {
            // Into the details: the description's own editor takes it, as on the task's page.
            if ((event.target as HTMLElement).closest?.('[data-task-details-box]')) return
            // A picture: into the details, opened for it.
            const picture = [...event.clipboardData.files].find((one) => one.type.startsWith('image/'))
            if (picture) {
              event.preventDefault()
              openDetails()
              return void saveImage(picture).then((src) => src && putPicture(src))
            }
            // A link alone: a chip with its site's mark and its page's name, not its long address in the words.
            const pasted = event.clipboardData.getData('text/plain').trim()
            if (looksLikeAddress(pasted) && event.target === addRef.current) {
              event.preventDefault()
              const href = hrefFor(pasted)
              chime('tap')
              setExtra((now) => (now.links.some((one) => one.href === href) ? now : { ...now, links: [...now.links, { href, title: siteAt(href) || href, icon: null }] }))
              void window.api.fetchLinkMetadata(href).then((meta) => setExtra((now) => ({ ...now, links: now.links.map((one) => (one.href === href ? { ...one, title: meta.title || one.title, icon: meta.icon || null } : one)) })), () => undefined)
              return
            }
            const lines = tasksOf(readLines(event.clipboardData.getData('text/plain')))
            if (lines.length < 2 && !lines[0]?.steps.length) return
            event.preventDefault()
            void (async () => {
              const made: Made[] = []
              for (const line of lines) {
                const one = await haligtree.addTask(line.text, undefined, mode === 'today')
                made.push(one)
                if (project && !one.existed) await projects.file([one.id], project)
                if (one.existed) continue
                if (line.done) await haligtree.saveTask(one.id, { status: 'done' })
                if (line.steps.length) await haligtree.saveTask(one.id, { subtasks: line.steps })
              }
              chime('promote')
              toast(`Made ${tasksSaid(lines)}`, () => void Promise.all(made.map((one) => haligtree.unmakeTask(one.id, one.existed, [], []))))
            })()
          }}
          onSubmit={(event) => {
            event.preventDefault()
            if (!draft.trim() && !extra.links.length) return
            // A link pasted in names the task as a bookmark (main/task-links.ts): its page's title, or the words typed
            // beside it; any more links go to its description.
            const typed = draft
            const text = [draft.trim() && draft, extra.links[0]?.href].filter(Boolean).join(' ')
            const plain = keptIn(kept.list, typed)
            const was = extra
            const withIt = { ...extra, links: extra.links.slice(1) }
            setDraft('')
            kept.set([])
            setExtra(NO_EXTRA)
            detail.current = null
            setDrafts((n) => n + 1)
            // Taken back, the words are in the line again, ahead of anything typed since, and what went with them.
            // On a project's page, it lands in that project, said as made here; ">name" in the words sends it to that one instead.
            void makeTask({ text, today: mode === 'today', plain }, (made) => (!project ? landed(made, mode) : made.filed ? 'Task added' : projects.file([made.id], project).then(() => 'Task added')), { onUndo: () => {
              setDraft((now) => (now.trim() ? `${typed} ${now}` : typed))
              setExtra({ ...was, open: false })
              requestAnimationFrame(() => (addRef.current?.focus(), addRef.current?.setSelectionRange(typed.length, typed.length)))
            } }).then((made) => {
              const notes = notesOf(withIt)
              if (made && !made.existed && notes) void haligtree.saveTask(made.id, { notes, notesBase: null })
            })
          }}
        >
          <div className="flex items-center gap-2">
          <Plus className="list-plus size-4 shrink-0 cursor-text" strokeWidth={2.25} style={{ color: 'var(--tt-brand-color-400)' }} />
          <TaskInput
            inputRef={addRef}
            value={draft}
            onChange={setDraft}
            kept={kept}
            placeholder={mode === 'later' ? 'Add a task: “learn Spanish someday”, “book the holiday this year”' : 'Add a task: “call the accountant tomorrow 10am”, “file taxes by friday !!”'}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && event.shiftKey) (event.preventDefault(), openDetails())
            }}
          />
          {extra.links.map((one) => (
            <LinkChip key={one.href} href={one.href} title={one.title} icon={one.icon}
              onRemove={() => (chime('off'), setExtra((now) => ({ ...now, links: now.links.filter((other) => other.href !== one.href) })), addRef.current?.focus())} />
          ))}
          <Tip label="Add a description or a picture  ⇧↵">
            <button type="button" data-task-details aria-expanded={extra.open} onClick={() => (extra.open ? (chime('fold'), setExtra((now) => ({ ...now, open: false }))) : openDetails())}
              className={`grid size-7 shrink-0 cursor-pointer place-items-center rounded-md transition-colors hover:bg-accent ${extra.open || extra.notes ? 'text-foreground' : 'text-muted-foreground'}`}>
              <AlignLeft className="size-4" />
            </button>
          </Tip>
          <Kbd>↵</Kbd>
          </div>
          {/* Its details, in the same field under the name: the field's height glides open and shut, a quiet
              placeholder until words come, no block handles or count in so small a place (they are on the task's page).
              ⌘↵ adds the task from here too; Esc folds them away, keeping what was written, and goes back to the name. */}
          <AnimatePresence initial={false}>
            {extra.open && (
              <motion.div key="details" data-task-details-box className="flex gap-2"
                initial={{ height: 0, opacity: 0, overflow: 'hidden' }}
                animate={{ height: 'auto', opacity: 1, transitionEnd: { overflow: 'visible' } }}
                exit={{ height: 0, opacity: 0, overflow: 'hidden' }}
                transition={{ duration: 0.2, ease: EASE }}
                onKeyDownCapture={(event) => {
                  if (event.key === 'Enter' && event.metaKey) (event.preventDefault(), event.stopPropagation(), addRef.current?.closest('form')?.requestSubmit())
                  else if (event.key === 'Escape' && !document.querySelector('[role="menu"], [role="listbox"]')) (event.preventDefault(), event.stopPropagation(), chime('fold'), setExtra((now) => ({ ...now, open: false })), addRef.current?.focus())
                }}>
                {/* The + mark's room, so the description starts under the task's name. */}
                <span aria-hidden className="list-plus size-4 shrink-0" />
                <div className="min-w-0 flex-1 pt-1 pb-1 [--mf-padding:0]">
                  <HaligtreeEditor
                    key={drafts}
                    // No find bar (its hidden, bordered dock sat inside the field as a second box), no numbers, nothing at its foot.
                    kind="field"
                    toolbar={{ fixed: false }}
                    autofocus="end"
                    placeholder="Details, links, steps…"
                    defaultContent={(extra.notes as JSONContent | null) ?? ''}
                    onReady={(editor) => void (detail.current = editor)} onGone={(gone) => void (detail.current === gone && (detail.current = null))}
                    onChange={(notes) => setExtra((now) => ({ ...now, notes }))}
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </form>
        {/* Tasks that run over days (item 307): this week's on Today, four weeks on Upcoming; nothing when none runs. */}
        {(mode === 'today' || mode === 'upcoming') && !example && !reading && !project && !unloaded(real) && (
          <SpanStrip tasks={real} weeks={mode === 'today' ? 1 : 4} most={mode === 'today' ? 5 : 12} onPick={pick} />
        )}
        {/* How far through the day: "2 of 5 done" and a thin bar, which reaches its end on the last one. It opens and
            shuts as a list row's place does (lib/room.ts), as the week's strip above it does: the day's first task ticked,
            or its tick taken back, the whole list under it moved a line in one frame. */}
        {!unloaded(real) && <AnimatePresence initial={false}>
        {mode === 'today' && hints && !example && !reading && dayDone > 0 && (
          <motion.div key="day-progress" {...opens('0.75rem')}>
          <div data-day-progress data-said={daySaid} className="list-words flex items-center gap-3">
            <span className="shrink-0 text-[0.9375rem] font-medium tabular-nums text-foreground"><Rolling text={daySaid} by="word" /></span>
            <ProgressBar value={dayDone / (dayDone + leftToday)} label="Today's tasks done" thick={3} className="min-w-16 flex-1" />
          </div>
          </motion.div>
        )}
        </AnimatePresence>}
        {/* Words toward the day's target (Settings › Writing), filling as you write: the day's progress line's own look. */}
        {mode === 'today' && !example && !reading && target > 0 && (
          <div data-write-target data-said={writtenSaid} className="list-words mt-3 flex items-center gap-3">
            <span className="shrink-0 text-[0.9375rem] font-medium tabular-nums text-foreground"><Rolling text={writtenSaid} by="word" /></span>
            <ProgressBar value={Math.min(1, written / target)} label="Words written toward today's target" thick={3} className="min-w-16 flex-1" />
          </div>
        )}
        {/* The day as a budget: what today's tasks are planned to take, and the time left before the day ends. */}
        {/* Nothing left to plan once the list is done: the ending below says the rest. */}
        {/* Once the tasks are read, so a page opening is drawn whole and only what changes on it glides. */}
        {!unloaded(real) && <AnimatePresence initial={false}>
        {mode === 'today' && hints && !example && !reading && !(dayDone > 0 && !leftToday) && (() => {
          const planned = plannedMinutes(base)
          const left = Math.max(0, minutesLeft(settings?.dayEnd) - meetingsLeft)
          const over = planned > left
          return (
            <motion.p key="day-budget" {...opens('0.75rem')} data-day-budget data-said={budgetSaid(planned, left)} className="list-words text-[0.9375rem] font-medium tabular-nums" style={{ color: over ? 'var(--tt-color-text-orange)' : 'var(--foreground)' }}>
              <Rolling text={budgetSaid(planned, left)} by="word" />
              {meetingsLeft > 0 && <span className="font-normal text-muted-foreground"> after {hoursSaid(meetingsLeft)} of meetings</span>}
              {over && <span className="font-normal text-muted-foreground"> · {hoursSaid(planned - left)} more than is left of today</span>}
              {!planned && <span className="font-normal text-muted-foreground"> · write ~30m on a task to give it a length</span>}
            </motion.p>
          )
        })()}

        {/* Today kept short: the one big thing and a few more. Past that it says so, plainly, and lets you carry on. */}
        {mode === 'today' && hints && !example && !reading && (() => {
          const more = Math.min(6, Math.max(3, settings?.todayCap ?? 3))
          const over = base.length - (more + 1)
          if (over <= 0) return null
          return (
            <motion.p key="today-cap" {...opens('0.5rem')} data-today-cap className="list-words text-[0.9375rem] font-medium text-pretty" style={{ color: 'var(--tt-color-text-orange)' }}>
              {num(base.length)} on Today: {over === 1 ? 'one more' : `${num(over)} more`} than a short day holds (one big thing and {num(more)} others).{' '}
              <span className="text-foreground">A short day gets done; the rest can wait for tomorrow or Later.</span>
            </motion.p>
          )
        })()}

        {/* What is late, said once on every tab but Today, where it is dealt with: in the ink, as a key fact is. */}
        {lateHere.length > 0 && !example && (
          <motion.p key="late-line" {...opens('0.75rem')} data-late-line className="list-words text-[0.9375rem] text-foreground">
            <button type="button" onClick={() => (chime('page'), onOpen?.('view', 'today'))} className="mf-hit relative cursor-pointer rounded-sm underline decoration-foreground/30 underline-offset-[3px] outline-none hover:decoration-foreground/60 focus-visible:ring-2 focus-visible:ring-ring">
              {num(lateHere.length)} late, on Today
            </button>
          </motion.p>
        )}
        </AnimatePresence>}
        {/* What is hidden until a later day, on the tabs that leave it out: a box to tick, never one more tab (the same as the notes' list has). */}
        {!listsHidden && !example && !reading && <div data-snoozed-row className="list-words mt-3 empty:hidden"><SnoozedChip /></div>}
        {!listShown ? null : rows.length ? (
          <Example on={example} seed={scene} tryIt={`${TRY_TASKS[mode]}${freshAway.tasks ? ' Yours from before are under Projects, in “Archived”, nothing lost.' : ''}`}>
          {/* data-task-list: the box of its rows, inside which a carried task aims at the list, never the split (split-drop.tsx). */}
          <div ref={listIn} data-task-list="" {...rowsHover.handlers} className="relative isolate">
          <Highlight light={rowsHover.light} className="bg-accent/25" />
          {(three.length > 0 || threeOn) && <ThreeBand three={three} />}
          {/* On Today, a row is dragged into your own order, or onto the Upcoming or Later tab. */}
          {/* On every list, a row rested on another's middle becomes its step. */}
          {/* A task's subtasks hang off its tick on one trunk, drawn as every tree in the app is (Branches). */}
          <Sought.Provider value={sought}>
          <Branches kids>
          <SortableList items={shown} keyOf={(task) => task.id} onMove={sortable ? moveRow : undefined} moveSays={sortable ? moveSays : undefined} along={(id) => (heldPicked && several.chosen.includes(id) ? several.chosen.filter((one) => one !== id) : kidsOf(id))} alongSays={(id, n) => (heldPicked && several.chosen.includes(id) ? ` and ${n} more` : ` with ${n === 1 ? '1 subtask' : `${n} subtasks`}`)}
            // A task's subtasks fold into it as it is lifted: one row in the hand, one row's room, and they open under it where it lands.
            folds={(id) => !(heldPicked && several.chosen.includes(id))} onNest={example || several.chosen.length ? undefined : nestRow} nests={nests} nestSays={(title) => `Make it a subtask of “${title}”`} nestRight={SUBTASK_IN}
            places={sortable ? { drop: (id, place) => (place.startsWith('three:') ? dropOnSlot(id, Number(place.slice(6))) : dropOnTab(id, place)), stands: (place, id) => (place.startsWith('three:') ? slotGives(id, Number(place.slice(6))) : null), aimed: (place, id) => setGhost(place?.startsWith('three:') && id ? { n: Number(place.slice(6)), id } : null), said: (place, id) => (place.startsWith('three:') ? slotSays(id, Number(place.slice(6))) : place === 'upcoming' || place === 'tomorrow' ? 'Move to tomorrow' : place === 'later' ? 'Move to Maybe' : null) } : undefined}
            anchored={threeOn ? threeIds : undefined}
            parts={sortable ? { of: (id) => partOf.get(id), take: takenBy, drop: dropInPart } : undefined}>
          {(order) => (
          <VirtualList
            items={inOrder(order)}
            keyOf={(row) => ('writer' in row ? 'writer' : 'slot' in row ? `slot-${row.slot}` : 'id' in row ? row.id : `heading-${row.key}`)}
            // A task row stands about 80px (its name and its line of chips), a heading about 44px: guessed at the list's
            // default 48, rows coming into view as many subtasks fold shut measured larger at once, and the page jumped.
            sizeOf={(row) => ('key' in row && !('id' in row) ? 44 : 80)}
            // While a line is written in the list, the list keeps it in view: one started at the end of a long Today
            // stood below the rows drawn, so starting it looked like nothing happened (the user, 25 Nov).
            cursor={writing ? rows.findIndex((row) => 'writer' in row) : shown[cursor] ? rows.indexOf(shown[cursor]) : undefined}
            className="list-edge mb-6"
          >
            {(row) => {
              if ('slot' in row) return <ThreeSlot n={row.slot} ghost={ghost?.n === row.slot ? ghostTitle : undefined} choices={today.filter((task) => task.status === 'open' && !threeIds.includes(task.id) && !nested.has(task.id))} onPick={(id) => dropOnSlot(id, row.slot)} onWrite={(text, plain) => writeInSlot(text, plain, row.slot)} />
              if ('writer' in row)
                return writing?.step || (!writing && stepGone) ? (
                  // One more subtask: drawn as the subtasks above it are (TaskLine `under`), its twig off their trunk, its
                  // circle theirs but faint, the hint as its words. Left, it folds shut empty, as tall as it stood.
                  <div data-write-line data-step data-steps-of={writing?.step ?? stepGone} data-twig-of={writing?.step ?? stepGone} className="relative ml-7 flex items-start gap-3 rounded-md list-ink py-2"
                    style={writing ? undefined : { height: stepTall.current || undefined }}>
                    <span aria-hidden className="mt-1 size-3.5 shrink-0 rounded-full border-[1.5px] border-muted-foreground/30" />
                    {writing && <div className="flex min-w-0 flex-1">{writeLine(true)}</div>}
                  </div>
                ) : (
                  // A row like every row: the circle its tick will be, the words where a title's are.
                  <div data-write-line className="relative flex items-start gap-3 rounded-md list-ink py-2">
                    <span aria-hidden className="mt-0.5 size-[1.0588rem] shrink-0 rounded-full border-[1.5px] border-dashed border-muted-foreground/60" />
                    <div className="flex min-w-0 flex-1">{writeLine(false)}</div>
                  </div>
                )
              if (!('id' in row))
                return row.key === 'done' ? (
                  // What was done, folded at the foot as "On hold" is: one click opens it, newest first.
                  <h2 data-row-part={DONE} className="list-ink mt-6 mb-1 border-b pb-1.5 text-meta font-medium text-muted-foreground">
                    <button type="button" data-done-fold aria-expanded={doneOpen} onClick={() => (chime(doneOpen ? 'off' : 'tap'), doneOpen || unfold(doneList.slice(0, 12)), setDoneOpen(!doneOpen))} className="flex w-full cursor-pointer items-center gap-1 text-left">
                      {row.heading} <span className="font-normal"><Rolling text={row.count} /></span>
                      <ChevronRight className={`size-3.5 transition-transform duration-150 motion-reduce:transition-none ${doneOpen ? 'rotate-90' : ''}`} style={{ transitionTimingFunction: EASING }} />
                    </button>
                  </h2>
                ) : row.key.startsWith('donepart:') ? (
                  // A week or a month of Done: folded with its count, the latest open; a week says what it came to.
                  <DonePartHeading part={doneParts.find((part) => `donepart:${part.key}` === row.key)} open={partOpen(row.key.slice(9))} time={time}
                    onFold={(open) => (chime(open ? 'tap' : 'off'), setDoneFolds({ ...doneFolds, [row.key.slice(9)]: open }))} />
                ) : row.key === 'done-earlier' ? (
                  <button type="button" data-done-earlier onClick={() => (chime('tap'), setDoneEarlier(true))}
                    className="list-ink mt-3 mb-1 flex cursor-pointer items-center gap-1 text-meta font-medium text-muted-foreground hover:text-foreground">
                    Earlier · <Rolling text={num(row.count)} /><ChevronRight className="size-3.5" />
                  </button>
                ) : row.key === 'held' ? (
                  // A fresh start's tasks, folded and quiet at the foot of their own tab: one click (or opening one) brings them out.
                  // Open, “Bring all back” at its right brings every one of them back at once (the owner, 30 Nov).
                  <MaybeHeading held={heldHere} count={row.count} open={heldShown} hint={onlyHeld ? 'Nothing else here · drag one above this line' : 'Left out of the count · drag above this line'}
                    onTurn={() => (heldShown || unfold(heldHere), setHeldOpen(!heldShown))} />
                ) : row.key.startsWith('tgroup:') ? (
                  // A group in a project: its heading folds it, renames in place (F2, its menu), and lets its tasks go.
                  <GroupHeading id={row.key.slice(7)} name={row.heading} count={row.count} folded={!!taskGroups.find((one) => one.id === row.key.slice(7))?.folded} naming={namingGroup === row.key.slice(7)} fresh={freshGroup === row.key.slice(7)}
                    onNaming={(on) => (setNamingGroup(on ? row.key.slice(7) : null), setFreshGroup(null))} members={tasks.filter((task) => task.taskGroup === row.key.slice(7)).map((task) => task.id)} />
                ) : row.key.startsWith('tsection:') ? (
                  // A section of the project: renamed in place (F2, its menu), moved up and down, deleted with Undo.
                  <SectionHeading section={sectionsHere.find((one) => one.id === row.key.slice(9))} all={taskSections} count={row.count} />
                ) : row.key.startsWith('fold:') ? (
                  // A tag's heading folds its tasks away and back, as the box's islands do.
                  <h2 className="list-ink mt-6 mb-1 border-b pb-1.5 text-meta font-medium text-muted-foreground">
                    <button type="button" data-tag-fold={row.heading} aria-expanded={!folds.includes(row.heading)}
                      onClick={() => (chime(folds.includes(row.heading) ? 'tap' : 'fold'), setFolds(folds.includes(row.heading) ? folds.filter((one) => one !== row.heading) : [...folds, row.heading]))}
                      className="mf-hit relative flex w-full cursor-pointer items-center gap-1 text-left">
                      {row.heading} <span className="font-normal"><Rolling text={row.count} /></span>
                      <ChevronRight className={`size-3.5 transition-transform duration-150 motion-reduce:transition-none ${folds.includes(row.heading) ? '' : 'rotate-90'}`} style={{ transitionTimingFunction: EASING }} />
                    </button>
                  </h2>
                ) : row.heading ? (
                  // A row carried over this part's rows from another part: its heading lights, and the card says what letting go does.
                  <h2 data-row-part={row.heading} {...loud(row.heading === 'Overdue' && mode === 'today' ? 'late' : undefined, `list-ink mt-6 mb-1 flex items-center gap-1 ${row.heading === THREE ? 'border-b border-transparent' : 'border-b'} pb-1.5 text-meta font-medium ${DROP_LIT} data-[drop-hot]:rounded-md data-[drop-hot]:border-transparent`)}>
                    {/* Today's three draws its three slots, filled or empty, so a count beside its name only said "Today's three 3". */}
                    <span className="min-w-0 truncate">{row.heading === THREE ? topName(top) : row.heading}{row.heading !== THREE && <> <span className="font-normal text-muted-foreground"><Rolling text={row.count} /></span></>}</span>
                    {/* Every late one moved at once, with one Undo. Beside the name, not floated in a cut-off heading: its hover
                        fill was clipped at its edges (the user, 24 Nov). */}
                    {row.heading === 'Overdue' && mode === 'today' && <LateMenu tasks={base} className="-my-1.5 ml-auto shrink-0" />}
                    {/* Why the band looks as it does, on its own heading's line at the right, level with the words: floated in
                        the band's corner it sat out of line with everything (the user, 25 Nov: "this alignment feels wrong"). */}
                    {row.heading === THREE && (
                      <Tip label={`Your ${top === 1 ? 'one thing' : topWord(top)} for today: if you finish only ${top === 1 ? 'this' : 'these'}, it was a good day. Drag a task onto them to swap it in; one you tick stays here, struck, until tomorrow. Change how many in ⋯ › Top tasks.`}>
                        <button type="button" data-three-about aria-label={`About ${topSaid(top)}`} className="-my-1 ml-auto grid size-5 shrink-0 cursor-pointer place-items-center rounded-full font-normal text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
                          <Info className="size-3.5" />
                        </button>
                      </Tip>
                    )}
                  </h2>
                ) : <div className="h-3" />
              const task = row
              const index = shown.indexOf(task)
              const later = bucket(task)
              // Its subtasks counted, light and full (item 286): the count is the fold, where the steps' chip was.
              const kids = task.stepOf ? { done: 0, all: 0 } : kidsCount(task.id)
              const home = subtaskHome(task)
              // It leaves the list with the task it stands under; a subtask ticked by itself stays there, struck.
              const goesWith = nested.has(task.id) ? task.stepOf ?? '' : task.id
              return (
                      <SortableRow key={task.id} id={task.id}>
                      <RowMenu items={() => several.menu(task) ?? [
                        // On every tab, a subtask written in place under it; in a project with sections, into another: each in its island.
                        ...taskMenu(task, { open: () => pick(task.id), complete: () => complete(task), frog: frogOn(settings), now, thought: () => setGlossing(task.id),
                          step: example ? undefined : () => addSubtaskHere(task.id),
                          moreMoves: sectionsHere.length && task.status === 'open' ? [{ label: 'A section', alone: 'Move to', items: [{ id: '', name: 'No section' }, ...sectionsHere].filter((one) => one.id !== (task.taskSection ?? '')).map((one) => ({ label: one.name, run: () => dropInPart(task.id, `tsection:${one.id}`) })) }] : [] }),
                        ...several.rowItems(task.id)
                      ]}>
                      <div
                        data-id={task.id}
                        data-task-row
                        // One of today's three is a slot: carried over, it is dropped on, never made room beside.
                        data-row-drop={threeOn && partOf.get(task.id) === THREE && !nested.has(task.id) ? `three:${threeIds.indexOf(task.id)}` : undefined}
                        // Aimed at with a task carried: the task coming in shows here, faded, its number kept; its own words step aside.
                        data-ghosted={ghostOn(task.id) || undefined}
                        // Sorted by a drag on Today, but its side-by-side places still wait for the page's very edge (split-drop.tsx).
                        data-split-edge={sortable || undefined}
                        data-open={task.id === (coming ?? open?.id) || undefined}
                        data-cursor={index === cursor || undefined}
                        data-run={pickedIds.has(task.id) ? runOfTask(task) : undefined}
                        data-set-aside={task.heldAt ? '' : undefined}
                        data-done-today={task.status === 'done' ? '' : undefined}
                        data-subtask-of={nested.has(task.id) ? task.stepOf ?? undefined : undefined}
                        // Drawn under its task but not this list's own (light, done, on another list): left out of "N to go".
                        data-guest={guests.has(task.id) || undefined}
                        data-twig-id={parents.has(task.id) || stepRow === task.id ? task.id : undefined}
                        data-twig-of={nested.has(task.id) ? task.stepOf ?? undefined : undefined}
                        className={`group group/item relative flex items-start gap-3 rounded-md list-ink py-2 transition-colors [&[data-ghosted]_[data-row]]:opacity-0 ${nested.has(task.id) ? 'ml-7' : ''} ${several.chosen.includes(task.id) ? PICKED : task.id === (coming ?? open?.id) ? 'bg-accent' : index === cursor ? 'bg-accent/40' : ''} ${arrived(task.id) || fresh(task.id) >= 0 ? 'mf-arrive' : ''} ${leaving(goesWith) && (task.status === 'open' || goesWith !== task.id) && !three.includes(goesWith) && !stay ? 'mf-tick-leave' : ''}`}
                        style={fresh(task.id) > 0 ? { animationDelay: `${Math.min(fresh(task.id), 8) * 30}ms` } : undefined}
                      >
                        {/* Rested on as a drop's target: where the task will land, one step in, under it, drawn as every drop's
                            line is (carry.tsx DropLine), as Todoist shows the indent before you let go. */}
                        {ghostOn(task.id) && (
                          // The task coming in, on the title's own line (past the circle's 18px column and its 12px gap), faded.
                          <span aria-hidden data-three-ghost={ghost?.id} className="pointer-events-none absolute inset-0 list-ink py-2">
                            <span className="private-text ml-[1.7647rem] block truncate text-muted-foreground">{ghostTitle}</span>
                          </span>
                        )}
                        <span aria-hidden data-nest-preview className="pointer-events-none absolute shrink-0 right-2 bottom-0 left-[36px] hidden h-0.5 rounded-full bg-(--tt-brand-color-400) before:absolute before:-top-[3px] before:-left-2 before:size-2 before:rounded-full before:border-2 before:border-(--tt-brand-color-400) before:bg-background in-data-[nest-hot]:block" />
                        {/* Tasks' own row (TaskLine), the one the Journal's "Today's tasks" and the Calendar's lists draw too. */}
                        <TaskLine under={nested.has(task.id)} task={task} rank={three.includes(task.id) ? three.indexOf(task.id) + 1 : 0} going={leaving(task.id)} frog={task.id === frog} time={time}
                          // A subtask under its task says its project only where it differs from its task's (the owner, 13 Dec: "dev" on every one of six under a "dev" task).
                          project={!!project || (nested.has(task.id) && every.find((one) => one.id === task.stepOf)?.projectId === task.projectId)}
                          // Nor the tags its task wears already: "#dev" said once, on the task.
                          shared={nested.has(task.id) ? taskName(every.find((one) => one.id === task.stepOf)?.title ?? '').tags : undefined}
                          picked={several.chosen.includes(task.id)}
                          onTick={() => pressTask(task, complete)}
                          onRow={(event) => several.click(event, task.id) || (setCursor(index), pick(task.id))}
                          more={!!(later || kids.all > 0 || (carried(task) > 0 && !task.heldAt && !(asks(task.id) && partOf.get(task.id) !== THREE)))}
                          extra={<>
                              {/* Not where the line under it says it and asks (below): “Carried 6×” over “Carried over 6 times”. */}
                              {carried(task) > 0 && !task.recurrence && !task.heldAt && !(asks(task.id) && partOf.get(task.id) !== THREE) && (
                                <Tip label="Times it was carried over: left undone past its day, or moved later">
                                  <span data-carried={carried(task)} className="flex items-center gap-1 tabular-nums" style={carried(task) >= carryAsk ? { color: 'var(--tt-color-text-orange)', fontWeight: 500 } : undefined}>
                                    <RotateCw className="size-3" />Carried {num(carried(task))}×
                                  </span>
                                </Tip>
                              )}
                              {later && mode !== 'later' && <Tip label="No day yet: waiting in a later list"><span className="flex items-center gap-1"><Telescope className="size-3" />{BUCKETS[later]}</span></Tip>}
                              {kids.all > 0 && (
                                // ⌥-click folds or unfolds every task's subtasks at once, as Finder's ⌥-click on a disclosure does.
                                <KidsFold everyone id={task.id} kids={kids} open={kidsShown.has(task.id)}
                                  onTurn={(event) => (chime(kidsShown.has(task.id) ? 'fold' : 'slide'), foldKids(event.altKey ? [...withKids] : [task.id], !kidsShown.has(task.id), event.altKey ? task.id : undefined))} />
                              )}
                          </>}>
                        {/* In the hand a task is its own row: its steps above, this question and a thought being written fold away (.mf-held-folds). */}
                        {/* Folds open and shut as its task is opened or put away, never a jump. */}
                        <AnimatePresence initial={false}>
                          {partOf.get(task.id) !== THREE && !task.heldAt && (asks(task.id) || (!!task.recurrence && (task.skips ?? 0) >= SKIP_ASK)) && (
                            <motion.div key="ask" className="mf-held-folds mf-held-glide w-full overflow-hidden" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.18, ease: EASE }}>
                              {/* One child, which clips as the fold glides shut in the hand (main.css .mf-held-glide). */}
                              <div><TaskAsk task={task} ask={carryAsk} onPick={() => pick(task.id)} className="mt-1" /></div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                        {glossing === task.id && <GlossLine id={task.id} open onDone={() => setGlossing(null)} placeholder="A thought on it, kept with its logs" className="mf-held-folds w-full" />}
                        </TaskLine>
                        {/* A subtask in one click, as a note's line has its + (the owner, 12 Dec: "right now its a bit of a
                            chore to find it via context menu"): shown on pointing at the row, in the margin beside today's
                            number in a wide list; with no margin, beside "Add a thought" (main.css [data-add-subtask]). */}
                        {home && (
                          <Tip label="Add a subtask  S">
                            <button type="button" tabIndex={-1} data-add-subtask={home} data-under={nested.has(task.id) || undefined} aria-label="Add a subtask"
                              onClick={(event) => (event.stopPropagation(), addSubtaskHere(home, task.id))}>
                              <Plus aria-hidden />
                            </button>
                          </Tip>
                        )}
                        {/* Its room kept where there is none to add under (done, made up), so a row ticked never rewraps. */}
                        {!home && <span aria-hidden data-add-subtask-room="" />}
                        {/* A thought without opening it: on hover, in the row's own line, so it never lands on the title. */}
                        <GlossButton className="static -mt-0.5 shrink-0" onClick={() => setGlossing(task.id)} />
                      </div>
                      </RowMenu>
                      </SortableRow>
              )
            }}
          </VirtualList>
          )}
          </SortableList>
          </Branches>
          </Sought.Provider>
          </div>
          </Example>
        ) : reading ? null : mode === 'today' && dayDone > 0 && !sought ? (
          // Everything for today done: not an empty list but the end of the day's list, said as one. Not while a search is
          // typed: words that match nothing say "Nothing matches", never "All four done" over the day's tasks.
          <Rest seed="today">
            <motion.div data-day-cleared initial={cleared ? { opacity: 0, transform: shift('translateY(8px)') } : false} animate={{ opacity: 1, transform: shift('translateY(0px)') }} transition={{ duration: 0.3, ease: EASE, delay: 0.12 }}>
              <Empty shaped title={dayDone === 1 ? 'The one task, done' : dayDone === 2 ? 'Both done' : `All ${spelled(dayDone)} done`}
                action={dayClosed()
                  ? <Button variant="secondary" size="sm" onClick={() => (chime('open'), onOpen?.('view', 'upcoming'))}>See what is next</Button>
                  : <Button variant="secondary" size="sm" onClick={() => openCloseDay()}>Close the day</Button>}>
                The rest of the day is yours.
              </Empty>
            </motion.div>
          </Rest>
        ) : project && !sought ? (
          // A project with nothing open: said in the column, right under the field a task is typed in, short, with the one
          // other way in (tasks already made, moved here). Never the tabs' large empty page, low on the left (25 Nov).
          <div data-project-empty="" className="list-words mt-5 flex flex-col items-start gap-1">
            <p className="text-body font-medium text-foreground">{projectSubs ? `No tasks here yet; ${projectSubs === 1 ? '1 sub-project' : `${num(projectSubs)} sub-projects`} above` : 'No tasks here yet'}</p>
            <p className="text-meta text-muted-foreground">Type one above and it lands in {projectName}. To bring one from elsewhere, pick it and press <Kbd>⇧</Kbd> <Kbd>⌘</Kbd> <Kbd>M</Kbd>, or drag it onto {projectName} in the sidebar.</p>
          </div>
        ) : sought ? (
          // A search with no match says so, as every other list does; never the empty day's picture, which said "Nothing
          // due today" over a day of thirteen tasks (the owner, 9 Dec). It points to the one tab that looks everywhere.
          mode === 'alltasks' ? <NoMatch typed={typed} what="No open task or subtask" /> : <NoMatch typed={typed} also="“All” looks through every task." />
        ) : (
          // On the add box's edges, left and right, its words on the box's ink edge: at the column's edge it stood wider
          // than the box over it (the owner, 18 Dec, Upcoming). One painting for the page, its example's too (`scene`).
          // Under “1 late, on Today”, a line's room between them: the painting's edge touched its words (22 Dec).
          <div className={`list-edge [&_[data-empty]]:px-[calc(var(--list-ink)-var(--list-edge))] ${lateHere.length ? 'mt-5' : ''}`}>
          <Rest seed={scene} off={mode !== 'today'}>
          <Empty seed={scene}
            title={mode === 'today' ? 'Nothing due today' : mode === 'tomorrow' ? 'Nothing for tomorrow yet' : mode === 'routines' ? 'No routines' : mode === 'later' ? 'Nothing put off' : newOnly ? 'Nothing new in two days' : mode === 'alltasks' ? 'No open tasks' : 'Nothing coming up'}>
            {mode === 'routines'
              ? '“bins every week” comes back each week on the same day. “every! 3 days” counts from the day you tick it.'
              : mode === 'today'
              ? 'A clear day.'
              : mode === 'tomorrow'
              ? 'Type a task above with “tomorrow” in the words, or press M on a task to move it here.'
              : newOnly
              ? 'A task you make, here or anywhere, is listed here for two days, the newest first.'
              : mode === 'alltasks'
              ? 'Type one in the line above.'
              : mode === 'later'
              ? 'Say “this month”, “this year” or “someday” in a task’s words and it waits here.'
              : 'Type one above with a day in the words: “friday” or “in 3 days”.'}
          </Empty>
          </Rest>
          </div>
        )}
        {/* In the evening: tomorrow written down before bed, a task a line (tomorrow-lines.tsx). */}
        {/* The empty space under the day is paper: a click there starts a new line at the end, as in Reminders. */}
        {mode === 'today' && !example && !reading && !writing && (
          <button type="button" tabIndex={-1} data-write-here aria-label="Write a new task at the end of Today" onClick={() => startWriting(null)}
            className={`list-edge block h-14 w-[calc(100%-2*var(--list-edge))] cursor-text ${rows.length ? '-mt-6' : ''}`} />
        )}
        {mode === 'today' && !example && <TomorrowBox className="list-edge mt-6 mb-10" />}
      </Page>
      {coming && coming !== open?.id && !matrixed ? <NoteComing id={coming} title={tasks.find((one) => one.id === coming)?.title} /> : open && <BesideContext.Provider value={{ show: showOpen, close: () => setOpen(null) }}><TaskDetail top={<ReadsIn apart reading={reading && !example} className="contents" data-apart="stepper"><Stepper at={shown.findIndex((one) => one.id === open.id)} total={shown.length} onStep={(to) => pick(shown[to].id)} /></ReadsIn>} key={open.id} task={open} onClose={() => setOpen(null)} onOpen={onOpen} /></BesideContext.Provider>}
    </ReadsIn>
  )
}

/**
 * The quiet rows under an open task's line in its popover (cal-add.tsx): its day and time, and its tags, each the
 * control its page has (the Scheduled date, the tags under its name). A change is kept as it is made, said with Undo.
 */
/** What goes with a task being written before it is made: links pasted, a description, pictures (ask 45). */
type Extra = { links: { href: string; title: string; icon: string | null }[]; open: boolean; notes: unknown }
const NO_EXTRA: Extra = { links: [], open: false, notes: null }
/** Them as the task's description: what its editor holds (words, pictures), then each link by its page's name. Null with none. */
const notesOf = (extra: Extra): unknown => {
  const written = ((extra.notes as { content?: { type?: string; content?: unknown[] }[] } | null)?.content ?? []).filter((one) => one.type !== 'paragraph' || one.content?.length)
  const content = [...written, ...extra.links.map((one) => ({ type: 'paragraph', content: [{ type: 'text', text: one.title, marks: [{ type: 'link', attrs: { href: one.href } }] }] }))]
  return content.length ? { type: 'doc', content } : null
}

/**
 * A task as Tasks draws it, the one row everywhere a task is listed (Tasks, the Journal's "Today's tasks", the
 * Calendar's lists): the round tick in its own column, ringed in its priority's colour, with one of today's three
 * numbered under it, the title right after it, then the small line (its date chip, deadline, repeat, link, time spent, tags, project). The
 * page around it keeps its own row box, menu and keys; `children` go under the title (Tasks' steps).
 */
/**
 * A task's small line, on a row or a board's card (work list 274): whole chips go to the next line, never broken inside one; each is never
 * wider than the card, a long one cut with "…" inside it (a link's name); icons keep their size.
 */
const CARD_META = '[&>*]:max-w-full [&>*]:min-w-0 [&>*]:whitespace-nowrap [&_svg]:shrink-0 [&_[data-task-link-wrap]]:max-w-full [&_[data-task-link]]:max-w-full! [&_[data-task-link]]:shrink!'

/** What the list is searched for: a row whose words have it marks them; one shown only for its subtask's sake fades back. */
const Sought = createContext('')
/**
 * The name field's look where it stands in a row, the same on every list: the row's own words, font and size, with no
 * box of its own; only the app's selection says it is picked. A filled box round a one-line field read loud, and shrank
 * a two-line row to one (the owner, 18 Dec). Today's panel, where a name stands on one line, keeps a one-line field.
 */
const RENAME_TEXT = 'm-0 min-w-0 resize-none overflow-hidden border-0 bg-transparent p-0 text-transparent caret-foreground outline-none placeholder:text-muted-foreground [font:inherit] [letter-spacing:inherit] [overflow-wrap:anywhere]'
/** A task's words as typed over its old name, its #tags kept: a day, a priority or a >project comes only from words typed new. */
const renameTyped = (task: Task, said: string): ReturnType<typeof renameTask> => {
  const named = splitTags(task.title)
  const words = said.trim()
  return renameTask(task, [words, ...[...new Set(named.tags)].map((tag) => `#${tag}`)].filter(Boolean).join(' '), keptIn(ownWords(named.text), words))
}
/**
 * A task's name turned into a field where it stands (a double-click on it), as Finder renames: the app's one in-place
 * name field (name-in-place.tsx NameInPlace), its words picked. ↵ or a click away keeps them, read as a task's name is
 * typed anywhere (lib/tasks.ts renameTask: a day or priority in the words is taken), said with Undo, which ⌘Z takes too;
 * Esc leaves the old words. Its #tags stay as they were. The owner, 12 Dec: "if i double click on the titles i should
 * be able to rename in place".
 *
 * Where the name wraps, the field lies over a copy of its own words, unseen, which sizes the box as the name sized it:
 * the same width and the same lines, growing only as words are typed. Sized by the field itself, it came out a few
 * words wide and six lines tall, the row 59 px grown to 144 (tasks-tabs-walk, 18 Dec).
 */
export function TaskRename({ task, onDone, wrap = true }: { task: Task; onDone: () => void
  /** False where the name stands on one line, cut short (Today's panel): the field keeps to that one line, its start in sight. */
  wrap?: boolean }): React.JSX.Element {
  const named = splitTags(task.title)
  const [words, setWords] = useState(named.text)
  const own = useMemo(() => ownWords(named.text), [named.text])
  const plain = useMemo(() => keptIn(own, words), [own, words])
  const drawn = useRef<HTMLSpanElement>(null)
  return (
    <span data-task-rename-box className={wrap ? 'relative block min-w-0 max-w-full [overflow-wrap:anywhere]' : 'relative block min-w-0 max-w-full flex-[0_1_auto]'}>
      {/* The words as the field holds them, lit as every task line lights them (task-input.tsx), under a field whose own
          letters are clear: a line break kept, and a last empty line given its height. */}
      <span ref={drawn} aria-hidden data-mirror className={wrap ? 'block whitespace-pre-wrap' : 'pointer-events-none absolute inset-0 overflow-hidden whitespace-pre'}>{words ? <LitWords value={words} plain={plain} /> : wrap && <span className="invisible">Task name</span>}{'\u200b'}</span>
      <NameInPlace wrap={wrap} dir="auto" initial={named.text} placeholder="Task name" label="Rename the task" data-task-rename={task.id}
        className={`${RENAME_TEXT} ${wrap ? 'absolute inset-0 block h-full w-full' : 'relative block max-w-full [field-sizing:content]'}`}
        onInput={(event) => setWords(event.currentTarget.value)}
        onScroll={(event) => void (drawn.current && (drawn.current.scrollLeft = event.currentTarget.scrollLeft))}
        onDone={(said) => {
          onDone()
          if (!said || said === named.text) return
          void renameTyped(task, said).then((set) => set && (chime('tap'), toast(set.said, set.undo)))
        }} />
    </span>
  )
}

/**
 * The row a double-click means: the one its first click landed on. That click opens the task beside the list, as one
 * click does, and the list moving under it (narrowed by the page) puts another row, or the gap between two, under the
 * second click: read off the second click's target, the double-click renamed the wrong task or nothing at all. So the
 * first click says which row it was (`firstPress`), each row that renames says how to start its field (`namers`), and
 * the double-click, wherever it lands, starts that one.
 */
let firstPress: string | null = null
const namers = new Map<string, () => void>()
// A first press anywhere starts a new pair, so a double-click begun off the rows renames nothing.
document.addEventListener('mousedown', (event) => void (event.detail === 1 && (firstPress = null)), true)
/**
 * A click on a task's name that would open it waits out a double-click's second press first: the first click opened the
 * task's page, and the double-click that only meant to rename it left the page open (the owner, 18 Dec: "if i double
 * click on title, it opens the task instead of just allowing me to rename"). A click anywhere else on the row, a click
 * with a key held, or on a task already open, does its work at once.
 */
let opening = 0
const DOUBLE_PRESS = 260
export function openUnlessRenamed(event: React.MouseEvent, open: () => void): void {
  window.clearTimeout(opening)
  if (event.detail > 1) return
  const onName = !event.metaKey && !event.shiftKey && !event.altKey && !event.ctrlKey && !!(event.target as Element).closest('[data-title], [data-task-title]')
  if (!onName || (event.currentTarget as Element).closest('[data-open]')) return open()
  opening = window.setTimeout(open, DOUBLE_PRESS)
}
document.addEventListener('dblclick', (event) => {
  window.clearTimeout(opening)
  const start = firstPress ? namers.get(firstPress) : undefined
  if (!start) return
  firstPress = null
  event.preventDefault()
  window.getSelection()?.removeAllRanges()
  start()
}, true)
/** The task whose name is a field now: kept outside its row, so a row drawn again as the list reloads keeps its field open. */
let namingNow: string | null = null
/**
 * A row that renames its task in place on a double-click, the one way for every list that draws tasks (Tasks' rows,
 * quick capture's Tasks, the desktop Today): whether its field is open (draw TaskRename then, the row no button),
 * `done` for the field's end, and `pressed` for the row's first click, so the double-click renames that row.
 */
export function useTaskNaming(id: string, renames = true): { naming: boolean; done: () => void; pressed: () => void } {
  const [naming, setNamingRow] = useState(() => namingNow === id)
  const setNaming = (on: boolean): void => ((namingNow = on ? id : namingNow === id ? null : namingNow), setNamingRow(on))
  useEffect(() => {
    if (!renames) return
    const start = (): void => setNaming(true)
    namers.set(id, start)
    return () => void (namers.get(id) === start && namers.delete(id))
  }, [renames, id])
  return { naming, done: () => setNaming(false), pressed: () => void (firstPress = id) }
}

export function TaskLine({ task, rank = 0, going = false, frog = false, time, project = false, more = false, extra, onTick, onRow, picked, compact = false, under = false, renames = true, shared, children }: {
  /** Tags its task already wears, left out of its small line (TaskSmallLine). */
  shared?: readonly string[]
  /** A double-click on its name renames it in place (TaskRename); off for made-up example rows. */
  renames?: boolean
  /** Drawn under its task: every circle there one size, light step or full subtask (the owner, 7 Dec: "weird inconsistency in circle size"). */
  under?: boolean
  task: Task
  /** Its number among today's three, 0 for none. */
  rank?: number
  /** Ticked and on its way out: struck, the circle green. */
  going?: boolean
  /** Today's first task, as you picked. */
  frog?: boolean
  time: TaskTime
  /** On a project's own page: no project in the small line, where every row would say the same. */
  project?: boolean
  /** The page adds to the small line (`extra`), so it shows even when the task has nothing of its own to say. */
  more?: boolean
  extra?: React.ReactNode
  onTick: () => void
  onRow: (event: React.MouseEvent) => void
  picked?: boolean
  /** A narrow side list (the Calendar's): the small line keeps to one line. */
  compact?: boolean
  children?: React.ReactNode
}): React.JSX.Element {
  const done = task.status === 'done'
  // Its name as typed on its page this moment, before it is saved (lib/tasks.ts typeName), else as saved.
  const typedName = useTypedName(task.id)
  const saved = taskName(task.title)
  const name = typedName === null ? saved : { ...saved, text: typedName }
  const { naming, done: named, pressed } = useTaskNaming(task.id, renames)
  const RowBox = (naming ? 'div' : 'button') as 'button'
  // A light subtask (item 286, what a step was): a small circle and its words, nothing more said under it.
  const light = !!task.light
  // The small circle: a light step anywhere, and any subtask drawn under its task, so siblings match.
  const small = light || under
  // Searched (the owner, 9 Dec: "no visual guide?"): the words found are marked, and a row shown only around a found
  // subtask (its task, the subtasks beside it) fades back, so the eye lands on what was asked for.
  const sought = useContext(Sought)
  const hit = !sought || task.title.toLowerCase().includes(sought)
  const faded = !!sought && !hit ? 'opacity-45 transition-opacity duration-200' : 'transition-opacity duration-200'
  return (
    <>
      {/* The circle's own column. One of the day's three wears its number in the margin left of it, level with the name,
          a hanging numeral in the page's gutter, clear of the three's band: under the circle it sat on the small line and read
          as part of the date (UI pass, 3 Dec). In a narrow pane there is no gutter to hang it in, so it is not shown there
          (main.css; the owner, 4 Dec: "maybe we should just hide the numbers at these widths"). Out of the flow, so it never
          moves into the title or the row (23 Nov). */}
      <span className={`relative flex shrink-0 flex-col items-center gap-1 ${faded}`}>
        {rank > 0 && <ThreeMark n={rank} done={done} className="absolute top-0 right-full mr-[calc(var(--list-ink)-var(--list-edge)+0.5rem)] flex h-[22px] items-center leading-none" />}
        <Tip label={pressSaid(task)}>
          <button type="button" onClick={onTick} data-task-tick data-touched={touchedNow(task) || undefined} data-twig-anchor="" data-priority={task.priority || undefined} role="checkbox" aria-checked={done} aria-label={tickSaid(name.text, done ? 0 : task.priority)}
            // The tick shows only over the circle, never the row.
            className={`group/tick relative flex shrink-0 cursor-pointer after:absolute after:-inset-[3px] after:rounded-full items-center justify-center rounded-full border-[1.5px] border-muted-foreground/60 transition-colors hover:bg-accent ${small ? 'mt-1 size-3.5' : 'mt-0.5 size-[1.0588rem]'}`}
            style={{ ...tickRing(task.priority), ...(going || done ? { borderColor: 'var(--tt-color-text-green)', background: 'var(--tt-color-text-green)' } : {}) }}>
            <Check className={`${small ? 'size-2.5' : 'size-3'} transition-opacity ${going || done ? 'opacity-100' : 'opacity-0 group-hover/tick:opacity-60'}`} />
            <TouchedDot task={task} going={going} />
          </button>
        </Tip>
        {/* A focus session running on it: its dot under the circle, and nothing in the row moves (task-time.tsx). One of the
            three keeps that line's room either way, so a row with no small line is as tall as the slot it fills. */}
        {time.running?.taskId === task.id ? <SessionDot id={task.id} time={time} className="relative flex h-4 items-center" /> : rank > 0 && <span aria-hidden className="h-4" />}
      </span>
      <div className={`flex min-w-0 flex-1 flex-col items-start gap-1 ${faded}`}>
        {/* Renamed in place, the row is no button (a field inside one loses its clicks). A click on its name waits out a
            double-click's second press before opening (openUnlessRenamed), so a double-click only renames. */}
        <RowBox type={naming ? undefined : 'button'} data-row data-id={task.id} data-private={task.private ? '' : undefined} data-picked={picked || undefined}
          onClick={naming ? undefined : (event: React.MouseEvent) => (renames ? (event.detail === 1 && pressed(), openUnlessRenamed(event, () => onRow(event))) : onRow(event))}
          className={`-my-2 flex w-full min-w-0 flex-col items-start gap-1 py-2 text-left ${naming ? '' : 'cursor-pointer'}`}>
          {/* On a board's card (compact) the name wraps, up to three lines, and its length chip goes under it before it
              cuts the name short (work list 274). In a list the name keeps at least 60% of the row (data-name-room,
              main.css): a real chip that would squeeze it goes onto the line under it, as in the narrow list beside a
              task's page, where "~4 h 50 min" left "Send the…" two words (tasks-tabs-walk, 19 Dec). As wide as the row, so
              the faint "+ date" and "+ time" after the name have the row's room left to show in (TaskChips). */}
          <span data-task-title data-name-room={compact ? undefined : ''} className="flex w-full flex-wrap items-center gap-2 gap-y-1">
            {frog && <FrogChip />}
            {naming
              ? <TaskRename task={task} onDone={named} />
              : <span dir="auto" data-title className={`${compact ? 'line-clamp-3 max-w-full [overflow-wrap:anywhere]' : 'line-clamp-2 min-w-0 [overflow-wrap:anywhere]'} ${going ? '' : done ? 'text-muted-foreground line-through decoration-foreground/40' : ''}`}><span className={going ? 'mf-strike' : undefined}>{sought && hit ? <Marked text={name.text} query={sought} /> : <AppNamed id={task.id} text={name.text} />}</span></span>}
            <TaskChips task={task} date={!compact} />
          </span>
          <TaskSmallLine task={task} time={time} alone={!under} project={project} more={more} extra={extra} compact={compact} shared={shared} />
        </RowBox>
        {children}
      </div>
    </>
  )
}

/**
 * A subtask standing in a list without its task (on another day, in another box of the matrix): whose it is, first on its
 * small line, on every list alike (the owner, 20 Dec: "should also respect hierarchy and subtask relationships").
 */
export const PartOf = ({ task }: { task: Task }): React.JSX.Element | null =>
  task.stepOfTitle ? <span data-part-of={task.stepOf} className="max-w-full truncate">Part of {taskName(task.stepOfTitle).text}</span> : null

/**
 * A task's small line under its name: when, its priority, what waits, its link, its time and its project. One line,
 * drawn the same on its row in every list and under its task on the task's page (the owner, 13 Dec: "inconsistencies
 * buddy", a subtask bare on the page that said its priority and time in the list). A light subtask says nothing here.
 */
export function TaskSmallLine({ task, time, alone = false, project = false, more = false, extra, compact = false, shared = [] }: {
  task: Task
  time: TaskTime
  /** Drawn away from the task it is a subtask of, so it says whose it is. */
  alone?: boolean
  /** No project said: on a project's own page, or a subtask in its task's project. */
  project?: boolean
  /** Tags its task wears already (a subtask under it): not said again on every subtask (the owner, 13 Dec: "dev" on each of six). */
  shared?: readonly string[]
  more?: boolean
  extra?: React.ReactNode
  compact?: boolean
}): React.JSX.Element {
  const done = task.status === 'done'
  const tags = taskName(task.title).tags.filter((one) => !shared.includes(one))
  const said = more || (alone && !!task.stepOfTitle) || !task.light && !!((task.priority && task.priority <= 2 && !done) || task.dueAt || task.recurrence || task.waitingOn || task.deadline || task.blocker || task.snoozedUntil || time.of(task.id) || task.link || addressesIn(task.title).length > 0 || (!!task.noteLinks && task.noteLinks !== '[]') || task.sitesThrough || done || tags.length > 0 || (!project && task.projectId))
  return (
          <AnimatePresence initial={false}>
            {said && (
              <motion.span key="meta" data-task-meta className={`flex w-full items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground flex-wrap ${CARD_META}`}
                // The column's 4px gap goes with it (marginTop), so its last frame is not a step.
                initial={{ height: 0, opacity: 0, marginTop: -4, overflow: 'hidden' }} animate={{ height: 'auto', opacity: 1, marginTop: 0, transitionEnd: { overflow: compact ? 'hidden' : 'visible' } }}
                exit={{ height: 0, opacity: 0, marginTop: -4, overflow: 'hidden' }} transition={{ duration: 0.18, ease: EASE }}>
                {/* As tall as the day it replaces (a late or today's day is set at the control size): a task ticked in Today's three
                    stays, and its line swapping to "Done" pulled the rows under it up 2px in one frame. */}
                {alone && <PartOf task={task} />}
                {done && task.completedAt
                  ? <span data-done-at className={`flex items-center gap-1 ${task.dueAt && loudOf(task.dueAt) ? 'min-h-(--text-control--line-height)' : ''}`} style={{ color: 'var(--tt-color-text-green)' }}><Check className="size-3" />Done · {whenInLine(task.completedAt)}</span>
                  : <TaskWhen task={task} />}
                {!done && <TaskPriority task={task} />}
                {extra}
                {task.waitingOn && <span>Waiting on {task.waitingOn}</span>}
                {task.blocker && (freed(task)
                  ? <span data-freed className="truncate" style={{ color: 'var(--tt-color-text-green)' }}>Free now: {taskName(task.blockedByTitle ?? task.blocker).text} is done</span>
                  : <span className="truncate">Blocked: {task.blockedByTitle ? taskName(task.blockedByTitle).text : task.blocker}</span>)}
                {/* Its linked page, as the chip the add bar showed (task-site.tsx): never its raw address. */}
                <TaskLink task={task} />
                {/* The sites its sessions let through (task-sites.tsx), said on its row so the list shows it too. */}
                {!done && !!task.sitesThrough && (
                  <Tip label="Let through in this task’s focus sessions">
                    <span data-task-through className="flex items-center gap-1"><Globe className="size-3" />{throughOf(task.sitesThrough).map(siteName).join(', ')} let through</span>
                  </Tip>
                )}
                {/* The time spent on it so far: it wraps to a line of its own before it pushes anything. Its length chip
                    beside the name says the plan, so here only the time and how far past it (the owner, 13 Dec). */}
                <TaskSpent task={task} time={time} plan={false} />
                {/* Its tags in the small line, a tag mark and the name in the tag's colour, as Todoist shows them
                    (the user, 25 Nov), so the title keeps its room. */}
                <Tags tags={tags} mark alone />
                {/* Which project it is in, quiet at the right, on every list that mixes projects (as Todoist's
                    "# Home"); never on a project's own page, where every row would say the same. */}
                {!project && <RowProject id={task.projectId} />}
              </motion.span>
            )}
          </AnimatePresence>
  )
}

export function TaskRows({ task }: { task: Task }): React.JSX.Element {
  const named = splitTags(task.title)
  const retag = (tags: string[], said: string): void => {
    const was = task.title
    void haligtree.saveTask(task.id, { title: [named.text.trim(), ...[...new Set(tags)].map((tag) => `#${tag}`)].filter(Boolean).join(' ') || task.title })
      .then(() => (chime('tap'), toast(said, () => void haligtree.saveTask(task.id, { title: was }))))
  }
  return (
    // Display's anatomy (display.tsx), as an open event's rows have it (calendar-events.tsx, EventRows): a small heading,
    // the rows in an island, each row's name on the left and its value in a field on the right.
    <div data-task-rows className="flex flex-col px-3 pb-3">
      <Island compact title="Details">
        {/* The same pair as the open task's "When": the day to do it, and the day it is due, twin rows. */}
        <PanelRow label="Do it">
          <DatePicker time allDay={!!task.allDay} value={task.dueAt} onChange={(due, timed) => setDue(task, due, timed)} span={spanFor(task)} placeholder="Not planned"
            className={cn(PANEL_FIELD, 'justify-start py-1 hover:bg-accent/50 data-[state=open]:border-ring')} />
        </PanelRow>
        <PanelRow label="Due">
          <DatePicker time allDay={!task.deadlineTimed} value={task.deadline} onChange={(deadline, timed) => setDeadline(task, deadline, timed)} placeholder="No due day"
            className={cn(PANEL_FIELD, 'justify-start py-1 hover:bg-accent/50 data-[state=open]:border-ring')} />
        </PanelRow>
        <PanelRow label="Tags">
          <div data-task-tags className="flex min-h-7 min-w-0 flex-1 items-center">
            <TagRow tags={named.tags} onAdd={(tags) => retag([...named.tags, ...tags], `Tagged ${tags.map((tag) => `#${tag}`).join(' ')}`)} onRemove={(tag) => retag(named.tags.filter((one) => one !== tag), `#${tag} taken off`)} />
          </div>
        </PanelRow>
        <TaskPeople taskId={task.id} />
      </Island>
    </div>
  )
}

/** The open task: its notes, and down the right when it is and what it has been. */
export function TaskDetail({ task: first, onClose, onOpen, top }: { task: TaskFull; onClose: () => void; onOpen?: (type: string, id: string) => void; top?: React.ReactNode }): React.JSX.Element {
  // Read again on every change, so a toggle shows what it now is.
  const task = useLive(async () => (await haligtree.task(first.id)) ?? first, first, [first.id])
  useOpenOver()
  const title = useRef<PlainHandle>(null)
  // The title's words as they are typed, for the names in them (TaskPeople under it).
  const [typing, setTyping] = useState<{ title: string; text: string } | null>(null)
  // The name as typed, and its #tags apart: saved back together, so a tag still files and routes the task.
  const named = splitTags(task.title)
  // Closed while its name was being typed: the rows go back to the saved name.
  useEffect(() => () => typeName(first.id, null), [first.id])
  const saveName = (text: string, tags: string[]): Promise<unknown> =>
    haligtree.saveTask(task.id, { title: [text.trim(), ...[...new Set(tags)].map((tag) => `#${tag}`)].filter(Boolean).join(' ') || task.title })
  // A day, a time or a priority written into the name is read as everywhere else a task is typed, and said with Undo.
  const rename = (text: string): Promise<unknown> =>
    renameTyped(task, text).then((set) => {
      if (!set) return
      chime('tap')
      toast(set.said, set.undo)
    })
  // Its description, saved as every editor of writing is (lib/same-words.ts): each save says the words it was made
  // from, so the same task open in the other window is never written over; written elsewhere while this page is open
  // (a long name moved into it, long-names.ts; the other window), with nothing of yours waiting, it shows here in place.
  const words = useSameWords('tasks', task.id, task.notes ?? null, (at, typed, wordsBase) => haligtree.taskWords(at, typed, wordsBase))
  // "Pick a date…" from a task's menu: the Scheduled picker opens, here or as this panel first shows.
  const [dating, setDating] = useState(() => (dateWanted(first.id) ? 1 : 0))
  const settings = useLive(haligtree.settings, null as Settings | null)
  const focusTools = settings?.focusTools === true
  const now = useTaskNow()
  const show = useShowLine()
  useEffect(() => {
    const ask = (event: Event): void => void ((event as CustomEvent<string>).detail === first.id && setDating((n) => n + 1))
    window.addEventListener('haligtree:pick-date', ask)
    return () => window.removeEventListener('haligtree:pick-date', ask)
  }, [first.id])
  // Wherever its page is drawn (Tasks, the Inbox, a day, the matrix, over the page, quick capture), while a window of
  // its own holds it its place here says so, never a second page to write in (lib/apart.tsx), as a note's does.
  return (
    <Apart type="task" id={first.id} title={task.title}>
    <div data-open={first.id} className="note-pane flex min-w-0 flex-[1.4] flex-col overflow-y-auto [--mf-padding:1rem_3.25rem] [--mf-foot-left:2.75rem] [--mf-foot-right:2.75rem] @[40rem]/page:flex-row @[40rem]/page:overflow-visible @[40rem]/page:[--mf-padding:1rem_4.75rem] @[40rem]/page:[--mf-foot-left:4.25rem] @[40rem]/page:[--mf-foot-right:4.25rem] @[56rem]/page:border-l [&>*:first-child]:min-h-[16rem] [&>*:first-child]:shrink-0 @[40rem]/page:[&>*:first-child]:min-h-0 @[40rem]/page:[&>*:first-child]:shrink">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col pt-3">
        <OpenHead left={top} name={splitTags(task.title).text || 'Task'} menu={() => taskMenu(task, { now, closed: onClose })} onClose={onClose} className="mb-1 px-3 @[40rem]/page:px-[4.25rem]" />
        {/* Its own words, cards and subtasks scroll as one beside the details, never a short box of notes. */}
        <OpenWords>
        {/* Where you said you would pick up, as the last session ended: on its own line, plain to see. */}
        {task.pickup && task.status === 'open' && (
          <div data-pickup-note className="page-narrow mx-auto mb-3 flex w-full items-start gap-3 px-[3.25rem]">
            <p className="min-w-0 flex-1 text-[0.9375rem] leading-snug text-foreground"><strong className="font-semibold">Pick up here.</strong> {task.pickup}</p>
            <Button variant="ghost" size="sm" onClick={() => void haligtree.clearPickUp(task.id).then(() => chime('away'))}>Done with it</Button>
          </div>
        )}
        {/* Carried over too often, or a routine skipped again and again: the question, without a verdict. */}
        <div className="page-narrow mx-auto mb-3 w-full px-[3.25rem] empty:hidden">
          <TaskAsk task={task} ask={Math.max(2, settings?.carryAsk ?? 5)} onPick={() => undefined} onClose={onClose} />
        </div>
        {/* Wraps as the page's heading does, so a long task is never cut off at the edge; Enter ends it. */}
        <PlainField
          line
          handle={title}
          label="The task"
          data-task-name
          className="page-narrow mx-auto mb-2 block w-full shrink-0 px-[3.25rem] font-heading text-title font-semibold tracking-[-0.018em] text-balance"
          key={task.title}
          value={named.text}
          placeholder=""
          // A day, a priority or a >project typed into the name is lit, as it is taken when the name is saved.
          onEditor={(editor) => lightTaskWords(editor, named.text)}
          // Every row of this task follows the words as they are typed (lib/tasks.ts typeName), until they are saved.
          onChange={(text) => (setTyping({ title: task.title, text }), typeName(task.id, text.trim() === named.text ? null : text))}
          onLeave={() => (title.current?.value ?? named.text).trim() === named.text && typeName(task.id, null)}
          onSave={(name) => void rename(name).finally(() => typeName(task.id, null))}
        />
        {/* The people and sources it names, as the add bar shows them (lib/task-people.tsx): linked ones, and "+ Mrs Hudson". */}
        <div className="page-narrow mx-auto mb-2 w-full px-[3.25rem] empty:hidden"><TaskPeople taskId={task.id} typed={typing?.title === task.title ? typing.text : named.text} /></div>
        {/* Its linked page under the name, as the chip the add bar showed (task-site.tsx); taken off, its line folds away. */}
        <AnimatePresence initial={false}>
          {(task.link || addressesIn(task.title).length > 0) && (
            <motion.p key="link" data-task-link-row className="page-narrow mx-auto flex w-full min-w-0 items-center overflow-hidden px-[3.25rem]"
              initial={{ height: 0, opacity: 0, marginBottom: 0 }} animate={{ height: 'auto', opacity: 1, marginBottom: 8 }} exit={{ height: 0, opacity: 0, marginBottom: 0 }}
              transition={{ duration: 0.18, ease: EASE }}>
              <TaskLink task={task} />
            </motion.p>
          )}
        </AnimatePresence>
        {/* A #tag typed with the task is kept here, as a tag, never left in its name. */}
        <div data-task-tags className="page-narrow mx-auto w-full px-[3.25rem]">
          <TagRow className={TAGS_ON_PAGE} tags={named.tags} onAdd={(tags) => void saveName(title.current?.value ?? named.text, [...named.tags, ...tags])}
            onRemove={(tag) => void saveName(title.current?.value ?? named.text, named.tags.filter((one) => one !== tag))} />
        </div>
        {/* Held by a fresh start: opening it leaves it there, and this says so, with the one press that brings it back. */}
        {task.heldAt && task.status === 'open' && (
          <p data-task-held className="page-narrow mx-auto mt-1 flex w-full items-center gap-2 px-[3.25rem] text-body text-foreground">
            <span><strong className="font-semibold">In Maybe:</strong> not counted in your list.</span>
            <Button size="sm" variant="outline" data-bring-back className="h-7 cursor-pointer px-2.5" onClick={() => bringBack(task)}>Bring it back</Button>
          </p>
        )}
        {/* In the one column its name, its tags and its Subtasks stand in: with a note's own measure and gutters it began
            4px right of the name beside its details, and a line's width off it on a wide page (22 Dec). */}
        <div className="page-narrow mx-auto w-full shrink-0 [--mf-padding:1rem_3.25rem] [&_.tiptap.ProseMirror.haligtree-editor]:!max-w-none">
        <HaligtreeEditor
          // A task's details, not a note: no line numbers.
          kind="description"
          toolbar={{ fixed: false }}
          placeholder="Add a description: the details, links and steps that do not fit in the name"
          documentId={`task-${task.id}`}
          defaultContent={(task.notes as JSONContent | null) ?? ''}
          onReady={words.ready}
          onChange={(notes, editor) => words.save(notes, editor)}
          foot={(editor) => <SessionFooter editor={editor} note={`task-${task.id}`} />}
        />
        </div>
        {/* Kept while the task is: a change made elsewhere (the other window, an undo) is taken in by the list itself, so
            writing the next subtask is never thrown out of its field by its own save. */}
        <Checklist key={task.id} task={task} onOpen={onOpen} />
        </OpenWords>
      </div>
      <Props>
        {/* The focus timer turned off (Settings, Tasks): no sessions to start or count. */}
        {focusTools && <Sessions taskId={task.id} title={taskName(task.title).text} />}
        {/* What its sessions came to: time, the last one, how they ended. */}
        {/* A repeating task's length is for one time of it, its focus here is all of them: no bar sets one against the other, as its row says “in all”. */}
        {focusTools && <TaskFocusNumbers taskId={task.id} estimate={task.recurrence ? null : task.estimate} />}
        {/* What happened to it, session by session and thought by thought: never written over. */}
        <TaskLog taskId={task.id} />
        {/* Where it lives, Todoist's project: a press opens the one picker to move it. */}
        <TaskProject task={task} />
        {/* The goal it is a step toward (task-goal.tsx): its work is that goal's log. */}
        <TaskGoal task={task} />
        {/* When: the day you mean to do it, and the day it must be done by, two rows of one look (the owner, 6 Dec, on
            "Scheduled" and "Due by": eight buttons over one thin row read as if the due day were an afterthought). The
            quick moves and the later lists are in the day's own picker. A due day before the day to do it is said. */}
        <Island compact title="When">
          <DatePicker key={dating} startOpen={dating > 0} quick beside time allDay={!!task.allDay} value={task.dueAt} onChange={(due, timed) => setDue(task, due, timed)} span={spanFor(task)}
            // Maybe is a hold, not a later list (main: "someday is maybe"), so it is read from the hold.
            lead="Do it" placeholder={task.heldAt ? BUCKETS.someday : bucket(task) ? BUCKETS[bucket(task)!] : 'Not planned'}
            later={(Object.keys(BUCKETS) as (keyof typeof BUCKETS)[]).map((which) => ({ label: BUCKETS[which], on: which === 'someday' ? !!task.heldAt : !task.heldAt && bucket(task) === which, pick: () => planFor(task, which) }))}
            className={spanOf(task) ? 'bg-secondary text-foreground' : undefined} />
          <DatePicker beside quick time allDay={!task.deadlineTimed} value={task.deadline} onChange={(deadline, timed) => setDeadline(task, deadline, timed)} lead="Due" placeholder="No due day" />
          {task.deadline && task.dueAt && dayKey(task.deadline) < dayKey(task.dueAt) && (
            <p data-due-before {...loud('warn', 'px-2 pb-1')}>Due before you plan to do it</p>
          )}
          {/* How long before it to start: it comes up on Today with its steps, "Get ready: due Friday". */}
          {task.deadline && <p className="px-2 pt-1.5 text-xs">Get ready before it</p>}
          {/* Two by two in the usual panel, four across where they fit, as the Reminder's choices go: four forced
              across ran up to the island's edge there. */}
          {task.deadline && (
            <div className="@container">
            <div data-get-ready-leads className="grid grid-cols-2 gap-1 p-1 @[22rem]:grid-cols-4">
              {[null, ...READY_LEADS].map((days) => (
                <Tip key={days ?? 0} label={days ? `On Today ${readySaid(days)} it is due, with its subtasks` : 'No get-ready day'}>
                  <Button variant={(task.getReady ?? null) === days ? 'secondary' : 'ghost'} size="sm" className={plan} onClick={() => void forMany.ready([task], days)}>
                    {days ? (days % 7 ? `${days} days` : `${days / 7} ${days === 7 ? 'week' : 'weeks'}`) : 'None'}
                  </Button>
                </Tip>
              ))}
            </div>
            </div>
          )}
        </Island>
        {/* A repeating task can be practised: offered at its time as 5 minutes on the timer, and asked what stuck. Under
            When, whose time it keeps, near the top (the owner, 20 Dec: "feel like practice it should be closer to the top"). */}
        {task.recurrence && task.status === 'open' && <PractiseIt taskId={task.id} />}
        {task.status === 'open' && <ShowAgain kind="task" one={task} />}
        {/* Linear's four, each with its key; important is High or Urgent. */}
        {/* The chosen level said in words beside the heading: the five marks alone are a code to learn. */}
        <Island compact title="Priority" actions={<span data-priority-said className="text-control font-medium text-foreground">{PRIORITY_NAMES[task.priority ?? 0]}</span>}>
          {/* Each cell at least as wide as its word: "Medium" ran out of its lit cell in a narrow panel (the owner, 6 Dec).
              Five across only where five whole words fit; narrower, three over two, as the Reminder's choices go two by
              two. Five forced into the usual panel ran past the island's edge: "High" cut, and the picked fill pressed
              into the island's corner with no room round it (the owner, 7 and 8 Dec). */}
          <div className="@container">
          <div data-priority-choices className="grid grid-cols-[repeat(3,minmax(min-content,1fr))] gap-1 p-1 @[17rem]:grid-cols-[repeat(5,minmax(min-content,1fr))]">
            {[1, 2, 3, 4, 0].map((level) => (
              <Tip key={level} label={<>{PRIORITY_NAMES[level]} <Kbd>{level}</Kbd></>}>
                <Button variant={task.priority === level ? 'secondary' : 'ghost'} size="sm" className="h-auto min-w-0 flex-col gap-1 px-1 py-1.5" onClick={() => setPriority(task, level)} aria-label={level ? PRIORITY_NAMES[level] : `None: ${PRIORITY_NAMES[level].toLowerCase()}`}>
                  <PriorityRing level={level} />
                  <span className="text-[0.65rem] leading-none text-muted-foreground">{level ? PRIORITY_NAMES[level] : 'None'}</span>
                </Button>
              </Tip>
            ))}
          </div>
          </div>
        </Island>
        {/* Its own reminder level over the setting's: "!alert", "!quiet" or "!pull" in the words does the same. */}
        {/* A timed task can remind you a while before its time too, as an event does. */}
        {task.status === 'open' && <TaskRemindBefore id={task.id} due={task.dueAt} allDay={!!task.allDay} />}
        <Island compact title="Reminder">
          {/* Four in a row in a wide panel, two by two in the usual one: four squeezed "Default" to "Defau…". */}
          <div className="@container">
          <div className="grid grid-cols-2 gap-1 p-1 @[22rem]:grid-cols-4">
            {REMINDERS.map(([level, label]) => (
              <Tip key={label} label={REMINDER_SAID[level ?? 'default']}>
                <Button variant={(task.notify ?? null) === level ? 'secondary' : 'ghost'} size="sm" className={plan}
                  onClick={() => setReminder(task, level)}>{label}</Button>
              </Tip>
            ))}
          </div>
          </div>
          <p className="flex items-start gap-2 px-2 py-1.5 text-xs leading-relaxed"><Bell className="mt-0.5 size-3 shrink-0" />{REMINDER_SAID[task.notify ?? 'default']}</p>
          {/* Unset, the way to set it in the words, as an example: never a value. */}
          {!task.notify && (
            <Tip label="How this task tells you when its time comes. Typed in the words, it is set as you add the task">
              <p className="px-2 pb-1.5 pl-7 text-xs"><GhostText>e.g. “call the vet friday 9am !alert”</GhostText></p>
            </Tip>
          )}
        </Island>
        {/* The sites its sessions let through, with the blocker on (task-sites.tsx). */}
        {settings?.siteBlock && focusTools && task.status === 'open' && <TaskSites task={task} settings={settings} />}
        {/* The rest of what a task can carry, each one row like the rest. */}
        <Island compact title="Details">
          <BlockedBy task={task} onOpen={onOpen} />
          <PropInput key={`estimate-${task.estimate ?? ''}`} icon={Timer} type="number" value={task.estimate ? String(task.estimate) : ''} placeholder="Estimate" ghost="Estimate: 45" does="How long you think it will take. Stats sets it beside the time your focus sessions took" suffix="minutes" onSave={(minutes) => void forMany.length([task], minutes ? Number(minutes) : null)} />
          <PropInput key={`waiting-${task.waitingOn ?? ''}`} icon={Hourglass} value={task.waitingOn ?? ''} placeholder="Waiting on…" lead="Waiting on" ghost="Waiting on: Jane's letter" does="Someone else has the next move. It leaves your list and waits under “Waiting on someone” at its foot" onSave={(waitingOn) => setWaiting(task, waitingOn.trim() || null)} />
          <PropInput key={`repeat-${task.recurrence ?? ''}`} icon={Repeat} value={task.recurrence ?? ''} placeholder="Repeats" lead="Repeats" ghost="Repeats: every monday" does="Comes back on its own once you tick it off, and moves to Routines" onSave={(recurrence) => void forMany.repeat([task], recurrence.trim() || null)} />
          {/* A repeating task's last day, set or changed here as well as typed with “until”. */}
          {task.recurrence && <div data-repeat-until><DatePicker lead={task.repeatUntil ? 'Ends' : undefined} value={task.repeatUntil} onChange={(until) => setRepeatEnd(task, until)} placeholder="Repeats with no end date" /></div>}
          {/* Said with one example a newcomer can follow (the owner, 20 Dec, on the old line: "have no clue what you are
              talking about here"). */}
          <p data-repeat-said className="px-2 py-1.5 text-xs leading-relaxed">
            “every 3 days” keeps to the days it was due. “every! 3 days” counts from the day you tick it.
          </p>
        </Island>

        {/* Why it exists: the capture it came from, one click away. */}
        <Lineage id={task.id} onOpen={onOpen} />
        {/* A routine's count, run and last four weeks, over the dates themselves. */}
        {(task.recurrence || task.done.length > 1) && <RoutineNumbers done={task.done} recurrence={task.recurrence} />}
        {task.done.length > 0 && (
          <Island compact title="History">
            {task.done.slice(0, 6).map((one) => (
              <div key={one.at}>
                <Prop icon={History}>{when(one.at, false)}</Prop>
                {one.recap && <p className="mx-2 -mt-1 mb-1.5 line-clamp-3 pl-6 text-control text-foreground">{one.recap}</p>}
              </div>
            ))}
          </Island>
        )}
        <Island compact title="Task">
          {show && <Prop icon={ListTree} onClick={show.run}>{show.label} <span className="font-normal text-muted-foreground">{show.keys}</span></Prop>}
          {/* Made a task by mistake: back in the Inbox as the note it was, the task gone, with Undo. */}
          {task.status === 'open' && <Prop icon={InboxIcon} onClick={() => void taskToNote([task.id], onClose)}>Turn back into a note</Prop>}
          {/* Done, with real writing in its notes and no note made of it yet: the same one offer the finish made, still here
              when the notice has gone. Its note is in the task's links once made. */}
          {task.status === 'done' && !task.recurrence && realNotes(task.notes) && !task.linked.some((one) => one.kind !== 'task' && one.title === (task.title.replace(/\s+/g, ' ').trim() || 'Task notes')) && (
            <Prop icon={FileText} onClick={() => void keepNotesOffer(task.id).then((offer) => offer?.run())}>Keep what you wrote as a note</Prop>
          )}
          {/* Closed, not deleted: it waits in the Bin, and comes back with Undo or Restore. */}
          <Prop
            icon={CircleX}
            onClick={() => closeTask(task.id, onClose)
            }
          >
            Close without doing <span className="font-normal">(goes to the Bin)</span>
          </Prop>
        </Island>
      </Props>
    </div>
    </Apart>
  )
}

/** How long, as a timer reads: 4:07, 1:02:30. */
const clock = (ms: number): string => {
  const seconds = Math.floor(ms / 1000)
  const parts = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
  return (parts[0] ? parts : parts.slice(1)).map((part, index) => (index ? String(part).padStart(2, '0') : part)).join(':')
}

/** How long, from what you would say: 45 min, 1:30, 1h30, 2 hours, until 6pm. */
export function duration(text: string): number | null | undefined {
  const said = text.trim().toLowerCase()
  if (!said || /^no ?limit$/.test(said)) return null
  if (said.startsWith('until')) {
    const at = dateIn(said.replace(/^until\s*/, '').replace('noon', '12pm'))
    return at ? Math.max(0, at.getTime() - Date.now()) : undefined
  }
  const clock = said.match(/^(\d+):(\d{2})$/)
  if (clock) return (Number(clock[1]) * 60 + Number(clock[2])) * 60000
  if (/^\d+$/.test(said)) return Number(said) * 60000
  const parts = said.match(/^(?:(\d+(?:\.\d+)?)\s*h\w*)?\s*(?:(\d+)\s*m\w*)?$/)
  if (parts && (parts[1] || parts[2])) return (Number(parts[1] ?? 0) * 60 + Number(parts[2] ?? 0)) * 60000
  return undefined
}

const LENGTHS = ['25 min', '45 min', '1 h', '1 h 30 min', 'until noon', 'until 6pm', 'No limit']

/**
 * Starting a focus session, the way Raycast Focus asks: a goal and how long,
 * said in words, then a timer that floats over everything until you are done.
 */
function StartFocus({ taskId, title }: { taskId: string; title: string }): React.JSX.Element {
  // Its own sites let through, said under what the session blocks (task-sites.tsx).
  const through = throughOf(useLive(() => haligtree.task(taskId), null as TaskFull | null, [taskId])?.sitesThrough)
  const [open, setOpen] = useState(false)
  const [goal, setGoal] = useState(title)
  const [length, setLength] = useState('25 min')
  const planned = duration(length)
  // From now to when it would end, as the length is chosen: "21:24 → 21:49".
  const minute = useMinute().getTime()
  const start = (): void => {
    if (planned === undefined) return
    void haligtree.startSession(taskId, goal, planned).then(() => {
      chime('slide')
      window.api.showFocus(true)
      setOpen(false)
    })
  }
  // Opening the form winds up; each length has a note of its own, so the
  // choice is heard as well as seen.
  // The last session kept was on this task: go again, same goal and length, in one click.
  // Not read yet (undefined) is not none (null): "Go again" comes with the rest of the pane.
  const last = useLive<Awaited<ReturnType<typeof haligtree.lastSession>> | undefined>(haligtree.lastSession, undefined)
  useReading(last === undefined)
  const again = last?.taskId === taskId ? last : null
  const settings = useLive(haligtree.settings, null as Settings | null)
  if (!open) return (
    <>
      {again && <Prop icon={RotateCw} onClick={() => void haligtree.againSession().then((id) => (id ? (chime('anew'), window.api.showFocus(true)) : chime('nope')))}>
        Go again{again.plannedMs ? `, ${Math.max(1, Math.round(again.plannedMs / 60_000))} min` : ''}
      </Prop>}
      <Prop icon={Timer} onClick={() => {
        chime('windup')
        setOpen(true)
      }}>{again ? 'Start a new focus session' : 'Start a focus session'}</Prop>
      <Prop icon={Footprints} tip="A five minute focus round: just begin, then see" onClick={() => tryFive({ id: taskId, title })}>Try it for {TRY_MINUTES} minutes</Prop>
    </>
  )
  return (
    // Its own room inside the Sessions island, as the other panels have: the
    // parts apart, and nothing pressed against the island's edge.
    <form
      data-start-focus
      className="flex flex-col gap-3 px-2.5 pt-2.5 pb-3"
      onSubmit={(event) => {
        event.preventDefault()
        start()
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.stopPropagation()
          setOpen(false)
        }
        // Start says ↵: a length just clicked keeps the focus, and ↵ there starts too, not that length again.
        if (event.key === 'Enter' && event.target instanceof HTMLButtonElement && event.target.type === 'button' && planned !== undefined) {
          event.preventDefault()
          start()
        }
      }}
    >
      {/* What the session is on and the length each an island, the way Settings groups its rows. "Working on", not "Goal":
          the panel below has the task's own "Goal" (a Goal it is part of), two rows of one name for two things (13 Dec). */}
      <Island compact title="Working on">
        <Input autoFocus aria-label="Working on" value={goal} onChange={(event) => setGoal(event.target.value)} className="h-8 px-2.5 text-control" />
      </Island>
      <Island compact title="How long" className="mt-0">
        <Input aria-label="How long" value={length} onChange={(event) => setLength(event.target.value)} placeholder="45 min, 1:30, until 6pm" className={`h-8 px-2.5 text-control ${planned === undefined ? 'text-[var(--tt-color-text-red)]' : ''}`} />
        <div className="flex flex-wrap gap-1 p-1.5">
          {LENGTHS.map((one, index) => (
            <button key={one} type="button" onClick={() => {
              step(index)
              setLength(one)
            }} className={`rounded-md px-1.5 py-0.5 text-xs ${length === one ? 'bg-accent text-foreground' : 'hover:bg-accent/60'}`}>{one}</button>
          ))}
        </div>
        {planned !== undefined && <div data-start-span className="flex flex-wrap items-center gap-x-2 gap-y-1 px-2 pb-1.5 text-control font-medium text-foreground"><span className="whitespace-nowrap">If you start now</span><SpanPill from={minute} to={planned === null ? null : minute + planned} /></div>}
      </Island>
      {/* The sites this session keeps you off, changed here as in Settings; with blocking off, not offered. */}
      {/* On or only offered, said in the heading: “Blocking” over what is blocked, “Sites to block” over the offers. */}
      {settings?.siteBlock && (
        <Island compact title={settings.alwaysBlock || settings.blockSites.some((one) => !one.startsWith('-')) ? 'Blocking' : 'Sites to block'} className="mt-0" actions={<ManageBlocking />}>
          <SiteBlockField settings={settings} compact />
          {through.length > 0 && (
            <p data-start-through className="flex items-start gap-2 px-2 py-1.5 text-control text-foreground"><Globe className="size-3.5 mt-[calc((1lh-0.875rem)/2)] shrink-0 text-muted-foreground" />Let through for this task: {through.map(siteName).join(', ')}</p>
          )}
        </Island>
      )}
      <Button type="submit" size="sm" variant="secondary" disabled={planned === undefined} className="mt-0.5">Start <Kbd>↵</Kbd></Button>
    </form>
  )
}

/**
 * Sessions: effort against a task, counted, with a record of what happened.
 * The end screen asks how it went; nothing is asked while you work.
 */
function Sessions({ taskId, title }: { taskId: string; title: string }): React.JSX.Element {
  const sessions = useLive(() => haligtree.sessions(taskId), [] as Session[], [taskId])
  // The task's pane waits for its sessions: drawn before, the list came in and pushed its dates down.
  useReading(unloaded(sessions))
  const running = sessions.find((session) => !session.endedAt)
  // Abandoned ones stay in the Log below, but are not counted here; nor are its practice's, which “Focus so far”
  // under this does not count either: “Sessions · 3” and “in 3 sessions” are one number.
  const kept = sessions.filter((session) => !session.abandonedAt && !session.practice).length
  const [tick, setTick] = useState(Date.now())
  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => setTick(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [running])
  const end = (close = false): void =>
    void haligtree.endSession(running!.id, '', false, close).then(() => {
      // Every ending is heard: done, or simply finished.
      chime(close ? 'done' : 'resolve')
      // And the edge of the screen lights, as when the floating timer ends one.
      window.api.glow('done')
      // The task done with the session's end: the one question about its notes, as at any finish.
      void (close ? keepNotesOffer(taskId) : Promise.resolve(undefined)).then((offer) =>
        toast(close ? 'Done, with this session as how' : 'Session saved', undefined, 'success', offer))
    })

  // Sent here from the timer (its task's name clicked): the panel scrolls to this part.
  const here = useRef<HTMLDivElement>(null)
  useEffect(() => sessionsAsked(taskId, () => here.current?.scrollIntoView({ block: 'start', behavior: glideWay() })), [taskId])
  return (
    <div ref={here} data-task-sessions className="scroll-mt-3">
    <Island compact title={<>Sessions {kept ? <>· <Rolling text={kept} /></> : ''}</>}>
      {running ? (
        <div className="space-y-1 p-1">
          <div className="flex items-center gap-2 px-1 text-foreground">
            {/* The same dot the task's row has in every list: breathing while it runs, still and dimmed while paused. */}
            <LiveDot paused={heldStill(running)} />
            <span className="text-lg font-semibold tabular-nums">{clock(Math.max(0, tick - new Date(running.startedAt).getTime() - running.pausedMs - (running.pausedAt ? tick - new Date(running.pausedAt).getTime() : 0)))}</span>
            {/* From when to when, moved on by a pause or ten more minutes. */}
            <SpanPill className="ml-auto" from={Date.parse(running.startedAt)} to={sessionEnd({ ...running, plannedMs: running.plannedMs ?? null }, Math.floor(tick / 60_000) * 60_000)} />
          </div>
          <Prop icon={Square} onClick={() => end()}>End session</Prop>
          <Prop icon={Check} onClick={() => end(true)}>End, and the task is done</Prop>
          {/* Given up: kept in the log below, counted toward nothing; Undo puts it back running. */}
          <Prop icon={CircleX} onClick={() => void abandonNow({ id: running.id, kind: null } as Parameters<typeof abandonNow>[0])}>Abandon, don't count it</Prop>
        </div>
      ) : (
        <StartFocus taskId={taskId} title={title} />
      )}
      {/* Kept going past time: each overrun not yet counted, dashed, with its two answers. */}
      {sessions.filter((one) => one.overState === 'draft').map((one) => <OverDraft key={one.id} session={one} className="mx-1 mb-1" />)}
      {/* The ended ones, recaps and all, are in the Log just below. */}
    </Island>
    </div>
  )
}

/**
 * The timer asking for a task's Sessions part (main window, `home:open` with
 * heading 'sessions'): kept a moment, so a panel still opening finds it too.
 */
let sessionsWanted: { id: string; at: number } | null = null
const sessionsHeard = new Set<(id: string) => void>()
export const askSessions = (taskId: string): void => {
  sessionsWanted = { id: taskId, at: Date.now() }
  sessionsHeard.forEach((one) => one(taskId))
}
function sessionsAsked(taskId: string, go: () => void): () => void {
  const hear = (id: string): void => void (id === taskId && (sessionsWanted = null, afterPaint(go)))
  if (sessionsWanted && Date.now() - sessionsWanted.at < 4000) hear(sessionsWanted.id)
  sessionsHeard.add(hear)
  return () => void sessionsHeard.delete(hear)
}

/** “Manage”: Settings' Blocking websites, where the sites and “Always block” are kept. */
function ManageBlocking(): React.JSX.Element {
  return (
    <Tip label="Blocked in every session: change which, in Settings">
      <button type="button" data-manage-blocking onClick={() => (chime('open'), window.api.openInHome('view', 'settings', 'Blocking websites'))}
        className="rounded-md px-1.5 py-0.5 text-meta font-medium text-foreground transition-colors hover:bg-accent">
        Manage
      </button>
    </Tip>
  )
}

/** A date that many days from today, at the time it had, or nine with none. */
export function shiftTo(days: number, from?: string | null): string {
  const time = from ? dayjs(from) : null
  return dayjs().add(days, 'day').hour(time ? time.hour() : 9).minute(time ? time.minute() : 0).startOf('minute').toISOString()
}

/**
 * Below the notes: what the task is about, linked from gems and articles,
 * then its subtasks. The linked material comes first, so opening the task is
 * looking at what it is for: review before performance, without asking.
 */
/** Whether a task's blocker is one of your tasks that is done now: it is free to go. */
export const freed = (task: Pick<Task, 'blockedBy' | 'blockedByStatus'>): boolean => !!task.blockedBy && task.blockedByStatus === 'done'
/** Open and held up by another task that is not done yet: it waits under “Waiting on another task”. */
export { waitsOnTask } from '@/lib/tasks'
export const WAITS_ON_TASK = 'Waiting on another task'

/**
 * "Blocked by", in a task's details: type and your open tasks whose names
 * match come up under it, as the other pickers show them. Up and down choose,
 * Enter or a click links one, Esc closes the list and keeps your words. Words
 * that match none stay as a plain note. A linked one opens with a click, and
 * says the task is free once it is done.
 */
function BlockedBy({ task, onOpen }: { task: TaskFull; onOpen?: (type: string, id: string) => void }): React.JSX.Element {
  const all = useLive(haligtree.tasks, [] as Task[])
  const [typed, setTyped] = useState(task.blocker ?? '')
  const [listed, setListed] = useState(false)
  const [chosen, setChosen] = useState('')
  const picked = useRef(false)
  const row = useRef<HTMLLabelElement>(null)
  useEffect(() => void ((picked.current = false), setTyped(task.blocker ?? '')), [task.blocker, task.blockedBy])
  const linked = task.blockedBy && task.blockedByTitle ? { id: task.blockedBy, title: taskName(task.blockedByTitle).text } : null
  if (linked) {
    const done = freed(task)
    const open = (): void => (onOpen ? onOpen('task', linked.id) : window.api.openInHome('task', linked.id))
    return (
      <div data-blocked-by={linked.id} data-freed={done || undefined} className="flex items-center">
        <div className="min-w-0 flex-1">
          <Prop icon={done ? Check : Ban} tint={done ? 'green' : undefined} onClick={open} active tip="Open the task in the way">
            {done ? <>Free now: {quoted(linked.title, 80)} is done</> : <>Blocked by {quoted(linked.title, 80)}</>}
          </Prop>
        </div>
        <Tip label="Not blocked by it">
          <button type="button" data-blocked-unlink aria-label="Not blocked by it" onClick={() => (chime('off'), void haligtree.saveTask(task.id, { blockedBy: null, blocker: null }))}
            className="mr-1 flex size-6 shrink-0 items-center justify-center rounded-md hover:bg-accent hover:text-foreground"><X className="size-3.5" /></button>
        </Tip>
      </div>
    )
  }
  // Following each one's own blocker: one that comes back round to this task would be a loop.
  const byId = new Map(all.map((one) => [one.id, one]))
  const loops = (from: string): boolean => {
    const seen = new Set<string>()
    for (let at: string | null | undefined = from; at && !seen.has(at); at = byId.get(at)?.blockedBy) {
      if (at === task.id) return true
      seen.add(at)
    }
    return false
  }
  const words = typed.trim()
  const score = (title: string): number => taskFit(words, title)
  const found = words
    ? all.filter((one) => one.status === 'open' && one.id !== task.id && !loops(one.id))
      .map((one) => ({ one, score: score(taskName(one.title).text) }))
      .filter((hit) => hit.score > 0).sort((a, b) => b.score - a.score).slice(0, 8).map((hit) => hit.one)
    : []
  // Words that are none of your tasks: kept as a plain note, as before.
  const keepWords = (): void => void (!picked.current && words !== (task.blocker ?? '') && haligtree.saveTask(task.id, { blocker: words || null, blockedBy: null }))
  const shown = listed && found.length > 0
  const selected = found.some((one) => one.id === chosen) ? chosen : found[0]?.id ?? ''
  const link = (one: Task): void => {
    picked.current = true
    chime('tap')
    setListed(false)
    const was = { blockedBy: task.blockedBy ?? null, blocker: task.blocker ?? null }
    const name = taskName(one.title).text
    // Said where it is now, so a task blocked is never simply gone: on Today still, or where it went.
    void haligtree.saveTask(task.id, { blockedBy: one.id, blocker: name }).then(async () => {
      const now = await haligtree.task(task.id)
      const left = onToday(task) && !!now && !onToday(now)
      const where = left ? 'It moved off Today, to “Waiting on another task” in Upcoming.' : onToday(task) ? 'It waits under “Waiting on another task” at the foot of Today.' : now && homeOf(now) === 'upcoming' ? 'It waits under “Waiting on another task” in Upcoming.' : 'Its row says Blocked.'
      toast(`Blocked by “${clip(name, 40)}”. ${where}`,
        () => void haligtree.saveTask(task.id, was).then(() => chime('undo')))
    })
  }
  const field = (
    <Command shouldFilter={false} loop value={selected} onValueChange={setChosen} className="h-auto overflow-visible rounded-none bg-transparent">
      <Popover open={shown} onOpenChange={(open) => !open && setListed(false)}>
        <PopoverAnchor asChild>
          <label ref={row} data-ghost-field={!typed ? '' : undefined} className="flex w-full cursor-text items-center gap-2 rounded-md px-2 py-1.5 hover:bg-accent focus-within:bg-accent">
            <Ban className="size-4 shrink-0" />
            <input
              data-blocked-input
              value={typed}
              placeholder="Blocked by: a thing or a task"
              aria-label="Blocked by…"
              role="combobox"
              aria-expanded={shown}
              aria-autocomplete="list"
              onChange={(event) => (setTyped(event.target.value), setListed(true))}
              onKeyDown={(event) => {
                if (event.key === 'Escape' && shown) return void (event.preventDefault(), event.stopPropagation(), setListed(false))
                if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && !shown && found.length) return void (event.preventDefault(), setListed(true))
                // With the list up, Enter is the list's: it links the one chosen.
                if (event.key === 'Enter' && !shown) event.currentTarget.blur()
              }}
              onBlur={() => (setListed(false), keepWords())}
              ref={whenTaken(keepWords)}
              className={cn('min-w-0 flex-1 bg-transparent text-control text-foreground outline-none placeholder:text-muted-foreground', !typed && GHOST)}
            />
          </label>
        </PopoverAnchor>
        <PopoverContent align="start" data-blocked-list className="w-(--radix-popover-trigger-width) min-w-64 gap-0 p-0"
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
          onInteractOutside={(event) => row.current?.contains(event.target as Node) && event.preventDefault()}
          onMouseDown={(event) => event.preventDefault()}>
          <CommandList>
            {found.map((one) => (
              <CommandItem key={one.id} value={one.id} data-blocked-option={one.id} onSelect={() => link(one)}>
                <Square className="text-muted-foreground" />
                <span dir="auto" className="min-w-0 flex-1 truncate">{taskName(one.title).text}</span>
                {one.dueAt && <span className="shrink-0 text-xs text-muted-foreground">{when(one.dueAt)}</span>}
              </CommandItem>
            ))}
          </CommandList>
        </PopoverContent>
      </Popover>
    </Command>
  )
  // Keyed to what is saved, never what is typed: a tip coming or going as you type would remount the field and drop your words.
  return !task.blocker ? <Tip label="What is in the way: one of your tasks, or a few words. It shows on the row, and “Blocked” in the filter finds it">{field}</Tip> : field
}

/** A subtask's tick, round as Today's rows are (a smaller ring): filled and checked when done. */
const STEP_TICK = 'relative flex size-[1.125rem] shrink-0 items-center justify-center rounded-full border-[1.5px] border-muted-foreground/70 transition-colors after:absolute after:-inset-1.5 after:rounded-full'
/** A subtask's row, as Today's list draws one: its own fill under the pointer, the words at the list's size. */
const STEP_ROW = '-mx-2 flex min-h-9 items-center gap-3 rounded-md px-2 text-body transition-colors hover:bg-accent/50 focus-within:bg-accent/50'

/**
 * A task's subtasks as a list ready to write in, as Things' checklist and Today's own rows: an empty row at its end
 * (or where ↵ was pressed) to type the next in, ↵ making it and opening the row after, ⇧↵ splitting a row at the caret,
 * ⌫ on an empty new row closing it. (17 Nov: "should be a list by default ... i can even hit shift+enter to seperate".)
 */
function Checklist({ task, onOpen }: { task: TaskFull; onOpen?: (type: string, id: string) => void }): React.JSX.Element {
  // Its subtasks are tasks under it (item 286, one kind of subtask): light ones (words and a tick) and full ones, read
  // live, so a tick in the list beside or the other window shows here at once. In their order, done ones kept.
  // Held ones (in Maybe) and hidden ones too: a task in Maybe listed none of its subtasks (the owner, 18 Dec).
  const every = useLive(() => Promise.all([haligtree.tasksWithHidden(), call<Task[]>('tasks:held')]).then(([all, held]) => [...all, ...held]), [] as Task[], [], undefined, 'checklist-tasks')
  const kids = useMemo(() => every.filter((one) => one.stepOf === task.id && one.status !== 'dropped')
    .sort((a, b) => (a.sortOrder ?? 1e12) - (b.sortOrder ?? 1e12) || a.createdAt.localeCompare(b.createdAt)), [every, task.id])
  const items = useMemo(() => kids.map((one): Subtask => ({ text: one.title, done: one.status === 'done' })), [kids])
  const time = useTaskTime()
  const now = useTaskNow()
  const newKept = useKept()
  // A thought being written on one of them, under its row, as the list writes one under its row (GlossLine).
  const [glossing, setGlossing] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  // Where the new row stands: after the row ↵ was pressed in, or at the end (null).
  const [at, setAt] = useState<number | null>(null)
  // The field to put the caret in once the rows are drawn: a subtask's (its index) or the new row's. A subtask made or
  // split is saved as a task and comes back in the live list a moment later: the caret waits until the rows stand as
  // they will (`ready`), for a row put in earlier moves the new row and draws it afresh, and the caret was lost to the
  // page (item 286: typing on after ↵ went nowhere).
  const caret = useRef<{ row: number | 'new'; at?: number; ready?: (now: Task[]) => boolean } | null>(null)
  const list = useRef<HTMLDivElement>(null)
  // "Add a subtask" from a menu: the caret in the new row, at the end, glided into view.
  useSubtaskAsked(task.id, () => {
    setAt(null)
    const field = list.current?.querySelector<HTMLInputElement>('[data-subtask-new]')
    field?.scrollIntoView({ block: 'nearest', behavior: glideWay() })
    field?.focus({ preventScroll: true })
  })
  useLayoutEffect(() => {
    const want = caret.current
    if (!want || (want.ready && !want.ready(kids))) return
    caret.current = null
    const field = list.current?.querySelector<HTMLInputElement>(want.row === 'new' ? '[data-subtask-new]' : `[data-subtask="${want.row}"]`)
    field?.focus()
    if (field && want.at !== undefined) field.setSelectionRange(want.at, want.at)
  })
  /** Its subtasks put in this order, each its place as its sort order. */
  const order = (ids: string[]): Promise<unknown> => haligtree.saveTasks(ids.map((id, n) => ({ id, patch: { sortOrder: n + 1 } })))
  /** New light subtasks made at a place among the rest (at the end when `place` is past them). Gives back their ids. */
  const add = async (texts: string[], place: number, plain?: { from: number; to: number }[]): Promise<string[]> => {
    const made: string[] = []
    for (const text of texts) {
      const id = await haligtree.lightTask(task.id, text, plain)
      if (id) made.push(id)
    }
    if (made.length && place < kids.length) await order([...kids.slice(0, place).map((one) => one.id), ...made, ...kids.slice(place).map((one) => one.id)])
    return made
  }
  const unmake = (ids: string[]): void => ids.forEach((id) => void haligtree.unmakeTask(id, false, [], []))
  const move = (index: number, to: number, follow = false): void => {
    if (to < 0 || to >= kids.length) return chime('nope')
    chime('shift')
    // The caret follows the subtask to its new place.
    if (follow) caret.current = { row: to }
    const was = kids.map((one) => one.id)
    void undoably(order(arrayMove(was, index, to)), () => void order(was))
  }
  // Into the Bin, as any task goes, said with its Undo.
  const remove = (index: number): void => (chime('away'), closeTask(kids[index].id))
  // "Make it a task": out from under this one, a task of its own; its dates read from its words as a task's name is.
  // The words in the new row, before any subtask is made of them: a task of its own made from this one, as before.
  const graduate = (words: string, index: number | null): void => {
    const text = words.trim()
    if (!text) return chime('nope')
    if (index === null) {
      setDraft('')
      void makeTask({ text, origin: task.id }, 'Now a task', { onUndo: () => setDraft(text) }).then((made) => void (!made && setDraft(text)))
      return
    }
    makeItATask(kids[index], text)
  }
  const tick = (index: number): void => {
    const kid = kids[index]
    if (kid.status === 'open') {
      if (touches(kid)) return touchToday(kid)
      chime('done')
      void undoably(haligtree.doneTask(kid.id), (was) => void haligtree.undoneTask(kid.id, was))
      // The last one ticked: finishing the task is offered, never done for you.
      if (task.status === 'open' && kids.every((one) => one.id === kid.id || one.status === 'done'))
        toast('All done: finish the task too?', undefined, 'info', { label: 'Finish it', key: 'F', run: () => void completeTask(task) })
    } else {
      notDone(kid)
    }
  }
  const place = at === null ? kids.length : Math.min(at, kids.length)
  const newRow = (
    <div key="new" role="listitem" className={STEP_ROW}>
      <span aria-hidden className={`${STEP_TICK} border-dashed`} />
      <TaskInput
        value={draft}
        onChange={setDraft}
        // ⌫ just after a lit name or date keeps it as plain words, as in the add box.
        kept={newKept}
        label="A new subtask"
        placeholder={kids.length ? 'Add another' : 'Add a subtask'}
        trail={(read) => <MakeItATask read={read} run={() => graduate(draft, null)} />}
        attrs={{
          'data-subtask-new': '',
          // A pasted list is a subtask a line; one line pastes as words.
          onPaste: (event) => {
            const lines = readLines(event.clipboardData.getData('text/plain'))
            if (lines.length < 2) return
            event.preventDefault()
            chime('gather')
            void add(lines.map((line) => line.text), place).then((made) => {
              // Ticked lines come in done.
              const done = made.filter((_, n) => lines[n]?.done)
              if (done.length) void haligtree.saveTasks(done.map((id) => ({ id, patch: { status: 'done' } })))
              quietly(() => unmake(made))
            })
          }
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && at !== null) return (event.stopPropagation(), setDraft(''), setAt(null))
          if (event.key === 'Backspace' && !draft && at !== null) return (event.preventDefault(), (caret.current = { row: place - 1 }), setAt(null))
          if (event.key !== 'Enter' || !draft.trim()) return
          event.preventDefault()
          // ⇧↵ in the middle of the words: those before the caret are a subtask, those after stay here for the next one,
          // as ⇧↵ splits a subtask already made ("i can even hit shift+enter to seperate here", 17 Nov).
          const cut = event.shiftKey ? event.currentTarget.selectionStart ?? draft.length : draft.length
          const [head, tail] = [draft.slice(0, cut).trim(), draft.slice(cut).trim()]
          if (!head) return chime('nope')
          chime('tap')
          void undoably(add([head], place, keptIn(newKept.list, head)), unmake)
          setDraft(tail)
          // Ready once the one just made stands where the new row was, the new row under it.
          const had = new Set(kids.map((one) => one.id))
          const ready = (now: Task[]): boolean => now.length === had.size + 1 && !had.has(now[place]?.id ?? '')
          if (tail) return void ((caret.current = { row: 'new', at: 0, ready }), at !== null && setAt(place + 1))
          // The next row opens under the one just made, ready for the next.
          if (at !== null) setAt(place + 1)
          caret.current = { row: 'new', ready }
        }}
      />
    </div>
  )
  return (
    // No room of its own above: the description's last line and the line it keeps under it (haligtree-editor.scss) are
    // the one section gap, the 24px "For this" leaves above "Subtasks".
    <section className="page-narrow mx-auto w-full px-[3.25rem] pb-10">
      {/* A task made from a subtask arrives here as the list closes over its place: grown in, never pushed in. */}
      <AnimatePresence initial={false}>
      {task.linked.length > 0 && (
        <motion.div key="for-this" className="overflow-hidden" initial={{ height: still() ? 'auto' : 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: still() ? 'auto' : 0, opacity: 0 }} transition={{ duration: 0.2, ease: EASE }}>
          <h3 className="mb-2 text-control font-semibold">For this</h3>
          <ul className="mb-6">
            <AnimatePresence initial={false}>
            {task.linked.map((item) => (
              <motion.li key={item.id} className="overflow-hidden" initial={{ height: still() ? 'auto' : 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: still() ? 'auto' : 0, opacity: 0 }} transition={{ duration: 0.2, ease: EASE }}>
                {/* Each one opens, as everything listed in a panel does. */}
                <button type="button" data-for-this={item.id} data-private={item.private ? '' : undefined} disabled={!onOpen} onClick={() => onOpen?.(item.tier, item.id)} className="-mx-1.5 my-0.5 flex w-[calc(100%+0.75rem)] items-center gap-2 rounded-md px-1.5 py-0.5 text-left enabled:cursor-pointer enabled:hover:bg-accent">
                  {item.tier === 'task' ? <Square className="size-4 text-muted-foreground" /> : <Sign type={item.tier} kind={item.kind} className="size-4 text-muted-foreground" />}
                  <span className="private-text truncate">{(item.tier === 'task' ? taskName(item.title).text : item.title) || 'New note'}</span>
                  <span className="text-xs text-muted-foreground">{typeSaid(item.tier)}</span>
                </button>
              </motion.li>
            ))}
            </AnimatePresence>
          </ul>
        </motion.div>
      )}
      </AnimatePresence>
      <h3 className="mb-2 text-control font-semibold">
        Subtasks {kids.length ? <span className="font-normal text-muted-foreground tabular-nums"><Rolling text={`${num(items.filter((one) => one.done).length)}/${num(items.length)}`} /></span> : null}
      </h3>
      <div ref={list} role="list" data-subtasks className="flex flex-col">
        {/* Carried with the pointer as every list's rows are (sortable.tsx): the one card, room and drop line. */}
        <SortableList items={kids} keyOf={(one) => one.id} onMove={(id, target) => {
          const was = kids.map((one) => one.id)
          const [from, to] = [was.indexOf(id), was.indexOf(target)]
          if (from < 0 || to < 0) return
          chime('shift')
          void undoably(order(arrayMove(was, from, to)), () => void order(was))
        }}>
          {(rows) => rows.map((kid) => {
            const index = kids.indexOf(kid)
            const item = items[index]
            return (
              <Fragment key={kid.id}>
                {index === place && at !== null && newRow}
                <SortableRow id={kid.id} glide={`subtask:${task.id}:${kid.id}`} grip>
                  <Step item={item} index={index} count={rows.length}
                    // Under its name, the small line its row in the list wears (TaskSmallLine): its priority, its time, its project where it differs.
                    meta={<TaskSmallLine task={kid} time={time} project={kid.projectId === task.projectId} shared={taskName(task.title).tags} />}
                    priority={kid.priority}
                    menuOf={(order) => taskMenu(kid, { open: onOpen && (() => onOpen('task', kid.id)), complete: () => tick(index), now, order, thought: () => setGlossing(kid.id) })}
                    onTick={() => tick(index)}
                    onMove={(to, follow) => move(index, to, follow)}
                    onRemove={() => remove(index)}
                    onGraduate={(words) => graduate(words, index)}
                    length={<TaskChips task={kid} />}
                    // Read as a task's name is on its own page: a day, "~2h" or "!!" typed new is taken, and said.
                    onWords={(words, plain) => {
                      if (words === kid.title) return
                      void renameTask(kid, words, [...keptIn(ownWords(kid.title), words), ...plain]).then((set) =>
                        set ? toast(set.said, set.undo) : quietly(() => void haligtree.saveTask(kid.id, { title: kid.title })))
                    }}
                    onSplit={(head, tail) => {
                      chime('tap')
                      const had = new Set(kids.map((one) => one.id))
                      caret.current = { row: index + 1, at: 0, ready: (now) => now.length === had.size + 1 && !had.has(now[index + 1]?.id ?? '') }
                      void haligtree.saveTask(kid.id, { title: head }).then(() => add([tail], index + 1))
                    }}
                    onNext={() => ((caret.current = { row: 'new' }), setDraft(''), setAt(index + 1))}
                    onEmptied={() => {
                      // ⌫ in an emptied subtask takes it away, the caret to the end of the one above (or the next row).
                      const above = items[index - 1]
                      caret.current = above ? { row: index - 1, at: above.text.length } : kids.length > 1 ? { row: 0, at: 0 } : { row: 'new' }
                      remove(index)
                    }} />
                </SortableRow>
                {glossing === kid.id && <GlossLine id={kid.id} open onDone={() => setGlossing(null)} placeholder="A thought on it, kept with its logs" className="ml-7.5 w-[calc(100%-1.875rem)]" />}
              </Fragment>
            )
          })}
        </SortableList>
        {(at === null || place >= kids.length) && newRow}
      </div>
    </section>
  )
}

/**
 * "Make it a task" on a subtask, light or full (item 281): out from under its task, a task of its own in the same
 * project, its words kept (and given, if changed on the way); said with its Undo, which puts it back under.
 */
export function makeItATask(kid: Task, words = kid.title): void {
  const under = kid.stepOf ?? null
  if (!under) return
  chime('shift')
  const renamed = words.trim() && words.trim() !== kid.title ? { title: words.trim() } : {}
  void haligtree.saveTask(kid.id, { stepOf: null, ...renamed }).then(() =>
    toast(`Made a task of ${quoted(taskName(words || kid.title).text, 40)}`, () => void haligtree.saveTask(kid.id, { stepOf: under, ...(renamed.title ? { title: kid.title } : {}) })))
}

/** "Make it a task, due Fri 15:00": offered quietly beside a subtask whose words say when; one click, never on its own. */
function MakeItATask({ read, run }: { read: ReadTask | null; run: () => void }): React.JSX.Element | null {
  const said = dueSaid(read)
  if (!said) return null
  return (
    <motion.button type="button" data-subtask-offer initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.15, ease: [0.42, 0, 0.58, 1] as const }}
      // The words keep the caret: a click here is not a click away from them.
      onMouseDown={(event) => event.preventDefault()}
      onClick={run}
      className="shrink-0 cursor-pointer rounded-md px-1.5 py-0.5 text-control text-muted-foreground hover:bg-accent hover:text-foreground">
      Make it a task, {said}
    </motion.button>
  )
}

/** When words say a subtask is for: "due Fri 15:00", "due by Fri"; empty when they say none. */
const dueSaid = (read: ReadTask | null): string =>
  !read ? '' : read.due ? `due ${short(read.due, read.allDay)}` : read.deadline ? `due by ${short(read.deadline, !read.deadlineTimed)}` : ''

/** One subtask: its tick, its words written straight into (their dates lit as a task's name lights them), its menu. */
function Step({ item, index, count, length, meta, priority, menuOf, onTick, onMove, onRemove, onGraduate, onWords, onSplit, onNext, onEmptied }: {
  item: Subtask; index: number; count: number
  /** Its length pill, right after its words, as its row in the list wears it (TaskLength). */
  length?: React.ReactNode
  /** Its small line under its words, as its row in the list has it (TaskSmallLine). */
  meta?: React.ReactNode
  /** Its circle ringed in its priority's colour, as in the list. */
  priority?: number | null
  /** Its right-click menu: the task menu, with these lines for its place among its siblings. */
  menuOf: (order: RowItem[]) => RowItem[]
  onTick: () => void; onMove: (to: number, follow: boolean) => void; onRemove: () => void; onGraduate: (words: string) => void
  onWords: (words: string, plain: { from: number; to: number }[]) => void; onSplit: (head: string, tail: string) => void; onNext: () => void; onEmptied: () => void
}): React.JSX.Element {
  const [words, setWords] = useState(item.text)
  // ⌫ just after a lit name or date keeps it as plain words, as in the add box (it was missing here: a subtask kept every tint).
  const kept = useKept()
  // The words last saved: ↵ saves them, then leaves the field, which saves too, and a day in them was said twice.
  const saved = useRef(item.text)
  useEffect(() => (setWords(item.text), void (saved.current = item.text)), [item.text])
  const save = (): void => {
    const now = words.trim()
    if (!now) return setWords(item.text)
    if (now === saved.current) return
    saved.current = now
    onWords(now, keptIn(kept.list, now))
  }
  // The menu its row in the list has (taskMenu), the same words for the same acts, and its order here (the owner, 13 Dec:
  // a bare four-line menu with "Delete" on the page, the whole task menu in the list).
  const menu = (): RowItem[] => menuOf([
    { label: 'Move up', keys: '⌥↑', run: () => onMove(index - 1, false), can: () => index > 0 },
    { label: 'Move down', keys: '⌥↓', run: () => onMove(index + 1, false), can: () => index < count - 1 }
  ])
  return (
    <RowMenu writes items={menu}>
      <div role="listitem" data-subtask-row={index} className={`group ${STEP_ROW}`}>
        {/* Level with its words' line, however tall its small line makes the row. */}
        <span className="flex h-9 shrink-0 items-center self-start">
          <button
            type="button"
            role="checkbox"
            aria-checked={item.done}
            aria-label={item.text}
            onClick={onTick}
            data-task-tick
            data-priority={(!item.done && priority) || undefined}
            className={`${STEP_TICK} cursor-pointer`}
            // Done, filled green as a task's circle in Today's list is: a step reads as a small task. Open, ringed in its
            // priority's colour, as its row in the list is (the owner, 13 Dec: bare grey rings here, orange there).
            style={item.done ? { background: 'var(--tt-color-text-green)', borderColor: 'var(--tt-color-text-green)' } : tickRing(priority)}
          >
            {item.done && <Check className="size-3 mf-on-accent" />}
          </button>
        </span>
        {/* Its words, then its length chip right after them, then its small line under: the parts and order of its row in
            the list (TaskLine). A press in the room past the words writes at their end. */}
        <div className="flex min-w-0 flex-1 cursor-text flex-col pb-1.5 [&:not(:has([data-task-meta]))]:pb-0"
          onMouseDown={(event) => {
            if ((event.target as HTMLElement).closest('input, button, [role="button"], [data-task-meta]')) return
            const field = event.currentTarget.querySelector<HTMLInputElement>('[data-subtask]')
            if (!field) return
            event.preventDefault()
            field.focus()
            field.setSelectionRange(field.value.length, field.value.length)
          }}>
        <span className="flex min-h-9 min-w-0 items-start gap-2">
        {/* Its words written straight into, as a new line in Today's list is; ⌥↑ ⌥↓ move it. A press here writes, never carries.
            A long name takes a second line, as its row in the list does: on one line it was cut at its length chip ("Send
            the Los Alamos budg"). */}
        <TaskInput fits grows value={words} onChange={setWords} kept={kept} label={`Step: ${item.text}`}
          // Struck as its row in the list is: the words are drawn by the mirror under the field, which a line-through on the row never reached (the owner, 13 Dec: plain grey here, struck there).
          className={item.done ? 'text-muted-foreground [&_[data-mirror]]:line-through [&_[data-mirror]]:decoration-foreground/40' : ''}
          attrs={{ 'data-subtask': index, 'data-subtask-done': item.done ? '' : undefined, 'data-own-press': '', title: item.text }}
          // Done, it is offered nothing: the offer took the words' room, struck through with them ("Music cue ~~Make it a
          // task, due Today 2:59~~" where "one minute before" was, 13 Dec).
          trail={(read) => (item.done ? null : <MakeItATask read={read} run={() => onGraduate(words)} />)}
          onKeyDown={(event) => {
            const field = event.currentTarget
            // ⇧↵ splits it where the caret is: the words after it become the next subtask.
            if (event.key === 'Enter' && event.shiftKey) {
              event.preventDefault()
              const cut = field.selectionStart ?? field.value.length
              const [head, tail] = [field.value.slice(0, cut).trim(), field.value.slice(cut).trim()]
              if (!head || !tail) return chime('nope')
              // Its own words cut to the head at once: leaving the field after the split saved the whole line back.
              setWords(head)
              return onSplit(head, tail)
            }
            // ↵ keeps it and opens a new row under it, ready for the next.
            if (event.key === 'Enter') {
              event.preventDefault()
              save()
              return onNext()
            }
            if (event.key === 'Backspace' && !field.value) return (event.preventDefault(), onEmptied())
            if (!event.altKey || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return
            event.preventDefault()
            onMove(index + (event.key === 'ArrowUp' ? -1 : 1), true)
          }}
          onBlur={save} inputRef={whenTaken(save)} />
        {/* On its first line, whatever its height. */}
        <span className="flex h-9 shrink-0 items-center empty:hidden">{length}</span>
        </span>
        {meta}
        </div>
        <Tip label="Move to the Bin">
          <button type="button" aria-label={`Move ${quoted(item.text, 80)} to the Bin`} onClick={onRemove} className="mt-2 cursor-pointer self-start rounded p-0.5 text-muted-foreground opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:text-foreground">
            <X className="size-3.5" />
          </button>
        </Tip>
      </div>
    </RowMenu>
  )
}

/** What a task list can be narrowed by: the same in the main window and the prompt. */
export function taskFacets(tasks: Task[]): Facet<Task>[] {
  return [
    { key: 'marked', label: 'Marked', options: [{ id: 'important', label: 'Urgent or High' }, { id: 'deadline', label: 'Has a deadline' }, { id: 'blocked', label: 'Blocked' }, { id: 'estimate', label: 'Estimated' }],
      test: (task, mark) => (mark === 'important' ? !!task.important : mark === 'deadline' ? !!task.deadline : mark === 'blocked' ? !!task.blocker && !freed(task) : task.estimate !== null) },
    { key: 'priority', label: 'Priority', options: [1, 2, 3, 4, 0].map((level) => ({ id: String(level), label: PRIORITY_NAMES[level] })), test: (task, level) => task.priority === Number(level) },
    { key: 'tag', label: 'Tag', options: [...new Set(tasks.flatMap((task) => splitTags(task.title).tags))].sort().map((tag) => ({ id: tag, label: `#${tag}`, icon: Tag, tint: tagTint(tag) })), test: (task, tag) => splitTags(task.title).tags.includes(tag) },
    { key: 'from', label: 'Came from', options: [{ id: 'capture', label: 'A note' }, { id: 'typed', label: 'Typed here' }], test: (task, from) => (task.fromId && task.fromType !== 'task' ? 'capture' : 'typed') === from }
  ]
}

/** A task's project on its page: its icon and name, or none; a press moves it with the one picker (⇧⌘M). */
/** A row's project, quiet at the line's right end: its name and mark, the whole path in its tip. Nothing for none. */
/** Done cut by when it was done: This week, Last week, then each month, newest first. */
type DonePart = { key: string; label: string; tasks: Task[]; week: boolean }
function donePartsOf(list: Task[]): DonePart[] {
  const thisWeek = dayjs().startOf('week')
  const lastWeek = thisWeek.subtract(1, 'week')
  const parts = new Map<string, DonePart>()
  for (const task of list) {
    const at = dayjs(task.completedAt!)
    const [key, label, week] = !at.isBefore(thisWeek) ? ['week0', 'This week', true] : !at.isBefore(lastWeek) ? ['week1', 'Last week', true] : [at.format('YYYY-MM'), at.format(at.year() === dayjs().year() ? 'MMMM' : 'MMMM YYYY'), false]
    const part = parts.get(key) ?? { key, label, tasks: [], week }
    part.tasks.push(task)
    parts.set(key, part)
  }
  return [...parts.values()]
}

/** A part of Done's heading: its name, its count and its fold; under a week, the facts of it ("3 carried more than twice · 2 h of focus"). */
function DonePartHeading({ part, open, time, onFold }: { part?: DonePart; open: boolean; time: TaskTime; onFold: (open: boolean) => void }): React.JSX.Element | null {
  if (!part) return null
  const carried = part.tasks.filter((task) => (task.rollovers ?? 0) > 2).length
  const minutes = part.tasks.reduce((sum, task) => sum + (time.of(task.id)?.minutes ?? 0), 0)
  // How many is beside the week's name already.
  const facts = [carried > 0 && `${num(carried)} carried more than twice`, minutes > 0 && `${hoursSaid(minutes)} of focus`].filter(Boolean).join(' · ')
  return (
    <div data-done-part={part.key} className="list-ink mt-3 mb-1">
      <button type="button" aria-expanded={open} onClick={() => onFold(!open)} className="flex w-full cursor-pointer items-center gap-1 text-left text-meta font-medium text-muted-foreground hover:text-foreground">
        {part.label} <span className="font-normal"><Rolling text={num(part.tasks.length)} /></span>
        <ChevronRight className={`size-3.5 transition-transform duration-150 motion-reduce:transition-none ${open ? 'rotate-90' : ''}`} style={{ transitionTimingFunction: EASING }} />
      </button>
      {part.week && facts && <p data-done-facts className="mt-0.5 text-control text-foreground">{facts}</p>}
    </div>
  )
}

function RowProject({ id }: { id: string | null | undefined }): React.JSX.Element | null {
  const all = useProjects()
  const project = id ? all.find((one) => one.id === id) : undefined
  if (!project) return null
  const path = projectPath(all, project.id).map((one) => one.name).join(' › ')
  return (
    <Tip label={`In ${path}`}>
      <span data-row-project={project.id} className="ml-auto flex max-w-[40%] min-w-0 items-center gap-1 text-muted-foreground">
        <span className="truncate">{project.name}</span>
        <ProjectMark project={project} className="size-3 shrink-0" />
      </span>
    </Tip>
  )
}

function TaskProject({ task }: { task: Task }): React.JSX.Element {
  const all = useProjects()
  const project = all.find((one) => one.id === task.projectId)
  return (
    <Island compact title="Project">
      {/* The project, and an × that takes the task out of it, as "Blocked by" has one (the owner, 30 Nov). */}
      <div data-task-project={project?.id ?? ''} className="flex items-center">
        <div className="min-w-0 flex-1">
          <Prop tip="Move it to a project  ⇧⌘M" onClick={() => askProject([task.id])}>
            <span className="flex min-w-0 items-center gap-2"><ProjectMark project={project ?? { icon: null, color: null }} className="size-3.5" />{project ? projectPath(all, project.id).map((one) => one.name).join(' › ') : 'No project'}</span>
          </Prop>
        </div>
        {project && (
          <Tip label="Take it out of the project">
            <button type="button" data-task-project-out aria-label="Take it out of the project" onClick={() => void moveToProject([task.id], null)}
              className="mr-1 flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md hover:bg-accent hover:text-foreground"><X className="size-3.5" /></button>
          </Tip>
        )}
      </div>
    </Island>
  )
}

/**
 * An empty one of today's three: a quiet dashed slot the height of a task's row, with the circle and number a task
 * would have there, that takes a task dropped on it (`data-row-drop`), one picked from Today's list here, or one written
 * in it: a click (or ↵ on it) turns its words into the page's own add field (TaskInput, read as the bar above reads
 * it), and ↵ makes the task straight into this place (`onWrite`); Esc, or leaving it empty, gives the slot back. The
 * owner, 12 Dec: "i should be able to add a task into the top list directly, instead having to create and then move".
 */
function ThreeSlot({ n, choices, onPick, onWrite, ghost }: { n: number; choices: Task[]; onPick: (id: string) => void
  onWrite: (text: string, plain: { from: number; to: number }[]) => void
  /** A task carried over it: its words shown here, faded. */ ghost?: string }): React.JSX.Element {
  const [writing, setWriting] = useState(false)
  const [draft, setDraft] = useState('')
  const kept = useKept()
  const leave = (): void => (setWriting(false), setDraft(''), kept.set([]))
  const write = (): void => void (!writing && !ghost && (chime('tap'), setWriting(true)))
  // Built as a task's row is (TaskLine): the circle's column with its number, then a title line and a small line set at a
  // today date's size, so a slot is exactly as tall as the row that fills it and the band never changes height (an empty
  // slot drawn 56px against a row's 58 made the band jump 2px as a task came in or went out, 26 Nov). The dashed edge
  // is an outline, which takes no room.
  return (
    <div data-three-slot={n} data-row-drop={`three:${n}`} data-writing={writing || undefined}
      role={writing ? undefined : 'button'} tabIndex={writing ? undefined : 0} aria-label={writing ? undefined : `Place ${n + 1}: drop a task here, or write one`}
      onClick={(event) => !(event.target as HTMLElement).closest('[data-three-pick]') && write()}
      onKeyDown={(event) => event.target === event.currentTarget && event.key === 'Enter' && (event.preventDefault(), event.stopPropagation(), write())}
      className={`relative flex items-start gap-3 rounded-md list-ink py-2 outline-1 -outline-offset-1 outline-dashed outline-muted-foreground/30 focus-visible:bg-accent/40 ${writing ? '' : 'cursor-pointer'} ${DROP_LIT}`}>
      <span className="relative flex shrink-0 flex-col items-center gap-1">
        <ThreeMark n={n + 1} className="absolute top-0 right-full mr-[calc(var(--list-ink)-var(--list-edge)+0.5rem)] flex h-[22px] items-center leading-none opacity-60" />
        <span aria-hidden className="mt-0.5 size-[1.0588rem] rounded-full border-[1.5px] border-dashed border-muted-foreground/50" />
        <span aria-hidden className="h-4" />
      </span>
      {writing ? (
        // The page's add field, in this place: the same reading of a day, a time, "!!" and ">project" as the bar above.
        <form className="flex min-w-0 flex-1 flex-col items-start gap-1" onSubmit={(event) => {
          event.preventDefault()
          if (!draft.trim()) return
          onWrite(draft, keptIn(kept.list, draft))
          leave()
        }}>
          <TaskInput value={draft} onChange={setDraft} kept={kept} autoFocus label={`A task for place ${n + 1} of today's top tasks`} placeholder="Call the accountant at 4pm"
            attrs={{ 'data-three-write': n }} className="w-full"
            onKeyDown={(event) => event.key === 'Escape' && (event.preventDefault(), event.stopPropagation(), chime('fold'), leave())}
            onBlur={() => !draft.trim() && leave()} />
          <span className="flex h-(--text-control--line-height) w-full items-center gap-x-1 text-control text-muted-foreground"><Kbd>↵</Kbd> puts it here · <Kbd>Esc</Kbd> leaves it</span>
        </form>
      ) : (
        <div className="flex min-w-0 flex-1 flex-col items-start gap-1 text-muted-foreground">
          <span className="flex max-w-full items-center gap-2">{ghost
            ? <span data-three-ghost="" className="private-text truncate text-muted-foreground">{ghost}</span>
            : <span className="truncate">Drop a task here, or click to write one</span>}</span>
          <span className={`flex w-full items-center gap-x-3 text-control ${ghost ? 'invisible' : ''}`}>
            {choices.length > 0 ? (
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                  <button type="button" data-three-pick className="cursor-pointer rounded font-medium transition-colors hover:text-foreground">Pick from Today</button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="max-h-80 max-w-80 text-control">
                  {choices.map((task) => <DropdownMenuItem key={task.id} onSelect={() => onPick(task.id)}><span className="truncate">{taskName(task.title).text}</span></DropdownMenuItem>)}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : <span>or drag one up from your list</span>}
          </span>
        </div>
      )}
    </div>
  )
}

/**
 * Today's three on one band of the calendar's all-day paper, tinted with the accent so it reads as its own place
 * (the user, 23 Nov). The band is the three places, not the three tasks: drawn behind the first three rows, it stays
 * put while a row is carried in or out, and the order decides who stands on it.
 */
function ThreeBand({ three }: { three: string[] }): React.JSX.Element {
  type Piece = { top: number; height: number; left: number; width: number }
  // `of`: which three, and which of their rows were on the page as it was measured.
  const [{ at, glide }, setAt] = useState<{ at: Piece[]; of: string; drawn: string; glide: boolean }>({ at: [], of: '', drawn: '', glide: false })
  // Following rows that fold in place, frame by frame: no glide of its own then.
  const [moving, setMoving] = useState(false)
  // The list it lies in is its own parent: the list's ref is set only once its rows are drawn.
  const own = useRef<HTMLDivElement>(null)
  const ids = three.join(' ')
  useLayoutEffect(() => {
    const list = own.current?.parentElement
    if (!list) return
    const read = (): void => {
      // Held still while a row is carried: the band is the three places, and the room a carried row leaves is not one of
      // them (the user, 23 Nov: the room took on the band's paper). Read again once it is let go.
      if (document.documentElement.hasAttribute('data-dragging')) return
      // Each of the three with everything hanging off it on its tree line (data-twig-of): its subtasks, and the line a
      // subtask is being written on. Known by id alone, that line was left out, so the band split around it and the line
      // stood outside, between the first band and the second (the owner, 12 Dec: "ui bug").
      const rows = [...ids.split(' ').filter(Boolean).flatMap((id) => [list.querySelector<HTMLElement>(`[data-task-row][data-id="${CSS.escape(id)}"]`), ...list.querySelectorAll<HTMLElement>(`[data-twig-of="${CSS.escape(id)}"]`)]), ...list.querySelectorAll<HTMLElement>('[data-three-slot]')].filter((one): one is HTMLElement => !!one)
      // Where each row is laid out, never where its glide has it this frame: read from the boxes on screen, a band
      // measured just after a drop caught the rows mid-glide and stayed there, over a heading or half a row (the user,
      // 25 Nov, "more bugs"). The band glides to the new place with them (its own transition, below).
      const stands = (one: HTMLElement): { top: number; left: number } => {
        let top = 0
        let left = 0
        for (let el: HTMLElement | null = one; el && el !== list; el = el.offsetParent as HTMLElement | null) (top += el.offsetTop, left += el.offsetLeft)
        return { top, left }
      }
      const laid = (row: HTMLElement): { top: number; bottom: number; left: number; right: number } => {
        // As much of it as its place shows: a place folding open or shut (lib/row-folds.ts) clips the row inside it.
        // Its sides are the place's, the whole column: a subtask is set in, and scrolled on until only subtasks of the
        // three were drawn, the paper drew in to them (24 Dec, seen on a sheet).
        const place = placeOf(row.closest<HTMLElement>('[data-index] > *') ?? row)
        const { top } = stands(row)
        const { left } = stands(place)
        return { top, bottom: top + Math.min(row.offsetHeight, place.offsetHeight), left, right: left + place.offsetWidth }
      }
      const box = { top: 0, left: 0 }
      // Round the rows themselves, a hair outside them, never past the list's edges (the user, 23 Nov). Three split by a
      // heading ("Overdue", then "Today") get a band each, so no heading ever sits inside one.
      const runs: ReturnType<typeof laid>[][] = []
      for (const r of rows.map(laid).sort((a, b) => a.top - b.top)) {
        const last = runs.at(-1)
        if (last && r.top - last.at(-1)!.bottom < 8) last.push(r)
        else runs.push([r])
      }
      // One gap between a lit row's fill and the band on every side (the user, 25 Nov: a hair on top, more at the
      // sides). A row's fill already sits 1.5px in from its sides and not at all from its top, so the sides take less.
      const [GAP_Y, GAP_X] = [4, 2.5]
      const next = runs.map((run) => {
        const top = run[0].top - box.top - GAP_Y
        const left = Math.min(...run.map((r) => r.left)) - box.left - GAP_X
        return { top, height: run.at(-1)!.bottom - box.top + GAP_Y - top, left, width: Math.max(...run.map((r) => r.right)) - box.left + GAP_X - left }
      })
      // The same three with more of their rows drawn (the page opening, or scrolled): the paper is there with them. It
      // glides only when a row moves; growing after rows that already stood below it, it came in half as long as they
      // were (24 Dec, seen on a sheet).
      const drawn = rows.map((row) => row.dataset.id).join(' ')
      setAt((now) => (now.at.length === next.length && now.at.every((one, n) => (Object.keys(one) as (keyof Piece)[]).every((key) => Math.abs(one[key] - next[n][key]) < 0.5)) ? now : { at: next, of: ids, drawn, glide: now.of !== ids || now.drawn === drawn }))
    }
    read()
    // The rows come in after the list (it draws only what is in view), and grow and shrink: read again on each.
    const watch = new ResizeObserver(read)
    watch.observe(list)
    const come = new MutationObserver(read)
    come.observe(list, { childList: true, subtree: true })
    // Let go of a carried row: read at once, where the rows now are laid out.
    const dropped = new MutationObserver(read)
    dropped.observe(document.documentElement, { attributes: true, attributeFilter: ['data-dragging'] })
    // Subtasks folding open or shut, or a subtask's line opening (lib/row-folds.ts): the list keeps its height, so no
    // size watch hears them. The paper follows their places frame by frame, as the tree line does (branches.tsx), with
    // no glide of its own: gliding after them, it was still short while the rows stood whole below it (the owner,
    // 12 Dec). The rows' words show only once their place is open, so nothing ever stands outside the paper.
    let gliding = 0
    let following = 0
    const follow = (): void => { read(); following = gliding ? requestAnimationFrame(follow) : 0 }
    const onMoving = (event: Event): void => {
      gliding += 1
      setMoving(true)
      following ||= requestAnimationFrame(follow)
      void (event as CustomEvent<Promise<void>>).detail.then(() => {
        gliding -= 1
        if (!gliding) requestAnimationFrame(() => (read(), setMoving(false)))
      })
    }
    list.addEventListener(ROWS_MOVING, onMoving)
    return () => (watch.disconnect(), come.disconnect(), dropped.disconnect(), cancelAnimationFrame(following), (gliding = 0), list.removeEventListener(ROWS_MOVING, onMoving))
  }, [ids])
  return (
    <>
      <div ref={own} hidden />
      {at.map((one, n) => <div key={n} data-three-band="" aria-hidden className={`pointer-events-none absolute -z-10 rounded-lg ${moving || !glide ? '' : 'transition-[top,height] duration-200'} motion-reduce:transition-none`} style={{ ...one, transitionTimingFunction: EASING }} />)}
    </>
  )
}
