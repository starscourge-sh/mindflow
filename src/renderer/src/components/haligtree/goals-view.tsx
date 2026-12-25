import { FloatingSwitch } from './tab-chips'
import { useBeforePaint } from '@/lib/before-paint'
import { PlainField, type PlainHandle } from './presets'
import { TabChips } from './tab-chips'
import { TasksTabs } from './tasks-view'
import { OnceHint } from './page-hint'
import { ActivityHeatmap, heatFits, heatHeight } from './activity-heatmap'
import { dropLines, keepLines } from '@/lib/clue-lines'
import { isKey } from '@/lib/keys'
import { ReadsIn, useReading } from '@/lib/reads-in'
import { binItem } from '@/lib/to-bin'
import { type ComponentProps, Fragment, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore } from 'react'
import { useToday } from '@/lib/use-today'
import { CalendarDays, CalendarPlus, ChevronRight, Flag, ImagePlus, Link2, Pin, Plus, Snowflake, Telescope } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { menuIcon } from '@/components/ui/menu-icon'
import type { JSONContent } from '@tiptap/react'
import { readAgain, useSameWords } from '@/lib/same-words'
import { HaligtreeEditor } from '../haligtree'

import { EASE, still } from '@/lib/motion'
import { chime, stamp } from '@/lib/sound'
import { NOT_OPEN } from '@/lib/capture-links'
import { Apart } from '@/lib/apart'
import { rowOnly, unloaded, useLastAsked, useLive, haligtree, type Gloss, type GoalTrail, type Item, type ItemFull, type Settings } from '@/lib/haligtree'
import { exampleGoalPlans } from '@/lib/examples'
import { Example } from './example'
import { useFreshAway } from '@/lib/fresh-away'
import { useKept, useOpened } from '@/lib/nav'
import { BesideContext } from '@/lib/show-in-list'
import { readFresh, readNow, useAfterFirstPaint } from '@/lib/early-read'
import { NoteComing } from './note-coming'
import { ShowMore, useShowMore } from './show-more'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/cn'
import { Chips, Display, everySort, useView, type Choice, type Density } from './display'
import { ListSearch, NoteList, type Entry } from './note-list'
import type { Bundle } from './kept-groups'
import { isGroup } from '@/lib/group-layout'
import { SortableList, SortableRow } from './sortable'
import type { Places } from './carry'
import { RowMenu, copy, copyLinkItem, type MenuItem, type RowItem } from './row-menu'
import { calendarsNow, events, useCalendars } from '@/lib/events'
import { PICKED } from './row-shape'
import { runAt } from '@/lib/picked-run'
import { usePickLines } from '@/lib/pick-lines'
import { askSure, AskKey, NewButton, Grows, Island, OpenHead, OpenWords, PANEL_FIELD, PanelRow, POP_ISLANDS, Page, Prop, Props, Rolling, SectionHead, Stepper, Tip, refuse, toast, typing, useListKeys, quietly, undoably } from './ui'
import { HoldButton } from './hold-button'
import { TableHead, sortColumn } from './table-look'
import { pickFiles } from '@/lib/pick-files'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useFolding } from './items-view'
import { ICE, KIND_ICON, kindOf } from '@/lib/goal-kind'
import { privateMany, useOwnOrder } from '@/lib/notes'
import { bringBackLine } from '@/lib/archive'
import { actsOn, privateLine } from '@/lib/one-or-many'
import { ClueWords, reword } from './questions-view'
import { CollectionHeader, MenuButton, pictureIn as firstPicture } from './collection-header'
import { aimOf, allReached, GOALS, inDays, isSomeday, mins, nextOf, NO_PLAN, plan as changePlan, practisedIn, takeUp, undoPlan, usePlans, weekMinutes, type Checkpoint, type GoalLog, type GoalPlan, type PlanStep } from '@/lib/goal-plan'
import { openOver } from '@/lib/over-page'
import { Fold, PlanTree, PointDay, Points, reachPoint, RowPlus, tickStep, useRedatePoint } from './goal-checkpoints'
import { CheerRows } from './goal-cheers'
import { GoalSpan, type SpanView } from './goal-span'
import './print.css'
import { Colours, ICON_MENU, IconMenu } from '@/components/emoji/icon-menu'
import { LINE_CHOICES } from '@/lib/line-icons'
import { AddingHere, GoalFace, HintOver, PartHead, Stone, Tick, Told, useAdding, type What } from './goal-marks'
import { GoalTasks } from './goal-tasks'
import { PutAway } from './goal-away'
import { Weekly } from './goal-weekly'
import './goals.css'
import { DatePicker } from './date-picker'
import { placeFor } from './picker-at'
import { ago, dayKey, dayMonth, dayName, noon, num, plural, startOfDay } from '../../../../main/dates'
import { taskName } from '@/lib/tasks'
import { LINE_INK, ProgressBar } from './progress-bar'
import { inkOf, useMilestones, type Milestone } from '@/lib/milestones'
import { usePickNotes } from './pick-notes'
import { useHere } from '@/lib/split'
import { openItems } from '@/lib/open-ways'
import { daysBetween, daysLeft, farOff, journey, leftSaid, percent, wayThrough, type Dot, type Journey as RoadShape } from '../../../../main/goal-days'
import { leftLoud, loud } from '@/lib/loud'
import { clip, quoted } from '../../../../main/clip'
import { Check, EyeOff, X } from '@/components/ui/icons'
import { PICTURE_LOST, Unreadable, linkedPicture, saveClipboardImage, saveImage } from '@/extensions/image-drop'
import { LOOKABLE, lookAtPicture, openLooks } from '@/components/image/image-look'
import { ScrubField } from '../pdf/scrub-field'

/**
 * Goals: a day you are working toward, kept in front of you until it comes.
 * A goal is a gem row with its own tier, as a question is: it never rots
 * and is never reviewed. It holds dated logs (the same glosses a question's
 * clues are) and shows the road from the day it was set to the day it is
 * for, a dot a day. Once the day has passed it asks how it went.
 */

type Beacon = 'always' | 'sometimes' | 'off'
const ACCENT = 'var(--tt-brand-color-400)'
/** A page's one clear action, filled, as Home's Open is: "Give it a day", "Take off ice". */
const PRIMARY = 'flex h-8 shrink-0 cursor-pointer items-center gap-2 rounded-md px-3 text-control font-semibold transition-transform duration-150 active:scale-[0.97]'

/** The colours a goal can wear (main's GOAL_COLORS), the names a tag's colours use. */
export const GOAL_COLORS = ['blue', 'orange', 'green', 'purple', 'pink', 'yellow', 'red', 'brown'] as const
/** A goal's colour as ink; one from before goals had colours takes the first. */
export const goalInk = (goal: { goalColor?: string | null }): string => `var(--tt-color-text-${goal.goalColor ?? GOAL_COLORS[0]})`
/** The goal a marked day is for: one linked to a goal (its note is `goal:<id>`), else none. */
export const markOf = (one: Pick<Milestone, 'note'>): string | null => (one.note?.startsWith('goal:') ? one.note.slice(5) : null)
/** All the open goals on one sticky, each in its colour with a legend: put up, or back on screen. */

/** Today's date, kept current (lib/use-today.ts), for the goals' importers. */
export { useToday }

/** The open goals with a day, nearest first: the ones that count down (Home, the stickies, the menu bar). */
export const openOnes = (all: Item[]): Item[] =>
  all.filter((one) => !one.closedAt && !one.archivedAt && one.goalAt).sort((a, b) => a.goalAt!.localeCompare(b.goalAt!))
/** A someday goal: on the life list, no day to it, so nothing counts down. */
export const someday = (goal: Pick<Item, 'goalAt'>): boolean => !goal.goalAt
/** A day written out in full on a goal's row: "Fri 1 Jan 2028". */
const dayFull = (day: string): string => noon(day).format('ddd D MMM YYYY')
/** A field of a goal's page asked for from elsewhere: its log (“Log progress”), its name (“Rename”). */
type GoalField = 'log' | 'name'
let fieldWanted: { id: string; field: GoalField } | null = null
const FIELD_WANTED = 'haligtree:goal-field'
const wantField = (id: string, field: GoalField): void => {
  fieldWanted = { id, field }
  window.dispatchEvent(new CustomEvent(FIELD_WANTED))
}
/** That field takes the keys, as its goal's page opens or when it is open already. */
function useWanted(id: string, field: GoalField, take: () => void): void {
  const latest = useRef(take)
  latest.current = take
  useEffect(() => {
    const look = (): void => {
      if (fieldWanted?.id !== id || fieldWanted.field !== field) return
      fieldWanted = null
      latest.current()
    }
    look()
    window.addEventListener(FIELD_WANTED, look)
    return () => window.removeEventListener(FIELD_WANTED, look)
  }, [id, field])
}
/** The goal just crossed off, so its page presses the stamp once, with its thud; every later visit finds it already there. */
let crossing: string | null = null

/**
 * What Home shows of your goals (and today's Journal page with it): nothing until you ask, the nearest two, or only
 * the ones you chose, in the order you put them. Kept in Settings (goalsOnHome, goalsChosen); read here
 * as the settings last said, so a menu built outside a component (goalMenu) says the same as the page it is on.
 */
type HomeGoals = { mode: 'off' | 'nearest' | 'chosen'; ids: string[] }
/** The most that can be chosen: the strip is a glance, never a list. */
export const HOME_GOALS = 3
/** How many “The nearest goals” shows. */
const NEAREST = 2
let homeGoals: HomeGoals = { mode: 'off', ids: [] }
const homeOf = (settings: Settings | null): HomeGoals => ({ mode: settings?.goalsOnHome ?? 'off', ids: settings?.goalsChosen ?? [] })
const sameHome = (a: HomeGoals, b: HomeGoals): boolean => a.mode === b.mode && a.ids.join() === b.ids.join()
/**
 * What was just asked for here, shown before the settings come back saying so: a goal moved up is up in the frame of
 * the press, and the next press is worked out from where it now is. Waiting on the settings, ⌥↓ pressed twice moved
 * a goal once (the second was worked out from the old order) and a move showed half a second late on a busy Mac.
 * `over` is what the settings said when the first of these was asked.
 */
let asked: { goals: HomeGoals; over: HomeGoals } | null = null
/** Writes of it on their way to the settings: while any is, what comes back in between is not the last word. */
let flying = 0
const homeDrawn = new Set<() => void>()
/** The settings, read in whatever component draws goals: Home's choice of them follows as it changes. */
export const useHomeGoals = (settings: Settings | null): HomeGoals => {
  const [, again] = useReducer((n: number) => n + 1, 0)
  useEffect(() => (homeDrawn.add(again), () => void homeDrawn.delete(again)), [])
  const said = homeOf(settings)
  // Every write has landed and the settings have moved on from where they stood: they are the word again (what was
  // asked for, or a change made in another window since).
  if (asked && !flying && !sameHome(said, asked.over)) asked = null
  return (homeGoals = asked?.goals ?? said)
}
const keepHome = (next: Partial<Pick<Settings, 'goalsOnHome' | 'goalsChosen'>>): Promise<unknown> => {
  const goals: HomeGoals = { mode: next.goalsOnHome ?? homeGoals.mode, ids: next.goalsChosen ?? homeGoals.ids }
  asked = { goals, over: asked?.over ?? homeGoals }
  homeGoals = goals
  flying++
  for (const draw of homeDrawn) draw()
  return haligtree.setSettings(next).finally(() => {
    // The last one back: if the settings never moved (the same as before was asked for), nothing is waited on.
    if (--flying === 0 && asked && sameHome(asked.goals, asked.over)) asked = null
    for (const draw of homeDrawn) draw()
  })
}
/** The goals Home shows now, out of the open ones (nearest first): the chosen in their own order, or the nearest few. */
export const goalsForHome = (open: Item[], home: HomeGoals): Item[] =>
  home.mode === 'off' ? []
    : home.mode === 'nearest' ? open.slice(0, NEAREST)
      : home.ids.map((id) => open.find((one) => one.id === id)).filter((one): one is Item => !!one).slice(0, HOME_GOALS)
/** Whether a goal is one of those chosen for Home. */
const onHome = (goal: Item): boolean => homeGoals.mode === 'chosen' && homeGoals.ids.includes(goal.id)
/**
 * Choose a goal for Home, or take it off; undoable. Choosing one is also how Home's goals are turned on: from off, or
 * from the nearest few, Home then shows only what was chosen.
 */
export const setOnHome = (goal: Item, on: boolean): void => {
  const was = homeGoals
  const chosen = was.mode === 'chosen' ? was.ids : []
  if (on && chosen.filter((id) => id !== goal.id).length >= HOME_GOALS) return refuse(`Home shows ${HOME_GOALS} goals at most: take one off first`)
  const ids = on ? [...chosen.filter((id) => id !== goal.id), goal.id] : chosen.filter((id) => id !== goal.id)
  chime(on ? 'stick' : 'unstick')
  void keepHome({ goalsOnHome: 'chosen', goalsChosen: ids }).then(() =>
    toast(on ? (was.mode === 'chosen' ? 'Shown on Home' : 'Shown on Home: only the goals you choose show there') : ids.length ? 'Off Home' : 'Off Home: none is chosen now, so no goals show there',
      () => void keepHome({ goalsOnHome: was.mode, goalsChosen: was.ids })))
}
/** A chosen goal a place up or down among the chosen; undoable. */
export const moveOnHome = (goal: Item, by: -1 | 1): void => {
  const was = homeGoals.ids
  const at = was.indexOf(goal.id)
  const to = at + by
  if (homeGoals.mode !== 'chosen' || at < 0 || to < 0 || to >= was.length) return chime('nope')
  const ids = [...was]
  ids.splice(at, 1)
  ids.splice(to, 0, goal.id)
  chime('tap')
  void keepHome({ goalsChosen: ids }).then(() => toast(by < 0 ? 'Moved up on Home' : 'Moved down on Home', () => void keepHome({ goalsChosen: was })))
}

/** The goals put away from Home and today's Journal page; undoable, and Settings brings them back. */
const hideStrip = (): void => {
  const was = homeGoals.mode
  chime('unstick')
  void keepHome({ goalsOnHome: 'off' }).then(() =>
    toast('Goals hidden here. “Goals on Home” in Settings brings them back', () => void keepHome({ goalsOnHome: was })))
}

/** The short name a goal is logged under in quick capture: its last two words, as "+chapter three:" is for "Finish chapter three" (clueTarget finds the goal from it). */
const goalWord = (goal: string): string => goal.trim().toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, '').split(/\s+/).slice(-2).join(' ')

/** A line as it is written in quick capture to log progress on a goal: "+name:" lit as the box lights it, then what was done. */
export function LogLine({ goal, did }: { goal: string; did: string }): React.JSX.Element {
  return (
    <span data-log-line className="inline-flex items-baseline rounded-md border border-foreground/12 bg-popover px-1.5 py-px font-sans text-[0.92em] whitespace-nowrap text-popover-foreground">
      <span className="tiptap-token" data-token-color="purple">+{goalWord(goal)}:</span>&nbsp;{did}
    </span>
  )
}

/** Its logs, counted; none says nothing, as the log under it already says so (13 Dec: “no steps” said twice on one page). */
const logsSaid = (n: number): string => (n ? `${plural(n, 'log')}` : '')
const HOW: Record<string, string> = { 'made it': 'Made it', missed: 'Missed', 'let go': 'Gave it up' }
/** Paused: out of every open list, its countdown stopped, under “On ice” until taken off. */
const onIce = (item: Pick<Item, 'closedHow'>): boolean => item.closedHow === 'on ice'
/** How a settled goal ended, and when: "Made it on 14 Dec"; or since when it is on ice. */
const settledSaid = (item: Item): string => onIce(item) ? `On ice since ${dayMonth(item.closedAt!)}`
  : `${someday(item) && item.closedHow === 'made it' ? 'Crossed off' : HOW[item.closedHow ?? ''] ?? 'Ended'} on ${dayMonth(item.closedAt!)}`
/**
 * Which part of the list a goal stands in: under way (`live`), or one of the four folded at its foot. One with no day of
 * its own is under way once a checkpoint has a day or something is practised for it (plan-days.ts `isSomeday`).
 */
type Place = 'live' | 'won' | 'someday' | 'iced' | 'ended'
const partIn = (item: Item, plan: GoalPlan = NO_PLAN): Place =>
  onIce(item) ? 'iced' : item.closedAt ? (item.closedHow === 'made it' ? 'won' : 'ended') : isSomeday(item, plan) ? 'someday' : 'live'
const FOLDED: { id: Exclude<Place, 'live'>; label: string }[] = [{ id: 'won', label: 'Reached' }, { id: 'someday', label: 'Someday' }, { id: 'iced', label: 'On ice' }, { id: 'ended', label: 'Ended' }]
/** The page's views, in the switch at its foot. */
type Look = 'list' | SpanView
const LOOKS: { id: Look; label: string }[] = [{ id: 'list', label: 'List' }, { id: 'day', label: 'Day' }, { id: 'week', label: 'Week' }, { id: 'month', label: 'Month' }, { id: 'year', label: 'Year' }]
/** A goal as its countdown sees it: its day and where that stretch began are its next checkpoint's, where that has a day. */
type Aimed = Item & { point?: Checkpoint | null }
const aimed = (item: Item, plan: GoalPlan = NO_PLAN): Aimed => {
  const { day, from, point } = aimOf(item, plan)
  // Its last log is the last thing written, as the Table's own column has it: a practice ticked is not one.
  const lastLog = plan.last?.at ?? null
  return point ? { ...item, lastLog, goalAt: day, goalFrom: from, point } : { ...item, lastLog }
}
/** What stands folded open in the list, by goal, checkpoint and part: kept while the app runs, so coming back finds it so. */
const unfolded = new Set<string>()

