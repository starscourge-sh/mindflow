import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { TIP } from '@/lib/float'
import { chime } from '@/lib/sound'
import { haligtree, type Item } from '@/lib/haligtree'
import { datedOn, doneKey, inDays, isDone, isLate, isSomeday, mins, plan as change, plusDays, sessionsOn, stepFor, weekdayOf, type Checkpoint, type Did, type GoalPlan, type PlanStep, type Session } from '@/lib/goal-plan'
import { beginsOn, endsOn } from '../../../../main/plan-span'
import { About, GoalFace, Stone, Tick, type What } from './goal-marks'
import { Tip, refuse, undoably } from './ui'

/**
 * What Goals' Day, Week, Month and Year are made of (goal-span.tsx): each goal with its plan, what of it stands on a day,
 * the head over a page, a day's work with its ticks, the tip that follows the pointer, and the one way a thing on the
 * year's line is held.
 */
/** A goal on these pages: not on ice, for some day or given up; one reached stays, struck through. */
export type Line = { goal: Item; plan: GoalPlan; /** Its first day, and its last (none: nobody has said when). */ from: string; to: string | null; won: boolean; hidden: true | undefined }
export type Work = { sessions: Session[]; steps: PlanStep[] }
/** What every page is given. */
export type Span = { lines: Line[]; today: string; did: Map<string, Did>; onOpen: (id: string) => void }

export const linesOf = (goals: Item[], plans: Record<string, GoalPlan>): Line[] => goals.flatMap((goal) => {
  const plan = plans[goal.id]
  const won = !!goal.closedAt && goal.closedHow === 'made it'
  if (!plan || goal.archivedAt || (goal.closedAt && !won) || (!won && isSomeday(goal, plan))) return []
  return [{ goal, plan, from: beginsOn(goal), to: endsOn(goal, plan), won, hidden: goal.private ? true as const : undefined }]
})
export const workOn = ({ goal, plan }: Line, day: string, did: Map<string, Did>, today: string): Work => ({
  sessions: sessionsOn(goal, plan, day, did, today).sort((a, b) => (a.practice.at ?? '99').localeCompare(b.practice.at ?? '99')),
  steps: datedOn(plan, day, today)
})
export const asked = (list: Session[]): number => list.reduce((sum, one) => sum + (one.extra ? 0 : one.min), 0)
export const pointOf = (plan: GoalPlan, step: PlanStep): Checkpoint | undefined => plan.checkpoints.find((one) => one.id === step.checkpoint)
export const dayOfPoint = (one: Checkpoint): string | null => one.reached ?? one.day

/* --- What is pressed. --------------------------------------------------------------------------------------------- */

/** A session ticked, or not after all. One still ahead cannot be done yet, and one its timer counted is done by that. */
export function tickSession(one: Session, today: string): void {
  const { practice, day, goal } = one
  const on = !isDone(one)
  if (on && day > today) return refuse(`“${practice.name}” is for ${day === plusDays(today, 1) ? 'tomorrow' : weekdayOf(day)}: it can be done from that day`)
  if (!on && !one.did?.ticked) return refuse(`Its timer ran ${mins(one.did!.min)} that day, so it is done`)
  chime(on ? 'done' : 'back')
  void change(goal, 'did', [practice.id, day, on], on ? `Done: ${practice.name}, ${mins(one.did?.min || one.min)}` : `${practice.name} is still to do`)
}
/** A step or a task ticked, as in the goal's own list. */
export const tickStep = (step: PlanStep): void => {
  chime(step.done ? 'back' : 'done')
  if (step.done) void undoably(haligtree.saveTask(step.id, { status: 'open' }), () => void haligtree.doneTask(step.id))
  else void undoably(haligtree.doneTask(step.id), (was) => void haligtree.undoneTask(step.id, was))
}

