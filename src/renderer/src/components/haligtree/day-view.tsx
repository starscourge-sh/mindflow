import { useEffect, useMemo, useRef, useState } from 'react'
import { DatedThisDay } from './dated-this-day'
import { MoodRead } from './mood'
import { DaySky } from './sky'
import type { Editor } from '@tiptap/react'
import type { JSONContent } from '@tiptap/core'
import { MeetingItems } from './meeting-items'

import { HaligtreeEditor, TAGS } from '../haligtree'
import { findCaptures, findHeadings, follow } from '@/lib/capture-links'
import { dayOf, notes, type Day } from '@/lib/notes'
import { chime } from '@/lib/sound'
import { unloaded, useLive, haligtree, type DaySession, type Pin, type Settings, type Task } from '@/lib/haligtree'
import { copyLink } from './row-menu'
import { taskMenu, useTaskNow } from './tasks-view'
import { useKept } from '@/lib/nav'
import { showIn } from '@/lib/same-words'
import { FoldItem, MenuRows, Island, Page, PanelRow, POP_ISLANDS, Rolling, Tip, typing, quietly } from './ui'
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
import { SpokenThemes, speakEntry } from './spoken-entry'
import { GoalStrip } from './goals-view'
import { DaySessions } from './session-timeline'
import { DayLog } from './day-log'
import { DayAhead } from './day-ahead'
import { DayMoments } from './day-moments'
import { useSeen } from '@/lib/reads-in'
import { Versions } from './note-extras'
import { PeriodSteps, type Scale } from './periods-view'
import { dayKey, dayName, noon } from '../../../../main/dates'
import { useHere } from '@/lib/split'
import { CheckCircle2 } from '@/components/ui/icons'
import { awakeFrames, useStill } from '@/lib/motion'
import { dayPrompt } from '../../../../main/journal-words'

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
  const settings = useLive(haligtree.settings, null as Settings | null)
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
  // Written elsewhere while open (the Feed's "Use this", a Blurt, the other
  // window): with nothing of yours waiting to save, the page shows it at once.
  // `known` is the stored words this editor last matched, `sent` its own words then.
  const known = useRef<{ body: string; sent: string } | null>(null)
  const ready = (editor: Editor): void => {
    known.current = { body: JSON.stringify(data?.body ?? null), sent: JSON.stringify(editor.getJSON()) }
    setWriter(editor)
  }
  useEffect(() => {
    if (!writer || writer.isDestroyed || !data || data.day !== day || past || !known.current) return
    const body = JSON.stringify(data.body ?? null)
    if (body === known.current.body || JSON.stringify(writer.getJSON()) !== known.current.sent) return
    showIn(writer, data.body ?? '')
    known.current = { body, sent: JSON.stringify(writer.getJSON()) }
  }, [data, writer, day, past])
  const go = (to: string): void => {
    if (to === day) return
    chime('page')
    setDay(to)
  }
  // Split, only the pane in front answers keys.
  const here = useHere()
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (!here()) return
      if (typing() || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      if (event.key === 'ArrowLeft') go(shift(day, -1))
      else if (event.key === 'ArrowRight') go(shift(day, 1))
      else if (event.key === 't') go(today)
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
          <HaligtreeEditor key={`past-${past.key}`} defaultContent={(past.body as JSONContent | string | null) ?? ''} readOnly toolbar={false} handles={false} slash={false} outline={false} search={false} autofocus={false} />
        )}
        {data?.day === day && !past && (
          // The words on a sheet of their own, a shade lighter than the page, its edges the banner's: plainly the place to
          // start (the owner, 6 Dec). A click anywhere on it puts the caret in.
          <div data-day-write data-caret-room {...room.room} spellCheck={settings?.spellJournal === false ? false : undefined} onClick={(event) => void (event.target === event.currentTarget && writer && !writer.isDestroyed && writer.commands.focus('end'))}
            className="relative mt-3 min-h-24 cursor-text rounded-2xl border bg-foreground/[0.035] px-5 pt-3 pb-2 transition-colors duration-200 hover:border-foreground/20 focus-within:border-foreground/30 focus-within:bg-foreground/[0.05] [--mf-padding:0.25rem_0]">
          {room.on && <RoomFirst way={room.way} />}
          {day === today && <p data-day-caption className="mb-1 text-sm text-muted-foreground">{caption}</p>}
          {/* The caption above, and the question for the hour that types into the empty page (DayBreath). */}
          <HaligtreeEditor
            key={`${day}-${restored?.day === day ? restored.rev : 0}`}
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
            outline={false}
            autofocus={false}
            // The line you write on stays put and the page moves, whatever the switch in Settings says.
            typewriter="always"
            // The writer's line is the page's one count: no chip of the editor's own under the words.
            foot={() => null}
            onReady={ready}
            onChange={(body) => (known.current = { body: JSON.stringify(body), sent: JSON.stringify(body) }, void notes.saveDay(day, { body }))}
          />
          <CaretIn editor={writer} day={day} />
          <LivingCaret editor={writer} />
          <PageCap editor={writer} />
          <WriterLine editor={writer} day={day} spent={spent} today={day === today} />
          {day === today && <DayBreath editor={writer} day={day} />}
          {!ahead && !room.on && writer && <WaysIn write={() => room.open('write')} speak={speak} />}
          {room.on && room.way === 'speak' && <SpeakFoot />}
          {room.on && room.way === 'write' && <RoomFoot editor={writer} title={day === today ? `Today, ${named(day)}` : named(day)} spent={spent} proof live={false} reads={false} />}
          {/* Proofread when asked, for a day worth keeping; never checking as you write. */}
          <Proofread editor={writer} ask />
          {spoken?.day === day && <SpokenThemes editor={writer} words={spoken.words} onDone={() => setSpoken(null)} />}
          </div>
        )}
  </>)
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
        {<DaySessions sessions={sessions ?? []} onOpen={onOpen} menuFor={(taskId) => { const task = tasks.find((one) => one.id === taskId); return task && onOpen ? taskMenu(task, { open: () => onOpen('task', taskId), now: taskNow }) : [] }} />}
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
      {/* Today opens as a brief: the day's picture and name, a line on what
          it holds, and its tasks. The brief and the page under it share one
          centred column, so they read as one sheet; the margins either side
          hold the brief's date and time. Other days keep their strip. */}
      <div className={day === today ? 'page-sheet mx-auto w-full px-5' : undefined}>
      {/* Today: the day's name, then its writing, then what came back, then what Home kept for the moment. */}
      {day === today && <DayBrief day={day} onOpen={onOpen} between={
        <div className="pt-6">
          <h1 className="sr-only">{`Today, ${named(day)}`}</h1>
          <DayMarks key={`marks-${day}`} day={day} />
          {writing}
          {/* How the day felt, as Hal AI read the page or as you set it (mood.tsx): set apart from your words. */}
          <div className="mt-6 flex flex-col gap-2"><MoodRead day={day} /><DaySky day={day} /></div>
          {record}
          {/* After the day's record, what you wrote a week, a month and a year ago on this date (dated-this-day.tsx). */}
          <DatedThisDay day={day} onOpen={onOpen} className="mt-8" />
        </div>
      } />}
      {day === today && <GoalStrip onOpen={onOpen} className="mt-4 -mx-2" />}
      {/* The last two weeks' meetings: what was promised or asked and is still open. */}
      {day === today && <MeetingItems since={new Date(Date.now() - 14 * 86400000).toISOString()} onOpen={(type, id) => onOpen?.(type, id)} className="mt-6" />}
      {day === today && <div className="mt-4"><DayMoments onOpen={onOpen} onView={onView} /></div>}
      <div className={day === today ? 'pb-16' : 'page-narrow mx-auto w-full px-5 pt-6 pb-16'}>
        {day !== today && <DayBanner day={day} className="list-out" />}
        {/* Today, the brief says the date and its marks sit over the writing above. */}
        {day !== today && <h1 className="text-title font-semibold"><Rolling text={named(day)} by="word" /></h1>}
        {/* What the day is marked for, if anything: a chip each, to change it. */}
        {day !== today && <DayMarks key={`marks-${day}`} day={day} />}
        {day !== today && writing}
        {day !== today && !ahead && <div className="mt-6 flex flex-col gap-2"><MoodRead day={day} /><DaySky day={day} /></div>}
        {day !== today && record}
        {/* The day's events, each a tap from a note about it (today's are in the brief above). */}
        {day !== today && <DayEvents day={day} onOpen={onOpen} className="mt-8" />}
        {ahead && <DayAhead day={day} tasks={tasks} onOpen={onOpen} menuFor={(task) => (onOpen ? taskMenu(task, { open: () => onOpen('task', task.id), now: taskNow }) : [])} />}
        {/* On this day: earlier pages' words and notes dated to it (main/dated-notes.ts); today's stands under its writing. */}
        {day !== today && <DatedThisDay day={day} onOpen={onOpen} className="mt-6" />}
      </div>
      </div>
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
  const row = 'flex w-full cursor-pointer items-center gap-2 px-2 py-1.5 text-left transition-colors hover:bg-accent'
  return (
    <>
      <Popover open={open} onOpenChange={(next) => (next && chime('open'), setOpen(next))}>
        <Tip label="This day: its link, its name, looked back">
          <PopoverTrigger asChild>
            <Button variant="ghost" size="icon-sm" data-day-more aria-label="This day" className={open ? 'bg-accent text-foreground' : ''}><AliveIcon icon={DotsHorizontalIcon} size={16} /></Button>
          </PopoverTrigger>
        </Tip>
        <PopoverContent align="end" className={`w-72 gap-0 p-2 text-control ${POP_ISLANDS}`} data-day-more-menu onOpenAutoFocus={(event) => event.preventDefault()} onCloseAutoFocus={(event) => event.preventDefault()}>
          <div className="mf-panel-names">
            <Island compact title="This day">
              <button type="button" data-copy-day-link onClick={run(link)} className={row}><Link2 className="size-3.5 shrink-0 text-muted-foreground" />Copy link</button>
              <button type="button" data-name-day onClick={run(name)} className={row}><FlagTriangleRight className="size-3.5 shrink-0 text-muted-foreground" />Name this day</button>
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
function WaysIn({ write, speak }: { write: () => void; speak: () => void }): React.JSX.Element {
  // The app's own small chip (a menu row's size and text), icon first, on a hairline that sets the foot of the sheet apart
  // from the words, as a composer's tools are set apart from its field (the owner, 11 Dec: the box looked "cheap" and
  // matched no other input: a flat slab with two links at its foot).
  const way = 'flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2 text-control text-muted-foreground transition-[background-color,color,transform] duration-150 hover:bg-accent hover:text-foreground active:scale-[0.97]'
  return (
    <p data-ways-in className="mt-3 flex items-center gap-1 border-t border-foreground/10 pt-2 animate-in fade-in-0 duration-300">
      <button type="button" data-way-write className={way} onMouseDown={(event) => event.preventDefault()} onClick={write}><Maximize2 aria-hidden className="size-3.5" />Quiet room</button>
      <button type="button" data-way-speak className={way} onMouseDown={(event) => event.preventDefault()} onClick={speak}><Mic aria-hidden className="size-3.5" />Speak</button>
    </p>
  )
}

/** A letter's beat as the question types in, paced as Typed paces a line: a breath after a comma, a longer one after a stop. */
const beat = (letter: string): number => (/[?.!]/.test(letter) ? 260 : /[,;]/.test(letter) ? 140 : letter === ' ' ? 60 : 32)

/**
 * Today's empty page asks you something. Its placeholder is a question for the
 * hour (journal-words.ts: mornings ahead, evenings back), typed in letter by
 * letter, held a while, erased, and the next typed in; focused or not, for as
 * long as the page is empty. A key anywhere stops it on the whole question, and
 * it starts again only once the page is empty and quiet for 4 s. Under reduced
 * motion or Motion off: one question, still. Nothing of it runs while the
 * window is not looked at (awakeFrames). The beam that went round the old box
 * is gone with the box: the caret's slow blink is the invitation now.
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
    let nth = 0
    let question = dayPrompt(day, nth)
    if (calm) {
      ask(question)
      return () => void box.style.removeProperty('--mf-day-ph')
    }
    // The question, a step at a time: each step one letter in or out, then a rest till the next.
    let shown = ''
    let erasing = false
    let rest = 0
    let paused = true
    const typer = awakeFrames(() => {
      if (paused || editor.isDestroyed || !editor.isEmpty) return false
      let wait: number
      if (!erasing) {
        shown = question.slice(0, shown.length + 1)
        // Whole: held long enough to read twice, then it goes.
        erasing = shown.length === question.length
        wait = erasing ? 7000 : beat(shown.at(-1)!)
      } else if (shown.length) {
        shown = shown.slice(0, -1)
        wait = shown.length ? 14 : 600
      } else {
        erasing = false
        question = dayPrompt(day, ++nth)
        shown = question.slice(0, 1)
        wait = beat(shown)
      }
      ask(shown)
      clearTimeout(rest)
      rest = window.setTimeout(typer.again, wait)
      return false
    })
    ask('')
    // A beat after the page shows, never with its first paint.
    const begin = window.setTimeout(() => ((paused = false), typer.again()), 700)
    let quiet = 0
    const onKey = (): void => {
      // The question stops whole, and waits for an empty page and a quiet moment.
      paused = true
      clearTimeout(rest)
      ask(question)
      clearTimeout(quiet)
      quiet = window.setTimeout(function back() {
        if (editor.isDestroyed) return
        if (!editor.isEmpty) return void (quiet = window.setTimeout(back, 4000))
        paused = false
        shown = question
        erasing = true
        rest = window.setTimeout(typer.again, 3000)
      }, 4000)
    }
    window.addEventListener('keydown', onKey, true)
    return () => {
      typer.stop()
      ;[begin, rest, quiet].forEach(clearTimeout)
      window.removeEventListener('keydown', onKey, true)
      box.style.removeProperty('--mf-day-ph')
    }
  }, [seen, editor, dom, day, calm])
  return null
}
