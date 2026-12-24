import { useEffect, useMemo, useRef, useState } from 'react'
import { DatedThisDay } from './dated-this-day'
import { MoodRead } from './mood'
import { DaySky } from './sky'
import type { Editor } from '@tiptap/react'
import type { JSONContent } from '@tiptap/core'
import { MeetingItems } from './meeting-items'

import { HaligtreeEditor, TAGS } from '../haligtree'
import { PastNote } from './past-note'
import { findCaptures, findHeadings, follow } from '@/lib/capture-links'
import { isKey } from '@/lib/keys'
import { dayOf, notes, type Day } from '@/lib/notes'
import { chime } from '@/lib/sound'
import { useBookBegan } from '@/lib/books'
import { unloaded, useLive, haligtree, type DaySession, type Pin, type Task } from '@/lib/haligtree'
import { copyLink } from './row-menu'
import { taskMenu, useTaskNow } from './tasks-view'
import { useKept } from '@/lib/nav'
import { useSameWords } from '@/lib/same-words'
import { FoldItem, MenuRows, Island, Page, PanelAction, PanelRow, POP_ISLANDS, Rolling, Tip, typing, quietly, WRITE_BOX, WRITE_LABEL } from './ui'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Switch } from '@/components/ui/switch'
import { Button } from '@/components/ui/button'
import DotsHorizontalIcon from '@/components/ui/dots-horizontal-icon'
import { AliveIcon } from '@/components/ui/alive-icon'
import { DayBanner } from './scenery'
import { DayBrief } from './day-brief'
import { DayEvents } from './calendar-events'
import { LivingCaret, PageCap, WriterLine, dayCaption, useWritingQuiet } from './day-writing'
import { domOf, useEditorDom } from '@/lib/editor-dom'
import { RoomFirst, RoomFoot, SpeakFoot, useWritingRoom } from './writing-room'
import { Proofread } from './proofread'
import { useWritingSound } from './writing-sound'
import { DayMarks } from './milestones'
import { markDay } from '@/lib/milestones'
import { FlagTriangleRight, Link2, Maximize2, Mic } from 'lucide-react'
import { SpokenThemes, WAY, speakEntry } from './spoken-entry'
import { GoalStrip } from './goals-view'
import { DaySessions } from './session-timeline'
import { DayLog } from './day-log'
import { DayAhead } from './day-ahead'
import { DayMoments } from './day-moments'
import { useSeen } from '@/lib/reads-in'
import { Versions } from './note-extras'
import { PeriodSteps, warmWeek, type Scale } from './periods-view'
import { dayKey, dayName, noon } from '../../../../main/dates'
import { useHere } from '@/lib/split'
import { CheckCircle2 } from '@/components/ui/icons'
import { awakeFrames, useStill } from '@/lib/motion'
import { dayPrompt } from '../../../../main/journal-words'
import { JournalQuestions } from './journal'

/** A day's date, as you would say it: "Monday 5 October". */
const named = (day: string): string => dayName(noon(day))
/** What a link to a day says: its name, as its page says it. */
export const dayLinkName = named
const shift = (day: string, by: number): string => dayKey(noon(day).add(by, 'day'))

/**
 * A page a day, the "Journal" row: somewhere to write about the day on top,
 * the words on the page itself with the caret in them, then today's tasks under it,
 * then what the day held, written down by the app, not by you. Home folded
 * into it: what still matters from there sits at its foot (day-moments.tsx).
 * The page exists only once you write in it (or tick it reviewed); every day
 * still shows what happened. ← and → step through the days.
 */