/** One session as a row: its tick, its name, when and how long, and the step it leads to hanging from it. */
export function Job({ line, one, today, whose }: { line: Line; one: Session; today: string; /** Said with its goal's name, where a day holds several goals'. */ whose?: boolean }): React.JSX.Element {
  const done = isDone(one)
  const step = stepFor(line.plan, one.practice.id, one.day, today)
  return (
    <div className="gs-job" data-goal-session={doneKey(one.practice.id, one.day)} data-private={line.hidden}>
      <Tick on={done} name={one.practice.name} onPress={() => tickSession(one, today)} />
      <div>
        <span className={`private-text ${done ? 'g-done' : ''}`}>{one.practice.name}</span>
        <small>{whose && <><span className="private-text">{line.goal.title}</span>, </>}{one.did?.min ? `${mins(one.did.min)} by the timer` : one.practice.at ? `${one.practice.at}, ${mins(one.min)}` : mins(one.min)}{one.moved ? ', moved for this week' : ''}</small>
        {step && <p className="gs-under"><Tick on={!!step.done} name={step.title} onPress={() => tickStep(step)} /><span className={`private-text ${step.done ? 'g-done' : ''}`}>{step.title}</span></p>}
      </div>
    </div>
  )
}
/** A step or a task with that day of its own. */
export function OwnJob({ line, step, today, whose }: { line: Line; step: PlanStep; today: string; whose?: boolean }): React.JSX.Element {
  const late = !step.done && step.day! < today
  const point = pointOf(line.plan, step)
  const small = whose || late ? 'a' : 'A'
  return (
    <div className="gs-job" data-goal-step={step.id} data-private={line.hidden || step.private || undefined}>
      <Tick on={!!step.done} name={step.title} onPress={() => tickStep(step)} />
      <div>
        <span className={`private-text ${step.done ? 'g-done' : ''}`}>{step.title}</span>
        <small>{whose && <><span className="private-text">{line.goal.title}</span>, </>}{late && <><span className="g-late">{inDays(step.day!, today)}</span>, </>}{point ? <>{small} step of <span className="private-text">“{point.name}”</span></> : `${small} task`}</small>
      </div>
    </div>
  )
}

/* --- What stands over and beside. --------------------------------------------------------------------------------- */

/** A page's head: what span it is, one line of facts, and the way to the span before and after. */
export function SpanHead({ title, what, facts, now, name, step }: { title: string; what?: What; facts: ReactNode; /** The word that comes back to today; none while it is shown. */ now?: string; name: string; step: (by: -1 | 0 | 1) => void }): React.JSX.Element {
  return (
    <header className="gs-lead">
      <div>
        <h2 data-goal-span-title>{title}{what && <About what={what} />}</h2>
        <p data-goal-facts>{facts}</p>
      </div>
      <nav aria-label={`Other ${name}s`}>
        {now && <button type="button" className="g-go" data-goal-now onClick={() => step(0)}>{now}</button>}
        <Tip label={`The ${name} before  ←`}><button type="button" aria-label={`The ${name} before`} className="gs-turn" onClick={() => step(-1)}><ChevronLeft /></button></Tip>
        <Tip label={`The ${name} after  →`}><button type="button" aria-label={`The ${name} after`} className="gs-turn" onClick={() => step(1)}><ChevronRight /></button></Tip>
      </nav>
    </header>
  )
}
/** A goal's name, which opens it, with what is said under it. */
export const GoalName = ({ line, onOpen, small }: { line: Line; onOpen: (id: string) => void; small?: ReactNode }): React.JSX.Element => (
  <button type="button" className="gs-name" data-goal-open={line.goal.id} data-private={line.hidden} onClick={() => (chime('open'), onOpen(line.goal.id))}>
    <GoalFace icon={line.goal.goalIcon} />
    <span><u className={`private-text ${line.won ? 'g-done' : ''}`}>{line.goal.title}</u>{small && <small>{small}</small>}</span>
  </button>
)
/** A checkpoint in a tip: its name, its day, and what its newest log shows or says. Said plainly for a private goal too: its row is pointed at, which clears its names there. */
export function PointSaid({ point, today, day, move }: { point: Checkpoint; today: string; /** Its day in words. */ day: string; /** What a hand can do to it. */ move?: boolean }): React.JSX.Element {
  const log = point.log
  return (
    <span>
      <b>{point.name}</b><br />
      {point.reached ? `Reached ${day}` : `${day}, ${inDays(point.day!, today)}`}
      {log?.picture ? <img src={log.picture} alt="" /> : log?.words ? <em>{log.words}</em> : null}
      {move && <small>Drag it to another day, or press ← →</small>}
    </span>
  )
}
/** A checkpoint's stone on a strip or a line: red while late. */
export const Dot = ({ point, today, goal }: { point: Checkpoint; today: string; goal?: boolean }): React.JSX.Element => <Stone on={!!point.reached} goal={goal} className={isLate(point, today) ? 'g-late' : ''} />

