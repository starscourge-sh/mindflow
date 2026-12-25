import { useMemo, useRef, useState } from 'react'
import { Plus } from 'lucide-react'
import { useBeforePaint } from '@/lib/before-paint'
import { dayFull, dm, inDays, isLate, mins, minutesIn, mondayOf, named, nextOf, plan as change, plusDays, weekMinutes, type Checkpoint, type GoalPlan } from '@/lib/goal-plan'
import { haligtree, type Item } from '@/lib/haligtree'
import { chime } from '@/lib/sound'
import { dayKey, dayMonth, noon, num, plural, spelled } from '../../../../main/dates'
import { beginsOn, daysTo, endsOn, moveLine, moveMark, namesFit } from '../../../../main/plan-span'
import { DatePicker } from './date-picker'
import { reachPoint } from './goal-checkpoints'
import { About, Stone, useHint } from './goal-marks'
import { dayOfPoint, GoalName, hold, PointSaid, SpanHead, useFollowTip, type Line, type Span } from './goal-span-parts'
import { RowMenu } from './row-menu'
import { TaskInput, useKept } from './task-input'
import { quietly, sayNow, toast } from './ui'

/**
 * Goals' Year (goal-span.tsx): a line for each goal with its checkpoints on it, each moved by hand between its neighbours
 * and the whole line with them, and under them the hours all the goals ask for, week by week, against the hours you have.
 */
type Moved = NonNullable<ReturnType<typeof moveLine>>
/** A goal and its plan with a move put on them, before they say so themselves. */
const withMove = ({ goal, plan, ...line }: Line, move: Moved): Line => {
  const days = new Map(move.points.map((one) => [one.id, one.day]))
  const [g, p]: [Item, GoalPlan] = [{ ...goal, goalAt: move.to ?? goal.goalAt, goalFrom: move.from ?? goal.goalFrom }, { ...plan, checkpoints: plan.checkpoints.map((one) => ({ ...one, day: days.get(one.id) ?? one.day })) }]
  return { ...line, goal: g, plan: p, from: beginsOn(g), to: endsOn(g, p) }
}
const hoursSaid = (minutes: number): string => `${num(Math.round(minutes / 6) / 10)} h`
const MOST = 60

export function YearPage({ lines, today, onOpen, year, have, narrow, step }: Span & { year: number; have: number; narrow: boolean; step: (by: -1 | 0 | 1) => void }): React.JSX.Element {
  const [start, edge] = [`${year}-01-01`, `${year}-12-31`]
  const whole = daysTo(start, edge)
  const pc = (day: string): number => (Math.max(0, Math.min(whole, daysTo(start, day))) / whole) * 100
  const isNow = today >= start && today <= edge
  const { say, tip } = useFollowTip()
  // What is held, and what was let go of until its goal and its plan both say it: nothing ever steps back to where it was.
  const [held, setHeld] = useState<{ line: Line; move: Moved; saving?: boolean } | null>(null)
  const drawn = lines.map((line) => {
    if (held?.line.goal.id !== line.goal.id) return line
    const waits = !held.saving || held.line.plan === line.plan || ((held.move.to ?? held.move.from) && held.line.goal === line.goal)
    return waits ? withMove(held.line, held.move) : line
  })
  const shown = drawn.filter((line) => line.from <= edge && (!line.to || line.to >= start || !line.won))
  const save = (line: Line, move: Moved | null, said: string): void => {
    if (!move || !move.points.some((one) => line.plan.checkpoints.find((point) => point.id === one.id)?.day !== one.day) && move.to === (line.goal.goalAt ?? undefined)) return (chime('stay'), setHeld(null))
    chime('move')
    setHeld({ line, move, saving: true })
    void change(line.goal.id, 'setGoal', [{ from: move.from, to: move.to, points: move.points }], said).catch(() => setHeld(null))
  }

  /* --- The hours. --- */
  // The year's weeks as a calendar counts them: each belongs to the year its Thursday is in.
  const weeks = useMemo(() => { const list: string[] = []; for (let monday = mondayOf(`${year}-01-04`); plusDays(monday, 3) <= edge; monday = plusDays(monday, 7)) list.push(monday); return list }, [year, edge])
  const kept = useRef(new WeakMap<GoalPlan, { key: string; min: number[] }>()).current
  // Worked out once a goal, and again only for the one that is moved.
  const asks = weeks.map(() => 0)
  for (const { goal, plan } of drawn) {
    const key = `${year} ${goal.goalAt} ${goal.goalFrom} ${goal.closedAt} ${today}`
    let of = kept.get(plan)
    if (of?.key !== key) kept.set(plan, (of = { key, min: plan.practices.length ? weeks.map((monday) => minutesIn(goal, plan, monday, today)) : asks.map(() => 0) }))
    of.min.forEach((min, i) => (asks[i] += min))
  }

  const live = lines.filter((one) => !one.won)
  const next = live.flatMap((line) => { const one = nextOf(line.plan); return one?.day && one.day >= today ? [{ one, line }] : [] }).sort((a, b) => a.one.day!.localeCompare(b.one.day!))[0]
  const count = spelled(live.length)
  return (
    <>
      <SpanHead title={String(year)} name="year" now={isNow ? undefined : 'This year'} step={step}
        facts={!live.length ? (lines.length ? 'Every goal is reached' : 'No goals yet') : <>{count[0].toUpperCase() + count.slice(1)} to reach{next && <span data-private={next.line.hidden}>. Next is <span className="private-text">“{next.one.name}”</span>, {inDays(next.one.day!, today)}</span>}</>} />
      <div className="gs-year">
        <div className="gs-yearhead" aria-hidden><span /><div>{Array.from({ length: 12 }, (_, i) => { const day = `${year}-${String(i + 1).padStart(2, '0')}-01`; return <span key={day} style={{ left: `${pc(day)}%` }}>{noon(day).format('MMM').slice(0, narrow ? 1 : 3)}</span> })}</div></div>
        <ul className="gs-years">
          {shown.map((line) => <YearRow key={line.goal.id} line={line} now={lines.find((one) => one.goal.id === line.goal.id)!} today={today} edge={edge} start={start} whole={whole} pc={pc} onOpen={onOpen} say={say} set={setHeld} save={save} />)}
          <NewRow edge={edge} today={today} />
        </ul>
        {isNow && <div className="gs-now" aria-hidden><span /><div><i style={{ left: `${pc(today)}%` }} /></div></div>}
      </div>
      {lines.length > 0 && <Hours weeks={weeks} asks={asks} have={have} today={today} say={say} />}
      {tip}
    </>
  )
}