export function DayView({ onOpen, start, onScale, onView }: {
  onOpen?: (type: string, id: string) => void
  /** A page by name, from the cards at the foot of today's page. */
  onView?: (id: string, focus?: string) => void
  /** The day to open on, from a link to its page; today if not given. */
  start?: string
  onScale?: (scale: Scale) => void
}): React.JSX.Element {
  const valid = (to?: string): string => (to && /^\d{4}-\d{2}-\d{2}$/.test(to) ? to : dayOf())
  const [day, setDay] = useState(valid(start))
  const began = useBookBegan()
  // The day on show is kept in the step, so Back finds the day you left.
  useKept('focus', day, (to) => setDay(valid(to)), dayOf(), 'step')
  // Only this day's answer: on a quick ← or → the day before's lists, counts
  // and Reviewed would otherwise sit under this day's name for a moment.
  const read = useLive(() => notes.day(day), null as Day | null, [day])
  // The focus sessions that ended this day: a day with only a session (a bare one started first thing) is not empty.
  const sessions = useLive(() => haligtree.daySessions(day), null as DaySession[] | null, [day])
  // A row's right click: a task's menu as on Today, a note's as in the sidebar.
  const tasks = useLive(haligtree.tasks, [] as Task[])
  const pins = useLive(haligtree.pins, [] as Pin[])
  const taskNow = useTaskNow()
  // Each task's length, so every list on the page says its time as Tasks does (“40 min of 1 h”): one lookup, not a search a row.
  const lengths = useMemo(() => new Map(tasks.map((one) => [one.id, one.estimate])), [tasks])
  const data = read?.day === day ? read : null
  const today = dayOf()
  // The caption for the hour the page opened in: it never changes under your words.
  const caption = useMemo(() => dayCaption(), [day])
  // A day still to come: what is planned for it, not what it held.
  const ahead = day > today
  // The row a thought is being written under: one at a time, by its section,
  // since the same note can be both captured and dealt with in a day.
  // An earlier version shown in place of the page; and the words read again
  // after one is restored, with a new key so the editor opens on them.
  const [past, setPast] = useState<{ body: unknown; key: string } | null>(null)
  const [restored, setRestored] = useState<{ day: string; body: unknown; rev: number } | null>(null)
  // The day's writing, once its editor is made: the caret goes in it as the page shows (CaretIn).
  const [writer, setWriter] = useState<Editor | null>(null)
  // The rest of the page steps back while you write; the time spent writing today.
  const spent = useWritingQuiet(writer, day)
  // The quiet room: these words over the whole window (⇧⌘↵, Esc leaves); "Speak" comes into it to speak instead.
  const room = useWritingRoom(writer)
  useWritingSound(writer, day === today || room.on, room.on)
  // Saved as every editor of writing is (lib/same-words.ts): each save says the words it was made from, so the same
  // day open in the other window or pane is never written over; written elsewhere while open (the Feed's "Use this",
  // a Blurt, the other window), with nothing of yours waiting to save, the page shows it at once.
  const words = useSameWords('day', data?.day === day ? day : undefined, restored?.day === day ? restored.body : data?.body ?? null,
    (at, typed, wordsBase) => notes.saveDay(at, { words: typed, wordsBase }))
  const ready = (editor: Editor): void => {
    words.ready(editor)
    setWriter(editor)
  }
  const go = (to: string): void => {
    if (to === day) return
    chime('page')
    setDay(to)
  }
  // The next step from a day is often its week: what its page waits on is read in the page's spare time, so pressed
  // “Week” it is drawn at once, never unseen for its reads or behind the orb (the owner, 13 Dec).
  useEffect(() => {
    const id = window.requestIdleCallback(() => warmWeek(day), { timeout: 3000 })
    return () => window.cancelIdleCallback(id)
  }, [day])
  // Split, only the pane in front answers keys.
  const here = useHere()
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (!here()) return
      if (typing() || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      if (event.key === 'ArrowLeft') go(shift(day, -1))
      else if (event.key === 'ArrowRight') go(shift(day, 1))
      else if (isKey(event, 'T')) go(today)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  // A spoken entry: its words, while their themes are offered (spoken-entry.tsx).
  const [spoken, setSpoken] = useState<{ day: string; words: string } | null>(null)
  const speak = (): void => void (writer && !room.on && speakEntry(writer, () => room.open('speak'), (words) => setSpoken({ day, words })))
  const tick = (): void => {
    const on = !data?.reviewed
    chime(on ? 'done' : 'off')
    void notes.saveDay(day, { reviewed: on }).then(() =>
      quietly(() => void notes.saveDay(day, { reviewed: !on })))
  }
  const writing = (<>
        {/* Only once this day's words are in: a page that opened on the day
            before's would save them here. */}
        {data?.day === day && (
          // Opened from the clock beside the day's arrows in the bar (the page's history beside its date): here only its
          // stepper shows while you look back. Its button alone on a row of its own, over an empty band, read as left
          // behind (UI pass, 3 Dec).
          <div className="mt-2 flex justify-end empty:hidden">
            <Versions table="day" id={`day:${day}`} trigger={() => null} onShow={(body, key) => setPast(body === null ? null : { body, key: key ?? '' })}
              onRestored={() => void notes.day(day).then((fresh) => setRestored((was) => ({ day, body: fresh.body, rev: (was?.rev ?? 0) + 1 })))} />
          </div>
        )}
        {data?.day === day && past && (
          // On the same sheet, under the same caption: only the words are the older ones.
          <div className={`list-out mt-3 min-h-24 ${WRITE_BOX} !cursor-auto [--mf-padding:0.25rem_1.25rem]`}>
            {day === today && <p className={WRITE_LABEL}>{caption}</p>}
            <PastNote past={past} kind="day" powers={{ host: window.api, tokens: TAGS, toolbar: false }} />
          </div>
        )}
        {data?.day === day && !past && (
          // The words on a sheet of their own, a shade lighter than the page, its edges the banner's: plainly the place to
          // start (the owner, 6 Dec). A click anywhere on it puts the caret in.
          <div data-day-write data-caret-room {...room.room} onClick={(event) => void (event.target === event.currentTarget && writer && !writer.isDestroyed && writer.commands.focus('end'))}
            data-write-box className={`list-out mt-3 min-h-24 ${WRITE_BOX} [--mf-padding:0.25rem_1.25rem]`}>
          {room.on && <RoomFirst way={room.way} />}
          {day === today && <p data-day-caption className={WRITE_LABEL}>{caption}</p>}
          {/* The caption above, and the question for the hour that types into the empty page (DayBreath). */}
          <HaligtreeEditor
            key={`${day}-${restored?.day === day ? restored.rev : 0}`}
            // A journal's page (lib/editor-kinds.ts): no line numbers or rail; the line you write on stays put and the
            // page moves, whatever the switch in Settings says; the writer's line is the page's one count, so nothing at
            // its foot.
            kind="day"
            host={window.api}
            tokens={TAGS}
            placeholder={ahead ? 'Notes for this day: what you mean to do, who you will see' : day === today ? 'Write about today: what happened, what is on your mind' : 'How did the day go?'}
            // Formatting on a selection only, as in every other page: a bar of its
            // own would sit over the first line.
            toolbar={{ fixed: false }}
            documentId={`day-${day}`}
            defaultContent={((restored?.day === day ? restored.body : data.body) as JSONContent | string | null) ?? ''}
            findNotes={findCaptures}
            findHeadings={findHeadings}
            onOpenNote={(link, heading) => onOpen && follow(link, onOpen, heading)}
            onTokenClick={(token) => token.name === 'tag' && onOpen?.('tag', token.value)}
            autofocus={false}
            onReady={ready}
            onChange={(body, editor) => words.save(body, editor)}
          />
          <CaretIn editor={writer} day={day} />
          <LivingCaret editor={writer} />
          <PageCap editor={writer} />
          <WriterLine editor={writer} day={day} spent={spent} today={day === today} />
          {day === today && <DayBreath editor={writer} day={day} />}
          {!ahead && !room.on && writer && <WaysIn editor={writer} write={() => room.open('write')} speak={speak} />}
          {room.on && room.way === 'speak' && <SpeakFoot />}
          {room.on && room.way === 'write' && <RoomFoot editor={writer} title={day === today ? `Today, ${named(day)}` : named(day)} spent={spent} proof live={false} reads={false} />}
          {/* Proofread when asked, for a day worth keeping; never checking as you write. */}
          <Proofread editor={writer} ask />
          {spoken?.day === day && <SpokenThemes editor={writer} words={spoken.words} onDone={() => setSpoken(null)} />}
          </div>
        )}
  </>)
  // What was answered as the day was closed, under its writing: the day's own words too.
  const answers = !ahead && <div data-day-answers className="mt-6 grid gap-4 empty:hidden"><JournalQuestions given day={day} heading="text-control font-medium text-foreground" /></div>
  // The day's record, straight after its writing (the owner, 6 Dec: no gap between your page and "The day, hour by
  // hour"): the time log, then what was captured, settled, studied and done, then the focus sessions. Not for a day to come.
  const record = !ahead && (
      <div data-day-record className="[--mf-padding:0.5rem_0]">
        {/* The day as a time log: everything caught, dealt with, studied, done or dated, each at its time. */}
        {/* The one list of the day: the Captured, Resolved, Studied and Done lists under it held the same rows again (the
            owner, 6 Dec: "whats this still for?"). */}
        {/* Today, only your writing: you were there (the owner, 6 Dec). A past day keeps what happened, folded shut. */}
        {day !== today && <DayLog day={day} given={data} onOpen={onOpen} lengths={lengths} title="What happened" shut className="mt-6" />}
        {/* The focus sessions that ended this day, each with the timeline of what was logged in it. */}
        <DaySessions sessions={sessions ?? []} onOpen={onOpen} menuFor={(taskId) => { const task = tasks.find((one) => one.id === taskId); return task && onOpen ? taskMenu(task, { open: () => onOpen('task', taskId), now: taskNow }) : [] }} />
      </div>
  )
  return (
    <Page
      // The day's notes, its tasks and pins, and every part of the brief: drawn once all are in.
      waiting={!data || unloaded(tasks) || unloaded(pins)}
      title="Journal"
      // Day · Week · Month · Year, ← →, Today: in the same spot on all four pages (PeriodSteps); the day's own actions on the right.
      lead={
        <span className="flex items-center gap-1">
          <PeriodSteps scale="day" onScale={onScale} atNow={day === today} go={(by) => go(by === 0 ? today : shift(day, by))} />
        </span>
      }
      // The bar holds only the day's arrows and Today (lead), and one ⋯ for the day's own small acts (the owner, 6 Dec: "too
      // busy"), in the place and the make of the Week page's ⋯. The quiet room and speaking are reached where you write,
      // under the page (WaysIn), and by ⇧⌘↵.
      actions={
        <span data-period-actions className="flex items-center gap-1">
          <DayMore day={day} reviewed={!!data?.reviewed} ahead={ahead} onTick={tick} />
        </span>
      }
    >
      {/* Today opens as a brief: the day's picture and name, its writing, what came back, then what Home kept for the
          moment, in one centred column, so they read as one sheet. Other days: their banner, name and weather, their
          writing, and what they held. */}
      {day === today ? (
        <div className="page-sheet mx-auto w-full px-5 pb-16">
          <DayBrief day={day} onOpen={onOpen} between={
            <div className="pt-6">
              <h1 className="sr-only">{`Today, ${named(day)}`}</h1>
              <DayMarks key={`marks-${day}`} day={day} />
              {writing}
              {/* How the day felt, as Hal AI read the page or as you set it (mood.tsx): set apart from your words. */}
              <div className="mt-6 flex flex-col gap-2"><MoodRead day={day} /><DaySky day={day} part="place" /></div>
              {answers}
              {record}
              {/* After the day's record, what you wrote a week, a month and a year ago on this date (dated-this-day.tsx). */}
              <DatedThisDay day={day} onOpen={onOpen} className="mt-8" />
            </div>
          } />
          <GoalStrip onOpen={onOpen} className="mt-4 -mx-2" />
          {/* The last two weeks' meetings: what was promised or asked and is still open. */}
          <MeetingItems since={new Date(Date.now() - 14 * 86400000).toISOString()} onOpen={(type, id) => onOpen?.(type, id)} className="mt-6" />
          <div className="mt-4"><DayMoments onOpen={onOpen} onView={onView} /></div>
        </div>
      ) : (
        // The same column as today's sheet: a narrower one here made the page shrink as you stepped from today to
        // another day (the owner, 16 Dec: "why does the page width shrink?").
        <div className="page-sheet mx-auto w-full px-5 pb-16">
          <DayBanner day={day} className="list-out" />
          <h1 className="text-title font-semibold"><Rolling text={named(day)} by="word" /></h1>
          {/* The day's weather as the name's subtext, as it stands under Today's name in its banner. */}
          {began === day ? <p data-day-first className="mt-1 text-body text-(--mf-muted-strong)">Your book’s first day</p> : <DaySky day={day} part="sky" className="mt-1 text-body text-(--mf-muted-strong)" />}
          {/* What the day is marked for, if anything: a chip each, to change it. */}
          <DayMarks key={`marks-${day}`} day={day} />
          {writing}
          {!ahead && <div className="mt-6 flex flex-col gap-2"><MoodRead day={day} /><DaySky day={day} part="place" /></div>}
          {answers}
          {record}
          {/* The day's events, each a tap from a note about it (today's are in the brief). */}
          <DayEvents day={day} onOpen={onOpen} className="mt-8" />
          {ahead && <DayAhead day={day} tasks={tasks} onOpen={onOpen} menuFor={(task) => (onOpen ? taskMenu(task, { open: () => onOpen('task', task.id), now: taskNow }) : [])} />}
          {/* On this day: earlier pages' words and notes dated to it (main/dated-notes.ts). */}
          <DatedThisDay day={day} onOpen={onOpen} className="mt-6" />
        </div>
      )}
    </Page>
  )
}

/**
 * The day's ⋯: a link to the day, its name, and the tick for having looked back over it. Made as the Week page's ⋯ is
 * (periods-view.tsx WeekShow): a popover of islands, and the same rows behind the page's own ⋯ in a narrow pane.
 */
function DayMore({ day, reviewed, ahead, onTick }: { day: string; reviewed: boolean; ahead: boolean; onTick: () => void }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const run = (act: () => void) => (): void => (setOpen(false), act())
  const link = (): void => copyLink(`day:${day}`, named(day))
  const name = (): void => void markDay(day)
  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <Tip label="More for this day">
          <PopoverTrigger asChild>
            <Button variant="ghost" size="icon-sm" data-day-more aria-label="More for this day" className={open ? 'bg-accent text-foreground' : ''}><AliveIcon icon={DotsHorizontalIcon} size={16} /></Button>
          </PopoverTrigger>
        </Tip>
        <PopoverContent align="end" className={`w-72 gap-0 p-2 text-control ${POP_ISLANDS}`} data-day-more-menu onOpenAutoFocus={(event) => event.preventDefault()} onCloseAutoFocus={(event) => event.preventDefault()}>
          <div className="mf-panel-names">
            <Island compact title="This day">
              <PanelAction data-copy-day-link icon={Link2} label="Copy link" onClick={run(link)} />
              <PanelAction data-name-day icon={FlagTriangleRight} label="Name this day" onClick={run(name)} />
              {/* A switch, as the Week's rows are: on once you have looked back over the day; greyed on a day still to come. */}
              <PanelRow label="Looked back" data-looked-back>
                <Switch checked={reviewed} disabled={ahead} onCheckedChange={onTick} aria-label="Looked back" className="justify-self-end" />
              </PanelRow>
            </Island>
          </div>
        </PopoverContent>
      </Popover>
      <MenuRows>
        <FoldItem icon={Link2} label="Copy link" onSelect={link} />
        <FoldItem icon={FlagTriangleRight} label="Name this day" onSelect={name} />
      </MenuRows>
      <MenuRows group="done"><FoldItem icon={CheckCircle2} label="Looked back" on={reviewed} disabled={ahead} onSelect={onTick} /></MenuRows>
    </>
  )
}


