import { useRef, useState, type ReactNode } from 'react'
import { Calendar, ChevronRight, Circle, Plus, Repeat } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { haligtree } from '@/lib/haligtree'
import { chime } from '@/lib/sound'
import { dayKey, noon, num } from '../../../../main/dates'
import { dayFull, daysSaid, dm, inDays, isLate, named, nextOf, plan as change, plusDays, practisedIn, reach, weekdayOf, type Checkpoint, type GoalPlan, type PlanStep } from '@/lib/goal-plan'
import { DatePicker } from './date-picker'
import { HINTS, Pick, POP, PopIsland, Tick, Word, useAdding, useHint } from './goal-marks'
import { placeFor } from './picker-at'
import { RowMenu, type RowItem } from './row-menu'
import { SortableList, SortableRow, TileCell, TileGrid } from './sortable'
import { TaskInput, useKept } from './task-input'
import { Tip, toast, undoably } from './ui'

/**
 * A goal's checkpoints and the steps under each: as a tree under its row in the list, and in a row across its own page.
 * One set of parts for both: the stone, the step's circle, the dashed line that adds one, and when a step is done.
 */
export type Of = { goal: string; plan: GoalPlan; today: string; /** The goal is private: its names blurred with it. */ hidden?: boolean; /** Reached, on ice or over: read, not added to. */ still?: boolean }
const SAY_DAY = ['in 2 weeks', 'in 1 month', 'in 3 months']
const noonOf = (day: string): string => `${day}T12:00`

/** A line that is not there yet: pressed, it is typed into in place. ↵ adds it and stays for the next one. */
export function Adder({ k, what, label, dated, point, onAdd, className = '' }: { k: string; what: keyof typeof HINTS; label: string
  /** A day can be picked beside the words too. */ dated?: boolean; /** Its dash is a checkpoint's. */ point?: boolean
  onAdd: (words: string, day: string | null) => void; className?: string }): React.JSX.Element {
  const { on, set } = useAdding()
  const open = on === k
  const [words, setWords] = useState('')
  const [day, setDay] = useState<string | null>(null)
  const kept = useKept()
  const hint = useHint(what, open && !words)
  const box = useRef<HTMLDivElement>(null)
  const dash = <i aria-hidden className="g-dash" data-point={point || undefined} />
  const close = (): void => (setWords(''), setDay(null), kept.set([]), set(null))
  if (!open) return (
    <div role="listitem" className={`g-adder ${className}`}><button type="button" data-goal-add={k} onClick={(event) => (event.stopPropagation(), chime('tap'), set(k))}>{dash}{label}</button></div>
  )
  const said = named(words).day ?? day
  return (
    <div ref={box} role="listitem" data-goal-adding={k} className={`g-adder ${className}`} onClick={(event) => event.stopPropagation()}>
      {dash}
      <TaskInput autoFocus value={words} onChange={setWords} kept={kept} label={label} placeholder={hint} teach={false} className="min-w-0 flex-1 text-foreground"
        onKeyDown={(event) => {
          event.stopPropagation()
          if (event.key === 'Escape' || (event.key === 'Backspace' && !words)) return (event.preventDefault(), chime('tap'), close())
          if (event.key !== 'Enter' || !words.trim()) return
          event.preventDefault()
          onAdd(words, said)
          setWords(''); setDay(null); kept.set([])
        }}
        // Left empty, it is a line to press again; its own calendar is no leaving.
        onBlur={(event) => {
          const into = event.relatedTarget as Element | null
          if (!words.trim() && !box.current?.contains(into) && !into?.closest('[data-slot="popover-content"]')) close()
        }} />
      {dated && (
        <DatePicker chip value={said ? noonOf(said) : null} suggest={SAY_DAY} onChange={(iso) => (setDay(iso && dayKey(iso)), box.current?.querySelector('input')?.focus())}
          tip="Pick a day, or type it after the name: “21 aug”" className={`g-when ${said ? '' : 'g-ask'}`}>{said ? dm(said) : 'Add a date'}</DatePicker>
      )}
    </div>
  )
}

