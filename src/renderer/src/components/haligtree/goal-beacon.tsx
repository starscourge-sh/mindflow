import { DRAG, STICKY_BUTTON, STILL } from './sticky-note'
import { FOLD_CARD, usePillWords } from './desk-pill'
import { useEffect, useRef, useState } from 'react'
import { Flag, Minus } from 'lucide-react'
import { motion } from 'motion/react'
import { sayNow } from './ui'

import { EASE, shift, still } from '@/lib/motion'
import { chime } from '@/lib/sound'
import { wornStyle } from '@/lib/theme'
import { useStickyDo } from '@/lib/sticky-do'
import { useAppearance, useLive, haligtree, type ItemFull } from '@/lib/haligtree'
import { useMilestones, type Milestone } from '@/lib/milestones'
import { Journey, NeedBody, goalInk, markOf, openOnes, useToday, warmth } from './goals-view'
import { dayKey, num } from '../../../../main/dates'
import { YEAR, daysBetween, daysLeft, farOff, leftSaid, percent, wayThrough } from '../../../../main/goal-days'
import { glanceOf, moreSaid } from '../../../../main/goal-glance'
import { SandboxStamp } from '@/components/haligtree/sandbox'
import { SANDBOX } from '@/lib/sandbox'
import { quoted } from '../../../../main/clip'
import { AliveIcon } from '@/components/ui/alive-icon'
import ExternalLinkIcon from '@/components/ui/external-link-icon'

/**
 * A goal's card on the desktop: one material in all three of its sizes (main.css .mf-glance: the float colour, whole,
 * a hairline of light inside its top edge, one soft shadow). A small widget: continuous corners, 16 points of
 * padding, one left edge. No tape, no lean, no paper grain: those are a note's.
 */
const CARD = 'mf-glance relative isolate flex h-full flex-col gap-3 rounded-[22px] p-4 text-control text-foreground'

type Goal = ItemFull

/** A sticky window's own: see-through round the card, and counted each time it is shown, so it arrives again rather than turning into wallpaper. */
function useArrival(): number {
  const [shown, setShown] = useState(0)
  useEffect(() => {
    document.documentElement.style.background = 'transparent'
    document.body.style.background = 'transparent'
    const onShow = (): void => void (document.visibilityState === 'visible' && setShown((count) => count + 1))
    document.addEventListener('visibilitychange', onShow)
    return () => document.removeEventListener('visibilitychange', onShow)
  }, [])
  return shown
}

/**
 * The window round a card: it comes in once, and from then on nothing of it moves when pointed at (the owner, 16 Dec:
 * "it jolts when i hover"): no rise, no tape coming and going, no grabber taking the tape's place. The card is carried
 * by a press anywhere on it that is not a control (DRAG).
 */
function Desk({ shown, children, onEnter, onLeave }: { shown: number; children: React.ReactNode; onEnter?: () => void; onLeave?: () => void }): React.JSX.Element {
  return (
    <motion.div
      key={shown}
      // A card that is its disc, or grown out of it, has the disc's own motion: never a second fade of its own.
      initial={still() || document.querySelector('[data-desk-pill]') ? false : { opacity: 0, transform: shift('translateY(8px) scale(0.98)') }}
      animate={{ opacity: 1, transform: shift('translateY(0px) scale(1)') }}
      transition={{ duration: 0.24, ease: EASE }}
      // Every card's window keeps room round the card for its shadow (main's insetOf).
      data-clear
      className="h-screen p-[1.1765rem]"
      onPointerEnter={onEnter}
      onPointerLeave={onLeave}
    >
      {children}
    </motion.div>
  )
}

/**
 * One goal's card on the desktop, in a window of its own (see `beacons` in main): that goal alone. It is the Goals
 * page's own card (goals-view.tsx NeedBody), with the next day marked for it and its grid of days under the bar.
 */
export function GoalSticky({ id }: { id: string }): React.JSX.Element {
  useAppearance()
  const today = useToday()
  const shown = useArrival()
  // Its right-click menu's own lines: open the goal as its ↗ does, and take its card down, named in "Put it back".
  useStickyDo({
    open: () => (chime('open'), window.api.openInHome('goal', id)),
    down: () => (chime('unstick'), void haligtree.item(id).then((goal) => window.api.takeDownSticky(goal?.title || 'A goal')))
  })
  return (
    <Desk shown={shown} onEnter={() => window.api.holdBeacon(true)} onLeave={() => window.api.holdBeacon(false)}>
      <Card id={id} today={today} />
    </Desk>
  )
}

