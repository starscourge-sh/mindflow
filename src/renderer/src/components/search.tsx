import { revealRow } from '@/lib/menu-keys'
import { TaskLink, TaskSite } from './haligtree/task-site'
import { BookMarked, Highlighter, Image as ImageIcon } from 'lucide-react'
import { showMediaFile } from '@/lib/media-files'
import { aimAt } from '@/lib/meeting'
import { useSeen } from '@/lib/reads-in'
import { Fragment, memo, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ComponentProps, type CSSProperties, type ReactNode } from 'react'
import { notes, smallPicture } from '@/lib/notes'
import { begun, plainOf, searchWords } from '@/lib/search-words'
import { TASK_KIND } from './haligtree/everything'
import { GoalFacts } from './haligtree/goals-view'
import { FLOAT } from '@/lib/float'
import { AnimatePresence, motion, useIsPresent, type Variants } from 'motion/react'
import { byKeys, EASE, motionNow, sheetMotion } from '@/lib/motion'
import { chime, click, step, type Cue } from '@/lib/sound'
import { allThemes, applyTheme, currentTheme, themeName, type Theme } from '@/lib/theme'
import { Swatch } from './theme/theme-picker'
import type { Editor, JSONContent } from '@tiptap/core'
import { FindAndReplacePluginKey } from '@tiptap/extension-find-and-replace'
import { NodeSelection } from '@tiptap/pm/state'
import { flushSync } from 'react-dom'
import { showIn } from '@/lib/same-words'

import { CAPTURE_TYPES, KINDS, kindOf, signOf } from '@/lib/kinds'
import { opensWith, whereFrom } from '@/lib/note-facts'
import { HaligtreeEditor } from './haligtree'
import { openingCaret } from './haligtree/haligtree-editor'
import { AskWho, Kbd, Rolling, Tags, Typed, Pressed } from './haligtree/ui'
import { Marked } from './haligtree/shortcut-sheet'
import { useWorking } from './haligtree/beam'
import { AliveIcon } from '@/components/ui/alive-icon'
import { MenuGlyph, menuIcon } from '@/components/ui/menu-icon'
import { IslandBox, useFold, useIslands } from './haligtree/islands'
import { MORE_STEP, ShowMore } from './haligtree/show-more'
import { CalendarDays, Command, Plus } from 'lucide-react'
import { Orb } from './haligtree/orb'
import { isReadable, isWebPdf, openArticle } from './pdf/pdf-reader'
import { FREE_SITES, prefixed, type FreeHit, type FreeSite } from '@/lib/free-sites'
import { canSplit } from '@/lib/split'
import { said as tell } from '@/lib/host'
import { usePdfCover } from './pdf/pdf-cover'
import { BookOpenText, ChevronRight, SearchX, SpellCheck, WifiOff } from 'lucide-react'
import MagnifierIcon from '@/components/ui/magnifier-icon'
import LayoutSidebarRightIcon from '@/components/ui/layout-sidebar-right-icon'
import { Chips } from './haligtree/display'
import { Highlight, useChosen } from './haligtree/glide'
import { Tip } from '@/components/haligtree/ui'
import { call, useLive, haligtree, whenInLine, type Pin, type Settings, type Task, type TaskFull } from '@/lib/haligtree'
import { Branches } from './haligtree/branches'
import { RowMenu, type RowItem } from './haligtree/row-menu'
import { taskMenu, useTaskNow } from './haligtree/tasks-view'
import { DOT_IN_LINE, SessionDot, spentSaid, useTaskTime } from './haligtree/task-time'
import { sideMenu, useFullMenu } from './haligtree/side-menu'
import { recentlyOpened } from '@/lib/open-today'
import { PriorityWord } from './haligtree/task-input'
import { BUCKETS, bucket, taskName, useEvery } from '@/lib/tasks'
import { FOUND_FEW } from '../../../main/kinds'
import { PRIORITY_NAMES } from '../../../main/task-words'
import { GlossLine, openGloss } from './haligtree/gloss-line'
import { age, dayjs, num, plural } from '../../../main/dates'
import { isKey, keyFor } from '@/lib/keys'
import { wordFor } from '@/lib/words'
import { ALL_WORDS, openWord } from './haligtree/term'
import { realMove } from '@/lib/real-move'
import { typeSaid } from '@/lib/capture-links'
import { EVENT_KIND, EventPeek } from './haligtree/calendar-events'
import { Sun } from 'lucide-react'
import { BookOpen, FileText, Gem, History } from '@/components/ui/icons'
import { usePickMixed } from './haligtree/pick-mixed'
import { PICKED } from './haligtree/row-shape'
import { runAt } from '@/lib/picked-run'
import { clip } from '../../../main/clip'
import { APP_NAME } from '../../../main/name'
import { hoverNote } from './haligtree/note-preview'
import { forgives, names, rank } from '@/lib/slash-rank'
import { goalLook } from '@/lib/goal-kind'
import { quoted } from '../../../main/clip'
import { frecency, typedKey, type Frecency, type Pick } from '../../../main/picks'
import { siteAt } from '../../../main/site-hosts'
import { Star } from 'lucide-react'

type Capture = Awaited<ReturnType<typeof window.api.captures.find>>[number]

/** Something to do from the palette, with the key that does it anywhere. */
/** `cue` is its sound, on/off for a switch; a tap when it says nothing. */
/** `typed`: kept out of the list until something is typed. `themes`: opens the theme list in place, and is handed the one kept. */
/** `choices`: one action that opens a short list in place, "Goal on screen…" and then which goal and how. */
/** `heard`: words typed that ask for it outright ("20 min"): the action they make goes first, in its place. */
/** `typedChoice`: in its list of choices, words typed that make one of their own (“40” for 40 minutes), offered first. */
export type Action = { label: string; /** What it does, said in the preview beside the list (or on the row in focus where there is none), and found by search: the label stays a short name. Every action has one, so the card beside the list is never empty. */ hint: string; /** What ⌥↵ does instead: the same, to the side ("Open in the reader" on an address). */ aside?: () => void; /** One of the few offered before anything is typed; the rest are found by typing. */ first?: boolean; /** Other words a person might search for it by, never shown: "dictate" for recording. */ words?: string; keys?: string; run: () => void; cue?: Cue | null; own?: boolean; typed?: boolean; themes?: (theme: Theme, was?: Theme) => void; choices?: () => Choice[]; typedChoice?: (typed: string) => Choice | null; heard?: (typed: string) => Action | null; icon?: ComponentProps<typeof AliveIcon>['icon']; /** Its own drawing before its name, in place of an icon: a project's mark in its colour, as the sidebar draws it. */ mark?: ReactNode; /** One of the rows a search with no match offers: what the words become. */ keep?: Keep; /** The box's words once it is picked, the palette staying open: a search word, taken whole (lib/search-words.ts). */ write?: string }
/** What words that match nothing can be kept as, from ⌘K. `box`: written into quick capture. */
export type Keep = 'note' | 'task' | 'question' | 'box'
const KEPT_AS: Record<Keep, string> = { note: 'as a note', task: 'as a task', question: 'as a question', box: 'in quick capture' }
/** One of an action's choices: what it does, and a quiet word on where it stands now. `mark`: its own drawing before its words (a book's mark in its colour). */
export type Choice = { label: string; note?: string; mark?: ReactNode; run: () => void; /** As an action's: written into the box, which stays. */ write?: string }

/** A row of ⌘K's "Look it up": a free site's line, one of its answers, one plain line on why there are none, or its ask under way.
 * `count`: a site asked as you type (“Look things up as I search”), folded to one row saying how many it found; `under`: one of
 * its answers, shown when that row is open, hung under it. `suggest`: the site's own "Did you mean", where it found nothing;
 * `waiting`: a site asked as you type and not yet answered, its room kept (the orb only once the wait is a real one). */
/** What main says back for a site's search (free-sites.ts): its answers, or why there are none. */
type FreeAnswer = { hits?: FreeHit[]; suggest?: string; offline?: true; failed?: true; resting?: number; gaveWay?: true }
/** A site that asked Haligtree to stop for a while (Wikimedia's "too many requests"), said as that, with when to try again. */
// When first, and short: a row of the list shows some 45 letters, and “…a pause after many searches” was cut mid-word there.
const resting = (site: FreeSite, seconds: number): string => `${site.word} again in ${seconds <= 90 ? plural(seconds, 'second') : plural(Math.ceil(seconds / 60), 'minute')}: it asked for a pause`
type Look = { site: FreeSite; hit?: FreeHit; said?: string; asking?: boolean; count?: number; under?: boolean; suggest?: string; waiting?: boolean }
/** A look row's own name among its section's, the same from one keystroke to the next, so a row that stays is never drawn afresh. */
const lookKey = (one: Look): string => one.waiting ? 'look:waiting' : `${one.site.id}:${one.hit?.href ?? (one.count !== undefined ? 'count' : one.suggest !== undefined ? 'suggest' : one.said ? 'said' : one.asking || one.waiting ? 'asking' : 'line')}`

/**
 * How "Look it up" takes what a site sends back (the user, 20 Nov 2026: "nothing smooth or delightful about how results
 * just pop in and consume space"). Only what arrives late moves: an answer opens its own room, 0 to its height, as it
 * fades in, so the rows under it glide down rather than jump, and the wait it replaces closes in the same beat, so the
 * section's height swaps in one movement. A few rows overlap by 30ms, then 25, then 20 (all in by 250ms). What a key
 * does (a letter typed, a line picked, a site's answers opened) is simply there, as is everything with Motion off;
 * with Reduce motion the rows only fade, nothing grows.
 */
const LOOK_DELAY = [0, 0.03, 0.055, 0.075, 0.09]
/** The orb in a room kept for an answer, once the wait is a real one (300ms, as search's own "Searching…"): a site that answers in a blink shows none. */
function RealWait({ label }: { label: string }): React.JSX.Element | null {
  const [real, setReal] = useState(false)
  useEffect(() => {
    const wait = setTimeout(() => setReal(true), 300)
    return () => clearTimeout(wait)
  }, [])
  return real ? <Orb label={label} className="animate-in fade-in-0 duration-200" /> : null
}
type Arrive = { late: boolean; step: number }
/**
 * One look row's room. Going (its wait answered, an answer gone by the next one), it is no longer a row while it closes:
 * nothing in it is lit, walked by the arrows, clicked or found as a look row, so the light lands on what came instead.
 */
function LookRoom({ arrive, children }: { arrive: Arrive; children: ReactNode }): React.JSX.Element {
  const present = useIsPresent()
  const room = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (present) return
    for (const one of room.current?.querySelectorAll('[data-search-at], [data-look], [data-look-asking]') ?? [])
      for (const name of ['data-search-at', 'data-look', 'data-look-asking', 'data-look-waiting']) one.removeAttribute(name)
  }, [present])
  return (
    <motion.div ref={room} data-look-room custom={arrive} variants={LOOK_ROW} initial={arrive.late ? 'away' : false} animate="here" exit="away" inert={!present} className="overflow-hidden">
      {children}
    </motion.div>
  )
}
const LOOK_ROW: Variants = {
  here: ({ late, step }: Arrive) => {
    const how = late ? motionNow() : 'none'
    return { opacity: 1, height: 'auto', transition: how === 'none' ? { duration: 0 } : { duration: 0.18, ease: EASE, delay: how === 'all' ? LOOK_DELAY[Math.min(step, LOOK_DELAY.length - 1)] : 0 } }
  },
  away: ({ late }: Arrive) => {
    const how = late ? motionNow() : 'none'
    return how === 'all' ? { opacity: 0, height: 0, transition: { duration: 0.16, ease: EASE } } : { opacity: 0, height: how === 'fade' ? 'auto' : 0, transition: { duration: 0 } }
  }
}

/** Room for the preview beside the list: the box's 640px window has none, so there it never shows. */
const ROOMY = '(min-width: 700px)'
const followRoomy = (change: () => void): (() => void) => {
  const query = matchMedia(ROOMY)
  query.addEventListener('change', change)
  return () => query.removeEventListener('change', change)
}

/** Words too small to name an action by themselves. */
const SMALL_WORDS = new Set(['the', 'a', 'an', 'of', 'to', 'in', 'on', 'and', 'or', 'for', 'is', 'it', 'my', 'at', 'by', 'with'])

/** One row per name, the first kept: before anything is typed, a capture made into a task is two things with one name,
 * and they stood twice in a row under Recent, both called a task (3 Dec pass). Searched, every match shows. */
const onePerName = (list: Capture[]): Capture[] => {
  const named = new Set<string>()
  return list.filter((one) => {
    const name = one.label.trim().toLowerCase()
    if (!name || !named.has(name)) return (named.add(name), true)
    return false
  })
}

/** How many of the notes opened last ⌘K lists under Recent before anything is typed. */
const RECENT_COUNT = 5
/** How many of the things picked most and most lately ⌘K lists under Suggested before anything is typed, and how many
 * it lifts there once words are typed that they were picked after before. */
const SUGGEST_COUNT = 5
const LEARNED_COUNT = 3

/**
 * ⌘K's picks (main/picks.ts), read once per window while it rests and kept here, each new pick added as it is made. Read
 * as ⌘K opened, the answer came in just before its first paint and drew the whole box a second time (and the actions
 * offered could change under the eye); kept, the box opens with them in one render. A book is changed by a relaunch, so
 * one window's picks are always its book's.
 */