/* --- The tip that goes where the pointer is. ---------------------------------------------------------------------- */

type Said = { x: number; y: number; words: ReactNode }
/** One tip for a whole strip of days or weeks: it glides along with the pointer, and stays inside the window. */
export function useFollowTip(): { say: (at: Said | null) => void; tip: ReactNode } {
  const [said, setSaid] = useState<Said | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const shown = useRef(false)
  useLayoutEffect(() => {
    const el = box.current
    if (!el || !said) return void (shown.current = false)
    const { offsetWidth: wide, offsetHeight: tall } = el
    const above = said.y - tall - 10
    // Where it first comes, it is simply there; from then on it glides.
    if (!shown.current) el.style.transition = 'none'
    el.style.translate = `${Math.round(Math.max(8, Math.min(innerWidth - wide - 8, said.x - wide / 2)))}px ${Math.round(above < 8 ? said.y + 26 : above)}px`
    if (!shown.current) (void el.offsetWidth, (el.style.transition = ''))
    shown.current = true
  }, [said])
  const on = !!said
  // A press or a scroll puts it away, as every tip is.
  useEffect(() => {
    if (!on) return
    const away = (): void => setSaid(null)
    window.addEventListener('scroll', away, true)
    window.addEventListener('blur', away)
    return () => (window.removeEventListener('scroll', away, true), window.removeEventListener('blur', away))
  }, [on])
  return { say: useCallback((at) => setSaid(at), []), tip: said && createPortal(<div ref={box} role="tooltip" data-goal-tip className={`gs-tip ${TIP}`}>{said.words}</div>, document.body) }
}

/* --- Held and carried along a line. ------------------------------------------------------------------------------- */

/**
 * A thing carried along one line (a checkpoint, a goal, the hours you have): `move` hears how far the pointer is from
 * where it was pressed, from the first 4 px on, `end` whether it is let go there or put back (Esc). The pointer is kept
 * until then, and the click that a carry ends with presses nothing. The app's lists carry rows between places
 * (sortable.tsx); a day on a line is a distance, which they do not know.
 */
export function hold(event: React.PointerEvent<HTMLElement>, move: (x: number, y: number) => void, end: (kept: boolean) => void): void {
  if (event.button) return
  const el = event.currentTarget
  const [x0, y0, id] = [event.clientX, event.clientY, event.pointerId]
  let on = false
  el.setPointerCapture(id)
  const moved = (to: PointerEvent): void => {
    if (!on && Math.hypot(to.clientX - x0, to.clientY - y0) < 4) return
    if (!on) (chime('lift'), (document.documentElement.dataset.dragging = ''))
    on = true
    move(to.clientX - x0, to.clientY - y0)
  }
  const over = (kept: boolean): void => {
    el.removeEventListener('pointermove', moved)
    el.removeEventListener('pointerup', let_)
    el.removeEventListener('pointercancel', drop)
    el.removeEventListener('lostpointercapture', drop)
    window.removeEventListener('keydown', key, true)
    if (el.hasPointerCapture(id)) el.releasePointerCapture(id)
    if (!on) return
    delete document.documentElement.dataset.dragging
    // Its own click, where the browser sends one, comes straight after the pointer is let go; the next press ends the wait.
    const press = (click: Event): void => (click.stopPropagation(), click.preventDefault())
    window.addEventListener('click', press, { capture: true, once: true })
    window.addEventListener('pointerdown', () => window.removeEventListener('click', press, true), { capture: true, once: true })
    end(kept)
  }
  const let_ = (): void => over(true)
  const drop = (): void => over(false)
  const key = (press: KeyboardEvent): void => {
    if (press.key !== 'Escape' || !on) return
    press.preventDefault()
    press.stopPropagation()
    over(false)
  }
  el.addEventListener('pointermove', moved)
  el.addEventListener('pointerup', let_)
  el.addEventListener('pointercancel', drop)
  el.addEventListener('lostpointercapture', drop)
  window.addEventListener('keydown', key, true)
}
