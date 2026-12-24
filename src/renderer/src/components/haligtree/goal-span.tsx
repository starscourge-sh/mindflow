import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { DndContext, useDraggable, useDroppable, useSensor, useSensors, type CollisionDetection } from '@dnd-kit/core'
import { Calendar, Check } from 'lucide-react'
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover'
import { useBeforePaint } from '@/lib/before-paint'
import { dragWords } from '@/lib/drag-words'
import { dayFull, dayLong, dm, doneKey, inDays, isDone, isLate, mins, mondayOf, nextOf, plan as change, plusDays, practisedIn, spanSaid, spent, stepFor, useDids, usePlans, weekDays, weekdayOf, type Session } from '@/lib/goal-plan'
import { haligtree, useLive, type Item, type Settings } from '@/lib/haligtree'
import { isKey } from '@/lib/keys'
import { RowSensor } from '@/lib/own-press'
import { slotTicker } from '@/lib/proximity'
import { chime } from '@/lib/sound'
import { useHere } from '@/lib/split'
import { useToday } from '@/lib/use-today'
import { noon, plural } from '../../../../main/dates'
import { daysTo, moveStops } from '../../../../main/plan-span'
import { CarriedCard } from './carry'
import { Steps } from './goal-checkpoints'
import { About, AddingHere, GoalFace, Pick, POP, PopIsland } from './goal-marks'
import { asked, dayOfPoint, Dot, GoalName, Job, linesOf, OwnJob, pointOf, SpanHead, tickSession, tickStep, useFollowTip, workOn, type Line, type Span, type Work } from './goal-span-parts'
import { YearPage } from './goal-span-year'
import { RowMenu, type RowItem } from './row-menu'
import { Overlay, SETTLE, takenElsewhere, underPointer } from './sortable'
import { Tip, refuse, typing } from './ui'
import './goals.css'
import './goal-span.css'

/**
 * Goals by time: what one day, one week, one month and one year ask for, all the goals together (the owner, 24 Dec, of
 * the drawing “Planning 2027”). A day says what to do and what each goal is heading for; a week is moved about by hand; a
 * month is a stroke a day; a year is each goal's line with its checkpoints, over the hours all of them ask for.
 */
export type SpanView = 'day' | 'week' | 'month' | 'year'

const monthOf = (day: string): string => `${day.slice(0, 7)}-01`
/** The day a page stands on after a step: today where today is in it, else its first day. */
const stepped = (view: SpanView, day: string, by: number, today: string): string => {
  if (view === 'day' || view === 'week') return plusDays(day, view === 'day' ? by : by * 7)
  const first = noon(view === 'month' ? monthOf(day) : `${day.slice(0, 4)}-01-01`).add(by, view).format('YYYY-MM-DD')
  const part = view === 'month' ? 7 : 4
  return first.slice(0, part) === today.slice(0, part) ? today : first
}

