import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, ChevronDown } from 'lucide-react'
// The theme's colours: this window has no editor, which is what usually brings them.
import '@/assets/styles/_variables.scss'
import { chime } from '@/lib/sound'
import { call, useAppearance, haligtree, type Finished, type TaskFull } from '@/lib/haligtree'
import { PRIORITY_TINT, TOUCH_SAID, taskName, touchedDays, touches } from '@/lib/tasks'
import { clock, useMinute } from '@/lib/clock'
import { Rolling, Tip, TipPlace, VirtualList, whyFailed } from './ui'
import { tickSaid } from './task-input'
import { ProjectMark } from './side-folder-section'
import { projects, type Project } from '@/lib/projects'
import { loud } from '@/lib/loud'
import { usePatience } from '@/lib/patience'
import type { DueTask, Nudge } from '../../../../main/nudge'
import { sleptSaid } from '@/lib/slept'
import { still } from '@/lib/motion'
import { dayKey, dayjs, num, plural } from '../../../../main/dates'
import { minutesOf } from '../../../../main/practice-rules'
import { offerUndo, takeBack } from '@/lib/float-undo'
import { PracticeKeys, PracticeLater } from './practice-now'
import { answerOffer, offerLead, offerSaid, practices, startPractice, suggestSaid, timeSaid } from '@/lib/practices'
import { APP_NAME } from '../../../../main/name'
import { ANSWER, ANSWER_AWAY, READ, SAID, TAKE_BACK } from '../../../../main/waits'
import { siteName } from '../../../../main/site-hosts'
import { AskedPage, Big, Close, DeskCard, Dial, Done, Face, Keys, Paper, Sign } from './desk-card'
import { Key } from './key'
import { TINT_HUE } from './sticky-note'
import '@/lib/stock'

/** How long each card waits, by what it asks (main/waits.ts); unanswered, a task or review is still asked once more later. */
const STAYS: Record<Nudge['kind'], number> = { practice: ANSWER, review: ANSWER, task: ANSWER, away: ANSWER_AWAY, sticky: TAKE_BACK, blocked: READ, left: READ, failed: READ }
/** The room round the cards for their shadow (the window is 360 wide, a card 332). */
const ROOM = 14
/** A card as it stands here. `no`: its own number, for as long as it is up. `times`: the same failure, that many times over. */
type Up = Nudge & { no: number; times?: number }
let cardNo = 0
const keyOf = (nudge: Nudge): string => (nudge.kind === 'review' || nudge.kind === 'task' ? nudge.kind : nudge.kind === 'failed' ? `failed:${nudge.text}` : `${nudge.kind}:${nudge.id}`)
/**
 * Comes to the ones up: the tasks due join the one card of them, the same failure again is counted, any other takes its
 * own card's place. Never a card already answered: one task due as the last ones were being answered brought all of
 * them back with it, and took their Undo (25 Dec).
 */
const joined = (all: Up[], nudge: Nudge, answered: Set<number>): Up[] => {
  const was = all.find((card) => keyOf(card) === keyOf(nudge) && !(card.kind === 'task' && answered.has(card.no)))
  const no = was?.no ?? ++cardNo
  const now: Up = nudge.kind === 'task' && was?.kind === 'task' ? { kind: 'task', no, tasks: [...nudge.tasks, ...was.tasks.filter((one) => !nudge.tasks.some((task) => task.id === one.id))] }
    : nudge.kind === 'failed' ? { ...nudge, no, times: (was?.times ?? 0) + 1 } : { ...nudge, no }
  return [now, ...all.filter((card) => card !== was)]
}

/** What an answer did, said in the card's place. `undo`: takes it back; `asks`: the card then asks again, rather than going. */
type SaidOf = { words: string; undo?: () => Promise<unknown>; asks?: boolean }
/** The tasks ticked on the card, each with how to take it back. */
type Ticks = ReadonlyMap<string, () => Promise<unknown>>
type Wait = ReturnType<typeof usePatience>
/** What every kind of card is given. */
type Of<K extends Nudge['kind']> = { nudge: Extract<Up, { kind: K }>; onDone: () => void; onSaid: (said: SaidOf) => void }

/**
 * Haligtree's own notices, in a window of their own at the top right: tasks due now, the daily review, a practice, a
 * session that ended while you were away, a sticky just hidden, a site kept closed, something that did not go through.
 * A card is answered with its keys, and one left alone slides away after a while; the task or review it was about is
 * asked once more, then left be. However many are up, they scroll.
 */