/**
 * The card's two controls, at the name's right, in room that is theirs from the first frame: nothing appears, takes
 * room or rewraps the name when the card is pointed at. ↗ opens the goal's page. − closes the card, as it does on
 * every card (sticky-note.tsx CardControls; 25 Nov: "they will be closing it"): one grown out of its disc goes back
 * into it, and the goal stays on screen as its page says; one standing by itself at a place of its own (stuck by
 * hand) leaves the desktop, said where it is seen with “Put it back”. Off the screen for good is its right-click
 * menu's “Take it down” and its page's “Off”.
 */
function Controls({ onOpen, onDown }: { onOpen: () => void; onDown: () => void }): React.JSX.Element {
  const close = (): void => {
    if (document.documentElement.hasAttribute('data-pill-grows')) return void (chime('fold'), window.dispatchEvent(new Event(FOLD_CARD)))
    chime('unstick')
    onDown()
  }
  return (
    <span data-card-controls style={STILL} className="-mt-0.5 -mr-1.5 flex shrink-0 items-center">
      <button type="button" data-card-open aria-label="Open it" onClick={() => (chime('open'), onOpen())} className={`${STICKY_BUTTON} cursor-pointer`}>
        <AliveIcon icon={ExternalLinkIcon} size={14} />
      </button>
      {/* Its target runs 8 points further up and right, into the card's corner, where a pointer heading for it lands. */}
      <button type="button" data-sticky-close aria-label="Close this card" onClick={close}
        className={`${STICKY_BUTTON} relative cursor-pointer after:absolute after:-top-2 after:-right-2 after:bottom-0 after:left-0`}>
        <Minus className="size-3.5" strokeWidth={2.25} />
      </button>
    </span>
  )
}

/**
 * One goal's card: the Goals page's card for a goal that needs you (NeedBody: its flag and name, the days left as the
 * one large number, the fine bar of its time, its day and last log, “Log progress” and the share of time gone), and
 * under the bar what only this card adds: the next day marked for it and its grid of days, a mark on each day logged.
 */