function YearRow({ line, now, today, edge, start, whole, pc, onOpen, say, set, save }: {
  line: Line; /** As it is kept, whatever is held of it. */ now: Line; today: string; start: string; edge: string; whole: number; pc: (day: string) => number; onOpen: (id: string) => void
  say: ReturnType<typeof useFollowTip>['say']; set: (held: { line: Line; move: Moved } | null) => void; save: (line: Line, move: Moved | null, said: string) => void
}): React.JSX.Element {
  const { goal, plan, won } = line
  const track = useRef<HTMLDivElement>(null)
  const next = nextOf(plan)
  const dated = plan.checkpoints.filter((one) => dayOfPoint(one))
  const points = dated.filter((one) => dayOfPoint(one)! >= start && dayOfPoint(one)! <= edge)
  const away = dated.length - points.length
  const open = plan.checkpoints.length - dated.length
  // How wide each name is as it is drawn, read again whenever the line or a name is laid out anew.
  const [room, setRoom] = useState<{ track: number; wide: number[] }>({ track: 0, wide: [] })
  const labels = (): HTMLElement[] => [...track.current!.querySelectorAll<HTMLElement>('.gs-lab')]
  useBeforePaint(() => [track.current, ...(track.current ? labels() : [])], () => {
    const read = { track: track.current!.clientWidth, wide: labels().map((one) => one.offsetWidth) }
    setRoom((was) => (was.track === read.track && was.wide.join() === read.wide.join() ? was : read))
  }, [points.map((one) => `${one.id} ${one.name}`).join()])
  const fit = namesFit(points.map((one, i) => ({ at: (pc(dayOfPoint(one)!) / 100) * room.track, wide: room.wide[i] ?? 0 })), room.track, [points.findIndex((one) => one.id === next?.id), points.length - 1])

  const daysOf = (px: number): number => Math.round((px / track.current!.clientWidth) * whole)
  const pointSaid = (one: Checkpoint, move: Moved): string => `“${one.name}” is on ${dayFull(move.points[0].day)} now`
  const lineSaid = (move: Moved): string => { const last = endsOn({ ...now.goal, goalAt: move.to ?? now.goal.goalAt }, withMove(now, move).plan); return last ? `${goal.title} runs to ${dayFull(last)} now` : `${goal.title} is moved` }
  /** Held by the pointer: `to` says what so many days along would make of it. */
  const grab = (event: React.PointerEvent<HTMLElement>, to: (by: number) => Moved | null, said: (move: Moved) => string, words: (move: Moved) => React.ReactNode): void => {
    let move: Moved | null = null
    const y = track.current!.getBoundingClientRect().top
    hold(event, (x) => {
      move = to(daysOf(x))
      if (!move) return
      set({ line: now, move })
      say({ x: event.clientX + x, y, words: words(move) })
    }, (kept) => {
      say(null)
      if (kept && move) save(now, move, said(move))
      else (chime('stay'), set(null))
    })
  }
  const byKey = (event: React.KeyboardEvent, to: (by: number) => Moved | null, said: (move: Moved) => string): void => {
    const by = event.altKey || event.metaKey || event.ctrlKey ? 0 : { ArrowLeft: -7, ArrowRight: 7 }[event.key]
    if (!by) return
    event.preventDefault()
    const move = to(by)
    if (move) (say(null), save(now, move, said(move)))
  }
  const tell = (el: HTMLElement, words: React.ReactNode): void => { const box = el.getBoundingClientRect(); say({ x: box.left + box.width / 2, y: box.top + 2, words }) }
  const last = plan.checkpoints.at(-1)
  const lineTo = (by: number): Moved | null => moveLine(now.goal, now.plan, by, today, edge)
  const moves = !won && !!lineTo(0)
  const ends = line.to ?? (dated.length ? dayOfPoint(dated.at(-1)!)! : line.from)
  const [from, to] = [pc(line.from), pc(ends)]
  return (
    <li data-goal-row={goal.id} data-goal-year={goal.id} data-private={line.hidden}>
      <GoalName line={line} onOpen={onOpen} small={<>
        {won ? `Reached ${dayMonth(goal.closedAt!)}` : weekMinutes(plan) ? `${mins(weekMinutes(plan))} a week` : 'Nothing every week'}
        {!won && line.to && line.to < today && <><br /><span className="g-late">{inDays(line.to, today)}</span></>}
        {!won && open > 0 && <><br />{num(open)} without a date</>}
        {away > 0 && <><br />{num(away)} in another year</>}
      </>} />
      <div ref={track} className="gs-track">
        {!line.to && !won && <span className="gs-open" style={{ left: `${Math.max(from, to)}%` }} aria-hidden />}
        {moves ? (
          <button type="button" data-goal-line={goal.id} aria-label={`${goal.title}, ${dayFull(line.from)} to ${dayFull(ends)}`} className="gs-line" data-own-focus="" style={{ left: `${from}%`, width: `${to - from}%` }}
            onPointerDown={(event) => grab(event, lineTo, lineSaid, (move) => { const end = withMove(now, move); return <><b>{goal.title}</b> {end.to ? `to ${dayFull(end.to)}` : 'moved'}</> })}
            onKeyDown={(event) => byKey(event, lineTo, lineSaid)}
            onPointerEnter={(event) => event.buttons === 0 && say({ x: event.clientX, y: event.currentTarget.getBoundingClientRect().top, words: <><b>{goal.title}</b><br />{dayFull(line.from)} to {line.to ? dayFull(line.to) : 'no day yet'}<small>Drag the line to move all of it, or press ← →</small></> })}
            onPointerLeave={(event) => event.buttons === 0 && say(null)} onFocus={(event) => event.currentTarget.matches(':focus-visible') && tell(event.currentTarget, <><b>{goal.title}</b><small>← → move all of it a week</small></>)} onBlur={() => say(null)} />
        ) : <span className="gs-line" data-still style={{ left: `${from}%`, width: `${to - from}%` }} />}
        {points.map((one, i) => {
          const day = dayOfPoint(one)!
          const late = isLate(one, today)
          const markTo = (by: number): Moved | null => moveMark(now.goal, now.plan, one.id, plusDays(now.plan.checkpoints.find((point) => point.id === one.id)!.day!, by), today, edge)
          const words = <PointSaid point={one} today={today} day={dayFull(day)} move={!one.reached && !won} />
          const still = !!one.reached || won
          return (
            <span key={one.id} className="contents">
              <RowMenu items={[
                !won && { label: one.reached ? 'Not reached after all' : 'I reached it', run: () => reachPoint(goal.id, now.plan, one) },
                { label: 'Open the goal', run: () => (chime('open'), onOpen(goal.id)) }
              ]}><button type="button" data-goal-mark={one.id} data-late={late || undefined} data-still={still || undefined} aria-label={`${one.name}, ${dayFull(day)}`} className="gs-mark" data-own-focus="" style={{ left: `${pc(day)}%` }}
                onClick={() => (chime('open'), onOpen(goal.id))}
                onPointerDown={(event) => !still && grab(event, markTo, (move) => pointSaid(one, move), (move) => <><b>{one.name}</b> {dayFull(move.points[0].day)}</>)}
                onKeyDown={(event) => !still && byKey(event, markTo, (move) => pointSaid(one, move))}
                onPointerEnter={(event) => event.buttons === 0 && tell(event.currentTarget, words)} onPointerLeave={(event) => event.buttons === 0 && say(null)}
                onFocus={(event) => event.currentTarget.matches(':focus-visible') && tell(event.currentTarget, words)} onBlur={() => say(null)}>
                <Stone on={!!one.reached} goal={won && one.id === last?.id} />
              </button></RowMenu>
              <span className="gs-lab private-text" aria-hidden data-quiet={!fit[i].said || undefined} style={{ left: `calc(${pc(day)}% + ${fit[i].shift.toFixed(1)}px)` }}>{one.name}</span>
            </span>
          )
        })}
        {!plan.checkpoints.length && !won && <button type="button" className="g-quiet gs-first" onClick={() => (chime('open'), onOpen(goal.id))}>No checkpoint yet. Add one</button>}
      </div>
    </li>
  )
}