let picksKept: Pick[] | null = null
let picksWeighed: Frecency | null = null
const weighedPicks = (): Frecency | null => (picksKept && (picksWeighed ??= frecency(picksKept)))
const readPicksOnce = (): void => {
  if (picksKept) return
  picksKept = []
  void call<Pick[]>('picks').then((list) => ((picksKept = [...list, ...(picksKept ?? [])]), (picksWeighed = null)), () => (picksKept = null))
}
const keepPick = (key: string, typed: string): void => {
  void call('picks:add', key, typed)
  picksKept = [{ key, typed: typedKey(typed), at: new Date().toISOString() }, ...(picksKept ?? [])]
  picksWeighed = null
}
if (typeof requestIdleCallback === 'function') requestIdleCallback(() => readPicksOnce(), { timeout: 5000 })

/** The islands searched results fall into, in the Inbox's order (writing first): its kinds by their names, a gem among the writing, then the rest. */
const ISLAND_ORDER = ['Notes', 'Gems', 'Passages', 'Questions', 'Goals', ...CAPTURE_TYPES.slice(1).map((type) => type.many), 'Events', 'Journal', 'Books and PDFs', 'Highlights', 'Web pages', 'Files', 'Sources', 'Close spellings']
/** Which island a result goes in: a capture by its kind (a to-do among the tasks), anything else by what it is; one
 * found only by a close spelling of the words in an island of its own, last, never among the matches. */
const islandOf = (one: Capture): string =>
  one.match === 'near' ? 'Close spellings'
    // A note marked to remember is a gem; a passage and a question are notes of their own kinds (kept things, 19 Dec),
    // each in its own island.
    : one.type === 'capture' && (one.kind === 'question' || one.kind === 'passage') ? kindOf(one.kind).many
    : one.type === 'capture' && one.remembered ? 'Gems'
    : one.type === 'capture' ? kindOf(one.kind).many
    // A question and a goal each under its own name: under "Gems" a question read as
    // gems they are not (13 Dec, read in a test's frames; GLOSSARY: a gem is an idea kept in your own words). A work
    // (a book, a play) under Sources, where its page is: among the notes, a note named with the words left the fifth
    // of Shakespeare's works behind "Show 1 more" (18 Dec).
    : ({ work: 'Sources', task: 'Tasks', goal: 'Goals', event: 'Events', day: 'Journal', pdf: 'Books and PDFs', highlight: 'Highlights', web: 'Web pages', media: 'Files' } as Record<string, string>)[one.type] ?? 'Notes'
const byKind = (list: Capture[]): [string, Capture[]][] => {
  const by = new Map<string, Capture[]>()
  for (const one of list) {
    const name = islandOf(one)
    const kept = by.get(name)
    if (kept) kept.push(one)
    else by.set(name, [one])
  }
  // An island holding a match by name comes before one found only in the words: "Why Rome" put Dorian Gray's note
  // (its table says "why") first, over the page called "Why Rome fell", and ↵ moved the line there (15 Dec). Among
  // equals, notes before pages before the rest, as ever.
  // And a name with the words together before one that only holds each of them somewhere (`loose`).
  const named = (list: Capture[]): number => (list.some((one) => one.match === 'name' && !one.loose) ? 0 : list.some((one) => one.match === 'name') ? 1 : 2)
  return [...by.entries()].sort(([a, one], [b, two]) => named(one) - named(two) || ISLAND_ORDER.indexOf(a) - ISLAND_ORDER.indexOf(b))
}
/** An island's own mark where it is not one of the Inbox's kinds. */
const ISLAND_ICON: Record<string, React.JSX.Element> = {
  Suggested: <Star aria-hidden className="size-4 shrink-0 text-muted-foreground" />,
  Recent: <History aria-hidden className="size-4 shrink-0 text-muted-foreground" />,
  Gems: <Gem aria-hidden className="size-4 shrink-0" style={{ color: 'var(--tt-color-text-purple)' }} />,
  Events: <CalendarDays aria-hidden className="size-4 shrink-0" style={{ color: 'var(--tt-color-text-blue)' }} />,
  Journal: <Sun aria-hidden className="size-4 shrink-0" style={{ color: 'var(--tt-color-text-orange)' }} />,
  PDFs: <FileText aria-hidden className="size-4 shrink-0" style={{ color: 'var(--tt-color-text-red)' }} />,
  Highlights: <Highlighter aria-hidden className="size-4 shrink-0" style={{ color: 'var(--tt-color-text-yellow)' }} />,
  'Web pages': <BookOpen aria-hidden className="size-4 shrink-0" style={{ color: 'var(--tt-color-text-blue)' }} />,
  Files: <ImageIcon aria-hidden className="size-4 shrink-0" style={{ color: 'var(--tt-color-text-purple)' }} />,
  'Close spellings': <SpellCheck aria-hidden className="size-4 shrink-0 text-muted-foreground" />
}

const NO_NAMES: Awaited<ReturnType<typeof notes.propNames>> = []
/**
 * Search, the way Notion's works: type, and the matches come up grouped by when
 * they were captured, with the one under the cursor previewed on the right.
 * Arrows move, Enter opens, Escape closes.
 */