function Card({ id, today, preview }: { id: string; today: string; /** A goal not saved yet, shown as its card will look (the welcome): nothing on it acts, and it is not a window to drag. */ preview?: Goal }): React.JSX.Element | null {
  const live = useLive(() => (preview ? Promise.resolve(undefined) : haligtree.item(id)), undefined as Goal | undefined, [id, !!preview])
  const goal = preview ?? live
  const left = goal?.goalAt ? daysLeft(goal.goalAt, today) : 1
  // Only the days marked for this goal: never one marked for another goal, or for nothing in particular.
  const marks = useMilestones(today, goal?.goalAt ?? today).filter((one) => markOf(one) === id)
  // Its day reached, the road full: the card lights up all the way, once, the first time it is seen.
  const glow = useRef<HTMLSpanElement>(null)
  const full = left <= 0 && !preview && !!goal
  useEffect(() => {
    if (!full) return
    try {
      if (localStorage.getItem(`beacon-full:${id}`)) return
      localStorage.setItem(`beacon-full:${id}`, today)
    } catch {
      return
    }
    chime('goal')
    if (!still()) glow.current?.animate([{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0.85, offset: 0.6 }, { opacity: 0 }], { duration: 2200, easing: 'ease-in-out' })
  }, [full, id]) // eslint-disable-line react-hooks/exhaustive-deps
  // Its disc and pill at the screen's edge say what the card does, from the one rule (goal-glance.ts): the number in
  // the ring is the card's large number, the ring the card's bar, warm in its last week, a dot when a week has no log.
  const glance = goal ? glanceOf(goal, today) : null
  usePillWords(preview || !goal || !glance ? null : {
    words: goal.title || 'A goal',
    number: glance.number,
    unit: glance.unit,
    said: glance.said,
    ring: { gone: glance.gone, ink: goalInk(goal) },
    ...(glance.pressing ? { warm: warmth(Math.max(left, 0)) } : {}),
    // The card's large number warms within a month (goals-view.tsx NeedBody): the disc's is that same number.
    ...(left > 0 && left <= 30 ? { numberInk: `color-mix(in oklab, ${warmth(left)} 80%, var(--foreground))` } : {}),
    needs: glance.needsYou,
    seenAs: id
  })
  // Past its day, the answer is given here: said back for a moment, with a way back, then the goal is settled.
  const [said, setSaid] = useState<'made it' | 'missed' | 'let go' | null>(null)
  useEffect(() => {
    if (!said) return
    // Settled, and still one Undo away: the toast opens it again, back on screen.
    const settled = setTimeout(() => sayNow(haligtree.closeGoal(id, said), said === 'made it' ? 'Made it: kept under “Ended” in Goals' : said === 'missed' ? 'Missed: kept under “Ended” in Goals' : 'Gave it up: kept under “Ended” in Goals', () => void haligtree.reopenGoal(id)), 2600)
    return () => clearTimeout(settled)
  }, [said, id])
  if (!goal?.goalAt) return null
  const from = goal.goalFrom ?? dayKey(goal.createdAt)
  const warm = warmth(Math.max(left, 0))
  const next = marks.find((one) => one.day >= today)
  return (
    <div data-private={goal.private ? '' : undefined} data-goal-card={id} data-pressing={left <= 7 ? '' : undefined} data-flat={wornStyle() === 'paper' ? '' : undefined} style={!preview ? DRAG : undefined} className={CARD}>
      {/* The once-only light of a full road: the goal's warmth all round the card, coming and going. */}
      <span ref={glow} aria-hidden className="pointer-events-none absolute -inset-px rounded-[inherit] opacity-0"
        style={{ boxShadow: `0 0 0 2px color-mix(in oklab, ${warm} 70%, transparent), 0 0 24px 2px color-mix(in oklab, ${warm} 45%, transparent), inset 0 0 18px color-mix(in oklab, ${warm} 22%, transparent)` }} />
      {said ? (
        <div data-beacon-said className="flex flex-col gap-1">
          <p className="font-heading text-2xl font-bold tracking-tight">{said === 'made it' ? 'Made it.' : said === 'missed' ? 'Missed.' : 'Gave it up.'}</p>
          <span className="flex items-center gap-2 text-control text-muted-foreground">
            {said === 'made it' ? 'Well done.' : 'Kept under “Ended”.'}
            <button type="button" style={STILL} onClick={() => (chime('undo'), setSaid(null))} className="cursor-pointer rounded-full px-2 py-0.5 font-semibold text-foreground hover:bg-accent">Undo</button>
          </span>
        </div>
      ) : (
        <NeedBody item={goal} today={today} quiet={false}
          // The Goals page's own “Log progress”: the goal's page, its log field taking the keys, with the same sound.
          onLog={() => (preview ? undefined : window.api.openInHome('goal-log', id))}
          onAnswer={(how) => (chime(how === 'made it' ? 'answered' : how === 'missed' ? 'called' : 'release'), setSaid(how))}
          corner={preview ? null : <Controls onOpen={() => window.api.openInHome('goal', id)} onDown={() => window.api.takeDownSticky(goal.title || 'A goal')} />}
          extra={left >= 0 && (
            <>
              {/* The next day marked for this goal, if there is one before its day. */}
              {next && (
                <p data-grow-fade data-goal-next={next.id} className="flex min-w-0 items-center gap-1.5 text-control leading-snug">
                  <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: next.color ? `var(--tt-color-text-${next.color})` : goalInk(goal) }} />
                  <span title={next.title} className="private-text min-w-0 truncate">{next.icon ? `${next.icon} ` : ''}{next.title}</span>
                  <span className="shrink-0 text-muted-foreground tabular-nums">{inDays(next.day, today)}</span>
                </p>
              )}
              {/* Its grid of days, a mark on each day logged: the room left between the bar and the foot. */}
              <div data-grow-fade data-goal-grid className="min-h-0 flex-1 text-foreground"><Journey compact goal={id} from={from} target={goal.goalAt} today={today} logs={goal.glosses} /></div>
            </>
          )} />
      )}
      {/* The practice book's stamp: one fixed place in the card's own layout, never laid over its edge. */}
      {SANDBOX && !preview && <span data-grow-fade className="-mt-1 flex self-start"><SandboxStamp inline /></span>}
    </div>
  )
}