/** A checkpoint's day: how far off it is, pressed to change it; the day it was reached, once it is. */
export function PointDay({ goal, point, today, short, className = '' }: { goal: string; point: Checkpoint; today: string; /** The day itself, where how far off it is stands under it. */ short?: boolean; className?: string }): React.JSX.Element {
  if (point.reached) return <span className={`g-when ${className}`}>{dm(point.reached)}</span>
  const late = isLate(point, today)
  return (
    <DatePicker chip value={point.day && noonOf(point.day)} suggest={SAY_DAY} tip={point.day ? `${dayFull(point.day)}. Press to change it` : 'It needs no date; with one, it is on your Calendar'}
      onChange={(iso) => void change(goal, 'dayCheckpoint', [point.id, iso && dayKey(iso)], iso ? `“${point.name}” is for ${dm(dayKey(iso))}` : `“${point.name}” has no date now`)}
      className={`g-when ${point.day ? (late ? 'g-late' : '') : 'g-ask'} ${className}`}>{!point.day ? 'Add a date' : short ? dm(point.day) : inDays(point.day, today)}</DatePicker>
  )
}

/** When a step is done: in one of the goal's weekly sessions, on a day of its own, or never by the clock: only a tick. */
function StepWhen({ goal, plan, step, today }: Of & { step: PlanStep }): React.JSX.Element | null {
  const [open, setOpen] = useState(false)
  const [picking, setPicking] = useState<DOMRect | null>(null)
  const button = useRef<HTMLButtonElement>(null)
  if (step.done) return null
  const practices = practisedIn(plan)
  // With one practice, a step nobody spoke for is done in it: there is nothing to choose.
  const within = step.day ? undefined : practices.find((one) => one.id === step.session) ?? (step.session === null && practices.length === 1 ? practices[0] : undefined)
  const said = !step.day && practices.length > 1 && within
  const set = (when: { day: string } | { session: string } | Record<string, never>): void => {
    chime('tap')
    setOpen(false)
    void change(goal, 'whenStep', [step.id, when])
  }
  const note = step.day ? <><Calendar strokeWidth={1.75} /><span>{step.day === today ? 'Today' : `${weekdayOf(step.day).slice(0, 3)} ${dm(step.day)}`}</span></> : said ? <><Repeat strokeWidth={1.75} /><span className="private-text">{said.name}</span></> : 'When?'
  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button ref={button} type="button" data-step-when data-ask={(!step.day && !said) || undefined} className={`g-note ${step.day && step.day < today ? 'g-late' : ''}`} onClick={(event) => event.stopPropagation()}>{note}</button>
        </PopoverTrigger>
        <PopoverContent align="start" className={POP} onClick={(event) => event.stopPropagation()}>
          <p className="px-2 pt-1 pb-1.5 text-pretty">When will you do “{step.title}”?</p>
          {practices.length > 0 && <PopIsland compact>{practices.map((one) => <Pick key={one.id} icon={<Repeat strokeWidth={1.75} />} label={`In “${one.name}”`} note={daysSaid(one.days)} on={one === within} onPick={() => set({ session: one.id })} />)}</PopIsland>}
          <PopIsland compact>
            <Pick icon={<Calendar strokeWidth={1.75} />} label={step.day ? `On ${dayFull(step.day)}` : 'On a day of its own'} note="Then it is a task in Today" on={!!step.day} onPick={() => (setOpen(false), setPicking(button.current!.getBoundingClientRect()))} />
            <Pick icon={<Circle strokeWidth={1.75} />} label="No day, only a tick" on={!within && !step.day} onPick={() => set({})} />
          </PopIsland>
        </PopoverContent>
      </Popover>
      {picking && <DatePicker place={picking} onClose={() => setPicking(null)} value={step.day && noonOf(step.day)} suggest={['tomorrow', 'in 3 days', 'in 1 week']} onChange={(iso) => iso && set({ day: dayKey(iso) })} />}
    </>
  )
}

export const tickStep = (step: PlanStep): void => {
  chime(step.done ? 'back' : 'done')
  if (step.done) void undoably(haligtree.saveTask(step.id, { status: 'open' }), () => void haligtree.doneTask(step.id))
  else void undoably(haligtree.doneTask(step.id), (was) => void haligtree.undoneTask(step.id, was))
}
/** A step taken away: into the Bin, as every task goes, its Undo with it. */
export const dropStep = (step: PlanStep): void => {
  chime('away')
  void haligtree.saveTask(step.id, { status: 'dropped' }).then(() => toast(`“${step.title}” is in the Bin`, () => void haligtree.restore('task', step.id)))
}