export function Search({ onOpen: told, onAside: toldAside, onTab: toldTab, onClose, onKeep, keeps = ['note', 'task', 'question'], initial = '', actions: everyAction = [], placeholder, menus = true, takes, leaveOut, scope, choose: chooseFirst, inPane, inCard = false }: { /** Drawn over quick capture's card and no further, at the card's own size and corners: the window never grows for it and the chips round the card stay in sight. */ inCard?: boolean;/** Drawn inside a pane of the split (⌘\\) as its page, not over the window: no scrim, not a dialog, and Esc (onClose) closes the pane. What it opens takes the pane's place. */ inPane?: { title: string; lead: ReactNode; /** What Esc does here, said at the foot as the lead says it: over a page it goes back, on a new tab it closes the tab. */ esc?: string }; /** Opened straight on one action's choices, by its label (“Start focus…” from its key anywhere). */ choose?: string; /** Opened about one thing (a task picked on the Calendar): its name before the words, and only its actions until ⌫ leaves it. */ scope?: { label: string; actions: Action[] }; onOpen: (type: string, id: string) => void; /** ⌥↵: open it beside the page, in a pane of its own (the main window's split view). */ onAside?: (type: string, id: string) => void; onTab?: (type: string, id: string) => void; onClose: () => void; /** Words that match nothing, kept as something new (Arc's "search or make"). */ onKeep?: (as: Keep, text: string) => void; keeps?: Keep[]; initial?: string; actions?: Action[]; placeholder?: string; /** A right click on a result offers what its list's would; off where a pick is all a result is for. */ menus?: boolean; /** Only these types are looked through: a picker offers what its pick can go in, never a row it would refuse. */ takes?: string[]; /** Left out of the list: the note a block is moved from. */ leaveOut?: (type: string, id: string) => boolean }): React.JSX.Element {
  // A file added to Media with no note has no page of its own: it opens on its tile in Media, from any window. Where a pick is all a result is for, the picker decides.
  // Each pick remembered with the words typed before it (main/picks.ts): what is picked most and most lately, and what
  // was picked after the same words, comes first next time. ⌘K's own picks only, never a picker's.
  const remember = (key: string): void => void (menus && keepPick(key, query))
  const onOpen = (type: string, id: string): void => (remember(`${type}:${id}`), type === 'media' && menus ? (showMediaFile(id), onClose()) : told(type, id))
  // A highlight has no page of its own to put beside this one or in a tab: it opens its book, at its place (item 114).
  const onAside = toldAside && ((type: string, id: string): void => (type === 'highlight' ? onOpen(type, id) : (remember(`${type}:${id}`), type === 'media' && menus ? (showMediaFile(id), onClose()) : toldAside(type, id))))
  const onTab = toldTab && ((type: string, id: string): void => (type === 'highlight' ? onOpen(type, id) : (remember(`${type}:${id}`), type === 'media' && menus ? (showMediaFile(id), onClose()) : toldTab(type, id))))
  const [query, setQuery] = useState(initial)
  // The picks, kept in the window (picksKept above): the actions are weighed here, in the same render as the box opens;
  // what it finds comes weighed from the reading thread.
  const [weighed] = useState(() => (menus ? (readPicksOnce(), weighedPicks()) : null))
  const [scoped, setScoped] = useState(!!scope)
  const actions = scoped && scope ? scope.actions : everyAction
  // A free site's prefix and a space before the words ("w roman empire"): that site searched alone, its line the only row.
  const pre = !scoped && menus ? prefixed(query.trim()) : null
  // The words the list on screen answers. A reply for words since changed is
  // dropped: a slow search must not land over a quicker, newer one.
  const [searched, setSearched] = useState<string | null>(null)
  // Going away (AnimatePresence plays the exit): the keys and the clicks are
  // the page's again at once, and nothing here still counts as a dialog.
  const present = useIsPresent()
  const [sheet] = useState(() => sheetMotion(byKeys()))
  useEffect(() => void (!present && box.current?.blur()), [present])
  // Opening search sends out one ping.
  // ...and puts away a page's own card left open under it (an event opened on the Calendar sat over ⌘K, the user,
  // 22 Nov): one floating thing at a time.
  useEffect(() => void (!inPane && (chime('search'), window.dispatchEvent(new Event('haligtree:palette')))), []) // eslint-disable-line react-hooks/exhaustive-deps
  // In a pane, whatever is picked replaces the picker there: nothing to close first.
  const leave = (): void => void (!inPane && onClose())
  const [found, setFound] = useState<Capture[]>([])
  // A search still out after 300ms: the last words' results go, and the orb
  // says it is looking. A quick one never shows either.
  const [slow, setSlow] = useState(false)
  // A search past a moment turns the beam too.
  useWorking(slow)
  // Notion's chips under the box: names only, one type of thing, one kind.
  const [titleOnly, setTitleOnly] = useState(false)
  const [types, setTypes] = useState<string[]>([])
  const [kinds, setKinds] = useState<string[]>([])
  const chipped = titleOnly || types.length > 0 || kinds.length > 0
  // How many rows are asked for: a common word brings the first lot, “Show 100 more” under them the next, and other
  // words or chips start again from the first.
  const [wide, setWide] = useState({ of: '', most: FOUND_FEW })
  const askedFor = JSON.stringify([query, titleOnly, types, kinds])
  const most = wide.of === askedFor ? wide.most : FOUND_FEW
  const flip = (list: string[], id: string): string[] => (list.includes(id) ? list.filter((one) => one !== id) : [...list, id])
  // The words that narrow a search (`rating:5`, `kind:quote`): this book's own, so none is offered that finds nothing.
  const inUse = useLive(() => (menus ? notes.propNames() : Promise.resolve([])), NO_NAMES, [menus])
  const narrows = useMemo(() => searchWords(KINDS.map((one) => one.label), inUse), [inUse])
  const words = plainOf(query, narrows)
  const narrowed = words.length < query.trim().split(/\s+/).filter(Boolean).length
  // A highlight is opened in its book, never picked as a place to put or link something (menus off: a pick is all a result is for).
  const matching = (slow ? [] : found).filter((one) => (menus || one.type !== 'highlight') && !leaveOut?.(one.type, one.id))
  // Before anything is typed, what you pick most and most lately comes first, under Suggested (Raycast's), then the
  // notes you opened last, under Recent. Typed, what you picked after these same words before ("ke" and then Kepler)
  // is lifted out of its kind, under Suggested.
  const [opened] = useState(() => recentlyOpened(RECENT_COUNT))
  const suggested = query.trim()
    ? matching.filter((one) => one.picked).sort((a, b) => (b.picked ?? 0) - (a.picked ?? 0)).slice(0, LEARNED_COUNT)
    : matching.filter((one) => one.used).sort((a, b) => (b.used ?? 0) - (a.used ?? 0)).slice(0, SUGGEST_COUNT)
  const recent = query.trim() ? [] : opened.map((key) => matching.find((one) => `${one.type}:${one.id}` === key)).filter((one): one is Capture => !!one && !suggested.includes(one))
  const rest = matching.filter((one) => !suggested.includes(one) && !recent.includes(one))
  const results = [...suggested, ...recent, ...rest]
  const left = found.at(-1)?.left ?? 0
  // The Inbox's islands: before typing, one of what was opened and kept last; searched, one a kind, in the Inbox's
  // order, each its best matches first (main/captures.ts ranks them), a few showing and "Show N more" under them.
  const toIslands = useIslands('cmdk', true)
  const { groups: islandGroups, islands } = toIslands(pre ? [] : [['Suggested', suggested], ...(query.trim() ? byKind(rest) : [['Recent', onePerName([...suggested, ...recent, ...rest]).filter((one) => !suggested.includes(one))] as [string, Capture[]]])])
  // The rows the islands show, in order: what the arrows, Enter and ⇧↵ walk.
  const rowsShown = islandGroups.flatMap(([, list]) => list)
  // Raycast's ⌘K: what you can do comes first, matched by the same words,
  // then what you have written. One list, one cursor.
  // Typed, the open note's own actions come before places to go: "Archive"
  // with a note open means archive it, not the Archived list.
  // A word of Haligtree's own and a ?, "gloss?", asks what it means here: its
  // note comes first. A ? alone is left to search as before.
  const asked = query.trim().endsWith('?') ? wordFor(query.trim().slice(0, -1)) : undefined
  // Searched, and nothing anywhere has those words: Arc's command bar never
  // ends there. The words can be kept as something new, a question first
  // when they end in a question mark.
  const typed = query.trim()
  const said = clip(typed, 40)
  // Answered by the last words searched, as the results are, not only once the box's words catch up: waiting for them
  // took the Keep rows away at every letter and put them back a moment later, so the list, the pane beside it and
  // Enter's word under it ("keep", "ask") flickered the whole time you typed (the owner, 16 Dec: "not a big fan of this").
  const keeping = !!onKeep && !scoped && !pre && !!typed && !narrowed && !!searched?.trim() && !slow && !results.length
    ? (typed.endsWith('?') ? [...keeps.filter((one) => one === 'question'), ...keeps.filter((one) => one !== 'question')] : keeps)
      .map((as): Action => ({ label: `Keep ${quoted(said, 80)} ${KEPT_AS[as]}`, hint: 'Nothing is called that yet: Enter keeps it', keep: as, cue: null, run: () => onKeep?.(as, typed) }))
    : []
  const heard = typed ? actions.flatMap((one) => one.heard?.(typed) ?? []) : []
  // The actions answer the same words as the results under them, so the two change together, in one
  // frame, when a reply lands: matched to the box instead, they changed a frame early and the Enter
  // word under the list rolled twice a letter.
  const settled = searched ?? ''
  const settledWords = plainOf(settled, narrows)
  // Actions answer the words that mean something: "the" alone offered three theme switches above every note, as it
  // starts "Theme" (3 Dec pass). The small words still find notes; they never call up an action on their own.
  const meant = settledWords.filter((word) => !SMALL_WORDS.has(word))
  // A place is ranked by its own name too, not only by "Go to …": "goals" ↵ went to “Goals on Home…”, whose name starts
  // with the word, instead of the Goals page (week-walk, 13 Dec).
  // Worked out once each, not at every comparison of the sort below: that took 26 ms of each letter typed (23 Dec).
  const ranks = new Map<Action, number>()
  const named = (one: Action): number => {
    const known = ranks.get(one)
    if (known !== undefined) return known
    const at = Math.min(...[one.label, one.label.replace(/^Go to /, '')].map((title) => rank({ title, group: '', hint: one.hint, keywords: one.words?.split(' ') }, settledWords.join(' ')) ?? 8))
    ranks.set(one, at)
    return at
  }
  const saysOf = (one: Action): string => `${one.label} ${one.hint ?? ''} ${one.words ?? ''}`
  // How much each action is picked, and picked after these words (main/picks.ts).
  const learnedNow = weighed?.learned(settled) ?? {}
  const usedOf = (one: Action): number => weighed?.used[`action:${one.label}`] ?? 0
  const learnedOf = (one: Action): number => learnedNow[`action:${one.label}`] ?? 0
  // A web address typed or pasted: the reader first, as every link's own menu offers it (pdf-reader.tsx, isReadable).
  // Its sound is the reader's own page turn, as it opens.
  const address = !scoped && isReadable(typed) ? typed : null
  const acting: Action[] = pre ? [] : [
    ...(address ? [{ label: 'Open in the reader', hint: `${siteAt(address) || 'The page'}, ${isWebPdf(address) ? 'its PDF read here' : 'read here as an article'}, kept with your notes`, cue: null, run: () => openArticle(address), aside: canSplit() ? () => openArticle(address, undefined, 'aside') : undefined }] : []),
    ...(asked ? [{ label: `What ${APP_NAME} means by ${asked.forms[0]}`, hint: asked.line, cue: null, run: () => openWord(asked.id) }] : []),
    ...heard,
    ...[...actions, { label: `${APP_NAME}’s words`, hint: 'What its own names mean', typed: true, cue: null, run: () => openWord(ALL_WORDS) }]
      .filter((one) => !(heard.length && one.heard) && (!one.typed || settled.trim()) && (!settled.trim() || meant.length > 0) && forgives(meant.join(' '), saysOf(one)))
      // Then the best answer first, as the / menu ranks (lib/slash-rank.ts): the words as its name before the words only
      // in another's hint ("Add many cards at once" before "New deck", whose hint says "add many at once").
      // Picked after these words before, first; then the best answer; then the one picked most and most lately.
      // Before typing: the page's own first, then the ones you pick most.
      // A line whose name (or its own keywords) answers the words always comes before one that answers only in its hint
      // or not by a word's start, whatever note is open: "Inbox" with an Inbox note open is “Go to Inbox”, never one of
      // the note's own lines whose hint says “Inbox” (19 Dec: the clue line, “A clue to a question…” then, its hint “out of the Inbox”, took
      // Enter and opened its picker). Among lines that answer alike, the open note's own first, as before.
      .sort((a, b) => (settled.trim() ? Number(named(a) >= 5) - Number(named(b) >= 5) || Number(!!b.own) - Number(!!a.own) || learnedOf(b) - learnedOf(a) || named(a) - named(b) || usedOf(b) - usedOf(a) : Number(!!b.own) - Number(!!a.own) || usedOf(b) - usedOf(a)))
      // Before typing, only the few most used (the page's own first), as Raycast opens: the rest are a word away.
      .filter((one, _, all) => settled.trim() || scoped || !all.some((each) => each.own || each.first) || one.own || one.first || usedOf(one) > 0)
      .slice(0, settled.trim() ? 4 : scoped ? 12 : 6),
    // A search word begun ("rat") or waiting for its value ("kind:"): offered last, and never what Enter does while
    // there is anything else for it to do (`offered` below).
    ...(menus && !scoped ? begun(settled, narrows) : []).map((one): Action => ({ label: one.write.endsWith(':') ? `Search by ${one.write.split(/\s/).pop()!.slice(0, -1).replace(/-/g, ' ')}, like ${one.example}` : one.example, hint: one.says, icon: MagnifierIcon, write: one.write, run: () => {} }))
  ]
  // An action found only by a slip of the keys, or by letters in the middle of its words, is a guess: a note holding the
  // words as typed is what Enter opens. “Mnemo” is one letter from “memo”, so ↵ began a voice note instead of opening
  // “Mnemosyne's problem”; “Ze” stands in “Customize sidebar…”, before every note whose name begins with it (23 Dec).
  const asTyped = results.some((one) => one.match !== 'near')
  const guess = (one: Action): boolean => asTyped && actions.includes(one) && !names(meant.join(' '), saysOf(one))
  const offered = acting.every((one) => one.write !== undefined || guess(one))
  // An action the words name ("What's new") is what Enter does; keeping the words as a note comes after it.
  const keepFirst = offered
  // Each its own island, folded or open as last left: a folded one's rows are out of the arrows' way.
  const actionsIsland = useFold('cmdk.actions', { total: acting.length })
  const keepIsland = useFold('cmdk.keep', { total: keeping.length })
  const actingShown = actionsIsland.folded ? [] : acting
  const keepingShown = keepIsland.folded ? [] : keeping
  const doing = keepFirst ? [...keepingShown, ...actingShown] : [...actingShown, ...keepingShown]
  const [at, setAt] = useState(0)
  // Each answer puts the light on the top row; on a thing picked after these words before, ahead of any action picked
  // after them, when there is one (the 4th "ke" lands on Kepler, wherever its island stands).
  const thingFirst = offered ? !!results.length : !!suggested[0]?.picked && suggested[0].picked > Math.max(0, ...acting.map(learnedOf))
  const [litFor, setLitFor] = useState<string | null>(null)
  if (litFor !== searched) {
    setLitFor(searched)
    setAt(thingFirst ? doing.length : 0)
  }
  // Wikipedia and the other free sites, a line each under your own results, as Raycast's fallback commands: nothing
  // is sent to a site until its line is picked (↵ or a click), then only the words typed; or, with “Look things up as I
  // search” on, as you type, to the ticked sites whose terms allow it (below). Its answers take the line's
  // place, or one plain line says it could not be reached; words typed since bring the line back.
  const lookWords = pre?.words ?? typed
  const lookSites = pre ? [pre.site] : menus && !scoped && !address && lookWords.length > 1 && !narrowed ? FREE_SITES : []
  const [outside, setOutside] = useState<{ site: FreeSite['id']; words: string; hits: FreeHit[] | null; suggest?: string; offline?: boolean; failed?: boolean; resting?: number } | null>(null)
  // “Look things up as I search” (Settings, off at first): the ticked sites whose terms allow it are asked once your own
  // results are in, with the words typed and nothing else. Each that found something is one folded row under your
  // results ("Wikipedia · 5 results ›"); one that found nothing shows nothing (or its own "Did you mean"); one that did not answer keeps its line,
  // which asks again and says why. The last answer stays until the next one lands, so nothing blinks as you type.
  const settings = useLive(haligtree.settings, null as Settings | null)
  const asYouType = settings?.lookAsYouSearch && !pre ? lookSites.filter((one) => one.asYouType && (settings.lookSources ?? []).includes(one.id)) : []
  const [typedAsk, setTypedAsk] = useState<Partial<Record<FreeSite['id'], { words: string; hits?: FreeHit[]; suggest?: string; resting?: number }>>>({})
  const [openSites, setOpenSites] = useState<FreeSite['id'][]>([])
  // Counted up each time a site's answer lands: the render it lands in is the only one whose new rows move (LOOK_ROW).
  const [landed, setLanded] = useState(0)
  const landedSeen = useRef(landed)
  const late = landed !== landedSeen.current
  useEffect(() => void (landedSeen.current = landed), [landed])
  const typedSites = asYouType.map((one) => one.id).join(' ')
  useEffect(() => {
    if (!typedSites || searched !== query) return
    let old = false
    for (const site of asYouType)
      void call<FreeAnswer>('free:search', site.id, lookWords).then((got) => {
        // A letter typed since took this ask's place in the site's line: the newer words' answer is the one to show.
        if (old || got.gaveWay) return
        setTypedAsk((now) => ({ ...now, [site.id]: { words: lookWords, hits: got.hits, suggest: got.suggest, resting: got.resting } }))
        setLanded((n) => n + 1)
      })
    return () => void (old = true)
  }, [searched, typedSites]) // eslint-disable-line react-hooks/exhaustive-deps
  // Asked as you type, the sites answer in their own order and in their own time: each shows only once every site above
  // it has answered, so an answer only ever grows the section under what is there, never pushes in above it. Until then
  // one row keeps the room, where the first site still out will go.
  const firstOut = asYouType.findIndex((site) => !typedAsk[site.id])
  const lookRows: Look[] = lookSites.flatMap((site): Look[] => {
    const got = outside?.site === site.id && outside.words === lookWords ? outside : null
    const typedAt = asYouType.indexOf(site)
    if (!got && typedAt >= 0 && firstOut >= 0 && typedAt >= firstOut) return typedAt === firstOut ? [{ site, waiting: true }] : []
    const typedGot = typedAt >= 0 ? typedAsk[site.id] : undefined
    if (!got && typedGot) {
      if (typedGot.resting) return [{ site, said: resting(site, typedGot.resting) }]
      if (!typedGot.hits) return [{ site }]
      if (!typedGot.hits.length) return typedGot.suggest ? [{ site, suggest: typedGot.suggest, said: `${site.word} has nothing by that name` }] : []
      return [{ site, count: typedGot.hits.length }, ...(openSites.includes(site.id) ? typedGot.hits.map((hit) => ({ site, hit, under: true })) : [])]
    }
    if (!got) return [{ site }]
    if (got.offline) return [{ site, said: `${site.word} cannot be reached: this Mac is offline` }]
    if (got.resting) return [{ site, said: resting(site, got.resting) }]
    if (got.failed) return [{ site, said: `${site.word} did not answer just now` }]
    if (!got.hits) return [{ site, asking: true }]
    if (!got.hits.length) return [{ site, said: `${site.word} has nothing by that name`, suggest: got.suggest }]
    return got.hits.map((hit) => ({ site, hit }))
  })
  const lookIsland = useFold('cmdk.look', { total: lookRows.length })
  const lookShown = lookIsland.folded ? [] : lookRows
  // Asked: the light goes to its first answer (or its line saying why there is none) when it comes.
  const landOn = useRef<string | null>(null)
  const askSite = (site: FreeSite, words = lookWords): void => {
    chime('tap')
    landOn.current = site.id
    setOutside({ site: site.id, words, hits: null })
    void call<FreeAnswer>('free:search', site.id, words).then((got) => {
      if (got.gaveWay) return
      setOutside((now) => (now?.site === site.id && now.words === words ? { site: site.id, words, hits: got.hits ?? null, suggest: got.suggest, offline: !!got.offline, failed: !!got.failed, resting: got.resting } : now))
      setLanded((n) => n + 1)
    })
  }
  // Several results picked (⇧-click, or ⌘A once the words are all selected), to make tasks of or queue together.
  // The box keeps ⌘A for its words: the first press selects them, the next picks every result.
  const several = usePickMixed(results.map((one) => ({ type: one.type, id: one.id, title: one.label, status: one.status })), { keys: false })
  // A result's right click: a task's menu as on Today, a note's as in the sidebar.
  // Maybe's too, found as every task is: one waiting there had neither a task's menu nor its marks (23 Dec).
  const tasks = useEvery(useLive(haligtree.tasks, [] as Task[]))
  const pins = useLive(haligtree.pins, [] as Pin[])
  const fullMenu = useFullMenu()
  const taskNow = useTaskNow()
  // The session running on a task, for its dot among a task row's marks (task-time.tsx).
  const taskTime = useTaskTime()
  const menuOf = (one: Capture): RowItem[] => {
    const task = one.type === 'task' ? tasks.find((each) => each.id === one.id) : null
    // An event found: its own menu is on the Calendar; here it opens.
    if (one.type === 'event') return [{ label: 'Open on the Calendar', run: () => onOpen('event', one.id) }]
    // A journal day found: its page opens.
    if (one.type === 'day') return [{ label: 'Open in the Journal', run: () => onOpen('day', one.id) }]
    // A book you keep: its one menu (book-menu.tsx `bookMenu`). A web page, or a PDF not kept: it opens in the reader.
    const book = one.type === 'pdf' ? fullMenu('pdf', one.id, () => onOpen('pdf', one.id), onClose) : null
    if (book) return several.menu(one) ?? book
    if (one.type === 'highlight') return [{ label: 'Open in the reader', run: () => onOpen(one.type, one.id) }]
    if (one.type === 'pdf' || one.type === 'web') return [{ label: 'Open in the reader', run: () => onOpen(one.type, one.id) }, ...(onAside ? [{ label: 'Open in the reader to the side', run: () => onAside(one.type, one.id) }] : [])]
    if (one.type === 'media') return [{ label: 'Show in Files', run: () => onOpen(one.type, one.id) }]
    const own = task
      ? taskMenu(task, { open: () => onOpen('task', one.id), now: taskNow })
      : fullMenu(one.type, one.id, () => onOpen(one.type, one.id)) ?? sideMenu(one.type, one.id, one.label, { onOpen, pinned: pins.some((pin) => pin.id === one.id), kind: one.kind, status: one.status })
    return several.menu(one) ?? [...own, ...several.rowItems(one)]
  }
  // What a kept row's clicks and menu reach for: always this render's, though the row was drawn earlier.
  const live = useRef({ menuOf, several, onOpen, doing: doing.length })
  live.current = { menuOf, several, onOpen, doing: doing.length }
  // Tab on a result asks who said it, without leaving search.
  const [asking, setAsking] = useState(false)
  const box = useRef<HTMLInputElement>(null)
  // In a pane, the page is unseen until its reads are in (page-swap.tsx), and an unseen box takes no focus: it takes the keys the moment it is seen.
  const seen = useSeen()
  useEffect(() => void (inPane && seen && box.current?.focus({ preventScroll: true })), [seen]) // eslint-disable-line react-hooks/exhaustive-deps
  // Notion's highlight pane: on by default, and a button to put it away.
  const [pane, setPane] = useState(true)
  const roomy = useSyncExternalStore(followRoomy, () => matchMedia(ROOMY).matches) && !inCard
  // This box, by name: of its asks, one main has not begun gives way to the next letter's.
  const asker = useId()
  const lookFor = (): Promise<Capture[]> => window.api.captures.find(query, takes, asker, { titles: titleOnly, chips: types, kinds, most })
  useEffect(() => {
    let old = false
    const late = setTimeout(() => setSlow(true), 300)
    // Asked at every letter, at once: a reply for words since changed is dropped, so an older one never lands over a newer.
    void lookFor().then((list) => {
      if (old) return
      clearTimeout(late)
      setSlow(false)
      setFound(list)
      setSearched(query)
    })
    return () => {
      old = true
      clearTimeout(late)
    }
  }, [askedFor, most]) // eslint-disable-line react-hooks/exhaustive-deps
  // The kinds are many: one Kind chip opens them.
  const [kindsOpen, setKindsOpen] = useState(false)
  useEffect(() => setAt(0), [titleOnly, types, kinds])
  // The highlighted result stays in view as the arrows move it; new words start their list at its top, wherever the last was scrolled to.
  useEffect(() => {
    revealRow(document.querySelector('[data-search-at]'))
  }, [at, rowsShown.length, query])
  const current = at >= doing.length ? rowsShown[at - doing.length] : undefined
  const action = at < doing.length ? doing[at] : undefined
  const look = at >= doing.length + rowsShown.length ? lookShown[at - doing.length - rowsShown.length] : undefined
  useEffect(() => {
    if (!outside || (!outside.hits && !outside.offline && !outside.failed) || landOn.current !== outside.site) return
    landOn.current = null
    const first = lookShown.findIndex((one) => one.site.id === outside.site)
    if (first >= 0) setAt(doing.length + rowsShown.length + first)
  }, [outside]) // eslint-disable-line react-hooks/exhaustive-deps
  /** A look row picked: an answer opens in the reader (to the side on ⌥, a new tab on ⌘); a line asks its site. */
  const runLook = (one: Look, how?: 'aside' | 'tab'): void => {
    if (one.asking || one.waiting) return
    // The site's "Did you mean": its words take the box's place, and the site is asked them (as you type, by the box's own ask).
    if (one.suggest !== undefined) {
      setQuery(pre ? `${pre.site.prefix} ${one.suggest}` : one.suggest)
      if (!asYouType.includes(one.site)) askSite(one.site, one.suggest)
      return
    }
    // A site's folded answers: opened or folded again, the light staying on its row.
    if (one.count !== undefined) {
      const open = openSites.includes(one.site.id)
      chime(open ? 'fold' : 'slide')
      return setOpenSites(open ? openSites.filter((id) => id !== one.site.id) : [...openSites, one.site.id])
    }
    // A site never asked by the app: its own search, where it builds it.
    if (!one.hit) return askSite(one.site)
    leave()
    openArticle(one.hit.href, undefined, how)
  }
  // An action's own short list, opened in place: typed to narrow, Enter picks.
  const [choosing, setChoosing] = useState<{ action: Action; list: Choice[] } | null>(() => {
    const action = chooseFirst ? everyAction.find((one) => one.label === chooseFirst && one.choices) : undefined
    return action ? { action, list: action.choices!() } : null
  })
  const [choiceQuery, setChoiceQuery] = useState('')
  const [choiceAt, setChoiceAt] = useState(0)
  const total = doing.length + rowsShown.length + lookShown.length
  // One size and one shape from the moment it opens: the filters are always
  // there, and the preview half stays put whatever is highlighted, so
  // nothing grows or jumps as the arrows move or a letter is typed.
  const shown = pane && roomy && !choosing && !inPane
  const preview = shown && !!current
  // A gloss on anything found, a task included: there it lands in the task's log.
  const glossable = !!current && current.type !== 'day'
  // ⌘; pressed with the preview put away: the line opens under the row instead.
  const [glossing, setGlossing] = useState(false)
  useEffect(() => setGlossing(false), [current?.id])
  const backToBox = (): void => (setGlossing(false), box.current?.focus())
  // A modal holds the keys while it is open: a note under it taking focus back
  // (a right-click menu that opened search closes, and hands focus to its note)
  // would leave Esc and typing going to the note.
  useEffect(() => {
    // A pane's search is a page beside the note, not over it.
    if (inPane) return
    const keep = (event: FocusEvent): void => {
      const target = event.target as HTMLElement | null
      if (target?.closest?.('.ProseMirror') && !box.current?.closest('[role="dialog"]')?.contains(target)) box.current?.focus()
    }
    document.addEventListener('focusin', keep)
    return () => document.removeEventListener('focusin', keep)
  }, [!!inPane]) // eslint-disable-line react-hooks/exhaustive-deps
  // "Change theme…" turns the palette into the themes, each worn as the
  // highlight passes it; Enter keeps one, Escape puts the old one back.
  const [picking, setPicking] = useState<Action | null>(null)
  /** The lit row, where what it shows is its words (NotePreview): a note, a gem, a page, a goal, a day. */
  const noted = current && !picking && !OWN_PEEK.has(current.type) ? current : null
  const ownChoice = choosing && choiceQuery.trim() ? choosing.action.typedChoice?.(choiceQuery) ?? null : null
  const choices = choosing ? [...(ownChoice ? [ownChoice] : []), ...choosing.list.filter((one) => choiceQuery.trim().toLowerCase().split(/\s+/).every((word) => `${one.label} ${one.note ?? ''}`.toLowerCase().includes(word)))] : []
  const unchoose = (): void => (chime('fold'), setChoosing(null))
  const write = (words: string): void => (chime('tap'), setChoosing(null), setQuery(words), box.current?.focus())
  const choose = (one: Choice): void => {
    if (one.write !== undefined) return write(one.write)
    leave()
    one.run()
  }
  const [themeQuery, setThemeQuery] = useState('')
  const [themeAt, setThemeAt] = useState(0)
  // The theme worn before the list opened; cleared once one is kept.
  const before = useRef<Theme | null>(null)
  const worn = useRef<Theme | null>(null)
  const themes = picking ? allThemes().filter((one) => themeName(one).toLowerCase().includes(themeQuery.trim().toLowerCase())) : []
  const theme = themes[themeAt] as Theme | undefined
  useEffect(() => {
    if (!picking || !theme || theme === worn.current) return
    worn.current = theme
    // Each theme its own note, as in the options menu: passing them is a scale.
    step(allThemes().indexOf(theme))
    applyTheme(theme, false)
  }, [picking, theme])
  useEffect(() => {
    revealRow(document.querySelector('[data-theme-at]'))
  }, [themeAt, picking])
  // Closed mid-way (a click outside), the old theme comes back too.
  useEffect(() => () => void (before.current && applyTheme(before.current, false)), [])
  const pickTheme = (action: Action): void => {
    chime('slide')
    before.current = worn.current = currentTheme()
    setThemeQuery('')
    setThemeAt(Math.max(allThemes().indexOf(before.current), 0))
    setPicking(action)
  }
  const unpick = (): void => {
    chime('fold')
    if (before.current) applyTheme(before.current, false)
    before.current = null
    setPicking(null)
  }
  // Esc backs out with the keys anywhere in the window, not only in the box: over another app a press on the box's
  // row began the window's drag, so the box never had the keys, Esc reached nothing, and the window's own Esc stood
  // down for this dialog (16 Nov). Inside the search its own rows and boxes answer Esc first, one step at a time.
  useEffect(() => {
    if (!present || inPane) return
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      if (event.target instanceof Element && event.target.closest('[aria-label="Search"]')) return
      event.preventDefault()
      if (choosing) unchoose()
      else if (picking) unpick()
      else (chime('fold'), onClose())
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  const keep = (one: Theme): void => {
    const was = before.current ?? undefined
    before.current = null
    chime('settled')
    leave()
    picking?.themes?.(one, was)
  }
  // An action with nothing more to say than its name: a word asked about says what it means instead.
  const plain = !picking && !current && action && !action.keep && !(asked && action === doing[0]) ? action : undefined
  // One light for the rows, travelling to the one the pointer or the arrows reach.
  const rows = useRef<HTMLDivElement>(null)
  const lit = useChosen(rows, '[data-search-at], [data-theme-at], [data-choice-at]', `${picking ? 'theme' : choosing ? 'choice' : 'row'}:${picking ? themeAt : choosing ? choiceAt : at}`)
  const run = (action: Action, aside = false): void => {
    if (action.write !== undefined) return write(action.write)
    if (action.themes) return (remember(`action:${action.label}`), pickTheme(action))
    if (action.choices) {
      remember(`action:${action.label}`)
      chime('slide')
      setChoiceQuery('')
      setChoiceAt(0)
      return setChoosing({ action, list: action.choices() })
    }
    // null: the action sounds for itself (the sound switch, the panel).
    if (action.cue !== null) chime(action.cue ?? 'tap')
    if (!action.keep) remember(`action:${action.label}`)
    leave()
    ;(aside && action.aside ? action.aside : action.run)()
  }

  // Every search word this book answers, each with one to copy: picked, it is written into the box after what is there.
  const searchBy: Action = { label: 'Search by…', hint: 'A kind, an author, a rating or any property your notes have', run: () => {},
    choices: () => narrows.map((one) => ({ label: one.example, note: one.says, run: () => {}, write: `${query.trim()} ${one.word}:`.trimStart() })) }

  // One action's row, at `index` among the rows the arrows walk.
  const actionRow = (one: Action, index: number): React.JSX.Element => (
              <button
                key={one.label}
                type="button"
                className="relative flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left"
                data-search-at={index === at || undefined}
                onMouseMove={(event) => realMove(event) && setAt(index)}
                onClick={() => run(one)}
              >
                {/* Its icon, as in the menus, and its name alone: what it does is said beside the list, or on this row alone while it is in focus where there is no room for that. */}
                {one.mark ?? (one.icon ? <AliveIcon key={one.label} icon={one.icon} size={14} className="shrink-0 text-muted-foreground" /> : <MenuGlyph label={one.label} small />)}
                <span data-action-label className="min-w-0 truncate">{one.label}</span>
                <span data-action-hint className="min-w-0 flex-1 truncate text-muted-foreground">{!shown && index === at ? one.hint : null}</span>
                {one.keys && <span className="flex shrink-0 gap-0.5"><Pressed keys={one.keys} each /></span>}
              </button>
  )
  // One result's row: `index` among the results showing, `island` the one it is drawn in.
  const resultRow = (capture: Capture, index: number, island: string): React.JSX.Element => {
              const kind = lookOf(capture)
              const on = index + doing.length === at
              // Its place among the picked rows next to it in its own island (lib/picked-run.ts).
              const mates = islandGroups.find(([name]) => name === island)?.[1] ?? []
              const run = runAt(mates, mates.indexOf(capture), (one) => !!one && several.picked(one))
              return (
                <Fragment key={capture.id}>
                  {/* Drawn again only when what it shows changes: an arrow press redraws two rows, not sixty menus. */}
                  <Kept deps={[capture, index, on, several.picked(capture), run, several.count, rowsShown.length, island, tasks, pins, shown, menus, on && !asking && !preview]} draw={() => (
                  <RowMenu items={menus ? () => live.current.menuOf(capture) : []}>
                  <button
                    type="button"
                    // One line that never wraps (what it is, its name, a few tags, its kind at the right),
                    // and under it, only when there is one, the line it was found on: rows read as results, not loose text.
                    className={`relative flex w-full flex-col gap-0.5 rounded-md px-2 py-1.5 text-left ${several.picked(capture) ? PICKED : ''}`}
                    data-search-at={on || undefined}
                    onMouseMove={(event) => realMove(event) && setAt(live.current.doing + index)}
                    data-row
                    // A highlight is no note to link to by dragging: it opens in its book.
                    data-drag-open={capture.type === 'highlight' ? undefined : `${capture.type}:${capture.id}`}
                    data-picked={several.picked(capture) || undefined}
                    data-run={run}
                    // ⌘-click one in or out, ⇧-click a run, as in every list; a plain click opens it.
                    onClick={(event) => (live.current.several.click(event, capture) ? box.current?.focus() : (aimAt(capture.id, capture.line), live.current.onOpen(capture.type, capture.id)))}
                  >
                    <span data-row-line className="flex h-5 w-full min-w-0 items-center gap-2">
                      <kind.icon className="size-4 shrink-0" style={{ color: kind.tint }} />
                      {/* A task named by a link: its site's icon before its name, as in every task list (task-site.tsx). */}
                      {capture.type === 'task' && <TaskSite task={tasks.find((one) => one.id === capture.id) ?? {}} />}
                      <span {...(shown || capture.type === 'pdf' || capture.type === 'highlight' || capture.type === 'web' || capture.type === 'media' || capture.type === 'work' ? {} : hoverNote(capture.type, capture.id, { kind: capture.kind }))} {...(capture.type === 'pdf' && !shown ? { 'data-pdf-peek': capture.id.split('|')[0], 'data-pdf-peek-name': capture.id.split('|').slice(1).join('|') } : {})} data-row-title className="min-w-0 truncate leading-5">{/* A task's or an Inbox note's #tags as tags, never in its name: so it reads as it does on its own list. */}{(capture.type === 'day' ? dayName(capture.id) : taskName(capture.label ?? '').text) || 'New note'}</span>
                      {/* After the words, so a task's title starts where a note's does. */}
                      {/* In a focus session: the dot, first of the marks after its words. Its time is in its preview beside the list. */}
                      {capture.type === 'task' && <SessionDot id={capture.id} time={taskTime} className={DOT_IN_LINE} />}
                      {capture.type === 'task' && <span className="shrink-0 text-xs"><PriorityWord level={tasks.find((one) => one.id === capture.id)?.priority} /></span>}
                      {/* A task's day, ahead or gone by, so a future one is told from a past one at a glance. */}
                      {capture.type === 'task' && <TaskDay task={tasks.find((one) => one.id === capture.id)} />}
                      {whereFrom(capture.source, capture.label) && <span className="min-w-0 max-w-[30%] shrink-[10] truncate text-xs text-muted-foreground">· {whereFrom(capture.source, capture.label)}</span>}
                      {/* The tags take only the room the title leaves (at least their "+N"), so a short title is never cut for them. */}
                      {capture.type !== 'day' && taskName(capture.label ?? '').tags.length > 0 && <span className="flex min-w-min flex-1 basis-0 overflow-hidden"><Tags tags={taskName(capture.label ?? '').tags} max={2} alone go={false} /></span>}
                      {/* In quiet words on one right edge for every row: what it is where an island holds many kinds, how old it is, as the Inbox says it, where its island already says what. */}
                      <span className="ml-auto flex shrink-0 items-center gap-2 pl-2 text-xs text-muted-foreground">
                        {on && !asking && !preview && capture.type === 'capture' && <span>{capture.attribution ?? 'Tab: who said it'}</span>}
                        <span data-row-kind>{island === 'Recent' || island === 'Gems' ? (capture.type === 'capture' ? kindOf(capture.kind).label : capture.type === 'work' ? capture.kind : typeSaid(capture.type, capture.id)) : capture.type === 'task' || capture.type === 'event' ? null : age(capture.capturedAt)}</span>
                      </span>
                    </span>
                    {/* Why it came up: the line the words are on, the words marked, under the name and starting where it starts.
                        Found by a close spelling, the line first names the word that stood in ("Has “bargain”"), so it never reads as the words typed. */}
                    {(capture.line || capture.near?.length) && (
                      <span data-found-line data-found-picture={capture.picture ? '' : undefined} className="flex h-5 min-w-0 items-center gap-2 pl-6 text-sm leading-5 text-muted-foreground">
                        {/* Words read in a picture: the picture itself, small, beside them. */}
                        {capture.picture && <img src={capture.picture} alt="" className="size-5 shrink-0 rounded-[4px] border border-border/60 object-cover" />}
                        <span className="min-w-0 truncate">{capture.near?.length ? <span data-near-word className="text-(--mf-muted-strong)">Has {capture.near.map((one) => quoted(one, 30)).join(', ')}{capture.line ? ': ' : ''}</span> : null}{capture.picture && <span className="text-muted-foreground">In a picture: </span>}{capture.line && <Marked text={capture.line} query={[...(capture.near ?? []), ...words].join(' ')} />}</span>
                      </span>
                    )}
                  </button>
                  </RowMenu>
                  )} />
                  {index + doing.length === at && glossing && !preview && glossable && (
                    <div className="px-8 pb-1"><GlossLine id={capture.id} open onDone={backToBox} /></div>
                  )}
                  {index + doing.length === at && asking && (
                    <div className="px-8 pb-1">
                      <AskWho id={capture.id} onDone={() => {
                        setAsking(false)
                        box.current?.focus()
                        void lookFor().then(setFound)
                      }} />
                    </div>
                  )}
                </Fragment>
              )
  }
  // One row of "Look it up", `index` among the rows the arrows walk: drawn as a result's row is (its mark, its name, the
  // site's word at the right edge, and a second line under the name: what it is, beside its picture where it has one).
  const lookRow = (one: Look, index: number): React.JSX.Element => {
    const on = index === at
    const key = lookKey(one)
    if (one.asking) return <p key={key} data-search-at={on || undefined} data-look-asking={one.site.id} className="relative flex h-8 px-2 py-1.5"><Orb label={`Asking ${one.site.name}…`} /></p>
    // Asked as you type: the room is there at once, at a row's height; the orb only once it is a real wait.
    if (one.waiting) return <p key={key} data-search-at={on || undefined} data-look-asking={one.site.id} data-look-waiting className="relative flex h-8 px-2 py-1.5"><RealWait label={`Asking ${one.site.name}…`} /></p>
    const Mark = one.suggest !== undefined ? SpellCheck : one.hit || one.count !== undefined ? BookOpen : one.said ? (outside?.offline ? WifiOff : SearchX) : null
    const open = one.count !== undefined && openSites.includes(one.site.id)
    const hit = one.hit
    // An answer's right-click: where it can open, as a link's own menu offers them (turn-into/clicked.tsx).
    const menu: RowItem[] = hit ? [
      { label: 'Open in the reader', run: () => runLook(one) },
      ...(canSplit() ? [{ label: 'Open in the reader to the side', run: () => runLook(one, 'aside') }] : []),
      { label: 'Open in the browser', run: () => (leave(), void window.open(hit.href, '_blank', 'noopener')) },
      { label: 'Copy link', run: () => void navigator.clipboard.writeText(hit.href).then(() => (chime('copy'), tell('Link copied')), () => tell('Could not copy the link', false)) }
    ] : []
    return (
      <RowMenu key={key} items={menu}>
      <button type="button" data-search-at={on || undefined} data-look={one.site.id} data-look-kind={one.hit ? 'hit' : one.suggest !== undefined ? 'suggest' : one.said ? 'said' : one.count !== undefined ? 'count' : 'line'} aria-expanded={one.count !== undefined ? open : undefined}
        className="relative flex w-full flex-col gap-0.5 rounded-md px-2 py-1.5 text-left"
        onMouseMove={(event) => realMove(event) && setAt(index)}
        onClick={(event) => (runLook(one, event.altKey ? 'aside' : event.metaKey ? 'tab' : undefined), box.current?.focus())}>
        <span className="flex h-5 w-full min-w-0 items-center gap-2">
          {Mark ? <Mark aria-hidden className="size-4 shrink-0" style={{ color: one.hit ? 'var(--tt-color-text-blue)' : 'var(--muted-foreground)' }} /> : <MenuGlyph label="Search" small />}
          <span data-look-title className="min-w-0 truncate leading-5">{one.hit ? one.hit.title : one.suggest !== undefined ? `Did you mean ${quoted(clip(one.suggest, 40), 80)}?` : one.count !== undefined ? `${one.site.word} · ${plural(one.count, 'result')}` : one.said ?? `Search ${one.site.say} for ${quoted(clip(lookWords, 40), 80)}`}</span>
          {(one.hit || one.suggest !== undefined) && !one.under && <span className="ml-auto shrink-0 pl-2 text-xs text-muted-foreground">{one.site.word}</span>}
          {one.count !== undefined && <ChevronRight aria-hidden className={`ml-auto size-3.5 shrink-0 text-muted-foreground transition-transform duration-150 ease-(--mf-ease) ${open ? 'rotate-90' : ''}`} />}
        </span>
        {one.hit && (one.hit.line || one.hit.picture) && (
          <span data-look-line className="flex h-5 min-w-0 items-center gap-2 pl-6 text-sm leading-5 text-muted-foreground">
            {one.hit.picture && <img src={one.hit.picture} alt="" className="size-5 shrink-0 rounded-[4px] border border-border/60 object-cover" />}
            <span className="min-w-0 truncate">{one.hit.line}</span>
          </span>
        )}
        {/* Said under it, so the guess never reads as a match: the site has nothing by the words as typed. */}
        {one.suggest !== undefined && one.said && <span data-look-line className="flex h-5 min-w-0 items-center pl-6 text-sm leading-5 text-muted-foreground"><span className="min-w-0 truncate">{one.said}</span></span>}
      </button>
      </RowMenu>
    )
  }

  return (
    // A dialog, said so: what is under it (the box's keys, a celebration's Escape) knows to leave the keys alone.
    // Arc's command bar, by click: the scrim fades in over 120ms and the panel
    // rises 6px into place. By ⌘K it is simply there (sheetMotion).
    // In a pane it is the page itself: the same box, list and keys, with a calm line over them saying what the pane is for.
    <motion.div role={present && !inPane ? 'dialog' : undefined} aria-modal={(present && !inPane) || undefined} aria-label="Search" data-search-over={(present && !inPane) || undefined}
      {...(inPane ? {} : sheet.scrim)} data-pane-picker={inPane ? '' : undefined} data-keeps-size={inCard || undefined}
      className={inPane ? 'flex min-h-0 min-w-0 flex-1 flex-col' : inCard ? `@container absolute inset-0 z-50 flex justify-center rounded-[inherit] bg-background ${present ? '' : 'pointer-events-none'}` : `fixed inset-0 z-50 flex items-start justify-center bg-black/40 pt-[10vh] ${present ? '' : 'pointer-events-none'}`} onMouseDown={inPane ? undefined : onClose}>
      {inPane && (
        <div className="shrink-0 px-5 pt-8 pb-4">
          <h2 className="text-title font-medium">{inPane.title}</h2>
          <p className="mt-1 leading-relaxed text-muted-foreground">{inPane.lead}</p>
        </div>
      )}
      {/* An action's short list (“Start focus…”: 25 min, 45 min, 1 h) fits its rows, gliding to that height, never a tall
          box with an empty half under three rows (13 Dec sheets); a long one stops at the usual height and scrolls. */}
      <motion.div
        {...(inPane ? {} : sheet.panel)}
        className={inPane ? 'mx-3 mb-3 flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border text-sm' : inCard ? 'flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-[inherit] bg-background text-sm @[52rem]:mt-[9%] @[52rem]:h-[min(34rem,78%)] @[52rem]:max-w-[45rem] @[52rem]:self-start @[52rem]:rounded-xl @[52rem]:shadow-(--mf-panel-shadow) @[52rem]:ring-1 @[52rem]:ring-foreground/10' : `flex ${choosing ? 'h-auto max-h-[max(49vh,24rem)]' : 'h-[max(49vh,24rem)]'} transition-[height] duration-200 ease-(--mf-ease) [interpolate-size:allow-keywords] w-[min(56rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-xl text-sm ${FLOAT}`} onMouseDown={(event) => event.stopPropagation()}>
        {/* In quick capture made big (the owner, 7 Dec: "full screen looks tacky", a 1,080px slab of rows), the card's
            own page covers what is behind and the search keeps a reading width, as the main window's ⌘K does. */}
        {/* The box's row sits under the window's drag strip along the top of quick capture's card: here a press is the
            box's, never a move of the window (the Mac's drag region, and Haligtree's own carry, lib/carry.ts). */}
        <label className="flex items-center gap-3 border-b px-4 py-3" style={{ WebkitAppRegion: 'no-drag', '--mf-drag': 0 } as CSSProperties}>
          <span className="text-muted-foreground"><AliveIcon icon={MagnifierIcon} size={16} /></span>
          {scoped && scope && !picking && !choosing && (
            <span data-search-scope className="flex max-w-[40%] shrink-0 items-center gap-1 rounded-md bg-accent px-2 py-0.5 text-body font-medium text-foreground">
              <span className="truncate">{scope.label}</span>
            </span>
          )}
          <input
            ref={box}
            autoFocus
            className="flex-1 bg-transparent text-heading outline-none"
            placeholder={picking ? 'Pick a theme…' : choosing ? `${choosing.action.label.replace(/…$/, '')}: pick one…` : scoped && scope ? 'Tell it what to do: friday 3pm, +1h, 45 min, delete… ⌫ for everything' : placeholder ?? (actions.length ? 'Do something, or search everything…' : 'Search everything… kind:quote to narrow')}
            value={picking ? themeQuery : choosing ? choiceQuery : query}
            onChange={(event) => picking ? (setThemeQuery(event.target.value), setThemeAt(0)) : choosing ? (setChoiceQuery(event.target.value), setChoiceAt(0)) : setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (choosing) {
                if (event.key === 'Escape' || (event.key === 'Backspace' && !choiceQuery)) unchoose()
                else if (event.key === 'Enter') { if (choices[choiceAt]) choose(choices[choiceAt]) }
                else if (event.key === 'ArrowDown' || isKey(event, '⌃J')) { click('soft'); setChoiceAt((n) => Math.min(n + 1, choices.length - 1)) }
                else if (event.key === 'ArrowUp' || isKey(event, '⌃K')) { click('soft'); setChoiceAt((n) => Math.max(n - 1, 0)) }
                else return
                event.preventDefault()
              }
              else if (picking) {
                if (event.key === 'Escape' || (event.key === 'Backspace' && !themeQuery)) unpick()
                else if (event.key === 'Enter') { if (theme) keep(theme) }
                else if (event.key === 'ArrowDown' || isKey(event, '⌃J')) setThemeAt((n) => Math.min(n + 1, themes.length - 1))
                else if (event.key === 'ArrowUp' || isKey(event, '⌃K')) setThemeAt((n) => Math.max(n - 1, 0))
                else return
                event.preventDefault()
              }
              // In a pane, closing the pane makes its own sound.
              else if (event.key === 'Escape') { event.preventDefault(); if (!inPane) chime('fold'); onClose() }
              // ⌫ in an empty box opened about one thing: every action again.
              else if (event.key === 'Backspace' && scoped && !query) { chime('fold'); setScoped(false); setAt(0) }
              // ⌘A: the words first, as any box; pressed again with them all selected (or none typed), every result.
              else if (isKey(event, '⌘A') && results.length && event.currentTarget.selectionStart === 0 && event.currentTarget.selectionEnd === event.currentTarget.value.length) several.selectAll()
              // ⇧↵, Arc's instant link: the top result opens, wherever the highlight is.
              else if (event.key === 'Enter' && event.shiftKey && rowsShown[0]) onOpen(rowsShown[0].type, rowsShown[0].id)
              else if (event.key === 'Enter' && at < doing.length) run(doing[at], event.altKey)
              else if (event.key === 'Enter' && look) runLook(look, event.altKey ? 'aside' : event.metaKey ? 'tab' : undefined)
              else if (event.key === 'Enter' && current && event.altKey && onAside) onAside(current.type, current.id)
              else if (event.key === 'Enter' && current && event.metaKey && onTab) onTab(current.type, current.id)
              else if (event.key === 'Enter' && current) (aimAt(current.id, current.line), onOpen(current.type, current.id))
              else if (event.key === 'Tab' && current?.type === 'capture') setAsking(true)
              // Tab anywhere else stays in the box, so the arrows, Enter and Esc keep working.
              else if (event.key === 'Tab') { /* kept here */ }
              // ⌘; a thought on the highlighted one, without opening it.
              // Taken even on an action, so it never reaches a hint card behind search.
              else if (isKey(event, '⌘;')) { if (glossable) { chime('tap'); setGlossing(true); if (preview) openGloss(current.id) } }
              // The arrows, or Ctrl-J and Ctrl-K: the editor's vim, carried into the box.
              else if (event.key === 'ArrowDown' || isKey(event, '⌃J')) { click('soft'); setAt((n) => Math.min(n + 1, total - 1)) }
              else if (event.key === 'ArrowUp' || isKey(event, '⌃K')) { click('soft'); setAt((n) => Math.max(n - 1, 0)) }
              else return
              event.preventDefault()
            }}
          />
          <Tip label={pane ? 'Hide the preview' : 'Show the preview'}>
          <button type="button" aria-label={pane ? 'Hide the preview' : 'Show the preview'} className={`rounded p-1 hover:bg-accent ${pane ? 'text-foreground' : 'text-muted-foreground'} ${roomy && !inPane ? '' : 'hidden'}`} onClick={() => { chime('tap'); setPane(!pane); box.current?.focus() }}>
            <AliveIcon icon={LayoutSidebarRightIcon} size={16} />
          </button>
          </Tip>
        </label>
        {/* One gap everywhere; the groups are told apart by a hairline, not by wider gaps. */}
        {/* A chip clicked hands the keys straight back to the box: the arrows and Esc never go dead. */}
        <div className="flex flex-wrap items-center gap-x-1 gap-y-0.5 border-b px-2 py-1.5" onClick={() => box.current?.focus()}>
          {choosing ? <span className="px-2 py-0.5 text-xs text-muted-foreground">⌫ or Esc goes back to every action</span> : picking ? <span className="px-2 py-0.5 text-xs text-muted-foreground">Each one is worn as you pass it</span> : <>
          <Chips options={[{ id: 'name', label: 'Titles only' }]} on={() => titleOnly} pick={() => setTitleOnly(!titleOnly)} />
          <span aria-hidden className="mx-1 h-3.5 w-px bg-border" />
          <Chips options={[{ id: 'capture', label: 'Captures' }, { id: 'gem', label: 'Gems' }, ...(takes ? [] : [{ id: 'task', label: 'Tasks' }, { id: 'event', label: 'Events' }])]} on={(id) => types.includes(id)} pick={(id) => setTypes(flip(types, id))} />
          <span aria-hidden className="mx-1 h-3.5 w-px bg-border" />
          <Chips options={[{ id: 'kind', label: kinds.length ? `Kind · ${num(kinds.length)}` : 'Kind…', tip: kindsOpen ? undefined : 'Quotes, terms, links and the other kinds of capture' }]} on={() => kindsOpen || kinds.length > 0} pick={() => setKindsOpen(!kindsOpen)} />
          {kindsOpen && <span aria-hidden className="mx-1 h-3.5 w-px bg-border" />}
          {kindsOpen && <Chips options={KINDS} on={(id) => kinds.includes(id)} pick={(id) => setKinds(flip(kinds, id))} />}
          {menus && !scoped && <Chips options={[{ id: 'words', label: 'Search by…', tip: `Words that narrow it, typed straight in: ${narrows.slice(0, 3).map((one) => one.example).join(', ')}` }]} on={() => false} pick={() => run(searchBy)} />}
          </>}
        </div>
        <div className="flex min-h-0 flex-1">
          {/* mf-more: faded at an edge while there is more past it; the scroll
              padding keeps a row the arrows reach clear of that fade. */}
          {/* An island's fold or "Show more" clicked hands the keys straight back to the box, as a chip does. */}
          <div ref={rows} data-cmdk-rows data-answers={searched ?? undefined} onClick={(event) => (event.target as HTMLElement).closest('[data-island-head], [data-island-more]') && box.current?.focus()} className={`mf-more relative isolate min-h-0 min-w-0 flex-1 scroll-pt-8 scroll-pb-12 overflow-y-auto p-2 ${shown ? 'w-1/2 flex-none' : ''}`}>
            {/* Over the islands' surfaces and under the rows (each row `relative`, drawn after it): at -z-10 an island's surface hid it. */}
            <Highlight chosen={lit} className="z-0 rounded-sm bg-foreground/[0.09] dark:bg-foreground/[0.11]" />
            {choosing ? <>
              <div className="px-2 pt-1 pb-1 text-xs text-muted-foreground">{choosing.action.label.replace(/…$/, '')}</div>
              {choices.map((one, index) => (
                <button
                  // By its place too: two books may share a name.
                  key={`${index}:${one.label}`}
                  type="button"
                  // `relative`: drawn over the light under the rows, as an action's row is. Without it the lit choice's
                  // words were painted under the light, so the first choice (the one ↵ takes) showed as an empty band.
                  className="relative flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left"
                  data-choice=""
                  data-choice-at={index === choiceAt || undefined}
                  onMouseMove={(event) => realMove(event) && setChoiceAt(index)}
                  onClick={() => choose(one)}
                >
                  {one.mark}
                  {/* Cut where it runs long, the whole of it on rest (a title is shown only when its words are cut). */}
                  <span title={one.label} className="min-w-0 flex-1 truncate">{one.label}</span>
                  {one.note && <span data-choice-note className="shrink-0 text-xs text-muted-foreground">{one.note}</span>}
                </button>
              ))}
              {!choices.length && <p className="px-2 py-3 text-sm text-muted-foreground"><Typed text="None by that name." /></p>}
            </> : picking ? <>
              {themes.map((one, index) => (
                <button
                  key={one}
                  type="button"
                  className="relative flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left"
                  data-theme-at={index === themeAt || undefined}
                  // Only a mouse that really moves: a repaint under a resting
                  // cursor would otherwise pull the highlight back to it.
                  onMouseMove={(event) => realMove(event) && setThemeAt(index)}
                  onClick={() => keep(one)}
                >
                  <Swatch theme={one} />
                  <span className="min-w-0 flex-1 truncate">{themeName(one)}</span>
                  {one === before.current && <span role="img" aria-label="Current" className="shrink-0 text-muted-foreground">✓</span>}
                </button>
              ))}
              {!themes.length && <p className="px-2 py-3 text-sm text-muted-foreground"><Typed text="No theme by that name." /></p>}
            </> : <>
            {/* What can be done, an island of its own, as the Inbox draws a kind; words that match nothing, one of what they can become. */}
            {(keepFirst ? (['keep', 'act'] as const) : (['act', 'keep'] as const)).map((which) => {
              const act = which === 'act'
              const list = act ? acting : keeping
              if (!list.length) return null
              const drawn = act ? actingShown : keepingShown
              const from = act ? (keepFirst ? keepingShown.length : 0) : (keepFirst ? 0 : actingShown.length)
              return (
                // Every row showing, so no "Show more" under it (whole: false with all shown).
                // "and places": a project, Decks or Liked opens a place, and under "Actions" alone "The Hab" read as a verb (3 Dec pass).
                <IslandBox key={which} plain name={act ? 'Actions and places' : 'Nothing called that yet'} island={{ ...(act ? actionsIsland : keepIsland), whole: false }} shown={list.length} uncounted={!act}
                  icon={act ? <Command aria-hidden className="size-4 shrink-0 text-muted-foreground" /> : <Plus aria-hidden className="size-4 shrink-0 text-muted-foreground" />}>
                  {drawn.map((one, step) => actionRow(one, from + step))}
                </IslandBox>
              )
            })}
            {/* A picker (no actions of its own) with nothing to pick. With something, its list starts here: a hint typed over
                it promised tasks and “Search by…”, which a picker has neither of, and held 90px empty until it came. */}
            {!query.trim() && searched === query && !results.length && !doing.length && !acting.length && (
              <p className="px-2 py-3 text-sm text-muted-foreground"><Typed text="No notes yet." /></p>
            )}
            {slow && query.trim() && (
              // The orb only if it is a real wait: a search back at once never shows it.
              <p className="flex px-2 py-2"><Orb label="Searching…" className="animate-in fade-in-0 duration-200" /></p>
            )}
            {!pre && query.trim() && searched === query && !results.length && !acting.length && !keeping.length && (
              <p className="px-2 py-3 text-sm text-muted-foreground">
                <Typed text={chipped
                  ? 'Nothing matches with those filters. Turn a chip off to widen it.'
                  : 'Nothing matches. Try fewer words: every word has to appear somewhere.'} />
              </p>
            )}
            {/* Found only by close spellings: said first, so none of them reads as a match (the user, 15 Nov 2026, of
                "faustian": "why is it lying about occurence?"). */}
            {!pre && query.trim() && searched === query && results.length > 0 && results.every((one) => one.match === 'near') && offered && (
              <p data-search-none className="px-2 py-3 text-sm text-muted-foreground">
                <Typed text={`Nothing has ${quoted(query.trim(), 40)} as you typed it. Below, words spelled close to it.`} />
              </p>
            )}
            {/* What was found, an island a kind; before typing, what was opened and kept last. */}
            {(() => {
              let from = 0
              return islandGroups.map(([name, list]) => {
                const start = from
                from += list.length
                const rows = list.map((capture, step) => resultRow(capture, start + step, name))
                const isle = islands?.[name]
                const Sign = ISLAND_ICON[name] ? null : list[0] && islandOf(list[0]) === name ? lookOf(list[0]) : null
                return isle ? <IslandBox key={name} plain name={name} island={isle} shown={list.length} icon={ISLAND_ICON[name] ?? (Sign && <Sign.icon aria-hidden className="size-4 shrink-0" style={{ color: Sign.tint }} />)}>{rows}</IslandBox> : <Fragment key={name}>{rows}</Fragment>
              })
            })()}
            {/* A word half the book holds: how many more there are, and the next lot of them. */}
            {!slow && !pre && (chipped || !!query.trim()) && (
              <ShowMore total={found.length + left} shown={found.length} few={FOUND_FEW} className="mt-1 w-full"
                onMore={() => (chime('open'), setWide({ of: askedFor, most: most + MORE_STEP }), box.current?.focus())}
                onFewer={() => (chime('fold'), setWide({ of: askedFor, most: FOUND_FEW }), box.current?.focus())} />
            )}
            {/* Under your own results: Wikipedia and the other free sites, each asked when its line is picked, or as you type where Settings says so. */}
            {lookRows.length > 0 && (
              <IslandBox plain name={pre ? pre.site.word : 'Look it up'} island={{ ...lookIsland, whole: false }} shown={lookRows.length} uncounted
                icon={<BookOpenText aria-hidden className="size-4 shrink-0 text-muted-foreground" />}>
                {/* Each row by its own name, so one that stays from a keystroke to the next is the same row, never drawn
                    afresh; what lands late opens its room and fades in, what it replaces closes in the same beat (LOOK_ROW). */}
                <AnimatePresence initial={false} custom={{ late, step: 0 } satisfies Arrive}>
                {lookShown.filter((one) => !one.under).map((one, row) => {
                  const step = lookShown.indexOf(one)
                  const base = doing.length + rowsShown.length
                  // An open site's answers hang under its row, as children do everywhere (Branches): its trunk lit to the one in the light.
                  const under = one.count !== undefined && openSites.includes(one.site.id) ? lookShown.flatMap((each, place) => (each.under && each.site === one.site ? [place] : [])) : []
                  return (
                    <LookRoom key={lookKey(one)} arrive={{ late, step: row }}>
                      {lookRow(one, base + step)}
                      {under.length > 0 && <Branches current={under.findIndex((place) => base + place === at)} className="ml-5 flex flex-col">{under.map((place) => lookRow(lookShown[place], base + place))}</Branches>}
                    </LookRoom>
                  )
                })}
                </AnimatePresence>
              </IslandBox>
            )}
            </>}
          </div>
          {/* The right half, Notion's way: one framed card (its own fill, a hairline, rounded, inset from the edges) that shows
              the lit row. A result reads as it does, read only; an action says what it does, alone. One frame for all, so nothing jumps as the arrows move. */}
          {shown && (
            <div data-cmdk-panel className="mf-island m-3 ml-1 flex w-1/2 min-w-0 flex-col overflow-hidden rounded-[14px] border">
              <div data-cmdk-scroll className="mf-more min-h-0 flex-1 overflow-y-auto [--mf-padding:1rem_1.25rem]">
                {/* One preview for every note, always here: out of sight while the light is on anything else, never taken down. */}
                <NotePreview capture={noted} words={noted ? [...(noted.near ?? []), ...words] : []} />
                {picking
                  ? theme && (
                    // A small page in the theme: the whole window wears it behind, this says which.
                    <div key={theme} className="flex flex-col gap-2 p-4">
                      <p className="font-heading text-xl font-semibold text-heading">{themeName(theme)}</p>
                      <p className="text-body text-foreground">The quick brown fox jumps over the lazy dog.</p>
                      <p className="text-body text-muted-foreground">Quieter words, for dates and asides.</p>
                      <p className="text-body"><span className="text-(--mf-accent-words) underline underline-offset-2">A link</span> <span className="ml-2 rounded bg-accent px-1.5 py-0.5 text-xs">a chip</span></p>
                    </div>
                  )
                  : noted
                  ? null
                  : current
                  ? current.type === 'task' ? <TaskPreview id={current.id} /> : current.type === 'pdf' ? <PdfPeek label={current.label} id={current.id} /> : current.type === 'highlight' ? <HighlightPeek label={current.label} where={current.source} /> : current.type === 'web' || current.type === 'work' ? <WebPeek label={current.label} site={current.source} what={current.type === 'work' ? current.kind : 'Article'} /> : current.type === 'media' ? <MediaPeek label={current.label} id={current.id} kind={current.kind} /> : <EventPeek id={current.id} />
                  : look
                  ? <LookPeek key={`${look.site.id}:${look.hit?.href ?? look.count ?? ''}`} one={look} words={lookWords} offline={!!outside?.offline} open={openSites.includes(look.site.id)} />
                  : action?.keep
                    // Nothing found: the half says so, and what Enter does with the words.
                    ? <div key={action.label} className="flex flex-col gap-2 p-4">
                      <p className="text-base font-medium text-pretty text-foreground">Nothing called that yet.</p>
                      <p className="text-body text-pretty text-(--mf-muted-strong)"><strong className="font-semibold text-foreground">Enter keeps it</strong> {action.keep === 'box' ? 'in quick capture, ready to finish there.' : `${KEPT_AS[action.keep]}, and opens it to write more.`}</p>
                    </div>
                  : action
                    // A lit action: only that action, what it does, and (in the bar under it) its key. Nothing else
                    // in the card, so it never reads as the day or the pins.
                    // Laid out as a result's head is (PreviewHead): its icon, its name, then what it does and its key under it.
                    // Set in the middle of the frame, its mark on a tile, as an app's own sheet for one act: at the top-left
                    // corner it left the frame a large empty card with one line in it (3 Dec pass). The frame stays one
                    // size, so nothing jumps as the arrows move.
                    ? <div key={action.label} data-action-line={plain ? '' : undefined} className="flex min-h-full flex-col items-center justify-center gap-3 px-8 py-8 text-center">
                      <span aria-hidden className="flex size-14 items-center justify-center rounded-2xl bg-[color-mix(in_oklab,var(--foreground)_6%,transparent)] text-(--mf-muted-strong) [&>svg]:size-7">
                        {action.mark ? <span className="flex size-7 items-center [&>*]:size-7">{action.mark}</span> : action.icon ? <AliveIcon icon={action.icon} size={28} className="shrink-0" /> : <ActionIcon label={action.label} />}
                      </span>
                      <div className="flex max-w-[22rem] flex-col items-center">
                        <p className="text-lg font-semibold text-balance text-foreground">{action.label}</p>
                        {plain?.hint && <p data-action-said className="mt-1 text-body text-balance text-muted-foreground">{plain.hint}</p>}
                        {plain?.keys && keyFor(plain.keys) && <p data-action-keys className="mt-4 flex items-center gap-2 text-control text-muted-foreground">Press <span className="flex gap-0.5"><Pressed keys={plain.keys} each /></span> any time</p>}
                        {/* A word asked about says what it means here before Enter opens the rest. */}
                        {asked && action === doing[0] && <p className="mt-1 text-body text-muted-foreground">{asked.line}</p>}
                      </div>
                    </div>
                    : <p className="p-4 text-body text-muted-foreground">Move onto something to see it here.</p>}
              </div>
              {/* One bar under every item: a thought on a result (⌘; or a click),
                  or how to do an action; none where there is nothing to say. */}
              {(picking ? !!before.current : !!current) && <div className="flex min-h-9 shrink-0 items-center gap-3 border-t px-4 py-1.5 text-xs text-muted-foreground">
                {picking ? (
                  before.current && <span className="flex items-center gap-1.5"><Swatch theme={before.current} /> Was {themeName(before.current)}</span>
                ) : current?.type === 'event' ? (
                  <span><Kbd>↵</Kbd> open it on the Calendar</span>
                ) : current?.type === 'day' ? (
                  <span><Kbd>↵</Kbd> open it in the Journal</span>
                ) : current?.type === 'pdf' || current?.type === 'web' || current?.type === 'highlight' ? (
                  <span><Kbd>↵</Kbd> open it in the reader</span>
                ) : current?.type === 'media' ? (
                  <span><Kbd>↵</Kbd> show it in Files</span>
                ) : current ? (
                  <>
                    <div className="min-w-0 flex-1"><GlossLine key={current.id} id={current.id} open={glossing} onDone={backToBox} keys="⌘;" /></div>
                    {current.type === 'capture' && !glossing && !asking && (
                      <span className="shrink-0">{current.attribution ?? <><Kbd>Tab</Kbd> who said it</>}</span>
                    )}
                  </>
                ) : null}
              </div>}
            </div>
          )}
        </div>
        {/* How to drive it, always there; the Enter word follows what is highlighted. Each hint on one line; a narrow window puts the rest on a second row, and a short one keeps only navigate, the Enter word and esc. */}
        {several.bar ? (
          // Results picked: the line under the list is what can be done with them.
          <div data-pick-bar className="flex min-h-9 shrink-0 items-center border-t px-3 py-1">{several.bar}</div>
        ) : (
        <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-t px-4 py-1.5 text-xs whitespace-nowrap text-muted-foreground">
          <span className="flex items-center gap-1.5"><span className="flex gap-0.5"><Kbd>↑</Kbd><Kbd>↓</Kbd></span> navigate</span>
          <span className="flex items-center gap-1.5"><Kbd>↵</Kbd> <Rolling text={picking || action?.keep ? 'keep' : choosing || !menus ? 'pick' : action ? 'use' : look?.hit ? 'read' : look?.count !== undefined ? (openSites.includes(look.site.id) ? 'fold' : 'show them') : look ? 'ask' : 'open'} /></span>
          {/* Three keys and the way out, never a strip of six: ⇧↵ (the top result), ⌥↵ (to the side) and ⌘-click (pick
              several) still work, and the Keys sheet lists them (lib/shortcuts.ts). The strip read as a legend, and its
              "⌘-click selects" lost its ⌘ into a stray hyphen (3 Dec pass). */}
          {!picking && !choosing && ((onTab && !action && current) || (canSplit() && look?.hit)) && <span className="flex items-center gap-1.5 [@media(max-height:520px)]:hidden"><Kbd>⌘↵</Kbd> new tab</span>}
          <span className="flex items-center gap-1.5"><Kbd>esc</Kbd> <Rolling text={picking || choosing ? 'back' : inPane ? inPane.esc ?? 'close the tab' : 'close'} /></span>
        </div>
        )}
      </motion.div>
    </motion.div>
  )
}

/**
 * A note as the preview shows it: its start, read only, fetched for the one
 * highlighted rather than sent along with every result.
 */
/** What `draw` gives, drawn again only when one of `deps` changes. */
const Kept = memo(({ draw }: { deps: unknown[]; draw: () => ReactNode }) => <>{draw()}</>, (was, now) => was.deps.length === now.deps.length && was.deps.every((one, at) => Object.is(one, now.deps[at])))

/** A journal day found, as the Journal and the Feed name it. */
const DAY_KIND = { icon: Sun, tint: 'var(--tt-color-text-orange)' }
const PDF_KIND = { icon: FileText, tint: 'var(--tt-color-text-red)' }
/** Words highlighted in a PDF, an EPUB or a kept page. */
const HIGHLIGHT_KIND = { icon: Highlighter, tint: 'var(--tt-color-text-yellow)' }
/** A web page kept as an article. */
const MEDIA_KIND = { icon: ImageIcon, tint: 'var(--tt-color-text-purple)' }
const WEB_KIND = { icon: BookOpen, tint: 'var(--tt-color-text-blue)' }
/** A work a note can cite (a book, an article), found by its title, authors, DOI or ISBN. */
const WORK_KIND = { icon: BookMarked, tint: 'var(--tt-color-text-brown)' }

/** Search's preview of a kept article (its title and the site it came from), or of a work (its kind and its authors). */
function WebPeek({ label, site, what }: { label: string; site: string; /** "Article", or a work's own kind: "Book", "Podcast". */ what: string }): React.JSX.Element {
  return (
    <div data-web-peek className="flex flex-col gap-2 p-4">
      <p className="text-base font-medium text-pretty text-foreground">{label}</p>
      <p data-web-peek-kind className="text-body text-muted-foreground">{what}{site ? `, ${site}` : ''}</p>
    </div>
  )
}

/**
 * Search's preview of a "Look it up" row. An answer as Wikipedia's own hover
 * card has it: its name in bold, its one line, its picture square-cornered on
 * the right, and where it opens. A site's line: what picking it sends, and
 * the prefix that searches that site alone. A line saying why there is none: itself.
 */
function LookPeek({ one, words, offline, open }: { one: Look; words: string; offline: boolean; open: boolean }): React.JSX.Element {
  const { site, hit } = one
  // The same mark as its row: the way out of reach, nothing found, or a search.
  const Said = offline ? WifiOff : SearchX
  const named = site.name.replace(/^the /, 'The ')
  if (hit)
    return (
      <div data-look-peek className="flex flex-col gap-3 p-5">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-lg font-semibold text-pretty text-foreground">{hit.title}</p>
            {hit.line && <p className="mt-0.5 text-body text-pretty text-muted-foreground">{hit.line}</p>}
          </div>
          {hit.picture && <img src={hit.picture} alt="" className="size-16 shrink-0 rounded-[4px] object-cover" />}
        </div>
        <p className="text-xs text-pretty text-muted-foreground">From {site.name}{hit.picture ? ', its picture from Wikimedia Commons' : ''}. Read here in the reader and kept with your notes, so it opens again offline.</p>
      </div>
    )
  // A site asked as you type: what it found, and that it was asked because Settings says so.
  if (one.count !== undefined)
    return (
      <div data-look-peek className="flex flex-col gap-1.5 px-5 pt-5">
        <BookOpen aria-hidden className="size-6 shrink-0" style={{ color: 'var(--tt-color-text-blue)' }} />
        <div>
          <p className="text-lg font-semibold text-pretty text-foreground">{`${named} found ${plural(one.count ?? 0, 'page')} for ${quoted(clip(words, 40), 80)}`}</p>
          <p className="mt-0.5 text-body text-pretty text-muted-foreground">Asked as you typed, with these words only, because “Look things up as I search” is on in Settings.</p>
          {<p className="mt-3 flex flex-wrap items-center gap-1 text-xs text-muted-foreground"><Kbd>↵</Kbd> {open ? 'folds them away.' : 'shows them, each with a line on what it is.'}</p>}
        </div>
      </div>
    )
  return (
    <div data-look-peek className="flex flex-col gap-1.5 px-5 pt-5">
      {one.said ? <Said aria-hidden className="size-6 shrink-0 text-muted-foreground" /> : <ActionIcon label="Search" />}
      <div>
        <p className="text-lg font-semibold text-pretty text-foreground">{one.said ?? (one.asking ? `Asking ${site.name}…` : `Search ${site.name} for ${quoted(clip(words, 40), 80)}`)}</p>
        {one.said && <p className="mt-0.5 flex flex-wrap items-center gap-1 text-body text-pretty text-muted-foreground"><Kbd>↵</Kbd> asks {site.name} again.</p>}
        {!one.said && <p className="mt-0.5 text-body text-pretty text-muted-foreground">{named}’s own search, asked only when you pick this line, and only with these words: nothing of your notes is sent.</p>}
        {!one.said && !one.asking && <p className="mt-3 flex flex-wrap items-center gap-1 text-xs text-muted-foreground"><Kbd>↵</Kbd> asks it. To search {site.word} alone, type <Kbd>{site.prefix}</Kbd> and a space before the words.</p>}
      </div>
    </div>
  )
}

/** Search's preview of a PDF: its title and the file it came as. */
/** A file in Media with no note: itself, and where it is. */
function MediaPeek({ label, id, kind }: { label: string; id: string; kind: string }): React.JSX.Element {
  const src = id.slice(0, id.indexOf('|'))
  return (
    <div className="flex flex-col gap-2 p-4">
      <p className="text-base font-medium text-pretty text-foreground">{label}</p>
      <p className="text-body text-muted-foreground">In Files, in no note yet</p>
      {kind !== 'audio' && <MediaPeekFace src={src} kind={kind} />}
    </div>
  )
}
/** A picture as it is; a video's frame or a document's first page as the Mac's Quick Look draws it (none: nothing). */
function MediaPeekFace({ src, kind }: { src: string; kind: string }): React.JSX.Element | null {
  const picture = kind === 'picture' || kind === 'gif'
  const [face, setFace] = useState(picture ? src : '')
  useEffect(() => {
    if (picture) return void setFace(src)
    let live = true
    void smallPicture(src, true).then((made) => live && setFace(made), () => undefined)
    return () => void (live = false)
  }, [src, picture])
  return face ? <img src={face} alt="" className="max-h-64 w-full rounded-lg object-contain" /> : null
}
/** Search's preview of a PDF: its cover, whose pages turn as the pointer slides across it (pdf-peek.tsx), its name and its file. */
function PdfPeek({ label, id }: { label: string; id: string }): React.JSX.Element {
  const src = id.split('|')[0]
  const name = id.slice(id.indexOf('|') + 1)
  const cover = usePdfCover(src, name)
  return (
    <div className="flex flex-col gap-2 p-4">
      {/* Its room is held while the cover is on its way, so the words under it never move. */}
      {cover !== null && (
        <span data-pdf-peek={src} data-pdf-peek-name={name} data-pdf-peek-scrub className="pdf-face-cover relative mx-auto h-48 shadow-md" style={{ aspectRatio: cover?.aspect ?? 3 / 4 }}>
          {cover?.image && <img src={cover.image} alt="" draggable={false} className="size-full object-contain" />}
        </span>
      )}
      <p className="text-base font-medium text-pretty text-foreground">{label}</p>
      <p className="text-body text-muted-foreground">PDF{name ? `, ${name}` : ''}</p>
    </div>
  )
}
/** Search's preview of a highlight: its words, and the book and page they are in. */
function HighlightPeek({ label, where }: { label: string; where: string }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-2 p-4">
      <p className="text-base font-medium text-pretty text-foreground">{label}</p>
      <p className="text-body text-muted-foreground">Highlighted in {where}</p>
    </div>
  )
}
const dayName = (day: string): string => dayjs(day).format(dayjs(day).year() === dayjs().year() ? 'dddd D MMMM' : 'dddd D MMMM YYYY')