/** A goal's mark, small, wherever it shows: its kind's icon in its kind's ink. */
export function GoalMark({ item, className = 'size-3.5 shrink-0', style }: { item: Pick<Item, 'goalAt' | 'closedHow' | 'closedAt' | 'goalColor'>; className?: string; style?: React.CSSProperties }): React.JSX.Element {
  const kind = kindOf(item)
  const Icon = KIND_ICON[kind]
  const ink = onIce(item) ? ICE : item.closedAt ? 'var(--muted-foreground)' : kind === 'someday' ? goalInk(item) : undefined
  return <Icon data-goal-mark={kind} aria-label={kind === 'someday' ? 'Someday goal' : kind === 'iced' ? 'Goal on ice' : 'Goal'} className={className} style={{ color: ink, ...style }} />
}
/** "Jun 2026": when a someday goal went on the list. */
const monthYear = (at: string): string => new Date(at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
/** A someday goal's logs are its steps: "2 steps logged". */
const stepsSaid = (n: number): string => (n ? `${plural(n, 'step')} logged` : '')
/** The days-left colour: calm far out, the accent in the last month, strong in the last week. */
export const warmth = (left: number): string =>
  left > 30 ? 'var(--muted-foreground)' : left > 7 ? ACCENT : 'var(--tt-color-text-red)'

/** A new goal, asked for (its name, its day, why), then opened. Undoable. `target`: a day to start the asker on ("2026-12-31"). */
export async function startGoal(open: (type: string, id: string) => void, title = '', target?: string): Promise<string | null> {
  const asked = await new Promise<{ title: string; target: string | null; why: string } | null>((answer) =>
    window.dispatchEvent(new CustomEvent('haligtree:new-goal', { detail: { answer, title, target } })))
  if (!asked) return null
  const id = await haligtree.newGoal(asked.title, asked.target, null, asked.why)
  if (!id) return null
  chime('goal')
  toast(asked.target ? `A goal for ${dayMonth(`${asked.target}T12:00`)}: log as you go` : 'On your someday list: log whenever you take a step', () => void haligtree.dropGoal(id))
  open('goal', id)
  return id
}

/** Settle a goal: made it, missed, or gave it up; or put it on ice for now. Undoable. */
export function settle(item: { id: string; goalAt?: string | null }, how: 'made it' | 'missed' | 'let go' | 'on ice', /** Given up: why, if it was said. */ why?: string | null): void {
  const crossed = how === 'made it' && 'goalAt' in item && !item.goalAt
  if (crossed) crossing = item.id
  void haligtree.closeGoal(item.id, how, undefined, why).then(() => {
    // Crossed off a life list: a ticked box's ta-da, and the stamp's thud on its page.
    // Reached (crossed off too): the sound of a thing done now; the confetti, with its own, once “Undo” has gone.
    chime(how === 'made it' ? 'done' : how === 'missed' ? 'called' : how === 'on ice' ? 'unstick' : 'release')
    toast(crossed ? 'Crossed off your list. It is under “Reached”, logs and all' : how === 'made it' ? 'Made it. It is under “Reached”' : how === 'missed' ? 'Missed: kept under “Ended”, with its logs'
      : how === 'on ice' ? ('goalAt' in item && !item.goalAt ? 'On ice: it waits under “On ice” until you take it off' : 'On ice: its countdown stops, and it waits under “On ice”') : 'Gave it up: kept under “Ended”, with its logs',
      () => void haligtree.reopenGoal(item.id), 'success')
  })
}

/**
 * Its day given or taken away: a someday goal gets a road, a dated one joins the life list ("Make it someday"). Said,
 * with Undo. One action from its panel and from its right-click menu (16 Nov: the menu had no "Make it someday").
 */
function giveDay(item: Pick<Item, 'id' | 'goalAt' | 'goalFrom' | 'createdAt'>, day: string | null, from = item.goalFrom ?? dayKey(item.createdAt)): void {
  const was = { target: item.goalAt, from }
  // With a day it is under way again, the practices it was left with too.
  const took = day ? takeUp(item.id) : undefined
  void haligtree.goalDates(item.id, { target: day }).then((ok) => {
    if (!ok) return chime('nope')
    chime(day ? 'goal' : 'tap')
    toast(day ? `Given a day: ${dayMonth(`${day}T12:00`)}, and the countdown starts` : 'No day now: it waits under “Someday”, no countdown',
      () => void haligtree.goalDates(item.id, was.target ? { target: was.target, from: was.from } : { target: null }).then(() => took).then((plan) => plan?.length && undoPlan(plan)))
  })
}

/** Off ice and open again, its day moved out by the days it waited; undoable back onto the ice. */
function thaw(item: Item): void {
  void haligtree.thawGoal(item.id).then((back) => {
    if (!back) return chime('nope')
    chime('hold')
    toast(!back.was ? 'Off ice: back on your someday list' : back.days ? `Off ice: its day moves ${plural(back.days, 'day')} later, the time it was on ice, to ${dayMonth(`${dayKey(noon(back.was).add(back.days, 'day').toDate())}T12:00`)}` : 'Off ice: open again',
      () => void haligtree.goalDates(item.id, { target: back.was }).then(() => undoPlan(back.plan)).then(() => haligtree.closeGoal(item.id, 'on ice', back.iced)))
  })
}

/** Several open goals on ice at once, in one notice; undoable all together. */
const iceAll = (ids: string[]): Promise<unknown> => Promise.all(ids.map((id) => haligtree.closeGoal(id, 'on ice'))).then(() => {
  chime('unstick')
  toast(`On ice: ${plural(ids.length, 'goal')}, their countdowns stopped, waiting under “On ice”`, () => void Promise.all(ids.map((id) => haligtree.reopenGoal(id))))
})

/** Several goals off ice at once, each day moved out by the days it waited; undoable back onto the ice. */
const thawAll = (ids: string[]): Promise<unknown> => Promise.all(ids.map((id) => haligtree.thawGoal(id).then((back) => back && { id, ...back }))).then((all) => {
  const backs = all.filter((one) => !!one)
  if (!backs.length) return chime('nope')
  chime('hold')
  toast(`Off ice: ${plural(backs.length, 'goal')} open again, each day moved out by the days it waited`,
    () => void Promise.all(backs.map((back) => haligtree.goalDates(back.id, { target: back.was }).then(() => undoPlan(back.plan)).then(() => haligtree.closeGoal(back.id, 'on ice', back.iced)))))
})

/** A settled goal open again; undoable back to how it was settled. */
function reopen(item: Item): void {
  const how = (item.closedHow ?? 'let go') as 'made it' | 'missed' | 'let go'
  void haligtree.reopenGoal(item.id).then(() => {
    chime('hold')
    toast('Open again', () => void haligtree.closeGoal(item.id, how, item.closedAt))
  })
}

/** The new goal over the page: its name, the day, and why, if you want to say. */
export function GoalAsker(): React.JSX.Element | null {
  const [asked, setAsked] = useState<{ answer: (goal: { title: string; target: string | null; why: string } | null) => void; title?: string } | null>(null)
  const [title, setTitle] = useState('')
  const [target, setTarget] = useState<string | null>(null)
  // No day to it: a someday goal, for the life list.
  const [dateless, setDateless] = useState(false)
  const [why, setWhy] = useState('')
  // What is still missing, said beside the button once it is pressed too soon; it shakes each time.
  const [missing, setMissing] = useState<{ text: string; n: number } | null>(null)
  useEffect(() => {
    const onAsk = (event: Event): void => {
      chime('open')
      setMissing(null)
      // Made from something already written (an Inbox capture's "Make it a goal"): its words are the name to start.
      setTitle((event as CustomEvent).detail.title ?? '')
      // Made from a task over many days: its last day is the day to start on.
      const day = (event as CustomEvent).detail.target as string | undefined
      setTarget(day ? noon(day).toISOString() : null)
      setDateless(false)
      setWhy('')
      setAsked((event as CustomEvent).detail)
    }
    window.addEventListener('haligtree:new-goal', onAsk)
    return () => window.removeEventListener('haligtree:new-goal', onAsk)
  }, [])
  if (!asked) return null
  const done = (goal: { title: string; target: string | null; why: string } | null): void => {
    asked.answer(goal)
    setAsked(null)
  }
  const keep = (): void => {
    const lack = !title.trim() ? (target || dateless ? 'Name the goal first' : 'Name the goal and pick its day') : dateless ? null : !target ? 'Pick the day it is for, or “Someday”' : dayKey(target) < dayKey() ? 'That day has passed. Pick one ahead' : null
    if (lack) return (chime('nope'), setMissing((was) => ({ text: lack, n: (was?.n ?? 0) + 1 })))
    done({ title: title.trim(), target: dateless ? null : dayKey(target!), why: why.trim() })
  }
  const ready = !!title.trim() && (!!target || dateless)
  const left = target ? daysLeft(dayKey(target)) : null
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 pt-[18vh]" onMouseDown={() => done(null)}>
      {/* Built as the marked day's popover is (milestones.tsx, MarkAsker): the name on top, each group a small heading
          over an island of its own rows, the buttons at the foot with their keys said quietly in them. */}
      <div role="dialog" aria-modal="true" aria-label="New goal" className={`flex w-[min(24rem,90vw)] flex-col gap-3 rounded-float bg-popover p-3 text-control shadow-(--mf-panel-shadow) ${POP_ISLANDS}`}
        onMouseDown={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          event.stopPropagation()
          if (event.key === 'Escape') done(null)
          if (event.key === 'Enter' && !(event.target as HTMLElement).closest('[data-slot="popover-content"]')) (event.preventDefault(), keep())
        }}>
        <h2 className="flex items-center gap-2 px-1 text-body font-semibold text-foreground">
          {dateless ? <Telescope aria-hidden className="size-4 shrink-0" style={{ color: ACCENT }} /> : <Flag aria-hidden className="size-4 shrink-0" style={{ color: ACCENT }} />}
          <Rolling by="word" text={dateless ? 'A someday goal, for your life list' : 'A goal: something done by a day'} />
        </h2>
        <div className="flex min-h-10 items-center rounded-lg border focus-within:border-foreground/25">
          <input autoFocus value={title} onChange={(event) => setTitle(event.target.value)} placeholder={dateless ? 'e.g. Visit Hobbiton' : 'e.g. Run the 10k under an hour'} aria-label="The goal"
            className="h-9 min-w-0 flex-1 bg-transparent px-3 text-body text-foreground outline-none placeholder:text-muted-foreground" />
        </div>
        <Island compact title="When">
          <PanelRow label="By">
            <div className="flex min-w-0 items-center gap-2">
              <DatePicker value={dateless ? null : target} onChange={(day) => (setTarget(day), day && setDateless(false))} placeholder="Pick the day" suggest={['in 1 month', 'in 3 months', 'in 6 months', 'in 1 year']}
                className={cn(PANEL_FIELD, 'flex-1 justify-start py-1 text-foreground hover:bg-accent/50 data-[state=open]:border-ring')} />
              {!dateless && left !== null && left >= 0 && <span className="shrink-0 font-medium text-foreground tabular-nums"><Rolling by="word" text={leftSaid(left).toLowerCase()} /></span>}
            </div>
          </PanelRow>
          {/* No day at all: a goal for someday, as Tasks' Later is a task for someday. What that means opens under it. */}
          <div>
            <PanelRow label="Someday">
              <Switch data-goal-someday aria-label="No day: someday" className="justify-self-end" checked={dateless} onCheckedChange={(next) => (chime(next ? 'on' : 'off'), setDateless(next))} />
            </PanelRow>
            <Grows>
              {dateless && <p data-someday-said className="px-2 pt-0.5 pb-1.5 text-control text-foreground">No countdown: it waits under “Someday”, and you log steps as you take them.</p>}
            </Grows>
          </div>
        </Island>
        <Island compact title="Why it matters">
          <input value={why} onChange={(event) => setWhy(event.target.value)} placeholder="If you want to say" aria-label="Why it matters"
            className="h-8 w-full bg-transparent px-2 text-control text-foreground outline-none placeholder:text-muted-foreground" />
        </Island>
        <div className="flex items-center gap-1">
          {missing && !ready && <p role="alert" className="px-1 text-control font-medium text-[var(--tt-color-text-orange)]">{missing.text}</p>}
          <span className="flex-1" />
          <Button variant="ghost" size="sm" className="text-(--mf-muted-strong) hover:text-foreground" onClick={() => done(null)}>Cancel<AskKey label="Escape">Esc</AskKey></Button>
          <motion.span key={missing?.n ?? 0} animate={missing ? { x: [0, -6, 6, -4, 4, 0] } : undefined} transition={{ duration: 0.32, ease: 'easeInOut' }}>
            <Button size="sm" onClick={keep} aria-disabled={!ready} className={cn('hover:bg-primary hover:brightness-110', !ready && 'opacity-60')}>Set the goal<AskKey label="Return">↵</AskKey></Button>
          </motion.span>
        </div>
      </div>
    </div>
  )
}

/** A goal as any list draws it: its name, then its days left, how far along, and its logs. */
const goalEntry = (item: Aimed, today: string, menu?: Entry['menu'], onLog?: (id: string) => void, /** Under way: its fold, and its checkpoints where that is open. */ more?: { fold: React.ReactNode; under: React.ReactNode }): Entry => {
  // Paused: its mark, "On ice since 1 Nov" said plainly, and its name in a cool, faded ink. A someday one keeps its telescope.
  if (onIce(item)) return {
    id: item.id,
    type: 'goal',
    title: item.title,
    tags: [],
    icon: KIND_ICON[kindOf(item)],
    mark: <GoalMark item={item} />,
    sub: <span data-iced className="truncate" style={{ color: ICE }}>{[settledSaid(item), someday(item) ? stepsSaid(item.clues) : logsSaid(item.clues)].filter(Boolean).join(' · ')}</span>,
    marks: item.private ? <EyeOff className="size-3 shrink-0 text-muted-foreground" aria-label="Private" /> : null,
    ink: ICE,
    private: !!item.private,
    bare: true,
    wrap: 3,
    menu
  }
  // The life list: no countdown, no bar, nothing warming; when it went on the list and the steps so far.
  // Crossed off, struck through and kept at the list's foot.
  if (someday(item) && !more) return {
    id: item.id,
    type: 'goal',
    title: item.title,
    tags: [],
    icon: Telescope,
    mark: <GoalMark item={item} />,
    sub: <span className="truncate">{[item.closedAt ? settledSaid(item) : `Added ${monthYear(item.createdAt)}`, stepsSaid(item.clues)].filter(Boolean).join(' · ')}</span>,
    marks: item.private ? <EyeOff className="size-3 shrink-0 text-muted-foreground" aria-label="Private" /> : null,
    done: item.closedHow === 'made it',
    dim: !!item.closedAt,
    private: !!item.private,
    bare: true,
    // Beside an open goal its name takes the lines it needs, as a question's does: cut to one, it read “Read Vasari's Li…”.
    wrap: 3,
    menu
  }
  // The flag's drawing starts 2px into its square: pulled out by as much, so its staff stands on the list's ink edge
  // with every other row's first mark (qa/list-edges.mjs read it 2px in).
  const mark = <Flag aria-hidden data-goal-flag className="-ml-0.5 size-3.5 shrink-0" style={{ color: item.closedAt ? 'var(--muted-foreground)' : goalInk(item) }} />
  return {
    id: item.id,
    type: 'goal',
    title: item.title,
    tags: [],
    icon: Flag,
    tint: item.closedAt ? undefined : warmth(daysLeft(item.goalAt ?? today, today)),
    // One goal row, drawn one way wherever goals are listed: its flag in its colour, its name, and at the row's right
    // the days left in one column for every row (tabular), so a glance down the list reads them in order. Under the
    // name, small: its day (pressed, the calendar) and its last log. The days drag sideways to move the day.
    mark,
    sub: item.closedAt
      ? <span data-goal-mark="dated">{[settledSaid(item), logsSaid(item.clues)].filter(Boolean).join(' · ')}</span>
      : someday(item) ? <span>{item.lastLog ? `last log ${ago(item.lastLog)}` : 'No log yet'}</span> : <GoalWhen item={item} today={today} onLog={onLog} />,
    under: more?.under,
    marks: <>
      {more?.fold}
      {!!item.private && <EyeOff className="size-3 shrink-0 text-muted-foreground" aria-label="Private" />}
      {!item.closedAt && !someday(item) && <GoalDays item={item} today={today} live={!!onLog} />}
    </>,
    dim: !!item.closedAt,
    private: !!item.private,
    bare: true,
    // Beside an open goal its name takes the lines it needs, as a question's does: cut to one, it read “Read Vasari's Li…”.
    wrap: 3,
    menu
  }
}

/**
 * Each run of goals drawn as one island, hairlines between its rows, as the Month page's "Keep or drop" draws them
 * (note-list.tsx `Entry.cell`): a run ends at a heading ("Later", "More than a year away") and at a group, whose goals
 * are an island of their own. Asked again 26 Nov after the "Needs you now" redesign drew the rows bare.
 */
const islanded = (bundles: Bundle[]): Bundle[] => {
  const runs: Entry[][] = [[]]
  for (const one of bundles) {
    if (one.group || one.head) runs.push([])
    runs[runs.length - 1].push(...one.entries)
    if (one.group) runs.push([])
  }
  for (const run of runs) run.forEach((entry, at) => (entry.cell = run.length === 1 ? 'one' : at === 0 ? 'top' : at === run.length - 1 ? 'end' : 'mid'))
  return bundles
}

/** The heading over the goals whose day is more than a year off, at the foot of Goals. */
export const FAR_HEAD = 'More than a year away'
/** The open list's other headings, by when: within a month (31 days), then later within the year. */
const SOON_HEAD = 'Within a month'
const LATER_HEAD = 'Later'
/**
 * The open list's sections, by when, as Things and Reminders group a list: "Within a month", "Later" (within the year),
 * and "More than a year away" at its foot, drawn a dot a week until they come within a year, when they move up on
 * their own. The list is nearest first already. With only one section, one plain list with no heading.
 */
const sectionsOf = (dated: Item[], today: string): Map<string, string> | undefined => {
  const headOf = (one: Item): string => (farOff(one.goalAt!, today) ? FAR_HEAD : daysLeft(one.goalAt!, today) <= 31 ? SOON_HEAD : LATER_HEAD)
  const heads = new Map(dated.filter((one) => one.goalAt).map((one) => [one.id, headOf(one)]))
  return new Set(heads.values()).size > 1 ? heads : undefined
}

/**
 * The one or two goals that need you now, drawn as cards over the list: the one whose day is nearest, and, in a
 * longer list, the one left longest without a log, once that is a week or more (never logged: since it was set). Any
 * shorter and it does not need you: a goal 215 days off, logged six days ago, stood over ones 40 days off (the owner,
 * 16 Dec: "something is not making sense here"). The rest are the list.
 */
const QUIET_DAYS = 7
const needingYou = (open: Aimed[], today: string): Aimed[] => {
  const dated = open.filter((one) => one.goalAt)
  if (!dated.length) return []
  const nearest = [...dated].sort((a, b) => a.goalAt!.localeCompare(b.goalAt!))[0]
  if (dated.length < 4) return [nearest]
  const quiet = (one: Item): number => daysBetween(dayKey(one.lastLog ?? one.createdAt), today)
  const stale = dated.filter((one) => one.id !== nearest.id && daysLeft(one.goalAt!, today) >= 0 && quiet(one) >= QUIET_DAYS).sort((a, b) => quiet(b) - quiet(a))[0]
  return stale ? [nearest, stale] : [nearest]
}

/**
 * A goal that needs you now, as a calm card (Apple Fitness's, Things' look): its flag in its colour and its name, the
 * days left large with "days left" said, a fine bar of the time gone beside how often it was logged, its last log,
 * and one thing to do, “Log progress”. Past its day, it asks how it went instead. Pressed, the goal opens.
 */
function NeedCard({ item, today, quiet, open, onPick, onLog, menu, extra }: { extra?: React.ReactNode; item: Aimed; today: string; /** Here for its silence (the longest without a log), not its day. */ quiet: boolean; open: boolean; onPick: (id: string) => void; onLog: (id: string) => void; menu: RowItem[] }): React.JSX.Element {
  return (
    <RowMenu items={menu}>
      <div role="button" tabIndex={0} data-need-card={item.id} data-open={open ? '' : undefined}
        onClick={() => (chime('open'), onPick(item.id))}
        onKeyDown={(event) => event.target === event.currentTarget && event.key === 'Enter' && (event.preventDefault(), onPick(item.id))}
        className="group/need flex h-full min-w-0 cursor-pointer flex-col gap-3 rounded-xl border border-foreground/[0.08] bg-[color-mix(in_oklab,var(--foreground)_3%,transparent)] p-4 text-left outline-none transition-colors hover:border-foreground/15 focus-visible:border-ring data-[open]:border-foreground/25">
        <NeedBody item={item} today={today} quiet={quiet} onLog={onLog} extra={extra} />
      </div>
    </RowMenu>
  )
}

/**
 * The orders Goals' Table can go by, in Display and by clicking its column heads, each with its other direction. “Your
 * order” is the one goals are dragged into, here or in Countdown.
 */
const GOAL_SORTS: Choice[] = [
  { id: 'day', label: 'Nearest day', reverse: { id: 'far', label: 'Furthest day' } },
  { id: 'name', label: 'A to Z', reverse: { id: 'name-z', label: 'Z to A' } },
  { id: 'hours', label: 'Most hours a week', reverse: { id: 'few', label: 'Fewest hours a week' } },
  { id: 'gone', label: 'Most time gone', reverse: { id: 'fresh', label: 'Least time gone' } },
  { id: 'log', label: 'Latest log', reverse: { id: 'quiet', label: 'Longest without a log' } },
  { id: 'manual', label: 'Your order', hint: 'As you drag them, here or in Countdown' }
]
/** The Table's two shapes: one flat list, or the one or two that need you now over the rest. */
const GOAL_GROUPS: Choice[] = [{ id: 'none', label: 'None' }, { id: 'needs', label: 'Needs you now', hint: 'First the goal with the nearest day, and the one left longest without a log' }]
/** The table's rows by the chosen order (`own`: yours); goals it cannot tell apart keep the list's own (`list` as given). */
const goalsBy = (list: Aimed[], sort: string, today: string, own: (a: string, b: string) => number, week: (id: string) => number): Aimed[] => {
  if (sort === 'manual') return [...list].sort((a, b) => own(a.id, b.id))
  const day = (one: Aimed): number => (one.goalAt ? daysLeft(one.goalAt, today) : Infinity)
  const gone = (one: Aimed): number => (one.goalAt ? wayThrough(one.goalFrom ?? dayKey(one.createdAt), one.goalAt) : -1)
  const by: Record<string, (a: Aimed, b: Aimed) => number> = {
    day: (a, b) => (day(a) === day(b) ? 0 : day(a) - day(b)),
    name: (a, b) => a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: 'base' }),
    hours: (a, b) => week(b.id) - week(a.id),
    gone: (a, b) => gone(b) - gone(a),
    // Never logged: last by the latest log, first by the longest without one.
    log: (a, b) => (b.lastLog ?? '').localeCompare(a.lastLog ?? '')
  }
  const back = GOAL_SORTS.find((one) => one.reverse?.id === sort)
  const first = by[back?.id ?? sort] ?? by.day
  return [...list].sort((a, b) => (back ? first(b, a) : first(a, b)))
}

/** What every row of the list is handed: the plans, what stands open under it, and what a press does. */
type Rows = { plans: Record<string, GoalPlan>; today: string; open?: string; cursor?: string; chosen: string[]; unfolded: (id: string) => boolean; onTurn: (id: string, to?: boolean) => void
  onRow: (event: React.MouseEvent, id: string) => void; onLog: (id: string) => void; menuFor: (id: string) => RowItem[] }

/**
 * Goals' Table (the owner's Planning 2027, 24 Dec): a hairline row a goal, its next checkpoint and when, what it asks a
 * week, and its last log; folded open, its checkpoints as a tree and their steps under them.
 */
function GoalTable({ needs, rest, sort, onSort, onMove, places, ...rows }: Rows & { needs: Aimed[]; rest: Aimed[]; sort: string; onSort: (sort: string) => void
  /** A row dragged beside another: your own order from then on. Unset while several are picked. */ onMove?: (id: string, target: string, after: boolean) => void; places: Places }): React.JSX.Element {
  const by = sortColumn(sort, onSort)
  // One head over the whole table, whatever its parts: drawn again over each part, one click seemed to sort only that one.
  const head = <TableHead className="g-cols" columns={[by('Goal', 'name', 'name-z', 'g-c-name'), { ...by('Next checkpoint', 'day', 'far', 'g-c-next'), tip: 'The first one you have not reached, with a date or without' },
    { ...by('When', 'day', 'far', 'g-c-when'), tip: 'Its next checkpoint’s day, or its own where it has none' }, { ...by('A week', 'hours', 'few', 'g-c-week'), tip: 'Everything under “Every week”, added up' },
    { ...by('Last log', 'log', 'quiet', 'g-c-log'), tip: 'The newest thing you logged, and its picture if it has one' }]} />
  const row = (list: Aimed[], one: Aimed, at: number): React.JSX.Element => <GoalRow key={one.id} item={one} run={runAt(list, at, (each) => rows.chosen.includes(each.id))} {...rows} />
  // Dragged as every list's rows are (sortable.tsx): among themselves, onto a part at the foot that takes one, or off the
  // list to the Bin, the sidebar and the split. From another sort the card says it also becomes your order.
  const list = (
    <SortableList items={rest} keyOf={(one) => one.id} onMove={onMove} places={places} here={sort === 'manual' ? undefined : 'Move here · Your order'}>
      {(list) => <div role="list">{list.map((one, at) => <SortableRow key={one.id} id={one.id} grip={false}>{row(list, one, at)}</SortableRow>)}</div>}
    </SortableList>
  )
  const late = needs.some((one) => daysLeft(one.goalAt!, rows.today) < 0)
  return (
    <div data-goals-table className="mb-2">
      {head}
      {/* Flat, as it comes; grouped (Display, Grouping), the ones that need you now stand as a part of their own over the rest. */}
      {!needs.length ? list : <>
        <section data-need-you aria-label="Needs you now" className="mt-6 flex flex-col gap-1">
          <SectionHead chip="Needs you now" n={1} size="sm" title={needs.length > 1 ? 'The nearest day, and the one left quiet longest' : late ? 'One goal is past its day' : 'The goal with the nearest day'} />
          <div role="list">{needs.map((one, at) => row(needs, one, at))}</div>
        </section>
        {rest.length > 0 && (
          <section data-goals-rest aria-label="Your other goals" className="mt-8 flex flex-col gap-1">
            <SectionHead chip="Your other goals" n={2} size="sm" title={`${num(rest.length)} more`} />
            {list}
          </section>
        )}
      </>}
    </div>
  )
}

