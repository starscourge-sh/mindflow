import { useState, type KeyboardEvent } from 'react'
import { Calendar, ChevronLeft, ChevronRight, Minus, Plus, Repeat, Sun, X } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { chime } from '@/lib/sound'
import { clock, dayjs } from '../../../../main/dates'
import { readTask } from '../../../../main/task-words'
import { dayLong, daysSaid, doneIn, mins, mondayOf, oddSaid, oddWeeks, plan as change, plusDays, practisedIn, ruleOn, stepFor, WEEK, weekMinutes, weekSaid, type Practice } from '@/lib/goal-plan'
import { Pick, POP, PopIsland, useAdding, useHint, Word } from './goal-marks'
import { moved, type Of } from './goal-checkpoints'
import { RowMenu, type RowItem } from './row-menu'
import { SortableList, SortableRow } from './sortable'
import { refuse, Rolling, Tip } from './ui'

/**
 * “Every week” on a goal's page: its practices, each with its days, its time if it has one and how long it takes; one
 * week that is different; and what each leads to, the next step of the next checkpoint.
 */
const [LEAST, MOST] = [5, 12 * 60]
const clockOf = (at: string): string => clock(`2000-01-01T${at}`)
/** A time typed the way a task's is read: “7:30”, “9 pm”, “noon”. */
const timeIn = (words: string): string | null => {
  const read = readTask(`x at ${words}`)
  return read.due && !read.allDay ? dayjs(read.due).format('HH:mm') : null
}
const HOURS = Array.from({ length: 18 }, (_, n) => `${String(n + 6).padStart(2, '0')}:00`)

/** When a practice is asked for: a time of day, or any, and then it only waits in Today. */
function When({ name, at, onPick }: { name: string; at: string | null; onPick: (at: string | null) => void }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const pick = (time: string | null): void => (chime('tap'), setOpen(false), onPick(time))
  const typed = (event: KeyboardEvent<HTMLInputElement>): void => {
    event.stopPropagation()
    if (event.key !== 'Enter') return
    event.preventDefault()
    const time = timeIn(event.currentTarget.value)
    if (time) pick(time)
    else refuse(`“${event.currentTarget.value.trim()}” is no time. Try 7:30`)
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tip label={at ? 'Asked then, and on your Calendar' : 'Give it a time'}>
        <PopoverTrigger asChild><button type="button" data-practice-time className={`g-when ${at ? '' : 'g-ask'}`}>{at ? clockOf(at) : 'Any time'}</button></PopoverTrigger>
      </Tip>
      <PopoverContent align="end" className={POP}>
        <p className="px-2 pt-1 pb-1.5 text-pretty">What time is {name ? `“${name}”` : 'it'}?</p>
        <PopIsland compact><Pick icon={<Sun strokeWidth={1.75} />} label="Any time" note="It waits in Today all day" on={!at} onPick={() => pick(null)} /></PopIsland>
        <PopIsland compact>
          <div className="g-hours">{HOURS.map((hour) => <button key={hour} type="button" aria-pressed={at === hour} onClick={() => pick(hour)}>{clockOf(hour).replace(':00 ', ' ')}</button>)}</div>
          <input data-practice-time-typed aria-label="Type a time" placeholder="or type 7:30" defaultValue={at && !HOURS.includes(at) ? clockOf(at) : ''} onKeyDown={typed} className="w-full bg-transparent px-2 py-1.5 outline-none placeholder:text-muted-foreground" />
        </PopIsland>
        <p className="px-2 pt-1 pb-1 text-meta text-muted-foreground text-pretty">With a time, it stands on your Calendar and the app asks you once, then.</p>
      </PopoverContent>
    </Popover>
  )
}

/** How long each time, five minutes a press. */
const Minutes = ({ min, onChange }: { min: number; onChange: (min: number) => void }): React.JSX.Element => (
  <span className="g-min">
    <button type="button" aria-label="Shorter" disabled={min <= LEAST} onClick={() => (chime('tap'), onChange(Math.max(LEAST, min - 5)))}><Minus /></button>
    <Rolling text={mins(min)} />
    <button type="button" aria-label="Longer" disabled={min >= MOST} onClick={() => (chime('tap'), onChange(Math.min(MOST, min + 5)))}><Plus /></button>
  </span>
)

/** The seven days on a line, the ones it is on filled. */
const Days = ({ name, days, onChange }: { name: string; days: number[]; onChange: (days: number[]) => void }): React.JSX.Element => (
  <span role="group" aria-label={`Days of ${name}`} className="g-days">
    {WEEK.map((day) => {
      const on = days.includes(day)
      return <button key={day} type="button" aria-pressed={on} aria-label={dayLong(day)} data-day={day} data-letter={dayLong(day)[0]} onClick={() => (chime(on ? 'untuck' : 'tuck'), onChange(on ? days.filter((one) => one !== day) : [...days, day]))}><i /></button>
    })}
  </span>
)