/**
 * What a result wears, in its row and atop its preview: a task the task mark it has everywhere else, not the to-do kind's;
 * a note, page or gem the sign it has in every list (`signOf`).
 */
const lookOf = (capture: Capture): { icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>; tint?: string } =>
  capture.type === 'goal' ? goalLook(capture.kind) : capture.type === 'task' ? TASK_KIND : capture.type === 'event' ? EVENT_KIND : capture.type === 'day' ? DAY_KIND : capture.type === 'pdf' ? PDF_KIND : capture.type === 'highlight' ? HIGHLIGHT_KIND : capture.type === 'web' ? WEB_KIND : capture.type === 'media' ? MEDIA_KIND : capture.type === 'work' ? WORK_KIND
    : { icon: signOf(capture.type, capture.kind, capture.id), tint: kindOf(capture.kind).tint }

/** Atop the preview, as Notion's card: what it is, its name, and where it lives, quietly. Its name is left out where the body opens with it. */
/** An action's own drawing, at a result head's size, from its words as its row's is. */
function ActionIcon({ label }: { label: string }): React.JSX.Element {
  const Icon = menuIcon(label)
  return <Icon aria-hidden className="size-6 shrink-0 text-muted-foreground" />
}

function PreviewHead({ capture, named }: { capture: Capture; named: boolean }): React.JSX.Element {
  const look = lookOf(capture)
  const kind = typeSaid(capture.type, capture.id, capture.kind)
  const where = whereFrom(capture.source, capture.label)
  return (
    <div data-preview-head className="flex flex-col gap-1.5 px-5 pt-5">
      <look.icon className="size-6 shrink-0" style={{ color: look.tint }} />
      {named && <p className="text-lg font-semibold text-pretty text-foreground">{(capture.type === 'day' ? dayName(capture.id) : taskName(capture.label ?? '').text) || 'New note'}</p>}
      <p className="text-xs text-muted-foreground">{[kind, where, capture.capturedAt && age(capture.capturedAt)].filter(Boolean).join(' · ')}</p>
    </div>
  )
}