/** The marks and hands every row of the list has: opened, picked, walked by key, right-pressed. */
const rowProps = (item: Item, { open, cursor, chosen, onRow }: Rows, run?: string): React.HTMLAttributes<HTMLDivElement> & Record<`data-${string}`, unknown> => ({
  role: 'listitem', tabIndex: 0, 'data-row': '', 'data-type': 'goal', 'data-goal-row': item.id, 'data-id': item.id, 'data-private': item.private ? '' : undefined,
  'data-open': open === item.id ? '' : undefined, 'data-picked': chosen.includes(item.id) ? '' : undefined, 'data-run': run, 'data-cursor': cursor === item.id ? '' : undefined,
  onClick: (event) => onRow(event, item.id)
})

/** What a goal's icon opens, in its row and on its page: another icon, and its colour. Nothing pressed in it reaches the row it stands in. */
function GoalLook({ item, onDone }: { item: Item; onDone: () => void }): React.JSX.Element {
  const icon = item.goalIcon || 'flag'
  const held = { onClick: (event: React.MouseEvent) => event.stopPropagation(), onContextMenu: (event: React.MouseEvent) => event.stopPropagation(), onKeyDown: (event: React.KeyboardEvent) => event.stopPropagation() }
  return (
    <PopoverContent align="start" data-goal-colours className={ICON_MENU} {...held} onOpenAutoFocus={(event) => event.preventDefault()} onCloseAutoFocus={(event) => event.preventDefault()}>
      <IconMenu picture icon={icon} choices={LINE_CHOICES} onDone={onDone} colors={GOAL_COLORS} color={goalColor(item)} onColor={(color) => pickColor(item, color)}
        onIcon={(one) => (chime('tap'), void changePlan(item.id, 'setGoal', [{ icon: one === 'flag' ? null : one }]))} />
    </PopoverContent>
  )
}
function RowFace({ item }: { item: Item }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  return (
    <Popover open={open} onOpenChange={(to) => (chime(to ? 'open' : 'fold'), setOpen(to))}>
      <Tip label="Its icon and colour">
        <PopoverTrigger asChild><button type="button" data-goal-dot={goalColor(item)} aria-label="Its icon and colour" className="g-facekey" onClick={(event) => event.stopPropagation()}><GoalFace icon={item.goalIcon} /></button></PopoverTrigger>
      </Tip>
      <GoalLook item={item} onDone={() => setOpen(false)} />
    </Popover>
  )
}
/** Its newest log, as the list shows it: the day, the words on two lines at most, its picture. */
function LastLog({ log, plain }: { log?: GoalLog; /** Without its day: the row says when already. */ plain?: boolean }): React.JSX.Element | null {
  if (!log) return null
  return <>
    {!plain && <Tip label={dayName(log.at)}><small>{logDay(log.at)}</small></Tip>}
    <span className="private-text">{log.words}</span>
    {log.picture && (
      <Tip label="Look at it"><button type="button" aria-label="Look at the picture" className="g-pic" onClick={(event) => (event.stopPropagation(), lookAtPicture(event.currentTarget.querySelector('img')))}><img src={log.picture} alt="" loading="lazy" /></button></Tip>
    )}
  </>
}

/** One goal under way in the Table, and its checkpoints under it once folded open. */
function GoalRow({ item, run, ...rows }: Rows & { item: Aimed; run?: string }): React.JSX.Element {
  const { plans, today, unfolded, onTurn, onLog, menuFor } = rows
  const plan = plans[item.id] ?? NO_PLAN
  const adding = useAdding()
  const next = nextOf(plan)
  const total = plan.checkpoints.length
  const add = (): void => (onTurn(item.id, true), adding.set(`cp:${item.id}`))
  const week = weekMinutes(plan)
  return (
    <div className="g-goal">
      <RowMenu items={() => menuFor(item.id)}>
        <div {...rowProps(item, rows, run)} className={`g-row ${rows.chosen.includes(item.id) ? PICKED : ''}`}>
          <RowPlus label="Add a checkpoint" keys="S" onPress={add} />
          <span className="g-c-name">
            <RowFace item={item} />
            <span className="g-named"><span data-goal-name className="private-text">{item.title}</span>{total > 0 && <Fold what="Checkpoints" n={plan.checkpoints.filter((one) => one.reached).length} of={total} open={unfolded(item.id)} onTurn={() => onTurn(item.id)} />}</span>
          </span>
          <span className="g-c-next">{next ? <span className="private-text">{next.name}</span> : <button type="button" className="g-quiet" onClick={(event) => (event.stopPropagation(), chime('tap'), add())}>{total ? 'Add the next checkpoint' : 'No checkpoint yet'}</button>}</span>
          <span className="g-c-when" data-goal-left={item.goalAt ? daysLeft(item.goalAt, today) : ''} onClick={(event) => event.stopPropagation()}>
            {next ? <PointDay goal={item.id} point={next} today={today} /> : item.goalAt && (
              <DatePicker chip value={`${item.goalAt}T12:00`} suggest={['in 1 month', 'in 3 months', 'in 1 year']} onChange={(iso) => iso && saveDay(item, today, dayKey(iso))} tip={`${dayFull(item.goalAt)}. Press to change it`}
                className={`g-when ${item.goalAt < today ? 'g-late' : ''}`}>{inDays(item.goalAt, today)}</DatePicker>
            )}
          </span>
          <span className="g-c-week">{week > 0 && mins(week)}</span>
          <span className="g-c-log" data-goal-last>{plan.last ? <LastLog log={plan.last} /> : <button type="button" data-goal-row-log className="g-quiet" onClick={(event) => (event.stopPropagation(), chime('open'), onLog(item.id))}>No log yet</button>}</span>
        </div>
      </RowMenu>
      {unfolded(item.id) && <PlanTree goal={item.id} plan={plan} today={today} hidden={!!item.private} open={unfolded} onTurn={onTurn} />}
    </div>
  )
}

/**
 * What is not under way, folded at the list's foot under its name: reached, for someday, on ice, ended. A goal carried
 * onto a name it can go under goes there, as onto a tab.
 */
function FoldedGoals({ sets, onMove, places, ...rows }: Rows & { sets: Record<Exclude<Place, 'live'>, Item[]>; onMove?: (id: string, target: string, after: boolean) => void; places: Places }): React.JSX.Element {
  const { plans, unfolded, onTurn, menuFor } = rows
  const row = (part: Exclude<Place, 'live'>, item: Item): React.JSX.Element => {
    const plan = plans[item.id] ?? NO_PLAN
    const won = part === 'won'
    const total = plan.checkpoints.length
    return (
      <div key={item.id} className="g-goal" data-goal-place={part}>
        <RowMenu items={() => menuFor(item.id)}>
          <div {...rowProps(item, rows)} className={`g-row ${rows.chosen.includes(item.id) ? PICKED : ''}`}>
            <span className="g-c-name">
              {won ? <Tick on data-goal="" name={`${item.title} is reached`} tip="Open it again" onPress={() => reopen(item)} /> : <span className="g-facekey"><GoalFace icon={item.goalIcon ?? (part === 'iced' ? 'snowflake' : part === 'someday' ? 'telescope' : null)} /></span>}
              <span className="g-named"><span data-goal-name className={`private-text ${won ? 'g-done' : ''}`}>{item.title}</span>{total > 0 && <Fold what="Checkpoints" n={plan.checkpoints.filter((one) => one.reached).length} of={total} open={unfolded(item.id)} onTurn={() => onTurn(item.id)} />}</span>
            </span>
            <span className="g-c-said">
              {won ? `Reached ${dayMonth(item.closedAt!)}` : part === 'ended' ? `${item.closedHow === 'missed' ? 'Missed' : 'Given up'} ${dayMonth(item.closedAt!)}` : part === 'iced' ? `Since ${dayMonth(item.closedAt!)}` : ''}
            </span>
            <span className="g-c-log">
              {part === 'ended' && item.closedWhy ? <span className="private-text">{item.closedWhy}</span> : <LastLog log={plan.last} plain />}
              {!won && <Button variant="outline" size="sm" data-goal-back className="g-back" onClick={(event) => (event.stopPropagation(), part === 'iced' ? thaw(item) : part === 'ended' ? reopen(item) : undefined)} hidden={part === 'someday'}>{part === 'iced' ? ACT.thaw : ACT.reopen}</Button>}
              {part === 'someday' && <DatePicker chip value={null} suggest={['in 1 month', 'in 3 months', 'in 1 year']} onChange={(iso) => iso && giveDay(item, dayKey(iso))} tip="With a day it is under way, and counts down" className="g-back g-when g-ask"><span onClick={(event) => event.stopPropagation()}>Give it a day</span></DatePicker>}
            </span>
          </div>
        </RowMenu>
        {unfolded(item.id) && <PlanTree still goal={item.id} plan={plan} today={rows.today} hidden={!!item.private} open={unfolded} onTurn={onTurn} />}
      </div>
    )
  }
  return <>{FOLDED.filter((one) => sets[one.id].length).map(({ id, label }) => {
    const on = unfolded(`part:${id}`)
    return (
      <section key={id} className="g-folded" data-goals-part={id}>
        <button type="button" className="g-foldhead" aria-expanded={on} data-row-drop={id} onClick={() => (chime(on ? 'fold' : 'slide'), onTurn(`part:${id}`))}><ChevronRight strokeWidth={1.75} />{label}<small>{num(sets[id].length)}</small></button>
        {on && (
          // Your own order holds in Someday, as ever; the others are kept the latest first, their rows carried only out.
          <SortableList items={sets[id]} keyOf={(one) => one.id} onMove={id === 'someday' ? onMove : undefined} places={places}>
            {(list) => <div role="list">{list.map((one) => <SortableRow key={one.id} id={one.id} grip={false}>{row(id, one)}</SortableRow>)}</div>}
          </SortableList>
        )}
      </section>
    )
  })}</>
}

/**
 * What a goal's card says, one set of parts for the Goals page's “Needs you now” and the goal's card on the desktop
 * (goal-beacon.tsx), so the two are one object with one look: its flag and name, the days left large, the fine bar of
 * its time with its day and last log, and “Log progress” beside the share of time gone. `corner`: what stands at the
 * name's right in place of why it is here (the desktop card's open and close). `extra`: more under the bar (the
 * desktop card's linked day and its grid of days).
 */
export function NeedBody({ item, today, quiet, onLog, onAnswer, corner, extra }: { item: Aimed; today: string; quiet: boolean; onLog: (id: string) => void; onAnswer?: (how: 'made it' | 'missed' | 'let go') => void; corner?: React.ReactNode; extra?: React.ReactNode }): React.JSX.Element {
  const left = daysLeft(item.goalAt!, today)
  const from = item.goalFrom ?? dayKey(item.createdAt)
  const way = wayThrough(from, item.goalAt!)
  const span = Math.max(1, daysBetween(from, today) + 1)
  const quietFor = item.lastLog ? daysBetween(dayKey(item.lastLog), today) : null
  // Why this one is here, the real reason: its day (passed, or the nearest), or how long it has gone without a log.
  const why = left < 0 ? 'Its day has passed' : !quiet ? 'Nearest day' : quietFor === null ? 'Not logged yet' : quietFor === 0 ? 'Logged today' : `No log for ${plural(quietFor, 'day')}`
  // The same control on the Goals page's card and the desktop's.
  const log = (
    <Button variant="outline" size="sm" data-need-log className="h-7 cursor-pointer px-3" {...HELD} onClick={(event) => (event.stopPropagation(), chime('open'), onLog(item.id))}>
      <Plus className="size-3.5" />Log progress
    </Button>
  )
  return (
    <>
        <span className="flex min-w-0 items-start gap-2">
          <Flag aria-hidden data-goal-flag className="mt-[0.2rem] size-4 shrink-0" style={{ color: goalInk(item) }} />
          <span data-card-title className={`private-text min-w-0 flex-1 text-body font-medium text-foreground [overflow-wrap:break-word] ${corner !== undefined ? 'line-clamp-2' : ''}`}>{item.title}</span>
          {corner !== undefined ? corner : <span className="shrink-0 pt-0.5 text-xs text-muted-foreground">{why}</span>}
        </span>
        {left < 0 ? (
          <span className="flex flex-wrap items-center gap-2">
            <span {...loud('late', 'text-lead font-semibold')}>{leftSaid(left)}</span>
            <span className="text-control font-medium text-foreground">{item.point ? 'Did you reach it?' : 'Did you make it?'}</span>
            {item.point ? <PointAnswer goal={item.id} point={item.point} /> : <Answers item={item} small onPick={onAnswer} />}
          </span>
        ) : (
          <span className="flex items-baseline gap-2">
            <span data-need-days data-important={leftLoud(left)} data-text={left === 0 ? 'Today' : num(left)}
              // A month or less to go: the count glints, a band of light passing over it as the app's own waits shimmer,
              // so a goal coming due reads as alive (the owner, 4 Dec); still with Motion off or Reduce motion.
              className={`mf-worn text-[4rem] leading-[0.86] tabular-nums ${left <= 30 ? 'mf-glint' : ''}`} style={{ color: left > 30 ? 'var(--foreground)' : `color-mix(in oklab, ${warmth(left)} 80%, var(--foreground))` }}>{left === 0 ? 'Today' : num(left)}</span>
            {left > 0 && <span className="text-control text-muted-foreground">{left === 1 ? 'day left' : 'days left'}</span>}
          </span>
        )}
        <span className="flex flex-col gap-1.5">
          <GoalBar left={left} way={way} />
          {/* The row's line, in the row's words and order (its day, then its last log): the cards and the list under them
              said the same goal two ways (3 Dec). What only the card adds sits by its button at the foot. */}
          <span className="flex min-w-0 items-center gap-x-1.5 text-xs text-muted-foreground">
            {item.point && <span className="private-text min-w-0 truncate">{item.point.name},</span>}
            <span data-goal-day className="shrink-0 tabular-nums">{dayFull(item.goalAt!)}</span>
            {/* Said once: where the card's corner already tells of its logs ("No log for 6 days"), the line does not say
                "last log 6 days ago" again under it (the reader of 13 Dec's sheets). */}
            {!(left >= 0 && quiet) && <>
              <span aria-hidden className="text-muted-foreground/60">·</span>
              <span data-need-last className="truncate">{item.lastLog ? `last log ${ago(item.lastLog)}` : 'No log yet'}</span>
            </>}
          </span>
        </span>
        {extra}
        {left >= 0 && (
          // The card's foot, on the Goals page and the desktop alike, pinned there so two cards side by side end on one line: the share of time gone and the logs on a line of their own, on the card's one left
          // edge and at the size of the day's line above, then the button. Beside the button in a card 268 points wide
          // inside, the words broke after a hanging “·” and ran to the card's edge (16 Dec). Each phrase is kept whole;
          // where the two do not fit one line the second starts the next, and no dot is drawn at a line's start or end
          // (main.css .mf-facts).
          <span className="mt-auto flex min-w-0 flex-col items-start gap-2 pt-1">
            <span data-need-logs className="mf-facts w-full text-xs text-muted-foreground tabular-nums *:whitespace-nowrap">
              <span>{percent(way)} of the time gone</span>{item.clues ? <> <span>{plural(item.clues, 'log')} in {plural(span, 'day')}</span></> : null}
            </span>
            {log}
          </span>
        )}
    </>
  )
}

/**
 * “Log progress” asked for from outside the Goals page (a goal's card on the desktop): the goal's page opens with its
 * log field taking the keys, exactly as its row's button does here (logOn).
 */
export const wantGoalLog = (id: string): void => wantField(id, 'log')

/**
 * A goal's actions, each with one name everywhere (its row's menu, its page's
 * panel, its page's "…"), and so one icon: menus draw theirs from the words
 * (menu-icon-rules.ts) and the panel asks the same rules (`ICON`).
 */
const ACT = {
  made: (item: Pick<Item, 'goalAt'>): string => (someday(item) ? 'Cross it off' : 'Made it'),
  missed: 'Missed',
  giveUp: 'Give it up…',
  ice: 'Put on ice',
  thaw: 'Take off ice',
  reopen: 'Open it again',
  home: (on: boolean): string => (on ? 'Take off Home' : 'Show on Home'),
  secret: (on: boolean): string => (on ? 'Make it not private' : 'Make it private'),
  someday: 'Make it someday',
  rename: 'Rename',
  day: (item: Pick<Item, 'goalAt'>): string => (someday(item) ? 'Give it a day…' : 'Change its day…')
}
/** The words on the button that ends a goal not reached: it is held, never pressed, wherever it stands (the owner, 23 Dec: "give it up, should trigger the hold to confirm interface"). */
export const GIVE_UP = { say: 'Hold to give it up', done: 'Giving it up…' }
/** From a menu or the panel, which cannot be held: asked first, its button held. */
const giveUp = async (item: Item): Promise<void> => {
  if (await askSure('Give it up?', 'It leaves your goals, and is kept under “Ended” with its logs.', GIVE_UP.say, { held: GIVE_UP.done, no: 'Not now' })) settle(item, 'let go')
}
/** A panel line's icon: the one its words wear in every menu. */
const ICON = menuIcon
/** The someday list as one part of its page, and a goal that stands alone in a list kept the latest first (carry.tsx's Parts). */
const DATELESS = ':no-day'
const ALONE = ':alone:'

/** How it ends, or that it goes on ice: the lines a goal keeper comes for, in the row's menu and the page's panel. */
const endings = (item: Item): MenuItem[] => onIce(item) ? [{ label: ACT.thaw, hint: 'Open again, its day moved out by the days it waited', run: () => thaw(item) }]
  : item.closedAt ? [{ label: ACT.reopen, run: () => reopen(item) }]
  : [
    { label: ACT.made(item), run: () => settle(item, 'made it') },
    ...(someday(item) ? [] : [{ label: ACT.missed, run: () => settle(item, 'missed') }]),
    { label: ACT.giveUp, hint: 'Kept under “Ended”', run: () => void giveUp(item) },
    { label: ACT.ice, hint: someday(item) ? 'Paused: out of the list until taken off' : 'Paused: its countdown stops', run: () => settle(item, 'on ice') }
  ]

/**
 * A goal's own lines, the same on its row and over its page, in the islands a note's and a task's menu have: the goal
 * itself (its name, its day, whether it is private), where it goes, then where to look at it. `rename` puts the caret in
 * its name on its page; `redate` opens the calendar beside what was pressed. `home`: Home's own lines for it, there.
 */
const goalMenu = (item: Item, rename: () => void, redate: (item: Item) => void, home?: MenuItem[], /** What it has planned. */ plan?: GoalPlan, log?: () => void): RowItem[] => [
  { island: 'This goal', rows: [
    log && { label: 'Log progress', keys: 'L', run: log },
    { label: ACT.rename, run: rename },
    !item.closedAt && { label: ACT.day(item), run: () => redate(item) },
    { label: ACT.secret(!!item.private), run: () => void haligtree.setPrivate('nuggets', item.id, !item.private) }
  ] },
  { island: 'Where it goes', rows: [
    ...endings(item),
    !item.closedAt && !isSomeday(item, plan ?? NO_PLAN) && { label: ACT.someday, hint: 'Off the countdown, onto your someday list', run: () => leave(item, plan) },
    // Goals pause on ice, not in the archive: only one archived before keeps a way back.
    !!item.archivedAt && bringBackLine('nuggets', item.id, item.private ? '' : item.title)
  ] },
  { island: 'Open and look', rows: [
    ...openItems('goal', item.id),
    !home && !item.closedAt && !someday(item) && { label: ACT.home(onHome(item)), hint: onHome(item) ? 'Off the top of Home' : 'At the top of Home', run: () => setOnHome(item, !onHome(item)) },
    // A countdown kept in sight: a someday goal, or one ended, has none to keep (as on its page).
    !item.closedAt && !someday(item) && { label: 'Keep on screen', icon: <Pin />, items: BEACONS.map(({ id, label, hint }) => ({ label, hint, trail: id === (item.beacon ?? 'off') ? <Check className="size-4" /> : undefined, run: () => setBeacon(item, id) })) },
    copyLinkItem(`goal:${item.id}`, item.title)
  ] },
  ...(home ? [{ island: 'On Home', rows: home }] : [])
]
/** Its focus sessions on a calendar of its own (main/events.ts `goal:calendar`), shown or put away, with Undo. */
const sessionsOnCalendar = (item: Item): MenuItem => {
  const on = calendarsNow().some((one) => one.goal === item.id)
  const set = (to: boolean): void => void events.goalCalendar(item.id, to).then((done) => done && (chime(to ? 'on' : 'off'),
    toast(to ? `Its sessions are on the Calendar, on ${item.title}` : 'Its sessions are off the Calendar', () => void events.goalCalendar(item.id, !to).then(() => chime('undo')))))
  return { label: on ? 'Take its sessions off the Calendar' : 'Show its sessions on the Calendar', icon: <CalendarDays />, run: () => set(!on) }
}
/** “Change its day…” from a goal's menu: the calendar stood beside what was pressed (a row, a page's “…”), the page left as it is. */
function useRedate(): [(item: Item) => void, React.ReactNode] {
  const [asked, setAsked] = useState<{ item: Item; at: DOMRect } | null>(null)
  const today = useToday()
  return [(item) => (chime('open'), setAsked({ item, at: placeFor() })), asked && (
    <DatePicker key={asked.item.id} place={asked.at} onClose={() => setAsked(null)} value={asked.item.goalAt ? `${asked.item.goalAt}T12:00` : null} suggest={['in 1 month', 'in 3 months', 'in 1 year']}
      onChange={(iso) => iso && (asked.item.goalAt ? saveDay(asked.item, today, dayKey(iso)) : giveDay(asked.item, dayKey(iso)))} />
  )]
}

