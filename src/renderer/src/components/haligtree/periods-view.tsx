import { FloatingSwitch, TabChips } from './tab-chips'
import { NotesWent } from './kept-sections'
import { YearOfAnswers } from './journal'
import { WeekAtlas, readAtlas, saveAtlas, type Atlas } from './week-atlas'
import { AnimatePresence, motion } from 'motion/react'
import { EASE, still, useStill } from '@/lib/motion'
import { isKey } from '@/lib/keys'
import { useHas } from '@/lib/needs'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Switch } from '@/components/ui/switch'
import DotsHorizontalIcon from '@/components/ui/dots-horizontal-icon'
import { useEffect, useState } from 'react'
import { WeekParagraph } from './ai-offers'
import type { Editor, JSONContent } from '@tiptap/core'
import { AliveIcon } from '@/components/ui/alive-icon'
import HistoryCircleIcon from '@/components/ui/history-circle-icon'

import { HaligtreeEditor, TAGS } from '../haligtree'
import { PlainField } from './presets'
import { SpeakHere } from './spoken-entry'
import { Button } from '@/components/ui/button'
import { findCaptures, findHeadings, follow } from '@/lib/capture-links'
import { dayOf } from '@/lib/notes'
import { chime } from '@/lib/sound'
import { unloaded, useLive, warmLive, haligtree, type Item, type PeriodPage, type Settings } from '@/lib/haligtree'
import { KeepOrDrop } from './keep-drop'
import { openOnes } from './goals-view'
import { exampleMonth } from '@/lib/examples'
import { Example } from './example'
import { useKept } from '@/lib/nav'
import { DayBanner } from './scenery'
import { WRAP_ROW, openWrap } from './digest-out'
import { warmReport } from './digest-page'
import { EarlierPages, SERIF, weekSpan } from './issue'
import { FoldItem, Grows, MenuRows, Island, Page, PanelRow, POP_ISLANDS, Rolling, SectionHead, Tip, Typed, typing, WRITE_BOX, WRITE_LABEL, writeHere } from './ui'
import { dayjs, noon, num, plural } from '../../../../main/dates'
import { useHere } from '@/lib/split'
import { useSameWords } from '@/lib/same-words'
import { DayGrid, YearMarks, warmDayGrid } from './milestones'
import { ArrowLeft, ArrowRight, BookOpen as BookOpenText } from '@/components/ui/icons'
import { Flag, History } from 'lucide-react'
import { weekGoalLines } from '../../../../main/goal-days'
import { PlannedVsDid } from './planned-did'
import { useSideways } from './display'
import { WeekTasks } from './week-tasks'
import { WeekCaught } from './home-view'
import { ReadsIn } from '@/lib/reads-in'
import { selfLines } from '@/lib/self-insights'
import type { Task } from '@/lib/haligtree'

/**
 * Pages for wider stretches of time, each asking for less the wider it gets,
 * since nobody remembers last month in detail and should not be asked to:
 * a day's page (its own view) has everything, a week's page a few lines and
 * the week in notes, a month's page two fields, and a year is its months'
 * stories in a row.
 */

export type Scale = 'day' | 'week' | 'month' | 'year'
/** The view each scale is in the main window. */
export const SCALE_VIEW: Record<Scale, string> = { day: 'day', week: 'weekpage', month: 'monthpage', year: 'yearpage' }

/** Day, Week, Month, Year: the same four on each of the pages. */
const SCALES: { value: Scale; label: string; key: string }[] = [{ value: 'day', label: 'Day', key: 'D' }, { value: 'week', label: 'Week', key: 'W' }, { value: 'month', label: 'Month', key: 'M' }, { value: 'year', label: 'Year', key: 'Y' }]
function ScaleSwitch({ scale, onScale, scales, short, name, keyed }: { scale: Scale; onScale?: (scale: Scale) => void; scales: Scale[]; short: boolean; name: string; keyed: boolean }): React.JSX.Element | null {
  if (!onScale) return null
  return (
    // The app's one bar of page tabs (tab-chips.tsx), as Tasks', Questions' and Review's are: the loose chips read as a
    // second design of the same thing beside them (the user, 23 Nov). The Calendar's Day, Week and Month are this same
    // switch (calendar-view.tsx), each with its key in the tip; a narrow bar says each by its key's letter.
    // The Journal's floats at the pane's foot, as Tasks' Today, Upcoming and Later do (the owner, 1 Dec); the Calendar's
    // stays in its bar, beside the controls that go with it.
    keyed ? <TabChips<Scale> name={name} data="cal-view" quiet
      tabs={scales.map((value) => SCALES.find((one) => one.value === value)!).map((one) => ({ value: one.value, label: short ? one.key : one.label, tip: `${one.label}  ${one.key}` }))}
      value={scale} onChange={onScale} />
    : <FloatingSwitch><TabChips<Scale> name={name} float tabs={scales.map((value) => SCALES.find((one) => one.value === value)!).map((one) => ({ value: one.value, label: one.label }))} value={scale} onChange={onScale} /></FloatingSwitch>
  )
}

// --- dates

/** The Monday a week starts on, as a day. */
export const mondayOf = (date = new Date()): string => dayOf(dayjs(date).startOf('week').toDate())
const addDays = (day: string, by: number): string => dayOf(noon(day).add(by, 'day').toDate())
const monthOf = (date = new Date()): string => dayjs(date).format('YYYY-MM')
const addMonths = (month: string, by: number): string => monthOf(dayjs(`${month}-01`).add(by, 'month').toDate())
const monthName = (month: string, year = true): string => dayjs(`${month}-01`).format(year ? 'MMMM YYYY' : 'MMMM')
/**
 * What a page's painted banner says of what you wrote: its first sentence, when it fits the banner whole. A longer one
 * (a kept paragraph from Hal AI, 13 Dec: five lines in the big serif, the first cut off above the banner) leaves the
 * banner its own name, the words still all in their field below.
 */
const HEADLINE_MOST = 48
const headline = (text?: string | null): string | null => {
  const first = (text ?? '').split(/(?<=[.!?])\s|\n/)[0]?.trim() ?? ''
  return first && first.length <= HEADLINE_MOST ? first : null
}