/** The steps under a checkpoint, each ticked, reworded and carried where it stands, and the line that adds one. */
export function Steps({ goal, plan, today, hidden, still, point }: Of & { point: Checkpoint }): React.JSX.Element {
  const steps = plan.steps.filter((one) => one.checkpoint === point.id)
  const adds = !still && !point.reached
  return (
    <div role="list" className="g-steps" data-steps={point.id}>
      <SortableList items={steps} keyOf={(one) => one.id} onMove={still ? undefined : (id, target, after) => void change(goal, 'orderSteps', [moved(steps.map((one) => one.id), id, target, after)])}>
        {(rows) => rows.map((step, at) => (
          <SortableRow key={step.id} id={step.id} grip={false}>
            <RowMenu items={(): RowItem[] => [
              { label: step.done ? 'Not done after all' : 'Mark it done', run: () => tickStep(step) },
              { label: 'Open its task', run: () => window.api.openInHome('task', step.id) },
              'separator',
              { label: 'Move to Bin', danger: true, run: () => dropStep(step) }
            ]}>
              <div role="listitem" className="g-step" data-step={step.id} data-last={(!adds && at === rows.length - 1) || undefined}>
                <Tick on={!!step.done} name={step.title} onPress={() => tickStep(step)} />
                <div>
                  <Word label="Step" value={step.title} done={!!step.done} hidden={hidden || step.private} onSave={(title) => void undoably(haligtree.saveTask(step.id, { title }), () => void haligtree.saveTask(step.id, { title: step.title }))} onEmpty={() => dropStep(step)} />
                  {!still && !point.reached && <StepWhen goal={goal} plan={plan} today={today} step={step} />}
                </div>
              </div>
            </RowMenu>
          </SortableRow>
        ))}
      </SortableList>
      {adds && <Adder k={`step:${point.id}`} what="step" label="Add a step" className="g-step" onAdd={(words) => addStep(goal, point.id, words)} />}
    </div>
  )
}
export function addStep(goal: string, point: string | null, words: string, /** Picked beside the words: read as if it had been typed after them. */ day?: string | null): void {
  chime('tap')
  const text = day && !named(words).day ? `${words.trim()} ${noon(day).format('D MMMM YYYY')}` : words
  void change(goal, 'addStep', [point, text, named(text).plain])
}

/** These ids with one carried beside another. */
export function moved(ids: string[], id: string, target: string, after: boolean): string[] {
  const rest = ids.filter((one) => one !== id)
  rest.splice(rest.indexOf(target) + (after ? 1 : 0), 0, id)
  return rest
}
/** The checkpoints in a new order: the days stay where they are, and the ones with a date take them in turn. */
function order(goal: string, points: Checkpoint[], ids: string[]): void {
  const open = points.filter((one) => !one.reached)
  const days = open.flatMap((one) => one.day ?? []).sort()
  const byId = new Map(open.map((one) => [one.id, one]))
  const next = ids.map((id) => ({ ...byId.get(id)!, day: byId.get(id)!.day ? days.shift()! : null }))
  void change(goal, 'orderCheckpoints', [inOrder(points, next).map(({ id, day }) => ({ id, day }))])
}
const addPoint = (goal: string, words: string, day: string | null): void => {
  chime('mark')
  void change(goal, 'addCheckpoint', [named(words).name, day])
}
const dropPoint = (goal: string, plan: GoalPlan, point: Checkpoint): void => {
  chime('away')
  const n = plan.steps.filter((one) => one.checkpoint === point.id).length
  void change(goal, 'dropCheckpoint', [point.id], `“${point.name}” is gone${n ? `, with its ${n === 1 ? 'step' : `${num(n)} steps`}` : ''}`)
}
export function reachPoint(goal: string, plan: GoalPlan, point: Checkpoint): void {
  reach(goal, point, !point.reached, !point.reached && plan.checkpoints.every((one) => one === point || one.reached))
}
/** What a right press on a checkpoint offers, in the list and on the page. */
function pointMenu(of: Of, point: Checkpoint, more: { add: () => void; redate: (at: DOMRect) => void }): RowItem[] {
  const { goal, plan, still } = of
  const open = plan.checkpoints.filter((one) => !one.reached).map((one) => one.id)
  const at = open.indexOf(point.id)
  const go = (by: number): void => (chime('shift'), order(goal, plan.checkpoints, moved(open, point.id, open[at + by], by > 0)))
  return [
    { label: point.reached ? 'Not reached after all' : 'I reached it', run: () => reachPoint(goal, plan, point) },
    !still && !point.reached && { label: point.day ? 'Change its date…' : 'Add a date…', run: () => more.redate(placeFor()) },
    !still && !point.reached && { label: 'Add a step', keys: 'S', run: more.add },
    'separator',
    !point.reached && at > 0 && { label: 'Move up', keys: '⌥↑', run: () => go(-1) },
    !point.reached && at >= 0 && at < open.length - 1 && { label: 'Move down', keys: '⌥↓', run: () => go(1) },
    'separator',
    { label: 'Remove the checkpoint', danger: true, run: () => dropPoint(goal, plan, point) }
  ]
}
/** The calendar beside a checkpoint whose menu asked for it. */
export function useRedatePoint(goal: string): [(point: Checkpoint, at: DOMRect) => void, ReactNode] {
  const [asked, setAsked] = useState<{ point: Checkpoint; at: DOMRect } | null>(null)
  return [(point, at) => (chime('open'), setAsked({ point, at })), asked && (
    <DatePicker key={asked.point.id} place={asked.at} onClose={() => setAsked(null)} value={asked.point.day && noonOf(asked.point.day)} suggest={SAY_DAY}
      onChange={(iso) => void change(goal, 'dayCheckpoint', [asked.point.id, iso && dayKey(iso)], iso ? `“${asked.point.name}” is for ${dm(dayKey(iso))}` : `“${asked.point.name}” has no date now`)} />
  )]
}