/**
 * Goals, in the main window: the open ones nearest first, the settled ones
 * under Settled, and the one picked open beside them.
 */
/**
 * Goals: its own page (the sidebar's Goals row), and the same page as a tab of Tasks (`inTasks`, view "taskgoals"): one
 * component, so the tab is the page and never a look-alike (the owner, 18 Dec: "lets try it and see, but keep the current
 * page for easy fallback"). In Tasks, Tasks' own tabs float at the foot and Goals' four lists stand at the line's left.
 */
/** Carried nowhere: the made-up list's rows. */
const NOWHERE: Places = { said: () => null, drop: () => undefined }
const EXAMPLE = exampleGoalPlans()
/** A goal left for someday: its days gone, its checkpoints kept, with Undo. */
const leave = (item: Item, plan: GoalPlan = NO_PLAN): void =>
  plan.checkpoints.length || plan.practices.length ? (chime('tap'), void changePlan(item.id, 'someday', [], `“${item.title}” waits for someday`)) : giveDay(item, null)

export const GoalsView = (props: Shown): React.JSX.Element => <AddingHere><GoalsPage {...props} /></AddingHere>
type Shown = { focus?: string; onOpen?: (type: string, id: string) => void; inTasks?: boolean }
function GoalsPage({ focus, onOpen, inTasks = false }: Shown): React.JSX.Element {
  const all = useLive(() => haligtree.items('goal'), [] as Item[], [], ['item'], GOALS)
  const today = useToday()
  // Opened from elsewhere with its words already read: on them from the first frame, beside the list it stands in.
  const [open, setOpen] = useState<ItemFull | null>(() => (focus ? readNow<ItemFull>('goal', focus) ?? null : null))
  const plans = usePlans()
  const [look, setLook] = useState<Look>('list')
  // Folded open under a goal, a checkpoint or a part's name.
  const [, folded] = useReducer((n: number) => n + 1, 0)
  const isOpen = (id: string): boolean => unfolded.has(id)
  const turn = (id: string, to = !unfolded.has(id)): void => {
    if (to) unfolded.add(id)
    else unfolded.delete(id)
    folded()
  }
  const freshAway = useFreshAway()
  // The one asked for while it is read: its pane and name at once (note-coming.tsx).
  const [coming, setComing] = useState<string | null>(() => (focus && !open ? focus : null))
  // Under way, the nearest day first and those with none after; what is not, folded at the foot: Someday the newest first or
  // in your own order, the rest the latest first.
  const own = useOwnOrder('goal')
  const placed: Record<Place, Item[]> = { live: [], won: [], someday: [], iced: [], ended: [] }
  for (const item of all) if (!item.archivedAt) placed[partIn(item, plans[item.id])].push(item)
  const live: Aimed[] = placed.live.map((item) => aimed(item, plans[item.id])).sort((a, b) => (a.goalAt ?? '~').localeCompare(b.goalAt ?? '~') || b.createdAt.localeCompare(a.createdAt))
  placed.someday.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  for (const part of ['won', 'iced', 'ended'] as const) placed[part].sort((a, b) => b.closedAt!.localeCompare(a.closedAt!))
  // Found by its name as you type, the lists' own search field (note-list.tsx `ListSearch`), wherever it stands: a part with one opens.
  const [typed, setTyped] = useState('')
  const finding = typed.trim().toLowerCase()
  const found = <T extends Item>(list: T[]): T[] => (finding ? list.filter((one) => one.title.toLowerCase().includes(finding)) : list)
  const items = found(live)
  const sets = { won: found(placed.won), someday: found(own.order.length ? [...placed.someday].sort((a, b) => own.compare(a.id, b.id)) : placed.someday), iced: found(placed.iced), ended: found(placed.ended) }
  // The goal open beside the list stands in it: its folded part (Someday, On ice) opens once with it, and stays as you leave it.
  const itsPart = open && FOLDED.find(({ id }) => placed[id].some((one) => one.id === open.id))?.id
  useEffect(() => {
    if (itsPart && !isOpen(`part:${itsPart}`)) turn(`part:${itsPart}`, true)
  }, [open?.id, itsPart]) // eslint-disable-line react-hooks/exhaustive-deps
  const partOpen = (id: string): boolean => (finding && id.startsWith('part:') ? true : isOpen(id))
  // Table (a row a goal, its checkpoints folding open under it) or Countdown (the days left, large, over the rest), chosen
  // in Display and kept, as Review's are.
  const [view, setView] = useView('goals', { sort: 'day', group: 'none' })
  const density: Density = view.density === 'list' ? 'list' : 'compact'
  const table = density === 'compact'
  // The Table sorts and groups as Tasks' lists do, in Display and by its column heads, kept with the view. Flat unless
  // “Needs you now” is chosen under Grouping (the owner, 21 Dec, of the two parts it always had: "it feels like a grouping
  // you chose for me and id really like an option to just have a flat, sortable list"). Your own order is by drag, in both.
  const sort = everySort(GOAL_SORTS).some((one) => one.id === view.sort) ? view.sort : GOAL_SORTS[0].id
  // Unsearched: the one or two that need you now, as cards over the list or the grouped table's first part.
  const needs = !finding && (!table || view.group === 'needs') ? needingYou(items, today) : []
  const listed = needs.length ? items.filter((one) => !needs.includes(one)) : items
  // Goals grouped by area of life ("Health", "Travel"), the way Writing groups its pages, with the same groups code
  // (items-view's useFolding): ⌘G, ⇧⌘G, drag in and out, a name, a fold and tree lines, in Countdown; goals in no group
  // stay loose below the groups (a drag only joins or leaves a group).
  // Home's choice of goals, for each row's “Show on Home”.
  const settings = useLive(haligtree.settings, null as Settings | null)
  useHomeGoals(settings)
  const letGo = useRef<() => void>(() => undefined)
  // The part of the list a goal stands in, as Tasks has parts (carry.tsx's useTargets): its day, the far ones together under
  // their heading: goals of one part take your own order, and the day still decides the part.
  const byId = new Map(all.map((one) => [one.id, one]))
  const underWay = new Map(live.map((one) => [one.id, one]))
  const partOf = (id: string): string | undefined => {
    const one = underWay.get(id)
    if (!one) return byId.has(id) ? ALONE + id : undefined
    return !one.goalAt ? DATELESS : farOff(one.goalAt, today) ? FAR_HEAD : dayMonth(`${one.goalAt}T12:00`, 'always')
  }
  // Carried over another part's rows: another day takes it (its day becomes that day); the far ones say why not.
  // "Within a month" and "Later" head many days and are no part: no place to drop (carry.tsx headRow).
  const takes = (_id: string, part: string): { words: string } | { refused: string } | null =>
    part === FAR_HEAD ? { refused: `Its day puts a goal under “${FAR_HEAD}”: change its day on its page to move it` }
      : part === DATELESS || part.startsWith(ALONE) ? null
      : { words: `Move to ${part}` }
  const toDay = (id: string, part: string): void => {
    const one = underWay.get(id) ?? byId.get(id)
    const day = items.find((other) => partOf(other.id) === part)?.goalAt
    if (one && day) saveDay(one, today, day)
  }
  // A part at the foot takes a carried goal where the goal's own menu has that move, under the menu's words; any other
  // stays unlit. The list's own name takes one back from ice or its end.
  const tabMove = (id: string, to: string): { label: string; run: () => void } | null => {
    const one = byId.get(id)
    const from = one && partIn(one, plans[id])
    if (!one || to === from) return null
    if (to === 'iced') return one.closedAt ? null : { label: ACT.ice, run: () => settle(one, 'on ice') }
    if (to === 'someday') return one.closedAt ? null : { label: ACT.someday, run: () => leave(one, plans[id]) }
    if (to !== 'live') return null
    return onIce(one) ? { label: ACT.thaw, run: () => thaw(one) } : one.closedAt ? { label: ACT.reopen, run: () => reopen(one) } : null
  }
  // What carrying a goal does, said once under the list.
  const dragSaid = table ? 'Drag a goal to put the list in your own order.' : 'Drag a goal to order it among the goals of its day, or onto another day to move it there. Hold it on another goal to make a group.'
  // Your own order, and for goals never placed the order every list of goals has (nearest first, then newest): so what
  // is saved is what was on the page, and an Undo, or a group made, moves no goal that was not carried.
  const folding = useFolding('goal', all, (a, b) => own.compare(a.id, b.id) || (a.goalAt ?? '').localeCompare(b.goalAt ?? '') || b.createdAt.localeCompare(a.createdAt), own.order, listed, false, () => letGo.current(), [], () => undefined,
    sectionsOf(listed, today), undefined, { noun: ['goal', 'goals'] }, partOf)
  // The rows in the order they show: the groups first, then the loose goals.
  const drawn = folding.rows ?? listed
  // Table has no groups, so every goal is a row of it: one in a group folded in Cards was missing from it.
  const weekOf = (id: string): number => weekMinutes(plans[id] ?? NO_PLAN)
  const rows = table ? goalsBy(listed, sort, today, own.compare, weekOf) : drawn
  // A row of the Table dragged, or moved with ⌥↑ ⌥↓, is put in your own order. From another sort the order on show is
  // what the move starts from, and the list turns to yours, with Undo, as in Writing.
  const move = (id: string, target: string, after: boolean, quiet = false): void => {
    const was = view
    const turns = underWay.has(id) && sort !== 'manual'
    if (turns) setView({ ...view, sort: 'manual' })
    const whole = byId.has(id) && !underWay.has(id) ? sets.someday : live
    // The groups' own places in Countdown are kept, and so is every other part's order.
    own.move([...new Set([...whole.map((one) => one.id), ...own.order.filter((key) => isGroup(key) || byId.has(key)), ...byId.keys()])], id, target, after, quiet,
      turns ? goalsBy(whole, sort, today, own.compare, weekOf).map((one) => one.id) : undefined, turns ? () => setView(was) : undefined)
  }
  const places = { said: (place: string, id: string) => tabMove(id, place)?.label ?? null, drop: (id: string, place: string) => tabMove(id, place)?.run() }
  // The goals in the order they show, the cards first: what the open goal's arrows step through.
  const atFoot = FOLDED.flatMap(({ id }) => (partOpen(`part:${id}`) ? sets[id] : []))
  const stepped = [...needs, ...rows, ...atFoot]
  // What ↑ ↓ ↵ walk: every row as it is drawn, the parts folded open at the foot too; the cards over Countdown are no rows.
  const walked = table ? stepped : [...rows, ...atFoot]
  // Only the last pick lands: a late answer for the goal before is dropped.
  const asked = useLastAsked()
  // One opened from elsewhere: the part it is folded in opens too, so it is seen in its place.
  const show = (item: Item): void => {
    const part = partIn(item, plans[item.id])
    if (part !== 'live' && item.id === focus) turn(`part:${part}`, true)
  }
  const pick = (id: string): void => {
    const ready = readNow<ItemFull>('goal', id)
    if (ready) return (asked(), setComing(null), show(ready), setOpen(ready))
    if (id !== open?.id) setComing(id)
    asked(readFresh('goal', id, (one) => haligtree.item(one).then(rowOnly)), (found) => {
      setComing(null)
      setOpen(found)
      if (found) show(found)
    })
  }
  const shut = (): void => (asked(), setComing(null), setOpen(null))
  // Another view: a goal open beside the list is put away with the list. Lists and views answer the same switch.
  const turnTo = (to: Look): void => (setLook(to), to === 'list' ? undefined : shut())
  const goalOver = (id: string): void => openOver('goal', id)
  // Opening one is a step Back returns from; the view is kept in it.
  useOpened(open?.id, focus, pick, shut, { shown: stepped.map((one) => one.id), kind: 'item' })
  useKept('tab', look, setLook, 'list', 'step')
  // Read again when anything changes, so a log added from the box shows.
  useEffect(() => {
    // A reload for the one you left, landing after you switch, is dropped.
    let gone = false
    const off = window.api.captures.onChange(() => open && void haligtree.item(open.id).then((found) => void (gone || setOpen(rowOnly(found)))))
    return () => void ((gone = true), off())
  }, [open?.id])
  const [cursor, setCursor] = useListKeys(walked.length, { onOpen: (index) => pick(walked[index].id), opened: walked.findIndex((one) => one.id === (coming ?? open?.id)), onExtend: (from, to) => several.picking.extend(walked[from]?.id, walked[to].id),
    // Esc puts the open one away from the list, as a task's does.
    onEscape: () => void (open && !several.chosen.length && !document.querySelector('[role="menu"], [role="dialog"]') && (chime('fold'), shut())) })
  const go = (type: string, id: string): void => (type === 'goal' ? pick(id) : onOpen?.(type, id))
  // x, ⇧-click and ⌘A pick several, for the queue or the archive together.
  const here = useHere()
  const picks = useRef<string[]>([])
  const chosenAre = (which: 'open' | 'iced'): boolean => picks.current.every((id) => { const one = byId.get(id); return !!one && (which === 'open' ? !one.closedAt : onIce(one)) })
  const several = usePickNotes(walked.map((one) => one.id), cursor, { here, noun: ['goal', 'goals'], tier: 'goal', titleOf: (id) => items.find((one) => one.id === id)?.title,
    put: chosenAre('open') ? { label: 'Put on ice', hint: 'Paused: their countdowns stop', run: iceAll } : chosenAre('iced') ? { label: 'Take off ice', hint: 'Open again, each day moved out by the days it waited', run: thawAll } : undefined })
  picks.current = several.chosen
  // Sent here for one goal: the goal is drawn first and the list beside it
  // the frame after, whole (Page's `apart`), so its words never wait behind the list.
  const sent = !!focus && (coming ?? open?.id) === focus
  const [listFirst] = useState(!focus)
  const listLater = useAfterFirstPaint()
  const listShown = listFirst || listLater
  letGo.current = several.letGo
  const [redate, redating] = useRedate()
  // A row's menu: one builder for one goal and for several picked (the owner, 12 Dec: "the same job written twice, and
  // the copies disagree"): what to do with it, the group lines, picking, the Bin last. With several, the lines that act
  // on all of them say how many (on ice or off it, private); how one ends, Home and its link are for one.
  // Only the goals' own lines: "Stick all goals" is about every goal, so it lives in ⌘K, never here.
  const menuFor = (one: Item): RowItem[] => {
    const ids = actsOn(one.id, several.chosen)
    const these = ids.length > 1 ? ids.flatMap((id) => all.find((each) => each.id === id) ?? []) : [one]
    const secret = these.every((each) => !!each.private)
    return [
      ...(ids.length === 1 ? goalMenu(one, () => (pick(one.id), wantField(one.id, 'name')), redate, undefined, plans[one.id], one.closedAt ? undefined : () => logOn(one.id)) : [
        ...(several.menu(one.id) ?? []),
        privateLine(ids.length, { on: secret, run: () => void privateMany('nuggets', ids, !secret).then(several.letGo) })
      ]),
      'separator',
      ...folding.menu(ids),
      ...several.rowItems(one.id),
      'separator',
      binItem(ids.map((id) => ({ type: 'goal', id })), ids.length > 1 ? several.letGo : undefined)
    ]
  }
  // “log progress” on a row: the goal opens with its log field taking the keys (Logs listens for it).
  const logOn = (id: string): void => {
    pick(id)
    wantGoalLog(id)
  }
  const foldOf = (id: string): React.ReactNode => {
    const points = plans[id]?.checkpoints ?? []
    return points.length > 0 && <Fold what="Checkpoints" n={points.filter((each) => each.reached).length} of={points.length} open={isOpen(id)} onTurn={() => turn(id)} />
  }
  const entryOf = (one: Item): Entry => {
    const plan = plans[one.id] ?? NO_PLAN
    const on = isOpen(one.id)
    return goalEntry(underWay.get(one.id) ?? one, today, () => menuFor(byId.get(one.id) ?? one), logOn, underWay.has(one.id) ? {
      fold: foldOf(one.id),
      under: on ? <div className="mf-goals g-under-row"><PlanTree goal={one.id} plan={plan} today={today} hidden={!!one.private} open={isOpen} onTurn={turn} /></div> : undefined
    } : undefined)
  }
  // In Table, L logs progress on the keyboard's row, as its row's “+ Log” does.
  const logKey = useRef<() => boolean>(() => false)
  logKey.current = () => {
    const one = look === 'list' ? walked[cursor] : undefined
    if (!one || one.closedAt) return false
    chime('open')
    logOn(one.id)
    return true
  }
  // S adds a checkpoint to it, as the “+” in its margin does; → folds its checkpoints open and ← folds them away.
  const adding = useAdding()
  const addKey = useRef<() => boolean>(() => false)
  addKey.current = () => {
    const one = look === 'list' ? walked[cursor] : undefined
    if (!one || !underWay.has(one.id)) return false
    chime('tap')
    turn(one.id, true)
    adding.set(`cp:${one.id}`)
    return true
  }
  const foldKey = useRef<(to: boolean) => boolean>(() => false)
  foldKey.current = (to) => {
    const one = look === 'list' ? walked[cursor] : undefined
    if (!one || !(plans[one.id]?.checkpoints.length) || isOpen(one.id) === to) return false
    chime(to ? 'slide' : 'fold')
    turn(one.id, to)
    return true
  }
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if ((event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') || event.metaKey || event.altKey || event.ctrlKey || event.shiftKey || event.defaultPrevented || !here() || typing()) return
      if (foldKey.current(event.key === 'ArrowRight')) event.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      // 1 to 5: List, Day, Week, Month, Year, as they stand in the switch.
      const nth = !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey && /^[1-5]$/.test(event.key) ? LOOKS[Number(event.key) - 1] : null
      if (nth && !event.defaultPrevented && here() && !typing()) return (event.preventDefault(), chime('tap'), turnTo(nth.id))
      const adds = isKey(event, 'S')
      if (!(isKey(event, 'L') || adds) || event.defaultPrevented || !here() || typing()) return
      if ((event.target as Element | null)?.closest?.('[data-slot="popover-content"], [role="menu"], [role="dialog"]')) return
      if (adds ? addKey.current() : logKey.current()) event.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // ⌥↑ ⌥↓ (or ⌥K ⌥J) move the keyboard's row in the Table, as they move a row in every list.
  const nudge = useRef<(by: number) => void>(() => undefined)
  nudge.current = (by) => {
    const at = rows.findIndex((one) => one.id === walked[cursor]?.id)
    if (!table || at < 0 || !rows[at + by]) return
    move(rows[at].id, rows[at + by].id, by > 0, true)
    setCursor(cursor + by)
  }
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      const by = event.key === 'ArrowUp' || isKey(event, '⌥K') ? -1 : event.key === 'ArrowDown' || isKey(event, '⌥J') ? 1 : 0
      if (!by || !event.altKey || event.metaKey || event.ctrlKey || event.shiftKey || !here() || typing()) return
      event.preventDefault()
      nudge.current(by)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const entries = !listShown ? [] : islanded([{ entries: listed.map(entryOf) }])[0].entries
  const islandFolds = <T extends { bundles: Bundle[] }>(folds: T): T => ({ ...folds, bundles: islanded(folds.bundles) })
  // ⌘G groups the picked goals (or the one under the cursor), ⇧⌘G lets their group go; ⌘K's "Group" too.
  const keyed = useRef<(ungroup: boolean) => void>(() => undefined)
  keyed.current = (ungroup) => {
    const these = several.chosen.length ? several.chosen : walked[cursor] ? [walked[cursor].id] : []
    return ungroup ? folding.ungroup(these) : folding.groupNew(these)
  }
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (!here() || typing() || !isKey(event, '⌘G', '⇧⌘G')) return
      event.preventDefault()
      event.stopPropagation()
      keyed.current(event.shiftKey)
    }
    const onGroup = (event: Event): void => void (here() && keyed.current(!!(event as CustomEvent<boolean>).detail))
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('haligtree:group', onGroup)
    return () => (window.removeEventListener('keydown', onKey, true), window.removeEventListener('haligtree:group', onGroup))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // The views float at the page's foot. In Tasks the foot holds Tasks' own tabs, the page's one tab bar, so there they are
  // chips over the list, where every page's are (the owner, 20 Dec, of two rows of tabs).
  const rowsOf: Rows = { plans, today, open: coming ?? open?.id, cursor: walked[cursor]?.id, chosen: several.chosen, unfolded: partOpen, onTurn: turn,
    onRow: (event, id) => void (several.picking.click(event, id) || (chime('open'), pick(id))), onLog: logOn, menuFor: (id) => menuFor(byId.get(id)!) }
  const lates = live.filter((one) => one.goalAt && one.goalAt < today).length
  const said = [`${num(live.length)} to reach`, placed.won.length ? `${num(placed.won.length)} reached` : ''].filter(Boolean).join(', ')
  const foot = <FoldedGoals {...rowsOf} sets={sets} onMove={several.chosen.length > 1 ? undefined : move} places={places} />
  return (
    // The list and the one open beside it come in together, once both are read (lib/reads-in.tsx).
    <ReadsIn className="contents">
      {/* Sent here for one goal: the page waits for it too, so it opens on the goal beside the list, not on the list alone first;
          the goal never waits for the list, which comes in whole beside it once drawn. */}
      <Page aside={!!open || !!coming} waiting={unloaded(all) || unloaded(own.order) || (!!focus && (coming ?? open?.id) !== focus) || !listShown} apart={sent} title="Goals" search={look === 'list' && !unloaded(all) && all.length > 0 && <ListSearch fold value={typed} onChange={setTyped} onDone={() => undefined} placeholder="Find a goal" />}
        count={several.chosen.length || undefined} unit={several.chosen.length ? ['selected', 'selected'] : ['goal', 'goals']}
        actions={several.bar ?? (look === 'list' && !unloaded(all) && all.length > 0 && <Display view={{ ...view, sort }} onChange={setView} facets={[]} sorts={table ? GOAL_SORTS : []} groups={table ? GOAL_GROUPS : []} count={items.length}
              density={density} onDensity={(next) => setView({ ...view, density: next })} densities={['compact', 'list']} names={{ list: 'Countdown', compact: 'Table' }} also={<CheerRows />} />)}
        main={several.bar ? undefined : <NewButton data-new-goal onClick={() => void startGoal(go)}>New goal</NewButton>}
      >
        {redating}
        {inTasks ? <>
          <TasksTabs mode="taskgoals" onOpen={onOpen} />
          <div data-kind-chips data-chips="tasks-goals" className="list-over"><div className="list-out"><Chips sideways options={LOOKS} on={(id) => id === look} pick={(id) => turnTo(id as Look)} /></div></div>
        </> : !several.bar && <div data-list-tabs className="contents"><FloatingSwitch>
          <TabChips name="goals" float tabs={LOOKS.map((one) => ({ ...one, value: one.id }))} value={look} onChange={turnTo} />
        </FloatingSwitch></div>}
        {look === 'list' && live.length > 0 && <p data-goals-said className="mb-3 px-(--list-ink) text-control text-muted-foreground">{said}{lates > 0 && <>. <b className="font-medium" style={{ color: 'var(--tt-color-text-red)' }}>{num(lates)} {lates === 1 ? 'is' : 'are'} late</b></>}</p>}
        {look !== 'list' ? <GoalSpan view={look} onView={turnTo} goals={all.filter((one) => !one.archivedAt)} onOpen={goalOver} /> : !listShown ? null : <div className="mf-goals g-list list-edge">
        {!items.length && !finding && !unloaded(all) && (
          // Nothing under way, with goals set or none at all: the list as it will look, with a few made-up ones, and "set a
          // goal" live in the line (the owner, 18 Dec: a plain "Nothing counting down" card stood there).
          // The example keeps its own room at the page's edges, as on every page: this list's is taken back off it.
          <div className="-mx-(--list-edge)"><Example acts={[{ label: 'New goal', run: () => void startGoal(go), attrs: { 'data-goals-try': '' } }]} tryIt={<><strong>set a goal: something you want to reach.</strong> Its checkpoints are what would show you are on the way, and what you do for it every week goes into Tasks.{freshAway.goals > 0 && ' Yours from before are under “On ice”, nothing lost: take any off it there.'}</>}>
            <GoalTable {...rowsOf} plans={EXAMPLE.plans} needs={[]} rest={EXAMPLE.goals.map((one) => aimed(one, EXAMPLE.plans[one.id]))} open={undefined} cursor={undefined} chosen={[]} sort="day" onSort={() => undefined} places={NOWHERE} menuFor={() => []} />
          </Example></div>
        )}
        {items.length > 0 && table && <GoalTable {...rowsOf} needs={needs} rest={rows} sort={sort} onSort={(next) => setView({ ...view, sort: next })} onMove={several.chosen.length > 1 ? undefined : move} places={places} />}
        {items.length > 0 && !table && (
          <div data-goals-column>
          {needs.length > 0 && (
            <section data-need-you aria-label="Needs you now" className="@container/needs mb-1">
              {/* Two cards a row only when this list itself is wide enough: in the list column beside an open goal, one a row
                  (the owner, 27 Nov: the page's width put two in a narrow column, a letter a line). */}
              {/* In the ink and the body's size, as Stats' heads are: in small grey it read as a caption to the two goals the
                  page is for (3 Dec). The list under the cards takes the same head. */}
              <h3 className={GOALS_HEAD}>Needs you now</h3>
              <div className={`grid gap-3 ${needs.length > 1 ? '@[34rem]/needs:grid-cols-2' : ''}`}>
                {needs.map((one) => {
                  const entry = entryOf(one)
                  return <NeedCard key={one.id} item={one} today={today} quiet={one !== needs[0]} open={(coming ?? open?.id) === one.id} onPick={pick} onLog={logOn} menu={menuFor(byId.get(one.id)!)}
                    extra={(plans[one.id]?.checkpoints.length ?? 0) > 0 && <div className="text-body" onClick={(event) => event.stopPropagation()}>{foldOf(one.id)}{entry.under}</div>} />
                })}
              </div>
            </section>
          )}
          {listed.length > 0 && <>
          {needs.length > 0 && <h3 data-goals-rest className={`mt-6 ${GOALS_HEAD}`}>Your other goals</h3>}
          <NoteList groups={[['', entries]]} density="list" table="nuggets" selected={coming ?? open?.id} cursor={cursor < rows.length ? cursor : -1} onCursor={setCursor} onPick={pick} chosen={several.chosen} picking={several.picking} className="mb-2"
            folds={folding.rows ? { ...islandFolds(folding.folds(entryOf)), picked: several.chosen, days: false, onNewNote: pick,
              parts: { of: partOf, take: takes, drop: toDay }, places,
              } : undefined} />
          </>}
          </div>
        )}
        {finding && !items.length && !atFoot.length && <p className="text-control text-muted-foreground">No goal is called “{typed.trim()}”</p>}
        {foot}
        {/* What carrying a goal does, said once at the list's foot in the app's quiet line, never over the goals. */}
        <OnceHint name={`goals-drag-${table ? 'table' : 'open'}`} said={dragSaid} after="goals" when={listed.length > 1} plain />
        </div>}
      </Page>
      {/* In a window of its own, its place here says so (GoalDetail's own Apart), and it is read again on every change. */}
      {coming && coming !== open?.id ? <NoteComing id={coming} title={all.find((one) => one.id === coming)?.title} /> : open && <BesideContext.Provider value={{ close: shut }}><GoalDetail key={open.id} item={open}
        top={<ReadsIn apart reading={unloaded(all)} className="contents" data-apart="stepper"><Stepper at={stepped.findIndex((one) => one.id === open.id)} total={stepped.length} onStep={(to) => pick(stepped[to].id)} /></ReadsIn>} /></BesideContext.Provider>}
    </ReadsIn>
  )
}

/** A checkpoint whose day has gone by: reached, or a new day for it. Never a failure. */
function PointAnswer({ goal, point }: { goal: string; point: Checkpoint }): React.JSX.Element {
  const [redate, redating] = useRedatePoint(goal)
  const plan = usePlans()[goal] ?? NO_PLAN
  return (
    <span className="flex gap-1.5" {...HELD} onClick={(event) => event.stopPropagation()}>
      <Button variant="outline" size="sm" onClick={() => reachPoint(goal, plan, point)}>Yes, I did</Button>
      <Button variant="outline" size="sm" onClick={(event) => redate(point, event.currentTarget.getBoundingClientRect())}>Give it a new day</Button>
      {redating}
    </span>
  )
}

/** The three answers once the day has passed, as small buttons. */
export function Answers({ item, small = false, onPick }: { item: { id: string; goalAt?: string | null }; small?: boolean; /** In place of settling it here: a window that says the answer its own way. */ onPick?: (how: 'made it' | 'missed' | 'let go') => void }): React.JSX.Element {
  const size = small ? 'h-6 rounded-float px-2 text-xs' : 'h-8 rounded-md px-3 text-control'
  const quiet = `inline-flex items-center text-muted-foreground transition-colors hover:bg-foreground/[0.07] hover:text-foreground ${size}`
  const pick = (how: 'made it' | 'missed' | 'let go'): void => (onPick ? onPick(how) : settle(item, how))
  // Its day passed and not there yet: a week more, the goal's “+10 min”, with Undo.
  const more = (): void => {
    const target = dayKey(startOfDay(7))
    void haligtree.goalDates(item.id, { target }).then((ok) => {
      if (!ok) return chime('nope')
      chime('more')
      toast(`A week more: now for ${dayMonth(`${target}T12:00`)}`, item.goalAt ? () => void haligtree.goalDates(item.id, { target: item.goalAt! }) : undefined)
    })
  }
  return (
    // Each answer whole on its line: in a narrow card they wrap as chips, never inside one.
    <span {...HELD} className="flex max-w-full shrink-0 flex-wrap items-center gap-1 whitespace-nowrap">
      <button type="button" onClick={() => pick('made it')}
        // On a goal's own page it is the page's one filled button; small, on a card or a row, the page's main button is
        // elsewhere, so it is the quiet box.
        className={`flex items-center gap-1.5 border font-medium transition-transform duration-150 motion-safe:hover:scale-[1.03] active:scale-[0.97] ${small ? 'border-foreground/15 text-foreground hover:bg-foreground/[0.07]' : 'border-transparent bg-primary text-primary-foreground'} ${size}`}>
        <Check className="size-3.5" /> Made it
      </button>
      <button type="button" onClick={() => pick('missed')} className={quiet}>{ACT.missed}</button>
      <HoldButton variant={null} done={GIVE_UP.done} onHold={() => pick('let go')} className={quiet}>{GIVE_UP.say}</HoldButton>
      <button type="button" data-goal-more title="Not yet: give it seven more days" onClick={more} className={quiet}>
        A week more
      </button>
    </span>
  )
}

/**
 * An open goal: the band with its name and how far along, why it matters,
 * the road (a dot a day), then the logs, newest first. Down the right, its
 * dates, the beacon and the ways it can end.
 */
export function GoalDetail({ item, top }: { item: ItemFull; top?: React.ReactNode }): React.JSX.Element {
  // Read here, so its "…" menu knows whether its sessions are on the Calendar.
  useCalendars()
  const today = useToday()
  const settings = useLive(haligtree.settings, null as Settings | null)
  useHomeGoals(settings)
  // A someday goal: no day, so no countdown, no road and nothing warming; its own colour, calm.
  const dateless = someday(item)
  const target = item.goalAt ?? today
  const from = item.goalFrom ?? dayKey(item.createdAt)
  const left = daysLeft(target, today)
  const logs = [...item.glosses].reverse()
  const [picked, setPicked] = useState<Dot | null>(null)
  // Its checkpoints, their steps and its practices.
  const plan = usePlans()[item.id] ?? NO_PLAN
  const waits = isSomeday(item, plan)
  // The tasks that are steps toward it, on the road.
  const steps = useLive(() => haligtree.goalSteps(item.id), [] as Step[], [item.id])
  // What those steps came to (done, thoughts in their Logs, focus sessions), read from the tasks: its logs too, on the
  // road's days and in the log under it (the owner, 6 Dec: "task updates are also goal logs").
  const trail = useLive(() => haligtree.goalTrail(item.id), [] as GoalTrail[], [item.id])
  // A practice kept is a square on “Days” and a dot in “Every week”, never a line of the Log: kept daily, 147 lines of “Step
  // done” stood over the few that say how it goes. Words written on one, and its focus sessions, are still listed.
  const worked = trail.filter((one) => one.kind !== 'done' || !plan.practices.some((practice) => practice.id === one.taskId))
  const lit = useMemo(() => (trail.length ? { ...item, glosses: [...item.glosses, ...trail.map(trailGloss)].sort((a, b) => a.createdAt.localeCompare(b.createdAt)) } : item), [item, trail])
  const why = useRef<PlainHandle>(null)
  const name = useRef<PlainHandle>(null)
  // “Rename”: the caret in its name, the whole of it picked, so typing says the new one.
  useWanted(item.id, 'name', () => (name.current?.focus(), name.current?.setSelectionRange(0, item.title.length)))
  const [redate, redating] = useRedate()
  // Its own page to write on, under the one line of why (the owner, 20 Dec: "is there a reason goals have no note
  // section?", a recruiter's email to keep with a salary goal): the body a task's page has, saved as every editor of
  // writing is, so another window's words are never written over; written elsewhere meanwhile, it is read again.
  const [restored, setRestored] = useState<{ body: unknown; rev: number } | null>(null)
  const reread = (id: string): void => void readAgain(haligtree.item(id), (fresh) => setRestored((was) => ({ body: fresh ? fresh.body : (was ? was.body : item.body), rev: (was?.rev ?? 0) + 1 })))
  const words = useSameWords('nuggets', item.id, restored ? restored.body : item.body, (id, typed, wordsBase) => haligtree.saveItem(id, { words: typed, wordsBase }), reread)
  const setDay = (day: string | null): void => giveDay(item, day, from)
  const moveDates = (dates: { target?: string; from?: string }): void => {
    const was = { target, from }
    void haligtree.goalDates(item.id, dates).then(() => {
      chime('tap')
      quietly(() => void haligtree.goalDates(item.id, was))
    })
  }
  const lastLog = [logs[0]?.createdAt, worked[0]?.at].filter(Boolean).sort().pop()
  const iced = onIce(item)
  // The kind, small over the name: a goal, a someday goal, on ice, ended. Its words alone: the icon stands beside the name.
  const label = iced ? (waits ? 'Someday goal, on ice' : 'Goal, on ice') : item.closedAt ? (dateless ? (item.closedHow === 'made it' ? 'Someday goal, crossed off' : 'Someday goal, ended') : 'Goal, ended') : waits ? 'Someday goal' : 'Goal'
  // How far along it is, by its checkpoints: beside its day, as its row in the list says it.
  const along = plan.checkpoints.length > 0 && `${num(plan.checkpoints.filter((one) => one.reached).length)} of ${plural(plan.checkpoints.length, 'checkpoint')}`
  // The date line: the day it is for and when it was set; paused or ended, since when, said first.
  const meta = (dateless
    ? [item.closedAt ? settledSaid(item) : waits ? `Added ${monthYear(item.createdAt)}` : `Started ${dayMonth(`${from}T12:00`, 'always')}, no day yet`, along, logsSaid(logs.length), ...(lastLog ? [`last log ${ago(lastLog)}`] : [])]
    : item.closedAt
      ? [settledSaid(item), `for ${dayMonth(`${target}T12:00`, 'always')}`, along, logsSaid(logs.length)]
      // The day it is for, said here and changed here, dashed under as every place to write is (the owner, 20 Dec: "how
      // do i update the date of a goal?"). The day it was set is the panel's “Started”.
      : [<DatePicker key="day" value={`${target}T12:00`} onChange={(iso) => iso && dayKey(iso) !== target && moveDates({ target: dayKey(iso) })} suggest={['in 1 month', 'in 3 months', 'in 1 year']}
          className="inline-flex rounded-none px-0 py-0 font-medium text-foreground underline decoration-foreground/35 decoration-dashed underline-offset-4 transition-colors hover:bg-transparent hover:decoration-foreground/70">
          <span data-goal-for>For {dayMonth(`${target}T12:00`, 'always')}</span>
        </DatePicker>, along, ...(lastLog ? [`last log ${ago(lastLog)}`] : [])]
  ).filter(Boolean)
  // Reached, on ice or over: its plan is read, not added to.
  const won = item.closedHow === 'made it' && !!item.closedAt
  const of = { goal: item.id, plan, today, hidden: !!item.private, still: !!item.closedAt }
  // Wherever its page is drawn (Goals, over the page, quick capture, a window), while another window holds it its
  // place here says so, never a second page to write in (lib/apart.tsx), as a note's does.
  return (
    <Apart type="goal" id={item.id} title={item.title} hidden={!!item.private}>
    <div data-open={item.id} data-iced={iced || undefined} className="note-pane flex min-w-0 flex-[1.4] flex-col overflow-y-auto @[40rem]/page:flex-row @[40rem]/page:overflow-visible @[56rem]/page:border-l [&>*:first-child]:min-h-[16rem] [&>*:first-child]:shrink-0 @[40rem]/page:[&>*:first-child]:min-h-0 @[40rem]/page:[&>*:first-child]:shrink">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col pt-3">
        {redating}
        <OpenHead left={top} name={item.title} menu={() => [...goalMenu(item, () => wantField(item.id, 'name'), redate), 'separator', sessionsOnCalendar(item), binItem([{ type: 'goal', id: item.id }])]} className="page-column px-5 @[44rem]/note:px-8" />
        <OpenWords>
        <CollectionHeader
          label={label}
          meta={meta}
          // The page's one clear action for its kind, when it has one: a someday goal is given a day, an iced one taken off ice.
          actions={(dateless && !item.closedAt) || iced ? <>
            {dateless && !item.closedAt && (
              <DatePicker value={null} onChange={(iso) => iso && setDay(dayKey(iso))} suggest={['in 1 month', 'in 3 months', 'in 1 year']}
                className={`${PRIMARY} bg-primary! text-primary-foreground! hover:bg-primary/85!`}>
                <span data-give-day className="contents"><CalendarPlus className="size-4 shrink-0" />Give it a day</span>
              </DatePicker>
            )}
            {iced && <button type="button" data-take-off-ice onClick={() => thaw(item)} className={`${PRIMARY} bg-primary text-primary-foreground hover:bg-primary/85`}><Snowflake className="size-4 shrink-0" />Take off ice</button>}
          </> : null}
          face={<FaceButton item={item} />}
          title={
            <PlainField
              line
              label="The goal"
              // Pointed at, it says it is a place to write with the app's dashed line under its words; “Rename” in its menu comes here too.
              className="block w-fit max-w-full min-w-[8rem] border-b border-dashed border-transparent text-pretty transition-colors hover:border-foreground/30"
              style={iced ? { color: ICE } : undefined}
              handle={name}
              data-goal-name
              value={item.title === 'Untitled' ? '' : item.title}
              placeholder="What are you working toward?"
              onSave={(title) => void (title && title !== item.title && haligtree.saveItem(item.id, { title }).then(() => chime('noted')))}
            />}
        />
        {/* One column under the name, on its left edge (the header's own gutters): why, the road, then the log field first under it, then the logs. */}
        <div data-goal-body className="mf-goals page-column flex w-full flex-col gap-4 px-5 pb-16 @[44rem]/note:px-8"><AddingHere>
          <PlainField
            data-goal-why
            value={item.why ?? ''}
            placeholder="Why it matters…"
            label="Why it matters"
            onKey={(event) => {
              if (event.key !== 'Enter' || event.shiftKey) return
              event.preventDefault()
              why.current?.blur()
            }}
            handle={why}
            onSave={(text) => void haligtree.saveItem(item.id, { why: text || null }).then(() => chime('noted'))}
            className="mf-ruled private-text block w-full text-body leading-relaxed text-foreground/85"
          />
          <div data-goal-words className="[&_.tiptap.ProseMirror.haligtree-editor]:![--mf-padding:0.25rem_0_0.5rem_0]">
            <HaligtreeEditor
              key={restored?.rev ?? 0}
              // A goal's own words, not a note: no line numbers, as a task's description.
              kind="description"
              toolbar={{ fixed: false }}
              placeholder="Notes…"
              documentId={`goal-${item.id}`}
              defaultContent={((restored ? restored.body : item.body) as JSONContent | string | null) ?? ''}
              onReady={words.ready}
              onChange={(body, editor) => words.save(body, editor)}
            />
          </div>
          {!dateless && !item.closedAt && left < 0 && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-accent/25 px-4 py-3">
              <span className="mr-auto min-w-0">
                <span className="block font-medium">Did you make it?</span>
                <span className="block text-body text-foreground">{dayName(`${target}T12:00`)} has passed. Say how it went, and <strong className="font-semibold">it moves to Ended</strong>.</span>
              </span>
              <Answers item={item} />
            </div>
          )}
          {waits && !item.closedAt && (
            // No road and no days: the one step its label and its log do not already say (13 Dec: "someday" and "log each
            // step" were said again here, over a log saying "No steps yet").
            <p data-someday-said className="text-control leading-snug text-foreground">
              When it draws near, “Give it a day” and it counts down under “Goals”.
            </p>
          )}
          <div className="g-parts">
            {(item.goalDone || !of.still) && (
              <Part what="done" title="Done when">
                <Told what="done" when={!of.still} />
                <DoneWhen item={item} still={of.still} />
              </Part>
            )}
            {(plan.checkpoints.length > 0 || !of.still) && (
              <Part what="points" title="Checkpoints">
                <Told what="points" when={!of.still} after="done" />
                <Points {...of} />
                {!of.still && allReached(plan) && <AllReached item={item} />}
              </Part>
            )}
            {(practisedIn(plan).length > 0 || !of.still) && (
              <Part what="weekly" title="Every week">
                <Told what="weekly" when={!of.still} after="points" />
                <Weekly {...of} won={won} />
              </Part>
            )}
            {!dateless && <Part title="Days"><RoadCard item={lit} from={from} target={target} today={today} picked={picked} onPick={setPicked} steps={steps} /></Part>}
            {dateless && won && <CrossedOff id={item.id} day={item.closedAt!} />}
            <div className="g-beside" data-alone={of.still || undefined}>
              <Part what="log" title={<>Log{logs.length + worked.length > 0 && <Rolling text={logs.length + worked.length} className="ml-1.5 font-normal tabular-nums" />}</>}>
                <Told what="log" when={!of.still} after="tasks" />
                <Logs item={item} plan={plan} trail={worked} picked={picked} onClear={() => setPicked(null)} />
              </Part>
              {!of.still && (
                <Part what="tasks" title="Tasks">
                  <Told what="tasks" after="weekly" />
                  <GoalTasks {...of} item={item} />
                </Part>
              )}
            </div>
            {!of.still && (
              <Part what="off" title="Put it away">
                <PutAway name={item.title} onIce={() => settle(item, 'on ice')} onGiveUp={(why) => settle(item, 'let go', why)}
                  onSomeday={waits ? undefined : () => leave(item, plan)} />
              </Part>
            )}
          </div>
          </AddingHere>
        </div>
        </OpenWords>
      </div>

      <Props>
        <Island compact title="Goal">
          {/* A someday goal is given its day by the page's own filled “Give it a day”: no second one here, only its colour. */}
          {!dateless && (<>
            {/* The day it started; the day it is for is said, and changed, under its name. */}
            <DatePicker value={`${from}T12:00`} onChange={(iso) => iso && dayKey(iso) !== from && moveDates({ from: dayKey(iso) })}>
              <CalendarDays className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <span data-goal-started className="truncate"><span className="text-muted-foreground">Started</span> <span className="text-foreground">{dayMonth(`${from}T12:00`, 'always')}</span></span>
            </DatePicker>
          </>)}
          <GoalColor item={item} />
        </Island>
        {/* Where it goes: how it ends, or that it waits, in the words of its menu. What a goal keeper comes to the page for,
            so near the top. On ice, the page's own filled “Take off ice” is the one way back. */}
        {!iced && <Island compact title="Where it goes">
          {/* On ice, for someday and given up are at the page's foot (“Put it away”). */}
          {endings(item).map((one) => one && one !== 'separator' && one.label !== ACT.giveUp && one.label !== ACT.ice && (
            <Prop key={one.label} icon={ICON(one.label)} onClick={one.run} tip={one.hint}>{one.label}</Prop>
          ))}
          {/* Goals pause on ice instead; only one archived before keeps a way back. */}
          {item.archivedAt && (
            <Prop icon={ICON('Bring back')} active onClick={bringBackLine('nuggets', item.id, item.private ? '' : item.title).run} tip="Back where it came from">Bring back</Prop>
          )}
        </Island>}
        {/* Where it shows, and whether its name does. A someday goal has no countdown to keep in sight: only its name. */}
        <Island compact title="Where it shows">
          {!item.closedAt && !dateless && <>
            <BeaconPick item={item} />
            <Prop icon={ICON(ACT.home(onHome(item)))} active={onHome(item)} onClick={() => setOnHome(item, !onHome(item))} tip={onHome(item) ? 'Shown at the top of Home' : 'Home then shows only the goals you choose, in the order you chose them'}>
              <span data-goal-home={onHome(item) ? 'on' : 'off'}>{ACT.home(onHome(item))}</span>
            </Prop>
          </>}
          <Prop icon={ICON(ACT.secret(!!item.private))} active={!!item.private} onClick={() => void haligtree.setPrivate('nuggets', item.id, !item.private)}
            tip={item.private ? 'Its name is hidden on the desktop, in the menu bar and on Home' : 'Hide its name on the desktop, in the menu bar and on Home'}>
            {ACT.secret(!!item.private)}
          </Prop>
        </Island>
      </Props>
    </div>
    </Apart>
  )
}

