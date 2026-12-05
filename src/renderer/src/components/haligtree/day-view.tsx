import { useEffect, useMemo, useRef, useState } from 'react'
import { DatedThisDay } from './dated-this-day'
import type { Editor } from '@tiptap/react'
import type { JSONContent } from '@tiptap/core'
import { MeetingItems } from './meeting-items'

import { HaligtreeEditor, TAGS } from '../haligtree'
import { CAPTURE_TYPES } from '../capture-kinds/capture-kind-picker'
import { Button } from '@/components/ui/button'
import { findCaptures, findHeadings, follow, statusSaid } from '@/lib/capture-links'
import { dayOf, notes, type Day, type DayEntry } from '@/lib/notes'
import { chime } from '@/lib/sound'
import { unloaded, useLive, haligtree, type DaySession, type Pin, type Settings, type Task } from '@/lib/haligtree'
import { RowMenu, copyLink } from './row-menu'
import { taskMenu, useTaskNow } from './tasks-view'
import { sideMenu, useFullMenu } from './side-menu'
import { exampleDay } from '@/lib/examples'
import { Example } from './example'
import { useKept } from '@/lib/nav'
import { showIn } from '@/lib/same-words'
import { FoldItem, MenuRows, Island, Page, Rolling, Tags, Tip, typing, quietly } from './ui'
import { PICKED_MARK, usePickMixed } from './pick-mixed'
import { itemName } from '@/lib/tasks'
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
import { GlossButton, GlossLine } from './gloss-line'
import { DaySessions } from './session-timeline'
import { DayLog } from './day-log'
import { DayAhead } from './day-ahead'
import { DOT_IN_ROOM, SessionDot, TaskSpent, useTaskTime } from './task-time'
import { DayMoments } from './day-moments'
import { useSeen } from '@/lib/reads-in'
import { Versions } from './note-extras'
import { PeriodSteps, type Scale } from './periods-view'
import { MORE_STEP, ShowMore } from './show-more'
import { dayKey, dayName, noon } from '../../../../main/dates'
import { AliveIcon } from '@/components/ui/alive-icon'
import ClockIcon from '@/components/ui/clock-icon'
import CheckedIcon from '@/components/ui/checked-icon'
import { useHere } from '@/lib/split'
import { Brain, CheckCircle2, Gem, Inbox, ListTodo } from '@/components/ui/icons'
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
  const fullMenu = useFullMenu()
  const taskNow = useTaskNow()
  // The time on the day's tasks and the session running on one, for every list of what the day held (task-time.tsx).
  const taskTime = useTaskTime()
  // Each task's length, so every list on the page says its time as Tasks does (“40 min of 1 h”): one lookup, not a search a row.
  const lengths = useMemo(() => new Map(tasks.map((one) => [one.id, one.estimate])), [tasks])
  const data = read?.day === day ? read : null
  const today = dayOf()
  // A day still to come: what is planned for it, not what it held.
  const ahead = day > today
  // The row a thought is being written under: one at a time, by its section,
  // since the same note can be both captured and dealt with in a day.
  const [glossing, setGlossing] = useState<string | null>(null)
  // An earlier version shown in place of the page; and the words read again
  // after one is restored, with a new key so the editor opens on them.
  const [past, setPast] = useState<{ body: unknown; key: string } | null>(null)
  const [restored, setRestored] = useState<{ day: string; body: unknown; rev: number } | null>(null)
  // The tasks today's brief lists, done or not: the Done list below leaves them to it.
  const [listed, setListed] = useState<string[]>([])
  // The day's writing, once its editor is made: the caret goes in it as the page shows (CaretIn).
  const [writer, setWriter] = useState<Editor | null>(null)
  // The caption for the hour the page opened in: it never changes under your words.
  const caption = useMemo(() => dayCaption(), [day])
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
  // A first day with nothing in it: what the page gathers, shown with a made-up day under your own words.
  const example = !!data && data.day === day && day === today && !data.exists && !data.captured.length && !data.resolved.length && !data.studied.length && !data.done.length && sessions?.length === 0
  const held = example ? exampleDay(day) : data
  const sections: [string, typeof Inbox, DayEntry[]][] = held
    // One caught and settled the same day stands once, under "Resolved": it stood under both, struck through in one (UI pass, 3 Dec).
    ? [['Captured', Inbox, held.captured.filter((entry) => !held.resolved.some((one) => one.id === entry.id && one.type === entry.type))], ['Resolved', CheckCircle2, held.resolved], ['Studied', Brain, held.studied],
      ['Done', ListTodo, day === today ? held.done.filter((entry) => !(entry.type === 'task' && listed.includes(entry.id))) : held.done]]
    : []
  // A day's long lists open at their first 50 rows, "Show more" bringing the next lot: a day of 5,000 notes drew every
  // row (each with its menu worked out) before the page showed, and its tasks took 40 seconds to appear (qa/day-scale.mjs).
  const [shownOf, setShownOf] = useState<Record<string, number>>({})
  useEffect(() => setShownOf({}), [day])
  // Every row on the page picks as every list does: ⇧- or ⌘-click, x, ⌘A, ⌫ to the Bin with Undo, Esc.
  const several = usePickMixed(example || ahead ? [] : sections.flatMap(([, , list]) => list).map((entry) => ({ type: entry.type, id: entry.id, title: entry.title, private: entry.private, status: entry.status })), { here })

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
          // The words on the page itself, no box: today a still caption over them for the hour, a click anywhere under them puts the caret in.
          <div data-day-write data-caret-room {...room.room} spellCheck={settings?.spellJournal === false ? false : undefined} onClick={(event) => void (event.target === event.currentTarget && writer && !writer.isDestroyed && writer.commands.focus('end'))}
            className="relative mt-2 min-h-36 cursor-text [--mf-padding:0.25rem_0]">
          {room.on && <RoomFirst way={room.way} />}
          {day === today && <p data-day-caption className="mb-1 text-sm text-muted-foreground">{caption}</p>}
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
          {!ahead && !room.on && <WaysIn editor={writer} write={() => room.open('write')} speak={speak} />}
          {room.on && room.way === 'speak' && <SpeakFoot />}
          {room.on && room.way === 'write' && <RoomFoot editor={writer} title={day === today ? `Today, ${named(day)}` : named(day)} spent={spent} proof live={false} />}
          {/* Proofread when asked, for a day worth keeping; never checking as you write. */}
          <Proofread editor={writer} ask />
          {spoken?.day === day && <SpokenThemes editor={writer} words={spoken.words} onDone={() => setSpoken(null)} />}
          </div>
        )}
  </>)
  return (
    <Page
      // The day's notes, its tasks and pins, and every part of the brief: drawn once all are in.
      waiting={!data || unloaded(tasks) || unloaded(pins)}
      title="Journal"
      // Day · Week · Month · Year, ← →, Today: in the same spot on all four pages (PeriodSteps); the day's own actions on the right.
      lead={
        <span className="flex items-center gap-1">
          <PeriodSteps scale="day" onScale={onScale} atNow={day === today} go={(by) => go(by === 0 ? today : shift(day, by))} />
          <Tip label="Earlier versions of this day's page">
            <Button data-day-versions variant="ghost" size="icon-sm" aria-label="Versions" disabled={data?.day !== day} onClick={() => window.dispatchEvent(new CustomEvent('haligtree:versions', { detail: `day:${day}` }))}><AliveIcon icon={ClockIcon} size={14} /></Button>
          </Tip>
        </span>
      }
      actions={
        <span data-period-actions className="flex items-center gap-1">
          {/* Always here and one width, greyed on a day still to come, so the bar never moves between days. */}
          <Tip label={ahead ? 'A day still to come: speak about it once it has been' : 'Say it, and your words are written on the page as you speak, in a quiet room of their own. On this Mac'}>
            <Button data-speak-entry variant="ghost" size="sm" disabled={!writer || ahead} onClick={speak}><Mic className="size-3.5" /> Speak</Button>
          </Tip>
          <Tip label="Write with nothing else on screen: only your words, over the whole window  ⇧⌘↵">
            <Button data-room-open data-day-keep variant="ghost" size="sm" disabled={!writer} onClick={room.toggle}><Maximize2 className="size-3.5" /> Quiet room</Button>
          </Tip>
          {/* The two small acts as icons with their tips, so the bar reads as three words, not five (3 Dec pass: "Name"
              alone said nothing of what it names). */}
          <Tip label="Copy a link to this day, to paste into any note">
            <Button data-copy-day-link variant="ghost" size="icon-sm" aria-label="Copy link to this day" onClick={() => copyLink(`day:${day}`, named(day))}><Link2 className="size-3.5" /></Button>
          </Tip>
          <Tip label="Name this day: what it is for, like Exam or Launch">
            <Button data-name-day variant="ghost" size="icon-sm" aria-label="Name this day" onClick={() => void markDay(day)}><FlagTriangleRight className="size-3.5" /></Button>
          </Tip>
          {/* Always here and one width, whichever it says; greyed on a day still to come. */}
          <Tip label={ahead ? 'A day still to come: look back once it has been' : data?.reviewed ? 'You looked back over this day. Click to take the tick off' : 'Tick once you have looked back over this day'}>
          <Button data-looked-back variant={data?.reviewed ? 'secondary' : 'ghost'} size="sm" disabled={ahead} aria-pressed={!!data?.reviewed} onClick={tick}>
            <AliveIcon icon={CheckedIcon} size={14} />
            <span className="grid [&>*]:col-start-1 [&>*]:row-start-1">
              <span aria-hidden className="invisible">Mark looked back</span>
              <Rolling text={data?.reviewed ? 'Looked back' : 'Mark looked back'} by="word" />
            </span>
          </Button>
          </Tip>
          <MenuRows>
            <FoldItem icon={Mic} label="Speak" disabled={!writer || ahead} onSelect={speak} />
            <FoldItem icon={Maximize2} label="Quiet room" keys="⇧⌘↵" disabled={!writer} onSelect={room.toggle} />
            <FoldItem icon={Link2} label="Copy link" onSelect={() => copyLink(`day:${day}`, named(day))} />
            <FoldItem icon={FlagTriangleRight} label="Name this day" onSelect={() => void markDay(day)} />
          </MenuRows>
          <MenuRows group="done"><FoldItem icon={CheckCircle2} label="Looked back" on={!!data?.reviewed} disabled={ahead} onSelect={tick} /></MenuRows>
        </span>
      }
    >
      {/* Today opens as a brief: the day's picture and name, a line on what
          it holds, and its tasks. The brief and the page under it share one
          centred column, so they read as one sheet; the margins either side
          hold the brief's date and time. Other days keep their strip. */}
      <div className={day === today ? 'page-sheet mx-auto w-full px-5' : undefined}>
      {/* Today: the day's name, then its writing, then its tasks (the brief), then what Home kept for the moment. */}
      {day === today && <DayBrief day={day} onOpen={onOpen} onListed={setListed} between={
        <div className="pt-6">
          <h1 className="sr-only">{`Today, ${named(day)}`}</h1>
          <DayMarks key={`marks-${day}`} day={day} />
          {writing}
        </div>
      } />}
      {day === today && <GoalStrip onOpen={onOpen} className="mt-4 -mx-2" />}
      {/* The last two weeks' meetings: what was promised or asked and is still open. */}
      {day === today && <MeetingItems since={new Date(Date.now() - 14 * 86400000).toISOString()} onOpen={(type, id) => onOpen?.(type, id)} className="mt-6" />}
      {day === today && <div className="mt-4"><DayMoments onOpen={onOpen} onView={onView} /></div>}
      <div className={`${day === today ? '' : 'page-narrow mx-auto w-full px-5'} pt-6 pb-16 [--mf-padding:0.5rem_0]`}>
        {day !== today && <DayBanner day={day} className="list-out" />}
        {/* Today, the brief says the date and its marks sit over the writing above. */}
        {day !== today && <h1 className="text-title font-semibold"><Rolling text={named(day)} by="word" /></h1>}
        {/* What the day is marked for, if anything: a chip each, to change it. */}
        {day !== today && <DayMarks key={`marks-${day}`} day={day} />}
        {day !== today && writing}
        {/* The day's events, each a tap from a note about it (today's are in the brief above). */}
        {day !== today && <DayEvents day={day} onOpen={onOpen} className="mt-8" />}
        {ahead && <DayAhead day={day} tasks={tasks} onOpen={onOpen} menuFor={(task) => (onOpen ? taskMenu(task, { open: () => onOpen('task', task.id), now: taskNow }) : [])} />}
        {/* Notes dated to this day of the year (main/dated.ts), in any year: what happened on it once. */}
        <DatedThisDay day={day} onOpen={onOpen} className="mt-6" />
        {/* The day as a time log: everything caught, dealt with, studied, done or dated, each at its time. */}
        {!ahead && !example && <DayLog day={day} given={data} onOpen={onOpen} lengths={lengths} className="mt-6" />}
        {!ahead && <Example on={example} flush className="mt-6" tryIt="write a line about your day above. What you catch, finish and review today gathers underneath on its own.">
        {/* Only what the day has: four headings over nothing say less than one line. */}
        {held && sections.every(([, , list]) => !list.length) && (
          <p data-day-nothing className="mt-6 text-body text-muted-foreground">{day === today ? 'What you capture, finish and study today gathers here.' : 'Nothing was captured, finished or studied that day.'}</p>
        )}
        {several.bar && <div data-pick-bar className="sticky top-0 z-20 mt-4 flex min-h-11 items-center border-b bg-background py-1.5">{several.bar}</div>}
        {sections.filter(([, , list]) => list.length).map(([title, Icon, list]) => (
          <Island key={title} className="list-out mt-6 first:mt-6" title={
            <span className="flex items-center gap-2">
              <Icon className="size-4 text-muted-foreground" /> {title} <span className="font-normal text-muted-foreground tabular-nums"><Rolling text={list.length} /></span>
            </span>
          }>
            {list.length ? list.slice(0, shownOf[title] ?? DAY_FEW).map((entry) => {
              const kind = CAPTURE_TYPES.find((type) => type.id === entry.kind)
              const Mark = entry.type === 'task' ? ListTodo : entry.type === 'capture' ? kind?.icon ?? Inbox : Gem
              // A task takes no gloss: what you wrote does, captures and kept things alike.
              const glossable = entry.type !== 'task'
              return (
                <div key={`${title}-${entry.id}`} className="group/item relative">
                <RowMenu items={example || !onOpen ? [] : several.menu(entry) ?? [...(entry.type === 'task'
                  ? (() => { const task = tasks.find((one) => one.id === entry.id); return task ? taskMenu(task, { open: () => onOpen(entry.type, entry.id), now: taskNow }) : [] })()
                  : fullMenu(entry.type, entry.id, () => onOpen(entry.type, entry.id)) ?? sideMenu(entry.type, entry.id, entry.title, { onOpen, pinned: pins.some((one) => one.id === entry.id), kind: entry.kind, status: entry.status })), ...several.rowItems(entry)]}>
                <button type="button" data-private={entry.private ? '' : undefined}
                  data-pick={`${entry.type}:${entry.id}`} data-picked={several.picked(entry) || undefined}
                  onClick={(event) => several.click(event, entry) || onOpen?.(entry.type, entry.id)}
                  className={`relative flex w-full items-center gap-2 px-4 py-2 text-left text-sm hover:bg-accent/50 ${PICKED_MARK}`}>
                  {/* A focus session running on it: the dot before its mark, in the room the row's own edge gives (no margin inside an island). */}
                  {entry.type === 'task' && <SessionDot id={entry.id} time={taskTime} className={`${DOT_IN_ROOM} w-4`} />}
                  <Mark className="size-4 shrink-0" style={kind && entry.type === 'capture' ? { color: kind.tint } : undefined} />
                  {/* Dealt with, it stays where it was made, struck through: the page keeps what you meant to do and that you did it. */}
                  {/* A task reads as it does in every list: its words without the #tags, the tags small and coloured after. */}
                  <span className={`private-text flex min-w-0 flex-1 items-center gap-1.5 ${title === 'Captured' && entry.status && entry.status !== 'open' ? 'text-muted-foreground line-through decoration-foreground/40' : ''}`}>
                    <span className="truncate">{itemName(entry.type, entry.title).text || 'New note'}</span>
                    <Tags tags={itemName(entry.type, entry.title).tags} />
                  </span>
                  {/* Why a row is struck or where it went, in words: never the stored status. */}
                  {entry.status && entry.status !== 'open' && entry.status !== 'filed' && !(title === 'Done' && entry.status === 'done') && <span className="text-xs text-muted-foreground">{({ done: 'Done', dropped: 'In the Bin', closed: 'Closed' } as Record<string, string>)[entry.status] ?? statusSaid(entry.status)}</span>}
                  {/* The time spent on a task, last in its row, where the row's quiet words go. */}
                  {entry.type === 'task' && <TaskSpent task={{ id: entry.id, estimate: lengths.get(entry.id) ?? null, status: entry.status === 'open' ? 'open' : 'done' }} time={taskTime} className="text-xs text-muted-foreground" />}
                  {glossable && <span aria-hidden className="w-6 shrink-0" />}
                </button>
                </RowMenu>
                {glossable && <GlossButton className="top-1.5 right-2" onClick={() => setGlossing(`${title}-${entry.id}`)} />}
                {glossing === `${title}-${entry.id}` && <GlossLine id={entry.id} open onDone={() => setGlossing(null)} className="px-4 pb-2" />}
                </div>
              )
            }) : <p className="px-4 py-2 text-sm text-muted-foreground">{day === today ? 'Nothing here yet today.' : 'Nothing that day.'}</p>}
            <ShowMore total={list.length} shown={Math.min(list.length, shownOf[title] ?? DAY_FEW)} few={DAY_FEW} className="mx-2 mb-1"
              onMore={() => (chime('open'), setShownOf((was) => ({ ...was, [title]: (was[title] ?? DAY_FEW) + MORE_STEP })))}
              onFewer={() => (chime('fold'), setShownOf((was) => ({ ...was, [title]: DAY_FEW })))} />
          </Island>
        ))}
        {/* The focus sessions that ended this day, each with the timeline of what was logged in it. */}
        {!example && <DaySessions sessions={sessions ?? []} onOpen={onOpen} menuFor={(taskId) => { const task = tasks.find((one) => one.id === taskId); return task && onOpen ? taskMenu(task, { open: () => onOpen('task', taskId), now: taskNow }) : [] }} />}
        </Example>}
      </div>
      </div>
    </Page>
  )
}