/** “2 of 5”, pressed to fold open what it counts. */
export const Fold = ({ n, of, open, what, onTurn }: { n: number; of: number; open: boolean; what: string; onTurn: () => void }): React.JSX.Element => (
  // No <button>: in Countdown it stands inside a row that is one.
  <span role="button" tabIndex={0} className="g-fold" aria-expanded={open} aria-label={`${what}: ${n} of ${of}`}
    onPointerDown={(event) => event.stopPropagation()} onClick={(event) => (event.stopPropagation(), chime(open ? 'fold' : 'slide'), onTurn())}
    onKeyDown={(event) => (event.key === 'Enter' || event.key === ' ') && (event.preventDefault(), event.stopPropagation(), chime(open ? 'fold' : 'slide'), onTurn())}>{num(n)} of {num(of)}<ChevronRight strokeWidth={1.75} /></span>
)
/** The “+” in a row's margin. */
export const RowPlus = ({ label, keys, onPress }: { label: string; keys?: string; onPress: () => void }): React.JSX.Element => (
  <Tip label={keys ? `${label}  ${keys}` : label}><button type="button" tabIndex={-1} className="g-plus" aria-label={label} onClick={(event) => (event.stopPropagation(), chime('tap'), onPress())}><Plus /></button></Tip>
)

/** A goal's checkpoints under its row in the list, each folding open to its steps. `open`: which stand open, by id. */
export function PlanTree({ open, onTurn, onOpen, ...of }: Of & { open: (id: string) => boolean; onTurn: (id: string, to?: boolean) => void; onOpen?: () => void }): React.JSX.Element {
  const { goal, plan, today, hidden, still } = of
  const adding = useAdding()
  const [redate, redating] = useRedatePoint(goal)
  const ends = plan.checkpoints.filter((one) => !one.reached)
  const row = (point: Checkpoint, last: boolean): React.JSX.Element => {
    const steps = plan.steps.filter((one) => one.checkpoint === point.id)
    const add = (): void => (onTurn(point.id, true), adding.set(`step:${point.id}`))
    return (
      <div role="listitem" className="g-branch" data-point={point.id} data-last={last || undefined}>
        <RowMenu items={() => pointMenu(of, point, { add, redate: (at) => redate(point, at) })}>
          <div className="g-kid">
            {!still && !point.reached && <RowPlus label="Add a step" onPress={add} />}
            <Tick stone on={!!point.reached} name={`Reached ${point.name}`} tip={point.reached ? 'Not reached after all' : 'Press when you reach it'} onPress={() => reachPoint(goal, plan, point)} />
            <button type="button" className={`g-name cursor-pointer text-left ${hidden ? 'private-text' : ''} ${point.reached ? 'g-done' : ''}`} onClick={onOpen}>{point.name}</button>
            {steps.length > 0 && <Fold what="Steps" n={steps.filter((one) => one.done).length} of={steps.length} open={open(point.id)} onTurn={() => onTurn(point.id)} />}
            <span className="ml-auto"><PointDay goal={goal} point={point} today={today} /></span>
          </div>
        </RowMenu>
        {open(point.id) && (steps.length > 0 || (!still && !point.reached)) && <Steps {...of} point={point} />}
      </div>
    )
  }
  return (
    <div role="list" className="g-tree" data-goal-tree={goal}>
      <SortableList items={ends} keyOf={(one) => one.id} onMove={still ? undefined : (id, target, after) => order(goal, plan.checkpoints, moved(ends.map((one) => one.id), id, target, after))}>
        {(rows) => inOrder(plan.checkpoints, rows).map((point, at) => {
          const last = !!still && at === plan.checkpoints.length - 1
          return point.reached ? <div key={point.id}>{row(point, last)}</div> : <SortableRow key={point.id} id={point.id} grip={false}>{row(point, last)}</SortableRow>
        })}
      </SortableList>
      {!still && <Adder k={`cp:${goal}`} what="point" label="Add a checkpoint" dated point className="g-branch" onAdd={(words, day) => addPoint(goal, words, day)} />}
      {redating}
    </div>
  )
}
/** All of them as they stand, the open ones in the order being carried. */
const inOrder = (all: Checkpoint[], open: Checkpoint[]): Checkpoint[] => {
  const next = [...open]
  return all.flatMap((one) => (one.reached ? [one] : next.shift() ?? []))
}