/** A part of a goal's page: its name at the left, what it holds beside it. */
const Part = ({ what, title, children }: { what?: What; title: React.ReactNode; children: React.ReactNode }): React.JSX.Element => (
  <section className="g-part" data-goal-part={what}><PartHead what={what} title={title} /><div className="min-w-0">{children}</div></section>
)
/** Its icon before its name, pressed to change it. */
function FaceButton({ item }: { item: Item }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  return (
    <Popover open={open} onOpenChange={(to) => (chime(to ? 'open' : 'fold'), setOpen(to))}>
      <Tip label="Its icon and colour"><PopoverTrigger asChild><button type="button" data-goal-icon aria-label="Its icon and colour" className="mf-goals g-facebtn"><GoalFace icon={item.goalIcon} large /></button></PopoverTrigger></Tip>
      <GoalLook item={item} onDone={() => setOpen(false)} />
    </Popover>
  )
}
/** What will be true on the day it is reached, in its own words. */
function DoneWhen({ item, still }: { item: Item; still: boolean }): React.JSX.Element {
  const [now, setNow] = useState<string | null>(null)
  if (still) return <p className="text-body private-text">{item.goalDone}</p>
  return (
    <HintOver what="done" empty={!(now ?? item.goalDone)}>
      <PlainField data-goal-done label="Done when" placeholder="" value={item.goalDone ?? ''} onChange={setNow} className="private-text block w-full text-body"
        onSave={(done) => done !== (item.goalDone ?? '') && (chime('noted'), void changePlan(item.id, 'setGoal', [{ done }]))} />
    </HintOver>
  )
}
/** Every checkpoint reached: asked, never taken for granted, whether the goal is too. */
function AllReached({ item }: { item: Item }): React.JSX.Element {
  const adding = useAdding()
  return (
    <p className="g-odd mt-4" data-goal-all-reached>
      <span><b>Every checkpoint is reached.</b> Is it done?</span>
      <button type="button" className="g-go" onClick={() => settle(item, 'made it')}>Made it</button>
      <button type="button" className="g-go" onClick={() => (chime('tap'), adding.set(`cp:${item.id}`))}>Add the next checkpoint</button>
    </p>
  )
}