/** What is shown another way than as its words. */
const OWN_PEEK = new Set<string>(['task', 'pdf', 'highlight', 'web', 'work', 'media', 'event'])
/**
 * `capture`: the lit row, or null while the light is on something that shows no words. It waits out of sight then, its
 * editor kept: a word being typed puts the light on an action and back on a note at every other letter, and an editor
 * made anew for each held the window 70 to 90 ms in the middle of the word (23 Dec).
 */
function NotePreview({ capture, words: typed }: { capture: Capture | null; /** The words searched for: lit where they stand, the first brought into view (for a close spelling, the words that stood in). */ words: string[] }): React.JSX.Element | null {
  // The small words beside longer ones say nothing: “Leonardo kept a commonplace book” lit the “a” of every “and”, and
  // brought the first “a” of a long note into view (22 Dec, read in a test's frames). Alone, a small word is what is meant.
  const words = typed.some((word) => word.length > 2) ? typed.filter((word) => word.length > 2) : typed
  // Lit as a note's own find lights them, the first in view: where it matches is shown, never only said (the user, 15 Nov
  // 2026: "why is it lying about occurence?").
  const editor = useRef<Editor | null>(null)
  const lit = (one: Editor): void => {
    if (one.isDestroyed) return
    // At once, in one step, not after the find bar's pause for typing (250 ms): the first match is gone to right after.
    // A word of one or two letters is lit only where a word starts, as search matches it: "s" lit every s in the note,
    // mid-word ("note[s], task[s]") included (13 Dec, read in a test's frames).
    one.view.dispatch(one.state.tr.setMeta(FindAndReplacePluginKey, { searchTerm: words.map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).map((word) => (word.length < 3 ? `\\b${word}` : word)).join('|'), useRegex: true }))
    // Found only in a note in the margin: it opens, as a press on its mark opens it. Folded, the row said the words and
    // the page beside it had them nowhere; opened with the words on the page too, its name counted, it lay over them (24 Dec).
    const name = capture?.label?.toLowerCase() ?? ''
    const onPage = !!FindAndReplacePluginKey.getState(one.state)?.results.length || words.some((word) => name.includes(word.toLowerCase()))
    let margin: Element | null = null
    for (const note of one.view.dom.querySelectorAll('.mf-margin-note')) {
      const said = !!words.length && !onPage && words.some((word) => note.textContent?.toLowerCase().includes(word.toLowerCase()))
      note.toggleAttribute('data-open', said)
      if (said) margin ??= note
    }
    if (!words.length) return
    one.commands.goToNextResult()
    // Brought into view as the note's own find brings it (search-bar.tsx `centre`): at once, or once a long note has drawn it.
    // The next row lit before that, its editor is gone, and asking it for its page threw (24 Dec).
    const centre = (): boolean => {
      if (one.isDestroyed) return false
      const match = one.view.dom.querySelector('.find-and-replace-result-current') ?? margin
      match?.scrollIntoView({ block: 'center', behavior: 'instant' })
      return !!match
    }
    if (!centre()) requestAnimationFrame(centre)
  }
  // The last one stays until the next arrives: no blank flash between rows.
  const [shown, setShown] = useState<{ id: string; body: unknown; capture: Capture } | null>(null)
  const arrived = !!capture && shown?.id === capture.id
  useEffect(() => void (arrived && editor.current && lit(editor.current)), [words.join(' ')]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!capture) return
    const { type, id } = capture
    let old = false
    void window.api.captures.peek(type, id, words).then((body) => {
      if (old) return
      const one = editor.current
      if (!one || one.isDestroyed) return setShown({ id, body, capture })
      // One editor for every row, given each row's words as it is lit. Made anew for each, every arrow and every letter
      // typed held the window 35 to 60 ms while the light was still gliding to its row (the owner, 23 Dec: “hunt down all
      // other areas of the app that stutter”). Its head and its words change in the one frame.
      flushSync(() => setShown({ id, body, capture }))
      const was = one.state.doc
      showIn(one, body ?? '')
      // A preview that starts with a picture is never shown with it picked, as when it is made (haligtree-editor.tsx onMount).
      if (one.state.selection instanceof NodeSelection) one.view.dispatch(one.state.tr.setSelection(openingCaret(one.state.doc)).setMeta('addToHistory', false))
      if (one.state.doc !== was || !arrived) lit(one)
    })
    return () => void (old = true)
  }, [capture?.type, capture?.id, words.join(' ')]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!shown) return null
  // The lit row's own head at once: a slow book left the last row's whole preview up under a newly lit row, another
  // item's name and words beside it. Its words follow as they arrive.
  const name = taskName(shown.capture.label ?? '').text.trim()
  return (
    <div hidden={!capture}>
      {capture && (arrived ? <PreviewHead capture={shown.capture} named={!!name && !opensWith(shown.body, name)} /> : <PreviewHead capture={capture} named />)}
      {/* A goal says where it stands before its words: its day, the days left and the time gone, as a task's says its dates. */}
      {capture?.type === 'goal' && arrived && <GoalFacts id={capture.id} className="px-5 pt-2 text-body" />}
      <div hidden={!arrived} data-preview-words>
        <HaligtreeEditor defaultContent={(shown.body as JSONContent | string | null) ?? ''} kind="preview" onReady={(one) => ((editor.current = one), lit(one))} onGone={(gone) => void (editor.current === gone && (editor.current = null))} />
      </div>
    </div>
  )
}