/** "5 – 11 October", or "29 September – 5 October" across a month. */
const weekName = (monday: string): string => {
  const start = noon(monday)
  const end = start.add(6, 'day')
  const last = end.format(end.year() !== dayjs().year() ? 'D MMMM YYYY' : 'D MMMM')
  return `${start.format(start.month() === end.month() ? 'D' : 'D MMMM')} – ${last}`
}

// --- the pieces

/** ← and →, and T for now, the way the day's page steps. */
function useSteps(go: (by: -1 | 1 | 0) => void): void {
  // Split, only the pane in front answers keys.
  const here = useHere()
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (!here()) return
      if (typing() || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      if (event.key === 'ArrowLeft') go(-1)
      else if (event.key === 'ArrowRight') go(1)
      else if (isKey(event, 'T')) go(0)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
}

/** The jump back to now on each page, in its own words. */
const NOW_SAID: Record<Scale, string> = { day: 'Today', week: 'This week', month: 'This month', year: 'This year' }

/**
 * The steady half of the bar on a Day, Week, Month or Year page, on its left:
 * Day · Week · Month · Year, then ← and →, then the jump back to now. The
 * same spot and the same widths on all four, so switching between them moves
 * nothing under the pointer. The jump back keeps its own words ("This
 * month" says more than "Now"), its T right beside them; it starts in the same
 * spot on every page and nothing follows it. What each page adds goes in its
 * own group at the bar's far right (the Page's `actions`).
 */
export function PeriodSteps({ scale, onScale, atNow, go, unit, scales = ['day', 'week', 'month', 'year'], short = false, calendar = false }: {
  scale: Scale
  onScale?: (scale: Scale) => void
  atNow: boolean
  go: (by: -1 | 1 | 0) => void
  /** What one step is, when not the scale itself (the Calendar's "3 days"). */
  unit?: string
  /** The scales offered: the Calendar has no Year. */
  scales?: Scale[]
  /** A narrow bar: each tab by its key's letter, its name in the tip. */
  short?: boolean
  /** The Calendar's bar: it keys D, W and M and sounds each move itself; "Today" on every scale, its arrows named by the scale. */
  calendar?: boolean
}): React.JSX.Element {
  const name = unit ?? scale
  const now = calendar ? 'Today' : NOW_SAID[scale]
  return (
    <span data-period-steps className="flex shrink-0 items-center gap-1" style={calendar ? undefined : { marginLeft: 'calc(var(--list-edge) - var(--list-ink))' }}>
      <ScaleSwitch scale={scale} onScale={onScale} scales={scales} short={short} name={calendar ? 'calendar-view' : 'journal-scale'} keyed={calendar} />
      {/* A rule between the switch and the arrows, only where the switch stands in the bar (the Calendar's): the
          Journal's floats at the pane's foot, and its rule was left first on the bar, a stray mark 5px off the column. */}
      {onScale && calendar && <span aria-hidden className="mx-1 h-4 w-px bg-border" />}
      <Tip label={`The ${name} before  ←`}>
        <Button variant="ghost" size="icon-sm" data-period-step="before" data-cal-prev={calendar || undefined} aria-label={`The ${name} before`} onClick={() => go(-1)}><ArrowLeft className="size-3.5" /></Button>
      </Tip>
      <Tip label={`The ${name} after  →`}>
        <Button variant="ghost" size="icon-sm" data-period-step="after" data-cal-next={calendar || undefined} aria-label={`The ${name} after`} onClick={() => go(1)}><ArrowRight className="size-3.5" /></Button>
      </Tip>
      {/* Always here, last in the group, so nothing before it moves as you step. On the present one it says where you are,
          in full ink; stepped away, what it does ("Back to today"). A greyed "Today" beside the arrows read as neither a
          place nor a button (13 Dec frames). The Calendar keeps its "Today" button, as every calendar does. */}
      {/* Its key said on pointing, as the arrows' are: a lone "T" in a box beside "Today" read as a stray mark (the user, 23 Nov). */}
      {!calendar && atNow ? (
        <span data-period-now data-at-now className="flex h-6 items-center border border-transparent px-2 text-control font-medium text-foreground">{now}</span>
      ) : (
        <Tip label={`${calendar ? now : `Back to ${now.toLowerCase()}`}  T`}>
          <Button variant="ghost" size="sm" data-period-now data-cal-today={calendar || undefined} disabled={atNow} onClick={() => go(0)}>{calendar ? now : `Back to ${now.toLowerCase()}`}</Button>
        </Tip>
      )}
    </span>
  )
}

/**
 * One field of a period's page: a name, why it is there, and room to write.
 * Kept on leaving it, never required.
 */
function Field({ page, label, hint, value, placeholder, long = false, onSave }: {
  /** The page it is on, 'week:' or 'month:' and its day, which the words written in it count for. */
  page: string
  label: string
  hint?: string
  value: string
  placeholder: string
  /** Room for several lines. 'short': several can be written, but it stands one line tall, so it asks for a line or two. */
  long?: boolean | 'short'
  onSave: (text: string) => void
}): React.JSX.Element {
  const [editor, setEditor] = useState<Editor | null>(null)
  return (
    // Written in the one editor (PlainField), so it keys as a note does, Vim and all. In the Day page's writing box, its
    // name at its top and its example plain in the box (the owner, 15 Dec: four pages, four kinds of input: dashed
    // lines and italic "e.g." here, a box on the Day, bare words on the Week).
    <div data-write-box data-field={label} className={`group/box flex flex-col ${WRITE_BOX}`} onMouseDown={writeHere}>
      {/* Clear of "Speak" (and "Listening…") in the corner: a year's long question ran under it. */}
      <span className={`${WRITE_LABEL} pr-28`}>{label}{hint && <span className="text-muted-foreground"> · {hint}</span>}</span>
      <SpeakHere editor={editor} label={label} />
      <PlainField journal value={value} placeholder={placeholder} label={label} line={!long} onEditor={setEditor} onSave={(text) => text !== value && onSave(text)} writes={{ table: 'period', id: page }}
        className={`${long === true ? 'min-h-[2lh]' : ''} text-foreground`} />
    </div>
  )
}

/** A page's fields, each its own writing box, a step apart on the page's box edge. */
const FIELDS = 'list-out flex flex-col gap-3'


/**
 * The month asked to be named from the Year's page (“Name it” under this month): its page opens with “The month's
 * story” in sight and the caret in it, never a page left to search (the owner, 16 Dec: "leaves me confused after
 * clicking it, why not then scroll down and focus on the input?"). Used once, by the page it was meant for.
 */
let nameAsked: string | null = null

/** A period's page as stored, read again whenever anything is written; tagged with its key. */
// A week's, month's or year's page, and the goals, kept by name (lib/haligtree.ts useLive): a page opened again, or
// warmed from the day before it (warmWeek), starts on what they last said and is drawn at once, read afresh after.
// Asked anew on each opening, the Week's page stood unseen for a trip to the main process each, queued behind the Day
// page's own reads (the week walk, 16 Dec: 911 to 4,062 ms from the day, past its 800).
const readPeriod = (period: string) => (): Promise<PeriodPage> => haligtree.period(period)
const readGoals = (): Promise<Item[]> => haligtree.items('goal')
const usePeriod = (period: string): PeriodPage | null => {
  const page = useLive(readPeriod(period), null as PeriodPage | null, [period], undefined, 'period')
  return page?.period === period ? page : null
}
/** What a week's page waits on, read ahead in the Day page's spare time: the next step from a day is often its week. */
export function warmWeek(day: string): void {
  const monday = mondayOf(noon(day).toDate())
  for (const period of [`week:${monday}`, `week:${addDays(monday, -7)}`, `month:${addDays(monday, 3).slice(0, 7)}`]) warmLive(readPeriod(period), [period], 'period')
  warmLive(readGoals)
  warmDayGrid(Array.from({ length: 7 }, (_, at) => addDays(monday, at)))
}
const saveField = (period: string, key: string, text: string): void =>
  void haligtree.savePeriod(period, { fields: { [key]: text || null } }).then(() => chime('noted'))

/** A period page's title: the week's, the month's and the year's, one size and face (the Year's was 24px semibold beside the Month's 36px). */
const HEADLINE = `${SERIF} text-[clamp(1.625rem,3.6vw,2.25rem)] leading-[1.15] font-medium tracking-[-0.015em] text-balance`

/**
 * The top of a week's or month's page: the headline, in the heading face,
 * then its facts in one plain line under it. Until you name the stretch, its
 * dates stand in, quieter.
 */
function Masthead({ parts, headline, named }: { parts: React.ReactNode[]; headline: string; named: boolean }): React.JSX.Element {
  return (
    <header>
      <h1 className={`mt-5 ${HEADLINE} ${named ? 'text-foreground' : 'text-(--mf-muted-strong)'}`}>
        {/* A title, so simply there: the line under it is the one that speaks (lib/motion.ts). */}
        {headline}
      </h1>
      <p className="mt-1 text-meta text-muted-foreground tabular-nums">{parts.filter(Boolean).join(' · ')}</p>
    </header>
  )
}

/**
 * What the period before meant to do, at the top of this one's review, and
 * for a week the month's own aims: so a review starts from what you said
 * you would do, not from a blank page.
 */
function CarriedOver({ lines }: { lines: ([string, string] | [string, string, { period: string; field: string }])[] }): React.JSX.Element | null {
  const shown = lines.filter(([, text]) => text.trim())
  if (!shown.length) return null
  const read = shown.filter(([, , home]) => !home)
  return (
    <div className="flex flex-col gap-3">
      {/* Still the month's own words, written here or there: the same field, kept where it lives, in the Journal's one
          place to write (WRITE_BOX), never an editable row inside an island beside rows that only read. */}
      {shown.map(([label, text, home]) => home && (
        <div key={label} data-carried={label}><Field page={home.period} label={label} long value={text} placeholder="" onSave={(words) => saveField(home.period, home.field, words)} /></div>
      ))}
      {read.length > 0 && (
        <Island className="mt-0">
          {read.map(([label, text]) => (
            <p key={label} data-carried={label} className="flex flex-col gap-0.5 px-4 py-2.5">
              <span className="text-control font-medium text-(--mf-muted-strong)">{label}</span>
              <span className="text-body whitespace-pre-line text-foreground">{text}</span>
            </p>
          ))}
        </Island>
      )}
    </div>
  )
}

/**
 * A part of the Week page the ⋯ shows or hides: it glides open and closed, fading, and what is under it follows (the
 * owner's rule: every move glides, never jumps); with Reduce motion or Motion off, a fade alone. Its room is padded out
 * either side so parts set out past the column (`list-out`) are never clipped by the glide.
 */
function Shown({ on, name, children }: { on: boolean; name: string; children: React.ReactNode }): React.JSX.Element {
  const calm = useStill()
  return (
    <AnimatePresence initial={false}>
      {on && (
        <motion.div key={name} data-week-part={name} initial={calm ? { opacity: 0 } : { height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={calm ? { opacity: 0 } : { height: 0, opacity: 0 }}
          transition={{ duration: 0.26, ease: EASE }} className="-mx-4 overflow-hidden px-4">
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/**
 * The Week page's ⋯: what the page shows, so a part nobody asked for is never left on it as an eyesore (the owner,
 * 6 Dec), each one also in Settings › In the Journal; and the week's digest. Folded behind the page's own ⋯ in a narrow
 * pane, the same switches as ticked rows.
 */
function WeekShow({ settings, atlas, onMono }: { settings: Settings; atlas: Atlas | null; onMono: (mono: boolean) => void }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const ai = useHas('ai')
  const set = (patch: Partial<Settings>, on: boolean): void => (chime(on ? 'on' : 'off'), void haligtree.setSettings(patch))
  const rows: { id: string; label: string; on: boolean; flip: (on: boolean) => void }[] = [
    { id: 'subject', label: 'The week’s subject', on: settings.weekSubject === true, flip: (on) => set({ weekSubject: on }, on) },
    ...(atlas ? [{ id: 'mono', label: 'In black and white', on: !!atlas.mono, flip: (on: boolean) => (chime(on ? 'on' : 'off'), onMono(on)) }] : []),
    { id: 'goals', label: 'Goals due', on: settings.weekGoals !== false, flip: (on) => set({ weekGoals: on }, on) },
    { id: 'tasks', label: 'This week’s tasks', on: settings.weekTasks !== false, flip: (on) => set({ weekTasks: on }, on) },
    ...(ai ? [{ id: 'read', label: 'Hal AI’s read of the week', on: settings.weekRead !== false, flip: (on: boolean) => set({ weekRead: on }, on) }] : []),
    { id: 'mood', label: 'Each day’s mood', on: settings.dayMood !== false, flip: (on) => set({ dayMood: on }, on) }
  ]
  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <Tip label="More for this week">
          <PopoverTrigger asChild>
            <Button variant="ghost" size="icon-sm" data-week-show aria-label="More for this week" className={open ? 'bg-accent text-foreground' : ''}><AliveIcon icon={DotsHorizontalIcon} size={16} /></Button>
          </PopoverTrigger>
        </Tip>
        <PopoverContent align="end" className={`w-72 gap-0 p-2 text-control ${POP_ISLANDS}`} data-week-show-menu onOpenAutoFocus={(event) => event.preventDefault()} onCloseAutoFocus={(event) => event.preventDefault()}>
          <div className="mf-panel-names">
            <Island compact title="On this page">
              {rows.map((row) => (
                <PanelRow key={row.id} label={row.label} data-week-show-row={row.id} className={row.id === 'mono' ? 'pl-5' : undefined}>
                  <Switch checked={row.on} onCheckedChange={row.flip} aria-label={row.label} className="justify-self-end" />
                </PanelRow>
              ))}
            </Island>
          </div>
        </PopoverContent>
      </Popover>
      <MenuRows group="show">
        {rows.map((row) => <FoldItem key={row.id} label={row.label} on={row.on} onSelect={() => row.flip(!row.on)} />)}
      </MenuRows>
    </>
  )
}

/** The span's digest, in the same place on the Week's, Month's and Year's page: the bar's right, before anything else there (the 18 Dec board). */
function DigestAction({ id }: { id: `${'week' | 'month' | 'year'}:${string}` }): React.JSX.Element {
  const period = id.split(':')[0] as keyof typeof WRAP_ROW
  const open = (): void => openWrap(id)
  return (
    <>
      <Tip label={`The ${period}'s digest, told from what you noted down in it`}>
        <Button variant="ghost" size="sm" aria-label={WRAP_ROW[period]} data-period-digest={id} onPointerEnter={() => warmReport(id)} onClick={open}><BookOpenText className="size-3.5" /> Digest</Button>
      </Tip>
      <MenuRows><FoldItem icon={BookOpenText} label={WRAP_ROW[period]} onSelect={open} /></MenuRows>
    </>
  )
}

// --- a week's page

/**
 * A week, high level only: a few lines on how it went, who was in it, what
 * it was about, what you worked on; then the week in notes, in plain prose,
 * written with Recent open beside it, for the connections a day at a time
 * hides. ← and → step through the weeks.
 */
export function WeekPage({ start, onOpen, onScale, onRecent, recentOpen, onDay }: {
  /** The Monday to open on, when Back returns to a week gone by. */
  start?: string
  /** A day of the week opened: its page. */
  onDay?: (day: string) => void
  onOpen?: (type: string, id: string) => void
  onScale?: (scale: Scale) => void
  /** Recent beside the page, reaching back from the end of this week (or now). */
  onRecent?: (until: string | null | 'close') => void
  recentOpen?: boolean
}): React.JSX.Element {
  const thisWeek = mondayOf()
  const [monday, setMonday] = useState(start && /^\d{4}-\d{2}-\d{2}$/.test(start) ? mondayOf(noon(start).toDate()) : thisWeek)
  // The week on show is kept in the step, so Back finds the week you left.
  useKept('focus', monday, setMonday, thisWeek, 'step')
  const key = `week:${monday}`
  const page = usePeriod(key)
  // The notes box's editor, for its “Speak” (SpeakHere).
  const [weekEditor, setWeekEditor] = useState<Editor | null>(null)
  // Saved as every editor of writing is (lib/same-words.ts): each save says the words it was made from, so the same
  // week open in the other window or pane is never written over, and what is written there shows here.
  const words = useSameWords('period', page ? key : undefined, page?.body ?? null, (at, typed, wordsBase) => haligtree.savePeriod(at, { words: typed, wordsBase }))
  const current = monday === thisWeek
  const go = (by: -1 | 1 | 0): void => {
    const to = by === 0 ? thisWeek : addDays(monday, by * 7)
    if (to === monday) return
    chime('season')
    setMonday(to)
  }
  useSteps(go)
  // The Recent panel follows the week shown: a week gone by shows what was made in it.
  const end = `${addDays(monday, 6)}T23:59:59`
  useEffect(() => {
    if (recentOpen) onRecent?.(current ? null : new Date(end).toISOString())
  }, [monday]) // eslint-disable-line react-hooks/exhaustive-deps
  const fields = page?.fields ?? {}
  // What was meant for the month this week falls in (by its Thursday): the month before's "Intentions for next month".
  const inMonth = addDays(monday, 3).slice(0, 7)
  const monthPage = usePeriod(`month:${addMonths(inMonth, -1)}`)
  const goalsRead = useLive(readGoals, [] as Item[], [], ['item'])
  const goals = openOnes(goalsRead).filter((goal) => goal.goalAt!.slice(0, 7) === inMonth)
  const milestones = weekGoalLines(goalsRead.filter((goal) => !goal.archivedAt), monday)
  // What the page shows, chosen in its ⋯ (WeekShow) and Settings › In the Journal.
  const settings = useLive(haligtree.settings, null as Settings | null)
  const show = { subject: settings?.weekSubject === true, goals: settings?.weekGoals !== false, tasks: settings?.weekTasks !== false, read: settings?.weekRead !== false }
  // The week's subject board, held here so the ⋯'s “In black and white” and the board read one state; a week stepped to
  // reads its own from its page.
  const [held, setHeld] = useState<{ key: string; atlas: Atlas } | null>(null)
  // Never started, it is an empty board under the week's theme, kept once something is put in it.
  const atlas = (held?.key === key ? held.atlas : readAtlas(fields.atlas)) ?? { subject: fields.theme || undefined, days: [] }
  const keepAtlas = (next: Atlas): void => (setHeld({ key, atlas: next }), saveAtlas(key, next))
  const weekHead = headline(fields.theme) ?? headline(fields.summary)
  return (
    <Page
      // Drawn once its pages (this week's and the month's) and the goals are in, with its banner: never in pieces.
      waiting={!page || !monthPage || unloaded(goalsRead)}
      title="Week's page"
      lead={<PeriodSteps scale="week" onScale={onScale} atNow={current} go={go} />}
      actions={
        <span data-period-actions className="flex items-center gap-1">
          <DigestAction id={`week:${monday}`} />
          {onRecent && (
            <Tip label="Everything made this week, beside the page  ⇧⌘Y">
              <Button variant={recentOpen ? 'secondary' : 'ghost'} size="sm" aria-pressed={!!recentOpen}
                onClick={() => (chime(recentOpen ? 'fold' : 'slide'), onRecent(recentOpen ? 'close' : current ? null : new Date(end).toISOString()))}>
                <AliveIcon icon={HistoryCircleIcon} size={14} /> Newest
              </Button>
            </Tip>
          )}
          {onRecent && <MenuRows><FoldItem icon={History} label="Newest" keys="⇧⌘Y" on={!!recentOpen} onSelect={() => (chime(recentOpen ? 'fold' : 'slide'), onRecent(recentOpen ? 'close' : current ? null : new Date(end).toISOString()))} /></MenuRows>}
          {settings && <WeekShow settings={settings} atlas={show.subject ? atlas : null} onMono={(mono) => keepAtlas({ ...atlas, mono })} />}
        </span>
      }
    >
      {/* Its parts number themselves down the page (mf-sections, ui.tsx SectionHead): a part turned off leaves no gap. */}
      <div className="page-sheet mf-sections mx-auto w-full px-5 pb-16 [--mf-padding:0.5rem_0]">
        {/* The Day's hero: the week's name over its painting, its dates under the name (scenery.tsx DayBanner). */}
        <DayBanner day={monday} seed={`week:${monday}`} className="list-out"
          title={weekHead ?? weekName(monday)} named={!!weekHead}
          // Its dates under a name of its own only: unnamed, the dates are its name, and "7 – 13 December" stood over
          // "7–13 Dec '26 · This week", the same days twice in two styles (the reader of 13 Dec's sheets).
          line={[weekHead && weekSpan(monday), current && 'This week'].filter(Boolean).join(' · ')}
          fallback={<Masthead parts={[weekHead && weekSpan(monday), current && 'This week']}
            headline={weekHead ?? weekName(monday)} named={!!weekHead} />} />
        <p className="mt-2 min-h-lh text-meta text-muted-foreground">
          {/* Only once the page is read: never "Nothing written" on the way to the real line. A written week says
              nothing here: a line restating what the page is for read as text slapped on (21 Nov). The line keeps
              its room either way, so the first word typed moves nothing under it. */}
          {page && !page.exists && <Typed key={key} text="Nothing written for this week yet. Type in any box below and the page is kept." step={28} />}
        </p>
        {/* The week's seven days, each wearing its mark: right-click one to mark it. */}
        {/* Its height glides as a line comes or goes (Goals due turned off in the ⋯): what is under it never jumps. */}
        <Grows className="list-out"><div data-week-carried className="pt-5 empty:hidden">
          <CarriedOver lines={[
            [`For ${monthName(inMonth, false)} you meant to`, monthPage?.fields.intentions ?? '', { period: `month:${addMonths(inMonth, -1)}`, field: 'intentions' }],
            [`Goals due in ${monthName(inMonth, false)}`, show.goals ? goals.map((goal) => `${goal.title}, by ${dayjs(goal.goalAt!).format('D MMMM')}`).join('\n') : '']
          ]} />
        </div></Grows>
        {/* The week's writing on top, then the week's tasks: the Day page's shape, a week wide. */}
        {page && <div key={`write-${key}`}>
            {/* The Day page's writing box (WRITE_BOX), its name at its top: bare words under a heading here read as a
                second kind of input beside the Day's box and the Month's fields (the owner, 15 Dec). A click anywhere
                on it puts the caret in, as the Day's does. */}
            <div data-week-write data-write-box onClick={(event) => void (event.target === event.currentTarget && event.currentTarget.querySelector<HTMLElement>('[contenteditable="true"]')?.focus())}
              // A page to write on, and says so: beside the one-line Summary further down it read as the same box twice
              // (the owner, 20 Dec: "which is which?").
              className={`group/box list-out mt-8 min-h-48 ${WRITE_BOX} [--mf-padding:0.25rem_1.25rem]`}>
            <p className={`${WRITE_LABEL} pr-28`}>This week in notes<span> · As long as you like</span></p>
            <SpeakHere editor={weekEditor} label="This week in notes" />
            <HaligtreeEditor
              key={`week-${monday}`}
              // A journal's page, as the Day page is (lib/editor-kinds.ts): no line numbers (the owner, 12 Dec: three
              // numbers, 1 1 2, for one line; with “Relative” they count out from the caret), no rail, and nothing at its
              // foot, no count and no Vim pill.
              kind="period"
              host={window.api}
              tokens={TAGS}
              placeholder="How one thing led to another this week: a talk that sent you to a book, which gave you an idea…"
              toolbar={{ fixed: false }}
              documentId={`period-${key}`}
              defaultContent={(page.body as JSONContent | string | null) ?? ''}
              findNotes={findCaptures}
              findHeadings={findHeadings}
              onOpenNote={(link, heading) => onOpen && follow(link, onOpen, heading)}
              onTokenClick={(token) => token.name === 'tag' && onOpen?.('tag', token.value)}
              autofocus={false}
              onReady={(editor) => (words.ready(editor), setWeekEditor(editor))}
              onChange={(body, editor) => words.save(body, editor)}
            />
            </div>
        </div>}
        {/* A week given to one subject, a column a day (week-atlas.tsx), only while it is on in the ⋯. */}
        <Shown on={!!page && show.subject} name="subject"><WeekAtlas key={`atlas-${key}`} monday={monday} atlas={atlas} save={keepAtlas} /></Shown>
        <Shown on={show.tasks} name="tasks"><WeekTasks monday={monday} onOpen={onOpen} /></Shown>
        {/* Caught this week waits on Home's read of every note and on the pictures list, both on the reading thread
            behind whatever else it is doing, then on each card's picture: it held the whole page, banner and tasks
            too, behind the orb (the owner, 13 Dec: "what on the week page would take that long to load"). It comes
            in whole on its own, in its own place, its height gliding open, and never holds the page. */}
        {/* Its room padded out either side, as the ⋯'s parts are (Shown): the cards stand out past the column on the box
            edge, and the glide's clip cut the first card's left side and corner away (the owner, 15 Dec: "cuttoff"). */}
        {current && <Grows className="-mx-4 px-4"><ReadsIn apart data-week-caught-box=""><WeekCaught onOpen={onOpen} /></ReadsIn></Grows>}
        <div className="list-out mt-8"><DayGrid label="The week's days" days={Array.from({ length: 7 }, (_, at) => addDays(monday, at))} onOpenDay={onDay} /></div>
        {page && (
          <div key={key} className="mt-6">
            {/* The week in a few short answers, under a name of their own: the long writing is the box at the top. */}
            <SectionHead chip="In short" title="The week in short" className="mt-10 mb-3" />
            {/* Hal AI's suggested summary, written as the page opens, kept only when asked (ai-offers.tsx). */}
            <Shown on={show.read} name="read"><WeekParagraph monday={monday} had={fields.summary ?? ''} onKeep={(text) => saveField(key, 'summary', text)} /></Shown>
            <div data-week-fields className={FIELDS}>
              <Field page={key} label="Summary" long="short" hint="A line or two, shown beside the week on the Calendar" value={fields.summary ?? ''} placeholder="What you would tell a friend about it" onSave={(text) => saveField(key, 'summary', text)} />
              <Field page={key} label="People" value={fields.people ?? ''} placeholder="Who was in it" onSave={(text) => saveField(key, 'people', text)} />
              <Field page={key} label="Theme" value={fields.theme ?? ''} placeholder="What it was about, or what you were going for" onSave={(text) => saveField(key, 'theme', text)} />
              <Field page={key} label="Projects" value={fields.projects ?? ''} placeholder="What you worked on" onSave={(text) => saveField(key, 'projects', text)} />
            </div>
            {/* The weekly review: what failed, what was learned, what to do differently. What went well is the Summary
                above, and next week's plan is next week's Theme. */}
            <SectionHead chip="Looking back" title="The week's review" className="mt-10 mb-3" />
            {/* A goal that passed halfway or was made this week: said first, the review's starting point. */}
            {milestones.length > 0 && (
              <ul data-week-goal-lines className="mb-2 flex flex-col gap-0.5">
                {milestones.map((line) => <li key={line} className="flex items-start gap-2 text-body text-foreground"><Flag className="size-4 mt-[calc((1lh-1rem)/2)] shrink-0 text-muted-foreground" />{line}</li>)}
              </ul>
            )}
            <div data-week-review className={FIELDS}>
              <Field page={key} label="What failed" long value={fields.failed ?? ''} placeholder="What did not work, said plainly" onSave={(text) => saveField(key, 'failed', text)} />
              <Field page={key} label="What I learned" long value={fields.learned ?? ''} placeholder="What it taught you" onSave={(text) => saveField(key, 'learned', text)} />
              <Field page={key} label="Next time" long value={fields.nextTime ?? ''} placeholder="What you would do differently" onSave={(text) => saveField(key, 'nextTime', text)} />
            </div>
            <div className="mt-8"><PlannedVsDid monday={monday} /></div>
            <AboutYou key={monday} scale="week" from={monday} to={addDays(monday, 7)} />
            <KeepOrDrop scale="week" period={key} page={page} />
          </div>
        )}
        <EarlierPages scale="week" current={monday} onPick={(start) => setMonday(start)} />
      </div>
    </Page>
  )
}

// --- about you

/**
 * About you, over the week or month shown: a few true sentences from your own notes and tasks (lib/self-insights.ts),
 * each with the numbers it rests on under it, smaller and quieter. Nothing to say on too little: then nothing shows.
 */
function AboutYou({ from, to, scale }: { from: string; to: string; scale: 'week' | 'month' }): React.JSX.Element | null {
  const tasks = useLive(haligtree.tasks, [] as Task[])
  // From “Start fresh…” on (main/counts.ts `sinceFresh`): the Inbox kept from the old book, and the tasks it finished,
  // are no pattern of yours now (the owner, 18 Dec: "ive just started afresh...?" over "22 of your 48 notes").
  const when = useLive(() => haligtree.whenDone(from, to), null as { notes: string[]; tasks: string[] } | null, [from, to])
  if (unloaded(tasks) || !when) return null
  const lines = selfLines(when, tasks, from, to)
  if (!lines.length) return null
  return (
    <div data-about-you className="list-out mt-10">
      {/* Its heading on the ink edge, where its neighbours’ (“Planned vs did”, “Keep or drop”) start: px-2 left it 8px short. */}
      <SectionHead chip="Patterns" title={`About you, this ${scale}`} className="mb-3 list-ink" />
      <Island>
        {lines.map((one) => (
          <p key={one.id} data-about-line={one.id} className="flex flex-col gap-0.5 px-4 py-2.5">
            <span className="text-body text-foreground">{one.line}</span>
            <span className="text-meta text-muted-foreground tabular-nums">{one.numbers}</span>
          </p>
        ))}
      </Island>
    </div>
  )
}

// --- a month's page

/**
 * A month, two fields and no numbers: its story, looking back, and the
 * intentions for next month, looking forward. ← and → step months.
 */
export function MonthPage({ onScale, start, onDay }: { onScale?: (scale: Scale) => void; start?: string; onDay?: (day: string) => void }): React.JSX.Element {
  const thisMonth = monthOf()
  // Opened on any day in a month ("2026-10-12" from a link) or the month itself: always kept as "2026-10".
  const asked = start?.slice(0, 7)
  const [month, setMonth] = useState(asked && /^\d{4}-\d{2}$/.test(asked) ? asked : thisMonth)
  useKept('focus', month, (to) => setMonth(to.slice(0, 7)), thisMonth, 'step')
  const key = `month:${month}`
  const page = usePeriod(key)
  const current = month === thisMonth
  // Come from the Year's “Name it”: once its fields are drawn, glide to the story and put the caret in it.
  const named = !!page?.fields.season
  useEffect(() => {
    if (nameAsked !== month || !page) return
    if (named) return void (nameAsked = null)
    // Its writing box is an editor laid down a frame or two after the page: looked for each frame, at most a second.
    let frames = 0
    let next = 0
    const find = (): void => {
      const field = document.querySelector<HTMLElement>(`[data-month-fields] [data-field="The month's story"]`)
      const editable = field?.querySelector<HTMLElement>('[contenteditable="true"]')
      const again = (): void => { if (++frames < 60) next = requestAnimationFrame(find); else nameAsked = null }
      if (!field || !editable) return again()
      // A page not yet on show takes no focus (lib/reads-in.tsx: it is hidden until its reads are in), so the caret is
      // asked for until it is there: on a busy Mac the page was still unseen at the first ask, the ask came to nothing
      // and the month opened with no caret (week-walk, 16 Dec: {"inView":true,"caret":false}).
      editable.focus({ preventScroll: true })
      if (!field.contains(document.activeElement)) return again()
      nameAsked = null
      field.scrollIntoView({ behavior: still() ? 'auto' : 'smooth', block: 'center' })
    }
    next = requestAnimationFrame(find)
    return () => cancelAnimationFrame(next)
  }, [month, page, named])
  // Its numbers, told back by the month's one recap, its digest (work list 303): kept off the page, which asks for none.

  const go = (by: -1 | 1 | 0): void => {
    const to = by === 0 ? thisMonth : addMonths(month, by)
    if (to === month) return
    chime('season')
    setMonth(to)
  }
  useSteps(go)
  const fields = page?.fields ?? {}
  const before = usePeriod(`month:${addMonths(month, -1)}`)
  return (
    <>
    <Page
      waiting={!page || !before}
      title="Month's page"
      lead={<PeriodSteps scale="month" onScale={onScale} atNow={current} go={go} />}
      actions={
        <span data-period-actions className="flex items-center gap-1">
          <DigestAction id={`month:${month}`} />
        </span>
      }
    >
      <div className="page-sheet mf-sections mx-auto w-full px-5 pb-16">
        <DayBanner day={`${month}-01`} seed={`month:${month}`} className="list-out"
          title={headline(fields.season) ?? monthName(month)} named={!!headline(fields.season)}
          line={[!!headline(fields.season) && dayjs(`${month}-01`).format('MMMM YYYY'), current && 'This month'].filter(Boolean).join(' · ')}
          fallback={<Masthead parts={[!!headline(fields.season) && dayjs(`${month}-01`).format('MMMM YYYY'), current && 'This month']}
            headline={headline(fields.season) ?? monthName(month)} named={!!headline(fields.season)} />} />
        {/* Both fields empty: the same two, filled in, to show the kind of thing
            that goes in them. Above the days, so it is seen without scrolling. */}
        {page && !fields.season && (
          <Example flush className="list-out mt-4" tryIt="name “The month's story” as it ends.">
            <Island>
              {([["The month's story", exampleMonth.season]] as const).map(([label, text]) => (
                <p key={label} className="flex flex-col gap-0.5 px-4 py-2.5">
                  <span className="text-control font-medium text-foreground">{label}</span>
                  <span className="text-body text-foreground">{text}</span>
                </p>
              ))}
            </Island>
          </Example>
        )}
        <div data-month-carried className="list-out mt-5 empty:hidden"><CarriedOver lines={[[`For ${monthName(month, false)} you meant to`, before?.fields.intentions ?? '']]} /></div>
        {/* The month's days, each wearing its mark: right-click one to mark it. */}
        <div className="list-out mt-5"><DayGrid key={month} calendar label={`${monthName(month)}, day by day`} days={Array.from({ length: dayjs(`${month}-01`).daysInMonth() }, (_, at) => `${month}-${String(at + 1).padStart(2, '0')}`)} onOpenDay={onDay} /></div>
        {page && (
          <div key={key} data-month-fields className={`${FIELDS} mt-6`}>
            <Field page={key} label="The month's story" long hint="Looking back: was there a story happening that you did not notice at the time?" value={fields.season ?? ''}
              placeholder="What the month was about, in a line" onSave={(text) => saveField(key, 'season', text)} />
            <Field page={key} label="Intentions for next month" long hint="They show at the top of next month's page." value={fields.intentions ?? ''}
              placeholder="What you mean to do next month" onSave={(text) => saveField(key, 'intentions', text)} />
          </div>
        )}
        {page && <AboutYou key={month} scale="month" from={`${month}-01`} to={`${addMonths(month, 1)}-01`} />}
        {page && <KeepOrDrop scale="month" period={key} page={page} />}
        <EarlierPages scale="month" current={month} onPick={(start) => setMonth(start.slice(0, 7))} />
      </div>
    </Page>
    </>
  )
}

// --- a year

/**
 * A year as its months' stories, in order: life in stages, read top
 * to bottom. Each month opens its page.
 */
export function YearPage({ start, onScale, onMonth, onDay }: { start?: string; onScale?: (scale: Scale) => void; onMonth: (month: string) => void; onDay?: (day: string) => void }): React.JSX.Element {
  const thisYear = String(dayjs().year())
  const [year, setYear] = useState(start && /^\d{4}/.test(start) ? start.slice(0, 4) : thisYear)
  useKept('focus', year, setYear, thisYear, 'step')
  const real = useLive(() => haligtree.year(year), [] as Awaited<ReturnType<typeof haligtree.year>>, [year])
  const current = year === thisYear
  const go = (by: -1 | 1 | 0): void => {
    const to = by === 0 ? thisYear : String(Number(year) + by)
    if (to === year) return
    chime('season')
    setYear(to)
  }
  useSteps(go)
  // Every month so far this year; a year gone by has all twelve.
  const last = current ? dayjs().month() + 1 : 12
  const all = Array.from({ length: last }, (_, at) => `${year}-${String(at + 1).padStart(2, '0')}`)
  // Only the person's own names: a made-up year ("The month I read Frankenstein in two nights") stood in a person's own
  // diary as if it were theirs (3 Dec pass).
  // A month's name is the one its own page wears (headline): the whole story, its lines run together, read "The month
  // of the move Boxes everywhere" under December and lay over October and November (18 Dec).
  const said = Object.fromEntries(real.map((one) => [one.month, { season: headline(one.season) ?? undefined }]))
  const named = Object.values(said).filter((one) => one.season).length
  return (
    <Page
      waiting={unloaded(real)}
      title="Year"
      lead={<PeriodSteps scale="year" onScale={onScale} atNow={current} go={go} />}
      actions={<span data-period-actions className="flex items-center gap-1"><DigestAction id={`year:${year}`} /></span>}
    >
      <div className="page-sheet mx-auto w-full px-5 pb-16">
        {/* The year's own painting, picked as the Week's and Month's are, from the same public-domain scenery (its seed
            its own, so not the picture of its first day): it was the one Journal page with none (UI pass, 3 Dec). */}
        <DayBanner day={`${year}-01-01`} seed={`year:${year}`} className="list-out" title={String(year)} line={current ? 'This year' : undefined}
          fallback={<h1 className={`${HEADLINE} text-foreground tabular-nums`}><Rolling text={year} /></h1>} />
        {/* How many months have a name, once one has: no line before then, the month you are in says "Name it" in place. */}
        {named > 0 && <p className="mt-1 text-meta text-muted-foreground"><Typed key={`${year}-${named}`} text={`${num(named)} of ${plural(all.length, 'month')} named so far.`} step={28} /></p>}
        {/* The year as a ruler, the marked days standing tall and named: right-click a day to mark it. Under its strokes each
            month is the way into its page, with the name you gave it; a list of twelve rows under it said every month
            again (the owner, 13 Dec: "mostly unjustified duplication"). */}
        {/* Its boxes on the page's box edge, pulled out of the sheet's word edge (list-out): they sat 8px further in than every other page's boxes. */}
        <div className="mt-6 list-out"><YearMarks key={year} year={year} onOpenDay={onDay} months={{ said, onOpen: (month) => (chime('season'), month === monthOf() && !said[month]?.season && (nameAsked = month), onMonth(month)) }} /></div>
        {/* The year's figures are its digest's to tell, a press away on the bar (the owner, 23 Dec: "display similar stats for
            some reason"). Here is what no digest says: your nights' answers read back, and where your notes are now. */}
        {current && <div data-year-kept className="list-out mt-10 empty:hidden"><ReadsIn className="contents"><YearOfAnswers /><NotesWent /></ReadsIn></div>}
        {/* The yearly look back: forty questions, ten at a time, answered on the year's own page. */}
        <YearQuestions key={year} year={year} />
      </div>
    </Page>
  )
}

/** Forty questions to look back on a year by, in four parts of ten: what happened, what you thought, how the days went, what comes next. */
export const YEAR_QUESTIONS: { part: 'back' | 'mind' | 'days' | 'ahead'; label: string; asks: string[] }[] = [
  { part: 'back', label: 'Looking back', asks: ['What was the best thing that happened this year?', 'What was the hardest?', 'What did you do for the first time?', 'Where did you go, and which place stayed with you?', 'Who did you grow closer to?', 'Who did you drift from?', 'What did you make that you are proud of?', 'What did you finish?', 'What did you give up on, and was it right?', 'What surprised you?'] },
  { part: 'mind', label: 'What you thought', asks: ['Which book, film or song mattered most?', 'What idea changed how you see something?', 'What did you learn that you use every week?', 'What did you change your mind about?', 'What did you keep noting down?', 'Which note would you keep if you lost the rest?', 'What question did you carry all year?', 'What did you stop believing?', 'What were you curious about and never followed?', 'What did you read that you want to read again?'] },
  { part: 'days', label: 'How the days went', asks: ['Which routine helped most?', 'Which routine did you drop?', 'How did you rest?', 'What took too much of your time?', 'What got too little of it?', 'When did you feel most like yourself?', 'What drained you?', 'What gave you energy?', 'What did you buy that was worth it?', 'How was your health, in a sentence?'] },
  { part: 'ahead', label: 'What comes next', asks: ['What one word sums up this year?', 'What would you tell yourself on the first of January?', 'What are you grateful for?', 'What do you want more of next year?', 'What do you want less of?', 'What will you start?', 'What will you stop?', 'Who do you want to see more?', 'What do you want to learn?', 'What one word do you want next year to be?'] }
]

function YearQuestions({ year }: { year: string }): React.JSX.Element | null {
  const key = `year:${year}`
  const page = usePeriod(key)
  const [part, setPart] = useState<(typeof YEAR_QUESTIONS)[number]['part']>('back')
  const parts = useSideways()
  if (!page) return null
  const fields = page.fields ?? {}
  const answered = YEAR_QUESTIONS.flatMap((one, at) => one.asks.map((_, index) => `q${at * 10 + index + 1}`)).filter((one) => fields[one]?.trim()).length
  const shown = YEAR_QUESTIONS.findIndex((one) => one.part === part)
  return (
    <section data-year-questions className="mt-10">
      {/* The Year's one part with a head: the chip's word alone, no number (ui.tsx SectionHead). */}
      <SectionHead chip="Look back" numbered={false} title="The year in forty questions" className="mb-3"
        extra={<span data-year-answered className="shrink-0 text-meta text-muted-foreground tabular-nums">{answered ? `${num(answered)} of 40 answered` : 'none answered yet'}</span>} />
      {/* In a narrow window its last part ran past the page's edge ("What comes nex"): the row slides along instead. */}
      <div ref={parts.ref} style={parts.style} className={`mb-3 flex ${parts.className}`}>
        <TabChips name="Part of the year's questions" tabs={YEAR_QUESTIONS.map((one) => ({ value: one.part, label: one.label }))} value={part} onChange={setPart} />
      </div>
      {/* One box for the part's ten, a line each, not ten boxes: forty boxes read as a form, every empty one looking
          answered (the owner, 18 Dec). A question is its own line; your words come under it as you write. */}
      <div key={part} data-year-box className={`list-out flex flex-col divide-y divide-border/60 ${WRITE_BOX.replace(' px-5 pt-3 pb-2', '')}`}>
        {YEAR_QUESTIONS[shown].asks.map((ask, index) => {
          const field = `q${shown * 10 + index + 1}`
          const label = `${shown * 10 + index + 1}. ${ask}`
          return (
            <div key={field} data-write-box data-field={label} className="flex cursor-text flex-col px-5 pt-2.5 pb-1.5" onMouseDown={writeHere}>
              <span className={`${WRITE_LABEL} mb-0`}>{label}</span>
              <PlainField journal value={fields[field] ?? ''} placeholder="A line or two" label={label} line={false} onSave={(text) => text !== (fields[field] ?? '') && saveField(key, field, text)} writes={{ table: 'period', id: key }} className="text-foreground" />
            </div>
          )
        })}
      </div>
    </section>
  )
}