/**
 * A someday goal made: crossed off the life list, with an ink stamp set a
 * little askew, as the welcome's seal is pressed. Pressed once, with its
 * thud, when it was just crossed off here; already there every visit after.
 */
function CrossedOff({ id, day }: { id: string; day: string }): React.JSX.Element {
  const [fresh] = useState(() => !still() && crossing === id && Date.now() - new Date(day).getTime() < 10_000)
  useEffect(() => void (crossing = null), [])
  // The library stamp's oxblood on paper; green would be a badge, this is ink.
  const ink = 'var(--goal-stamp)'
  return (
    <motion.div data-crossed-off aria-label={`Crossed off on ${dayMonth(day)}`} role="img"
      className="pointer-events-none mx-auto mt-5 flex w-fit flex-col items-center rounded-md border-[3px] px-5 py-2 text-center mix-blend-multiply [--goal-stamp:#8c2a1e] dark:mix-blend-normal dark:[--goal-stamp:#d9705e]"
      style={{ borderColor: ink, color: ink, fontFamily: '"Fraunces Variable", Georgia, serif' }}
      initial={fresh ? { opacity: 0, scale: 1.32, rotate: -12 } : false}
      animate={fresh ? { opacity: [0, 0.95, 0.88], scale: [1.32, 0.97, 1], rotate: -6 } : { opacity: 0.88, scale: 1, rotate: -6 }}
      transition={fresh ? { duration: 0.34, times: [0, 0.62, 1], ease: ['easeInOut', 'easeInOut'], delay: 0.25 } : { duration: 0 }}
      onAnimationComplete={() => fresh && stamp()}>
      <span className="text-[1.35rem] leading-none font-semibold tracking-[0.12em]">CROSSED OFF</span>
      <span className="mt-1 text-[0.8rem] tracking-[0.2em] tabular-nums">{dayMonth(day, 'always').toUpperCase()}</span>
    </motion.div>
  )
}

const BEACONS: { id: Beacon; label: string; hint: string }[] = [
  { id: 'always', label: 'Always', hint: 'On every Space' }, { id: 'sometimes', label: 'Now and then', hint: 'Out a few times a day' }, { id: 'off', label: 'Off', hint: 'The menu bar and Home still show it' }
]
/** A goal kept on screen, or not, with Undo: from its page and from its menu. */
const setBeacon = (item: Pick<Item, 'id' | 'beacon'>, mode: Beacon): void => {
  const was = item.beacon
  if (mode === (was ?? 'off')) return
  chime(mode === 'off' ? 'unstick' : 'stick')
  void haligtree.setBeacon(item.id, mode).then(() =>
    toast(mode === 'always' ? 'On screen, on every Space' : mode === 'sometimes' ? 'On screen now and then: it comes out a few times a day' : 'Off screen: the menu bar and Home still show it',
      () => void haligtree.setBeacon(item.id, was)))
}
/** Whether a goal is kept on screen (its beacon): always, now and then, or off (to start), with what that means under it. */
function BeaconPick({ item }: { item: Pick<Item, 'id' | 'beacon'> }): React.JSX.Element {
  const beacon: Beacon = item.beacon ?? 'off'
  return (
    <div data-goal-beacon className="flex flex-col gap-1.5 px-2 py-1.5">
      <span className="text-control">Keep this goal on screen</span>
      <Chips options={BEACONS.map(({ id, label }) => ({ id, label }))} on={(id) => id === beacon} pick={(id) => setBeacon(item, id as Beacon)} />
      <span className="text-meta leading-snug text-muted-foreground">
        {beacon === 'always' ? 'On every Space, whenever sticky notes are out. Three goals stand alone at the screen’s edge; more share one ring under them.' : beacon === 'sometimes' ? 'Out a few times a day, then tucked away. In the last week it stays.' : 'The menu bar and Home still show it.'}
      </span>
    </div>
  )
}

const goalColor = (item: Pick<Item, 'goalColor'>): string => item.goalColor ?? GOAL_COLORS[0]
/** A goal's colour, what its items wear where goals are shown together. Undoable. */
const pickColor = (item: Pick<Item, 'id' | 'goalColor'>, color: string): void => {
  const was = goalColor(item)
  if (color === was) return
  chime('tap')
  void undoably(haligtree.setGoalColor(item.id, color), () => void haligtree.setGoalColor(item.id, was))
}
/** The same, in the page's panel. */
const GoalColor = ({ item }: { item: Item }): React.JSX.Element => (
  <div data-goal-color className="flex flex-col gap-1.5 px-2 py-1.5">
    <span className="text-control">Its colour</span>
    <Colours colors={GOAL_COLORS} color={goalColor(item)} onPick={(color) => pickColor(item, color)} />
  </div>
)

/** How many logs each day has, by "2026-10-07". */
const logDays = (logs: Gloss[]): Map<string, Gloss[]> => {
  const days = new Map<string, Gloss[]>()
  for (const log of logs) {
    const day = dayKey(log.createdAt)
    const list = days.get(day)
    if (list) list.push(log)
    else days.set(day, [log])
  }
  return days
}
/** A dot's logs: its day's, or each day's of its week, looked up a day at a time rather than through every day logged. */
const logsIn = (days: Map<string, Gloss[]>, dot: Dot): Gloss[] => {
  if (dot.day === dot.last) return days.get(dot.day) ?? []
  const out: Gloss[] = []
  for (let at = noon(dot.day), day = dot.day; day <= dot.last; at = at.add(1, 'day'), day = dayKey(at.toDate())) out.push(...(days.get(day) ?? []))
  return out
}

/** A task that is a step toward a goal (`goal:steps`). */
type Step = { id: string; title: string; status: 'open' | 'done'; dueAt: string | null; spanEnd: string | null }

/** What a road needs to draw itself, on the page or on the beacon. */
type RoadProps = {
  /** The goal whose road it is: only the days marked for it show on it. */
  goal: string
  from: string
  target: string
  today: string
  logs: Gloss[]
  picked?: Dot | null
  onPick?: (dot: Dot | null) => void
  compact?: boolean
}

/**
 * The road from the day a goal was set to its day, on the shared heatmap: the
 * desktop card's (Field). The goal's page draws its own, with its number, its
 * key and its names (RoadCard).
 */
export function Journey(props: RoadProps): React.JSX.Element {
  return <Field {...props} />
}

/** The milestones on a road (the same ones that celebrate) and the days marked for this goal. */
function useMarks(goal: string, from: string, target: string): { milestoneIn: (dot: Dot) => string | undefined; milestoneDay: (dot: Dot) => string | undefined; markIn: (dot: Dot) => Milestone | undefined; marksIn: (dot: Dot) => Milestone[] } {
  const shiftDay = (day: string, by: number): string => { const at = new Date(`${day}T12:00`); at.setDate(at.getDate() + by); return dayKey(at.toISOString()) }
  const span = Math.round((new Date(`${target}T12:00`).getTime() - new Date(`${from}T12:00`).getTime()) / 86_400_000)
  // After the day it was set: a goal thirty days long began “a month to go”, a name on its first square that said nothing.
  const marks = [[shiftDay(from, Math.round(span / 2)), 'halfway'], [shiftDay(target, -30), 'a month to go'], [shiftDay(target, -7), 'a week to go']].filter(([day]) => day > from)
  // Days marked for this goal on the road (an exam, a launch): a ring in their colour.
  // A day marked for something else, or for another goal, is not this goal's and stays off its road.
  const marked = useMilestones(from, target).filter((one) => markOf(one) === goal)
  const marksIn = (dot: Dot): Milestone[] => marked.filter((one) => one.day >= dot.day && one.day <= dot.last)
  return {
    milestoneIn: (dot) => marks.find(([day]) => day >= dot.day && day <= dot.last)?.[1],
    // Its own day, not its dot's: on a road of weeks a dot is a week, and the key names the day itself.
    milestoneDay: (dot) => marks.find(([day]) => day >= dot.day && day <= dot.last)?.[0],
    markIn: (dot) => marksIn(dot)[0],
    marksIn
  }
}

/** A road's square pointed at: its day, what it marks, and its last log or how far off it is. */
function roadSaid(dot: Dot, today: string, days: Map<string, Gloss[]>, milestone: string | undefined, mark: Milestone | undefined): { primary: string; secondary: string } {
  const shown = logsIn(days, dot)
  const when = dot.day === dot.last ? dayName(`${dot.day}T12:00`) : `${dayMonth(`${dot.day}T12:00`)} to ${dayMonth(`${dot.last}T12:00`)}`
  const what = dot.today ? ' · today' : dot.target ? ' · the day' : milestone ? ` · ${milestone}` : ''
  return {
    primary: `${when}${what}${mark ? ` · ${mark.icon ? `${mark.icon} ` : ''}${mark.title}` : ''}`,
    // One line: the tip stands on one line, so the log is cut sooner than a wrapped one would be.
    secondary: shown.length ? `${logsSaid(shown.length)}: ${clip(shown[shown.length - 1].body.replace(/\s+/g, ' '), 56)}` : dot.past || dot.today ? 'No log' : leftSaid(daysLeft(dot.day, today)).toLowerCase()
  }
}

/** Up to a month, a road is one line of days, where that line fits its room; else a column a week, Monday at the top. */
const ONE_LINE = 31
/** A road of days drawn as one line: a month at most, and only where every square fits the line, never split into rows. */
const oneLine = (road: RoadShape, room: number): boolean => road.by === 'day' && road.dots.length <= ONE_LINE && heatFits(room, false) >= road.dots.length

/**
 * Every marked day on a road, in road order, each once: the milestones, the goal's own days, its steps (at their first
 * day), the day itself. `day` is the square it marks, `on` the day it names (a week's square names the day inside it).
 * `counted`: a milestone the app counts out, not one the person marked. It is ringed only where its name fits under the
 * road, so no ring stands there unexplained (the owner, 20 Dec: "this page is not clear", odd rings on the squares).
 */
type RoadMark = { day: string; on: string; word: string; ink: string; counted?: boolean }
function roadMarks(road: RoadShape, target: string, marks: ReturnType<typeof useMarks>, lit: string, steps: Step[] = []): RoadMark[] {
  const weeks = road.by === 'week'
  return road.dots.flatMap((dot) => {
    const out: RoadMark[] = []
    const milestone = marks.milestoneIn(dot)
    // A road of weeks has no room for "a month to go" and "a week to go" beside the day itself: they come with the days, within a year.
    const near = weeks && daysBetween(marks.milestoneDay(dot) ?? dot.day, target) < 45
    if (milestone && !dot.target && !near) out.push({ day: dot.day, on: marks.milestoneDay(dot) ?? dot.day, word: milestone[0].toUpperCase() + milestone.slice(1), ink: 'var(--muted-foreground)', counted: true })
    for (const one of marks.marksIn(dot)) out.push({ day: dot.day, on: one.day, word: clip(one.title, 28), ink: inkOf(one) })
    for (const one of steps) {
      const first = one.dueAt ? dayKey(one.dueAt) : null
      if (first && first >= dot.day && first <= dot.last && !dot.target) out.push({ day: dot.day, on: first, word: clip(taskName(one.title).text, 28), ink: lit })
    }
    return out
  })
}

/**
 * A goal's road on the shared heatmap (activity-heatmap.tsx), one family with every other year of days in the app: a
 * square a day (a week, more than a year off), logged days lit in the goal's colour by how many logs, days still to
 * come hollow, today and the day itself ringed in the accent, its marked days in theirs. Pointed at, a square says its
 * day and its logs; clicked, the logs below show only that day.
 */
function RoadHeat({ road, today, days, ink, rings, said, picked, onPick, names, room, compact }: {
  road: RoadShape; today: string; days: Map<string, Gloss[]>; ink: string
  /** A square's ring, by its first day. */
  rings: Map<string, string>
  said: (dot: Dot) => { primary: string; secondary: string }
  picked?: Dot | null; onPick?: (dot: Dot | null) => void
  names?: ComponentProps<typeof ActivityHeatmap>['names']
  room: number
  /** The desktop card: no key, no names under it. */
  compact?: boolean
}): React.JSX.Element {
  const line = oneLine(road, room)
  const spots = useMemo(() => road.dots.map((dot, index) => ({ day: dot.day, last: dot.last, col: line ? index : dot.col, row: line ? 0 : dot.row, ahead: !dot.past && !dot.today })), [road, line])
  const byDay = useMemo(() => new Map(road.dots.map((dot) => [dot.day, dot])), [road])
  const amount = useMemo(() => Object.fromEntries([...days].map(([day, logs]) => [day, logs.length])), [days])
  const first = road.dots[0]
  const end = road.dots[road.dots.length - 1]
  return (
    <ActivityHeatmap amount={amount} unit={['log', 'logs']} each={road.by === 'week' ? ['week', 'weeks'] : ['day', 'days']}
      label={`The road, ${dayMonth(`${first.day}T12:00`)} to ${dayMonth(`${end.last}T12:00`)}, a square a ${road.by}: ${num(road.dots.filter((dot) => dot.past).length)} of ${num(road.dots.length)} gone`}
      spots={spots} today={today} ink={ink} ring={(spot) => rings.get(spot.day)} tip={(spot) => said(byDay.get(spot.day)!)}
      picked={picked?.day ?? null} onPick={onPick && ((spot) => onPick(spot ? byDay.get(spot.day)! : null))}
      names={compact ? [] : names} scale={!compact} />
  )
}

/** The rings always on a road: the day itself and today in the accent (today cool on ice), the days the person marked in theirs. */
const roadRings = (road: RoadShape, marks: RoadMark[], todayInk: string): Map<string, string> => {
  const rings = new Map(marks.filter((one) => !one.counted).map((one) => [one.day, one.ink]))
  for (const dot of road.dots) {
    if (dot.today) rings.set(dot.day, todayInk)
    if (dot.target) rings.set(dot.day, ACCENT)
  }
  return rings
}

/**
 * A goal's road as one compact card, after Mono's charts: one big number at
 * the top left with small pills beside it, then the road on the shared
 * heatmap, its months over it and its marked days named under it. Days gone
 * are solid, days ahead hollow, today ringed, logged days in the goal's colour.
 * Up to a month it is one line of days where the line fits; else, and longer, a column a week, Monday on top,
 * as a year-of-days calendar is; a year of weeks too wide for the card wraps
 * into two half-years, each its own band of whole weeks. More than a year away
 * it is a square a week, a column a month (journey), and says so; it turns into
 * days by itself once the day is within a year. Marked days (the goal's own, its
 * steps, then Halfway and A month to go where their names fit) are rings round
 * their square, named under it. On ice, the road stops on the day it went on ice,
 * in a cool ink; ended, on the day it ended. Pointed at, a square says its day and its logs;
 * clicked, the logs below show only that day.
 */