/**
 * The caret in the day's writing once its page is on show, so you can just
 * start typing: once for each day opened, and never while you are typing
 * somewhere else (a search, a field). A button just clicked (the sidebar's
 * row) hands its keys over.
 */
function CaretIn({ editor, day }: { editor: Editor | null; day: string }): null {
  const seen = useSeen()
  const placed = useRef('')
  useEffect(() => {
    if (!seen || !editor || editor.isDestroyed || placed.current === day) return
    const frame = requestAnimationFrame(() => {
      // The day before's editor, already taken down as this day's comes in: wait for this day's.
      if (!domOf(editor)?.isConnected) return
      placed.current = day
      const held = document.activeElement
      if (held?.matches('input, textarea, select, [contenteditable="true"]') && !held.closest('[data-day-write]')) return
      editor.commands.focus('end', { scrollIntoView: false })
    })
    return () => cancelAnimationFrame(frame)
  }, [seen, editor, day])
  return null
}

/**
 * Under the page, the two other ways in, as part of the page: the quiet room to write in, or speaking instead. In the
 * page's own quiet type, where you write. The page's only way to either with the mouse (the owner, 6 Dec: "Speak" and
 * "Quiet room" left the bar, so they are said once), so it stays under the words once there are some, and stays lit
 * while you write, as "Quiet room" in the bar did (the user, 20 Nov 2026: a faded way in took a click to bring back).
 */
