import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { AliveIcon } from '@/components/ui/alive-icon'
import BrainCircuitIcon from '@/components/ui/brain-circuit-icon'
import ClockIcon from '@/components/ui/clock-icon'
import XIcon from '@/components/ui/x-icon'
import EyeOffIcon from '@/components/ui/eye-off-icon'
import LockIcon from '@/components/ui/lock-icon'
import TriangleAlertIcon from '@/components/ui/triangle-alert-icon'
// The theme's colours: this window has no editor, which is what usually brings them.
import '@/assets/styles/_variables.scss'
import { chime } from '@/lib/sound'
import { call, useAppearance, haligtree, type TaskFull } from '@/lib/haligtree'
import { taskName, touchedDays, touches } from '@/lib/tasks'
import { clock, useMinute } from '@/lib/clock'
import { ISLAND } from '@/lib/float'
import { Tip, whyFailed } from './ui'
import { Check, ChevronDown } from 'lucide-react'
import { tickRing, tickSaid } from './task-input'
import { ProjectMark } from './side-folder-section'
import { projects, type Project } from '@/lib/projects'
import { loud } from '@/lib/loud'
import { LengthMark } from './length-mark'
import { usePatience } from '@/lib/patience'
import type { Nudge } from '../../../../main/nudge'
import { sleptSaid } from '@/lib/slept'
import { still } from '@/lib/motion'
import { dayKey } from '../../../../main/dates'
import { offerUndo, takeBack } from '@/lib/float-undo'
import { OFFER_LENGTH, answerOffer, offerLead, offerSaid, practices, startPractice, suggestSaid, timeSaid } from '@/lib/practices'
import CheckIcon from '@/components/ui/checked-icon'
import { APP_NAME } from '../../../../main/name'
import { quoted } from '../../../../main/clip'
import { siteSaid } from '../../../../main/site-hosts'

/** How long a card waits unanswered before it slides away (the task or review is still asked once more later). */
const LINGER = 2 * 60_000
const LINGER_AWAY = 10 * 60_000
/** A sticky hidden: long enough to change your mind, then out of the way. */
const LINGER_STICKY = 12_000
/** A site sent away: long enough to read it and choose “Allow 5 min”. */
const LINGER_BLOCKED = 10_000
/** A save that failed: long enough to read what to do about it. */
const LINGER_FAILED = 12_000
/** Cards shown at once; more wait behind “+N more”. */
const SHOWN = 3
const keyOf = (nudge: Nudge): string => (nudge.kind === 'review' ? 'review' : `${nudge.kind}:${nudge.id}`)

// The app's own buttons, never a coloured pill of their own (the user, 24 Nov: a blue pill and blue words read as
// another app's notification): the main answer filled in the theme's ink, the others quiet words, each with the hand.
const PRIMARY = 'flex h-7 shrink-0 cursor-pointer items-center rounded-md bg-primary px-3 text-control font-medium text-primary-foreground transition-colors hover:bg-primary/85 active:scale-[0.97]'
/** Every card's sheet: the app's popover (FLOAT's corner, ring and fill), opaque, with a lift small enough for the window's 10px margin. */
const SHEET = 'relative overflow-hidden rounded-float bg-[var(--mf-float)] ring-1 ring-foreground/10 shadow-[0_1px_2px_color-mix(in_oklab,var(--mf-shadow-ink)_14%,transparent),0_6px_18px_-4px_color-mix(in_oklab,var(--mf-shadow-ink)_18%,transparent)]'
/** How long an answer with Undo stays up before the card goes. */
const LINGER_SAID = 6_000
const WORD = 'flex h-7 shrink-0 cursor-pointer items-center rounded-md px-2.5 text-control font-medium text-(--mf-muted-strong) transition-colors hover:bg-accent hover:text-foreground active:scale-[0.97]'

/**
 * Haligtree's own nudge, in a window of its own at the top right: a task due now
 * (Done, In 10 min, Open), the daily review (Review now, In an hour), or a
 * session that ended while you were away (Go again, Keep going). A card is
 * answered with its buttons, and one left alone slides away after a while;
 * the task or review it was about is asked once more, then left be.
 */