/** "today", "tomorrow", "in 12 days". */
const inDays = (day: string, today: string): string => {
  const left = daysBetween(today, day)
  return left === 0 ? 'today' : left === 1 ? 'tomorrow' : `in ${num(left)} days`
}

/**
 * A goal's card as it will sit on the desktop, before it is saved: the real
 * card, filled with the words and day given, nothing on it to press. The
 * welcome shows it as a goal is typed.
 */
export function GoalCardPreview({ title, goalAt }: { title: string; goalAt: string }): React.JSX.Element {
  const today = useToday()
  const goal = { id: 'preview', title, goalAt, goalFrom: today, private: 0, createdAt: new Date().toISOString(), glosses: [], lastLog: null, clues: 0 } as unknown as Goal
  return (
    <div data-goal-preview inert className="relative h-[372px] w-[300px]">
      <Card id="preview" today={today} preview={goal} />
    </div>
  )
}

/** Something on the way for one goal: a day marked for it, or its own day. */
type Coming = { goal: Goal; day: string; title: string; icon?: string | null; mark?: Milestone }

/**
 * Every open goal on one sticky, put up by hand ("Show all goals on one
 * sticky"): a lane each on one shared stretch of days, from the first goal's
 * start to the last goal's day, with a line for today across them all. Each
 * lane, its logs, its marked days and its day wear its goal's colour; what
 * comes next is listed under them; the legend at the foot names each colour.
 * A legend entry clicked brings that goal forward and dims the rest; clicked
 * again, or Esc, all of them again.
 */
/** How many goals the shared sticky draws a lane for, the nearest first. */
const LANES = 6