/** The line that is not there yet: named where it will stand, with the day it is for. */
function NewRow({ today, edge }: { today: string; edge: string }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const [words, setWords] = useState('')
  const [day, setDay] = useState<string | null>(null)
  const kept = useKept()
  const hint = useHint('goal', open && !words)
  const row = useRef<HTMLLIElement>(null)
  const close = (): void => (setOpen(false), setWords(''), setDay(null), kept.set([]))
  if (!open) return <li className="gs-more"><button type="button" className="g-quiet" data-goal-new onClick={() => (chime('tap'), setOpen(true))}><Plus />New goal</button></li>
  const read = named(words)
  const said = read.day ?? day
  const add = async (): Promise<void> => {
    if (!read.name) return
    const id = await haligtree.newGoal(read.name, said)
    if (!id) return
    chime('goal')
    toast(said ? `A goal for ${dayFull(said)}: log as you go` : `“${read.name}” is under “Someday”, until it has a day`, () => void haligtree.dropGoal(id))
    close()
  }
  return (
    <li ref={row} className="gs-more" data-goal-adding="year">
      <TaskInput autoFocus value={words} onChange={setWords} kept={kept} label="Name the goal" placeholder={hint} teach={false} className="min-w-0 flex-1 text-foreground"
        onKeyDown={(event) => {
          event.stopPropagation()
          if (event.key === 'Escape') return (event.preventDefault(), chime('tap'), close())
          if (event.key === 'Enter' && words.trim()) (event.preventDefault(), void add())
        }}
        onBlur={(event) => { const into = event.relatedTarget as Element | null; if (!words.trim() && !row.current?.contains(into) && !into?.closest('[data-slot="popover-content"]')) close() }} />
      {/* Typed after the name, the day is said there already. */}
      {!read.day && <DatePicker chip value={said ? `${said}T12:00` : null} suggest={['in 3 months', 'in 6 months']} tip="The day you want it by, or type it after the name: “by 9 july”" onChange={(iso) => (setDay(iso && dayKey(iso)), row.current?.querySelector('input')?.focus())}
        className={`g-when ${said ? '' : 'g-ask'}`}>{said ? `by ${said > edge || said < today ? dayFull(said) : dm(said)}` : 'Add a date'}</DatePicker>}
      <small>↵ adds it</small>
    </li>
  )
}