/** How many rows each of a day's lists shows before "Show more". */
const DAY_FEW = 50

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
 * Under the empty page's question, the two other ways in, as part of the page: the quiet room to write in, or
 * speaking instead. In the page's own quiet type, where you would write; gone as soon as the page has words.
 */
function WaysIn({ editor, write, speak }: { editor: Editor | null; write: () => void; speak: () => void }): React.JSX.Element | null {
  const [empty, setEmpty] = useState(() => !!editor?.isEmpty)
  useEffect(() => {
    if (!editor) return
    const look = (): void => setEmpty(!editor.isDestroyed && editor.isEmpty)
    look()
    editor.on('update', look)
    return () => void editor.off('update', look)
  }, [editor])
  if (!editor || !empty) return null
  const way = 'cursor-pointer rounded-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline active:scale-[0.97]'
  return (
    <p data-ways-in className="mt-3 flex items-center gap-2 text-sm animate-in fade-in-0 duration-300">
      <button type="button" data-way-write className={way} onMouseDown={(event) => event.preventDefault()} onClick={write}>Write in the quiet room</button>
      <span aria-hidden className="text-muted-foreground/60">·</span>
      <button type="button" data-way-speak className={way} onMouseDown={(event) => event.preventDefault()} onClick={speak}>Speak instead</button>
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