function RoadCard({ item, from, target, today: now, picked, onPick, steps = [] }: { item: ItemFull; from: string; target: string; today: string; picked: Dot | null; onPick: (dot: Dot | null) => void; /** Tasks toward it: each named on the road at its first day. */ steps?: Step[] }): React.JSX.Element {
  const iced = onIce(item)
  // Frozen where it stopped: on ice since, or ended on, that day.
  const today = item.closedAt ? (dayKey(item.closedAt) < now ? dayKey(item.closedAt) : now) : now
  const road = journey(from, target, today)
  const weeks = road.by === 'week'
  const days = useMemo(() => logDays(item.glosses), [item.glosses])
  const marking = useMarks(item.id, from, target)
  const [width, setWidth] = useState(0)
  // The room the page gives the card, measured outside it: the card spans it, and its road scrolls sideways past it.
  const box = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const node = box.current
    if (!node) return
    const watch = new ResizeObserver(() => setWidth(node.clientWidth))
    watch.observe(node)
    setWidth(node.clientWidth)
    return () => watch.disconnect()
  }, [])
  const left = daysLeft(target, today)
  const lit = goalInk(item)
  const nowInk = iced ? ICE : ACCENT
  const marks = roadMarks(road, target, marking, lit, steps)
  // The days named under the road: the day, now, then the marked days, each where it is. On a short road “Today” stands
  // on the line under “The day”: dropped for want of room, its ring had nothing to say what it was.
  const nowWord = iced ? 'Went on ice' : item.closedAt ? 'Ended' : weeks ? 'This week' : 'Today'
  const names = [
    ...road.dots.filter((one) => one.target).map((one) => ({ day: one.day, word: 'The day', ink: ACCENT })),
    ...road.dots.filter((one) => one.today).map((one) => ({ day: one.day, word: nowWord, ink: nowInk })),
    // The person's own days take the room first, then the ones the app counts out.
    ...marks.filter((one) => !one.counted),
    ...marks.filter((one) => one.counted).map((one) => ({ ...one, ring: true }))
  ]
  // One unit throughout: a road of weeks counts in weeks, a road of days in days.
  const each = weeks ? 'week' : 'day'
  const gone = road.dots.filter((one) => one.past || one.today)
  const loggedDots = gone.filter((one) => logsIn(days, one).length > 0).length
  const leftIn = left > 0 && weeks ? plural(Math.ceil(left / 7), 'week') : plural(Math.abs(left), 'day')
  // Said as it stood on the day it ended or went on ice, where it has.
  const then = iced ? ' when it went on ice' : item.closedAt ? ' when it ended' : ''
  return (
    <div ref={box} className="w-full">
    <section data-road-card data-road-by={road.by} aria-label="The road" className="mf-chart w-full">
      {/* The one number, large, and beside it what it means, small. */}
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span data-goal-left className="mf-big-number text-[1.5rem] leading-none tracking-[-0.02em]" style={{ color: iced ? ICE : !item.closedAt && left <= 30 ? warmth(Math.max(left, 0)) : 'var(--foreground)' }}>
          {left === 0 && !then ? 'Today' : leftIn}
        </span>
        <span className="text-meta text-muted-foreground">{left === 0 && !then ? 'is the day' : `${left < 0 ? 'past the day' : 'left'}${then}`}</span>
        <span className="flex flex-wrap gap-1 self-center">
          <span data-road-pill className="rounded-sm bg-foreground/[0.07] px-1.5 py-px text-meta text-foreground tabular-nums">{percent(wayThrough(from, target, new Date(`${today}T${today === now ? new Date().toTimeString().slice(0, 8) : '23:59:59'}`)))} gone</span>
          {/* Nothing logged yet says nothing: the count turns up with the first log. */}
          {loggedDots > 0 && <span data-road-pill data-road-logged-count className="rounded-sm bg-foreground/[0.07] px-1.5 py-px text-meta text-foreground tabular-nums">{num(loggedDots)} of {plural(gone.length, each)} logged</span>}
          {iced && <span data-road-pill className="rounded-sm px-1.5 py-px text-meta" style={{ color: ICE, background: `color-mix(in oklab, ${ICE} 14%, transparent)` }}>Frozen {dayMonth(`${today}T12:00`)}</span>}
        </span>
      </div>
      {/* How to read it, in one line: what a square is, and which are still to come, while any are. */}
      <p data-road-rule className="mt-1.5 text-meta text-(--mf-muted-strong)">Each square is a {each}{left > 0 && !item.closedAt && ', the hollow ones still to come'}</p>
      <div className="mt-3">
        {width > 0 && (
          <RoadHeat road={road} today={today} days={days} ink={iced ? ICE : lit} rings={roadRings(road, marks, nowInk)} names={names} room={width - 26}
            said={(dot) => roadSaid(dot, today, days, marking.milestoneIn(dot), marking.markIn(dot))}
            picked={picked} onPick={(dot) => (chime('tap'), onPick(dot))} />
        )}
      </div>
    </section>
    </div>
  )
}

/**
 * The desktop card's road: the same heatmap as the goal's page, in the room
 * left between the card's bar and its foot. Its days, in bands of whole weeks,
 * where they stand in that room; a square a week where they do not, as a road
 * more than a year off is drawn. Only the goal's own days: never a field of
 * blank squares before the day it was set.
 */
function Field({ goal, from, target, today, logs }: RoadProps): React.JSX.Element {
  const days = useMemo(() => logDays(logs), [logs])
  const marking = useMarks(goal, from, target)
  const [width, setWidth] = useState(0)
  const [height, setHeight] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  useBeforePaint(() => [box.current], () => box.current && (setWidth(box.current.clientWidth), setHeight(box.current.clientHeight)), [])
  const byDay = journey(from, target, today)
  const blocks = byDay.by === 'day' && !oneLine(byDay, width)
  const tall = blocks && height > 0 && heatHeight(7) > height
  const road = tall ? journey(from, target, today, true) : byDay
  const marks = roadMarks(road, target, marking, ACCENT)
  return (
    <div ref={box} className="relative h-full w-full">
      {width > 0 && (
        <RoadHeat compact road={road} today={today} days={days} ink={ACCENT} rings={roadRings(road, marks, ACCENT)} room={width}
          said={(dot) => roadSaid(dot, today, days, marking.milestoneIn(dot), marking.markIn(dot))} />
      )}
    </div>
  )
}

/**
 * The logs: dated, newest first, one row each. A line at the top takes the
 * next one; a day picked on the road shows that day's alone.
 */
function Logs({ item, plan = NO_PLAN, trail = [], picked, onClear }: { item: ItemFull; plan?: GoalPlan; /** Its steps' own work, newest first: listed among its logs, each named by its task. */ trail?: GoalTrail[]; picked: Dot | null; onClear: () => void }): React.JSX.Element {
  const [words, setWords] = useState('')
  // A picture kept for the next log (pasted, dropped or picked), as a task's session log takes one: shown small in the
  // box until the log is kept with it (the owner, 20 Dec: "how come logs on tasks support images but goals dont?").
  const [picture, setPicture] = useState<string | null>(null)
  const [carried, setCarried] = useState(false)
  // The checkpoint or step this log is about, whether it is reached or done with it, and the list it is picked from.
  const [about, setAbout] = useState<string | null>(null)
  const [hit, setHit] = useState(false)
  const [linking, setLinking] = useState(false)
  const tied = about ? aboutOf(plan, about) : null
  const logField = useRef<PlainHandle>(null)
  const all = [...item.glosses].reverse()
  const within = (at: string): boolean => !picked || (dayKey(at) >= picked.day && dayKey(at) <= picked.last)
  const logs = all.filter((log) => within(log.createdAt))
  // Each log's picture, newest first as the list reads, for the row above it.
  const shots = logs.flatMap((log) => { const src = log.doc ? firstPicture(log.doc) : null; return src ? [{ key: log.id, src, caption: dayMonth(log.createdAt) }] : [] })
  // Its own logs and its steps' work in one dated list, newest first: a step's line is the task's, opened from here.
  const steps = trail.filter((one) => within(one.at))
  const merged: ({ log: Gloss; at: string } | { step: GoalTrail; at: string })[] = [...logs.map((log) => ({ log, at: log.createdAt })), ...steps.map((step) => ({ step, at: step.at }))]
    .sort((a, b) => b.at.localeCompare(a.at))
  // Several logs at once: ⇧- or ⌘-click, x, ⌘A, ⌫ removes them with one Undo, Esc lets go.
  const list = useRef<HTMLOListElement>(null)
  const lines = usePickLines(logs.map((log) => log.id), list, { one: 'log', many: 'logs' })
  // The newest few, then more a press at a time, as a task's log has them: a goal kept for years
  // has thousands, and drawing every one held the window for seconds as the goal opened.
  const few = useShowMore(merged, LOG_FEW, `${item.id} ${picked?.day ?? ''}`)
  // Asked for from its row's “log progress”: the field takes the keys, as the page opens or when it is open already.
  useWanted(item.id, 'log', () => logField.current?.focus())
  // The picture handed in: stored as every picture in a note is (extensions/image-drop.ts). A paste from an app whose
  // file will not open (Apple Notes) takes the clipboard's own picture instead, as the session log does.
  const takePicture = async (file: File, pasted: boolean): Promise<void> => {
    try {
      setPicture(await saveImage(file))
    } catch (cause) {
      const url = pasted && cause instanceof Unreadable ? await saveClipboardImage() : null
      if (!url) {
        chime('nope')
        toast(cause instanceof Unreadable ? PICTURE_LOST : (cause as Error).message)
        return
      }
      setPicture(url)
    }
    chime('pin')
    logField.current?.focus()
  }
  const takeLinked = async (data: DataTransfer | null): Promise<void> => {
    const url = await linkedPicture(data).catch(() => null)
    if (!url) return (chime('nope'), toast(PICTURE_LOST))
    setPicture(url)
    chime('pin')
    logField.current?.focus()
  }
  // Whether a drag carries a picture: a picture file (from Finder), or a picture carried out of a note, which the note
  // holds picked while it is dragged (only its HTML can be seen until the drop). Words carried over light nothing.
  const carries = (data: DataTransfer): boolean =>
    [...data.items].some((one) => one.kind === 'file' && one.type.startsWith('image/')) ||
    (data.types.includes('text/html') && !!document.querySelector('img.ProseMirror-selectednode, .ProseMirror-selectednode img'))
  // A picture handed in by a paste or a drop, taken before the words field sees it (which takes words only, and said so):
  // a file, or a picture from a note, which comes as its link (its plain text the picture as Markdown, `![](haligtree://…)`,
  // plain-copy.ts). Words with it stay words, for the field.
  const takeCarried = (event: React.SyntheticEvent, data: DataTransfer | null, pasted: boolean): void => {
    const file = pictureIn(data?.files)
    const linkedOnly = /<img\b/i.test(data?.getData('text/html') ?? '') && !(data?.getData('text/plain') ?? '').replace(/!\[[^\]]*\]\([^)]*\)/g, '').trim()
    if (!file && !linkedOnly) return
    event.preventDefault()
    event.stopPropagation()
    void (file ? takePicture(file, pasted) : takeLinked(data))
  }
  const tie = (id: string): void => (chime('tuck'), setAbout(id), setLinking(false), logField.current?.focus())
  const pictureIn = (files: FileList | null | undefined): File | undefined => [...(files ?? [])].find((one) => one.type.startsWith('image/'))
  const keep = (): void => {
    const text = words.trim()
    const keepOne = (doc?: unknown, back?: () => void): void => {
      const [link, done] = [about, hit]
      setAbout(null); setHit(false); setLinking(false)
      void haligtree.addClue(item.id, text, undefined, doc, link).then((log) => {
        chime('mark')
        // Taken back, the words are in the line again, ahead of anything typed since.
        quietly(log ? () => (void haligtree.dropClue(log), setWords((now) => (now.trim() ? `${text}\n${now}` : text)), setAbout(link), setHit(done), back?.()) : undefined)
        const now = done && link ? aboutOf(plan, link) : null
        if (!now || now.on) return
        if (now.point) reachPoint(item.id, plan, now.point)
        else if (now.step) tickStep(now.step)
      })
    }
    if (picture) {
      // With a picture, one log: its words and the picture under them, kept as the log's own page (a log made from a
      // note is kept the same way, and drawn by ClueWords).
      const doc = { type: 'doc', content: [...text.split(/\n+/).filter(Boolean).map((line) => ({ type: 'paragraph', content: [{ type: 'text', text: line }] })), { type: 'image', attrs: { src: picture } }] }
      const was = picture
      setWords(''); setPicture(null)
      keepOne(doc, () => setPicture(was))
      return
    }
    if (!text) return
    setWords('')
    // About one thing, it is one log, however many lines it runs to.
    if (tied) return keepOne()
    // Written as a list: a log a line, with one Undo.
    void keepLines(item.id, text).then((many) => {
      if (!many) return keepOne()
      chime('mark')
      quietly(() => (void dropLines(many), setWords((now) => (now.trim() ? `${text}\n${now}` : text))))
    })
  }
  return (
    <>
      {/* The page's main act, write what you did, Enter keeps it. */}
      {!item.closedAt && (
        <div data-log-box data-carrying={carried ? '' : undefined}
          className={cn('g-logbox',
            // A picture carried over the box: lit as every place that takes a carried thing is (carry.tsx FinderDrop).
            carried && 'border-[color-mix(in_srgb,var(--tt-brand-color-500)_55%,transparent)]! bg-[color-mix(in_srgb,var(--tt-brand-color-500)_8%,transparent)]')}
          onPasteCapture={(event) => takeCarried(event, event.clipboardData, true)}
          onDragEnterCapture={(event) => carries(event.dataTransfer) && (event.preventDefault(), setCarried(true))}
          onDragOverCapture={(event) => carries(event.dataTransfer) && (event.preventDefault(), (event.dataTransfer.dropEffect = 'copy'), setCarried(true))}
          onDragLeave={(event) => !event.currentTarget.contains(event.relatedTarget as Node | null) && setCarried(false)}
          onDropCapture={(event) => (setCarried(false), takeCarried(event, event.dataTransfer, false))}>
          {carried && (
            <span aria-hidden data-log-drop-hint className="pointer-events-none absolute inset-0 z-10 flex animate-in items-center justify-center rounded-lg fade-in-0 duration-150">
              <span className="rounded-md bg-popover px-2.5 py-1 text-meta font-semibold text-foreground shadow-(--mf-panel-shadow) ring-1 ring-foreground/10">Drop to add the picture</span>
            </span>
          )}
          <HintOver what="log" empty={!words}>
          <PlainField
            data-log-field
            handle={logField}
            vimStart="insert"
            value={words}
            placeholder="" label={someday(item) ? 'Log a step' : 'Add a log'}
            onChange={setWords}
            onKey={(event) => {
              event.stopPropagation()
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault()
                keep()
              }
              if (event.key === 'Escape') (event.preventDefault(), logField.current?.blur())
            }}
            className="block w-full"
          />
          </HintOver>
          {picture && (
            <span data-log-picture className="relative w-fit">
              {/* Looked at big, as every picture in a note or a task's log is (image-look.tsx). */}
              <Tip label="Look at it"><button type="button" data-log-picture-look aria-label="Look at the picture" onClick={(event) => lookAtPicture(event.currentTarget.querySelector('img'))} className={LOOKABLE}>
                <img src={picture} alt="" className="max-h-32 max-w-44 rounded-md object-cover" />
              </button></Tip>
              <Tip label="Leave it out">
                <button type="button" aria-label="Leave it out" onClick={() => (setPicture(null), chime('away'), logField.current?.focus())}
                  className="absolute top-1 right-1 flex size-6 cursor-pointer items-center justify-center rounded-md bg-popover text-muted-foreground shadow-(--mf-panel-shadow) hover:text-foreground">
                  <X className="size-3.5" />
                </button>
              </Tip>
            </span>
          )}
          <div className="g-logfoot">
            {!picture && (
              <Tip label="Add a picture (or paste or drop one)">
                <button type="button" data-log-add-picture aria-label="Add a picture" className="g-out" onClick={() => (chime('tap'), void pickFiles({ title: 'Add a picture', accept: 'image/*' }).then(([file]) => file && void takePicture(file, false)))}><ImagePlus strokeWidth={1.75} /></button>
              </Tip>
            )}
            {tied ? <>
              <span data-log-tied className="g-tied">{tied.point ? <Stone on={hit || tied.on} /> : <i className="g-ring" data-on={hit || tied.on || undefined} />}<span>{tied.name}</span>
                <button type="button" aria-label="Not about this" onClick={() => (chime('untuck'), setAbout(null), setHit(false))}><X /></button></span>
              {!tied.on && <span className="g-hit"><Tick on={hit} name={tied.point ? 'I reached it' : 'It is done now'} data-log-hit="" onPress={() => (chime('tap'), setHit(!hit))} /><button type="button" tabIndex={-1} onClick={() => (chime('tap'), setHit(!hit))}>{tied.point ? 'I reached it' : 'It is done now'}</button></span>}
            </> : plan.checkpoints.length > 0 && (
              <button type="button" data-log-link aria-expanded={linking} className="g-quiet" onClick={() => (chime(linking ? 'fold' : 'slide'), setLinking(!linking))}><Link2 strokeWidth={1.75} />Link to a checkpoint or step</button>
            )}
            {/* Filled only once there is something to log: beside “Give it a day” it was a second filled button. */}
            <Button size="sm" variant={words.trim() || picture ? 'default' : 'outline'} data-log-it className="ml-auto" disabled={!words.trim() && !picture} onClick={keep}>Log it</Button>
          </div>
          <Grows>{linking && !tied && (
            <div data-log-links role="listbox" aria-label="What this is about" className="g-links">
              {plan.checkpoints.map((point) => <Fragment key={point.id}>
                <button type="button" role="option" aria-selected={false} data-link={point.id} data-done={point.reached ? '' : undefined} onClick={() => tie(point.id)}><Stone on={!!point.reached} /><span>{point.name}</span></button>
                {plan.steps.filter((one) => one.checkpoint === point.id).map((one) => <button key={one.id} type="button" role="option" aria-selected={false} data-in data-link={one.id} data-done={one.done ? '' : undefined} onClick={() => tie(one.id)}><i className="g-ring" data-on={one.done || undefined} /><span>{one.title}</span></button>)}
              </Fragment>)}
            </div>
          )}</Grows>
        </div>
      )}
    <section data-chrome className="w-full pt-3">
      {picked && (
        <button type="button" data-log-picked onClick={() => (chime('tap'), onClear())} className="g-go mb-2">
          Only {picked.day === picked.last ? dayMonth(`${picked.day}T12:00`) : `the week of ${dayMonth(`${picked.day}T12:00`)}`} <X className="size-3" />
        </button>
      )}
      {merged.length ? (
        <ol ref={list} className="g-logs">
          <AnimatePresence initial={false}>
            {few.shown.map((one, at) => {
              if ('step' in one) return <TrailLine key={`t-${one.step.kind}-${one.step.id}`} step={one.step} />
              const log = one.log
              const on = log.about ? aboutOf(plan, log.about) : null
              const shot = shots.find((each) => each.key === log.id)
              const menu: MenuItem[] = lines.picked(log.id) && lines.count > 1 ? [
                { label: `Copy ${num(lines.count)} logs`, run: () => copy(logs.filter((one) => lines.picked(one.id)).map((one) => one.body).join('\n')) },
                'separator',
                { label: `Remove ${num(lines.count)} logs`, keys: '⌫', danger: true, run: () => lines.remove(logs.filter((one) => lines.picked(one.id)).map((one) => one.id)) },
                'separator',
                lines.count < logs.length && { label: 'Select all', about: 'list', keys: '⌘A', run: lines.all },
                { label: 'Clear the selection', keys: 'Esc', run: lines.clear }
              ] : [
                // A log that is a whole note is that note, pictures and all: no one line of words can stand in for it.
                !log.doc && { label: 'Change the words…', run: () => void reword(log.id, log.body, 'log') },
                { label: 'Copy the log', run: () => copy(log.body) },
                'separator',
                { label: 'Remove the log', keys: '⌫', danger: true, run: () => lines.remove([log.id]) },
                'separator',
                { label: lines.picked(log.id) ? 'Unselect' : 'Select', about: 'list', keys: 'X', run: () => lines.toggle(log.id) },
                lines.count < logs.length && { label: 'Select all', about: 'list', keys: '⌘A', run: lines.all }
              ]
              return (
                <RowMenu key={log.id} items={menu}>
                  <motion.li
                    layout="position"
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, transition: { duration: 0.12, ease: [0.42, 0, 0.58, 1] as const } }}
                    transition={{ duration: 0.18, ease: EASE }}
                    data-line-id={log.id}
                    data-picked={lines.picked(log.id) || undefined}
                    data-run={runAt(few.shown, at, (each) => 'log' in each && lines.picked(each.log.id))}
                    tabIndex={-1}
                    onClickCapture={(event) => lines.click(event, log.id) && event.stopPropagation()}
                    className={`g-log group/track ${lines.picked(log.id) ? PICKED : ''}`}
                  >
                    <Tip label={dayName(log.createdAt)}><small>{logDay(log.createdAt)}</small></Tip>
                    {on?.point ? <Stone on={on.on} /> : <i className="g-ring" data-dot={on ? undefined : ''} data-on={on?.on || undefined} />}
                    <div data-goal-log>
                      {on && <b className={item.private ? 'private-text' : undefined}>{on.name}</b>}
                      <div data-about={on ? '' : undefined}><ClueWords gloss={log} /></div>
                      {log.sourceKey && <small className="block">from {log.sourceKey}</small>}
                      {shot && (
                        <Tip label="Look at it">
                          <button type="button" data-log-picture-mark aria-label="Look at the picture" className="g-pic" data-large onClick={(event) => { const at = shots.indexOf(shot); void openLooks(shots.map((one, i) => ({ src: one.src, caption: one.caption, from: i === at ? event.currentTarget : null })), at) }}>
                            <img src={shot.src} alt="" loading="lazy" />
                          </button>
                        </Tip>
                      )}
                    </div>
                    <span className="absolute top-0.5 right-1 opacity-0 group-focus-within/track:opacity-100 group-hover/track:opacity-100 has-[[data-state=open]]:opacity-100"><MenuButton small items={menu} /></span>
                  </motion.li>
                </RowMenu>
              )
            })}
          </AnimatePresence>
        </ol>
      ) : (
        <p className="pb-2 text-control text-muted-foreground">
          <span data-log-empty>{picked ? 'No log that day.' : item.closedAt ? 'No logs were kept.' : someday(item) ? 'No steps yet: write the first above.' : 'Nothing logged yet: write the first above.'}</span>
        </p>
      )}
      <ShowMore total={merged.length} shown={few.shown.length} few={LOG_FEW} onMore={few.onMore} onFewer={few.onFewer} className="-mx-1 mb-1" />
    </section>
    </>
  )
}