/** The hours all the goals ask for, a bar a week, and the line of the hours you have, dragged or typed. */
function Hours({ weeks, asks, have: kept, today, say }: { weeks: string[]; asks: number[]; have: number; today: string; say: ReturnType<typeof useFollowTip>['say'] }): React.JSX.Element {
  const [held, setHeld] = useState<{ have: number; tall: number } | null>(null)
  const [typed, setTyped] = useState<string | null>(null)
  const [put, setPut] = useState<{ have: number; was: number } | null>(null)
  const bars = useRef<HTMLDivElement>(null)
  // Let go, it stays where it was let go until the setting says so.
  const have = held?.have ?? (put && put.was === kept ? put.have : kept)
  const most = Math.max(...asks) / 60
  // How tall the chart is stays as it was while the line is held, so the line never slides away from the hand.
  const tall = held?.tall ?? Math.max(have * 1.25, most, 4) * 1.08
  const set = (hours: number, loud: boolean): void => {
    if (hours === kept) return void chime('stay')
    chime('move')
    setPut({ have: hours, was: kept })
    const back = (): void => (setPut(null), void haligtree.setSettings({ goalHours: kept }))
    const saving = haligtree.setSettings({ goalHours: hours })
    void saving.catch(() => setPut(null))
    if (loud) sayNow(saving, hours ? `You have ${plural(hours, 'hour')} a week now` : 'Your hours a week are not said any more', back)
    else quietly(() => void saving.then(back))
  }
  const now = weeks.indexOf(mondayOf(today))
  const total = asks.reduce((sum, one) => sum + one, 0) / 60
  const over = have ? asks.reduce((sum, one) => sum + Math.max(0, one / 60 - have), 0) : 0
  const at = have || Math.min(MOST, Math.max(1, Math.ceil(most)))
  const tell = (week: number, el: Element): void => {
    const box = el.getBoundingClientRect()
    const extra = asks[week] - have * 60
    say({ x: box.left + box.width / 2, y: bars.current!.getBoundingClientRect().top, words: <><b>Week of {dayFull(weeks[week])}</b><br />{asks[week] ? `${mins(asks[week])} asked` : 'Nothing asked'}{have && asks[week] ? (extra > 0 ? `, ${mins(extra)} too many` : ', and it fits') : ''}</> })
  }
  return (
    <section className="gs-hours mf-island" data-goal-hours>
      <header><h3>Hours your goals ask for, week by week<About what="hours" /></h3>
        <span data-goal-hours-said>{total ? `${num(Math.round(total))} h over the year${have > 0 ? '.' : ''}` : 'Nothing every week yet'}{total > 0 && have > 0 && (over ? <> <i className="gs-hatch" aria-hidden />{num(Math.round(over)) === '0' ? 'Under an hour' : `${num(Math.round(over))} h`} of it does not fit</> : ' All of it fits')}</span></header>
      <div className="gs-hoursbox">
        <div className="gs-mine">
          <p><small>They ask for</small><b data-goal-asked>{hoursSaid(now < 0 ? most * 60 : asks[now])}</b><small>{now < 0 ? 'in the fullest week' : 'a week now'}</small></p>
          <p><small>You have</small><b>
            <input data-goal-have inputMode="numeric" aria-label="Hours you have each week" placeholder="–" value={typed ?? (have ? String(have) : '')} onFocus={(event) => event.currentTarget.select()}
              onChange={(event) => setTyped(event.target.value.replace(/\D/g, '').slice(0, 2))}
              onKeyDown={(event) => { event.stopPropagation(); if (event.key === 'Escape') (event.preventDefault(), setTyped(null)); if (event.key === 'Enter') (event.preventDefault(), event.currentTarget.blur()) }}
              onBlur={() => { if (typed !== null && Math.min(MOST, Number(typed)) !== kept) set(Math.min(MOST, Number(typed)), true); setTyped(null) }} />{' '}h</b><small>a week</small></p>
          {!have && <p className="gs-soft">Type yours, or drag the dashed line.</p>}
        </div>
        <div ref={bars} className="gs-bars" data-held={held ? '' : undefined} data-unsaid={!have || undefined} onPointerLeave={() => !held && say(null)}>
          {weeks.map((week, i) => {
            const hours = asks[i] / 60
            const fits = have ? Math.min(hours, have) : hours
            return <span key={week} data-goal-week={week} onPointerEnter={(event) => !held && event.buttons === 0 && tell(i, event.currentTarget)}><u style={{ height: `${((hours - fits) / tall) * 100}%` }} data-on={hours > fits} /><i style={{ height: `${(fits / tall) * 100}%` }} /></span>
          })}
          <button type="button" role="slider" data-goal-have-line aria-label="Hours you have each week" aria-valuemin={1} aria-valuemax={MOST} aria-valuenow={at} aria-valuetext={have ? plural(have, 'hour') : 'Not said yet'} className="gs-have" data-own-focus="" style={{ bottom: `${(at / tall) * 100}%` }}
            onPointerDown={(event) => {
              const [scale, first, room] = [tall, at, bars.current!.clientHeight]
              let to = first
              hold(event, (_x, y) => { to = Math.max(1, Math.min(MOST, Math.round(first - (y / room) * scale))); setHeld({ have: to, tall: scale }) }, (done) => (setHeld(null), done ? set(to, true) : chime('stay')))
            }}
            onKeyDown={(event) => {
              const by = { ArrowUp: 1, ArrowDown: -1 }[event.key]
              if (!by || event.altKey || event.metaKey || event.ctrlKey) return
              event.preventDefault()
              set(Math.max(1, Math.min(MOST, at + by)), false)
            }}><i /></button>
        </div>
      </div>
    </section>
  )
}