export function NudgeCards(): React.JSX.Element {
  useAppearance()
  const [cards, setCards] = useState<Nudge[]>([])
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    document.documentElement.style.background = 'transparent'
    document.body.style.background = 'transparent'
    return window.api.onNudge((one) => {
      const nudge = one as Nudge
      // The same task or review again replaces its card rather than stacking a second.
      // Three at most are shown; the rest wait under them as “+2 more” and come up as those are answered.
      setCards((all) => [nudge, ...all.filter((card) => keyOf(card) !== keyOf(nudge))].slice(0, 12))
      // A sticky just hidden made its own sound as it went: the card says so quietly.
      // A site sent away is a soft “not now”, never a bell.
      if (nudge.kind === 'blocked') chime('nope')
      else if (nudge.kind === 'practice') chime('hint')
      else if (nudge.kind !== 'sticky' && nudge.kind !== 'failed') chime(nudge.kind !== 'away' && nudge.again ? 'nudgeMore' : 'hint')
    })
  }, [])
  // The window is as tall as its cards; with none left (once they have slid away) it hides.
  useLayoutEffect(() => {
    if (!box.current || !cards.length) return
    const watch = new ResizeObserver(() => box.current && window.api.nudgeSize(box.current.offsetHeight + 24))
    watch.observe(box.current)
    return () => watch.disconnect()
  }, [cards.length])
  const drop = (nudge: Nudge): void => {
    setCards((all) => all.filter((card) => keyOf(card) !== keyOf(nudge)))
    // A practice's card gone from the corner: Home's “Now” card has the offer from here, if it is still open.
    if (nudge.kind === 'practice') window.api.practiceCardGone?.(nudge.id)
  }
  const calm = still()
  // A site's notice hung above the pill (the pill near the screen's foot): its cards sit at the window's foot, the
  // newest nearest the pill, and the window grows upward, so a card already up never moves.
  const above = cards.some((card) => card.kind === 'blocked' && card.above)
  return (
    <div data-clear data-above={above || undefined} className={`mf-floating flex h-screen flex-col overflow-hidden p-[0.5882rem] font-sans text-[0.7647rem] text-foreground ${above ? 'justify-end' : ''}`}>
      <div ref={box} data-clear className={`flex gap-2 ${above ? 'flex-col-reverse' : 'flex-col'}`}>
        <AnimatePresence initial onExitComplete={() => setCards((all) => (all.length ? all : (window.api.nudgeSize(0), all)))}>
          {cards.slice(0, SHOWN).map((nudge) => (
            <motion.div
              key={keyOf(nudge)}
              // By position only, so a card's words never stretch as the others come and go.
              layout={calm ? false : 'position'}
              data-nudge={nudge.kind}
              // From just beside where it lands (8px), never from far off.
              initial={calm ? { opacity: 0 } : { opacity: 0, x: 8, scale: 0.98 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={calm ? { opacity: 0, transition: { duration: 0.15, ease: [0.42, 0, 0.58, 1] as const } } : { opacity: 0, x: 8, transition: { duration: 0.2, ease: [0.42, 0, 0.58, 1] as const } }}
              transition={calm ? { duration: 0.18, ease: [0.42, 0, 0.58, 1] as const } : { duration: 0.35, ease: [0.42, 0, 0.58, 1] as const }}
            >
              <Card nudge={nudge} onDone={() => drop(nudge)} />
            </motion.div>
          ))}
          {cards.length > SHOWN && (
            <motion.button key="more" type="button" data-nudge-more layout={calm ? false : 'position'}
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.15, ease: [0.42, 0, 0.58, 1] as const } }}
              onClick={() => (chime('open'), window.api.openInHome('view', 'today'))}
              className={`${SHEET} ml-auto flex h-7 cursor-pointer items-center px-3 text-control font-medium text-(--mf-muted-strong) transition-colors hover:text-foreground`}>
              +{cards.length - SHOWN} more
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

function Card({ nudge, onDone }: { nudge: Nudge; onDone: () => void }): React.JSX.Element {
  // Left alone it slides away, but never from under the pointer, nor while its window is hidden.
  const wait = usePatience(nudge.kind === 'away' ? LINGER_AWAY : nudge.kind === 'sticky' ? LINGER_STICKY : nudge.kind === 'blocked' ? LINGER_BLOCKED : nudge.kind === 'failed' ? LINGER_FAILED : LINGER, onDone, true, nudge)
  // What went wrong, said on the card: another session running, or a save that failed.
  const [failed, setFailed] = useState<string | null>(null)
  // Answered with something that can be taken back (Done, Not today, In 30 min): the card says so, with Undo, then goes.
  const [said, setSaid] = useState<{ words: string; undo: () => Promise<unknown> } | null>(null)
  // Asked again (an Undo brings an offer back): the card asks, rather than still saying the answer.
  useEffect(() => setSaid(null), [nudge])
  // `checked`: the answer says whether it worked; when it did not, it is said, never cheered.
  const act = (run: () => Promise<unknown>, cue: Parameters<typeof chime>[0], checked = false): void => void run().then((worked) => {
    if (checked && !worked) return void (chime('nope'), setFailed('Another session is running now, so this one cannot start again.'))
    chime(cue)
    onDone()
  }, refused)
  // A save that failed keeps the card up, saying why, so it can be tried again.
  const refused = (error: unknown): void => (chime('nope'), setFailed(`Not saved: ${whyFailed(error)}.`))
  if (said) return <Said said={said} onDone={onDone} />
  if (nudge.kind === 'task') return <TaskDue nudge={nudge} wait={wait} act={act} onSaid={setSaid} refused={refused} failed={failed} />
  if (nudge.kind === 'blocked') return <Blocked nudge={nudge} wait={wait} act={act} />
  if (nudge.kind === 'practice') return <PracticeOffer nudge={nudge} wait={wait} onDone={onDone} onSaid={setSaid} />
  if (nudge.kind === 'failed') return (
    <div {...wait} data-nudge-failed-save role="alert" className={`${SHEET} px-3.5 pt-3 pb-3`}>
      <Head icon={TriangleAlertIcon} lead="That did not go through" words={nudge.text}>
        <Tip label="Got it"><button type="button" aria-label="Got it" onClick={() => act(() => Promise.resolve(), 'fold')}
          className="-mt-1 -mr-1.5 flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
          <AliveIcon icon={XIcon} size={14} />
        </button></Tip>
      </Head>
    </div>
  )
  // When it was due, said: "Still due" alone left you guessing since when.
  const lead = nudge.kind === 'sticky' ? 'Sticky hidden' : nudge.kind === 'review' ? (nudge.again ? 'Still time to review' : 'Time to review') : nudge.timer ? (nudge.breakOf ? 'Your break ended' : 'Your timer ended') : 'Your session ended'
  const icon = nudge.kind === 'sticky' ? EyeOffIcon : nudge.kind === 'review' ? BrainCircuitIcon : ClockIcon
  const words = nudge.kind === 'sticky' ? `${quoted(taskName(nudge.title).text, 80)} is hidden. ⌃⌥⌘N shows your stickies again, this one too` : nudge.kind === 'review' ? nudge.text : nudge.sleptAt ? sleptSaid({ ...nudge, kind: nudge.breakOf ? 'break' : null }).join(', ') : `At ${clock(nudge.endedAt)}, while you were away${nudge.timer ? '' : `: ${quoted(taskName(nudge.goal).text, 80)}`}`
  const seen = (): void => act(() => (nudge.kind === 'sticky' ? Promise.resolve() : nudge.kind === 'review' ? haligtree.reviewSeen() : Promise.resolve()), 'fold')
  return (
    <div {...wait} className={`${SHEET} px-3.5 pt-3 pb-3`}>
      <Head icon={icon} lead={lead} words={words}>
        <Tip label={nudge.kind === 'review' ? 'Not today' : nudge.kind === 'sticky' ? 'Leave it hidden' : 'Got it: no more reminders about this one'}><button type="button" aria-label={nudge.kind === 'review' ? 'Not today' : 'Got it'} onClick={seen}
          className="-mt-1 -mr-1.5 flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
          <AliveIcon icon={XIcon} size={14} />
        </button></Tip>
      </Head>
      {failed && <p role="status" data-nudge-failed className="mt-2 pl-[1.5294rem] text-[0.7647rem] leading-snug text-foreground">{failed}</p>}
      <div className="mt-2.5 flex items-center gap-1 pl-[1.5294rem]">
        {nudge.kind === 'sticky' && (
          <button type="button" data-nudge-unhide onClick={() => act(async () => window.api.unhideSticky(nudge.id), 'back')} className={PRIMARY}>Bring it back</button>
        )}
        {nudge.kind === 'review' && (
          <>
            <button type="button" data-nudge-review onClick={() => act(() => haligtree.reviewSeen().then(() => window.api.openInHome('view', 'review', ':today')), 'open')} className={PRIMARY}>Review now</button>
            <button type="button" data-nudge-later onClick={() => act(() => haligtree.reviewLater(3600_000), 'fold')} className={WORD}>In an hour</button>
          </>
        )}
        {nudge.kind === 'away' && (
          <>
            {(!nudge.timer || nudge.breakOf) && <button type="button" data-nudge-again onClick={() => act(() => haligtree.againSession().then((id) => (id && window.api.showFocus(true), !!id)), 'anew', true)} className={PRIMARY}>Go again</button>}
            {!nudge.timer && nudge.idle && <button type="button" onClick={() => act(() => haligtree.unawaySession(nudge.id).then((back) => (back && window.api.showFocus(true), back)), 'back', true)} className={WORD}>Keep going</button>}
          </>
        )}
      </div>
    </div>
  )
}

/** “Later”'s choices, each with when it comes back: an evening that has begun is not offered. */
function laterChoices(now: Date): { label: string; at: Date }[] {
  const at = (days: number, hour: number): Date => new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, hour)
  return [
    { label: 'In 10 min', at: new Date(now.getTime() + 10 * 60_000) },
    { label: 'In 1 hour', at: new Date(now.getTime() + 3600_000) },
    ...(now.getHours() < 17 ? [{ label: 'This evening', at: at(0, 18) }] : []),
    { label: 'Tomorrow morning', at: at(1, 9) }
  ]
}

/**
 * A task due, drawn as its own row in Tasks is, on a Mac banner: its tick (in its priority's ring) on the left, its
 * name in the row's type with its project small after it, when it was due quiet under it (red once late). Ticked, it
 * is done, with the done sound and Undo; the card itself opens the task; “Later” asks again then; the cross shows on
 * hover only (26 Nov: "a bit plain/basic first draft looking, not premium, not apple, not haligtree").
 */
function TaskDue({ nudge, wait, act, onSaid, refused, failed }: {
  nudge: Extract<Nudge, { kind: 'task' }>
  wait: ReturnType<typeof usePatience>
  act: (run: () => Promise<unknown>, cue: Parameters<typeof chime>[0]) => void
  onSaid: (said: { words: string; undo: () => Promise<unknown> }) => void
  refused: (error: unknown) => void
  failed: string | null
}): React.JSX.Element {
  const [task, setTask] = useState<TaskFull | null>(null)
  const [project, setProject] = useState<Project | null>(null)
  const [ticked, setTicked] = useState(false)
  const [later, setLater] = useState(false)
  useMinute()
  useEffect(() => void haligtree.task(nudge.id).then((one) => {
    setTask(one)
    if (one?.projectId) void projects.list().then((all) => setProject(all.find((each) => each.id === one.projectId) ?? null), () => undefined)
  }, () => undefined), [nudge])
  const name = taskName(nudge.title).text
  const due = task?.dueAt && !task.allDay ? task.dueAt : null
  const late = nudge.again || (!!due && Date.now() - new Date(due).getTime() > 5 * 60_000)
  const lead = due ? (late ? `Late · it was ${clock(due)}` : `Due now · ${clock(due)}`) : late ? 'Still due' : 'Due now'
  const calm = still()
  const tick = (event: React.MouseEvent): void => {
    event.stopPropagation()
    if (ticked) return
    // One that runs over days is touched for today, as its circle does in every list (lib/tasks.ts `touches`): done is for its last day.
    if (task && touches(task)) {
      const was = task.touched ?? null
      chime('tick')
      return void haligtree.saveTask(nudge.id, { touched: JSON.stringify([...new Set([...touchedDays(task), dayKey()])].sort()) }).then(() => haligtree.alertSeen(nudge.id))
        .then(() => onSaid({ words: `Touched today: ${name}`, undo: () => haligtree.saveTask(nudge.id, { touched: was }) }), refused)
    }
    chime('done')
    setTicked(true)
    // The check is seen landing in the ring before the card says “Done” with Undo.
    void haligtree.doneTask(nudge.id).then((was) => setTimeout(() => onSaid({ words: `Done: ${name}`, undo: () => haligtree.undoneTask(nudge.id, was) }), calm ? 0 : 420), (error) => (setTicked(false), refused(error)))
  }
  const open = (): void => act(() => haligtree.alertSeen(nudge.id).then(() => window.api.openInHome('task', nudge.id)), 'open')
  return (
    <div {...wait} data-nudge-task role="group" aria-label={`${name}, ${lead}`} onClick={open} className={`${SHEET} group/card cursor-pointer px-3.5 pt-3 pb-3`}>
      <div className="flex items-start gap-3">
        <Tip label={task && touches(task) ? 'Touched it today: a dot on its day. Done is for its last day' : tickSaid('Complete', task?.priority)}>
          <button type="button" data-nudge-done data-task-tick data-priority={task?.priority || undefined} role="checkbox" aria-checked={ticked} aria-label={tickSaid(name, task?.priority)} onClick={tick}
            className="group/tick relative mt-px flex size-[1.0588rem] shrink-0 cursor-pointer items-center justify-center rounded-full border-[1.5px] border-muted-foreground/60 transition-colors after:absolute after:-inset-[5px] after:rounded-full hover:bg-accent"
            style={ticked ? { borderColor: 'var(--tt-color-text-green)', background: 'var(--tt-color-text-green)' } : tickRing(task?.priority)}>
            {ticked
              ? <motion.span initial={calm ? false : { scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.35, ease: [0.42, 0, 0.58, 1] as const }} className="flex text-white"><Check className="size-3" strokeWidth={3} /></motion.span>
              : <Check className="size-3 opacity-0 transition-opacity group-hover/tick:opacity-60" />}
          </button>
        </Tip>
        <span className="min-w-0 flex-1">
          <span data-nudge-words className="line-clamp-2 text-body leading-snug">
            <span className={ticked ? 'mf-strike' : undefined}>{name}</span>
            {project && (
              <span data-nudge-project className="ml-2 inline-flex translate-y-[-1px] items-center gap-1 align-middle text-meta text-muted-foreground">
                <ProjectMark project={project} className="size-3" />{project.name}
              </span>
            )}
          </span>
          <span className="mt-1 flex items-center gap-2">
            <span data-nudge-lead {...loud(late ? 'late' : undefined, 'min-w-0 flex-1 truncate text-meta text-muted-foreground')}>{lead}</span>
            <button type="button" data-nudge-later aria-expanded={later} onClick={(event) => (event.stopPropagation(), chime(later ? 'fold' : 'open'), setLater(!later))}
              className="-my-1 -mr-1 flex h-6 shrink-0 cursor-pointer items-center gap-0.5 rounded-md pr-1 pl-2 text-control font-medium text-(--mf-muted-strong) transition-colors hover:bg-accent hover:text-foreground aria-expanded:bg-accent aria-expanded:text-foreground">
              Later<ChevronDown className={`size-3.5 transition-transform ${later ? 'rotate-180' : ''}`} />
            </button>
          </span>
        </span>
        <Tip label="Got it: no more reminders about this one">
          <button type="button" aria-label="Got it" onClick={(event) => (event.stopPropagation(), act(() => haligtree.alertSeen(nudge.id), 'fold'))}
            className="-mt-1 -mr-1.5 flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground opacity-0 transition-[opacity,background-color,color] group-hover/card:opacity-100 focus-visible:opacity-100 hover:bg-accent hover:text-foreground">
            <AliveIcon icon={XIcon} size={14} />
          </button>
        </Tip>
      </div>
      {failed && <p role="status" data-nudge-failed className="mt-2 pl-[1.7647rem] text-[0.7647rem] leading-snug text-foreground">{failed}</p>}
      <AnimatePresence initial={false}>
        {later && (
          <motion.div key="later" data-nudge-later-menu role="menu" onClick={(event) => event.stopPropagation()}
            initial={calm ? { opacity: 0 } : { height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={calm ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={calm ? { duration: 0.12, ease: [0.42, 0, 0.58, 1] as const } : { duration: 0.35, ease: [0.42, 0, 0.58, 1] as const }} className="cursor-default overflow-hidden pl-[1.7647rem]">
            <div className={`${ISLAND} mt-2.5 rounded-lg`}>
              {laterChoices(new Date()).map((choice) => (
                <button key={choice.label} type="button" role="menuitem" data-later={choice.label} onClick={() => act(() => haligtree.alertLater(nudge.id, choice.at.getTime() - Date.now()), 'fold')}
                  className="flex h-8 w-full cursor-pointer items-center gap-2 px-2.5 text-left text-control text-foreground transition-colors hover:bg-accent">
                  <span className="flex-1">{choice.label}</span>
                  <span className="text-meta text-muted-foreground tabular-nums">{clock(choice.at.toISOString())}</span>
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/**
 * A website sent away during a focus round, said under the pill: which, and
 * until when, with “Allow 5 min” to let it through for a while this round.
 * Allowed, the card says until when, then goes.
 */
function Blocked({ nudge, wait, act }: { nudge: Extract<Nudge, { kind: 'blocked' }>; wait: ReturnType<typeof usePatience>; act: (run: () => Promise<unknown>, cue: Parameters<typeof chime>[0]) => void }): React.JSX.Element {
  const [allowed, setAllowed] = useState<string | null>(null)
  // Its tab could not be put back (the browser was closed): said, and left up longer to read.
  const [missed, setMissed] = useState(false)
  const allow = (): void => void call<{ until: string; missed: boolean } | null>('site-block:allow', nudge.site).catch(() => null).then((said) => {
    if (!said) return chime('nope')
    chime('back')
    setAllowed(said.until)
    setMissed(said.missed)
    setTimeout(() => act(() => Promise.resolve(), 'fold'), said.missed ? 6000 : 2400)
  })
  const words = allowed ? `${quoted(siteSaid(nudge.site), 80)} is allowed until ${clock(allowed)}, then blocked again` : `${quoted(siteSaid(nudge.site), 80)} is blocked until ${nudge.until ? clock(nudge.until) : 'this session ends'}`
  return (
    <div {...wait} className={`${SHEET} px-3.5 pt-3 pb-3`}>
      <div className="flex items-start gap-2.5">
        <span className="flex h-5 w-4 shrink-0 items-center justify-center text-muted-foreground">
          <AliveIcon icon={LockIcon} size={14} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-meta text-muted-foreground">{allowed ? `Let through for ${nudge.allowMinutes} minutes` : 'Website blocked'}</span>
          <span data-nudge-words className="line-clamp-2 text-body font-semibold">{words}</span>
        </span>
        <Tip label="Got it"><button type="button" aria-label="Got it" onClick={() => act(() => Promise.resolve(), 'fold')}
          className="-mt-1 -mr-1.5 flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
          <AliveIcon icon={XIcon} size={14} />
        </button></Tip>
      </div>
      {missed && <p data-nudge-missed className="mt-2 pl-[1.5294rem] text-[0.7941rem] leading-[1.0588rem] font-semibold">{APP_NAME} could not open the page again. Open it in your browser.</p>}
      {!allowed && (
        <div className="mt-2.5 flex items-center gap-1 pl-[1.5294rem]">
          <button type="button" data-nudge-allow onClick={allow} className={WORD}>Allow {nudge.allowMinutes} min</button>
        </div>
      )}
    </div>
  )
}

/** The head every card shares: its icon on the title's line, what it is, and what it is about. `mark`: a quiet fact of its own at the end of the first line (a practice's “5 min”). */
function Head({ icon, lead, words, mark, children }: { icon: Parameters<typeof AliveIcon>[0]['icon']; lead: string; words: string; mark?: string; children?: React.ReactNode }): React.JSX.Element {
  // As a Mac notification reads: what it is about first, in the ink; why it is here under it, quiet; the icon in the
  // theme's quiet ink on the title's first line, never a coloured badge (24 Nov) nor a disc (25 Nov: "feels like a separate app").
  return (
    <div className="flex items-start gap-2.5">
      <span className="flex h-5 w-4 shrink-0 items-center justify-center text-muted-foreground">
        <AliveIcon icon={icon} size={14} play />
      </span>
      <span className="min-w-0 flex-1">
        <span data-nudge-words className="line-clamp-2 text-body font-semibold">{words}</span>
        {mark ? (
          <span className="mt-0.5 flex items-center gap-2">
            <span data-nudge-lead className="min-w-0 flex-1 text-meta text-muted-foreground">{lead}</span>
            <LengthMark data-nudge-mark>{mark}</LengthMark>
          </span>
        ) : <span data-nudge-lead className="mt-0.5 block text-meta text-muted-foreground">{lead}</span>}
      </span>
      {children}
    </div>
  )
}

/**
 * A practice offered at its time: the one place it is asked, here with the
 * other asks. Start opens the bubble and what it loads; Not today and In 30
 * min say so with Undo. The card never takes the keys (this window never
 * takes them from what you are typing in), so it shows no keys to press.
 */
function PracticeOffer({ nudge, wait, onDone, onSaid }: { nudge: Extract<Nudge, { kind: 'practice' }>; wait: ReturnType<typeof usePatience>; onDone: () => void; onSaid: (said: { words: string; undo: () => Promise<unknown> }) => void }): React.JSX.Element {
  const offer = nudge.offer
  // Its first line tells the time truthfully for as long as it is up: how late it is asked, once past the hour.
  const now = useMinute()
  const [failed, setFailed] = useState<string | null>(null)
  const refused = (error: unknown): void => (chime('nope'), (answering.current = false), setFailed(`Not saved: ${whyFailed(error)}.`))
  // Started or answered in another window, or asked inside the main window now that it is in front: this card goes,
  // with nothing more said. Never while its own answer is on the way: that one stays to say so, with Undo.
  const answering = useRef(false)
  useEffect(() => window.api.onNudgeDrop?.((id) => void (id === offer.id && !answering.current && onDone())), [offer.id])
  const answer = (how: 'skip' | 'later'): void => ((answering.current = true), void answerOffer(offer, how).then(onSaid, refused))
  const move = (to: string | null): void => void practices.move(offer.id, to).then(() => chime(to ? 'move' : 'tap'), refused)
  return (
    <div {...wait} data-nudge-practice data-practice-offer={offer.id} role="group" aria-label={offerSaid(offer, now)} className={`${SHEET} px-3.5 pt-3 pb-3`}>
      <Head icon={ClockIcon} lead={offerLead(offer, now)} mark={OFFER_LENGTH} words={offer.name} />
      <div className="mt-2.5 flex flex-wrap items-center gap-1 pl-[1.5294rem]">
        <button type="button" data-practice-start onClick={() => void startPractice(offer.id).then(onDone, refused)} className={PRIMARY}>Start</button>
        <button type="button" data-practice-skip onClick={() => answer('skip')} className={WORD}>Not today</button>
        <button type="button" data-practice-later onClick={() => answer('later')} className={WORD}>In 30 min</button>
      </div>
      {failed && <p role="status" data-nudge-failed className="mt-2 pl-[1.5294rem] text-[0.7647rem] leading-snug text-foreground">{failed}</p>}
      {offer.suggest && (
        <div data-practice-suggest className="mt-2.5 ml-[1.5294rem] border-t pt-2">
          <p className="text-[0.7647rem] leading-[1.0588rem] text-foreground">{suggestSaid(offer.suggest)} Move it?</p>
          <div className="mt-1.5 flex gap-1">
            <button type="button" data-practice-move onClick={() => move(offer.suggest!.to)} className={PRIMARY}>Move to {timeSaid(offer.suggest.to)}</button>
            <button type="button" data-practice-keep-time onClick={() => move(null)} className={WORD}>Keep {timeSaid(offer.suggest.from)}</button>
          </div>
        </div>
      )}
    </div>
  )
}

/** An answer that can be taken back: what was done, and Undo, for a few seconds. */
function Said({ said, onDone }: { said: { words: string; undo: () => Promise<unknown> }; onDone: () => void }): React.JSX.Element {
  const wait = usePatience(LINGER_SAID, onDone, true, said)
  // ⌘Z in the main window takes it back too (this window never takes the keys from what you are typing in).
  useEffect(() => offerUndo(said.words, said.undo, onDone), [said])
  return (
    <div {...wait} data-nudge-said role="status" className={`${SHEET} flex items-center gap-2.5 py-2.5 pr-2 pl-3.5`}>
      {/* The tick on the words' first line, the two of them centred with "Undo" as one (design language, Lists and rows). */}
      <span className="flex min-w-0 flex-1 items-start gap-2.5 text-body">
        <span className="flex h-[1lh] w-4 shrink-0 items-center justify-center text-muted-foreground">
          <AliveIcon icon={CheckIcon} size={14} play />
        </span>
        <span data-nudge-words className="min-w-0 flex-1 line-clamp-2 font-semibold">{said.words}</span>
      </span>
      <button type="button" data-nudge-undo onClick={() => (chime('undo'), void takeBack())} className={WORD}>Undo</button>
    </div>
  )
}