export function GoalSpan({ view, goals, onOpen }: { view: SpanView; goals: Item[]; onOpen: (id: string) => void; inTasks?: boolean }): React.JSX.Element {
  const today = useToday()
  const plans = usePlans()
  const settings = useLive(haligtree.settings, null as Settings | null)
  // Null is today, whichever day that is: a page left open past midnight stands on the new one.
  const [picked, setPicked] = useState<string | null>(null)
  const day = picked ?? today
  // The whole year round the day, a week over each end: stepping about in it asks for nothing.
  const did = useDids(`${Number(day.slice(0, 4)) - 1}-12-20`, `${Number(day.slice(0, 4)) + 1}-01-12`)
  const lines = useMemo(() => linesOf(goals, plans), [goals, plans])
  const [shown, setShown] = useState<SpanView | null>(null)
  const at = shown ?? view
  // “Open the whole day” and a day's own head lead to Day from a wider page; the page's switch leads on from there.
  useEffect(() => setShown(null), [view])
  const go = (to: string): void => setPicked(to === today ? null : to)
  const step = (by: -1 | 0 | 1): void => (chime('slide'), go(by ? stepped(at, day, by, today) : today))
  const openDay = (to: string): void => (chime('open'), go(to), setShown('day'))
  const here = useHere()
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (!here() || typing() || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      if (event.key === 'ArrowLeft') step(-1)
      else if (event.key === 'ArrowRight') step(1)
      else if (isKey(event, 'T')) step(0)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  const box = useRef<HTMLDivElement>(null)
  const [narrow, setNarrow] = useState(false)
  useBeforePaint(() => [box.current], () => setNarrow(box.current!.clientWidth < 700), [])
  const span: Span = { lines, today, did, onOpen }
  const have = settings?.goalHours ?? 0
  return (
    <div ref={box} className="mf-goals gs" data-goal-span={at} data-goal-day={day}>
      <div key={`${at} ${at === 'week' ? mondayOf(day) : at === 'month' ? monthOf(day) : at === 'year' ? day.slice(0, 4) : day}`} className="gs-in">
        {at === 'day' ? <DayPage {...span} day={day} step={step} />
          : at === 'week' ? <WeekPage {...span} monday={mondayOf(day)} narrow={narrow} have={have} step={step} openDay={openDay} />
          : at === 'month' ? <MonthPage {...span} first={monthOf(day)} step={step} openDay={openDay} />
          : settings && <YearPage {...span} year={Number(day.slice(0, 4))} have={have} narrow={narrow} step={step} />}
      </div>
    </div>
  )
}

type Paged = Span & { step: (by: -1 | 0 | 1) => void }
const sumOf = (list: Session[]): number => list.reduce((sum, one) => sum + spent(one), 0)
/** What of it is done, in words: “10 h of it done”, and only “10 h done” where more was done than was asked. */
const ofIt = (done: number, all: number): string => (done > all ? `${mins(done)} done` : `${mins(done)} of it done`)
const None = ({ children }: { children: ReactNode }): React.JSX.Element => <p className="gs-none" data-goal-none>{children}</p>

/* --- Day. --------------------------------------------------------------------------------------------------------- */

/** What a goal has next after a day with nothing in it: “Long build, tomorrow”. */
function comes(line: Line, day: string, did: Span['did'], today: string): ReactNode {
  for (let n = 1; n < 8; n++) {
    const one = workOn(line, plusDays(day, n), did, today).sessions.find((session) => !session.extra)
    if (one) return <><span className="private-text">{one.practice.name}</span>, {n === 1 ? (day === today ? 'tomorrow' : 'the day after') : `on ${weekdayOf(one.day)}`}</>
  }
  return practisedIn(line.plan).length ? 'Nothing in the week after' : 'Nothing every week yet'
}

function DayPage({ lines, today, did, onOpen, day, step }: Paged & { day: string }): React.JSX.Element {
  const all = lines.map((line) => ({ line, work: workOn(line, day, did, today) }))
  const busy = all.filter(({ work }) => work.sessions.length || work.steps.length)
  const rest = all.filter((one) => !busy.includes(one) && !one.line.won && one.line.from <= day)
  const sessions = busy.flatMap(({ work }) => work.sessions)
  const done = sumOf(sessions)
  // The line to each next checkpoint is drawn to one scale: a month at least, and as far as the furthest of them.
  const far = [plusDays(day, 30), ...lines.flatMap((line) => (line.won ? [] : nextOf(line.plan)?.day ?? []))].sort().at(-1)!
  const whole = daysTo(day, far)
  const along = (to: string): number => (daysTo(day, to) / whole) * 100
  const months: string[] = []
  for (let at = noon(monthOf(day)).add(1, 'month'); at.format('YYYY-MM-DD') < far; at = at.add(1, 'month')) if (along(at.format('YYYY-MM-DD')) > 12 && along(at.format('YYYY-MM-DD')) < 96) months.push(at.format('YYYY-MM-DD'))
  const every = Math.ceil(months.length / 5)
  const now = day === today
  const said = now ? 'today' : `on ${dayFull(day)}`
  const toNext = (line: Line): React.JSX.Element | null => {
    const next = nextOf(line.plan)
    if (line.won) return <div className="gs-to" />
    if (!next) return <div className="gs-to"><button type="button" className="g-quiet" onClick={() => (chime('open'), onOpen(line.goal.id))}>{line.plan.checkpoints.length ? 'Every checkpoint is reached' : 'No checkpoint yet. Add one'}</button></div>
    return (
      <div className="gs-to" data-private={line.hidden}>
        <p><b className="private-text">{next.name}</b> {!next.day ? 'no date yet' : <span className={isLate(next, today) ? 'g-late' : ''}>{inDays(next.day, isLate(next, today) || day < today ? today : day)}</span>}</p>
        {next.day && next.day > day && <span className="gs-len" style={{ width: `${Math.max(1.5, along(next.day))}%` }}><Dot point={next} today={today} /></span>}
      </div>
    )
  }
  const row = (line: Line, what: ReactNode): React.JSX.Element => <li key={line.goal.id} data-goal-row={line.goal.id}><GoalName line={line} onOpen={onOpen} /><div className="gs-do" data-private={line.hidden}>{what}</div>{toNext(line)}</li>
  return (
    <>
      <SpanHead title={`${weekdayOf(day)} ${dayFull(day)}`} name="day" now={now ? undefined : 'Today'} step={step}
        facts={sessions.length ? `${mins(asked(sessions) || done)} for ${plural(new Set(sessions.map((one) => one.goal)).size, 'goal')}${done ? `, ${ofIt(done, asked(sessions) || done)}` : ''}` : 'A day off'} />
      {all.length > 0 && <div className="gs-dayhead" aria-hidden>
        <h3>Goal</h3><h3>{now ? 'To do today' : day < today ? 'What was planned' : 'To do'}</h3><h3>Next checkpoint</h3>
        <div className="gs-scale"><span style={{ left: 0 }}>{now ? 'Today' : dm(day)}</span>{months.filter((_, i) => i % every === 0).map((one) => <span key={one} style={{ left: `${along(one)}%` }}>{noon(one).format('MMM').slice(0, 3)}</span>)}</div>
      </div>}
      {busy.length > 0 ? <ul className="gs-days">{busy.map(({ line, work }) => row(line, <>{work.sessions.map((one) => <Job key={one.practice.id} line={line} one={one} today={today} />)}{work.steps.map((one) => <OwnJob key={one.id} line={line} step={one} today={today} />)}</>))}</ul>
        : !rest.length && <None>Nothing for a goal {said}</None>}
      {rest.length > 0 && <><h3 className="gs-sub">Nothing {said}</h3><ul className="gs-days">{rest.map(({ line }) => row(line, <p className="gs-soft">{comes(line, day, did, today)}</p>))}</ul></>}
    </>
  )
}

/* --- Week. -------------------------------------------------------------------------------------------------------- */

/** What is carried on a week: a session, or a step or a task with a day. */
type Card = { line: Line; day: string } & ({ session: Session; own?: undefined } | { session?: undefined; own: Work['steps'][number] })
const cardId = (card: Card): string => (card.session ? doneKey(card.session.practice.id, card.day) : card.own.id)
const cardName = (card: Card): string => (card.session ? card.session.practice.name : card.own.title)

/** Why a card cannot go to a day, in words; null when it can, and undefined over its own day. */
function stops(card: Card, to: string, did: Span['did'], today: string): string | null | undefined {
  if (to === card.day) return undefined
  const on = weekdayOf(to)
  if (card.own) return to < today ? `${on} has gone by` : null
  const why = moveStops(card.line.goal, card.line.plan, card.session, to, did, today)
  return why && { there: `${cardName(card)} is already on ${on}`, ahead: `It is done, so it can’t go to ${on}`, outside: `Its goal does not run on ${on}` }[why]
}
const canMove = (card: Card): boolean => !card.line.won && (card.own ? !card.own.done : !card.session.extra)
/** A card put on another day of its week: that week alone is different, and the rest go on as they were. */
function putOn(card: Card, to: string): Promise<unknown> {
  chime('move')
  return card.session
    ? change(card.line.goal.id, 'moveSession', [card.session.practice.id, card.day, to], `${cardName(card)} is on ${weekdayOf(to)}, this week only`)
    : change(card.line.goal.id, 'whenStep', [card.own.id, { day: to }], `“${cardName(card)}” is on ${weekdayOf(to)} now`)
}

/** The day under the pointer, in the carried card's own row, however far above or below it the hand is. */
const byColumn: CollisionDetection = ({ active, droppableContainers, droppableRects, pointerCoordinates }) => droppableContainers.flatMap((one) => {
  const box = droppableRects.get(one.id)
  const mine = box && pointerCoordinates && one.data.current?.goal === active.data.current?.card.line.goal.id && pointerCoordinates.x >= box.left && pointerCoordinates.x < box.right
  return mine ? [{ id: one.id, data: { droppableContainer: one, value: 1 } }] : []
})

function WeekCard({ card, today, did, onOpen, put }: { card: Card; today: string; did: Span['did']; onOpen: (id: string) => void; put: (card: Card, to: string) => void }): React.JSX.Element {
  const { line, day, session, own } = card
  const id = cardId(card)
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({ id, data: { card }, disabled: !canMove(card) })
  const done = session ? isDone(session) : !!own.done
  const step = session && stepFor(line.plan, session.practice.id, day, today)
  const point = own && pointOf(line.plan, own)
  const late = own && !own.done && own.day! < today
  const tick = (): void => (session ? tickSession(session, today) : tickStep(own))
  const items = (): RowItem[] => [
    { label: done ? 'Not done after all' : 'Mark it done', run: tick },
    canMove(card) && { label: 'Move to', items: weekDays(mondayOf(day)).filter((to) => stops(card, to, did, today) === null).map((to) => ({ label: weekdayOf(to), run: () => put(card, to) })) },
    { label: 'Open its task', run: () => window.api.openInHome('task', session ? session.practice.id : own.id) },
    { label: 'Open the goal', run: () => (chime('open'), onOpen(line.goal.id)) }
  ]
  const tip = session ? (session.moved ? 'Moved for this week only' : session.extra ? 'Done on a day it was not asked for' : '') : point ? `A step of “${line.hidden ? 'a private checkpoint' : point.name}”` : 'A task'
  return (
    <RowMenu items={items}>
      <Tip label={isDragging ? '' : tip}>
        <button ref={setNodeRef} type="button" {...attributes} {...listeners} role="checkbox" aria-checked={done} data-goal-card={id} data-id={id} data-drag-title={cardName(card)} data-own={own ? '' : undefined} data-gone={day < today || undefined}
          data-private={line.hidden || own?.private || undefined} className={`gs-card ${isDragging ? 'mf-carried-place' : ''}`} onClick={tick}
          onKeyDown={(event) => {
            const by = event.altKey && !event.metaKey && !event.ctrlKey ? { ArrowLeft: -1, ArrowRight: 1 }[event.key] : 0
            if (!by) return
            event.preventDefault()
            if (!canMove(card)) return refuse(done ? 'It is done: it stays on its day' : 'It stays on its day')
            const to = plusDays(day, by)
            if (mondayOf(to) !== mondayOf(day)) return chime('nope')
            const why = stops(card, to, did, today)
            if (why) return refuse(why)
            put(card, to)
          }}>
          <span className="private-text">{cardName(card)}</span>
          {step && <em className={`private-text ${step.done ? 'g-done' : ''}`}>{step.title}</em>}
          <small className={late ? 'g-late' : ''}>{session ? mins(session.did?.min || session.min) : late ? inDays(own.day!, today) : point ? 'Step' : 'Task'}<Check strokeWidth={2.5} /></small>
        </button>
      </Tip>
    </RowMenu>
  )
}
function WeekCell({ goal, day, lit, children }: { goal: string; day: string; lit: boolean; children: ReactNode }): React.JSX.Element {
  const { setNodeRef } = useDroppable({ id: `${goal}/${day}`, data: { goal, day } })
  return <div ref={setNodeRef} data-goal-cell={`${goal}/${day}`} data-lit={lit || undefined} className="gs-cell">{children}</div>
}

function WeekPage({ lines, today, did, onOpen, monday, narrow, have, step, openDay }: Paged & { monday: string; narrow: boolean; have: number; openDay: (day: string) => void }): React.JSX.Element {
  const days = weekDays(monday)
  // Let go on another day, a card stands there until the plan says so itself, so it never shows for a moment where it was.
  // Read again, the plan is what counts, moved or not.
  const [put, setPut] = useState<{ id: string; plan: Line['plan']; from: string; to: string } | null>(null)
  const rows = lines.map((line) => {
    const cells: Card[][] = days.map((day) => {
      const work = workOn(line, day, did, today)
      return [...work.sessions.map((session) => ({ line, day, session })), ...work.steps.map((own) => ({ line, day, own }))]
    })
    if (put?.plan !== line.plan || !days.includes(put.from)) return { line, cells }
    const [from, to] = [days.indexOf(put.from), days.indexOf(put.to)]
    const at = cells[from].findIndex((card) => cardId(card) === put.id)
    if (at < 0) return { line, cells }
    const [card] = cells[from].splice(at, 1)
    cells[to].push(card)
    return { line, cells }
  }).filter(({ cells }) => cells.some((cell) => cell.length))
  const move = (card: Card, to: string): void => {
    setPut({ id: cardId(card), plan: card.line.plan, from: card.day, to })
    void putOn(card, to).catch(() => setPut(null))
    focus.current = card.session ? doneKey(card.session.practice.id, to) : card.own.id
  }
  // The card moved by its keys is drawn anew in its new day, and keeps the keys there.
  const focus = useRef<string | null>(null)
  const grid = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const card = focus.current && grid.current?.querySelector<HTMLElement>(`[data-goal-card="${CSS.escape(focus.current)}"]`)
    if (!card) return
    focus.current = null
    card.focus({ preventScroll: true })
  })
  const sensors = useSensors(useSensor(RowSensor, { activationConstraint: { distance: 5 } }))
  const ticks = useRef(slotTicker()).current
  const [held, setHeld] = useState<Card | null>(null)
  const [over, setOver] = useState<string | null>(null)
  const why = held && over ? stops(held, over, did, today) : undefined
  const sessions = days.map((_, i) => rows.flatMap(({ cells }) => cells[i].flatMap((card) => card.session ?? [])))
  const all = sessions.flat()
  const [asks, done] = [asked(all), sumOf(all)]
  const tall = Math.max(60, ...sessions.map((day) => Math.max(asked(day), sumOf(day))))
  const year = days[6].slice(0, 4)
  const head = (
    <SpanHead title={`${spanSaid(days[0], days[6])}${year === today.slice(0, 4) ? '' : ` ${year}`}`} what="week" name="week" now={days.includes(today) ? undefined : 'Today'} step={step}
      facts={`${asks || done ? `${mins(asks || done)} of work, ${done ? ofIt(done, asks || done) : 'none of it done'}` : 'No work planned'}${have ? `. You have ${plural(have, 'hour')} a week` : ''}`} />
  )
  if (narrow) return (
    <>
      {head}
      <div className="gs-list">{days.map((day, i) => (
        <section key={day} data-now={day === today || undefined} data-goal-list-day={day}>
          <h3>{weekdayOf(day)} {noon(day).date()}<small>{asked(sessions[i]) ? mins(asked(sessions[i])) : 'Off'}</small></h3>
          {rows.flatMap(({ cells }) => cells[i]).map((card) => card.session ? <Job key={cardId(card)} line={card.line} one={card.session} today={today} whose /> : <OwnJob key={cardId(card)} line={card.line} step={card.own} today={today} whose />)}
          {!rows.some(({ cells }) => cells[i].length) && <p className="gs-soft">Nothing</p>}
        </section>
      ))}</div>
    </>
  )
  return (
    <>
      {head}
      <DndContext accessibility={dragWords} sensors={sensors} collisionDetection={byColumn} autoScroll={false}
        onDragStart={({ active }) => { const card = active.data.current?.card as Card; chime('lift'); ticks.start(`${card.line.goal.id}/${card.day}`); setHeld(card); setOver(card.day) }}
        onDragOver={({ over: at }) => (ticks(at?.id), setOver((at?.data.current?.day as string) ?? null))}
        onDragCancel={() => (setHeld(null), setOver(null))}
        onDragEnd={() => {
          setHeld(null)
          setOver(null)
          if (!held || !over || why === undefined) return chime('stay')
          if (why) return refuse(why)
          takenElsewhere()
          move(held, over)
        }}>
        <div ref={grid} className="gs-week">
          <span />
          {days.map((day) => <button key={day} type="button" className="gs-wd" data-now={day === today || undefined} data-goal-weekday={day} aria-label={`Open ${weekdayOf(day)} ${dayFull(day)}`} onClick={() => openDay(day)}><b>{noon(day).date()}</b>{dayLong(noon(day).day()).slice(0, 3)}</button>)}
          {rows.length === 0 && <div className="gs-wide"><None>Nothing planned for a goal this week</None></div>}
          {rows.map(({ line, cells }) => [
            <GoalName key={line.goal.id} line={line} onOpen={onOpen} />,
            ...days.map((day, i) => (
              <WeekCell key={`${line.goal.id}/${day}`} goal={line.goal.id} day={day} lit={why === null && held?.line.goal.id === line.goal.id && over === day}>
                {cells[i].map((card) => <WeekCard key={cardId(card)} card={card} today={today} did={did} onOpen={onOpen} put={move} />)}
              </WeekCell>
            ))
          ])}
          {rows.length > 0 && <>
            <span className="gs-together">Together</span>
            {sessions.map((day, i) => {
              const [plan, was] = [asked(day), sumOf(day)]
              const most = Math.max(plan, was)
              return <div key={days[i]} className="gs-tot"><span style={{ height: `${(most / tall) * 3.7647}rem` }}><i style={{ height: `${most ? (was / most) * 100 : 0}%` }} /></span><b>{most ? mins(plan || was) : 'Off'}</b></div>
            })}
          </>}
        </div>
        <Overlay dropAnimation={SETTLE} modifiers={[underPointer]}>
          {held && <CarriedCard title={cardName(held)} attrs={held.line.hidden ? { 'data-private': '' } : undefined} refused={!!why} words={why ?? (over && why === null ? `Goes to ${weekdayOf(over)}${held.session ? ', this week only' : ''}` : 'Stays where it is')} />}
        </Overlay>
      </DndContext>
    </>
  )
}