/** A goal's checkpoints across its own page, a line through them, each with its steps under it. */
export function Points(of: Of): React.JSX.Element {
  const { goal, plan, today, hidden, still } = of
  const adding = useAdding()
  const [redate, redating] = useRedatePoint(goal)
  const open = plan.checkpoints.filter((one) => !one.reached)
  const next = nextOf(plan)
  const cell = (point: Checkpoint): React.JSX.Element => {
    const late = isLate(point, today)
    const add = (): void => adding.set(`step:${point.id}`)
    const near = point === next && !!point.day && point.day <= plusDays(today, 7)
    return (
      <RowMenu items={() => pointMenu(of, point, { add, redate: (at) => redate(point, at) })}>
        <div role="listitem" className="g-point" data-point={point.id} data-on={!!point.reached || undefined}>
          <span className="g-day"><PointDay goal={goal} point={point} today={today} short /></span>
          <span className="g-dot"><Tick stone on={!!point.reached} name={`Reached ${point.name}`} tip={point.reached ? 'Not reached after all' : 'Press when you reach it'} onPress={() => reachPoint(goal, plan, point)} /></span>
          <Word label="Checkpoint" value={point.name} done={!!point.reached} hidden={hidden} onSave={(name) => void change(goal, 'nameCheckpoint', [point.id, name])} onEmpty={() => dropPoint(goal, plan, point)} />
          <small className={late ? 'g-late' : ''}>{point.reached ? 'reached' : point.day ? inDays(point.day, today) : '\u00a0'}</small>
          <Steps {...of} point={point} />
          {near && !still && <button type="button" className="g-quiet mt-1.5 text-meta" onClick={() => (chime('more'), void change(goal, 'dayCheckpoint', [point.id, plusDays(late ? today : point.day!, 7)], `“${point.name}” is for ${dm(plusDays(late ? today : point.day!, 7))}`))}>Not ready? One more week</button>}
        </div>
      </RowMenu>
    )
  }
  return (
    <div role="list" className="g-points" data-goal-points={goal}>
      <TileGrid items={open} keyOf={(one) => one.id} onMove={still ? undefined : (ids) => order(goal, plan.checkpoints, ids)}
        lifted={(id) => { const one = open.find((each) => each.id === id); return one ? <div className="mf-goals w-fit max-w-60 rounded-md border bg-popover px-3 py-2 text-control font-medium shadow-(--mf-panel-shadow)">{one.name}</div> : null }}>
        {(rows) => inOrder(plan.checkpoints, rows).map((point) => point.reached ? <div key={point.id} className="min-w-0">{cell(point)}</div> : <TileCell key={point.id} id={point.id}>{cell(point)}</TileCell>)}
      </TileGrid>
      {!still && <NewPoint goal={goal} first={!plan.checkpoints.length} />}
      {redating}
    </div>
  )
}
/** The dashed one at the row's end. */
function NewPoint({ goal, first }: { goal: string; first: boolean }): React.JSX.Element {
  return (
    <div role="listitem" className={`g-point ${first ? 'col-span-full max-w-md' : ''}`} data-new>
      <span className="g-day" />
      <span className="g-dot"><i aria-hidden className="g-dash" /></span>
      <Adder k={`cp:${goal}`} what="point" label="Add a checkpoint" dated className="g-new" onAdd={(words, day) => addPoint(goal, words, day)} />
      {first && <small>The first thing that would show you are on the way</small>}
    </div>
  )
}