/** What a session of it leads to: its next step; or, with steps waiting that belong to none, the way to give it one. */
function Next({ goal, plan, today, practice }: Of & { practice: Practice }): React.JSX.Element | null {
  const step = stepFor(plan, practice.id, today, today)
  const waiting = plan.checkpoints.filter((one) => !one.reached).flatMap((point) => plan.steps.filter((one) => one.checkpoint === point.id && !one.done).map((one) => ({ one, point })))
  if (step && !step.done && practisedIn(plan).length === 1) return <span className="g-note" data-still>Next: {step.title}</span>
  if (!waiting.length || practisedIn(plan).length === 1) return null
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" data-practice-next className="g-note" data-ask={(!step || !!step.done) || undefined}>{step && !step.done ? `Next: ${step.title}` : 'Give it a step'}</button>
      </PopoverTrigger>
      <PopoverContent align="start" className={POP}>
        <p className="px-2 pt-1 pb-1.5 text-pretty">Steps to do in “{practice.name}”</p>
        <PopIsland compact>
          <div className="max-h-64 overflow-y-auto">
            {waiting.map(({ one, point }) => {
              const on = doneIn(plan, one, practice.id)
              return <Pick key={one.id} many label={one.title} note={point.name} on={on} onPick={() => (chime('tap'), void change(goal, 'whenStep', [one.id, on ? {} : { session: practice.id }]))} />
            })}
          </div>
        </PopIsland>
      </PopoverContent>
    </Popover>
  )
}

function Row({ week, won, ...of }: Of & { practice: Practice; week: string | null; won: boolean }): React.JSX.Element {
  const { goal, hidden, still, practice } = of
  const rule = week ? ruleOn(practice, week) : practice
  const set = (patch: { days?: number[]; min?: number }): void => void change(goal, 'setPractice', [practice.id, patch, ...(week ? [week] : [])] as never)
  const days = (next: number[]): void => (next.length || week ? set({ days: next }) : refuse('Keep one day, or stop the practice'))
  const stop = (): void => (chime('away'), void change(goal, 'stopPractice', [practice.id], `“${practice.name}” is stopped`))
  const menu = (): RowItem[] => [
    { label: 'Open its task', run: () => window.api.openInHome('task', practice.id) },
    !still && !won && { label: 'Stop it', danger: true, run: stop }
  ]
  return (
    <RowMenu items={menu}>
      <div role="listitem" className="g-pr" data-practice={practice.id}>
        <div>
          {week || still ? <b className={hidden ? 'private-text' : ''}>{practice.name}</b>
            : <Word label="Practice" value={practice.name} hidden={hidden} className="font-medium" onSave={(name) => void change(goal, 'setPractice', [practice.id, { name }])} />}
          {!week && !still && !won && <Next {...of} />}
        </div>
        {won || still ? (
          <span className="g-goes">
            {won && !practice.goes ? 'Stopped with the goal' : `${daysSaid(practice.days)}, ${mins(practice.min)}${won ? ', still going' : ''}`}
            {won && <button type="button" className="g-go" onClick={() => (chime(practice.goes ? 'off' : 'on'), void change(goal, 'setPractice', [practice.id, { goes: !practice.goes }], practice.goes ? `“${practice.name}” is stopped` : `“${practice.name}” goes on`))}>{practice.goes ? 'Stop it' : <><Repeat />Keep it going</>}</button>}
          </span>
        ) : <>
          <Days name={practice.name} days={rule.days} onChange={days} />
          {week ? <span /> : <When name={practice.name} at={practice.at} onPick={(at) => void change(goal, 'setPractice', [practice.id, { at }], at ? `“${practice.name}” is at ${clockOf(at)}` : `“${practice.name}” has no time: it waits in Today`)} />}
          <Minutes min={rule.min} onChange={(min) => set({ min })} />
          {week ? <span /> : <Tip label="Stop it"><button type="button" aria-label={`Stop ${practice.name}`} className="g-out" onClick={stop}><X /></button></Tip>}
        </>}
      </div>
    </RowMenu>
  )
}