function WaysIn({ editor, write, speak }: { editor: Editor; write: () => void; speak: () => void }): React.JSX.Element {
  // Writing alone, they step out while you type and come back as the pointer really moves, as the room's foot does
  // (writing-room.tsx RoomFoot); a key that reaches them shows them too (main.css, data-ways-hushed). Read only then.
  const [hushed, setHushed] = useState(false)
  const dom = useEditorDom(editor)
  useEffect(() => {
    if (!dom) return
    let from: { x: number; y: number } | null = null
    const typed = (event: KeyboardEvent): void => void (!event.metaKey && !event.ctrlKey && event.key.length === 1 && ((from = null), setHushed(true)))
    const moved = (event: PointerEvent): void => {
      from ??= { x: event.clientX, y: event.clientY }
      if (Math.hypot(event.clientX - from.x, event.clientY - from.y) >= 8) setHushed(false)
    }
    dom.addEventListener('keydown', typed)
    window.addEventListener('pointermove', moved)
    return () => (dom.removeEventListener('keydown', typed), window.removeEventListener('pointermove', moved))
  }, [dom])
  // The app's own small chip (a menu row's size and text), icon first, on a hairline that sets the foot of the sheet apart
  // from the words, as a composer's tools are set apart from its field (the owner, 11 Dec: the box looked "cheap" and
  // matched no other input: a flat slab with two links at its foot).
  const way = WAY
  return (
    <p data-ways-in data-ways-hushed={hushed || undefined} className="mt-3 flex items-center gap-1 border-t border-foreground/10 pt-2 animate-in fade-in-0 duration-300">
      <button type="button" data-way-write className={way} onMouseDown={(event) => event.preventDefault()} onClick={write}><Maximize2 aria-hidden className="size-3.5" />Quiet room</button>
      <button type="button" data-way-speak className={way} onMouseDown={(event) => event.preventDefault()} onClick={speak}><Mic aria-hidden className="size-3.5" />Speak</button>
    </p>
  )
}