/* --- Month. ------------------------------------------------------------------------------------------------------- */

/** One goal's month, or everyone's together: a stroke a day, as tall as the time it asks for, and a flag on a checkpoint's day. */
function Strip({ line, name, days, work, top, today, tip, openDay }: { line?: Line; name: string; days: string[]; work: { line: Line; work: Work }[][]; top: number; today: string; tip: ReturnType<typeof useFollowTip>['say']; openDay: (day: string) => void }): React.JSX.Element {
  const [at, setAt] = useState<number | null>(null)
  const [open, setOpen] = useState<number | null>(null)
  const box = useRef<HTMLDivElement>(null)
  // The day whose work was open as the press came: pressed again, it only shuts.
  const shut = useRef<number | null>(null)
  const points = (line?.plan.checkpoints ?? []).filter((one) => days.includes(dayOfPoint(one)!))
  const seen = open ?? at
  const sessionsAt = (i: number): Session[] => work[i].flatMap((one) => one.work.sessions)
  const say = (i: number): void => {
    setAt(i)
    const [bar, list, day] = [box.current!.children[i].getBoundingClientRect(), sessionsAt(i), days[i]]
    const point = points.find((one) => dayOfPoint(one) === day)
    const steps = work[i].flatMap((one) => one.work.steps)
    tip({ x: bar.left + bar.width / 2, y: box.current!.getBoundingClientRect().top + 4, words: <>
      <b>{weekdayOf(day)} {noon(day).date()}</b>
      {point && <><br />{point.reached ? 'Reached' : 'Checkpoint'}: {point.name}</>}
      {line ? list.map((one) => <span key={one.practice.id}><br />{one.practice.name}, {mins(one.did?.min || one.min)}{isDone(one) ? ', done' : day < today ? ', missed' : ''}</span>)
        : list.length > 0 && <><br />{mins(asked(list) || sumOf(list))}, {plural(new Set(list.map((one) => one.goal)).size, 'goal')}</>}
      {line ? steps.map((one) => <span key={one.id}><br />{one.title}{one.done ? ', done' : ''}</span>) : steps.length > 0 && <><br />{plural(steps.length, 'task')} with a day</>}
      {!list.length && !point && !steps.length && <><br />Nothing</>}
    </> })
  }
  const from = (x: number): number => { const rect = box.current!.children[0].getBoundingClientRect(); return Math.max(0, Math.min(days.length - 1, Math.floor((x - rect.left) / rect.width))) }
  const away = (): void => (setAt(null), tip(null))
  const press = (i: number): void => (chime('open'), away(), setOpen(i))
  return (
    <div ref={box} className="gs-strip" data-goal-strip={line?.goal.id ?? ''} role="group" tabIndex={0} aria-label={`${name}: ${mins(asked(days.flatMap((_, i) => sessionsAt(i))))} this month. The arrows go day by day, ↵ opens one`} style={{ '--n': days.length } as React.CSSProperties}
      onPointerMove={(event) => { const i = from(event.clientX); if (i !== at && open === null) say(i) }} onPointerLeave={away} onBlur={away}
      onPointerDown={() => void (shut.current = open)}
      onClick={(event) => { const i = from(event.clientX); if (open === null && shut.current !== i) press(i) }}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget || open !== null || event.altKey || event.metaKey || event.ctrlKey) return
        const now = at ?? Math.max(0, days.indexOf(today))
        const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
        if (by) (event.preventDefault(), say(at === null ? now : Math.max(0, Math.min(days.length - 1, now + by))))
        else if (event.key === 'Enter' || event.key === ' ') (event.preventDefault(), press(now))
      }}>
      {days.map((day, i) => {
        const list = sessionsAt(i)
        const [plan, did] = [asked(list), sumOf(list)]
        const state = !list.length ? 'off' : list.every(isDone) ? 'did' : list.some(isDone) ? 'half' : 'to'
        const near = seen === null ? 0 : 9 * Math.exp(-((i - seen) ** 2) / 2.6)
        return <i key={day} data-is={state} data-now={day === today || undefined} style={{ '--h': `${list.length ? 8 + Math.min(1, Math.max(plan, did) / top) * 30 : 4}px`, '--s': `${near.toFixed(1)}px` } as React.CSSProperties} />
      })}
      {points.map((one) => { const i = days.indexOf(dayOfPoint(one)!); return <span key={one.id} className="gs-flag" data-late={isLate(one, today) || undefined} data-left={i > days.length * 0.6 || undefined} style={{ '--i': i } as React.CSSProperties}><Dot point={one} today={today} goal={line!.won && one.id === line!.plan.checkpoints.at(-1)?.id} /><b className="private-text">{one.name}</b></span> })}
      {open !== null && (
        <Popover open onOpenChange={(on) => !on && setOpen(null)}>
          <PopoverAnchor asChild><span className="gs-anchor" style={{ '--i': open } as React.CSSProperties} /></PopoverAnchor>
          <PopoverContent side="bottom" className={`${POP} w-72`} data-goal-day-pop={days[open]} onClick={(event) => event.stopPropagation()} onPointerDown={(event) => event.stopPropagation()} onPointerMove={(event) => event.stopPropagation()}
            // Its own arrows: the month behind it stays.
            onKeyDown={(event) => event.key.startsWith('Arrow') && event.stopPropagation()}>
            <DayPop line={line} day={days[open]} work={work[open]} today={today} openDay={openDay} />
          </PopoverContent>
        </Popover>
      )}
    </div>
  )
}
/** What a stroke opens: that goal's own work of the day, ticked right there; the whole day is a second press. */
function DayPop({ line, day, work, today, openDay }: { line?: Line; day: string; work: { line: Line; work: Work }[]; today: string; openDay: (day: string) => void }): React.JSX.Element {
  const point = line?.plan.checkpoints.find((one) => dayOfPoint(one) === day)
  const none = !point && !work.some((one) => one.work.sessions.length || one.work.steps.length)
  return (
    <>
      <p className="px-2 pt-1 pb-1.5 text-pretty text-muted-foreground" data-private={line?.hidden}>{line && <><span className="private-text">{line.goal.title}</span>, </>}{weekdayOf(day)} {dayFull(day)}</p>
      <PopIsland compact>
        <div className="gs-popday">
          {point && <p className="gs-poppoint" data-private={line!.hidden}><Dot point={point} today={today} /><span><span className="private-text">{point.name}</span><small>{point.reached ? 'Checkpoint, reached' : 'Checkpoint'}</small></span></p>}
          {work.flatMap((one) => [
            ...one.work.sessions.map((session) => <Job key={session.practice.id} line={one.line} one={session} today={today} whose={!line} />),
            ...one.work.steps.map((step) => <OwnJob key={step.id} line={one.line} step={step} today={today} whose={!line} />)
          ])}
          {none && <p className="gs-soft">Nothing planned</p>}
        </div>
      </PopIsland>
      <PopIsland compact><Pick icon={<Calendar strokeWidth={1.75} />} label="Open the whole day" onPick={() => openDay(day)} /></PopIsland>
    </>
  )
}