/** A practice being written: a field with letters to pick, nothing like the rows it will join. */
function NewPractice({ goal }: { goal: string }): React.JSX.Element {
  const { on, set } = useAdding()
  const open = on === `pr:${goal}`
  const [now, setNow] = useState<{ name: string; days: number[]; min: number; at: string | null }>({ name: '', days: [], min: 30, at: null })
  const hint = useHint('practice', open && !now.name)
  if (!open) return <button type="button" data-goal-add={`pr:${goal}`} className="g-quiet" onClick={() => (chime('tap'), set(`pr:${goal}`))}><Plus />Add a practice</button>
  const add = (): void => {
    if (!now.name.trim()) return refuse('Give it a name first')
    if (!now.days.length) return refuse('Pick the days you will do it')
    chime('added')
    void change(goal, 'addPractice', [{ ...now, name: now.name.trim() }], `“${now.name.trim()}” is added, ${daysSaid(now.days).replace(/^[EO]/, (one) => one.toLowerCase())}`)
    setNow({ name: '', days: [], min: 30, at: null })
    set(null)
  }
  const flip = (day: number): void => (chime('tap'), setNow({ ...now, days: now.days.includes(day) ? now.days.filter((one) => one !== day) : [...now.days, day] }))
  return (
    <form data-goal-adding={`pr:${goal}`} className="g-newpr" onSubmit={(event) => (event.preventDefault(), add())} onKeyDown={(event) => { event.stopPropagation(); if (event.key === 'Escape') (event.preventDefault(), chime('tap'), set(null)) }}>
      <input autoFocus autoComplete="off" spellCheck={false} aria-label="What will you do?" placeholder={hint} value={now.name} onChange={(event) => setNow({ ...now, name: event.target.value })}
        onKeyDown={(event) => { if (event.key === 'Backspace' && !now.name) (event.preventDefault(), set(null)) }} />
      <span role="group" aria-label="On which days" className="g-letters">{WEEK.map((day) => <button key={day} type="button" aria-pressed={now.days.includes(day)} aria-label={dayLong(day)} onClick={() => flip(day)}>{dayLong(day)[0]}</button>)}</span>
      <When name={now.name.trim()} at={now.at} onPick={(at) => setNow({ ...now, at })} />
      <Minutes min={now.min} onChange={(min) => setNow({ ...now, min })} />
      <button type="submit" className="g-go">Add</button>
    </form>
  )
}

/** The week being changed on its own, and the way to the ones beside it. */
function WeekBar({ week, today, onWeek }: { week: string; today: string; onWeek: (week: string | null) => void }): React.JSX.Element {
  const step = (by: number): void => (chime('slide'), onWeek(plusDays(week, by)))
  return (
    <div className="g-oneweek" data-one-week={week}>
      <button type="button" className="g-out" aria-label="The week before" disabled={week <= mondayOf(today)} onClick={() => step(-7)}><ChevronLeft /></button>
      <b>{weekSaid(week)}</b>
      <button type="button" className="g-out" aria-label="The week after" onClick={() => step(7)}><ChevronRight /></button>
      <span>Only this week changes</span>
      <button type="button" className="g-go" onClick={() => (chime('settled'), onWeek(null))}>Done</button>
    </div>
  )
}

/** All of it. `won`: the goal is reached, so each practice says whether it goes on. */
export function Weekly({ won = false, ...of }: Of & { won?: boolean }): React.JSX.Element {
  const { goal, plan, today, still } = of
  const [week, setWeek] = useState<string | null>(null)
  const on = practisedIn(plan)
  const waiting = plan.practices.filter((one) => one.over === 'maybe')
  const quiet = won || !!still
  const total = weekMinutes(plan, week ?? undefined)
  return (
    <div data-goal-weekly={goal}>
      {week && <WeekBar week={week} today={today} onWeek={setWeek} />}
      {on.length > 0 && !quiet && (
        <div className="g-letters7" aria-hidden>{WEEK.map((day) => <span key={day}>{dayLong(day)[0]}</span>)}{total > 0 && <b data-week-total>{mins(total)} {week ? 'this week' : 'a week'}</b>}</div>
      )}
      <div role="list">
        <SortableList items={on} keyOf={(one) => one.id} onMove={week || quiet ? undefined : (id, target, after) => void change(goal, 'orderSteps', [moved(on.map((one) => one.id), id, target, after)])}>
          {(rows) => rows.map((one) => <SortableRow key={one.id} id={one.id} grip={false}><Row {...of} practice={one} week={week} won={won} /></SortableRow>)}
        </SortableList>
      </div>
      {!quiet && !week && oddWeeks(plan, today).map((monday) => (
        <p key={monday} className="g-odd" data-odd-week={monday}>
          <span><b>{weekSaid(monday)} is different:</b> {oddSaid(plan, monday)}</span>
          <button type="button" className="g-go" onClick={() => (chime('slide'), setWeek(monday))}>Change</button>
          <button type="button" className="g-go" onClick={() => (chime('back'), void change(goal, 'normalWeek', [monday], `${weekSaid(monday)} is a normal week again`))}>Back to normal</button>
        </p>
      ))}
      {waiting.length > 0 && !quiet && (
        <p className="g-odd" data-practices-maybe>
          <span>{waiting.map((one) => `“${one.name}”`).join(', ')} {waiting.length === 1 ? 'waits' : 'wait'} in Maybe</span>
          <button type="button" className="g-go" onClick={() => (chime('on'), void change(goal, 'takeUp', [], waiting.length === 1 ? `“${waiting[0].name}” is back in your week` : 'Back in your week'))}>Take {waiting.length === 1 ? 'it' : 'them'} up</button>
        </p>
      )}
      {!quiet && !week && (
        <div className="g-under"><NewPractice goal={goal} />{on.length > 0 && <button type="button" data-one-week-ask className="g-quiet" onClick={() => (chime('slide'), setWeek(mondayOf(today)))}><Calendar strokeWidth={1.75} />Change just one week</button>}</div>
      )}
    </div>
  )
}