export function GoalsSticky(): React.JSX.Element {
  useAppearance()
  const today = useToday()
  const shown = useArrival()
  const goals = useLive(async () => Promise.all(openOnes(await haligtree.items('goal')).map((one) => haligtree.item(one.id))).then((all) => all.filter((one): one is Goal => !!one?.goalAt)),
    [] as Goal[], [], undefined, 'goals-sticky')
  const marks = useMilestones(null, null)
  // Its disc: the goals past the third, counted; put up by hand, all of them, and how many days to the nearest one's day.
  const nearest = goals.reduce<Goal | null>((best, one) => (!best || one.goalAt! < best.goalAt! ? one : best), null)
  const soonest = nearest ? daysLeft(nearest.goalAt!, today) : null
  // How many goals on screen have no disc of their own (main's beacons): "+2". With none past the third, how many there are.
  const past = useLive(() => window.api.goalsPast(), 0, [goals.length])
  usePillWords(past > 0 ? { words: 'More goals', number: moreSaid(past) } : { words: 'Goals', number: String(goals.length), said: soonest === null ? undefined : `nearest: ${leftSaid(soonest).toLowerCase()}` })
  const [focus, setFocus] = useState<string | null>(null)
  // The goal focused has ended or gone: all of them again.
  const focused = goals.find((one) => one.id === focus) ?? null
  // The goal said in the line under the lanes: the one rested on, or the nearest.
  const told = focused ?? nearest
  const focusNow = useRef(focus)
  focusNow.current = focus
  // Taken down (its −, ⌘W, its menu's line): peeled off at once, and the window in sight offers "Put it back".
  const takeDown = (): void => window.api.takeDownSticky('All goals')
  // Its right-click menu's own lines: open Goals as its ↗ does, and take it down as its − does.
  useStickyDo({
    open: () => (chime('open'), window.api.openInHome(focusNow.current ? 'goal' : 'view', focusNow.current ?? 'goals')),
    down: () => (chime('unstick'), takeDown())
  })
  useEffect(() => {
    const key = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') return void (focusNow.current && (chime('off'), setFocus(null)))
      // ⌘W does just what its − does: the window has no close of its own.
      if (!event.metaKey || event.key.toLowerCase() !== 'w') return
      event.preventDefault()
      chime('unstick')
      window.api.takeDownSticky('All goals')
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [])
  // The nearest few, each named on its own lane; the rest counted, a click away in Goals.
  const near = [...goals].sort((a, b) => a.goalAt!.localeCompare(b.goalAt!)).slice(0, LANES)
  const more = goals.length - near.length

  // One stretch of days for every lane: the first start to the last day, today always on it.
  const start = goals.reduce((first, one) => ((one.goalFrom ?? dayKey(one.createdAt)) < first ? (one.goalFrom ?? dayKey(one.createdAt)) : first), today)
  // A year ahead at most while any goal is within a year: one far-off dream stretched every lane so thin the near ones were specks.
  // Its lane runs off the right edge instead, fading, its days said in words.
  const last = goals.reduce((most, one) => (one.goalAt! > most ? one.goalAt! : most), today)
  const end = goals.some((one) => !farOff(one.goalAt!, today)) && farOff(last, today) ? dayKey(new Date(Date.now() + YEAR * 86_400_000)) : last
  const span = Math.max(1, daysBetween(start, end))
  const x = (day: string): number => Math.min(100, Math.max(0, (daysBetween(start, day) / span) * 100))
  const marksOf = (goal: Goal): Milestone[] => marks.filter((one) => markOf(one) === goal.id)
  const dim = (goal: Goal): number => (focused && focused.id !== goal.id ? 0.18 : 1)
  // The days marked ahead, for every goal; a goal rested on lights its own and sets the rest aside, the list itself
  // unchanged. A goal's own day is on its lane already, named and counted, so it is never said a second time here.
  const coming: Coming[] = goals
    .flatMap((goal): Coming[] => marksOf(goal).filter((one) => one.day >= today && one.day <= goal.goalAt!).map((mark) => ({ goal, day: mark.day, title: mark.title, icon: mark.icon, mark })))
    .sort((a, b) => a.day.localeCompare(b.day))
    .slice(0, 3)
  return (
    <Desk shown={shown}>
      <div data-goals-sticky data-flat={wornStyle() === 'paper' ? '' : undefined} style={DRAG} className={CARD}>
        {/* Its name and count, and its ↗ and −, in room that is theirs from the first frame: nothing appears on pointing. */}
        <div data-card-head className="flex min-w-0 items-center gap-2">
          <Flag aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
          <span data-card-title className="min-w-0 truncate font-medium">Goals</span>
          <span className="flex-1 text-xs whitespace-nowrap text-muted-foreground tabular-nums">{goals.length === 1 ? '1 goal' : `${num(goals.length)} goals`}</span>
          <Controls onOpen={() => window.api.openInHome(focused ? 'goal' : 'view', focused ? focused.id : 'goals')} onDown={takeDown} />
        </div>
        {!goals.length ? (
          <p className="text-control text-foreground">No open goals. Set one in Goals and it shows here.</p>
        ) : (
          <>
            {/* The lanes, one stretch of days, today a mark on each lane's road (never through the names). */}
            <div data-goals-lanes className="relative flex flex-col gap-1.5 pt-4">
              <span data-goals-today-label className="absolute top-0 -translate-x-1/2 text-meta leading-none font-semibold text-foreground" style={{ left: `clamp(1.25rem, ${x(today)}%, calc(100% - 1.25rem))` }}>Today</span>
              {near.map((goal) => {
                const ink = goalInk(goal)
                const from = goal.goalFrom ?? dayKey(goal.createdAt)
                return (
                  // Named on its own lane, never by colour alone (two goals may share one):
                  // resting on it says it in full below, a click opens it.
                  <button key={goal.id} type="button" data-goals-lane={goal.id} data-color={goal.goalColor ?? ''} title={`Open ${quoted(goal.title, 80)}`}
                    onPointerEnter={() => setFocus(goal.id)} onPointerLeave={() => setFocus((was) => (was === goal.id ? null : was))} onFocus={() => setFocus(goal.id)} onBlur={() => setFocus(null)}
                    onClick={() => (chime('open'), window.api.openInHome('goal', goal.id))}
                    data-set-aside={dim(goal) < 1 ? '' : undefined} className="-mx-1 block rounded-md px-1 pt-0.5 text-left transition-[color,background-color] duration-200 hover:bg-foreground/[0.04]">
                  <span className="flex min-w-0 items-baseline gap-2 text-meta">
                    <span data-goals-name className="private-text min-w-0 flex-1 truncate font-medium text-foreground">{goal.title}</span>
                    <span className="shrink-0 text-muted-foreground tabular-nums">{inDays(goal.goalAt!, today)}</span>
                  </span>
                  <span className="relative block h-3.5">
                    <span aria-hidden data-goals-today className="absolute top-0 bottom-0 w-px bg-foreground/40" style={{ left: `${x(today)}%` }} />
                    {/* The whole road faint, the part gone solid; a road past the year fades off the edge. */}
                    <span className="absolute top-1/2 h-1 -translate-y-1/2 rounded-[2px]" style={{ left: `${x(from)}%`, width: `${Math.max(1, x(goal.goalAt!) - x(from))}%`, background: `color-mix(in oklab, ${ink} 28%, transparent)`, ...(goal.goalAt! > end ? { maskImage: 'linear-gradient(90deg, black 70%, transparent)' } : {}) }} />
                    <span data-goals-road className="absolute top-1/2 h-1 -translate-y-1/2 rounded-[2px]" style={{ left: `${x(from)}%`, width: `${Math.max(0, Math.min(x(today), x(goal.goalAt!)) - x(from))}%`, background: ink, opacity: dim(goal) }} />
                    {/* Its logs, small dots above the road. */}
                    {[...new Set(goal.glosses.map((one) => dayKey(one.createdAt)))].map((day) => (
                      <span key={day} data-goals-log className="absolute top-0 size-1 -translate-x-1/2 rounded-full shrink-0" style={{ left: `${x(day)}%`, background: ink }} />
                    ))}
                    {/* The days marked for it: rings. */}
                    {marksOf(goal).filter((one) => one.day >= from && one.day <= goal.goalAt!).map((one) => (
                      <span key={one.id} data-goals-mark={one.id} title={one.title} className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full shrink-0 border-2 bg-popover" style={{ left: `${x(one.day)}%`, borderColor: ink }} />
                    ))}
                    {/* Its day: a full dot, ringed; past the year, off the edge, said in words above. */}
                    {goal.goalAt! <= end && <span className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full shrink-0" style={{ left: `${x(goal.goalAt!)}%`, background: ink, boxShadow: `0 0 0 2px var(--popover), 0 0 0 3px ${ink}` }} />}
                  </span>
                  </button>
                )
              })}
              {more > 0 && (
                <button type="button" data-goals-more onClick={() => (chime('open'), window.api.openInHome('view', 'goals'))}
                  className="self-start rounded-md px-1 text-meta font-medium text-muted-foreground hover:bg-foreground/[0.04] hover:text-foreground">and {num(more)} more</button>
              )}
            </div>
            {/* The goal rested on (the nearest one otherwise), said in one line that always holds its room: resting
                on a goal changes its words, never the size of the card or where anything below sits. */}
            {told && (
              // Its name on a line of its own, the whole width, and how it stands on the next: on one line the days
              // and the time gone took the room and left the name "Finish …" (13 Dec frames). Always two lines.
              <p data-goals-focus={told.id} data-rested={focused ? '' : undefined} className="flex min-w-0 flex-col text-meta">
                <span data-goals-focus-name className="private-text min-w-0 truncate font-semibold">{told.title}</span>
                <span className="truncate text-foreground">{leftSaid(daysLeft(told.goalAt!, today))}, {percent(wayThrough(told.goalFrom ?? dayKey(told.createdAt), told.goalAt!))} of the time gone</span>
              </p>
            )}
            {/* The days marked ahead, in the lanes' own small type, each with the ring it wears on its lane. */}
            {coming.length > 0 && (
              <div className="flex flex-col gap-1 border-t border-foreground/10 pt-2">
                <p className="text-meta leading-none font-semibold text-foreground">Coming up</p>
                <ul className="flex flex-col gap-1">
                  {coming.map((one) => (
                    <li key={`${one.goal.id}:${one.mark?.id}`} data-goals-item={one.goal.id} data-goals-item-mark={one.mark?.id} className="flex min-w-0 items-baseline gap-1.5 text-meta transition-opacity duration-200" style={{ opacity: focused && focused.id !== one.goal.id ? 0.35 : 1 }}>
                      <span aria-hidden className="size-2 shrink-0 self-center rounded-full border-2" style={{ borderColor: goalInk(one.goal) }} />
                      <span title={one.title} className="private-text min-w-0 flex-1 truncate font-medium text-foreground">{one.icon ? `${one.icon} ` : ''}{one.title}</span>
                      <span className="shrink-0 text-muted-foreground tabular-nums">{inDays(one.day, today)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </div>
    </Desk>
  )
}