/** A log's day, in its narrow column. */
const logDay = (at: string): string => (dayKey(at) === dayKey() ? 'Today' : dayMonth(at))
/** What a log is about: a checkpoint of its goal's, or a step. Null once that is gone: the log stays, as words of its own. */
function aboutOf(plan: GoalPlan, id: string): { name: string; on: boolean; point?: Checkpoint; step?: PlanStep } | null {
  const point = plan.checkpoints.find((one) => one.id === id)
  if (point) return { name: point.name, on: !!point.reached, point }
  const step = plan.steps.find((one) => one.id === id)
  return step ? { name: step.title, on: !!step.done, step } : null
}
/** How many logs show before "Show more". */
const LOG_FEW = 50

/** A step's work said as a log: "Step done", the thought's own words, "Focus session, 25 min" and its recap. */
const trailSaid = (step: GoalTrail): string =>
  step.kind === 'done' ? 'Step done' : step.kind === 'thought' ? step.body ?? '' : `Focus session, ${minutesSaid(step.ms ?? 0)}${step.body ? `: ${step.body}` : ''}`
const minutesSaid = (ms: number): string => {
  const minutes = Math.max(1, Math.round(ms / 60000))
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ''}`
}
/** A step's work as a log on the road's days: its words and its task's name, for a dot's tip. */
const trailGloss = (step: GoalTrail): Gloss => ({ id: `t-${step.kind}-${step.id}`, body: `${trailSaid(step)} (${taskName(step.title).text})`, author: 'user', createdAt: step.at })

/**
 * One line of a step's work in a goal's log: dated as a log is, its words, and under them the task it was done on, which
 * opens it. Read from the task (it is the task's log, done, or session), so it is changed or removed there, never here.
 */
function TrailLine({ step }: { step: GoalTrail }): React.JSX.Element {
  const name = taskName(step.title).text
  const open = (): void => (chime('open'), window.api.openInHome('task', step.taskId))
  const menu: MenuItem[] = [
    { label: `Open ${quoted(name, 60)}`, run: open },
    { label: 'Copy the line', run: () => copy(`${trailSaid(step)} (${name})`) }
  ]
  return (
    <RowMenu items={menu}>
      <motion.li layout="position" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.12, ease: [0.42, 0, 0.58, 1] as const } }} transition={{ duration: 0.18, ease: EASE }}
        data-goal-trail={step.kind} data-goal-trail-task={step.taskId}
        className="g-log group/track">
        <Tip label={dayName(step.at)}><small>{logDay(step.at)}</small></Tip>
        <i className="g-ring" data-dot={step.kind === 'done' ? undefined : ''} data-on={step.kind === 'done' || undefined} />
        <span className="min-w-0">
          <span className={cn('block whitespace-pre-line', step.kind === 'thought' ? 'private-text' : 'text-(--mf-muted-strong)')}>
            {trailSaid(step)}
          </span>
          <button type="button" onClick={open} className="cursor-pointer text-xs text-muted-foreground underline decoration-current/25 underline-offset-2 hover:text-foreground hover:decoration-current/60">on {name}</button>
        </span>
        <span className="absolute top-0.5 right-1 opacity-0 group-focus-within/track:opacity-100 group-hover/track:opacity-100 has-[[data-state=open]]:opacity-100"><MenuButton small items={menu} /></span>
      </motion.li>
    </RowMenu>
  )
}

/** A goal's road as a bar, one look on Home and the Goals page, in the style Settings picks: its warmth in the last month, plain before. */
/** Held to itself, as a task row's chips are: a press here never opens the row or starts its drag. */
const HELD = {
  onClick: (event: React.SyntheticEvent): void => event.stopPropagation(),
  onPointerDown: (event: React.SyntheticEvent): void => event.stopPropagation(),
  onDoubleClick: (event: React.SyntheticEvent): void => event.stopPropagation(),
  // Esc goes on: it is never the row's, and stopped here a goal's card on the desktop no longer folded once “Log
  // progress” on it had been pressed (16 Dec).
  onKeyDown: (event: React.KeyboardEvent): void => void (event.key !== 'Escape' && event.stopPropagation())
}
/**
 * The days chip on a goal's row: quiet words at rest, a faint tint under the pointer, a field only while typed in,
 * so it still drags (Figma's number fields) and takes a number, and never leaves a box standing on a row.
 */
// Its words on the row's word edge, lit or not: no padding of its own, and a box only while typed in (a ring drawn
// outside it, so nothing moves). Dragged, the row's own fill is the one lit look: a second box inside it read as tacky
// (the owner, 27 Nov).
const DAYS_CHIP = 'h-6 w-full cursor-ew-resize rounded-sm bg-transparent px-0 text-right tabular-nums outline-none transition-[box-shadow,background-color] focus:cursor-text focus:bg-input/20 focus:shadow-[0_0_0_4px_var(--background),0_0_0_5px_var(--ring)]'
const daysSaid = (n: number): string => (n === 0 ? 'Today' : plural(n, 'day'))
/** A number typed in the days chip: "30", "30 days"; else null, and the words are worked out as a sum ("+7"). */
const daysTyped = (typed: string): number | null => (/^\s*[\d,]+\s*(days?)?\s*$/i.test(typed) ? Number(typed.replace(/\D/g, '')) : null)
/** One width for every row's days ("9,999 days"), so they stand in one column. */
const DAYS_WIDTH = '10ch'
/** The heads over Goals' two parts, "Needs you now" and "Your other goals": a row of their own in the ink, on the list's ink edge. */
const GOALS_HEAD = 'px-[calc(var(--list-ink)-var(--list-edge))] pb-2 text-control font-semibold text-foreground'

/**
 * The days a goal's day is being dragged to, before anything is saved, by goal: the days at the row's right and the
 * date under its name are two parts of one row, and the date moves live as the days are dragged.
 */
const drafts = new Map<string, number>()
const draftHeard = new Set<() => void>()
const setDraftOf = (id: string, n: number | null): void => {
  if (n === null ? !drafts.has(id) : drafts.get(id) === n) return
  if (n === null) drafts.delete(id)
  else drafts.set(id, n)
  draftHeard.forEach((one) => one())
}
const hearDrafts = (heard: () => void): (() => void) => (draftHeard.add(heard), () => void draftHeard.delete(heard))
const useDraft = (id: string): number | null => useSyncExternalStore(hearDrafts, () => drafts.get(id) ?? null)

/** A goal's new day, saved with Undo (the toast, ⌘Z). */
const saveDay = (item: Aimed, today: string, to: string): void => {
  const target = item.goalAt ?? today
  if (to === target) return setDraftOf(item.id, null)
  // The day it counts down to is its next checkpoint's: that is the day that moves.
  if (item.point) return (chime('tap'), void changePlan(item.id, 'dayCheckpoint', [item.point.id, to], `“${item.point.name}” is for ${dayFull(to)}`))
  const was = { target, from: item.goalFrom ?? undefined }
  void haligtree.goalDates(item.id, { target: to }).then((ok) => {
    if (!ok) return void (setDraftOf(item.id, null), chime('nope'), toast('Could not move its day: the goal was not found', undefined, 'error'))
    chime('tap')
    toast(`Now for ${dayFull(to)}, in ${daysSaid(daysLeft(to, today)).toLowerCase()}`, () => void haligtree.goalDates(item.id, was))
  })
}

/**
 * A goal's days left at its row's right, as the owner asked (24 Nov): dragged left or right a day a step (⇧ a week),
 * ticking each step, or a typed number; one save as the drag is let go. Past its day, how far past, in the late ink.
 */
function GoalDays({ item, today, live }: { item: Aimed; today: string; live: boolean }): React.JSX.Element {
  const target = item.goalAt ?? today
  const left = daysLeft(target, today)
  const draft = useDraft(item.id)
  // Its new day come in: the draft has done its work.
  useEffect(() => setDraftOf(item.id, null), [target, item.id])
  const days = draft ?? left
  const next = useRef<number | null>(null)
  // As small and grey as “Nearest day” on the card above: in bold ink the column of numbers was read before the goals'
  // names (the owner, 16 Dec: "the numbers/days are demending too much visual attention"). A day passed still speaks up.
  if (left < 0 || !live) return (
    <span data-goal-days {...loud(left < 0 ? 'late' : undefined, `shrink-0 text-right text-xs tabular-nums ${left < 0 ? 'font-semibold' : 'text-muted-foreground'}`)} style={{ width: DAYS_WIDTH }}>{left < 0 ? leftSaid(left) : daysSaid(left)}</span>
  )
  return (
    <span data-goal-days {...HELD} className="inline-flex shrink-0 text-xs text-muted-foreground" style={{ width: DAYS_WIDTH }}>
      <ScrubField label="Days to go: drag to move the day" min={0} max={9999} value={days} show={daysSaid} read={daysTyped} shiftBy={7} className={DAYS_CHIP}
        onChange={(n) => ((next.current = n), setDraftOf(item.id, n))}
        onSettle={() => next.current !== null && saveDay(item, today, dayKey(noon(today).add(next.current, 'day').toDate()))} />
    </span>
  )
}

/** Under a goal's name, small: its day (pressed, the calendar), moving as its days are dragged, then its last log or a way to write its first. */
function GoalWhen({ item, today, onLog }: { item: Aimed; today: string; onLog?: (id: string) => void }): React.JSX.Element {
  const target = item.goalAt ?? today
  const draft = useDraft(item.id)
  const day = draft === null ? target : dayKey(noon(today).add(draft, 'day').toDate())
  const left = daysLeft(target, today)
  // By its last log's day, never by how many: a goal counted logs with no day kept read "last log NaN days ago".
  const logs = item.lastLog
    ? <span data-goal-last-log className="min-w-0 truncate">last log {ago(item.lastLog)}</span>
    : <span data-goal-last-log className="mf-facts min-w-0"><span>No log yet</span>{onLog && <span><span role="button" tabIndex={0} data-goal-log-now {...HELD}
        onClick={(event) => (event.stopPropagation(), chime('open'), onLog(item.id))}
        onKeyDown={(event) => (event.stopPropagation(), (event.key === 'Enter' || event.key === ' ') && (event.preventDefault(), chime('open'), onLog(item.id)))}
        className="-mx-1 inline-flex h-5 cursor-pointer items-center gap-1 rounded px-1 text-foreground transition-colors hover:bg-foreground/[0.06]"><Plus className="size-3" />Log progress</span></span>}</span>
  return (
    <span className="flex min-w-0 flex-col gap-1.5">
      <span data-goal-mark="dated" className="inline-flex min-w-0 items-center gap-1.5">
        {item.point && <span className="private-text min-w-0 truncate">{item.point.name},</span>}
        {onLog ? <GoalDayChip day={day} onPick={(to) => saveDay(item, today, to)} /> : <span data-goal-day>{dayFull(day)}</span>}
        <span aria-hidden className="text-muted-foreground/60">·</span>
        {left < 0 ? <span className="font-medium text-foreground">{item.point ? 'Did you reach it?' : 'Did you make it?'}</span> : logs}
      </span>
      {/* The card's fine bar of the time gone, on the row too: a goal further off is drawn as one that needs you now is. */}
      {left >= 0 && <GoalBar left={left} way={wayThrough(item.goalFrom ?? dayKey(item.createdAt), target)} className="w-72 max-w-full" />}
    </span>
  )
}

/** The date a goal is for on its row, "Fri 1 Jan 2028": pressed, the calendar, as a task's date chip opens it. */
function GoalDayChip({ day, onPick }: { day: string; onPick: (day: string) => void }): React.JSX.Element {
  return (
    <DatePicker chip value={`${day}T12:00`} onChange={(iso) => iso && onPick(dayKey(iso))} suggest={['in 1 month', 'in 3 months', 'in 1 year']} tip="Change the day" className="m-0 p-0 hover:bg-transparent data-[state=open]:bg-transparent">
      <span data-goal-day className="-mx-1 inline-flex h-5 cursor-pointer items-center rounded px-1 text-xs tabular-nums transition-colors hover:bg-foreground/[0.06] hover:text-foreground">{dayFull(day)}</span>
    </DatePicker>
  )
}

export function GoalBar({ left, way, className = '' }: { left: number; way: number; className?: string }): React.JSX.Element {
  const warm = left <= 30 ? warmth(Math.max(left, 0)) : null
  const ink = warm ? `color-mix(in oklab, ${warm} 55%, transparent)` : LINE_INK
  return <ProgressBar value={way} label={`${percent(way)} of the time gone`} className={className} thick={3} ink={ink} fill={ink} blade={warm ?? undefined} />
}

/**
 * A goal at a glance, wherever it is shown small (⌘K's preview, the card that comes up on pointing at its link): its
 * mark, the day it is for and the days left, or how it ended, its last log, and the line of the time gone, as its row
 * on Home says them. Its words alone said nothing of where it stands (the review, 17 Dec).
 */
export function GoalFacts({ id, item: read, className = '' }: { id: string; /** Read already (a link's card): drawn whole in its first frame, never growing under the pointer. */ item?: ItemFull; className?: string }): React.JSX.Element | null {
  const item = useLive(() => haligtree.item(id).then(rowOnly), read ?? null, [id])
  const today = useToday()
  if (!item || item.id !== id || item.tier !== 'goal') return null
  const left = item.goalAt ? daysLeft(item.goalAt, today) : 0
  const counting = !item.closedAt && !!item.goalAt
  const facts = [
    ...(item.closedAt ? [settledSaid(item)] : !item.goalAt ? [`Someday goal, added ${monthYear(item.createdAt)}`]
      : [`For ${dayMonth(`${item.goalAt}T12:00`, 'always')}`, left < 0 ? 'its day has passed' : left === 0 ? 'today' : leftSaid(left).toLowerCase()]),
    item.lastLog ? `last log ${ago(item.lastLog)}` : 'no logs yet'
  ]
  return (
    <div data-goal-facts className={`flex flex-col gap-1.5 ${className}`}>
      <p className="flex items-center gap-1.5 text-muted-foreground"><GoalMark item={item} /><span className="min-w-0 tabular-nums">{facts.join(' · ')}</span></p>
      {counting && <GoalBar left={left} way={wayThrough(item.goalFrom ?? dayKey(item.createdAt), item.goalAt!)} />}
    </div>
  )
}

/**
 * The open goals, quiet, at the top of Home and Today's page: nearest first,
 * two at most and how many more. Each says its days left, a thin line of the
 * time gone, and when it was last logged. Past its day, it asks how it went.
 */
export function GoalStrip({ onOpen, className = '' }: { onOpen?: (type: string, id: string) => void; className?: string }): React.JSX.Element | null {
  const settings = useLive(haligtree.settings, null as Settings | null)
  const all = useLive(() => haligtree.items('goal'), [] as Item[], [], ['item'])
  // Whatever page it is on waits for it (lib/reads-in.tsx): never a card popping in over the rest.
  useReading(!settings || unloaded(all))
  const today = useToday()
  const home = useHomeGoals(settings)
  const [redate, redating] = useRedate()
  const open = openOnes(all)
  // Off until asked for; then the nearest few, or only the chosen, in the order they were put.
  const shown = goalsForHome(open, home)
  if (!shown.length) return null
  const chosen = home.mode === 'chosen'
  return (
    <div className={`flex flex-col ${className}`} role="group" aria-label="Goals" data-goals-home={home.mode}>
      {redating}
      {shown.map((goal, at) => {
        const left = daysLeft(goal.goalAt!, today)
        const way = wayThrough(goal.goalFrom ?? today, goal.goalAt!)
        // Right-click: the goal's own menu, as its row in Goals has it; then its place among the chosen, what Home shows at
        // all, and the strip put away.
        const menu = goalMenu(goal, () => (onOpen?.('goal', goal.id), wantField(goal.id, 'name')), redate, [
          chosen && at > 0 && { label: 'Move up', keys: '⌥↑', run: () => moveOnHome(goal, -1) },
          chosen && at < shown.length - 1 && { label: 'Move down', keys: '⌥↓', run: () => moveOnHome(goal, 1) },
          chosen ? { label: 'Take off Home', run: () => setOnHome(goal, false) } : { label: 'Show only this one', hint: 'Home then shows the goals you choose', run: () => setOnHome(goal, true) },
          { label: 'Choose what shows here…', hint: 'In Settings', run: () => window.dispatchEvent(new CustomEvent('haligtree:settings-at', { detail: 'goals-home' })) },
          { label: 'Hide goals here', run: hideStrip }
        ])
        return (
          <RowMenu key={goal.id} items={menu}>
          <div role="button" tabIndex={0} data-strip-goal={goal.id} data-private={goal.private ? '' : undefined}
            onClick={() => (chime('open'), onOpen?.('goal', goal.id))}
            onKeyDown={(event) => {
              if (event.target !== event.currentTarget) return
              // ↵ opens it as a click does, with the same sound.
              if (event.key === 'Enter') return void (chime('open'), onOpen?.('goal', goal.id))
              // Among the chosen, ⌥↑ and ⌥↓ (or ⌥K and ⌥J) move it, as they move a row in any list of your own order.
              const by = !chosen ? 0 : isKey(event, '⌥↑', '⌥K') ? -1 : isKey(event, '⌥↓', '⌥J') ? 1 : 0
              if (!by) return
              event.preventDefault()
              moveOnHome(goal, by as -1 | 1)
              // The row keeps the keys as it moves: the same goal, in its new place.
              const id = goal.id
              requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-strip-goal="${CSS.escape(id)}"]`)?.focus())
            }}
            className="group/goal flex cursor-pointer flex-col gap-1.5 rounded-md px-2 py-1.5 text-control outline-none transition-colors hover:bg-foreground/[0.045] focus-visible:bg-foreground/[0.045]">
            <span className="flex min-w-0 items-center gap-2">
              <Flag className="size-3.5 shrink-0" style={{ color: warmth(Math.max(left, 0)) }} />
              <span className="private-text min-w-0 flex-1 truncate font-medium text-foreground">{goal.title}</span>
              {left < 0 ? (
                <>
                  <span className="shrink-0 font-medium text-foreground">Did you make it?</span>
                  <Answers item={goal} small />
                </>
              ) : (
                <>
                  <span {...loud(leftLoud(left), 'shrink-0 font-semibold tabular-nums')}>{left === 0 ? 'Today' : leftSaid(left)}</span>
                  <span className="hidden shrink-0 text-(--mf-muted-strong) @[36rem]/page:inline">· {goal.lastLog ? `last log ${ago(goal.lastLog)}` : 'no logs yet'}</span>
                </>
              )}
            </span>
            <GoalBar left={left} way={way} className="ml-5.5" />
          </div>
          </RowMenu>
        )
      })}
      {open.length > shown.length && (
        <button type="button" data-goal-more-count onClick={() => (chime('tap'), onOpen?.('view', 'goals'))} className="inline-flex min-h-6 items-center self-start rounded-md px-2 text-meta text-muted-foreground transition-colors duration-80 hover:bg-accent/60 hover:text-foreground">
          {open.length - shown.length} more {open.length - shown.length === 1 ? 'goal' : 'goals'}, in Goals →
        </button>
      )}
    </div>
  )
}

/** The goals a log can go to: the three nearest still ahead (one past its day wants an answer, not a log). */
export const goalsToLog = (all: Item[]): Item[] => openOnes(all).filter((one) => daysLeft(one.goalAt!) >= 0).slice(0, 3)

/**
 * The open goals, small, under the writing in the box: one click logs what
 * you wrote against that goal, nothing captured.
 */
export function GoalChips({ onPick, className = '', only }: { onPick: (goal: Item) => void; className?: string; /** Only the ones this says yes to: the box offers those its words are about. */ only?: (title: string) => boolean }): React.JSX.Element | null {
  const all = useLive(() => haligtree.items('goal'), [] as Item[], [], ['item'])
  // The three nearest still ahead: one past its day wants an answer, not a log.
  const open = goalsToLog(all).filter((one) => !only || only(one.title))
  if (!open.length) return null
  const short = (text: string): string => clip(text, 24) || 'New note'
  return (
    <div className={`flex min-w-0 flex-wrap items-center gap-1 text-xs text-muted-foreground ${className}`}>
      <span className="mr-0.5 flex shrink-0 items-center gap-1.5">
        <Flag className="size-3.5" />
        Log to
      </span>
      <AnimatePresence initial={false}>
        {open.map((goal, index) => (
          <motion.span key={goal.id} layout="position" initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.92 }}
            transition={{ duration: 0.18, delay: index * 0.025, ease: EASE }}>
            <Tip label={`${goal.title} · ${leftSaid(daysLeft(goal.goalAt!)).toLowerCase()}`}>
              <button type="button" onClick={() => onPick(goal)} data-private={goal.private ? '' : undefined}
                className="private-text max-w-48 truncate rounded-full border px-2 py-0.5 text-(--mf-muted-strong) transition-colors hover:border-foreground/30 hover:bg-accent hover:text-foreground">
                {short(goal.title)}
              </button>
            </Tip>
          </motion.span>
        ))}
      </AnimatePresence>
    </div>
  )
}

/** Words written in the box, logged against a goal; an open capture moves into it. Undoable. */
export async function logInto(goal: Item, from: { captureId?: string; text?: string }, onUndo?: () => void): Promise<boolean> {
  const log = await haligtree.addClue(goal.id, from.text ?? '', from.captureId)
  if (!log) {
    refuse(NOT_OPEN)
    return false
  }
  chime('mark')
  toast(`Logged to ${quoted(goal.title, 36)}`, () => void haligtree.dropClue(log).then(() => (chime('undo'), onUndo?.())))
  return true
}