function MonthPage({ lines, today, did, onOpen, first, step, openDay }: Paged & { first: string; openDay: (day: string) => void }): React.JSX.Element {
  const days = useMemo(() => Array.from({ length: noon(first).daysInMonth() }, (_, i) => plusDays(first, i)), [first])
  const last = days.at(-1)!
  const { say, tip } = useFollowTip()
  const rows = useMemo(() => lines.filter((line) => line.from <= last && (!line.to || line.to >= first || !line.won))
    .map((line) => ({ line, work: days.map((day) => ({ line, work: workOn(line, day, did, today) })) }))
    .filter(({ line, work }) => (line.to === null || line.to >= first) || work.some((one) => one.work.sessions.length)), [lines, days, did, today, first, last])
  const all = rows.map((row) => row.work.flatMap((one) => one.work.sessions))
  const [asks, done] = [asked(all.flat()), sumOf(all.flat())]
  const most = (list: Session[]): number => Math.max(asked(list), sumOf(list))
  const top = Math.max(60, ...rows.flatMap((row) => row.work.map((one) => most(one.work.sessions))))
  const topAll = Math.max(60, ...days.map((_, i) => most(rows.flatMap((row) => row.work[i].work.sessions))))
  const month = noon(first).format('MMMM')
  const due = lines.flatMap((line) => line.plan.checkpoints.filter((one) => days.includes(dayOfPoint(one)!)).map((point) => ({ line, point }))).sort((a, b) => dayOfPoint(a.point)!.localeCompare(dayOfPoint(b.point)!))
  const now = days.includes(today)
  return (
    <>
      <SpanHead title={`${month}${first.slice(0, 4) === today.slice(0, 4) ? '' : ` ${first.slice(0, 4)}`}`} name="month" now={now ? undefined : 'Today'} step={step}
        facts={!asks && !done ? 'No work planned' : first > today ? `${mins(asks)} planned` : done ? `${mins(done)} done of ${mins(asks)} planned` : `${mins(asks)} planned, none of it done`} />
      <div className="gs-monthhead"><span className="gs-key"><i data-is="did" />Done<i />Planned<About what="month" /></span>
        <div aria-hidden style={{ '--n': days.length } as React.CSSProperties}>{days.map((day, i) => day === today ? <span key={day} data-now style={{ '--i': i } as React.CSSProperties}>Today</span>
          : noon(day).day() === 1 && !(now && Math.abs(daysTo(day, today)) < 3) ? <span key={day} style={{ '--i': i } as React.CSSProperties}>Mon {noon(day).date()}</span> : null)}</div></div>
      {rows.length === 0 ? <None>Nothing planned for a goal in {month}</None> : <>
        <ul className="gs-months">{rows.map(({ line, work }, i) => (
          <li key={line.goal.id} data-goal-row={line.goal.id} data-private={line.hidden}>
            <GoalName line={line} onOpen={onOpen} small={asked(all[i]) ? mins(asked(all[i])) : sumOf(all[i]) ? `${mins(sumOf(all[i]))} done` : 'No work planned'} />
            <Strip line={line} name={line.goal.title} days={days} work={work.map((one) => [one])} top={top} today={today} tip={say} openDay={openDay} />
          </li>
        ))}</ul>
        <div className="gs-months gs-sum"><span className="gs-name"><span>Together<small>{mins(asks)}</small></span></span>
          <Strip name="Together" days={days} work={days.map((_, i) => rows.map((row) => row.work[i]))} top={topAll} today={today} tip={say} openDay={openDay} /></div>
      </>}
      <h3 className="gs-sub">Checkpoints in {month}</h3>
      {due.length === 0 ? <None>No checkpoint this month</None> : (
        <AddingHere><div className="gs-dues">{due.map(({ line, point }) => (
          <article key={point.id} className="mf-island" data-goal-due={point.id} data-private={line.hidden}>
            <header><b><Dot point={point} today={today} /><span className="private-text">{point.name}</span></b>
              <small className={isLate(point, today) ? 'g-late' : ''}>{point.reached ? `reached ${dm(point.reached)}` : `${dm(point.day!)}, ${inDays(point.day!, today)}`}</small></header>
            <button type="button" className="g-quiet" onClick={() => (chime('open'), onOpen(line.goal.id))}><GoalFace icon={line.goal.goalIcon} /><span className="private-text">{line.goal.title}</span></button>
            <Steps goal={line.goal.id} plan={line.plan} today={today} hidden={line.hidden} still={line.won} point={point} />
          </article>
        ))}</div></AddingHere>
      )}
      {tip}
    </>
  )
}