export function NudgeCards(): React.JSX.Element {
  useAppearance()
  const [cards, setCards] = useState<Up[]>([])
  // The cards that say what an answer did, and ask nothing more.
  const answered = useRef(new Set<number>())
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    document.documentElement.style.background = 'transparent'
    document.body.style.background = 'transparent'
    return window.api.onNudge((one) => {
      const nudge = one as Nudge
      setCards((all) => joined(all, nudge, answered.current))
      // A sticky just hidden made its own sound as it went: the card says so quietly.
      // A site sent away is a soft “not now”, never a bell.
      if (nudge.kind === 'blocked') chime('nope')
      else if (nudge.kind === 'review' || nudge.kind === 'task') chime((nudge.kind === 'task' ? nudge.tasks.every((task) => task.again) : nudge.again) ? 'nudgeMore' : 'hint')
      else if (nudge.kind !== 'sticky' && nudge.kind !== 'failed') chime('hint')
    })
  }, [])
  // The window is as tall as its cards; with none left (once they have slid away) it hides.
  useLayoutEffect(() => {
    if (!box.current || !cards.length) return
    const watch = new ResizeObserver(() => box.current && window.api.nudgeSize(box.current.offsetHeight))
    watch.observe(box.current)
    return () => watch.disconnect()
  }, [cards.length])
  const drop = (nudge: Up): void => {
    setCards((all) => all.filter((card) => card.no !== nudge.no))
    // A practice's card gone from the corner: Home's “Now” card has the offer from here, if it is still open.
    if (nudge.kind === 'practice') window.api.practiceCardGone?.(nudge.id)
  }
  const calm = still()
  // A site's notice hung above the pill (the pill near the screen's foot): its cards sit at the window's foot, the
  // newest nearest the pill, and the window grows upward, so a card already up never moves.
  const above = cards.some((card) => card.kind === 'blocked' && card.above)
  return (
    <TipPlace.Provider value={{ side: 'bottom', inset: ROOM }}>
    <div data-clear data-above={above || undefined} className="mf-floating flex h-screen flex-col overflow-x-hidden overflow-y-auto text-foreground [scrollbar-width:none]">
      <div ref={box} data-clear className={`flex shrink-0 items-center gap-3 pt-3 pb-6 ${above ? 'mt-auto flex-col-reverse' : 'flex-col'}`} style={{ paddingInline: ROOM }}>
        <AnimatePresence initial onExitComplete={() => setCards((all) => (all.length ? all : (window.api.nudgeSize(0), all)))}>
          {cards.map((nudge) => (
            <motion.div
              key={nudge.no}
              // By position only, so a card's words never stretch as the others come and go.
              layout={calm ? false : 'position'}
              data-nudge={nudge.kind}
              // From just beside where it lands (8px), never from far off.
              initial={calm ? { opacity: 0 } : { opacity: 0, x: 8, scale: 0.98 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={calm ? { opacity: 0, transition: { duration: 0.15, ease: [0.42, 0, 0.58, 1] as const } } : { opacity: 0, x: 8, transition: { duration: 0.2, ease: [0.42, 0, 0.58, 1] as const } }}
              transition={calm ? { duration: 0.18, ease: [0.42, 0, 0.58, 1] as const } : { duration: 0.35, ease: [0.42, 0, 0.58, 1] as const }}
            >
              <Card nudge={nudge} onDone={() => drop(nudge)} onAnswered={(yes) => void (yes ? answered.current.add(nudge.no) : answered.current.delete(nudge.no))} />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
    </TipPlace.Provider>
  )
}

function Card({ nudge, onDone, onAnswered }: { nudge: Up; onDone: () => void; onAnswered: (yes: boolean) => void }): React.JSX.Element {
  const [said, setSaid] = useState<SaidOf | null>(null)
  // Kept while an answer is said in the card's place: taken back, those ticked before it are still ticked.
  const ticks = useState<Ticks>(new Map())
  // Asked again (an Undo brings an offer back): the card asks, rather than still saying the answer.
  useEffect(() => setSaid(null), [nudge])
  if (said) return <Said said={said} onDone={onDone} onAsk={() => (setSaid(null), onAnswered(false))} />
  const to = { onDone, onSaid: (words: SaidOf) => (setSaid(words), onAnswered(true)) }
  switch (nudge.kind) {
    case 'task': return nudge.tasks.length === 1 ? <TaskDue key={nudge.tasks[0].id} nudge={nudge} {...to} /> : <TasksDue nudge={nudge} ticks={ticks} {...to} />
    case 'practice': return nudge.offer.suggest ? <PracticeMove nudge={nudge} {...to} /> : <PracticeOffer nudge={nudge} {...to} />
    case 'left': return <LeftBehind nudge={nudge} {...to} />
    case 'review': return <ReviewDue nudge={nudge} {...to} />
    case 'away': return <Ended nudge={nudge} {...to} />
    case 'sticky': return <StickyHidden nudge={nudge} {...to} />
    case 'blocked': return <Blocked nudge={nudge} {...to} />
    case 'failed': return <Failed nudge={nudge} {...to} />
  }
}

/** What every card that asks shares: its wait (left alone it goes, never from under the pointer), an answer that may fail, and what it then says. */
function useAsk(nudge: Nudge, onDone: () => void, more: { restart?: unknown; circle?: RefObject<HTMLSpanElement | null>; ms?: number } = {}): { wait: Wait; act: (run: () => Promise<unknown>, cue: Parameters<typeof chime>[0], then?: () => void) => void; refused: (error: unknown) => void; failed: string | null; say: (words: string | null) => void } {
  const wait = usePatience(more.ms ?? STAYS[nudge.kind], onDone, true, more.restart ?? nudge, more.circle)
  const [failed, setFailed] = useState<string | null>(null)
  // A save that failed keeps the card up, saying why, so it can be tried again.
  const refused = (error: unknown): void => (chime('nope'), setFailed(`Not saved: ${whyFailed(error)}.`))
  return { wait, refused, failed, say: setFailed, act: (run, cue, then = onDone) => void run().then(() => (chime(cue), then()), refused) }
}
const Why = ({ words }: { words: string | null }): React.JSX.Element | null => (words ? <p role="status" data-nudge-failed data-desk-fade className="mt-2.5 text-[13px] leading-snug">{words}</p> : null)

/** When something asks again: “at 21:30”, “tomorrow at 9:00”. */
const againAt = (at: Date): string => `${dayKey(at) === dayKey() ? '' : 'tomorrow '}at ${clock(at.toISOString())}`
/** When it was due: its time, with its day once that is not today. */
const dueAt = (at: string): string => (dayKey(new Date(at)) === dayKey() ? clock(at) : `${dayjs(at).format('ddd')} ${clock(at)}`)
const isLate = (task: DueTask): boolean => task.again || (!!task.at && Date.now() - Date.parse(task.at) > 5 * 60_000)

/** “Later”'s choices, each with when it comes back: an evening that has begun is not offered. */
function laterChoices(now: Date): { label: string; at: Date }[] {
  const at = (days: number, hour: number): Date => new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, hour)
  return [
    { label: '10 min', at: new Date(now.getTime() + 10 * 60_000) },
    { label: '1 hour', at: new Date(now.getTime() + 3600_000) },
    ...(now.getHours() < 17 ? [{ label: 'This evening', at: at(0, 18) }] : []),
    { label: 'Tomorrow', at: at(1, 9) }
  ]
}
function LaterTimes({ open, onPick }: { open: boolean; onPick: (at: Date) => void }): React.JSX.Element {
  const calm = still()
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div key="later" data-nudge-later-menu role="menu" className="overflow-hidden"
          initial={calm ? { opacity: 0 } : { height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={calm ? { opacity: 0 } : { height: 0, opacity: 0 }}
          transition={{ duration: calm ? 0.12 : 0.32, ease: [0.42, 0, 0.58, 1] as const }}>
          <div className="desk-times">
            {laterChoices(new Date()).map((choice) => <Key key={choice.label} role="menuitem" data-later={choice.label} onClick={() => onPick(choice.at)}>{choice.label}<span>{clock(choice.at.toISOString())}</span></Key>)}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
const LaterKey = ({ label, open, onOpen }: { label: string; open: boolean; onOpen: (open: boolean) => void }): React.JSX.Element =>
  <Key data-nudge-later aria-expanded={open} onClick={() => (chime(open ? 'fold' : 'open'), onOpen(!open))}>{label}<ChevronDown className={`transition-transform ${open ? 'rotate-180' : ''}`} /></Key>

/** The tasks' reminders set to come at `at`, or never, with the way back. */
const askAgain = (ids: string[], at: Date | null): Promise<() => Promise<unknown>> =>
  haligtree.alertAgain(ids.map((id) => ({ id, at: at?.toISOString() ?? null }))).then((was) => () => haligtree.alertAgain(was))

/** A task as it is now, and its project. */
function useTask(id: string): { task: TaskFull | null; project: Project | null } {
  const [task, setTask] = useState<TaskFull | null>(null)
  const [project, setProject] = useState<Project | null>(null)
  useEffect(() => void haligtree.task(id).then((one) => {
    setTask(one)
    if (one?.projectId) void projects.list().then((all) => setProject(all.find((each) => each.id === one.projectId) ?? null), () => undefined)
  }, () => undefined), [id])
  return { task, project }
}
/** Its circle pressed: done, or, for one that runs over days, touched today as in every list (lib/tasks.ts `touches`). Gives back what was done, and how to take it back. */
async function tickTask(id: string, task: TaskFull | null): Promise<{ touched: boolean; undo: () => Promise<unknown> }> {
  if (task && touches(task)) {
    const was = task.touched ?? null
    await haligtree.saveTask(id, { touched: JSON.stringify([...new Set([...touchedDays(task), dayKey()])].sort()) })
    await haligtree.alertAgain([{ id, at: null }])
    return { touched: true, undo: () => haligtree.saveTask(id, { touched: was }) }
  }
  const was: Finished = await haligtree.doneTask(id)
  return { touched: false, undo: () => haligtree.undoneTask(id, was) }
}
/** A task's circle, in its priority's colour. */
function Ring({ name, task, ticked, onTick }: { name: string; task: TaskFull | null; ticked: boolean; onTick: () => void }): React.JSX.Element {
  const tint = task?.priority && task.priority < 4 ? PRIORITY_TINT[task.priority] : null
  return (
    <Tip label={task && touches(task) ? TOUCH_SAID : tickSaid('Complete', task?.priority)}>
      <button type="button" data-nudge-done data-task-tick role="checkbox" aria-checked={ticked} aria-label={tickSaid(name, task?.priority)} onClick={onTick} className="desk-ring"
        style={tint ? { '--ring': `var(--tt-color-text-${tint})` } as React.CSSProperties : undefined}><Check /></button>
    </Tip>
  )
}

/** One task due: its circle, its name and its project, and the time it was due large enough to read from across the desk. */
function TaskDue({ nudge, onDone, onSaid }: Of<'task'>): React.JSX.Element {
  const due = nudge.tasks[0]
  const { wait, act, refused, failed } = useAsk(nudge, onDone)
  const { task, project } = useTask(due.id)
  const [ticked, setTicked] = useState(false)
  const [later, setLater] = useState(false)
  useMinute()
  const name = taskName(due.title).text
  const late = isLate(due)
  const tick = (): void => {
    if (ticked) return
    const over = !!task && touches(task)
    chime(over ? 'tick' : 'done')
    setTicked(true)
    // The tick is seen landing in its circle before the card says “Done” with Undo.
    void tickTask(due.id, task).then(({ touched, undo }) => setTimeout(() => onSaid({ words: `${touched ? 'Touched today' : 'Done'}: ${name}`, undo }), still() ? 0 : 620), (error) => (setTicked(false), refused(error)))
  }
  const ask = (at: Date | null): void => {
    let back = (): Promise<unknown> => Promise.resolve()
    act(() => askAgain([due.id], at).then((undo) => (back = undo)), at ? 'later' : 'fold', () => onSaid({ words: at ? `Asking again ${againAt(at)}` : 'No more reminders', undo: back, asks: true }))
  }
  const open = (): void => act(() => haligtree.alertAgain([{ id: due.id, at: null }]).then(() => window.api.openInHome('task', due.id)), 'open', () => onSaid({ words: `Opened in ${APP_NAME}` }))
  return (
    <DeskCard {...wait} closes data-nudge-task role="group" aria-label={`${name}, ${due.at ? `due ${dueAt(due.at)}` : 'due'}`}>
      <div data-desk-row="top">
        <span className="-mt-px"><Ring name={name} task={task} ticked={ticked} onTick={tick} /></span>
        <div>
          <h4 data-nudge-words className={`private-text line-clamp-3 ${ticked ? 'desk-struck' : ''}`}>{name}</h4>
          {(project || late || !due.at) && (
            <small className="flex flex-wrap items-center gap-x-2">
              {project && <span data-nudge-project className="private-text inline-flex min-w-0 items-center gap-1"><ProjectMark project={project} className="size-3 shrink-0" /><span className="truncate">{project.name}</span></span>}
              {(late || !due.at) && <span data-nudge-lead {...loud(late ? 'late' : undefined)}>{due.at ? 'Late' : late ? 'Still due' : 'Due now'}</span>}
            </small>
          )}
        </div>
      </div>
      <Close label="No more reminders about this one" onClick={() => ask(null)} />
      <div className="mt-3 flex items-end justify-between gap-3">
        <span className="min-w-0">{due.at && <Big data-nudge-time>{dueAt(due.at)}</Big>}</span>
        <span className="flex shrink-0 gap-1.5"><LaterKey label="Later" open={later} onOpen={setLater} /><Key bare data-nudge-open onClick={open}>Open</Key></span>
      </div>
      <Why words={failed} />
      <LaterTimes open={later} onPick={ask} />
    </DeskCard>
  )
}

/** One of several: its own circle, which can be put back in place; its name opens it. */
function DueRow({ due, ticked, onTick, time }: { due: DueTask; ticked: boolean; onTick: (task: TaskFull | null) => void; /** Said when the tasks are due at different times. */ time: boolean }): React.JSX.Element {
  const { task } = useTask(due.id)
  const name = taskName(due.title).text
  return (
    <div data-due={due.id}>
      <Ring name={name} task={task} ticked={ticked} onTick={() => onTick(task)} />
      <button type="button" data-due-name className={`private-text ${ticked ? 'desk-struck' : ''}`} onClick={() => (chime('open'), window.api.openInHome('task', due.id))}>{name}</button>
      {time && due.at && <small {...loud(isLate(due) ? 'late' : undefined)}>{dueAt(due.at)}</small>}
    </div>
  )
}

/** Several tasks due at once: one card, how many are left, each with its own circle, and one “All later”. */
function TasksDue({ nudge, ticks: [ticked, setTicked], onDone, onSaid }: Of<'task'> & { ticks: [Ticks, React.Dispatch<React.SetStateAction<Ticks>>] }): React.JSX.Element {
  const { wait, act, refused, failed } = useAsk(nudge, onDone, { restart: ticked })
  const [later, setLater] = useState(false)
  useMinute()
  const left = nudge.tasks.filter((task) => !ticked.has(task.id))
  const times = new Set(nudge.tasks.map((task) => (task.at ? dueAt(task.at) : '')))
  const [one] = times
  const same = times.size === 1 && !!one
  const mark = (id: string, undo: (() => Promise<unknown>) | null): void => setTicked((was) => {
    const next = new Map(was)
    if (undo) next.set(id, undo)
    else next.delete(id)
    return next
  })
  const tick = (due: DueTask, task: TaskFull | null): void => {
    const back = ticked.get(due.id)
    if (back) return (chime('undo'), mark(due.id, null), void back().catch((error) => (mark(due.id, back), refused(error))))
    chime(task && touches(task) ? 'tick' : 'done')
    void tickTask(due.id, task).then(({ undo }) => mark(due.id, undo), refused)
  }
  // The last one ticked: nothing is left to ask about.
  useEffect(() => {
    if (left.length) return
    const all = [...ticked.values()]
    const then = setTimeout(() => onSaid({ words: `All ${num(all.length)} done`, undo: () => Promise.all(all.map((undo) => undo())).then(() => setTicked(new Map())), asks: true }), still() ? 0 : 620)
    return () => clearTimeout(then)
  }, [left.length]) // eslint-disable-line react-hooks/exhaustive-deps
  const ask = (at: Date | null): void => {
    let back = (): Promise<unknown> => Promise.resolve()
    const all = left.length > 1 ? `all ${num(left.length)} ` : ''
    act(() => askAgain(left.map((task) => task.id), at).then((undo) => (back = undo)), at ? 'later' : 'fold', () => onSaid({ words: at ? `Asking ${all && 'about '}${all}again ${againAt(at)}` : 'No more reminders', undo: back, asks: true }))
  }
  const open = (): void => act(() => haligtree.alertAgain(left.map(({ id }) => ({ id, at: null }))).then(() => window.api.openInHome('view', 'tasks')), 'open', () => onSaid({ words: `Opened in ${APP_NAME}` }))
  return (
    <DeskCard {...wait} data-nudge-task data-nudge-tasks={left.length} role="group" aria-label={`${plural(left.length, 'task')} due${same ? ` at ${one}` : ''}`}>
      <div className="flex items-end gap-2.5 pr-[26px]">
        <Big data-nudge-count><Rolling text={num(left.length)} /></Big>
        <h4 data-nudge-words className="pb-[3px]">{left.length === 1 ? 'task' : 'tasks'} due{same ? ` at ${one}` : ''}</h4>
      </div>
      <Close label="No more reminders about these" onClick={() => ask(null)} />
      <div className="desk-due mf-fade-end" role="group" aria-label="Tasks due" tabIndex={0}>
        <VirtualList items={nudge.tasks} keyOf={(task) => task.id} estimate={34} rowClass="">
          {(due) => <DueRow due={due} ticked={ticked.has(due.id)} time={!same} onTick={(task) => tick(due, task)} />}
        </VirtualList>
      </div>
      <Keys><Key main data-nudge-open onClick={open}>Open Tasks</Key><LaterKey label="All later" open={later} onOpen={setLater} /></Keys>
      <Why words={failed} />
      <LaterTimes open={later} onPick={ask} />
    </DeskCard>
  )
}

/** The review's cards themselves, printed as they are in Review, with how many are due. */
function ReviewDue({ nudge, onDone, onSaid }: Of<'review'>): React.JSX.Element {
  const { wait, act, failed } = useAsk(nudge, onDone)
  const ask = (at: Date | null): void => {
    let was: string | null = null
    act(() => haligtree.reviewAgain(at?.toISOString() ?? null).then((one) => (was = one)), at ? 'later' : 'fold', () => onSaid({ words: at ? `Asking again ${againAt(at)}` : 'Not today', undo: () => haligtree.reviewAgain(was), asks: true }))
  }
  const next = againAt(new Date(useMinute().getTime() + 3600_000))
  const count = num(nudge.cards)
  const about = nudge.minutes === null ? null : `About ${plural(nudge.minutes, 'minute')}`
  return (
    <DeskCard {...wait} closes data-nudge-cards={nudge.cards} role="group" aria-label={nudge.text}>
      <div data-desk-row>
        <div className="desk-fan" aria-hidden><Paper stock="orange" /><Paper stock="green" /><Paper style={count.length > 3 ? { fontSize: count.length > 5 ? 10 : 12.5 } : undefined}>{count}</Paper></div>
        <div>
          <h4 data-nudge-words>{plural(nudge.cards, 'card')} to review</h4>
          <small data-nudge-lead>{nudge.cards > 100 ? 'The ones you are likeliest to have forgotten come first' : about ?? (nudge.again ? 'Still time today' : 'Ready when you are')}</small>
        </div>
      </div>
      <Close label="Not today" onClick={() => ask(null)} />
      <Keys>
        <Key main data-nudge-review onClick={() => act(() => haligtree.reviewAgain(null).then(() => window.api.openInHome('view', 'review', ':today')), 'open')}>Review now</Key>
        <Tip label={`Asks again ${next}`}><Key data-nudge-later onClick={() => ask(new Date(Date.now() + 3600_000))}>In an hour</Key></Tip>
      </Keys>
      <Why words={failed} />
    </DeskCard>
  )
}

/** Another book opened with the timer running: it ended there, and here is what it came to. Only to read. */
function LeftBehind({ nudge, onDone }: Of<'left'>): React.JSX.Element {
  const circle = useRef<HTMLSpanElement>(null)
  const { wait } = useAsk(nudge, onDone, { circle })
  const { minutes } = nudge
  const said = minutes < 1 ? 'less than a minute' : plural(minutes, 'minute')
  const kept = nudge.what !== 'session' ? `After ${said}` : `${minutes < 1 ? 'Less than a minute is' : `Its ${said} ${minutes === 1 ? 'is' : 'are'}`} kept in “${nudge.book}”`
  return (
    <DeskCard {...wait} closes role="status">
      <div data-desk-row>
        <Dial lit={Math.max(1, Math.round(nudge.share * 20))} words={minutes < 1 ? '<1' : num(minutes)} unit="min" />
        <div><small data-nudge-lead>Your {nudge.what} ended</small><h4 data-nudge-words className="private-text">{taskName(nudge.goal).text}</h4><small data-nudge-kept>{kept}</small></div>
      </div>
      <Close label="Got it" onClick={() => (chime('fold'), onDone())} circle={circle} />
    </DeskCard>
  )
}

/** A session, a break or a timer that ended while you were away: the timer's own sheet, its ring closed. */
function Ended({ nudge, onDone }: Of<'away'>): React.JSX.Element {
  const { wait, refused, failed, say } = useAsk(nudge, onDone)
  // The answer says whether it worked; when it did not, it is said, never cheered.
  const go = (run: () => Promise<boolean>, cue: Parameters<typeof chime>[0]): void => void run().then((worked) => {
    if (!worked) return (chime('nope'), say('Another session is running now, so this one cannot start again.'))
    window.api.showFocus(true)
    chime(cue)
    onDone()
  }, refused)
  const seen = (): void => (chime('fold'), onDone())
  const name = nudge.breakOf ? 'Your break' : nudge.timer ? 'Your timer' : taskName(nudge.goal).text
  const at = clock(nudge.endedAt)
  const lead = nudge.sleptAt ? sleptSaid({ ...nudge, goal: undefined, kind: nudge.breakOf ? 'break' : null }).join(', ') : nudge.breakOf ? `Over since ${at}` : `${nudge.timer ? 'Rang' : 'Ended'} at ${at}, while you were away`
  const again = !nudge.timer || nudge.breakOf
  return (
    <DeskCard {...wait} sheet={nudge.breakOf ? 'green' : 'lime'} closes role="group" aria-label={`${name}. ${lead}`}>
      <div data-desk-row>
        <Dial done />
        <div><h4 data-nudge-words className="private-text">{name}</h4><small data-nudge-lead>{lead}</small></div>
      </div>
      <Close label="Got it" onClick={seen} />
      <Keys>
        {again ? <Key main data-nudge-again onClick={() => go(() => haligtree.againSession().then((id) => !!id), 'anew')}>Go again</Key> : <Key main data-nudge-seen onClick={seen}>Got it</Key>}
        {!nudge.timer && nudge.idle && <Key data-nudge-keep onClick={() => go(() => haligtree.unawaySession(nudge.id), 'back')}>Keep going</Key>}
      </Keys>
      <Why words={failed} />
    </DeskCard>
  )
}

/** The sticky that just went, with its first words, or all of them: brought back from here for as long as every “Undo”. */
function StickyHidden({ nudge, onDone, onSaid }: Of<'sticky'>): React.JSX.Element {
  const circle = useRef<HTMLSpanElement>(null)
  const { wait } = useAsk(nudge, onDone, { circle })
  // Brought back by the key or the menu bar meanwhile: the card goes.
  useDropped(nudge.id, onDone)
  const all = nudge.id === 'all'
  const many = nudge.count > 1
  const paper = (nudge.tint && TINT_HUE[nudge.tint]) || 'var(--mf-sticky-plain, #f0e9db)'
  const back = (): void => {
    window.api.unhideSticky(nudge.id)
    chime('back')
    onSaid({ words: 'Back on your desktop' })
  }
  return (
    <DeskCard {...wait} closes role="group" aria-label="Hidden from your desktop">
      <div data-desk-row>
        <div aria-hidden className="desk-sticky" style={{ '--st': paper } as React.CSSProperties}>{many && <><i /><i className="desk-under" /></>}<div className="mf-stockpaper private-text">{nudge.words}</div></div>
        <div><small data-nudge-lead>Hidden from your desktop</small><h4 data-nudge-words className="private-text line-clamp-2">{all ? plural(nudge.count, 'sticky', 'stickies') : taskName(nudge.title).text || 'A sticky'}</h4></div>
      </div>
      <Close label={many ? 'Leave them hidden' : 'Leave it hidden'} onClick={() => (chime('fold'), onDone())} circle={circle} />
      <Keys><Key main data-nudge-unhide onClick={back}>{many ? 'Bring them back' : 'Bring it back'}</Key>{all && <small className="ml-1.5">or ⌃⌥⌘N</small>}</Keys>
    </DeskCard>
  )
}

/** A website kept closed during a focus round: a shop's sign on the door. Let through for a while, it turns over, and can be closed again before then. */
function Blocked({ nudge, onDone }: Of<'blocked'>): React.JSX.Element {
  const [open, setOpen] = useState<{ until: string; missed: boolean } | null>(null)
  const circle = useRef<HTMLSpanElement>(null)
  const { wait, refused, failed } = useAsk(nudge, onDone, { circle, restart: open ?? nudge })
  const allow = (): void => void call<{ until: string; missed: boolean } | null>('site-block:allow', nudge.site).then((said) => {
    if (!said) return chime('nope')
    chime('back')
    setOpen(said)
  }, refused)
  const close = (): void => void call('site-block:close', nudge.site).then(() => (chime('fold'), setOpen(null)), refused)
  const name = siteName(nudge.site)
  return (
    <DeskCard {...wait} closes role="group" aria-label={`${name}, ${open ? 'open' : 'closed'}`}>
      <div data-desk-row>
        <Sign open={!!open} />
        <div>
          <h4 data-nudge-words>{open ? `${name} is open until ${clock(open.until)}` : nudge.until ? `${name} opens again at ${clock(nudge.until)}` : `${name} is closed while you focus`}</h4>
          <small data-nudge-lead>{open ? 'Then it closes again' : nudge.hours ? 'When your work hours end' : nudge.until ? 'When this focus round ends' : 'Until this session ends'}</small>
        </div>
      </div>
      <Close label="Got it" onClick={() => (chime('fold'), onDone())} circle={circle} />
      {open?.missed && <p data-nudge-missed className="mt-2.5 text-[13px] leading-snug">{APP_NAME} could not open the page again. Open it in your browser.</p>}
      <Keys>{open ? <Key data-nudge-close onClick={close}>Close it now</Key> : <Key data-nudge-allow onClick={allow}>Allow {nudge.allowMinutes} min</Key>}</Keys>
      <Why words={failed} />
    </DeskCard>
  )
}

/** Something from a floating window that did not go through: the cause first. */
function Failed({ nudge, onDone }: Of<'failed'>): React.JSX.Element {
  const circle = useRef<HTMLSpanElement>(null)
  const { wait } = useAsk(nudge, onDone, { circle })
  const seen = (): void => (chime('fold'), onDone())
  // The cause, then what to do about it (whyFailed says both).
  const [cause, ...rest] = nudge.text.split(/(?<=\.) (?=[A-Z])/)
  return (
    <DeskCard {...wait} closes data-nudge-failed-save role="alert">
      <div data-desk-row>
        <AskedPage />
        <div><small data-nudge-lead>{(nudge.times ?? 1) > 1 ? `${num(nudge.times!)} things did not go through` : 'That did not go through'}</small><h4 data-nudge-words>{cause.replace(/\.$/, '')}</h4>{rest.length > 0 && <small>{rest.join(' ')}</small>}</div>
      </div>
      <Close label="Got it" onClick={seen} circle={circle} />
      <Keys><Key main data-nudge-seen onClick={seen}>Got it</Key></Keys>
    </DeskCard>
  )
}

/** Settled some other way (a practice started in another window, or asked inside the main window now that it is in front; a sticky brought back by its key): the card goes, with nothing more said. Never while its own answer is on the way. */
function useDropped(id: string, onDone: () => void): RefObject<boolean> {
  const answering = useRef(false)
  useEffect(() => window.api.onNudgeDrop?.((one) => void (one === id && !answering.current && onDone())), [id]) // eslint-disable-line react-hooks/exhaustive-deps
  return answering
}

/**
 * A practice offered at its time: the timer, set to its length and waiting. Its whole length, or just 5 minutes of it;
 * the other two say when it is asked again, with Undo. The card never takes the keys, so it shows none to press.
 */
function PracticeOffer({ nudge, onDone, onSaid }: Of<'practice'>): React.JSX.Element {
  const offer = nudge.offer
  // Its first line tells the time truthfully for as long as it is up: how late it is asked, once past the hour.
  const now = useMinute()
  const { wait, refused, failed } = useAsk(nudge, onDone)
  const answering = useDropped(offer.id, onDone)
  const answer = useAnswers(offer, answering, onSaid, refused)
  return (
    <DeskCard {...wait} closes data-nudge-practice data-practice-offer={offer.id} role="group" aria-label={offerSaid(offer, now)}>
      <div data-desk-row>
        <Dial set words={num(offer.minutes)} unit="min" />
        <div><small data-nudge-lead>{offerLead(offer, now)}</small><h4 data-nudge-words className="private-text">{offer.name}</h4></div>
      </div>
      <Close label="Not today" onClick={() => answer('skip')} />
      <Keys><PracticeKeys offer={offer} onStart={(short) => void startPractice(offer.id, short).then(onDone, refused)} onLater={() => answer('later')} /></Keys>
      <Why words={failed} />
    </DeskCard>
  )
}
/** Not now, or not today, for either practice card: what was answered is said in its place, with Undo. */
function useAnswers(offer: Of<'practice'>['nudge']['offer'], answering: RefObject<boolean>, onSaid: (said: SaidOf) => void, refused: (error: unknown) => void): (how: 'skip' | 'later') => void {
  return (how) => ((answering.current = true), void answerOffer(offer, how).then(onSaid, (error) => ((answering.current = false), refused(error))))
}
/** A practice skipped at the same time again and again: the time that seems to suit you, on a clock whose hands go there when you say so. */
function PracticeMove({ nudge, onDone, onSaid }: Of<'practice'>): React.JSX.Element {
  const offer = nudge.offer
  const { from, to } = offer.suggest!
  const [undo, setUndo] = useState<(() => Promise<unknown>) | null>(null)
  const circle = useRef<HTMLSpanElement>(null)
  const { wait, refused, failed } = useAsk(nudge, onDone, { circle, restart: undo ?? nudge, ms: undo ? TAKE_BACK : ANSWER })
  const answering = useDropped(offer.id, onDone)
  const answer = useAnswers(offer, answering, onSaid, refused)
  const [skipped, better] = suggestSaid(offer.suggest!)
  useEffect(() => (undo ? offerUndo(`Now at ${timeSaid(to)}`, undo, onDone) : undefined), [undo]) // eslint-disable-line react-hooks/exhaustive-deps
  const move = (at: string | null): void => {
    answering.current = true
    void practices.move(offer.id, at).then((was) => {
      chime(at ? 'move' : 'tap')
      const back = (): Promise<unknown> => (was ? practices.unmove(was) : Promise.resolve())
      if (at) setUndo(() => back)
      else onSaid({ words: `Staying at ${timeSaid(from)}`, undo: back })
    }, (error) => ((answering.current = false), refused(error)))
  }
  return (
    <DeskCard {...wait} closes data-nudge-practice data-practice-offer={offer.id} data-practice-suggest role="group" aria-label={`${offer.name}. ${skipped}. ${better}`}>
      <div data-desk-row>
        <Face minutes={minutesOf(undo ? to : from) + (undo && minutesOf(to) < minutesOf(from) ? 720 : 0)} />
        <div><small data-nudge-lead>{undo ? `Now at ${timeSaid(to)}` : skipped}</small><h4 data-nudge-words className="private-text">{offer.name}</h4></div>
      </div>
      {undo ? (
        <>
          <Close label="Close" onClick={() => (chime('fold'), onDone())} circle={circle} />
          <Keys><Key data-nudge-undo onClick={() => (chime('undo'), void takeBack())}>Undo</Key></Keys>
        </>
      ) : (
        <>
          <Close label="Not today" onClick={() => answer('skip')} />
          <p className="mt-[11px] text-[13.6px]">{better}</p>
          <Keys><Key main data-practice-move onClick={() => move(to)}>Move to {timeSaid(to)}</Key><Key data-practice-keep-time onClick={() => move(null)}>Keep {timeSaid(from)}</Key></Keys>
          <div className="mt-1.5 -ml-2.5 flex flex-wrap gap-0.5"><Key bare data-practice-start onClick={() => void startPractice(offer.id).then(onDone, refused)}>Start now</Key><PracticeLater onLater={() => answer('later')} /></div>
        </>
      )}
      <Why words={failed} />
    </DeskCard>
  )
}

/** An answer, said: with Undo while it can be taken back, or only that it was done. */
function Said({ said, onDone, onAsk }: { said: SaidOf; onDone: () => void; onAsk: () => void }): React.JSX.Element {
  const circle = useRef<HTMLSpanElement>(null)
  const wait = usePatience(said.undo ? TAKE_BACK : SAID, onDone, true, said, circle)
  // ⌘Z in the main window takes it back too (this window never takes the keys from what you are typing in).
  useEffect(() => (said.undo ? offerUndo(said.words, said.undo, said.asks ? onAsk : onDone) : undefined), [said]) // eslint-disable-line react-hooks/exhaustive-deps
  return <DeskCard {...wait}><Done words={said.words} circle={said.undo ? circle : undefined} undo={said.undo && (() => (chime('undo'), void takeBack()))} /></DeskCard>
}