/**
 * A task as the preview shows it: its name, when it is planned and due, how
 * much it matters, its steps and its notes. A task's notes alone were often
 * empty, which left the preview an empty frame.
 */
function TaskPreview({ id }: { id: string }): React.JSX.Element | null {
  const [task, setTask] = useState<TaskFull | null>(null)
  const time = useTaskTime()
  useEffect(() => {
    let old = false
    void haligtree.task(id).then((found) => !old && setTask(found))
    return () => void (old = true)
  }, [id])
  // The time spent on it, last of its facts: the row itself is one line with no room for it.
  const spent = time.of(id)
  if (!task) return null
  const later = bucket(task)
  const facts = [
    task.heldAt && task.status === 'open' && 'In Maybe',
    task.dueAt ? `Scheduled ${whenInLine(task.dueAt, !!task.allDay)}` : later ? BUCKETS[later] : 'No date',
    task.deadline && `Due by ${whenInLine(task.deadline, !task.deadlineTimed)}`,
    task.priority ? PRIORITY_NAMES[task.priority] : null,
    task.status !== 'open' && (task.status === 'done' ? 'Done' : 'Dropped'),
    spent && spentSaid(task, spent.minutes)
  ].filter(Boolean)
  // Notes from before the editor, or sent in by a link, are plain words: found by them, the task showed none of them.
  const notes = typeof task.notes === 'string' ? !!task.notes.trim() : /"text":|"src":/.test(JSON.stringify(task.notes ?? null))
  return (
    <div key={task.id} className="flex flex-col gap-3 p-4 text-body">
      <div>
        <p className="flex items-center gap-2 text-base font-medium text-foreground"><span className="min-w-0">{taskName(task.title).text || 'Untitled task'}</span><Tags tags={taskName(task.title).tags} go={false} /></p>
        {task.link && <p className="mt-1 flex min-w-0"><TaskLink task={task} edit={false} /></p>}
        <p data-task-facts className="mt-1 text-muted-foreground">{facts.join(' · ')}</p>
      </div>
      {notes && (
        <div className="-mx-4 border-t pt-1">
          <HaligtreeEditor defaultContent={task.notes as JSONContent | string} kind="preview" />
        </div>
      )}
    </div>
  )
}

/** The day a task found is planned for, or due by, said as the lists say it. */
function TaskDay({ task }: { task: Task | undefined }): React.JSX.Element | null {
  const at = task?.dueAt ?? task?.deadline
  // Waiting in Maybe, it says so where the others say their day: it stands in no list of what to do.
  if (task?.heldAt && task.status === 'open') return <span data-search-task-day className="shrink-0 text-control text-muted-foreground">Maybe</span>
  if (!task || !at || task.status !== 'open') return null
  const late = dayjs(at).isBefore(dayjs(), 'day')
  return (
    <span data-search-task-day className={`shrink-0 text-control font-medium tabular-nums ${late ? 'text-[var(--tt-color-text-red)]' : 'text-foreground'}`}>
      {task.dueAt ? '' : 'Due '}{whenInLine(at, task.dueAt ? !!task.allDay : !task.deadlineTimed)}
    </span>
  )
}