/** A letter's beat as the question types in, paced as Typed paces a line: a breath after a comma, a longer one after a stop. */
const beat = (letter: string): number => (/[?.!]/.test(letter) ? 260 : /[,;]/.test(letter) ? 140 : letter === ' ' ? 60 : 32)

/** Visits to today's page since the window opened: each visit asks the next question, a reload the first again. */
let visits = 0

/**
 * Today's empty page asks you something. Its placeholder is a question for the
 * hour (journal-words.ts: mornings ahead, evenings back), typed in letter by
 * letter once as the page shows, then held still: one question a visit, the next
 * visit the next one. It used to be erased and the next typed in every few
 * seconds, four in a minute, while the person might be about to write (13 Dec
 * frames). A key anywhere sets it whole. Under reduced motion or Motion off: the
 * question, still. Nothing of it runs while the window is not looked at
 * (awakeFrames). The caret's slow blink is the invitation.
 */
function DayBreath({ editor, day }: { editor: Editor | null; day: string }): null {
  const seen = useSeen()
  const calm = useStill()
  const dom = useEditorDom(editor)
  useEffect(() => {
    if (!seen || !editor || !dom) return
    const box = dom.closest<HTMLElement>('[data-day-write]')
    if (!box) return
    const ask = (text: string): void => box.style.setProperty('--mf-day-ph', JSON.stringify(text))
    const question = dayPrompt(day, visits++)
    if (calm) {
      ask(question)
      return () => void box.style.removeProperty('--mf-day-ph')
    }
    // The question, a letter at a time, then a rest till the next; whole, it stays.
    let shown = ''
    let rest = 0
    let paused = true
    const typer = awakeFrames(() => {
      if (paused || editor.isDestroyed || !editor.isEmpty || shown.length === question.length) return false
      shown = question.slice(0, shown.length + 1)
      ask(shown)
      clearTimeout(rest)
      if (shown.length < question.length) rest = window.setTimeout(typer.again, beat(shown.at(-1)!))
      return false
    })
    ask('')
    // A beat after the page shows, never with its first paint.
    const begin = window.setTimeout(() => ((paused = false), typer.again()), 700)
    // A key before it is whole: the question is there whole at once, and stays.
    const onKey = (): void => {
      paused = true
      clearTimeout(rest)
      shown = question
      ask(question)
    }
    window.addEventListener('keydown', onKey, true)
    return () => {
      typer.stop()
      ;[begin, rest].forEach(clearTimeout)
      window.removeEventListener('keydown', onKey, true)
      box.style.removeProperty('--mf-day-ph')
    }
  }, [seen, editor, dom, day, calm])
  return null
}
